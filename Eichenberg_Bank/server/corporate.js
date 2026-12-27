import { z } from "zod";
import { randomUUID, createHash } from "node:crypto";
import { read, mutate, atomic, passwordHash } from "./store.js";
import { compact, validIban, sepaCountries } from "./iban.js";
import {
  isoId,
  batchXML,
  batchStatusXML,
  parseBatchInitiation,
  validateISO,
} from "./iso.js";
const today = () => new Date().toISOString().slice(0, 10),
  now = () => new Date().toISOString();
const amount = z.number().int().min(1).max(100000000),
  id = z.string().min(1).max(100);
const str = (max = 140) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .regex(/^[^\u0000-\u001f\u007f]*$/);
const key = str(100).pipe(z.string().min(8));
const role = z.enum(["maker", "checker", "approver", "viewer"]);
const signature = (v) =>
  createHash("sha256").update(JSON.stringify(v)).digest("hex");
const sum = (rows) => rows.reduce((n, r) => n + r.amountMinor, 0);
const batchInput = z.object({
  accountId: id,
  label: str(80),
  executionDate: z.iso.date(),
  rows: z
    .array(
      z.object({ beneficiaryId: id, amountMinor: amount, reference: str() }),
    )
    .min(1)
    .max(30),
  idempotencyKey: key,
});
const payrollInput = z.object({
  accountId: id,
  period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  executionDate: z.iso.date(),
  idempotencyKey: key,
});
const policySchema = z.object({
  singleLimitMinor: amount,
  batchLimitMinor: amount,
  dailyLimitMinor: amount,
  dualApprovalThresholdMinor: amount,
});
const otpSchema = z.object({
  challengeId: z.uuid(),
  code: z.string().regex(/^\d{6}$/),
});
export function registerCorporate(app, c) {
  const {
    authenticate,
    err,
    ownedAccount,
    audit,
    issueChallenge,
    takeChallenge,
    replace,
    get,
    newPayment,
    initiate,
    queue,
    settlePayment,
    notify,
    rejectPayment,
  } = c;
  const corp = (r, roles) => {
    if (
      r.user.role !== "business" ||
      !r.user.customerId ||
      (roles && !roles.includes(r.user.corporateRole))
    )
      err(
        403,
        "corporate_permission",
        "Corporate role does not permit this action.",
      );
    return r.user.customerId;
  };
  const admin = (r) => {
    if (r.user.role !== "admin")
      err(403, "staff_required", "Operations administrator required.");
  };
  const log = (r, b, type, extra = {}) =>
    audit("corporate_" + type, r.user.id, {
      customerId: b.customerId,
      entityId: b.id,
      ...extra,
    });
  const policy = (cid) => get("corporatePolicies", cid);
  const own = (r, collection, idValue) => {
    const row = read(collection).find(
      (x) => x.id === idValue && x.customerId === corp(r),
    );
    if (!row) err(404, "not_found", "Corporate record not found.");
    return row;
  };
  const acct = (r, idValue) => {
    const a = ownedAccount(r, idValue);
    if (a.currency !== "EUR" || a.status !== "active" || a.type !== "business")
      err(
        409,
        "account_ineligible",
        "An active EUR business account is required.",
      );
    return a;
  };
  const checkDate = (d) => {
    const end = new Date();
    end.setUTCFullYear(end.getUTCFullYear() + 1);
    if (d < today() || d > end.toISOString().slice(0, 10))
      err(
        422,
        "invalid_execution_date",
        "Execution date must be within the next year.",
      );
  };
  function checkLimits(b, p, includeDaily = false, asOf = b.executionDate) {
    if (
      b.rows.some((r) => r.amountMinor > p.singleLimitMinor) ||
      b.totalMinor > p.batchLimitMinor
    )
      err(
        422,
        "corporate_limit",
        "A transaction or batch exceeds the configured limit.",
      );
    if (includeDaily) {
      const previous = read("corporateBatches")
        .filter(
          (x) =>
            x.id !== b.id &&
            x.customerId === b.customerId &&
            x.executedAt &&
            (x.executedOn || x.executionDate) === asOf,
        )
        .reduce((n, x) => n + x.totalMinor, 0);
      if (previous + b.totalMinor > p.dailyLimitMinor)
        err(422, "daily_limit", "Corporate batch daily limit exceeded.");
    }
  }
  function publicBatch(b) {
    const { sourceXML, payloadHash, idempotencyKey, ...safe } = b;
    const payments = read("payments");
    const rows = b.rows.map((r) => {
      const p = payments.find((p) => p.id === r.paymentId);
      return {
        ...r,
        status: p?.status || r.status || "pending",
        reasonCode: p?.reasonCode || r.reasonCode || null,
      };
    });
    const statuses = rows.map((r) => r.status);
    let status = b.status;
    if (b.executedAt)
      status = statuses.every((s) => s === "settled")
        ? "settled"
        : statuses.every((s) =>
              ["rejected", "returned", "cancelled"].includes(s),
            )
          ? "failed"
          : statuses.some((s) => ["queued", "review"].includes(s))
            ? "in_clearing"
            : "partial";
    return {
      ...safe,
      rows,
      status,
      settledMinor: sum(rows.filter((r) => r.status === "settled")),
      reservedMinor: sum(rows.filter((r) => r.status === "queued")),
      failedMinor: sum(
        rows.filter((r) =>
          ["rejected", "returned", "cancelled"].includes(r.status),
        ),
      ),
    };
  }
  function saveDraft(r, a, input, rows, kind, extra = {}) {
    const cid = corp(r, ["owner", "maker"]),
      hash = signature(input);
    const existing = read("corporateBatches").find(
      (x) => x.customerId === cid && x.idempotencyKey === input.idempotencyKey,
    );
    if (existing) {
      if (existing.payloadHash !== hash)
        err(
          409,
          "idempotency_conflict",
          "That key was already used for different data.",
        );
      return publicBatch(existing);
    }
    checkDate(input.executionDate);
    if (rows.length < 1 || rows.length > 30)
      err(422, "batch_size", "A batch requires 1–30 transactions.");
    const b = {
      id: randomUUID(),
      customerId: cid,
      accountId: a.id,
      debtorName: get("customers", cid).name,
      debtorIban: a.iban,
      label: input.label || "Payroll " + input.period,
      kind,
      executionDate: input.executionDate,
      totalMinor: sum(rows),
      rows: rows.map((x) => ({
        id: randomUUID(),
        instructionId: isoId(),
        endToEndId: isoId(),
        ...x,
        status: "pending",
      })),
      messageId: isoId(),
      paymentInfoId: isoId(),
      createdBy: r.user.id,
      createdAt: now(),
      status: "draft",
      approvals: [],
      history: [],
      idempotencyKey: input.idempotencyKey,
      payloadHash: hash,
      ...extra,
    };
    if (b.rows.some((x) => compact(x.creditorIban) === compact(a.iban)))
      err(
        422,
        "self_payment",
        "Source and beneficiary accounts must be different.",
      );
    if (
      b.rows.some(
        (x) =>
          !Number.isSafeInteger(x.amountMinor) ||
          x.amountMinor <= 0 ||
          x.amountMinor > 100000000,
      )
    )
      err(422, "invalid_amount", "Transaction amount out of range.");
    if (
      read("payments").some(
        (p) =>
          p.customerId === cid &&
          (p.initiationMessageId === b.messageId ||
            b.rows.some((r) => r.endToEndId === p.endToEndId)),
      ) ||
      read("corporateBatches").some(
        (x) =>
          x.customerId === cid &&
          (x.messageId === b.messageId ||
            x.rows.some((y) =>
              b.rows.some((z) => z.endToEndId === y.endToEndId),
            )),
      )
    )
      err(
        409,
        "duplicate_message",
        "Message ID or end-to-end reference already exists.",
      );
    if (
      b.period &&
      read("corporateBatches").some(
        (x) =>
          x.customerId === cid &&
          x.period === b.period &&
          !["rejected", "cancelled"].includes(x.status),
      )
    )
      err(
        409,
        "duplicate_payroll",
        "A payroll batch already exists for this period.",
      );
    checkLimits(b, policy(cid));
    transition(r, b, "draft", "Draft created");
    return publicBatch(b);
  }
  function transition(r, b, status, note) {
    b.status = status;
    b.updatedAt = now();
    b.history.push({ status, actorId: r.user.id, at: b.updatedAt, note });
    replace("corporateBatches", b);
    log(r, b, status, { note });
  }
  const send = (res, fn, status = 200) => res.status(status).json(atomic(fn));
  const route = (method, path, handler) =>
    app[method]("/api/corporate" + path, authenticate, handler);
  const publicMember = (u) => ({
    id: u.id,
    name: u.name,
    username: u.username,
    email: u.email,
    corporateRole: u.corporateRole,
    status: u.status,
  });
  route("get", "/overview", (r, res) => {
    const cid = corp(r);
    const batches = read("corporateBatches")
      .filter((b) => b.customerId === cid)
      .map(publicBatch)
      .reverse();
    res.json({
      company: get("customers", cid),
      policy: policy(cid),
      accounts: read("accounts").filter((a) => a.customerId === cid),
      batches,
      employees: read("employees").filter((e) => e.customerId === cid),
      members: read("users")
        .filter((u) => u.customerId === cid)
        .map(publicMember),
      beneficiaries: read("beneficiaries").filter(
        (b) =>
          b.customerId === cid &&
          b.status === "verified" &&
          b.currency === "EUR",
      ),
      role: r.user.corporateRole,
    });
  });
  route("get", "/batches/:id", (r, res) =>
    res.json(publicBatch(own(r, "corporateBatches", r.params.id))),
  );
  route("post", "/batches", (r, res) => {
    corp(r, ["owner", "maker"]);
    const b = batchInput.parse(r.body),
      a = acct(r, b.accountId);
    send(
      res,
      () =>
        saveDraft(
          r,
          a,
          b,
          b.rows.map((row) => {
            const ben = own(r, "beneficiaries", row.beneficiaryId);
            if (
              compact(ben.iban) === compact(a.iban) ||
              ben.status !== "verified" ||
              ben.currency !== "EUR" ||
              !validIban(ben.iban) ||
              !sepaCountries.includes(compact(ben.iban).slice(0, 2))
            )
              err(
                422,
                "invalid_beneficiary",
                "Verified EUR SEPA beneficiary required.",
              );
            return { ...row, creditorName: ben.name, creditorIban: ben.iban };
          }),
          "supplier",
        ),
      201,
    );
  });
  route("post", "/payroll", (r, res) => {
    const cid = corp(r, ["owner", "maker"]),
      b = payrollInput.parse(r.body),
      a = acct(r, b.accountId);
    send(
      res,
      () =>
        saveDraft(
          r,
          a,
          b,
          read("employees")
            .filter((x) => x.customerId === cid && x.active)
            .map((e) => ({
              employeeId: e.id,
              creditorName: e.name,
              creditorIban: e.iban,
              amountMinor: e.salaryMinor,
              reference: "Payroll " + b.period,
            })),
          "payroll",
          { period: b.period },
        ),
      201,
    );
  });
  async function parseImport(r) {
    const cid = corp(r, ["owner", "maker"]),
      input = z
        .object({
          xml: z.string().min(10).max(100000),
          label: str(80),
          idempotencyKey: key,
        })
        .parse(r.body);
    const validation = await validateISO("pain.001", input.xml);
    if (!validation.valid)
      err(422, "invalid_xml", validation.errors.slice(0, 3).join(" "));
    let b;
    try {
      b = parseBatchInitiation(input.xml);
    } catch (e) {
      err(422, "invalid_batch_xml", e.message);
    }
    const a = read("accounts").find(
      (x) => x.customerId === cid && compact(x.iban) === compact(b.debtorIban),
    );
    if (!a)
      err(
        404,
        "account_not_found",
        "Debtor account not owned by this company.",
      );
    acct(r, a.id);
    if (b.debtorName !== get("customers", cid).name)
      err(422, "debtor_mismatch", "Debtor name must match company.");
    checkDate(b.executionDate);
    for (const row of b.rows) {
      if (!sepaCountries.includes(compact(row.creditorIban).slice(0, 2)))
        err(422, "invalid_beneficiary", "SEPA IBAN required.");
      if (compact(row.creditorIban) === compact(a.iban))
        err(422, "self_payment", "Cannot pay the source account.");
    }
    checkLimits(b, policy(cid));
    return { input, b, a, validation };
  }
  route("post", "/xml/preview", async (r, res) => {
    const { b, validation } = await parseImport(r);
    res.json({ ...b, validation });
  });
  route("post", "/xml/import", async (r, res) => {
    const { input, b, a } = await parseImport(r);
    send(
      res,
      () =>
        saveDraft(
          r,
          a,
          { ...input, executionDate: b.executionDate },
          b.rows,
          "xml",
          {
            messageId: b.messageId,
            paymentInfoId: b.paymentInfoId,
            sourceXML: input.xml,
          },
        ),
      201,
    );
  });
  route("get", "/batches/:id/xml/:type", async (r, res) => {
    const b = own(r, "corporateBatches", r.params.id),
      type = r.params.type;
    if (!["pain.001", "pain.002"].includes(type))
      err(404, "not_found", "Unsupported report.");
    if (type === "pain.002" && !b.executedAt)
      err(409, "report_unavailable", "Batch has not been executed.");
    const xml =
      type === "pain.001"
        ? b.sourceXML || batchXML(b)
        : batchStatusXML(publicBatch(b));
    const validation = await validateISO(type, xml);
    res.json({ type, xml, validation });
  });
  route("post", "/batches/:id/submit", (r, res) => {
    corp(r, ["owner", "maker"]);
    send(res, () => {
      const b = own(r, "corporateBatches", r.params.id);
      if (b.status !== "draft" || b.createdBy !== r.user.id)
        err(409, "invalid_status", "Only the creator may submit a draft.");
      checkDate(b.executionDate);
      const p = policy(b.customerId);
      checkLimits(b, p);
      b.requiredApprovals =
        b.totalMinor >= p.dualApprovalThresholdMinor ? 2 : 1;
      b.policySnapshot = p;
      transition(r, b, "pending_first", "Submitted for independent approval");
      return publicBatch(b);
    });
  });
  function approvable(r) {
    corp(r, ["owner", "checker", "approver"]);
    const b = own(r, "corporateBatches", r.params.id),
      stage =
        b.status === "pending_first"
          ? 1
          : b.status === "pending_second"
            ? 2
            : 0;
    if (!stage) err(409, "invalid_status", "Batch is not awaiting approval.");
    if (
      b.createdBy === r.user.id ||
      b.approvals.some((a) => a.actorId === r.user.id)
    )
      err(
        403,
        "segregation_of_duties",
        "Maker and previous approvers cannot approve this stage.",
      );
    if (
      !(stage === 1 ? ["owner", "checker"] : ["owner", "approver"]).includes(
        r.user.corporateRole,
      )
    )
      err(
        403,
        "approval_stage",
        "An independent approver for this stage is required.",
      );
    return { b, stage };
  }
  route("post", "/batches/:id/challenge", (r, res) => {
    const { b, stage } = approvable(r);
    res.json(
      issueChallenge("corporate_approval", r.user.id, {
        batchId: b.id,
        stage,
        version: b.updatedAt,
      }),
    );
  });
  route("post", "/batches/:id/approve", (r, res) => {
    const { b, stage } = approvable(r),
      body = otpSchema.parse(r.body);
    const ch = read("challenges").find((c) => c.id === body.challengeId);
    if (
      !ch ||
      ch.userId !== r.user.id ||
      ch.batchId !== b.id ||
      ch.stage !== stage ||
      ch.version !== b.updatedAt
    )
      err(
        400,
        "challenge_mismatch",
        "Verification not bound to this approval.",
      );
    takeChallenge(body.challengeId, "corporate_approval", body.code);
    send(res, () => {
      b.approvals.push({
        actorId: r.user.id,
        name: r.user.name,
        stage,
        at: now(),
      });
      transition(
        r,
        b,
        stage < b.requiredApprovals ? "pending_second" : "approved",
        "Stage " + stage + " approved",
      );
      return publicBatch(b);
    });
  });
  route("post", "/batches/:id/reject", (r, res) => {
    const { b } = approvable(r),
      { note } = z.object({ note: str(180) }).parse(r.body);
    send(res, () => {
      transition(r, b, "rejected", note);
      return publicBatch(b);
    });
  });
  route("post", "/batches/:id/cancel", (r, res) => {
    corp(r, ["owner", "maker"]);
    send(res, () => {
      const b = own(r, "corporateBatches", r.params.id);
      if (
        !["draft", "pending_first", "pending_second", "approved"].includes(
          b.status,
        ) ||
        !(b.createdBy === r.user.id || r.user.corporateRole === "owner")
      )
        err(409, "invalid_status", "Batch cannot be cancelled by this user.");
      transition(r, b, "cancelled", "Cancelled before clearing");
      return publicBatch(b);
    });
  });
  function execute(r, b, asOf) {
    if (b.status !== "approved" || b.executedAt)
      err(
        409,
        "invalid_status",
        "Only an approved, unexecuted batch may be released.",
      );
    if (asOf < b.executionDate)
      err(409, "not_due", "The batch execution date has not arrived.");
    const p = policy(b.customerId);
    checkLimits(b, p, true, asOf);
    if (b.totalMinor >= p.dualApprovalThresholdMinor && b.approvals.length < 2)
      err(
        409,
        "policy_changed",
        "Approval policy changed; cancel and create a new batch.",
      );
    const a = get("accounts", b.accountId);
    if (a.status !== "active" || a.currency !== "EUR")
      err(409, "account_ineligible", "Source account is not active.");
    for (const row of b.rows) {
      const ben = row.beneficiaryId
        ? read("beneficiaries").find(
            (x) => x.id === row.beneficiaryId && x.customerId === b.customerId,
          )
        : null;
      const employee = row.employeeId
        ? read("employees").find(
            (x) => x.id === row.employeeId && x.customerId === b.customerId,
          )
        : null;
      if (
        (row.beneficiaryId &&
          (!ben ||
            ben.status !== "verified" ||
            compact(ben.iban) !== compact(row.creditorIban))) ||
        (row.employeeId &&
          (!employee ||
            !employee.active ||
            compact(employee.iban) !== compact(row.creditorIban) ||
            employee.salaryMinor !== row.amountMinor))
      ) {
        row.status = "rejected";
        row.reasonCode = "MS03";
        continue;
      }
      const dest = read("accounts").find(
        (x) =>
          compact(x.iban) === compact(row.creditorIban) && x.currency === "EUR",
      );
      const q = {
        accountId: a.id,
        beneficiaryId: row.beneficiaryId || null,
        debtorName: b.debtorName,
        debtorIban: b.debtorIban,
        creditorName: row.creditorName,
        creditorIban: row.creditorIban,
        recipientAccountId: dest?.id || null,
        sourceCurrency: "EUR",
        currency: "EUR",
        amountMinor: row.amountMinor,
        sourceAmountMinor: row.amountMinor,
        feeMinor: 0,
        debitTotalMinor: row.amountMinor,
        rate: 1,
        availableMinor: get("accounts", a.id).availableMinor,
        canFund: get("accounts", a.id).availableMinor >= row.amountMinor,
        scheme: "sepa",
        executionDate: b.executionDate,
        frequency: "once",
        reference: row.reference,
        requiresReview: false,
      };
      const payment = newPayment(b.customerId, q, r.user.id, {
        batchId: b.id,
        batchItemId: row.id,
        instructionId: row.instructionId,
        endToEndId: row.endToEndId,
      });
      row.paymentId = payment.id;
      initiate(payment);
      queue(payment, r.user.id, asOf);
    }
    b.executedAt = now();
    b.executedOn = asOf;
    transition(r, b, "executed", "Released to simulated clearing");
    notify(b.customerId, "Corporate batch released", b.label);
    return publicBatch(b);
  }
  route("post", "/batches/:id/execute", (r, res) => {
    corp(r, ["owner", "maker"]);
    send(res, () => {
      const b = own(r, "corporateBatches", r.params.id);
      if (r.user.corporateRole !== "owner" && b.createdBy !== r.user.id)
        err(
          403,
          "corporate_permission",
          "Only the maker or owner can release this batch.",
        );
      return execute(r, b, today());
    });
  });
  route("get", "/audit", (r, res) => {
    const cid = corp(r);
    res.json(
      read("audit")
        .filter((x) => x.customerId === cid && x.type.startsWith("corporate_"))
        .reverse()
        .slice(0, 200),
    );
  });
  route("put", "/policy", (r, res) => {
    const cid = corp(r, ["owner"]),
      p = policySchema.parse(r.body);
    if (
      p.singleLimitMinor > p.batchLimitMinor ||
      p.batchLimitMinor > p.dailyLimitMinor ||
      p.dualApprovalThresholdMinor > p.batchLimitMinor
    )
      err(
        422,
        "invalid_limits",
        "Single ≤ batch ≤ daily; second-stage threshold must not exceed batch limit.",
      );
    send(res, () => {
      const v = { id: cid, customerId: cid, ...p };
      replace("corporatePolicies", v);
      log(r, v, "policy_updated");
      return v;
    });
  });
  route("post", "/members", (r, res) => {
    const cid = corp(r, ["owner"]),
      body = z
        .object({
          username: z
            .string()
            .trim()
            .min(3)
            .max(50)
            .regex(/^[a-zA-Z0-9._-]+$/)
            .transform((x) => x.toLowerCase()),
          name: str(100),
          email: z.email().max(120),
          corporateRole: role,
          password: z
            .string()
            .min(10)
            .max(128)
            .regex(/[a-zA-Z]/)
            .regex(/[0-9]/),
        })
        .parse(r.body);
    send(
      res,
      () => {
        if (read("users").some((u) => u.username === body.username))
          err(409, "username_exists", "Username already exists.");
        const { password, ...rest } = body;
        const u = {
          id: randomUUID(),
          ...rest,
          role: "business",
          customerId: cid,
          status: "active",
          passwordHash: passwordHash(password),
          failed: 0,
          lockedUntil: 0,
          mfa: true,
        };
        replace("users", u);
        log(r, u, "member_created");
        return publicMember(u);
      },
      201,
    );
  });
  route("patch", "/members/:id", (r, res) => {
    corp(r, ["owner"]);
    const body = z
      .object({ corporateRole: role, status: z.enum(["active", "suspended"]) })
      .parse(r.body);
    send(res, () => {
      const u = own(r, "users", r.params.id);
      if (u.corporateRole === "owner")
        err(403, "owner_protected", "Owner cannot be modified.");
      Object.assign(u, body);
      replace("users", u);
      mutate("sessions", (ss) =>
        ss.forEach((s) => {
          if (s.userId === u.id) s.revoked = true;
        }),
      );
      log(r, u, "member_updated");
      return publicMember(u);
    });
  });
  const employeeBody = z.object({
    name: str(100),
    iban: str(42),
    salaryMinor: amount,
    active: z.boolean().default(true),
  });
  function employee(r, res, idValue) {
    const cid = corp(r, ["owner"]),
      body = employeeBody.parse(r.body);
    if (
      !validIban(body.iban) ||
      !sepaCountries.includes(compact(body.iban).slice(0, 2))
    )
      err(422, "invalid_iban", "Valid SEPA IBAN required.");
    send(
      res,
      () => {
        const e = idValue
          ? own(r, "employees", idValue)
          : { id: randomUUID(), customerId: cid };
        if (
          read("employees").some(
            (x) =>
              x.customerId === cid &&
              x.id !== e.id &&
              compact(x.iban) === compact(body.iban),
          )
        )
          err(409, "employee_exists", "Employee IBAN already exists.");
        Object.assign(e, body, { iban: compact(body.iban) });
        replace("employees", e);
        log(r, e, "employee_updated");
        return e;
      },
      idValue ? 200 : 201,
    );
  }
  route("post", "/employees", (r, res) => employee(r, res));
  route("put", "/employees/:id", (r, res) => employee(r, res, r.params.id));
  function reconciliation(b) {
    const detail = publicBatch(b),
      journal = read("journal"),
      tx = read("transactions");
    const rows = detail.rows.map((r) => {
      if (!r.paymentId)
        return {
          rowId: r.id,
          paymentId: null,
          status: r.status,
          expectedMinor: 0,
          bookedMinor: 0,
          balanced: r.status !== "settled",
        };
      const entries = journal.filter((j) => j.reference === r.paymentId),
        booked = tx
          .filter(
            (t) => t.paymentId === r.paymentId && t.accountId === b.accountId,
          )
          .reduce((s, t) => s + t.amountMinor, 0);
      const expectedMinor = r.status === "settled" ? -r.amountMinor : 0;
      return {
        rowId: r.id,
        paymentId: r.paymentId,
        status: r.status,
        expectedMinor,
        bookedMinor: booked,
        balanced:
          booked === expectedMinor &&
          entries.every(
            (j) => j.entries.reduce((s, e) => s + e.amountMinor, 0) === 0,
          ),
      };
    });
    return { batchId: b.id, balanced: rows.every((x) => x.balanced), rows };
  }
  route("get", "/batches/:id/reconciliation", (r, res) =>
    res.json(reconciliation(own(r, "corporateBatches", r.params.id))),
  );
  app.get("/api/ops/corporate", authenticate, (r, res) => {
    admin(r);
    res.json(read("corporateBatches").map(publicBatch).reverse());
  });
  const asOfBody = z.object({ asOf: z.iso.date().default(today()) });
  app.post("/api/ops/corporate/:id/execute", authenticate, (r, res) => {
    admin(r);
    const { asOf } = asOfBody.parse(r.body);
    checkDate(asOf);
    send(res, () => execute(r, get("corporateBatches", r.params.id), asOf));
  });
  app.post("/api/ops/corporate/:id/settle", authenticate, (r, res) => {
    admin(r);
    const { asOf } = asOfBody.parse(r.body);
    checkDate(asOf);
    send(res, () => {
      const b = get("corporateBatches", r.params.id);
      if (!b.executedAt || asOf < b.executedOn)
        err(
          409,
          "not_due",
          "Execute batch first; settlement cannot precede release.",
        );
      const payments = read("payments").filter(
        (p) => p.batchId === b.id && p.status === "queued",
      );
      for (const p of payments)
        settlePayment(p, r.user.id, asOf, "Corporate batch clearing");
      log(r, b, "settlement_run", { count: payments.length });
      return publicBatch(b);
    });
  });
  app.get("/api/ops/corporate/:id/reconciliation", authenticate, (r, res) => {
    admin(r);
    res.json(reconciliation(get("corporateBatches", r.params.id)));
  });
}
