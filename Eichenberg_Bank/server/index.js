import express from "express";
import jwt from "jsonwebtoken";
import {
  randomUUID,
  randomBytes,
  createHash,
  timingSafeEqual,
} from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import { z, ZodError } from "zod";
import PDFDocument from "pdfkit";
import swaggerUi from "swagger-ui-express";
import {
  initialize,
  read,
  write,
  mutate,
  reset,
  secret,
  passwordHash,
  verifyPassword,
  dataDir,
} from "./store.js";
import { validIban, makeIban, formatIban } from "./iban.js";
import { registerBanking } from "./banking.js";
import { registerCorporate } from "./corporate.js";
import { registerProducts } from "./products.js";
import { openapi } from "./openapi.js";
import { registerP0 } from "./p0.js";
import { installQaFaults, registerReviewNotes } from "./p1.js";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
initialize();
const key = secret(),
  port = Number(process.env.PORT || 3000),
  host = process.env.HOST || "127.0.0.1";
const app = express();
app.disable("x-powered-by");
const defaultJson = express.json({ limit: "128kb" });
const documentJson = express.json({ limit: "768kb" });
app.use((req,res,next) => (req.method === "POST" && req.path === "/api/documents" ? documentJson : defaultJson)(req,res,next));
app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "X-Frame-Options": ["/verification-frame/provider.html", "/verification-frame/challenge.html", "/verification-frame/info.html"].includes(req.path) ? "SAMEORIGIN" : "DENY",
  });
  if (req.path.startsWith("/verification-frame/")) {
    res.set("Content-Security-Policy", "default-src 'none'; script-src 'self'; style-src 'self'; frame-src 'self'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'");
    res.set("Cache-Control", "no-store");
  }
  if (req.path.startsWith("/api")) res.set("Cache-Control", "no-store");
  next();
});
const APIError = class extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
};
const err = (status, code, message) => {
  throw new APIError(status, code, message);
};
const now = () => Date.now(),
  today = () => new Date().toISOString().slice(0, 10);
const otp = "123456";
const lockMs = 5 * 60 * 1000,
  challengeMs = 5 * 60 * 1000;
const accessSec = Number(process.env.ACCESS_TTL_SECONDS || 900),
  refreshMs = 24 * 60 * 60 * 1000;
const demoKey = process.env.DEMO_RESET_KEY || "local-demo-reset";
const hash = (v) => createHash("sha256").update(v).digest("hex");
const safeEqual = (a, b) => {
  const x = Buffer.from(String(a)),
    y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
};
const audit = (type, actor, details = {}) =>
  mutate("audit", (a) =>
    a.push({
      id: randomUUID(),
      type,
      actorId: actor ?? null,
      createdAt: new Date().toISOString(),
      ...details,
    }),
  );
const publicUser = (u) => ({
  id: u.id,
  username: u.username,
  name: u.name,
  role: u.role,
  customerId: u.customerId,
  email: u.email,
  mfa: u.mfa,
  ...(u.corporateRole ? { corporateRole: u.corporateRole } : {}),
});
const getUser = (id) => read("users").find((u) => u.id === id);
const str = (min = 1, max = 120) => z.string().trim().min(min).max(max);
const password = z
  .string()
  .min(10)
  .max(128)
  .regex(/[a-zA-Z]/, "Password must contain a letter")
  .regex(/[0-9]/, "Password must contain a number");
const username = z
  .string()
  .trim()
  .min(3)
  .max(40)
  .regex(/^[a-zA-Z0-9._-]+$/)
  .transform((s) => s.toLowerCase());
const email = z
  .email()
  .max(120)
  .transform((s) => s.toLowerCase());
