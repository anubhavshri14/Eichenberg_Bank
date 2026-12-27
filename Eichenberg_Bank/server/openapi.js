const paths = {};
const object = { type: "object", additionalProperties: true };
const S = {
  str: { type: "string" },
  num: { type: "integer" },
  bool: { type: "boolean" },
  code: { type: "string", example: "123456" },
};
const body = (props, required = Object.keys(props)) => ({
  required: true,
  content: {
    "application/json": {
      schema: { type: "object", properties: props, required },
    },
  },
});
const add = (
  path,
  method,
  summary,
  {
    auth = false,
    tag = "Public",
    schema,
    params = [],
    status = 200,
    output = "application/json",
    reset = false,
  } = {},
) => {
  const op = {
    tags: [tag],
    summary,
    security: auth ? [{ bearerAuth: [] }] : reset ? [{ demoKey: [] }] : [],
    responses: {
      [status]: {
        description: "Success",
        ...(status !== 204
          ? {
              content: {
                [output]: {
                  schema:
                    output === "application/json"
                      ? object
                      : { type: "string", format: "binary" },
                },
              },
            }
          : {}),
      },
      400: { description: "Validation error" },
      401: { description: "Not authenticated" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
      409: { description: "Conflict" },
      423: { description: "Account locked" },
      429: { description: "Verification attempts exhausted" },
    },
  };
  if (schema) op.requestBody = body(...schema);
  if (params.length) op.parameters = params;
  paths[path] ??= {};
  paths[path][method] = op;
};
const id = { name: "id", in: "path", required: true, schema: S.str },
  Q = (name, schema = S.str) => ({ name, in: "query", schema });
const auth = { auth: true, tag: "Customer" };
const challenge = { challengeId: S.str, code: S.code },
  ben = {
    name: S.str,
    iban: S.str,
    country: S.str,
    currency: S.str,
    nickname: S.str,
  };
add("/api/health", "get", "Health check");
add("/api/public/rates", "get", "Illustrative exchange rates");
add("/api/auth/login", "post", "Start simulated MFA sign-in", {
  tag: "Authentication",
  schema: [
    {
      username: { ...S.str, example: "retail.customer" },
      password: { ...S.str, example: "Password123!" },
    },
  ],
});
add(
  "/api/auth/verify",
  "post",
  "Complete MFA; receive bearer token and refresh cookie",
  { tag: "Authentication", schema: [challenge] },
);
add(
  "/api/auth/refresh",
  "post",
  "Rotate refresh cookie and issue access token",
  { tag: "Authentication" },
);
add("/api/auth/logout", "post", "Revoke refresh session", {
  tag: "Authentication",
});
add("/api/auth/register", "post", "Register synthetic customer", {
  tag: "Authentication",
  status: 201,
  schema: [
    {
      name: S.str,
      username: S.str,
      email: S.str,
      password: S.str,
      country: S.str,
      acceptTerms: S.bool,
    },
  ],
});
add("/api/auth/register/verify", "post", "Activate simulated account", {
  tag: "Authentication",
  schema: [challenge],
});
add("/api/auth/forgot", "post", "Request demo password reset", {
  tag: "Authentication",
  schema: [{ username: S.str }],
});
add("/api/auth/reset", "post", "Reset synthetic password", {
  tag: "Authentication",
  schema: [{ ...challenge, password: S.str }],
});
add("/api/me", "get", "Get current user", auth);
add("/api/me", "patch", "Update profile", {
  ...auth,
  schema: [{ name: S.str, language: S.str }, ["name"]],
});
add("/api/me/password", "post", "Change password", {
  ...auth,
  schema: [{ currentPassword: S.str, newPassword: S.str }],
});
add("/api/me/security", "get", "List sessions and security history", auth);
add("/api/me/sessions/{id}", "delete", "Revoke another session", {
  ...auth,
  params: [id],
});
add(
  "/api/dashboard",
  "get",
  "Customer dashboard totals and recent transactions",
  auth,
);
add("/api/accounts", "get", "List owned accounts", auth);
add("/api/accounts/{id}", "get", "Get owned account", {
  ...auth,
  params: [id],
});
add("/api/accounts/{id}/statement", "get", "Download synthetic PDF statement", {
  ...auth,
  params: [id],
  output: "application/pdf",
});
const filters = [
  Q("accountId"),
  Q("q"),
  Q("status"),
  Q("category"),
  Q("from"),
  Q("to"),
  Q("sort"),
  Q("page", S.num),
  Q("pageSize", S.num),
];
filters.push(Q("categories"), Q("currencies"), Q("minAmountMinor",S.num), Q("maxAmountMinor",S.num), Q("sorts"), Q("ids"));
add("/api/transactions", "get", "Filter, sort and paginate transactions", {
  ...auth,
  params: filters,
});
add("/api/transactions/export", "get", "Export filtered transactions to CSV", {
  ...auth,
  params: filters,
  output: "text/csv",
});
add("/api/beneficiaries", "get", "List owned beneficiaries", auth);
add("/api/beneficiaries", "post", "Create synthetic beneficiary", {
  ...auth,
  status: 201,
  schema: [ben, ["name", "iban", "country", "currency"]],
});
add("/api/beneficiaries/{id}", "patch", "Update beneficiary", {
  ...auth,
  params: [id],
  schema: [ben, ["name", "iban", "country", "currency"]],
});
add("/api/beneficiaries/{id}", "delete", "Delete beneficiary", {
  ...auth,
  params: [id],
  status: 204,
});
add(
  "/api/beneficiaries/{id}/verification",
  "post",
  "Create simulated verification challenge",
  { ...auth, params: [id] },
);
add("/api/beneficiaries/{id}/verify", "post", "Verify beneficiary", {
  ...auth,
  params: [id],
  schema: [challenge],
});
add("/api/notifications", "get", "List owned messages", auth);
add("/api/notifications/{id}/read", "patch", "Mark message read", {
  ...auth,
  params: [id],
});
add("/api/test/reset", "post", "Restore demo seed (loopback only)", {
  tag: "QA utilities",
  reset: true,
});
add("/api/test/status", "get", "Fixture counts (loopback only)", {
  tag: "QA utilities",
  reset: true,
});
export const openapi = {
  openapi: "3.0.3",
  info: {
    title: "Eichenberg Bank Release 1",
    version: "1.0.0",
    description:
      "Fictional local banking simulation. Use synthetic data only. Access tokens are returned after MFA verification. The simulated code is returned by the challenge endpoint. All monetary values ending in Minor are integers in currency minor units.",
  },
  servers: [{ url: "/" }],
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
      demoKey: { type: "apiKey", in: "header", name: "x-demo-reset-key" },
    },
  },
  paths,
};

