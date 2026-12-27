import { z } from "zod";
import { randomUUID, createHash } from "node:crypto";
import { read, atomic } from "./store.js";
const now = () => new Date().toISOString(),
  today = () => now().slice(0, 10);
const id = z.string().min(1).max(100),
  str = (n = 100) =>
    z
      .string()
      .trim()
      .min(1)
      .max(n)
      .regex(/^[^\u0000-\u001f\u007f]*$/);
const amount = z.number().int().min(1).max(100000000),
  key = str(100).pipe(z.string().min(8));
const rates = { 3: 180, 6: 220, 12: 280 },
  loanRates = { 12: 490, 24: 530, 36: 580, 60: 640 };
const datePlus = (date, months) => {
  const x = new Date(date + "T12:00:00Z"),
    day = x.getUTCDate();
  x.setUTCDate(1);
  x.setUTCMonth(x.getUTCMonth() + months);
  x.setUTCDate(
    Math.min(
      day,
      new Date(
        Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0),
      ).getUTCDate(),
    ),
  );
  return x.toISOString().slice(0, 10);
};
const hash = (v) =>
  createHash("sha256").update(JSON.stringify(v)).digest("hex");
const depositInput = z.object({
  accountId: id,
  principalMinor: amount.min(10000).max(10000000),
  months: z.union([z.literal(3), z.literal(6), z.literal(12)]),
});
const loanInput = z.object({
  accountId: id,
  principalMinor: amount.min(100000).max(5000000),
  months: z.union([z.literal(12), z.literal(24), z.literal(36), z.literal(60)]),
});
const actionBody = z.object({ idempotencyKey: key });
function schedule(principal, months, bps, start) {
  const rate = bps / 120000,
    payment = Math.round(
      (principal * rate) / (1 - Math.pow(1 + rate, -months)),
    );
  let outstanding = principal;
  return Array.from({ length: months }, (_, i) => {
    const interestMinor = Math.round(outstanding * rate),
      principalMinor =
        i === months - 1
          ? outstanding
          : Math.min(outstanding, payment - interestMinor);
    outstanding -= principalMinor;
    return {
      number: i + 1,
      dueDate: datePlus(start, i + 1),
      principalMinor,
      interestMinor,
      amountMinor: principalMinor + interestMinor,
      remainingMinor: outstanding,
      status: "due",
    };
  });
}
export function registerProducts(app, c) {
  const {
    authenticate,
    err,
    ownedAccount,
    audit,
    replace,
    get,
    post,
    journal,
    notify,
  } = c;
  const personal = (r) => {
    if (!["retail", "private"].includes(r.user.role) || !r.user.customerId)
      err(403, "personal_required", "Personal banking customer required.");
    return r.user.customerId;
  };
  const privateOnly = (r) => {
    personal(r);
    if (r.user.role !== "private")
      err(403, "private_required", "Private banking role required.");
  };
  const admin = (r) => {
    if (r.user.role !== "admin")
      err(403, "staff_required", "Operations administrator required.");
  };
  const own = (r, collection, idValue) => {
    const x = read(collection).find(
      (x) => x.id === idValue && x.customerId === personal(r),
    );
    if (!x) err(404, "not_found", "Product record not found.");
    return x;
  };
  const account = (r, idValue) => {
    personal(r);
    const a = ownedAccount(r, idValue);
    if (a.currency !== "EUR" || a.status !== "active")
      err(409, "account_ineligible", "Active EUR account required.");
    return a;
  };
  const checkAccount = (idValue) => {
    const a = get("accounts", idValue);
    if (a.status !== "active" || a.currency !== "EUR")
      err(409, "account_ineligible", "Product settlement account is inactive.");
    return a;
  };
  const log = (r, x, type, extra = {}) =>
    audit("product_" + type, r.user.id, {
      customerId: x.customerId,
      entityId: x.id,
      ...extra,
    });
  const route = (method, path, fn) =>
    app[method]("/api/products" + path, authenticate, fn);
  const send = (res, fn, status = 200) => res.status(status).json(atomic(fn));
  function perform(r, kind, body, fn) {
    const scope = r.user.id,
      requestHash = hash({ kind, body }),
      old = read("productActions").find(
        (x) => x.actorId === scope && x.key === body.idempotencyKey,
      );
    if (old) {
      if (old.requestHash !== requestHash)
        err(
          409,
          "idempotency_conflict",
          "Key already used for another transaction.",
        );
      return old.result;
    }
    const result = fn();
    replace("productActions", {
      id: randomUUID(),
      actorId: scope,
      key: body.idempotencyKey,
      requestHash,
      result,
      createdAt: now(),
    });
    return result;
  }
  // Signed entries mirror the account and a product-specific liability/asset ledger.
  function booking(
    x,
    minor,
    kind,
    description,
    counters,
    bookingDate = today(),
  ) {
    const a = checkAccount(x.accountId);
    if (minor < 0 && a.availableMinor < -minor)
      err(409, "insufficient_funds", "Insufficient available funds.");
    const ref = randomUUID(),
      { t } = post(a.id, minor, kind, description, x.id, bookingDate, ref);
    journal(ref, kind, "EUR", [
      { accountId: a.id, transactionId: t.id, amountMinor: minor },
      ...counters,
    ]);
    return ref;
  }
  const counter = (accountId, amountMinor) => ({ accountId, amountMinor });
  const make = (r, a, extra) => ({
    id: randomUUID(),
    customerId: personal(r),
    accountId: a.id,
    createdAt: now(),
    ...extra,
  });
  const quoteDeposit = (b) => {
    const rateBps = rates[b.months],
      interestMinor = Math.round(
        (b.principalMinor * rateBps * b.months) / 120000,
      );
    return {
      ...b,
      rateBps,
      interestMinor,
      maturityMinor: b.principalMinor + interestMinor,
      maturityDate: datePlus(today(), b.months),
      earlyClosure: "Principal only; no interest",
    };
  };
  const quoteLoan = (b) => {
    const rateBps = loanRates[b.months],
      items = schedule(b.principalMinor, b.months, rateBps, today());
    return {
      ...b,
      rateBps,
      installmentMinor: items[0].amountMinor,
      totalInterestMinor: items.reduce((s, x) => s + x.interestMinor, 0),
      totalRepaymentMinor: items.reduce((s, x) => s + x.amountMinor, 0),
      schedule: items,
    };
  };
  const positionView = (x) => {
    const inst = get("investmentInstruments", x.instrumentId),
      valueMinor = x.units * inst.priceMinor;
    return {
      ...x,
      instrument: inst,
      valueMinor,
      unrealizedMinor: valueMinor - x.costMinor,
    };
  };
  route("get", "/overview", (r, res) => {
    const cid = personal(r),
      owned = (n) => read(n).filter((x) => x.customerId === cid);
    res.json({
      accounts: owned("accounts").filter(
        (a) => a.currency === "EUR" && a.status === "active",
      ),
      goals: owned("savingsGoals"),
      deposits: owned("deposits"),
      loans: owned("loans"),
      instruments:
        r.user.role === "private" ? read("investmentInstruments") : [],
      positions:
        r.user.role === "private"
          ? owned("investmentPositions").map(positionView)
          : [],
      trades:
        r.user.role === "private" ? owned("investmentTrades").reverse() : [],
      rates,
      loanRates,
    });
  });
  route("post", "/goals", (r, res) => {
    const b = z
        .object({
          accountId: id,
          name: str(80),
          targetMinor: amount,
          idempotencyKey: key,
        })
        .parse(r.body),
      a = account(r, b.accountId);
    send(
      res,
      () =>
        perform(r, "goal_create", b, () => {
          const x = make(r, a, {
            name: b.name,
            targetMinor: b.targetMinor,
            balanceMinor: 0,
            status: "active",
            history: [],
          });
          replace("savingsGoals", x);
          log(r, x, "goal_created");
          return x;
        }),
      201,
    );
  });
  route("post", "/goals/:id/move", (r, res) => {
    const x = own(r, "savingsGoals", r.params.id),
      b = z
        .object({
          direction: z.enum(["fund", "withdraw"]),
          amountMinor: amount,
          idempotencyKey: key,
        })
        .parse(r.body);
    send(res, () =>
      perform(r, "goal_move:" + x.id, b, () => {
        if (x.status !== "active")
          err(409, "invalid_status", "Goal is closed.");
        const delta = b.direction === "fund" ? b.amountMinor : -b.amountMinor;
        if (x.balanceMinor + delta < 0)
          err(409, "goal_insufficient", "Goal balance is insufficient.");
        const ref = booking(
          x,
          -delta,
          "savings_goal",
          x.name + " · " + b.direction,
          [counter("goal:" + x.id, delta)],
        );
        x.balanceMinor += delta;
        x.history.push({
          direction: b.direction,
          amountMinor: b.amountMinor,
          at: now(),
          reference: ref,
        });
        replace("savingsGoals", x);
        log(r, x, "goal_" + b.direction, { amountMinor: b.amountMinor });
        return x;
      }),
    );
  });
  route("post", "/goals/:id/close", (r, res) => {
    const x = own(r, "savingsGoals", r.params.id),
      b = actionBody.parse(r.body);
    send(res, () =>
      perform(r, "goal_close:" + x.id, b, () => {
        if (x.status !== "active" || x.balanceMinor !== 0)
          err(
            409,
            "invalid_status",
            "Withdraw remaining funds before closing.",
          );
        x.status = "closed";
        replace("savingsGoals", x);
        log(r, x, "goal_closed");
        return x;
      }),
    );
  });
  route("post", "/deposits/quote", (r, res) => {
    const b = depositInput.parse(r.body);
    account(r, b.accountId);
    res.json(quoteDeposit(b));
  });
  route("post", "/deposits", (r, res) => {
    const b = depositInput
        .extend({
          idempotencyKey: key,
          confirmed: z.literal(true),
          expectedRateBps: z.number().int(),
        })
        .parse(r.body),
      a = account(r, b.accountId);
    send(
      res,
      () =>
        perform(r, "deposit_open", b, () => {
          const q = quoteDeposit(b);
          if (b.expectedRateBps !== q.rateBps)
            err(409, "quote_changed", "Rate changed. Request a fresh quote.");
          const x = make(r, a, {
            principalMinor: q.principalMinor,
            months: q.months,
            rateBps: q.rateBps,
            interestMinor: q.interestMinor,
            maturityMinor: q.maturityMinor,
            maturityDate: q.maturityDate,
            status: "active",
            openedOn: today(),
          });
          booking(x, -x.principalMinor, "term_deposit", "Term deposit opened", [
            counter("deposit:" + x.id, x.principalMinor),
          ]);
          replace("deposits", x);
          log(r, x, "deposit_opened");
          return x;
        }),
      201,
    );
  });
  function closeDeposit(r, x, mature, asOf) {
    if (x.status !== "active")
      err(409, "invalid_status", "Deposit already closed.");
    if (mature && asOf < x.maturityDate)
      err(409, "not_due", "Deposit has not reached maturity.");
    if (!mature && today() >= x.maturityDate)
      err(
        409,
        "maturity_due",
        "Request maturity processing instead of early closure.",
      );
    const interest = mature ? x.interestMinor : 0;
    booking(
      x,
      x.principalMinor + interest,
      "term_deposit",
      mature ? "Deposit maturity" : "Deposit early closure",
      [
        counter("deposit:" + x.id, -x.principalMinor),
        counter("interest:expense", -interest),
      ],
      asOf,
    );
    x.status = mature ? "matured" : "closed_early";
    x.paidMinor = x.principalMinor + interest;
    x.closedOn = asOf;
    replace("deposits", x);
    log(r, x, "deposit_" + x.status);
    notify(
      x.customerId,
      "Deposit " + x.status,
      "Funds credited to your settlement account.",
    );
    return x;
  }
  route("post", "/deposits/:id/close", (r, res) => {
    const x = own(r, "deposits", r.params.id),
      b = z
        .object({ idempotencyKey: key, confirmed: z.literal(true) })
        .parse(r.body);
    send(res, () =>
      perform(r, "deposit_close:" + x.id, b, () =>
        closeDeposit(r, x, false, today()),
      ),
    );
  });
  route("post", "/loans/quote", (r, res) => {
    const b = loanInput.parse(r.body);
    account(r, b.accountId);
    res.json(quoteLoan(b));
  });
  route("post", "/loans", (r, res) => {
    const b = loanInput
        .extend({
          purpose: str(100),
          incomeMinor: amount,
          expensesMinor: z.number().int().min(0).max(100000000),
          confirmed: z.literal(true),
          expectedRateBps: z.number().int(),
          idempotencyKey: key,
        })
        .parse(r.body),
      a = account(r, b.accountId);
    send(
      res,
      () =>
        perform(r, "loan_apply", b, () => {
          const q = quoteLoan(b);
          if (q.rateBps !== b.expectedRateBps)
            err(409, "quote_changed", "Rate changed. Request another quote.");
          const x = make(r, a, {
            principalMinor: q.principalMinor,
            months: q.months,
            rateBps: q.rateBps,
            installmentMinor: q.installmentMinor,
            totalInterestMinor: q.totalInterestMinor,
            totalRepaymentMinor: q.totalRepaymentMinor,
            purpose: b.purpose,
            incomeMinor: b.incomeMinor,
            expensesMinor: b.expensesMinor,
            affordabilityFlag:
              b.incomeMinor - b.expensesMinor >= q.installmentMinor
                ? "within_demo_threshold"
                : "manual_review",
            outstandingMinor: 0,
            status: "pending",
            schedule: q.schedule,
            history: [{ status: "pending", at: now(), actorId: r.user.id }],
          });
          replace("loans", x);
          log(r, x, "loan_applied");
          return x;
        }),
      201,
    );
  });
  route("post", "/loans/:id/repay", (r, res) => {
    const x = own(r, "loans", r.params.id),
      b = z
        .object({
          idempotencyKey: key,
          installmentNumber: z.number().int().min(1).max(60),
        })
        .parse(r.body);
    send(res, () =>
      perform(r, "loan_repay:" + x.id, b, () => {
        if (x.status !== "active")
          err(409, "invalid_status", "Loan is not active.");
        const next = x.schedule.find((s) => s.status === "due");
        if (!next || next.number !== b.installmentNumber)
          err(
            409,
            "installment_mismatch",
            "Select the next unpaid installment.",
          );
        booking(
          x,
          -next.amountMinor,
          "loan_repayment",
          "Loan installment " + next.number,
          [
            counter("loan:" + x.id, next.principalMinor),
            counter("interest:income", next.interestMinor),
          ],
        );
        next.status = "paid";
        next.paidOn = today();
        x.outstandingMinor -= next.principalMinor;
        if (!x.outstandingMinor) {
          x.status = "repaid";
          x.history.push({ status: "repaid", at: now(), actorId: r.user.id });
        }
        replace("loans", x);
        log(r, x, "loan_repaid_installment", { number: next.number });
        return x;
      }),
    );
  });
  route("get", "/loans/:id/schedule", (r, res) => {
    const x = own(r, "loans", r.params.id);
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="loan-schedule.csv"',
    );
    res
      .type("text/csv")
      .send(
        "Installment,Due date,Principal EUR,Interest EUR,Total EUR,Remaining principal EUR,Status\n" +
          x.schedule
            .map((s) =>
              [
                s.number,
                s.dueDate,
                (s.principalMinor / 100).toFixed(2),
                (s.interestMinor / 100).toFixed(2),
                (s.amountMinor / 100).toFixed(2),
                (s.remainingMinor / 100).toFixed(2),
                s.status,
              ].join(","),
            )
            .join("\n"),
      );
  });
  const tradeInput = z.object({
    accountId: id,
    instrumentId: id,
    side: z.enum(["buy", "sell"]),
    units: z.number().int().min(1).max(10000),
  });
  const tradeQuote = (b) => {
    const inst = get("investmentInstruments", b.instrumentId);
    return {
      ...b,
      instrument: inst,
      priceMinor: inst.priceMinor,
      totalMinor: inst.priceMinor * b.units,
    };
  };
  route("post", "/investments/quote", (r, res) => {
    privateOnly(r);
    const b = tradeInput.parse(r.body);
    account(r, b.accountId);
    res.json(tradeQuote(b));
  });
  route("post", "/investments/trade", (r, res) => {
    privateOnly(r);
    const b = tradeInput
        .extend({
          idempotencyKey: key,
          confirmed: z.literal(true),
          expectedPriceMinor: amount,
        })
        .parse(r.body),
      a = account(r, b.accountId);
    send(
      res,
      () =>
        perform(r, "investment_trade", b, () => {
          const q = tradeQuote(b);
          if (q.priceMinor !== b.expectedPriceMinor)
            err(409, "quote_changed", "Demo price changed. Refresh quote.");
          let p =
            read("investmentPositions").find(
              (x) =>
                x.customerId === r.user.customerId &&
                x.instrumentId === b.instrumentId,
            ) ||
            make(r, a, {
              instrumentId: b.instrumentId,
              units: 0,
              costMinor: 0,
              realizedMinor: 0,
            });
          if (p.accountId !== a.id)
            err(
              409,
              "settlement_account_mismatch",
              "Use the existing position settlement account.",
            );
          const trade = make(r, a, {
            positionId: p.id,
            instrumentId: b.instrumentId,
            side: b.side,
            units: b.units,
            priceMinor: q.priceMinor,
            totalMinor: q.totalMinor,
            realizedMinor: 0,
          });
          if (b.side === "buy") {
            booking(
              trade,
              -q.totalMinor,
              "investment_trade",
              "Demo buy · " + q.instrument.name,
              [counter("investment:" + p.id, q.totalMinor)],
            );
            p.units += b.units;
            p.costMinor += q.totalMinor;
          } else {
            if (p.units < b.units)
              err(409, "insufficient_units", "Not enough units to sell.");
            const basis =
              b.units === p.units
                ? p.costMinor
                : Math.round((p.costMinor * b.units) / p.units);
            trade.realizedMinor = q.totalMinor - basis;
            booking(
              trade,
              q.totalMinor,
              "investment_trade",
              "Demo sell · " + q.instrument.name,
              [
                counter("investment:" + p.id, -basis),
                counter("investment:pnl", -trade.realizedMinor),
              ],
            );
            p.units -= b.units;
            p.costMinor -= basis;
            p.realizedMinor += trade.realizedMinor;
          }
          replace("investmentPositions", p);
          replace("investmentTrades", trade);
          log(r, trade, "investment_" + b.side, { units: b.units });
          return { trade, position: positionView(p) };
        }),
      201,
    );
  });
  app.get("/api/ops/products", authenticate, (r, res) => {
    admin(r);
    res.json({
      loans: read("loans"),
      deposits: read("deposits"),
      instruments: read("investmentInstruments"),
    });
  });
  app.post("/api/ops/products/loans/:id/decision", authenticate, (r, res) => {
    admin(r);
    const b = z
      .object({ decision: z.enum(["approve", "decline"]), note: str(180) })
      .parse(r.body);
    send(res, () => {
      const x = get("loans", r.params.id);
      if (x.status !== "pending")
        err(409, "invalid_status", "Loan already decided.");
      x.status = b.decision === "approve" ? "approved" : "declined";
      x.history.push({
        status: x.status,
        at: now(),
        actorId: r.user.id,
        note: b.note,
      });
      replace("loans", x);
      log(r, x, "loan_" + x.status, { note: b.note });
      notify(x.customerId, "Loan application " + x.status, b.note);
      return x;
    });
  });
  app.post("/api/ops/products/loans/:id/disburse", authenticate, (r, res) => {
    admin(r);
    send(res, () => {
      const x = get("loans", r.params.id);
      if (x.status !== "approved")
        err(409, "invalid_status", "Only approved loans can be disbursed.");
      booking(
        x,
        x.principalMinor,
        "loan_disbursement",
        "Demo loan disbursement",
        [counter("loan:" + x.id, -x.principalMinor)],
      );
      x.status = "active";
      x.disbursedOn = today();
      x.outstandingMinor = x.principalMinor;
      x.schedule = schedule(
        x.principalMinor,
        x.months,
        x.rateBps,
        x.disbursedOn,
      );
      x.history.push({ status: "active", at: now(), actorId: r.user.id });
      replace("loans", x);
      log(r, x, "loan_disbursed");
      notify(
        x.customerId,
        "Loan disbursed",
        "Demo proceeds credited to your account.",
      );
      return x;
    });
  });
  app.post("/api/ops/products/maturities", authenticate, (r, res) => {
    admin(r);
    const { asOf } = z.object({ asOf: z.iso.date() }).parse(r.body);
    if (asOf < today() || asOf > datePlus(today(), 60))
      err(422, "invalid_date", "Simulation date must fall within five years.");
    const due = read("deposits").filter(
        (d) => d.status === "active" && d.maturityDate <= asOf,
      ),
      results = [];
    for (const x of due) {
      try {
        results.push({
          id: x.id,
          status: atomic(() => closeDeposit(r, x, true, asOf)).status,
        });
      } catch (e) {
        results.push({ id: x.id, status: "failed", message: e.message });
      }
    }
    res.json({ asOf, results });
  });
  app.put("/api/ops/products/instruments/:id", authenticate, (r, res) => {
    admin(r);
    const { priceMinor } = z
      .object({ priceMinor: amount.max(1000000) })
      .parse(r.body);
    send(res, () => {
      const x = get("investmentInstruments", r.params.id);
      x.priceMinor = priceMinor;
      x.updatedAt = now();
      replace("investmentInstruments", x);
      log(r, x, "instrument_price_updated", { priceMinor });
      return x;
    });
  });
  app.get("/api/ops/products/reconciliation", authenticate, (r, res) => {
    admin(r);
    const ledger = read("journal").flatMap((j) => j.entries);
    const rows = [];
    const reconcile = (x, type, expectedMinor) => {
      const bookedMinor = ledger
        .filter((e) => e.accountId === type + ":" + x.id)
        .reduce((s, e) => s + e.amountMinor, 0);
      rows.push({
        id: x.id,
        type,
        customerId: x.customerId,
        expectedMinor,
        bookedMinor,
        balanced: expectedMinor === bookedMinor,
      });
    };
    for (const x of read("savingsGoals")) reconcile(x, "goal", x.balanceMinor);
    for (const x of read("deposits"))
      reconcile(x, "deposit", x.status === "active" ? x.principalMinor : 0);
    for (const x of read("loans")) reconcile(x, "loan", -x.outstandingMinor);
    for (const x of read("investmentPositions"))
      reconcile(x, "investment", x.costMinor);
    res.json({ balanced: rows.every((x) => x.balanced), rows });
  });
}