const challengeId = z.uuid();
const roles = ["retail", "private", "business", "advisor", "admin"];
const cookieName = "eb_refresh";
function getCookie(req) {
  return (req.headers.cookie || "")
    .split(";")
    .map((s) => s.trim())
    .find((s) => s.startsWith(cookieName + "="))
    ?.slice(cookieName.length + 1);
}
function accessToken(user, session) {
  return jwt.sign({ sub: user.id, role: user.role, sid: session.id }, key, {
    expiresIn: accessSec,
    issuer: "eichenberg-demo",
    audience: "eichenberg-api",
    algorithm: "HS256",
  });
}
function cookie(res, token) {
  res.cookie(cookieName, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.COOKIE_SECURE === "1",
    path: "/api/auth",
    maxAge: refreshMs,
  });
}
function clearCookie(res) {
  res.clearCookie(cookieName, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.COOKIE_SECURE === "1",
    path: "/api/auth",
  });
}
function startSession(user, res) {
  const token = randomBytes(32).toString("hex");
  const session = {
    id: randomUUID(),
    userId: user.id,
    refreshHash: hash(token),
    expiresAt: now() + refreshMs,
    revoked: false,
    createdAt: new Date().toISOString(),
  };
  mutate("sessions", (s) => s.push(session));
  cookie(res, token);
  return {
    accessToken: accessToken(user, session),
    expiresIn: accessSec,
    user: publicUser(user),
  };
}
function authenticate(req, res, next) {
  try {
    const m = /^Bearer (.+)$/.exec(req.headers.authorization || "");
    if (!m) err(401, "unauthorized", "Sign in required.");
    let claims;
    try {
      claims = jwt.verify(m[1], key, {
        algorithms: ["HS256"],
        issuer: "eichenberg-demo",
        audience: "eichenberg-api",
      });
    } catch {
      err(401, "invalid_token", "Access token expired or invalid.");
    }
    const user = getUser(claims.sub),
      session = read("sessions").find(
        (s) =>
          s.id === claims.sid &&
          s.userId === claims.sub &&
          !s.revoked &&
          s.expiresAt > now(),
      );
    if (!user || user.status !== "active" || !session)
      err(401, "session_expired", "Session expired.");
    if (
      user.role === "business" &&
      user.corporateRole !== "owner" &&
      !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
      !req.path.startsWith("/api/corporate/") &&
      !req.path.startsWith("/api/me/") &&
      !req.path.startsWith("/api/security/") &&
      !req.path.startsWith("/api/preferences") &&
      !req.path.startsWith("/api/messages/") &&
      !["/api/me", "/api/auth/logout", "/api/auth/logout-all"].includes(
        req.path,
      )
    )
      err(
        403,
        "corporate_permission",
        "Use the corporate approval workflow for delegated banking.",
      );
    req.user = user;
    req.session = session;
    next();
  } catch (e) {
    next(e);
  }
}
function customer(req) {
  if (!req.user.customerId)
    err(403, "customer_required", "Customer banking role required.");
  return req.user.customerId;
}
function ownedAccount(req, id) {
  const a = read("accounts").find(
    (a) => a.id === id && a.customerId === customer(req),
  );
  if (!a) err(404, "account_not_found", "Account not found.");
  return a;
}
function issueChallenge(type, userId, meta = {}) {
  const id = randomUUID();
  mutate("challenges", (a) => {
    for (const v of a)
      if (v.userId === userId && v.type === type) v.used = true;
    a.push({
      id,
      type,
      userId,
      expiresAt: now() + challengeMs,
      attempts: 0,
      used: false,
      ...meta,
    });
  });
  return { challengeId: id, expiresIn: challengeMs / 1000, demoCode: otp };
}
function takeChallenge(id, type, code) {
  const list = read("challenges"),
    c = list.find((x) => x.id === id && x.type === type);
  if (!c || c.used || c.expiresAt <= now())
    err(400, "challenge_expired", "Verification challenge expired or used.");
  if (c.attempts >= 5)
    err(429, "challenge_locked", "Too many verification attempts.");
  if (!safeEqual(code, otp)) {
    c.attempts++;
    write("challenges", list);
    err(400, "invalid_code", "Invalid verification code.");
  }
  c.used = true;
  write("challenges", list);
  return c;
}
const guardQA = req => {if(!isLoopback(req)||!safeEqual(req.headers["x-demo-reset-key"],demoKey))err(403,"forbidden","Local demo reset key required.");};
const clearQaFaults=installQaFaults(app,{enabled:process.env.DEMO_QA_MODE==="1",guard:guardQA,err});
const authBody = z.object({ username, password: z.string().min(1).max(128) });
const otpBody = z.object({ challengeId, code: z.string().regex(/^\d{6}$/) });
app.get("/api/health", (req, res) =>
  res.json({
    status: "ok",
    release: "5.0.0",
    storage: "json",
    simulation: true,
  }),
);
app.get("/api/public/rates", (req, res) =>
  res.json({
    base: "EUR",
    illustrative: true,
    rates: { EUR: 1, USD: 1.08, GBP: 0.85, CHF: 0.94, INR: 90.5, SGD: 1.45 },
  }),
);
app.post("/api/auth/login", (req, res) => {
  const b = authBody.parse(req.body),
    users = read("users"),
    u = users.find((u) => u.username === b.username);
  if (u && u.lockedUntil > now())
    err(423, "account_locked", "Account temporarily locked. Try again later.");
  if (
    !u ||
    u.status !== "active" ||
    !verifyPassword(b.password, u.passwordHash)
  ) {
    if (u) {
      u.failed =
        (u.lockedUntil && u.lockedUntil <= now() ? 0 : u.failed || 0) + 1;
      u.lockedUntil = 0;
      if (u.failed >= 5) u.lockedUntil = now() + lockMs;
      write("users", users);
      audit("login_failed", u.id);
    }
    err(401, "invalid_credentials", "Invalid username or password.");
  }
  u.failed = 0;
  u.lockedUntil = 0;
  write("users", users);
  audit("mfa_challenge", u.id);
  res.json({ mfaRequired: true, ...issueChallenge("login", u.id) });
});
app.post("/api/auth/verify", (req, res) => {
  const b = otpBody.parse(req.body),
    c = takeChallenge(b.challengeId, "login", b.code),
    u = getUser(c.userId);
  if (!u || u.status !== "active")
    err(401, "invalid_user", "User unavailable.");
  const s = startSession(u, res);
  audit("login_success", u.id);
  res.json(s);
});
app.post("/api/auth/refresh", (req, res) => {
  const token = getCookie(req);
  if (!token) err(401, "refresh_required", "Sign in required.");
  const sessions = read("sessions"),
    s = sessions.find(
      (s) =>
        !s.revoked &&
        s.expiresAt > now() &&
        safeEqual(s.refreshHash, hash(token)),
    );
  if (!s) err(401, "invalid_refresh", "Session expired.");
  const u = getUser(s.userId);
  if (!u || u.status !== "active")
    err(401, "invalid_user", "User unavailable.");
  const newToken = randomBytes(32).toString("hex");
  s.refreshHash = hash(newToken);
  s.expiresAt = now() + refreshMs;
  write("sessions", sessions);
  cookie(res, newToken);
  res.json({
    accessToken: accessToken(u, s),
    expiresIn: accessSec,
    user: publicUser(u),
  });
});
app.post("/api/auth/logout", (req, res) => {
  const token = getCookie(req);
  let actor = null;
  mutate("sessions", (rows) => {
    for (const s of rows)
      if (token && safeEqual(s.refreshHash, hash(token))) {
        s.revoked = true;
        actor = s.userId;
      }
  });
  clearCookie(res);
  if (actor) audit("logout", actor);
  res.json({ status: "signed_out" });
});
const registerSchema = z.object({
  name: str(2, 80),
  username,
  email,
  password,
  country: z.enum(["DE", "AT", "CH", "GB", "IN", "US", "SG"]),
  acceptTerms: z.literal(true),
});
app.post("/api/auth/register", (req, res) => {
  const b = registerSchema.parse(req.body);
  const existing = read("users").find(
    (u) => u.username === b.username || u.email === b.email,
  );
  if (existing) {
    if (
      existing.status === "pending" &&
      existing.username === b.username &&
      existing.email === b.email &&
      verifyPassword(b.password, existing.passwordHash)
    ) {
      return res.status(201).json({
        status: "pending_verification",
        ...issueChallenge("register", existing.id),
      });
    }
    err(409, "duplicate_user", "Username or email already registered.");
  }
  const id = randomUUID();
  const u = {
    id,
    username: b.username,
    name: b.name,
    email: b.email,
    passwordHash: passwordHash(b.password),
    role: "retail",
    customerId: null,
    status: "pending",
    failed: 0,
    lockedUntil: 0,
    mfa: true,
    country: b.country,
  };
  mutate("users", (rows) => rows.push(u));
  audit("registration_started", id);
  res.status(201).json({
    status: "pending_verification",
    ...issueChallenge("register", id),
  });
});
app.post("/api/auth/register/verify", (req, res) => {
  const b = otpBody.parse(req.body),
    c = takeChallenge(b.challengeId, "register", b.code),
    u = getUser(c.userId);
  if (!u || u.status !== "pending")
    err(409, "already_registered", "Registration already completed.");
  const cid = "c-" + randomUUID(),
    aid = "acc-" + randomUUID();
  mutate("customers", (a) =>
    a.push({
      id: cid,
      name: u.name,
      email: u.email,
      country: u.country,
      language: "en",
      customerType: "retail",
    }),
  );
  mutate("accounts", (a) =>
    a.push({
      id: aid,
      customerId: cid,
      name: "Everyday account",
      type: "current",
      iban: formatIban(
        makeIban(
          "DE",
          "00000000" +
            BigInt("0x" + aid.slice(-12))
              .toString()
              .slice(-10)
              .padStart(10, "0"),
        ),
      ),
      currency: "EUR",
      balanceMinor: 0,
      availableMinor: 0,
      status: "active",
    }),
  );
  mutate("users", (a) => {
    const x = a.find((x) => x.id === u.id);
    x.customerId = cid;
    x.status = "active";
  });
  audit("registration_verified", u.id);
  res.json({ status: "active", message: "Demo account activated." });
});
app.post("/api/auth/forgot", (req, res) => {
  const b = z.object({ username }).parse(req.body),
    u = read("users").find(
      (u) => u.username === b.username && u.status === "active",
    );
  if (u) {
    audit("password_reset_requested", u.id);
    return res.json({
      message: "Demo reset instructions generated.",
      ...issueChallenge("reset", u.id),
    });
  }
  res.json({
    message: "If the account exists, reset instructions are available.",
  });
});
app.post("/api/auth/reset", (req, res) => {
  const b = otpBody.extend({ password }).parse(req.body),
    c = takeChallenge(b.challengeId, "reset", b.code);
  mutate("users", (a) => {
    const u = a.find((u) => u.id === c.userId);
    u.passwordHash = passwordHash(b.password);
    u.failed = 0;
    u.lockedUntil = 0;
  });
  mutate("sessions", (a) =>
    a.forEach((s) => {
      if (s.userId === c.userId) s.revoked = true;
    }),
  );
  mutate("challenges", (a) =>
    a.forEach((x) => {
      if (x.userId === c.userId) x.used = true;
    }),
  );
  audit("password_reset", c.userId);
  clearCookie(res);
  res.json({ status: "password_updated" });
});
app.get("/api/me", authenticate, (req, res) => res.json(publicUser(req.user)));
app.patch("/api/me", authenticate, (req, res) => {
  const b = z
    .object({ name: str(2, 80), language: z.enum(["en", "de"]).optional() })
    .parse(req.body);
  let user;
  mutate("users", (a) => {
    user = a.find((u) => u.id === req.user.id);
    user.name = b.name;
  });
  if (user.customerId)
    mutate("customers", (a) => {
      const c = a.find((c) => c.id === user.customerId);
      if (c) {
        if (user.role !== "business" || user.corporateRole === "owner")
          c.name = b.name;
        if (b.language) c.language = b.language;
      }
    });
  audit("profile_updated", user.id);
  res.json(publicUser(user));
});
app.post("/api/me/password", authenticate, (req, res) => {
  const b = z
    .object({ currentPassword: z.string().max(128), newPassword: password })
    .parse(req.body);
  if (!verifyPassword(b.currentPassword, req.user.passwordHash))
    err(400, "wrong_password", "Current password is incorrect.");
  mutate("users", (a) => {
    a.find((u) => u.id === req.user.id).passwordHash = passwordHash(
      b.newPassword,
    );
  });
  mutate("sessions", (a) =>
    a.forEach((s) => {
      if (s.userId === req.user.id && s.id !== req.session.id) s.revoked = true;
    }),
  );
  mutate("challenges", (a) =>
    a.forEach((x) => {
      if (x.userId === req.user.id) x.used = true;
    }),
  );
  audit("password_changed", req.user.id);
  res.json({ status: "password_updated" });
});
app.get("/api/me/security", authenticate, (req, res) =>
  res.json({
    sessions: read("sessions")
      .filter(
        (s) => s.userId === req.user.id && !s.revoked && s.expiresAt > now(),
      )
      .map((s) => ({
        id: s.id,
        createdAt: s.createdAt,
        current: s.id === req.session.id,
      })),
    events: read("audit")
      .filter((a) => a.actorId === req.user.id)
      .slice(-25)
      .reverse(),
  }),
);
app.delete("/api/me/sessions/:id", authenticate, (req, res) => {
  if (req.params.id === req.session.id)
    err(400, "current_session", "Sign out to close your current session.");
  let found = false;
  mutate("sessions", (a) => {
    for (const s of a)
      if (s.id === req.params.id && s.userId === req.user.id && !s.revoked) {
        s.revoked = true;
        found = true;
      }
  });
  if (!found) err(404, "not_found", "Session not found.");
  audit("session_revoked", req.user.id);
  res.json({ status: "revoked" });
});
const fx = { EUR: 1, USD: 1.08, GBP: 0.85, CHF: 0.94, INR: 90.5, SGD: 1.45 };
const myAccounts = (req) =>
  read("accounts").filter(
    (a) => a.customerId === req.user.customerId && a.customerId !== null,
  );