// Explicit response contracts for primary UI and API automation workflows.
const props = (properties, required = Object.keys(properties)) => ({
  type: "object",
  properties,
  required,
});
const array = (items) => ({ type: "array", items });
const string = { type: "string" },
  integer = { type: "integer" },
  boolean = { type: "boolean" };
const Account = props({
  id: string,
  customerId: string,
  name: string,
  type: { type: "string", enum: ["current", "savings", "wallet", "business"] },
  iban: string,
  currency: string,
  balanceMinor: integer,
  availableMinor: integer,
  status: string,
});
const Transaction = props({
  id: string,
  accountId: string,
  date: { type: "string", format: "date" },
  description: string,
  category: string,
  amountMinor: integer,
  currency: string,
  status: { type: "string", enum: ["booked", "pending"] },
  reference: string,
});
const Beneficiary = props({
  id: string,
  customerId: string,
  name: string,
  iban: string,
  country: string,
  currency: string,
  nickname: string,
  status: { type: "string", enum: ["verified", "unverified"] },
});
const Notification = props({
  id: string,
  customerId: string,
  title: string,
  body: string,
  date: { type: "string", format: "date" },
  read: boolean,
});
const User = props({
  id: string,
  username: string,
  name: string,
  role: {
    type: "string",
    enum: ["retail", "private", "business", "advisor", "admin"],
  },
  customerId: { type: "string", nullable: true },
  email: string,
  mfa: boolean,
});
const Challenge = props({
  challengeId: { type: "string", format: "uuid" },
  expiresIn: integer,
  demoCode: { type: "string", example: "123456" },
});
const Session = props({ accessToken: string, expiresIn: integer, user: User });
Object.assign(openapi.components, {
  schemas: {
    Account,
    Transaction,
    Beneficiary,
    Notification,
    User,
    Challenge,
    Session,
  },
});
function responseSchema(path, method, code, schema) {
  paths[path][method].responses[code].content["application/json"].schema =
    schema;
}
responseSchema("/api/auth/login", "post", 200, {
  allOf: [Challenge, props({ mfaRequired: boolean })],
});
responseSchema("/api/auth/register", "post", 201, {
  allOf: [Challenge, props({ status: string })],
});
responseSchema("/api/auth/verify", "post", 200, Session);
responseSchema("/api/auth/refresh", "post", 200, Session);
responseSchema("/api/me", "get", 200, User);
responseSchema("/api/me", "patch", 200, User);
responseSchema("/api/accounts", "get", 200, array(Account));
responseSchema("/api/accounts/{id}", "get", 200, Account);
responseSchema(
  "/api/transactions",
  "get",
  200,
  props({
    items: array(Transaction),
    total: integer,
    page: integer,
    pageSize: integer,
  }),
);
responseSchema(
  "/api/dashboard",
  "get",
  200,
  props({
    accounts: array(Account),
    totalEURMinor: integer,
    availableEURMinor: integer,
    recentTransactions: array(Transaction),
    beneficiaryCount: integer,
    unreadMessages: integer,
    baseCurrency: string,
    ratesIllustrative: boolean,
  }),
);
responseSchema("/api/beneficiaries", "get", 200, array(Beneficiary));
responseSchema("/api/beneficiaries", "post", 201, Beneficiary);
responseSchema("/api/beneficiaries/{id}", "patch", 200, Beneficiary);
responseSchema("/api/beneficiaries/{id}/verification", "post", 200, Challenge);
responseSchema("/api/beneficiaries/{id}/verify", "post", 200, Beneficiary);
responseSchema("/api/notifications", "get", 200, array(Notification));
responseSchema("/api/notifications/{id}/read", "patch", 200, Notification);
const ErrorShape = props(
  {
    code: string,
    message: string,
    fields: array(props({ field: string, message: string })),
  },
  ["code", "message"],
);
for (const entry of Object.values(paths))
  for (const op of Object.values(entry))
    for (const [status, response] of Object.entries(op.responses))
      if (Number(status) >= 400)
        response.content = { "application/json": { schema: ErrorShape } };

