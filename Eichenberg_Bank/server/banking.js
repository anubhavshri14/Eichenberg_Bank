import { z } from "zod";
import { randomUUID, createHash } from "node:crypto";
import { read, write, mutate, atomic } from "./store.js";
import { compact, validIban, sepaCountries, makeIban } from "./iban.js";
import {
  isoId,
  versions,
  paymentXML,
  statementXML,
  validateISO,
  parseInitiation,
} from "./iso.js";
const now = () => new Date().toISOString(),
  today = () => now().slice(0, 10);
const dayAfter = (d, days) => {
  const x = new Date(d + "T12:00:00Z");
  x.setUTCDate(x.getUTCDate() + days);
  return x.toISOString().slice(0, 10);
};
const nextMonth = (d, anchorDay) => {
  const x = new Date(d + "T12:00:00Z");
  x.setUTCDate(1);
  x.setUTCMonth(x.getUTCMonth() + 1);
  const last = new Date(
    Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0),
  ).getUTCDate();
  x.setUTCDate(Math.min(anchorDay, last));
  return x.toISOString().slice(0, 10);
};
const fx = { EUR: 1, USD: 1.08, GBP: 0.85, CHF: 0.94, INR: 90.5, SGD: 1.45 };
const amount = z.number().int().min(1).max(100000000),
  id = z.string().min(1).max(100),
  str = (min = 1, max = 140) =>
    z
      .string()
      .trim()
      .min(min)
      .max(max)
      .regex(
        /^[^\u0000-\u001f\u007f]*$/,
        "Control characters are not allowed.",
      );
const otpBody = z.object({
  challengeId: z.uuid(),
  code: z.string().regex(/^\d{6}$/),
});
const quoteSchema = z.object({
  accountId: id,
  beneficiaryId: id,
  scheme: z.enum(["sepa", "instant", "international"]),
  amountMinor: amount,
  reference: str(1, 140),
  executionDate: z.iso.date().optional(),
  frequency: z.enum(["once", "weekly", "monthly"]).default("once"),
});
const createSchema = quoteSchema.extend({ idempotencyKey: str(8, 100) });
const signature = (b) =>
  createHash("sha256").update(JSON.stringify(b)).digest("hex");