app.get("/api/dashboard", authenticate, (req, res) => {
  const accounts = myAccounts(req),
    ids = new Set(accounts.map((a) => a.id));
  const tx = read("transactions")
    .filter((t) => ids.has(t.accountId))
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
    .slice(0, 5);
  const ben = read("beneficiaries").filter(
    (b) => b.customerId === req.user.customerId && b.customerId !== null,
  );
  const messages = read("notifications").filter(
    (n) => n.customerId === req.user.customerId && n.customerId !== null,
  );
  const sum = accounts.reduce(
      (n, a) => n + Math.round(a.balanceMinor / fx[a.currency]),
      0,
    ),
    available = accounts.reduce(
      (n, a) => n + Math.round(a.availableMinor / fx[a.currency]),
      0,
    );
  res.json({
    accounts,
    totalEURMinor: sum,
    availableEURMinor: available,
    recentTransactions: tx,
    beneficiaryCount: ben.length,
    unreadMessages: messages.filter((n) => !n.read).length,
    baseCurrency: "EUR",
    ratesIllustrative: true,
  });
});
app.get("/api/accounts", authenticate, (req, res) => res.json(myAccounts(req)));
app.get("/api/accounts/:id", authenticate, (req, res) =>
  res.json(ownedAccount(req, req.params.id)),
);
const txQuery = z.object({
  q: z.string().max(120).optional(),
  accountId: z.string().max(100).optional(),
  status: z.enum(["booked", "pending"]).optional(),
  category: z.string().max(40).optional(),
  categories: z.string().max(400).regex(/^[a-z_,]+$/).optional(),
  currencies: z.string().max(40).regex(/^(EUR|USD|GBP|CHF|INR|SGD)(,(EUR|USD|GBP|CHF|INR|SGD))*$/).optional(),
  minAmountMinor: z.coerce.number().int().min(-1000000000).max(1000000000).optional(),
  maxAmountMinor: z.coerce.number().int().min(-1000000000).max(1000000000).optional(),
  sorts: z.string().max(160).regex(/^(date|description|status|amount|category|currency)_(asc|desc)(,(date|description|status|amount|category|currency)_(asc|desc))*$/).optional(),
  ids: z.string().max(10000).regex(/^[a-zA-Z0-9_\-,]+$/).optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  sort: z
    .enum(["date_desc", "date_asc", "amount_desc", "amount_asc"])
    .default("date_desc"),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
});
function getTx(req) {
  const query = txQuery.parse(req.query);
  if (query.from && query.to && query.from > query.to)
    err(400, "invalid_date_range", "Start date must precede end date.");
  const ids = new Set(myAccounts(req).map((a) => a.id));
  if (query.accountId && !ids.has(query.accountId))
    err(404, "account_not_found", "Account not found.");
  let rows = read("transactions").filter((t) => ids.has(t.accountId));
  if (query.accountId)
    rows = rows.filter((t) => t.accountId === query.accountId);
  if (query.q) {
    const s = query.q.toLowerCase();
    rows = rows.filter((t) =>
      (t.description + " " + t.reference + " " + t.category)
        .toLowerCase()
        .includes(s),
    );
  }
  if (query.status) rows = rows.filter((t) => t.status === query.status);
  if (query.category) rows = rows.filter((t) => t.category === query.category);
  if (query.from) rows = rows.filter((t) => t.date >= query.from);
  if (query.to) rows = rows.filter((t) => t.date <= query.to);
  if (query.categories) rows = rows.filter((t)=>query.categories.split(",").includes(t.category));
  if (query.currencies) rows = rows.filter((t)=>query.currencies.split(",").includes(t.currency));
  if (query.minAmountMinor !== undefined && query.maxAmountMinor !== undefined && query.minAmountMinor > query.maxAmountMinor)
    err(400,"invalid_amount_range","Minimum amount must not exceed maximum amount.");
  const equivalent = (t) => Math.round(t.amountMinor / fx[t.currency]);
  if (query.minAmountMinor !== undefined) rows = rows.filter((t)=>equivalent(t)>=query.minAmountMinor);
  if (query.maxAmountMinor !== undefined) rows = rows.filter((t)=>equivalent(t)<=query.maxAmountMinor);
  if (query.ids) {
    const selected = new Set(query.ids.split(","));
    rows = rows.filter((t)=>selected.has(t.id));
  }
  const orders = (query.sorts || query.sort).split(",");
  rows.sort((a, b) => {
    for (const order of orders) {
      const [field, direction]=order.split("_");
      const n=field==="amount" ? a.amountMinor / fx[a.currency] - b.amountMinor / fx[b.currency] :
        String(a[field] || "").localeCompare(String(b[field] || ""));
      if(n) return direction==="desc" ? -n : n;
    }
    return a.id.localeCompare(b.id);
  });
  return { rows, query };
}
app.get("/api/transactions/analytics", authenticate, (req,res)=>{
  const {rows}=getTx(req), groups={};
  let incomeMinor=0,expenseMinor=0;
  for(const row of rows){if(row.status!=="booked")continue;const eur=Math.round(row.amountMinor/fx[row.currency]);if(eur>=0)incomeMinor+=eur;else{expenseMinor-=eur;groups[row.category]=(groups[row.category]||0)-eur;}}
  res.json({count:rows.length,bookedCount:rows.filter(x=>x.status==="booked").length,incomeMinor,expenseMinor,netMinor:incomeMinor-expenseMinor,categories:Object.entries(groups).map(([category,amountMinor])=>({category,amountMinor})).sort((a,b)=>b.amountMinor-a.amountMinor||a.category.localeCompare(b.category))});
});
app.get("/api/transactions", authenticate, (req, res) => {
  const { rows, query } = getTx(req);
  res.json({
    items: rows.slice(
      (query.page - 1) * query.pageSize,
      query.page * query.pageSize,
    ),
    total: rows.length,
    page: query.page,
    pageSize: query.pageSize,
  });
});
function csvCell(v) {
  const s = String(v);
  const safe = /^[=+@\-\t\r]/.test(s) && typeof v === "string" ? "'" + s : s;
  return '"' + safe.replaceAll('"', '""') + '"';
}
app.get("/api/transactions/export", authenticate, (req, res) => {
  const { rows } = getTx(req);
  const keys = [
    "id",
    "accountId",
    "date",
    "description",
    "category",
    "amountMinor",
    "currency",
    "status",
    "reference",
  ];
  res
    .set(
      "Content-Disposition",
      'attachment; filename="eichenberg-transactions.csv"',
    )
    .type("text/csv")
    .send(
      keys.join(",") +
        "\r\n" +
        rows.map((r) => keys.map((k) => csvCell(r[k])).join(",")).join("\r\n"),
    );
});
app.get("/api/accounts/:id/statement", authenticate, (req, res) => {
  const a = ownedAccount(req, req.params.id),
    rows = read("transactions")
      .filter((t) => t.accountId === a.id)
      .sort((a, b) => b.date.localeCompare(a.date));
  const fmt = (n) =>
    new Intl.NumberFormat("en-DE", {
      style: "currency",
      currency: a.currency,
    }).format(n / 100);
  res
    .set(
      "Content-Disposition",
      'attachment; filename="eichenberg-' + a.id + '-statement.pdf"',
    )
    .type("application/pdf");
  const doc = new PDFDocument({
    size: "A4",
    margin: 45,
    info: { Title: "Eichenberg Bank — Demo account statement" },
  });
  doc.pipe(res);
  doc.fontSize(22).fillColor("#173d32").text("eichenberg BANK");
  doc
    .moveDown(0.5)
    .fontSize(12)
    .fillColor("#555")
    .text("FICTIONAL BANKING SIMULATION — NO REAL FUNDS");
  doc.moveDown().fillColor("#173d32").fontSize(18).text("Account statement");
  doc
    .fontSize(11)
    .fillColor("#333")
    .text(a.name)
    .text(a.iban)
    .text("Booked balance: " + fmt(a.balanceMinor))
    .text("Generated: " + today());
  doc.moveDown();
  rows.forEach((t) => {
    if (doc.y > 740) doc.addPage();
    doc
      .fontSize(10)
      .fillColor("#333")
      .text(
        t.date +
          "    " +
          t.description +
          "    " +
          fmt(t.amountMinor) +
          "    " +
          t.status,
      );
    doc.moveDown(0.35);
  });
  doc.end();
});
const beneficiarySchema = z.object({
  name: str(2, 80),
  iban: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase().replace(/\s+/g, ""))
    .pipe(
      z
        .string()
        .regex(
          /^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$/,
          "Enter a valid IBAN-format identifier",
        ),
    ),
  country: z.enum([
    "DE",
    "AT",
    "CH",
    "GB",
    "FR",
    "NL",
    "BE",
    "ES",
    "IT",
    "IE",
    "PT",
    "LU",
    "FI",
    "GR",
  ]),
  currency: z.enum(["EUR", "USD", "GBP", "CHF", "INR", "SGD"]),
  nickname: z.string().trim().max(40).default(""),
});
app.get("/api/beneficiaries", authenticate, (req, res) =>
  res.json(read("beneficiaries").filter((b) => b.customerId === customer(req))),
);
app.post("/api/beneficiaries", authenticate, (req, res) => {
  const cid = customer(req),
    b = beneficiarySchema.parse(req.body);
  if (!b.iban.startsWith(b.country))
    err(400, "country_mismatch", "IBAN country prefix does not match country.");
  if (!validIban(b.iban))
    err(
      400,
      "invalid_iban",
      "Use a supported IBAN with valid length and checksum.",
    );
  if (
    read("beneficiaries").some(
      (x) => x.customerId === cid && x.iban.replace(/\s+/g, "") === b.iban,
    )
  )
    err(409, "duplicate_beneficiary", "Beneficiary already exists.");
  const item = {
    id: randomUUID(),
    customerId: cid,
    ...b,
    status: "unverified",
  };
  mutate("beneficiaries", (a) => a.push(item));
  audit("beneficiary_created", req.user.id, { entityId: item.id });
  res.status(201).json(item);
});
app.patch("/api/beneficiaries/:id", authenticate, (req, res) => {
  const cid = customer(req),
    b = beneficiarySchema.parse(req.body),
    a = read("beneficiaries"),
    x = a.find((x) => x.id === req.params.id && x.customerId === cid);
  if (!x) err(404, "not_found", "Beneficiary not found.");
  if (!b.iban.startsWith(b.country))
    err(400, "country_mismatch", "IBAN country prefix does not match country.");
  if (!validIban(b.iban))
    err(
      400,
      "invalid_iban",
      "Use a supported IBAN with valid length and checksum.",
    );
  if (
    a.some(
      (y) =>
        y.id !== x.id &&
        y.customerId === cid &&
        y.iban.replace(/\s+/g, "") === b.iban,
    )
  )
    err(409, "duplicate_beneficiary", "Beneficiary already exists.");
  if (x.iban.replace(/\s+/g, "") !== b.iban || x.country !== b.country)
    x.status = "unverified";
  Object.assign(x, b);
  write("beneficiaries", a);
  audit("beneficiary_updated", req.user.id, { entityId: x.id });
  res.json(x);
});
app.post("/api/beneficiaries/:id/verification", authenticate, (req, res) => {
  const cid = customer(req),
    x = read("beneficiaries").find(
      (b) => b.id === req.params.id && b.customerId === cid,
    );
  if (!x) err(404, "not_found", "Beneficiary not found.");
  res.json(
    issueChallenge("beneficiary", req.user.id, {
      entityId: x.id,
      entityIban: x.iban,
    }),
  );
});
app.post("/api/beneficiaries/:id/verify", authenticate, (req, res) => {
  const b = otpBody.parse(req.body),
    cid = customer(req);
  const x = read("beneficiaries").find(
    (b) => b.id === req.params.id && b.customerId === cid,
  );
  if (!x) err(404, "not_found", "Beneficiary not found.");
  const c = read("challenges").find((c) => c.id === b.challengeId);
  if (
    !c ||
    c.userId !== req.user.id ||
    c.entityId !== x.id ||
    c.entityIban !== x.iban
  )
    err(
      400,
      "challenge_mismatch",
      "Verification challenge does not match beneficiary.",
    );
  takeChallenge(b.challengeId, "beneficiary", b.code);
  mutate("beneficiaries", (a) => {
    a.find((y) => y.id === x.id).status = "verified";
  });
  audit("beneficiary_verified", req.user.id, { entityId: x.id });
  res.json({ ...x, status: "verified" });
});
app.delete("/api/beneficiaries/:id", authenticate, (req, res) => {
  const cid = customer(req);
  let found = false;
  mutate("beneficiaries", (a) => {
    const i = a.findIndex(
      (b) => b.id === req.params.id && b.customerId === cid,
    );
    if (i >= 0) {
      a.splice(i, 1);
      found = true;
    }
  });
  if (!found) err(404, "not_found", "Beneficiary not found.");
  audit("beneficiary_deleted", req.user.id, { entityId: req.params.id });
  res.status(204).end();
});
app.get("/api/notifications", authenticate, (req, res) =>
  res.json(read("notifications").filter((n) => n.customerId === customer(req))),
);
app.patch("/api/notifications/:id/read", authenticate, (req, res) => {
  const cid = customer(req),
    n = mutate("notifications", (rows) => {
      const n = rows.find(
        (n) => n.id === req.params.id && n.customerId === cid,
      );
      if (n) n.read = true;
      return n;
    });
  if (!n) err(404, "not_found", "Message not found.");
  res.json(n);
});
const bankingContext = {
  authenticate,
  customer,
  ownedAccount,
  err,
  audit,
  issueChallenge,
  takeChallenge,
};
const banking = registerBanking(app, bankingContext);
registerCorporate(app, { ...bankingContext, ...banking });
registerProducts(app, { ...bankingContext, ...banking });
registerP0(app, { ...bankingContext, myAccounts });
registerReviewNotes(app,bankingContext);
app.get("/api/test/status", (req, res) => {
  if (!isLoopback(req) || !safeEqual(req.headers["x-demo-reset-key"], demoKey))
    err(403, "forbidden", "Local demo reset key required.");
  res.json({
    release: "5.0.0",
    counts: Object.fromEntries(
      [
        "users",
        "accounts",
        "transactions",
        "beneficiaries",
        "payments",
        "paymentMessages",
        "cards",
        "mandates",
        "disputes",
        "journal",
        "corporateBatches",
        "employees",
        "savingsGoals",
        "deposits",
        "loans",
        "investmentTrades",
        "documents",
        "transactionNotes",
        "dashboardPreferences",
      ].map((n) => [n, read(n).length]),
    ),
  });
});
function isLoopback(req) {
  return ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(
    req.socket.remoteAddress,
  );
}
app.post("/api/test/reset", (req, res) => {
  if (!isLoopback(req) || !safeEqual(req.headers["x-demo-reset-key"], demoKey))
    err(403, "forbidden", "Local demo reset key required.");
  reset();
  clearQaFaults();
  clearCookie(res);
  res.json({ status: "reset" });
});
app.get("/openapi.json", (req, res) => res.json(openapi));
app.use(
  "/docs",
  swaggerUi.serve,
  swaggerUi.setup(openapi, { customSiteTitle: "Eichenberg API Explorer" }),
);
app.use("/api", (req, res) =>
  res
    .status(404)
    .json({ code: "not_found", message: "API endpoint not found." }),
);
const dist = path.join(root, "dist");
app.use(express.static(dist));
app.get(/.*/, (req, res) => {
  const file = path.join(dist, "index.html");
  if (fs.existsSync(file)) res.sendFile(file);
  else
    res
      .status(200)
      .send("Eichenberg API is ready. Run npm run build or npm run dev.");
});
app.use((e, req, res, next) => {
  if (res.headersSent) return next(e);
  if (e instanceof ZodError)
    return res.status(400).json({
      code: "validation_error",
      message: "Please check the supplied fields.",
      fields: e.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })),
    });
  if (e instanceof APIError)
    return res.status(e.status).json({ code: e.code, message: e.message });
  if (e.status === 400 && e.type === "entity.parse.failed")
    return res
      .status(400)
      .json({ code: "invalid_json", message: "Malformed JSON." });
  if (e.status === 413)
    return res
      .status(413)
      .json({ code: "payload_too_large", message: "Request too large." });
  console.error(e);
  res
    .status(500)
    .json({ code: "internal_error", message: "Unexpected error; try again." });
});
if (!Number.isFinite(accessSec) || accessSec < 1)
  throw Error("ACCESS_TTL_SECONDS must be positive");
app.listen(port, host, () =>
  console.log(
    "Eichenberg Release 5: http://" + host + ":" + port + " · JSON: " + dataDir,
  ),
);