// Release 2 and 3 — payment and operations contract.
const pay = { auth: true, tag: "Payments" },
  ops = { auth: true, tag: "Operations" },
  card = { auth: true, tag: "Cards" },
  mand = { auth: true, tag: "Direct debits" },
  dis = { auth: true, tag: "Disputes" },
  iso = { auth: true, tag: "ISO 20022" };
const quoteRequest = {
  accountId: { ...S.str, example: "acc1" },
  beneficiaryId: { ...S.str, example: "ben1" },
  scheme: { type: "string", enum: ["sepa", "instant", "international"] },
  amountMinor: { ...S.num, example: 25000, minimum: 1 },
  reference: { ...S.str, example: "Invoice 250" },
  executionDate: { type: "string", format: "date" },
  frequency: {
    type: "string",
    enum: ["once", "weekly", "monthly"],
    default: "once",
  },
};
const requiredQuote = [
  "accountId",
  "beneficiaryId",
  "scheme",
  "amountMinor",
  "reference",
];
const keyProp = {
  type: "string",
  minLength: 8,
  maxLength: 100,
  example: "unique-demo-request-001",
};
const xmlInput = {
  xml: {
    type: "string",
    description:
      "Single pain.001.001.09 XML document, maximum 100 KB. No external entities.",
  },
};
add(
  "/api/payments/quote",
  "post",
  "Compute fixed-rate, fee and balance quote",
  { ...pay, schema: [quoteRequest, requiredQuote] },
);
add(
  "/api/payments",
  "get",
  "List customer-owned payments and standing orders",
  pay,
);
add("/api/payments", "post", "Create idempotent draft", {
  ...pay,
  status: 201,
  schema: [
    { ...quoteRequest, idempotencyKey: keyProp },
    [...requiredQuote, "idempotencyKey"],
  ],
});
add("/api/payments/{id}", "get", "Get payment and correlated messages", {
  ...pay,
  params: [id],
});
add(
  "/api/payments/{id}/challenge",
  "post",
  "Request payment-bound demo authorization code",
  { ...pay, params: [id] },
);
add(
  "/api/payments/{id}/authorize",
  "post",
  "Authorize draft and reserve, schedule or settle funds",
  { ...pay, params: [id], schema: [challenge] },
);
add(
  "/api/payments/{id}/cancel",
  "post",
  "Cancel unsent instruction or request clearing cancellation",
  { ...pay, params: [id] },
);
add(
  "/api/payments/xml/template",
  "get",
  "Download synthetic single-payment XML for owned account and beneficiary",
  { ...iso, output: "application/xml" },
);
add(
  "/api/payments/xml/validate",
  "post",
  "Validate XML against official base XSD and demo business rules",
  { ...iso, schema: [xmlInput] },
);
add(
  "/api/payments/xml/import",
  "post",
  "Import validated XML into a customer-owned draft",
  { ...iso, status: 201, schema: [xmlInput] },
);
add(
  "/api/accounts/{id}/iso-statement",
  "get",
  "Download booked statement or intraday report",
  {
    ...iso,
    params: [
      id,
      Q("type", {
        type: "string",
        enum: ["camt.052", "camt.053"],
        default: "camt.053",
      }),
    ],
    output: "application/xml",
  },
);
add(
  "/api/iso/versions",
  "get",
  "List pinned ISO 20022 base schema versions",
  iso,
);
add(
  "/api/payment-messages",
  "get",
  "List customer-owned ISO message metadata",
  iso,
);
add(
  "/api/payment-messages/{id}",
  "get",
  "Inspect message XML and run XSD validation",
  { ...iso, params: [id] },
);
add(
  "/api/payment-messages/{id}/xml",
  "get",
  "Download authorized ISO message XML",
  { ...iso, params: [id], output: "application/xml" },
);
add("/api/cards", "get", "List owned cards", card);
add("/api/cards", "post", "Issue synthetic virtual card", {
  ...card,
  status: 201,
  schema: [{ accountId: S.str }],
});
add(
  "/api/cards/{id}",
  "patch",
  "Freeze, unfreeze, close or update card controls",
  {
    ...card,
    params: [id],
    schema: [
      {
        status: { type: "string", enum: ["active", "frozen", "closed"] },
        dailyLimitMinor: S.num,
        online: S.bool,
        international: S.bool,
      },
      [],
    ],
  },
);
add(
  "/api/cards/{id}/charge",
  "post",
  "Simulate idempotent card purchase with funds and controls checks",
  {
    ...card,
    params: [id],
    status: 201,
    schema: [
      {
        merchant: S.str,
        amountMinor: S.num,
        channel: { type: "string", enum: ["online", "pos"] },
        international: S.bool,
        idempotencyKey: keyProp,
      },
      ["merchant", "amountMinor", "channel", "idempotencyKey"],
    ],
  },
);
add("/api/mandates", "get", "List owned direct debit mandates", mand);
add("/api/mandates", "post", "Create unsigned fictional SEPA Core mandate", {
  ...mand,
  status: 201,
  schema: [
    {
      accountId: S.str,
      creditorName: S.str,
      creditorIban: S.str,
      amountMinor: S.num,
      reference: S.str,
      consent: S.bool,
    },
  ],
});
add(
  "/api/mandates/{id}/challenge",
  "post",
  "Request mandate-bound authorization challenge",
  { ...mand, params: [id] },
);
add("/api/mandates/{id}/authorize", "post", "Sign mandate with demo code", {
  ...mand,
  params: [id],
  schema: [challenge],
});
add("/api/mandates/{id}/cancel", "post", "Cancel mandate", {
  ...mand,
  params: [id],
});
add("/api/disputes", "get", "List customer card disputes", dis);
add("/api/disputes", "post", "Submit booked card purchase dispute", {
  ...dis,
  status: 201,
  schema: [
    {
      transactionId: S.str,
      reason: {
        type: "string",
        enum: [
          "unrecognized",
          "duplicate",
          "incorrect_amount",
          "service_issue",
        ],
      },
      description: S.str,
    },
  ],
});
add(
  "/api/ops/summary",
  "get",
  "Administrator-only payment operations counts",
  ops,
);
add(
  "/api/ops/payments",
  "get",
  "Administrator-only list of payment instructions",
  ops,
);
add("/api/ops/payments/{id}", "get", "Administrator-only payment details", {
  ...ops,
  params: [id],
});
add(
  "/api/ops/payments/{id}/action",
  "post",
  "Administrator processing decision",
  {
    ...ops,
    params: [id],
    schema: [
      {
        action: {
          type: "string",
          enum: [
            "approve",
            "reject",
            "settle",
            "return",
            "accept_cancel",
            "deny_cancel",
          ],
        },
        note: S.str,
      },
    ],
  },
);
add(
  "/api/ops/run-due",
  "post",
  "Administrator runs deterministic scheduled occurrences",
  { ...ops, schema: [{ asOf: { type: "string", format: "date" } }] },
);
add("/api/ops/mandates", "get", "Administrator views mandates", ops);
add(
  "/api/ops/mandates/{id}/collect",
  "post",
  "Administrator creates one collection per active mandate per day",
  { ...ops, params: [id] },
);
add(
  "/api/ops/messages",
  "get",
  "Administrator searches and pages ISO messages",
  {
    ...ops,
    params: [Q("type"), Q("q"), Q("page", S.num), Q("pageSize", S.num)],
  },
);
add("/api/ops/disputes", "get", "Administrator views dispute cases", ops);
add(
  "/api/ops/disputes/{id}/resolve",
  "post",
  "Administrator refunds or declines one dispute",
  {
    ...ops,
    params: [id],
    schema: [
      {
        decision: { type: "string", enum: ["refund", "decline"] },
        note: S.str,
      },
    ],
  },
);
add(
  "/api/ops/customers",
  "get",
  "Advisor/admin views synthetic customer review directory",
  ops,
);
add(
  "/api/ops/customers/{id}/review",
  "post",
  "Advisor submits review; administrator may approve or reject",
  {
    ...ops,
    params: [id],
    schema: [
      {
        decision: {
          type: "string",
          enum: ["reviewed", "approved", "rejected"],
        },
        risk: { type: "string", enum: ["standard", "elevated"] },
        note: S.str,
      },
    ],
  },
);
add(
  "/api/ops/reconciliation",
  "get",
  "Administrator checks booked/available balance and journal conservation",
  ops,
);
add(
  "/api/ops/audit",
  "get",
  "Administrator searches most recent 200 audit events",
  { ...ops, params: [Q("q")] },
);
const Quote = props(
  {
    accountId: string,
    beneficiaryId: { type: "string", nullable: true },
    scheme: string,
    amountMinor: integer,
    sourceAmountMinor: integer,
    feeMinor: integer,
    debitTotalMinor: integer,
    sourceCurrency: string,
    currency: string,
    rate: { type: "number" },
    executionDate: string,
    frequency: string,
    reference: string,
    canFund: boolean,
    availableMinor: integer,
    requiresReview: boolean,
  },
  [
    "accountId",
    "scheme",
    "amountMinor",
    "sourceAmountMinor",
    "feeMinor",
    "debitTotalMinor",
    "currency",
    "sourceCurrency",
    "executionDate",
    "reference",
  ],
);
const Payment = props(
  {
    id: string,
    customerId: string,
    scheme: string,
    status: string,
    amountMinor: integer,
    sourceAmountMinor: integer,
    feeMinor: integer,
    debitTotalMinor: integer,
    reservedMinor: integer,
    currency: string,
    sourceCurrency: string,
    executionDate: string,
    reference: string,
    creditorName: string,
    debtorName: string,
    endToEndId: string,
    history: array(object),
    messages: array(object),
  },
  [
    "id",
    "customerId",
    "scheme",
    "status",
    "amountMinor",
    "reservedMinor",
    "currency",
    "endToEndId",
    "history",
  ],
);
const Card = props({
  id: string,
  accountId: string,
  name: string,
  last4: string,
  type: string,
  status: string,
  dailyLimitMinor: integer,
  online: boolean,
  international: boolean,
});
const Message = props({
  id: string,
  msgId: string,
  type: string,
  version: string,
  paymentId: string,
  customerId: string,
  endToEndId: string,
  direction: string,
  createdAt: string,
  statusCode: { type: "string", nullable: true },
});
const Mandate = props({
  id: string,
  customerId: string,
  accountId: string,
  creditorName: string,
  creditorIban: string,
  amountMinor: integer,
  status: string,
  reference: string,
  signedOn: { type: "string", nullable: true },
  lastCollectionDate: { type: "string", nullable: true },
});
const Dispute = props({
  id: string,
  transactionId: string,
  customerId: string,
  reason: string,
  description: string,
  status: string,
  amountMinor: integer,
  currency: string,
  resolution: { type: "string", nullable: true },
});
const Validator = props({ valid: boolean, errors: array(string) });
Object.assign(openapi.components.schemas, {
  Quote,
  Payment,
  Card,
  Message,
  Mandate,
  Dispute,
  Validator,
});
for (const p of ["/api/payments", "/api/ops/payments"])
  responseSchema(p, "get", 200, array(Payment));