export function registerBanking(
  app,
  {
    authenticate,
    customer,
    ownedAccount,
    err,
    audit,
    issueChallenge,
    takeChallenge,
  },
) {
  const send = (res, fn, status = 200) => {
    const value = atomic(fn);
    res.status(status).json(value);
  };
  const own = (req, collection, idValue) => {
    const x = read(collection).find(
      (x) => x.id === idValue && x.customerId === customer(req),
    );
    if (!x) err(404, "not_found", "Record not found.");
    return x;
  };
  const get = (collection, idValue) => {
    const x = read(collection).find((x) => x.id === idValue);
    if (!x) err(404, "not_found", "Record not found.");
    return x;
  };
  const staff = (req, admin = false) => {
    if (
      admin
        ? req.user.role !== "admin"
        : !["advisor", "admin"].includes(req.user.role)
    )
      err(
        403,
        "staff_required",
        admin ? "Operations administrator required." : "Staff role required.",
      );
  };
  const replace = (collection, x) =>
    mutate(collection, (rows) => {
      const i = rows.findIndex((y) => y.id === x.id);
      if (i < 0) rows.push(x);
      else rows[i] = x;
    });
  const notify = (cid, title, body) =>
    mutate("notifications", (rows) =>
      rows.push({
        id: randomUUID(),
        customerId: cid,
        title,
        body,
        date: today(),
        read: false,
      }),
    );
  const status = (p, value, actor, note = "") => {
    p.status = value;
    p.updatedAt = now();
    p.history.push({ status: value, at: p.updatedAt, actorId: actor, note });
    audit("payment_" + value, actor, {
      entityId: p.id,
      customerId: p.customerId,
      note,
    });
  };
  const publicPayment = (p) => {
    const { sourceXML, payloadHash, idempotencyKey, ...safe } = p;
    return safe;
  };
  function paymentMessages(p) {
    return read("paymentMessages")
      .filter((m) => m.paymentId === p.id && m.customerId === p.customerId)
      .map(({ xml, ...m }) => m);
  }
  function paymentDetail(p) {
    return { ...publicPayment(p), messages: paymentMessages(p) };
  }
  function saveMessage(type, p, code = "", xmlOverride = null) {
    const msgId =
        type === "pain.001" || type === "pain.008"
          ? p.initiationMessageId
          : type === "pacs.008" || type === "pacs.003"
            ? p.interbankMessageId
            : isoId(),
      at = now();
    const direction =
      type.startsWith("pain.00") && type !== "pain.002"
        ? "Customer → Bank"
        : type === "pain.002"
          ? "Bank → Customer"
          : type.startsWith("pacs")
            ? "Bank ↔ Clearing"
            : type.startsWith("camt")
              ? "Bank ↔ Clearing"
              : "Internal";
    const xml = xmlOverride || paymentXML(type, p, msgId, at, code || "ACSC");
    const m = {
      id: isoId(),
      msgId,
      type,
      version: versions[type],
      paymentId: p.id,
      customerId: p.customerId,
      endToEndId: p.endToEndId,
      statusCode: code || null,
      direction,
      createdAt: at,
      xml,
    };
    mutate("paymentMessages", (rows) => rows.push(m));
    return m;
  }
  function notificationXML(p, a, tx) {
    const msgId = isoId(),
      at = now(),
      type = "camt.054";
    mutate("paymentMessages", (rows) =>
      rows.push({
        id: isoId(),
        msgId,
        type,
        version: versions[type],
        paymentId: p.id,
        customerId: a.customerId,
        endToEndId: p.endToEndId,
        statusCode: "BOOK",
        direction: "Bank → Customer",
        createdAt: at,
        xml: statementXML(type, a, tx, msgId, at),
      }),
    );
  }
  function quote(req, b) {
    const a = ownedAccount(req, b.accountId),
      ben = own(req, "beneficiaries", b.beneficiaryId);
    if (a.status !== "active" || a.currency !== "EUR" || a.type === "savings")
      err(
        400,
        "unsupported_account",
        "Select an active EUR current or business account.",
      );
    if (ben.status !== "verified")
      err(400, "beneficiary_unverified", "Verify the beneficiary first.");
    if (!validIban(a.iban) || !validIban(ben.iban))
      err(400, "invalid_iban", "A supported, checksum-valid IBAN is required.");
    if (compact(a.iban) === compact(ben.iban))
      err(400, "self_payment", "Select a different destination account.");
    const date = b.executionDate || today();
    if (date < today() || date > dayAfter(today(), 365))
      err(
        400,
        "invalid_execution_date",
        "Execution date must be today or within the next year.",
      );
    if (
      b.scheme !== "international" &&
      (ben.currency !== "EUR" || !sepaCountries.includes(ben.country))
    )
      err(
        400,
        "sepa_currency",
        "SEPA requires an EUR beneficiary in a supported IBAN country.",
      );
    if (b.scheme === "instant" && (date !== today() || b.frequency !== "once"))
      err(
        400,
        "instant_schedule",
        "Instant transfers cannot be scheduled or recurring.",
      );
    if (b.frequency !== "once" && b.scheme !== "sepa")
      err(
        400,
        "recurrence_scheme",
        "Standing orders require a standard SEPA transfer.",
      );
    if (b.scheme === "international" && ben.currency === "EUR")
      err(
        400,
        "international_currency",
        "Choose a non-EUR beneficiary, or use SEPA.",
      );
    const currency = b.scheme === "international" ? ben.currency : "EUR",
      rate = fx[currency];
    if (!rate) err(400, "currency", "Unsupported currency.");
    const sourceAmountMinor = Math.round(b.amountMinor / rate),
      feeMinor = b.scheme === "international" ? 450 : 0,
      debitTotalMinor = sourceAmountMinor + feeMinor;
    if (
      sourceAmountMinor < 1 ||
      debitTotalMinor > (b.scheme === "instant" ? 500000 : 5000000)
    )
      err(
        400,
        "payment_limit",
        "Demo transfer limit exceeded (EUR 5,000 instant; EUR 50,000 standard/international).",
      );
    const internal = read("accounts").find(
      (x) => compact(x.iban) === compact(ben.iban),
    );
    if (internal && internal.currency !== currency)
      err(
        400,
        "recipient_currency_mismatch",
        "Internal account currency does not match beneficiary currency.",
      );
    const recipient = internal;
    if (recipient && recipient.status !== "active")
      err(400, "recipient_unavailable", "Destination account is not active.");
    return {
      accountId: a.id,
      beneficiaryId: ben.id,
      debtorName: req.user.name,
      debtorIban: compact(a.iban),
      creditorName: ben.name,
      creditorIban: compact(ben.iban),
      recipientAccountId: recipient?.id || null,
      sourceCurrency: a.currency,
      currency,
      amountMinor: b.amountMinor,
      sourceAmountMinor,
      feeMinor,
      debitTotalMinor,
      rate,
      availableMinor: a.availableMinor,
      canFund: a.availableMinor >= debitTotalMinor,
      scheme: b.scheme,
      executionDate: date,
      frequency: b.frequency,
      reference: b.reference,
      requiresReview:
        b.scheme === "international" || sourceAmountMinor > 500000,
    };
  }
  function newPayment(cid, q, actor, extra = {}) {
    const p = {
      ...q,
      id: randomUUID(),
      customerId: cid,
      status: "draft",
      createdAt: now(),
      updatedAt: now(),
      reservedMinor: 0,
      history: [],
      instructionId: isoId(),
      endToEndId: isoId(),
      transactionId: isoId(),
      paymentInfoId: isoId(),
      initiationMessageId: isoId(),
      interbankMessageId: isoId(),
      ...extra,
    };
    if (p.scheme === "international") p.uetr = randomUUID();
    status(p, "draft", actor, "Awaiting simulated authorization");
    replace("payments", p);
    return p;
  }
  function initiate(p) {
    saveMessage(
      p.scheme === "direct_debit" ? "pain.008" : "pain.001",
      p,
      "",
      p.sourceXML || null,
    );
  }
  function startClearing(p) {
    saveMessage(p.scheme === "direct_debit" ? "pacs.003" : "pacs.008", p);
    p.sentToClearing = true;
  }
  function report(p, code) {
    if (p.sentToClearing) saveMessage("pacs.002", p, code);
    saveMessage("pain.002", p, code);
  }
  function reserve(p) {
    const a = get("accounts", p.accountId);
    if (a.status !== "active" || a.availableMinor < p.debitTotalMinor)
      return false;
    a.availableMinor -= p.debitTotalMinor;
    p.reservedMinor = p.debitTotalMinor;
    replace("accounts", a);
    return true;
  }
  function release(p) {
    if (p.reservedMinor) {
      const a = get("accounts", p.accountId);
      a.availableMinor += p.reservedMinor;
      replace("accounts", a);
      p.reservedMinor = 0;
    }
  }
  // Every booking has a balanced journal, with explicit clearing and fee counter-accounts.
  function post(
    owner,
    minor,
    category,
    desc,
    reference,
    bookingDate,
    entryRef,
  ) {
    const a = get("accounts", owner);
    a.balanceMinor += minor;
    a.availableMinor += minor;
    replace("accounts", a);
    const t = {
      id: isoId(),
      accountId: a.id,
      date: bookingDate,
      description: desc.slice(0, 180),
      category,
      amountMinor: minor,
      currency: a.currency,
      status: "booked",
      reference,
      paymentId: entryRef,
    };
    mutate("transactions", (rows) => rows.push(t));
    return { a, t };
  }
  function journal(ref, kind, currency, entries) {
    if (entries.reduce((s, v) => s + v.amountMinor, 0) !== 0)
      throw Error("Unbalanced journal");
    mutate("journal", (a) =>
      a.push({
        id: isoId(),
        reference: ref,
        kind,
        currency,
        createdAt: now(),
        entries,
      }),
    );
  }
  function settlePayment(
    p,
    actor,
    asOf = today(),
    note = "Simulated settlement booked",
  ) {
    if (!p.reservedMinor)
      err(409, "not_reserved", "Payment has no active reservation.");
    const a = get("accounts", p.accountId),
      dest = p.recipientAccountId
        ? get("accounts", p.recipientAccountId)
        : null;
    if (a.status !== "active" || (dest && dest.status !== "active")) {
      rejectPayment(p, actor, "AC04", "Account closed or inactive");
      return;
    }
    if (!p.sentToClearing) startClearing(p);
    release(p);
    const debit = post(
      a.id,
      -p.sourceAmountMinor,
      p.scheme === "direct_debit" ? "direct_debit" : "payment",
      p.creditorName + " · " + p.reference,
      p.endToEndId,
      asOf,
      p.id,
    );
    const entries = [
      {
        accountId: a.id,
        transactionId: debit.t.id,
        amountMinor: -p.sourceAmountMinor,
      },
    ];
    const sourceRows = [debit.t];
    if (p.sourceCurrency === p.currency && dest) {
      const credit = post(
        dest.id,
        p.amountMinor,
        "payment",
        p.debtorName + " · " + p.reference,
        p.endToEndId,
        asOf,
        p.id,
      );
      entries.push({
        accountId: dest.id,
        transactionId: credit.t.id,
        amountMinor: p.amountMinor,
      });
      notificationXML(p, credit.a, [credit.t]);
      notify(
        dest.customerId,
        "Incoming payment",
        p.debtorName + " · " + p.reference,
      );
    } else {
      entries.push({
        accountId: "clearing:" + p.sourceCurrency,
        amountMinor: p.sourceAmountMinor,
      });
      if (p.sourceCurrency !== p.currency) {
        const foreign = [
          { accountId: "clearing:" + p.currency, amountMinor: -p.amountMinor },
        ];
        if (dest) {
          const credit = post(
            dest.id,
            p.amountMinor,
            "payment",
            p.debtorName + " · " + p.reference,
            p.endToEndId,
            asOf,
            p.id,
          );
          foreign.push({
            accountId: dest.id,
            transactionId: credit.t.id,
            amountMinor: p.amountMinor,
          });
          notificationXML(p, credit.a, [credit.t]);
          notify(dest.customerId, "Incoming payment", p.reference);
        } else
          foreign.push({
            accountId: "external:" + p.currency,
            amountMinor: p.amountMinor,
          });
        journal(p.id, "settlement_fx", p.currency, foreign);
      }
    }
    journal(p.id, "settlement", p.sourceCurrency, entries);
    if (p.feeMinor) {
      const fee = post(
        a.id,
        -p.feeMinor,
        "fee",
        "International transfer fee",
        p.endToEndId,
        asOf,
        p.id,
      );
      sourceRows.push(fee.t);
      journal(p.id, "fee", p.sourceCurrency, [
        { accountId: a.id, transactionId: fee.t.id, amountMinor: -p.feeMinor },
        {
          accountId: "fee-income:" + p.sourceCurrency,
          amountMinor: p.feeMinor,
        },
      ]);
    }
    p.settledOn = asOf;
    status(p, "settled", actor, note);
    report(p, "ACSC");
    notificationXML(p, get("accounts", a.id), sourceRows);
    notify(
      p.customerId,
      "Payment completed",
      p.creditorName + " · " + p.reference,
    );
    replace("payments", p);
  }
  function rejectPayment(p, actor, code, note) {
    release(p);
    p.reasonCode = code;
    status(p, "rejected", actor, note);
    report(p, "RJCT");
    notify(p.customerId, "Payment rejected", p.reference + " · " + note);
    replace("payments", p);
  }
  function queue(p, actor, asOf = today()) {
    if (!reserve(p)) {
      rejectPayment(p, actor, "AM04", "Insufficient available funds");
      return;
    }
    status(
      p,
      p.requiresReview ? "review" : "queued",
      actor,
      p.requiresReview ? "Operations approval required" : "Funds reserved",
    );
    if (!p.requiresReview) {
      startClearing(p);
      report(p, "ACSP");
    }
    if (p.scheme === "instant") settlePayment(p, actor, asOf);
    else replace("payments", p);
  }
  function authorize(p, actor) {
    if (p.status !== "draft")
      err(409, "invalid_status", "Only a draft can be authorized.");
    if (p.executionDate < today())
      err(
        409,
        "execution_date_passed",
        "Execution date has passed; create a new payment.",
      );
    initiate(p);
    if (p.executionDate > today() || p.frequency !== "once") {
      status(p, "scheduled", actor, "Authorized instruction scheduled");
      p.nextExecutionDate = p.executionDate;
      p.anchorDay = Number(p.executionDate.slice(-2));
      saveMessage("pain.002", p, "ACCP");
      replace("payments", p);
    } else queue(p, actor);
  }
  function runDue(asOf, actor) {
    const due = read("payments").filter(
      (p) => p.status === "scheduled" && p.nextExecutionDate <= asOf,
    );
    const results = [];
    for (const p of due) {
      if (p.frequency === "once") {
        queue(p, actor, asOf);
        results.push(p.id);
        continue;
      }
      // One occurrence per due date per run. The persisted next date advances even after a rejection.
      let count = 0;
      while (p.nextExecutionDate <= asOf && count++ < 60) {
        const scheduleId = p.id,
          date = p.nextExecutionDate,
          child = newPayment(
            p.customerId,
            {
              accountId: p.accountId,
              beneficiaryId: p.beneficiaryId,
              debtorName: p.debtorName,
              debtorIban: p.debtorIban,
              creditorName: p.creditorName,
              creditorIban: p.creditorIban,
              recipientAccountId: p.recipientAccountId,
              sourceCurrency: p.sourceCurrency,
              currency: p.currency,
              amountMinor: p.amountMinor,
              sourceAmountMinor: p.sourceAmountMinor,
              feeMinor: p.feeMinor,
              debitTotalMinor: p.debitTotalMinor,
              rate: p.rate,
              scheme: p.scheme,
              executionDate: date,
              frequency: "once",
              reference: p.reference,
              requiresReview: p.requiresReview,
            },
            actor,
            { scheduleId },
          );
        initiate(child);
        queue(child, actor, date);
        results.push(child.id);
        p.nextExecutionDate =
          p.frequency === "weekly"
            ? dayAfter(date, 7)
            : nextMonth(date, p.anchorDay);
        p.updatedAt = now();
      }
      replace("payments", p);
    }
    const result = {
      id: isoId(),
      asOf,
      processed: results.length,
      paymentIds: results,
      createdAt: now(),
    };
    mutate("clearingRuns", (r) => r.push(result));
    audit("scheduled_run", actor, {
      entityId: result.id,
      count: results.length,
    });
    return result;
  }
  function reversal(p, actor, note) {
    const a = get("accounts", p.accountId),
      dest = p.recipientAccountId
        ? get("accounts", p.recipientAccountId)
        : null;
    if (dest && dest.availableMinor < p.amountMinor)
      err(
        409,
        "recipient_funds",
        "Recipient has insufficient funds for a simulated return.",
      );
    const credit = post(
      a.id,
      p.sourceAmountMinor,
      "payment_return",
      "Returned · " + p.reference,
      p.endToEndId,
      today(),
      p.id,
    );
    const entries = [
        {
          accountId: a.id,
          transactionId: credit.t.id,
          amountMinor: p.sourceAmountMinor,
        },
      ],
      sourceRows = [credit.t];
    if (dest && p.sourceCurrency === p.currency) {
      const debit = post(
        dest.id,
        -p.amountMinor,
        "payment_return",
        "Returned · " + p.reference,
        p.endToEndId,
        today(),
        p.id,
      );
      entries.push({
        accountId: dest.id,
        transactionId: debit.t.id,
        amountMinor: -p.amountMinor,
      });
      notificationXML(p, debit.a, [debit.t]);
      notify(dest.customerId, "Payment returned", p.reference);
    } else {
      entries.push({
        accountId: "clearing:" + p.sourceCurrency,
        amountMinor: -p.sourceAmountMinor,
      });
      if (p.sourceCurrency !== p.currency) {
        const foreign = [
          { accountId: "clearing:" + p.currency, amountMinor: p.amountMinor },
        ];
        if (dest) {
          const debit = post(
            dest.id,
            -p.amountMinor,
            "payment_return",
            "Returned · " + p.reference,
            p.endToEndId,
            today(),
            p.id,
          );
          foreign.push({
            accountId: dest.id,
            transactionId: debit.t.id,
            amountMinor: -p.amountMinor,
          });
          notificationXML(p, debit.a, [debit.t]);
        } else
          foreign.push({
            accountId: "external:" + p.currency,
            amountMinor: -p.amountMinor,
          });
        journal(p.id, "return_fx", p.currency, foreign);
      }
    }
    journal(p.id, "return", p.sourceCurrency, entries);
    if (p.feeMinor) {
      const fee = post(
        a.id,
        p.feeMinor,
        "payment_return",
        "Returned transfer fee",
        p.endToEndId,
        today(),
        p.id,
      );
      sourceRows.push(fee.t);
      journal(p.id, "return_fee", p.sourceCurrency, [
        { accountId: a.id, transactionId: fee.t.id, amountMinor: p.feeMinor },
        {
          accountId: "fee-income:" + p.sourceCurrency,
          amountMinor: -p.feeMinor,
        },
      ]);
    }
    p.reasonCode = "MS03";
    status(p, "returned", actor, note);
    saveMessage("pacs.004", p);
    notificationXML(p, get("accounts", a.id), sourceRows);
    notify(p.customerId, "Payment returned", p.reference);
    replace("payments", p);
  }
  app.post("/api/payments/quote", authenticate, (req, res) =>
    res.json(quote(req, quoteSchema.parse(req.body))),
  );
  app.get("/api/payments", authenticate, (req, res) => {
    const cid = customer(req);
    res.json(
      read("payments")
        .filter((p) => p.customerId === cid)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map(publicPayment),
    );
  });
  app.post("/api/payments", authenticate, (req, res) => {
    const b = createSchema.parse(req.body),
      cid = customer(req),
      existing = read("payments").find(
        (p) => p.customerId === cid && p.idempotencyKey === b.idempotencyKey,
      ),
      hash = signature(b);
    if (existing) {
      if (existing.payloadHash !== hash)
        err(
          409,
          "idempotency_conflict",
          "Idempotency key already used for different payment data.",
        );
      return res.json(paymentDetail(existing));
    }
    send(
      res,
      () => {
        const q = quote(req, b);
        if (!q.canFund && q.executionDate === today() && q.frequency === "once")
          err(400, "insufficient_funds", "Insufficient available funds.");
        return paymentDetail(
          newPayment(cid, q, req.user.id, {
            idempotencyKey: b.idempotencyKey,
            payloadHash: hash,
          }),
        );
      },
      201,
    );
  });
  app.get("/api/payments/:id", authenticate, (req, res) =>
    res.json(paymentDetail(own(req, "payments", req.params.id))),
  );
  app.post("/api/payments/:id/challenge", authenticate, (req, res) => {
    const p = own(req, "payments", req.params.id);
    if (p.status !== "draft")
      err(409, "invalid_status", "Only drafts can be authorized.");
    res.json(issueChallenge("payment", req.user.id, { entityId: p.id }));
  });
  function checkChallenge(req, type, entity) {
    const b = otpBody.parse(req.body),
      c = read("challenges").find((c) => c.id === b.challengeId);
    if (
      !c ||
      c.type !== type ||
      c.userId !== req.user.id ||
      c.entityId !== entity
    )
      err(
        400,
        "challenge_mismatch",
        "Verification challenge does not match this record.",
      );
    takeChallenge(b.challengeId, type, b.code);
  }
  app.post("/api/payments/:id/authorize", authenticate, (req, res) => {
    const p = own(req, "payments", req.params.id);
    if (p.status !== "draft")
      err(409, "invalid_status", "Payment already authorized or closed.");
    checkChallenge(req, "payment", p.id);
    send(res, () => {
      authorize(p, req.user.id);
      return paymentDetail(p);
    });
  });
  app.post("/api/payments/:id/cancel", authenticate, (req, res) =>
    send(res, () => {
      const p = own(req, "payments", req.params.id);
      if (
        !["draft", "scheduled", "review", "queued"].includes(p.status) ||
        p.cancellationPending
      )
        err(
          409,
          "invalid_status",
          "Payment cannot be cancelled in this state.",
        );
      if (p.sentToClearing) {
        p.cancellationPending = true;
        p.reasonCode = "CUST";
        saveMessage("camt.056", p);
        p.history.push({
          status: p.status,
          at: now(),
          actorId: req.user.id,
          note: "Cancellation requested",
        });
        audit("cancellation_requested", req.user.id, { entityId: p.id });
        replace("payments", p);
      } else {
        const wasDraft = p.status === "draft";
        release(p);
        status(p, "cancelled", req.user.id, "Cancelled by customer");
        if (!wasDraft) {
          p.reasonCode = "CUST";
          saveMessage("pain.002", p, "RJCT");
        }
        replace("payments", p);
      }
      return paymentDetail(p);
    }),
  );
  app.get("/api/payments/xml/template", authenticate, (req, res) => {
    const cid = customer(req),
      a = read("accounts").find(
        (a) =>
          a.customerId === cid &&
          a.status === "active" &&
          a.currency === "EUR" &&
          a.type !== "savings",
      ),
      ben = read("beneficiaries").find(
        (b) =>
          b.customerId === cid &&
          b.status === "verified" &&
          b.currency === "EUR" &&
          validIban(b.iban) &&
          compact(b.iban) !== compact(a?.iban),
      );
    if (!a || !ben)
      err(
        400,
        "no_demo_parties",
        "Add and verify an EUR beneficiary to generate a sample.",
      );
    const p = {
      scheme: "sepa",
      debtorName: req.user.name,
      debtorIban: compact(a.iban),
      sourceCurrency: "EUR",
      creditorName: ben.name,
      creditorIban: compact(ben.iban),
      currency: "EUR",
      amountMinor: 2500,
      reference: "Demo XML transfer",
      executionDate: today(),
      paymentInfoId: isoId(),
      instructionId: isoId(),
      endToEndId: isoId(),
    };
    res
      .type("application/xml")
      .attachment("eichenberg-pain.001.xml")
      .send(paymentXML("pain.001", p));
  });
  app.post("/api/payments/xml/validate", authenticate, async (req, res) => {
    customer(req);
    const { xml } = z
      .object({ xml: z.string().min(10).max(100000) })
      .parse(req.body);
    const schema = await validateISO("pain.001", xml);
    let business = { valid: false, errors: [], preview: null };
    if (schema.valid) {
      try {
        const parsed = parseInitiation(xml);
        const a = read("accounts").find(
            (a) =>
              a.customerId === customer(req) &&
              compact(a.iban) === parsed.debtorIban,
          ),
          ben = read("beneficiaries").find(
            (b) =>
              b.customerId === customer(req) &&
              compact(b.iban) === parsed.creditorIban,
          );
        if (!a || !ben)
          throw Error(
            "Debtor account and saved beneficiary must belong to the signed-in customer.",
          );
        if (
          a.currency !== "EUR" ||
          parsed.creditorName !== ben.name ||
          parsed.debtorName !== req.user.name
        )
          throw Error(
            "Debtor and creditor names must match the demo customer and beneficiary.",
          );
        const q = quote(req, {
          ...parsed,
          accountId: a.id,
          beneficiaryId: ben.id,
          frequency: "once",
        });
        if (!q.canFund && q.executionDate === today())
          throw Error("Insufficient available funds.");
        business = {
          valid: true,
          errors: [],
          preview: { ...q, msgId: parsed.msgId, endToEndId: parsed.endToEndId },
        };
      } catch (e) {
        business.errors = [e.message];
      }
    }
    res.json({
      version: versions["pain.001"],
      schema,
      business,
      valid: schema.valid && business.valid,
    });
  });
  app.post("/api/payments/xml/import", authenticate, async (req, res) => {
    const cid = customer(req),
      { xml } = z
        .object({ xml: z.string().min(10).max(100000) })
        .parse(req.body),
      schema = await validateISO("pain.001", xml);
    if (!schema.valid)
      err(400, "invalid_xml", schema.errors.join(" · ").slice(0, 600));
    let parsed;
    try {
      parsed = parseInitiation(xml);
    } catch (e) {
      err(400, "invalid_payment_xml", e.message);
    }
    send(
      res,
      () => {
        if (
          read("corporateBatches").some(
            (b) =>
              b.customerId === cid &&
              (b.messageId === parsed.msgId ||
                b.rows.some((r) => r.endToEndId === parsed.endToEndId)),
          )
        )
          err(
            409,
            "duplicate_corporate_reference",
            "Message or end-to-end identifier already used in corporate banking.",
          );
        const existing = read("payments").find(
          (p) => p.customerId === cid && p.initiationMessageId === parsed.msgId,
        );
        if (existing) {
          if (existing.sourceXML !== xml)
            err(
              409,
              "duplicate_message_id",
              "Message identifier already used with different XML.",
            );
          return paymentDetail(existing);
        }
        const a = read("accounts").find(
            (a) =>
              a.customerId === cid && compact(a.iban) === parsed.debtorIban,
          ),
          ben = read("beneficiaries").find(
            (b) =>
              b.customerId === cid && compact(b.iban) === parsed.creditorIban,
          );
        if (
          read("payments").some(
            (p) => p.customerId === cid && p.endToEndId === parsed.endToEndId,
          )
        )
          err(
            409,
            "duplicate_end_to_end_id",
            "EndToEndId already used in this demo.",
          );
        if (!a || !ben)
          err(
            400,
            "unknown_party",
            "Use your own demo account and a saved verified beneficiary.",
          );
        if (
          parsed.debtorName !== req.user.name ||
          parsed.creditorName !== ben.name
        )
          err(
            400,
            "party_mismatch",
            "Account and beneficiary names must match saved demo records.",
          );
        const q = quote(req, {
          ...parsed,
          accountId: a.id,
          beneficiaryId: ben.id,
          frequency: "once",
        });
        if (!q.canFund && q.executionDate === today())
          err(400, "insufficient_funds", "Insufficient available funds.");
        return paymentDetail(
          newPayment(cid, q, req.user.id, {
            sourceXML: xml,
            initiationMessageId: parsed.msgId,
            paymentInfoId: parsed.paymentInfoId,
            instructionId: parsed.instructionId,
            endToEndId: parsed.endToEndId,
          }),
        );
      },
      201,
    );
  });
  app.get("/api/accounts/:id/iso-statement", authenticate, (req, res) => {
    const a = ownedAccount(req, req.params.id),
      type = z
        .enum(["camt.052", "camt.053"])
        .default("camt.053")
        .parse(req.query.type),
      allRows = read("transactions").filter(
        (t) => t.accountId === a.id && t.status === "booked",
      ),
      latest = allRows.reduce((d, t) => (t.date > d ? t.date : d), today()),
      rows =
        type === "camt.052"
          ? allRows.filter((t) => t.date === latest)
          : allRows,
      opening = a.balanceMinor - rows.reduce((s, t) => s + t.amountMinor, 0);
    res
      .type("application/xml")
      .attachment(a.id + "-" + versions[type] + ".xml")
      .send(statementXML(type, a, rows, undefined, undefined, opening));
  });
  // ISO message access: customers see only their own records, administrators see the operations stream.
  const messageFor = (req, value) => {
    const m = get("paymentMessages", value);
    if (
      req.user.role !== "admin" &&
      (!req.user.customerId || m.customerId !== req.user.customerId)
    )
      err(404, "not_found", "Message not found.");
    return m;
  };
  app.get("/api/payment-messages", authenticate, (req, res) => {
    const cid = customer(req);
    res.json(
      read("paymentMessages")
        .filter((m) => m.customerId === cid)
        .reverse()
        .map(({ xml, ...m }) => m),
    );
  });
  app.get("/api/payment-messages/:id", authenticate, async (req, res) => {
    const m = messageFor(req, req.params.id);
    res.json({ ...m, validation: await validateISO(m.type, m.xml) });
  });
  app.get("/api/payment-messages/:id/xml", authenticate, (req, res) => {
    const m = messageFor(req, req.params.id);
    res
      .type("application/xml")
      .attachment(m.type + "-" + m.msgId + ".xml")
      .send(m.xml);
  });
  app.get("/api/iso/versions", authenticate, (req, res) =>
    res.json({
      versions,
      profile:
        "ISO 20022 base XSD · constrained fictional SEPA/FX demo rules; not scheme certified",
    }),
  );
  app.get("/api/cards", authenticate, (req, res) =>
    res.json(read("cards").filter((c) => c.customerId === customer(req))),
  );
  app.post("/api/cards", authenticate, (req, res) =>
    send(
      res,
      () => {
        const { accountId } = z.object({ accountId: id }).parse(req.body),
          a = ownedAccount(req, accountId);
        if (a.status !== "active" || a.type === "savings")
          err(400, "unsupported_account", "Choose an active spending account.");
        if (
          read("cards").filter(
            (c) => c.accountId === a.id && c.status !== "closed",
          ).length >= 3
        )
          err(
            409,
            "card_limit",
            "Maximum three active or frozen cards per account.",
          );
        const cardId = isoId(),
          c = {
            id: cardId,
            customerId: customer(req),
            accountId: a.id,
            name: "Eichenberg Virtual",
            last4: String(parseInt(cardId.slice(0, 6), 16) % 10000).padStart(
              4,
              "0",
            ),
            type: "virtual",
            status: "active",
            dailyLimitMinor: 100000,
            online: true,
            international: false,
          };
        replace("cards", c);
        audit("card_issued", req.user.id, { entityId: c.id });
        return c;
      },
      201,
    ),
  );
  app.patch("/api/cards/:id", authenticate, (req, res) =>
    send(res, () => {
      const c = own(req, "cards", req.params.id),
        b = z
          .object({
            status: z.enum(["active", "frozen", "closed"]).optional(),
            dailyLimitMinor: z.number().int().min(100).max(1000000).optional(),
            online: z.boolean().optional(),
            international: z.boolean().optional(),
          })
          .refine((b) => Object.keys(b).length > 0)
          .parse(req.body);
      if (c.status === "closed")
        err(409, "card_closed", "Closed cards cannot be changed.");
      Object.assign(c, b);
      replace("cards", c);
      audit("card_updated", req.user.id, { entityId: c.id });
      return c;
    }),
  );
  app.post("/api/cards/:id/charge", authenticate, (req, res) =>
    send(
      res,
      () => {
        const c = own(req, "cards", req.params.id),
          b = z
            .object({
              merchant: str(2, 80),
              amountMinor: amount,
              channel: z.enum(["online", "pos"]),
              international: z.boolean().default(false),
              idempotencyKey: str(8, 100),
            })
            .parse(req.body),
          hash = signature(b),
          old = read("transactions").find(
            (t) => t.cardId === c.id && t.idempotencyKey === b.idempotencyKey,
          );
        if (old) {
          if (old.payloadHash !== hash)
            err(409, "idempotency_conflict", "Charge key already used.");
          return old;
        }
        if (c.status !== "active")
          err(409, "card_inactive", "Card is frozen or closed.");
        if (b.channel === "online" && !c.online)
          err(400, "online_disabled", "Online purchases are disabled.");
        if (b.international && !c.international)
          err(
            400,
            "international_disabled",
            "International purchases are disabled.",
          );
        const a = get("accounts", c.accountId);
        if (a.status !== "active" || a.availableMinor < b.amountMinor)
          err(400, "insufficient_funds", "Insufficient available funds.");
        const spent = read("transactions")
          .filter(
            (t) =>
              t.cardId === c.id && t.date === today() && t.category === "card",
          )
          .reduce((n, t) => n - t.amountMinor, 0);
        if (spent + b.amountMinor > c.dailyLimitMinor)
          err(400, "card_daily_limit", "Card daily limit exceeded.");
        const ref = isoId(),
          result = post(
            a.id,
            -b.amountMinor,
            "card",
            b.merchant,
            ref,
            today(),
            ref,
          );
        Object.assign(result.t, {
          cardId: c.id,
          idempotencyKey: b.idempotencyKey,
          payloadHash: hash,
        });
        replace("transactions", result.t);
        journal(ref, "card", a.currency, [
          {
            accountId: a.id,
            transactionId: result.t.id,
            amountMinor: -b.amountMinor,
          },
          {
            accountId: "card-clearing:" + a.currency,
            amountMinor: b.amountMinor,
          },
        ]);
        notify(
          c.customerId,
          "Card purchase",
          b.merchant +
            " · " +
            (b.amountMinor / 100).toFixed(2) +
            " " +
            a.currency,
        );
        audit("card_charge", req.user.id, {
          entityId: c.id,
          transactionId: result.t.id,
        });
        return result.t;
      },
      201,
    ),
  );
  app.get("/api/mandates", authenticate, (req, res) =>
    res.json(read("mandates").filter((m) => m.customerId === customer(req))),
  );
  app.post("/api/mandates", authenticate, (req, res) =>
    send(
      res,
      () => {
        const b = z
            .object({
              accountId: id,
              creditorName: str(2, 80),
              creditorIban: str(15, 40),
              amountMinor: amount,
              reference: str(1, 140),
              consent: z.literal(true),
            })
            .parse(req.body),
          a = ownedAccount(req, b.accountId);
        if (
          a.currency !== "EUR" ||
          a.type === "savings" ||
          a.status !== "active"
        )
          err(
            400,
            "unsupported_account",
            "Choose an active EUR current or business account.",
          );
        if (
          !validIban(b.creditorIban) ||
          !sepaCountries.includes(compact(b.creditorIban).slice(0, 2)) ||
          compact(b.creditorIban) === compact(a.iban)
        )
          err(
            400,
            "invalid_iban",
            "Use a different valid synthetic SEPA IBAN.",
          );
        if (b.amountMinor > 5000000)
          err(400, "payment_limit", "Maximum EUR 50,000 per collection.");
        const m = {
          ...b,
          creditorIban: compact(b.creditorIban),
          id: isoId(),
          customerId: customer(req),
          status: "pending",
          createdAt: now(),
          signedOn: null,
          lastCollectionDate: null,
        };
        replace("mandates", m);
        audit("mandate_created", req.user.id, { entityId: m.id });
        return m;
      },
      201,
    ),
  );
  app.post("/api/mandates/:id/challenge", authenticate, (req, res) => {
    const m = own(req, "mandates", req.params.id);
    if (m.status !== "pending")
      err(409, "invalid_status", "Only pending mandates may be signed.");
    res.json(issueChallenge("mandate", req.user.id, { entityId: m.id }));
  });
  app.post("/api/mandates/:id/authorize", authenticate, (req, res) => {
    const m = own(req, "mandates", req.params.id);
    if (m.status !== "pending")
      err(409, "invalid_status", "Mandate already signed or cancelled.");
    checkChallenge(req, "mandate", m.id);
    send(res, () => {
      m.status = "active";
      m.signedOn = today();
      replace("mandates", m);
      audit("mandate_signed", req.user.id, { entityId: m.id });
      return m;
    });
  });
  app.post("/api/mandates/:id/cancel", authenticate, (req, res) =>
    send(res, () => {
      const m = own(req, "mandates", req.params.id);
      if (m.status === "cancelled")
        err(409, "invalid_status", "Mandate already cancelled.");
      m.status = "cancelled";
      replace("mandates", m);
      audit("mandate_cancelled", req.user.id, { entityId: m.id });
      return m;
    }),
  );
  app.get("/api/disputes", authenticate, (req, res) =>
    res.json(read("disputes").filter((d) => d.customerId === customer(req))),
  );
  app.post("/api/disputes", authenticate, (req, res) =>
    send(
      res,
      () => {
        const b = z
            .object({
              transactionId: id,
              reason: z.enum([
                "unrecognized",
                "duplicate",
                "incorrect_amount",
                "service_issue",
              ]),
              description: str(5, 500),
            })
            .parse(req.body),
          t = get("transactions", b.transactionId);
        ownedAccount(req, t.accountId);
        if (
          t.category !== "card" ||
          t.amountMinor >= 0 ||
          t.status !== "booked"
        )
          err(
            400,
            "ineligible_transaction",
            "Only booked outgoing demo card purchases are eligible for disputes.",
          );
        if (read("disputes").some((d) => d.transactionId === t.id))
          err(
            409,
            "duplicate_dispute",
            "A dispute already exists for this transaction.",
          );
        const d = {
          id: isoId(),
          customerId: customer(req),
          ...b,
          amountMinor: -t.amountMinor,
          currency: t.currency,
          status: "open",
          createdAt: now(),
          updatedAt: now(),
          resolution: null,
        };
        replace("disputes", d);
        audit("dispute_opened", req.user.id, { entityId: d.id });
        return d;
      },
      201,
    ),
  );
  app.get("/api/ops/summary", authenticate, (req, res) => {
    staff(req, true);
    const p = read("payments"),
      d = read("disputes"),
      msgs = read("paymentMessages");
    res.json({
      payments: p.length,
      review: p.filter((x) => x.status === "review").length,
      queued: p.filter((x) => x.status === "queued").length,
      scheduled: p.filter((x) => x.status === "scheduled").length,
      settled: p.filter((x) => x.status === "settled").length,
      cancellations: p.filter((x) => x.cancellationPending).length,
      messages: msgs.length,
      disputes: d.filter((x) => x.status === "open").length,
      customerReviews: read("customerReviews").filter(
        (x) => x.status === "pending" || x.status === "reviewed",
      ).length,
    });
  });
  app.get("/api/ops/payments", authenticate, (req, res) => {
    staff(req, true);
    res.json(
      read("payments")
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map(publicPayment),
    );
  });
  app.get("/api/ops/payments/:id", authenticate, (req, res) => {
    staff(req, true);
    res.json(paymentDetail(get("payments", req.params.id)));
  });
  app.post("/api/ops/payments/:id/action", authenticate, (req, res) => {
    staff(req, true);
    const b = z
      .object({
        action: z.enum([
          "approve",
          "reject",
          "settle",
          "return",
          "accept_cancel",
          "deny_cancel",
        ]),
        note: str(3, 250),
      })
      .parse(req.body);
    send(res, () => {
      const p = get("payments", req.params.id),
        actor = req.user.id;
      if (b.action === "accept_cancel" || b.action === "deny_cancel") {
        if (!p.cancellationPending || p.status !== "queued")
          err(409, "invalid_status", "No pending cancellation request.");
        if (b.action === "accept_cancel") {
          release(p);
          status(p, "cancelled", actor, b.note);
          saveMessage("camt.029", p, "CNCL");
          report(p, "RJCT");
          notify(p.customerId, "Cancellation confirmed", p.reference);
        } else {
          saveMessage("camt.029", p, "RJCR");
          p.history.push({
            status: p.status,
            at: now(),
            actorId: actor,
            note: b.note,
          });
          notify(p.customerId, "Cancellation declined", p.reference);
        }
        p.cancellationPending = false;
        delete p.reasonCode;
        replace("payments", p);
      } else {
        if (p.cancellationPending)
          err(
            409,
            "cancellation_pending",
            "Resolve cancellation before further processing.",
          );
        if (b.action === "approve" && p.status === "review") {
          status(p, "queued", actor, b.note);
          startClearing(p);
          report(p, "ACSP");
          replace("payments", p);
        } else if (
          b.action === "reject" &&
          ["review", "queued"].includes(p.status)
        ) {
          rejectPayment(p, actor, "MS03", b.note);
        } else if (b.action === "settle" && p.status === "queued") {
          settlePayment(
            p,
            actor,
            p.executionDate > today() ? p.executionDate : today(),
            b.note,
          );
        } else if (b.action === "return" && p.status === "settled") {
          reversal(p, actor, b.note);
        } else
          err(
            409,
            "invalid_status",
            "Action is not permitted for this payment status.",
          );
      }
      return paymentDetail(p);
    });
  });
  app.post("/api/ops/run-due", authenticate, (req, res) => {
    staff(req, true);
    const { asOf } = z.object({ asOf: z.iso.date() }).parse(req.body);
    if (asOf < today() || asOf > dayAfter(today(), 365))
      err(
        400,
        "invalid_date_range",
        "Demo processing date must be today or within one year.",
      );
    send(res, () => runDue(asOf, req.user.id));
  });
  app.get("/api/ops/mandates", authenticate, (req, res) => {
    staff(req, true);
    res.json(read("mandates"));
  });
  app.post("/api/ops/mandates/:id/collect", authenticate, (req, res) => {
    staff(req, true);
    send(res, () => {
      const m = get("mandates", req.params.id);
      if (m.status !== "active")
        err(409, "invalid_status", "Only active mandates can be collected.");
      if (m.lastCollectionDate === today())
        err(
          409,
          "duplicate_collection",
          "This mandate was already collected today.",
        );
      const a = get("accounts", m.accountId),
        u = read("customers").find((c) => c.id === m.customerId),
        recipient = read("accounts").find(
          (x) => compact(x.iban) === m.creditorIban && x.currency === "EUR",
        );
      const p = newPayment(
        m.customerId,
        {
          accountId: a.id,
          beneficiaryId: null,
          debtorName: u.name,
          debtorIban: compact(a.iban),
          creditorName: m.creditorName,
          creditorIban: m.creditorIban,
          recipientAccountId: recipient?.id || null,
          sourceCurrency: "EUR",
          currency: "EUR",
          amountMinor: m.amountMinor,
          sourceAmountMinor: m.amountMinor,
          feeMinor: 0,
          debitTotalMinor: m.amountMinor,
          rate: 1,
          scheme: "direct_debit",
          executionDate: today(),
          frequency: "once",
          reference: m.reference,
          requiresReview: false,
          mandateId: m.id,
          mandateSignedOn: m.signedOn,
        },
        req.user.id,
      );
      m.lastCollectionDate = today();
      replace("mandates", m);
      initiate(p);
      queue(p, req.user.id);
      return paymentDetail(p);
    });
  });
  app.get("/api/ops/messages", authenticate, (req, res) => {
    staff(req, true);
    const filter = z
      .object({
        type: z.string().max(20).optional(),
        q: z.string().max(100).optional(),
        page: z.coerce.number().int().min(1).max(10000).default(1),
        pageSize: z.coerce.number().int().min(1).max(100).default(10),
      })
      .parse(req.query);
    let rows = read("paymentMessages").reverse();
    if (filter.type) rows = rows.filter((m) => m.type === filter.type);
    if (filter.q) {
      const q = filter.q.toLowerCase();
      rows = rows.filter((m) =>
        [m.msgId, m.endToEndId, m.paymentId, m.statusCode].some((v) =>
          String(v || "")
            .toLowerCase()
            .includes(q),
        ),
      );
    }
    res.json({
      items: rows
        .slice(
          (filter.page - 1) * filter.pageSize,
          filter.page * filter.pageSize,
        )
        .map(({ xml, ...m }) => m),
      total: rows.length,
      page: filter.page,
      pageSize: filter.pageSize,
    });
  });
  app.get("/api/ops/disputes", authenticate, (req, res) => {
    staff(req, true);
    res.json(read("disputes"));
  });
  app.post("/api/ops/disputes/:id/resolve", authenticate, (req, res) => {
    staff(req, true);
    const b = z
      .object({ decision: z.enum(["refund", "decline"]), note: str(3, 250) })
      .parse(req.body);
    send(res, () => {
      const d = get("disputes", req.params.id);
      if (d.status !== "open")
        err(409, "invalid_status", "Dispute already resolved.");
      if (b.decision === "refund") {
        const t = get("transactions", d.transactionId),
          v = post(
            t.accountId,
            -t.amountMinor,
            "card_refund",
            "Dispute refund · " + t.description,
            t.reference,
            today(),
            d.id,
          );
        journal(d.id, "card_refund", t.currency, [
          {
            accountId: t.accountId,
            transactionId: v.t.id,
            amountMinor: -t.amountMinor,
          },
          {
            accountId: "card-clearing:" + t.currency,
            amountMinor: t.amountMinor,
          },
        ]);
        d.refundTransactionId = v.t.id;
      }
      d.status = b.decision === "refund" ? "refunded" : "declined";
      d.resolution = b.note;
      d.updatedAt = now();
      replace("disputes", d);
      audit("dispute_" + d.status, req.user.id, { entityId: d.id });
      notify(d.customerId, "Dispute " + d.status, b.note);
      return d;
    });
  });
  app.get("/api/ops/customers", authenticate, (req, res) => {
    staff(req);
    res.json(
      read("customers").map((c) => ({
        id: c.id,
        name: c.name,
        email: c.email,
        country: c.country,
        customerType: c.customerType,
        review:
          read("customerReviews").find((r) => r.customerId === c.id) || null,
      })),
    );
  });
  app.post("/api/ops/customers/:id/review", authenticate, (req, res) => {
    staff(req);
    const b = z
      .object({
        decision: z.enum(["reviewed", "approved", "rejected"]),
        risk: z.enum(["standard", "elevated"]),
        note: str(3, 250),
      })
      .parse(req.body);
    if (b.decision !== "reviewed") staff(req, true);
    send(res, () => {
      const c = get("customers", req.params.id),
        r = read("customerReviews").find((r) => r.customerId === c.id) || {
          id: isoId(),
          customerId: c.id,
        };
      Object.assign(r, {
        status: b.decision,
        risk: b.risk,
        note: b.note,
        updatedAt: now(),
        actorId: req.user.id,
      });
      replace("customerReviews", r);
      audit("customer_review_" + r.status, req.user.id, { entityId: c.id });
      return r;
    });
  });
  app.get("/api/ops/reconciliation", authenticate, (req, res) => {
    staff(req, true);
    const tx = read("transactions"),
      payments = read("payments"),
      j = read("journal"),
      open = read("openingBalances"),
      accounts = read("accounts").map((a) => {
        const booked = tx
            .filter((t) => t.accountId === a.id && t.status === "booked")
            .reduce((n, t) => n + t.amountMinor, 0),
          o = open.find((o) => o.accountId === a.id) || {
            amountMinor: 0,
            initialHoldMinor: 0,
          },
          reserved = payments
            .filter((p) => p.accountId === a.id)
            .reduce((n, p) => n + p.reservedMinor, 0),
          expectedBalance = o.amountMinor + booked,
          expectedAvailable = expectedBalance - o.initialHoldMinor - reserved;
        return {
          accountId: a.id,
          name: a.name,
          currency: a.currency,
          balanceMinor: a.balanceMinor,
          availableMinor: a.availableMinor,
          expectedBalance,
          expectedAvailable,
          reservedMinor: reserved,
          differenceMinor: a.balanceMinor - expectedBalance,
          availableDifferenceMinor: a.availableMinor - expectedAvailable,
        };
      });
    const journalIssues = j
      .filter(
        (x) =>
          x.entries.reduce((n, e) => n + e.amountMinor, 0) !== 0 ||
          x.entries.some(
            (e) =>
              e.transactionId &&
              !tx.some(
                (t) =>
                  t.id === e.transactionId &&
                  t.accountId === e.accountId &&
                  t.amountMinor === e.amountMinor &&
                  t.currency === x.currency,
              ),
          ),
      )
      .map((x) => x.id);
    const unlinked = tx
      .filter(
        (t) =>
          t.paymentId &&
          !j.some((x) => x.entries.some((e) => e.transactionId === t.id)),
      )
      .map((t) => t.id);
    res.json({
      balanced:
        accounts.every(
          (a) => !a.differenceMinor && !a.availableDifferenceMinor,
        ) &&
        !journalIssues.length &&
        !unlinked.length,
      accounts,
      journalCount: j.length,
      journalIssues,
      unlinkedTransactions: unlinked,
      journal: j.slice(-30).reverse(),
    });
  });
  app.get("/api/ops/audit", authenticate, (req, res) => {
    staff(req, true);
    const q = z.string().max(100).optional().parse(req.query.q);
    res.json(
      read("audit")
        .reverse()
        .filter(
          (a) =>
            !q || JSON.stringify(a).toLowerCase().includes(q.toLowerCase()),
        )
        .slice(0, 200),
    );
  });
  return {
    newPayment,
    initiate,
    queue,
    settlePayment,
    post,
    journal,
    notify,
    replace,
    get,
    own,
    paymentDetail,
    rejectPayment,
  };
}