responseSchema("/api/payments/quote", "post", 200, Quote);
responseSchema("/api/payments", "post", 201, Payment);
paths["/api/payments"].post.responses[200] = {
  description: "Idempotent replay",
  content: { "application/json": { schema: Payment } },
};
responseSchema("/api/payments/xml/import", "post", 201, Payment);
responseSchema(
  "/api/payments/xml/validate",
  "post",
  200,
  props({
    valid: boolean,
    version: string,
    schema: Validator,
    business: object,
  }),
);
for (const p of ["/api/payments/{id}", "/api/ops/payments/{id}"])
  responseSchema(p, "get", 200, Payment);
for (const p of [
  "/api/payments/{id}/authorize",
  "/api/payments/{id}/cancel",
  "/api/ops/payments/{id}/action",
  "/api/ops/mandates/{id}/collect",
])
  responseSchema(p, "post", 200, Payment);
for (const p of [
  "/api/payments/{id}/challenge",
  "/api/mandates/{id}/challenge",
])
  responseSchema(p, "post", 200, Challenge);
responseSchema("/api/cards", "get", 200, array(Card));
responseSchema("/api/cards", "post", 201, Card);
responseSchema("/api/cards/{id}", "patch", 200, Card);
responseSchema("/api/cards/{id}/charge", "post", 201, Transaction);
for (const p of ["/api/mandates", "/api/ops/mandates"])
  responseSchema(p, "get", 200, array(Mandate));
responseSchema("/api/mandates", "post", 201, Mandate);
for (const p of ["/api/mandates/{id}/authorize", "/api/mandates/{id}/cancel"])
  responseSchema(p, "post", 200, Mandate);
for (const p of ["/api/disputes", "/api/ops/disputes"])
  responseSchema(p, "get", 200, array(Dispute));
responseSchema("/api/disputes", "post", 201, Dispute);
responseSchema("/api/ops/disputes/{id}/resolve", "post", 200, Dispute);
responseSchema("/api/payment-messages", "get", 200, array(Message));
responseSchema("/api/payment-messages/{id}", "get", 200, {
  allOf: [Message, props({ xml: string, validation: Validator })],
});
responseSchema(
  "/api/ops/messages",
  "get",
  200,
  props({
    items: array(Message),
    total: integer,
    page: integer,
    pageSize: integer,
  }),
);
for (const entry of Object.values(paths))
  for (const op of Object.values(entry))
    for (const [status, response] of Object.entries(op.responses))
      if (Number(status) >= 400)
        response.content = { "application/json": { schema: ErrorShape } };
openapi.info.title = "Eichenberg Bank Releases 1–3";
openapi.info.version = "3.0.0";

// Release 4/5 endpoints: explicit requests, status codes, and response contracts.
openapi.info.title = "Eichenberg Bank Releases 1–5";
openapi.info.version = "5.0.0";
User.properties.corporateRole = {
  type: "string",
  enum: ["owner", "maker", "checker", "approver", "viewer"],
};
const enumString = (...values) => ({ type: "string", enum: values }),
  dateOnly = { type: "string", format: "date" },
  intMinor = { type: "integer", minimum: 1, maximum: 100000000 },
  idem = { type: "string", minLength: 8, maxLength: 100 },
  payRow = props({
    beneficiaryId: string,
    amountMinor: intMinor,
    reference: string,
  });
const BatchRow = props(
  {
    id: string,
    creditorName: string,
    creditorIban: string,
    amountMinor: integer,
    reference: string,
    endToEndId: string,
    instructionId: string,
    status: string,
    paymentId: string,
    reasonCode: { type: "string", nullable: true },
  },
  [
    "id",
    "creditorName",
    "creditorIban",
    "amountMinor",
    "reference",
    "endToEndId",
    "instructionId",
    "status",
  ],
);
const Batch = props({
  id: string,
  customerId: string,
  accountId: string,
  label: string,
  kind: enumString("supplier", "payroll", "xml"),
  executionDate: dateOnly,
  totalMinor: integer,
  messageId: string,
  paymentInfoId: string,
  createdBy: string,
  status: string,
  approvals: array(object),
  history: array(object),
  rows: array(BatchRow),
  settledMinor: integer,
  reservedMinor: integer,
  failedMinor: integer,
});
const Policy = props({
  singleLimitMinor: intMinor,
  batchLimitMinor: intMinor,
  dailyLimitMinor: intMinor,
  dualApprovalThresholdMinor: intMinor,
});
const Emp = props({
  name: string,
  iban: string,
  salaryMinor: intMinor,
  active: boolean,
});
const Member = props({
  id: string,
  username: string,
  name: string,
  email: string,
  corporateRole: string,
  status: string,
});
const Goal = props({
  id: string,
  customerId: string,
  accountId: string,
  name: string,
  targetMinor: integer,
  balanceMinor: integer,
  status: string,
  history: array(object),
});
const Dep = props({
  id: string,
  customerId: string,
  accountId: string,
  principalMinor: integer,
  months: integer,
  rateBps: integer,
  interestMinor: integer,
  maturityMinor: integer,
  maturityDate: dateOnly,
  status: string,
});
const Installment = props({
  number: integer,
  dueDate: dateOnly,
  principalMinor: integer,
  interestMinor: integer,
  amountMinor: integer,
  remainingMinor: integer,
  status: string,
});
const Loan = props({
  id: string,
  customerId: string,
  accountId: string,
  principalMinor: integer,
  months: integer,
  rateBps: integer,
  installmentMinor: integer,
  totalInterestMinor: integer,
  totalRepaymentMinor: integer,
  outstandingMinor: integer,
  purpose: string,
  status: string,
  schedule: array(Installment),
  history: array(object),
});
const Inst = props({
  id: string,
  name: string,
  type: string,
  priceMinor: integer,
  currency: string,
  risk: string,
});
const Pos = props({
  id: string,
  accountId: string,
  instrumentId: string,
  units: integer,
  costMinor: integer,
  realizedMinor: integer,
  valueMinor: integer,
  unrealizedMinor: integer,
  instrument: Inst,
});
const Trade = props({
  id: string,
  customerId: string,
  accountId: string,
  positionId: string,
  instrumentId: string,
  side: enumString("buy", "sell"),
  units: integer,
  priceMinor: integer,
  totalMinor: integer,
  realizedMinor: integer,
});
Object.assign(openapi.components.schemas, {
  CorporateBatch: Batch,
  CorporateBatchRow: BatchRow,
  CorporatePolicy: Policy,
  CorporateMember: Member,
  SavingsGoal: Goal,
  TermDeposit: Dep,
  Loan,
  Installment,
  InvestmentInstrument: Inst,
  InvestmentPosition: Pos,
  InvestmentTrade: Trade,
});
const corp = "/api/corporate",
  bp = corp + "/batches/{id}",
  pr = "/api/products",
  co = "/api/ops/corporate",
  po = "/api/ops/products";
const add5 = (
  p,
  m,
  summary,
  tag,
  request,
  response,
  status = 200,
  params = [],
) => {
  add(p, m, summary, {
    auth: true,
    tag,
    ...(request ? { schema: [request] } : {}),
    status,
    params: [...(p.includes("{id}") ? [id] : []), ...params],
  });
  responseSchema(p, m, status, response || object);
  paths[p][m].responses[422] = {
    description: "Business or XML validation error",
    content: { "application/json": { schema: ErrorShape } },
  };
  for (const [code, r] of Object.entries(paths[p][m].responses))
    if (Number(code) >= 400)
      r.content = { "application/json": { schema: ErrorShape } };
};
const C = "Corporate banking",
  CP = "Corporate operations",
  P = "Financial products",
  PO = "Product operations";
add5(
  corp + "/overview",
  "get",
  "Company overview, roles, accounts, staff and batches",
  C,
  null,
  props({
    company: object,
    policy: Policy,
    accounts: array(Account),
    batches: array(Batch),
    employees: array(object),
    members: array(Member),
    beneficiaries: array(object),
    role: string,
  }),
);
add5(
  corp + "/batches",
  "post",
  "Create supplier batch draft (maker/owner, idempotent)",
  C,
  {
    accountId: string,
    label: string,
    executionDate: dateOnly,
    rows: array(payRow),
    idempotencyKey: idem,
  },
  Batch,
  201,
);
add5(
  corp + "/payroll",
  "post",
  "Create payroll draft for active employee roster",
  C,
  {
    accountId: string,
    period: { type: "string", example: "2026-12" },
    executionDate: dateOnly,
    idempotencyKey: idem,
  },
  Batch,
  201,
);
for (const seg of ["preview", "import"])
  add5(
    corp + "/xml/" + seg,
    "post",
    seg === "preview"
      ? "Validate multi-transaction pain.001 against XSD and business profile"
      : "Import validated batch draft",
    C,
    { xml: string, label: string, idempotencyKey: idem },
    seg === "preview" ? object : Batch,
    seg === "preview" ? 200 : 201,
  );
add5(bp, "get", "Read company-owned batch", C, null, Batch);
for (const action of ["submit", "cancel", "execute"])
  add5(bp + "/" + action, "post", action + " corporate batch", C, null, Batch);
add5(
  bp + "/challenge",
  "post",
  "Issue stage-bound approval MFA",
  C,
  null,
  Challenge,
);
add5(
  bp + "/approve",
  "post",
  "Approve independent stage using MFA",
  C,
  challenge,
  Batch,
);
add5(
  bp + "/reject",
  "post",
  "Reject independent stage with reason",
  C,
  { note: string },
  Batch,
);
add5(
  bp + "/xml/{type}",
  "get",
  "Get pain.001 or aggregate pain.002 with XSD validation",
  C,
  null,
  props({ type: string, xml: string, validation: Validator }),
  200,
  [
    {
      name: "type",
      in: "path",
      required: true,
      schema: enumString("pain.001", "pain.002"),
    },
  ],
);
add5(
  bp + "/reconciliation",
  "get",
  "Reconcile batch financial postings",
  C,
  null,
  props({ balanced: boolean, batchId: string, rows: array(object) }),
);
add5(
  corp + "/audit",
  "get",
  "List company-scoped audit events",
  C,
  null,
  array(object),
);
add5(
  corp + "/policy",
  "put",
  "Owner updates batch and approval limits",
  C,
  Policy.properties,
  Policy,
);
add5(
  corp + "/members",
  "post",
  "Owner creates delegated team member",
  C,
  {
    name: string,
    username: string,
    email: string,
    password: string,
    corporateRole: enumString("maker", "checker", "approver", "viewer"),
  },
  Member,
  201,
);
add5(
  corp + "/members/{id}",
  "patch",
  "Owner changes role or status and revokes sessions",
  C,
  {
    corporateRole: enumString("maker", "checker", "approver", "viewer"),
    status: enumString("active", "suspended"),
  },
  Member,
);
add5(
  corp + "/employees",
  "post",
  "Owner creates payroll employee",
  C,
  Emp.properties,
  object,
  201,
);
add5(
  corp + "/employees/{id}",
  "put",
  "Owner updates payroll employee",
  C,
  Emp.properties,
  object,
);
add5(
  co,
  "get",
  "Operations list all corporate batches",
  CP,
  null,
  array(Batch),
);
for (const a of ["execute", "settle"])
  add5(
    co + "/{id}/" + a,
    "post",
    a + " corporate batch (simulated as-of date)",
    CP,
    { asOf: dateOnly },
    Batch,
  );
add5(
  co + "/{id}/reconciliation",
  "get",
  "Operations corporate reconciliation",
  CP,
  null,
  props({ balanced: boolean, batchId: string, rows: array(object) }),
);
add5(
  pr + "/overview",
  "get",
  "Personal product portfolio overview",
  P,
  null,
  props({
    accounts: array(Account),
    goals: array(Goal),
    deposits: array(Dep),
    loans: array(Loan),
    instruments: array(Inst),
    positions: array(Pos),
    trades: array(Trade),
    rates: object,
    loanRates: object,
  }),
);
add5(
  pr + "/goals",
  "post",
  "Create goal",
  P,
  {
    accountId: string,
    name: string,
    targetMinor: intMinor,
    idempotencyKey: idem,
  },
  Goal,
  201,
);
add5(
  pr + "/goals/{id}/move",
  "post",
  "Fund or withdraw savings goal",
  P,
  {
    direction: enumString("fund", "withdraw"),
    amountMinor: intMinor,
    idempotencyKey: idem,
  },
  Goal,
);
add5(
  pr + "/goals/{id}/close",
  "post",
  "Close empty goal",
  P,
  { idempotencyKey: idem },
  Goal,
);
const depositReq = {
    accountId: string,
    principalMinor: intMinor,
    months: { type: "integer", enum: [3, 6, 12] },
  },
  loanReq = {
    accountId: string,
    principalMinor: intMinor,
    months: { type: "integer", enum: [12, 24, 36, 60] },
  };
const depositQuote = props({
  ...depositReq,
  rateBps: integer,
  interestMinor: integer,
  maturityMinor: integer,
  maturityDate: dateOnly,
  earlyClosure: string,
});
const loanQuote = props({
  ...loanReq,
  rateBps: integer,
  installmentMinor: integer,
  totalInterestMinor: integer,
  totalRepaymentMinor: integer,
  schedule: array(Installment),
});
add5(
  pr + "/deposits/quote",
  "post",
  "Calculate fictional fixed-term quote",
  P,
  depositReq,
  depositQuote,
);
add5(
  pr + "/deposits",
  "post",
  "Open confirmed deposit and debit principal",
  P,
  {
    ...depositReq,
    confirmed: boolean,
    expectedRateBps: integer,
    idempotencyKey: idem,
  },
  Dep,
  201,
);
add5(
  pr + "/deposits/{id}/close",
  "post",
  "Close deposit early; forfeits interest",
  P,
  { confirmed: boolean, idempotencyKey: idem },
  Dep,
);
add5(
  pr + "/loans/quote",
  "post",
  "Calculate nominal installment and amortization",
  P,
  loanReq,
  loanQuote,
);
add5(
  pr + "/loans",
  "post",
  "Submit simulated personal loan application",
  P,
  {
    ...loanReq,
    purpose: string,
    incomeMinor: intMinor,
    expensesMinor: integer,
    confirmed: boolean,
    expectedRateBps: integer,
    idempotencyKey: idem,
  },
  Loan,
  201,
);
add5(
  pr + "/loans/{id}/repay",
  "post",
  "Pay next installment once",
  P,
  { installmentNumber: integer, idempotencyKey: idem },
  Loan,
);
add(pr + "/loans/{id}/schedule", "get", "Download loan amortization CSV", {
  auth: true,
  tag: P,
  params: [id],
  output: "text/csv",
});
const tradeReq = {
  accountId: string,
  instrumentId: string,
  side: enumString("buy", "sell"),
  units: { type: "integer", minimum: 1, maximum: 10000 },
};
add5(
  pr + "/investments/quote",
  "post",
  "Private banking demo trade quote",
  P,
  tradeReq,
  props({
    ...tradeReq,
    instrument: Inst,
    priceMinor: integer,
    totalMinor: integer,
  }),
);
add5(
  pr + "/investments/trade",
  "post",
  "Execute confirmed demo trade",
  P,
  {
    ...tradeReq,
    expectedPriceMinor: intMinor,
    confirmed: boolean,
    idempotencyKey: idem,
  },
  props({ trade: Trade, position: Pos }),
  201,
);
add5(
  po,
  "get",
  "Operations product queues",
  PO,
  null,
  props({ loans: array(Loan), deposits: array(Dep), instruments: array(Inst) }),
);
add5(
  po + "/loans/{id}/decision",
  "post",
  "Approve or decline demo loan",
  PO,
  { decision: enumString("approve", "decline"), note: string },
  Loan,
);
add5(
  po + "/loans/{id}/disburse",
  "post",
  "Disburse approved loan exactly once",
  PO,
  null,
  Loan,
);
add5(
  po + "/maturities",
  "post",
  "Pay principal and interest on due deposits",
  PO,
  { asOf: dateOnly },
  props({ asOf: dateOnly, results: array(object) }),
);
add5(
  po + "/instruments/{id}",
  "put",
  "Update fictional instrument price",
  PO,
  { priceMinor: intMinor },
  Inst,
);
add5(
  po + "/reconciliation",
  "get",
  "Reconcile all product subledgers",
  PO,
  null,
  props({ balanced: boolean, rows: array(object) }),
);


// P0 accessibility and automation-readiness banking capabilities.
const P0doc = {auth:true,tag:"Document centre"};
add("/api/transactions/suggestions","get","Find owned transaction search suggestions",{...auth,params:[Q("q")]});
add("/api/transaction-notes","get","List personal non-ledger notes",auth);
add("/api/transactions/{id}/note","put","Save or clear personal transaction note",{...auth,params:[id],schema:[{note:S.str}]});
add("/api/preferences/dashboard","get","Load dashboard widget ordering",auth);
add("/api/preferences/dashboard","put","Persist dashboard widget ordering",{...auth,schema:[{order:{type:"array",items:S.str,minItems:5,maxItems:5}}]});
add("/api/documents","get","List customer document metadata",P0doc);
add("/api/documents","post","Upload up to five synthetic documents atomically",{...P0doc,status:201,schema:[{category:S.str,kind:S.str,files:{type:"array",maxItems:5,items:{type:"object",required:["name","content"],properties:{name:S.str,content:{type:"string",format:"byte"}}}}}]});
add("/api/documents/{id}","get","Read owned document preview and integrity",{...P0doc,params:[id]});
add("/api/documents/{id}/download","get","Download verified owned document content",{...P0doc,params:[id],output:"application/octet-stream"});
add("/api/documents/{id}","patch","Rename document or save local review appointment",{...P0doc,params:[id],schema:[{name:S.str,review:{type:"object",properties:{reviewDate:{type:"string",nullable:true,format:"date"},reviewTime:{type:"string",nullable:true}}}},[]]});
add("/api/documents/{id}","delete","Delete owned synthetic document",{...P0doc,params:[id],status:204});

// Typed P0 success contracts for API automation and documentation.
const P0Note=props({transactionId:string,note:string});
const P0Layout=props({order:{type:"array",items:{type:"string",enum:["balance","actions","accounts","service","recent"]},minItems:5,maxItems:5,uniqueItems:true}});
const P0Document=props({id:string,customerId:string,uploadedBy:string,category:string,kind:string,name:string,size:integer,mime:string,sha256:string,ext:string,createdAt:{type:"string",format:"date-time"},reviewDate:{type:"string",nullable:true,format:"date"},reviewTime:{type:"string",nullable:true}});
const P0Detail={allOf:[P0Document,props({integrity:boolean,previewText:string,previewImage:{type:"string",format:"byte"}},["integrity"])]};
for(const [p,m,status,schema] of [
 ["/api/transactions/suggestions","get",200,array(string)], ["/api/transaction-notes","get",200,array(P0Note)], ["/api/transactions/{id}/note","put",200,P0Note],
 ["/api/preferences/dashboard","get",200,P0Layout],["/api/preferences/dashboard","put",200,P0Layout],
 ["/api/documents","get",200,array(P0Document)],["/api/documents","post",201,array(P0Document)],["/api/documents/{id}","get",200,P0Detail],["/api/documents/{id}","patch",200,P0Document]
]) paths[p][m].responses[status].content["application/json"].schema=schema;
paths["/api/documents"].post.responses[422]={description:"Invalid file type, size, encoding or category/type combination"};
paths["/api/documents/{id}"].patch.responses[422]={description:"Original file extension must be retained"};
add("/api/transactions/analytics","get","Aggregate matching booked activity in EUR equivalent",{...auth,params:filters});
add("/api/documents/{id}/review-note","get","Read formatted document review note",{...P0doc,params:[id]});
const noteRun=props({text:string,bold:boolean,italic:boolean,underline:boolean});
add("/api/documents/{id}/review-note","put","Save structured review note (no executable markup)",{...P0doc,params:[id],schema:[{runs:{type:"array",items:noteRun,maxItems:200}}]});
for(const m of ["get","put"])paths["/api/documents/{id}/review-note"][m].responses[200].content["application/json"].schema=props({runs:array(noteRun)});
paths["/api/transactions/analytics"].get.responses[200].content["application/json"].schema=props({count:integer,bookedCount:integer,incomeMinor:integer,expenseMinor:integer,netMinor:integer,categories:array(props({category:string,amountMinor:integer}))});
add("/api/test/fixtures","post","Replace deterministic balanced history (DEMO_QA_MODE=1, loopback)",{tag:"QA utilities",reset:true,schema:[{pairs:{type:"integer",minimum:0,maximum:2500},seed:{type:"integer",minimum:0,maximum:1000000}},["pairs"]]});
add("/api/test/faults","post","Set bounded GET fault (DEMO_QA_MODE=1, loopback)",{tag:"QA utilities",reset:true,schema:[{path:string,mode:{type:"string",enum:["delay","unavailable","rate-limit"]},count:integer,delayMs:integer},["path","mode"]]});
add("/api/test/faults","get","List active local GET faults",{tag:"QA utilities",reset:true});
add("/api/test/faults","delete","Clear local GET faults",{tag:"QA utilities",reset:true});
