import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { makeIban, formatIban, compact, validIban } from "./iban.js";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const dataDir = path.resolve(
  process.env.DATA_DIR || path.join(root, "data/runtime"),
);
const seedDir = path.join(root, "data/seed");
export const names = [
  "users",
  "customers",
  "accounts",
  "transactions",
  "beneficiaries",
  "notifications",
  "sessions",
  "challenges",
  "audit",
  "preferences",
  "payments",
  "paymentMessages",
  "cards",
  "mandates",
  "disputes",
  "customerReviews",
  "journal",
  "openingBalances",
  "clearingRuns",
  "corporatePolicies",
  "employees",
  "corporateBatches",
  "savingsGoals",
  "deposits",
  "loans",
  "investmentInstruments",
  "investmentTrades",
  "investmentPositions",
  "productActions",
  "documents",
  "transactionNotes",
  "dashboardPreferences",
];
let pending = null;
const redo = path.join(dataDir, ".redo.json");
function atomicFile(file, value) {
  const tmp = file + "." + randomBytes(5).toString("hex") + ".tmp";
  try {
    fs.writeFileSync(tmp, JSON.stringify(value, null, 2) + "\n", {
      mode: 0o600,
    });
    fs.renameSync(tmp, file);
  } finally {
    if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
  }
}
function recover() {
  if (fs.existsSync(redo)) {
    const changes = JSON.parse(fs.readFileSync(redo, "utf8"));
    for (const [name, value] of Object.entries(changes)) {
      if (!names.includes(name)) throw Error("Invalid redo journal");
      atomicFile(path.join(dataDir, name + ".json"), value);
    }
    fs.unlinkSync(redo);
  }
}
// Synchronous transaction: buffer changes, persist a redo journal, commit collections, recover after interrupted commit.
export function atomic(fn) {
  if (pending) return fn();
  pending = {};
  let result;
  try {
    result = fn();
    if (result && typeof result.then === "function")
      throw Error("Async transaction is unsupported");
    const changes = pending;
    pending = null;
    if (Object.keys(changes).length) {
      atomicFile(redo, changes);
      recover();
    }
    return result;
  } catch (e) {
    pending = null;
    throw e;
  }
}
export function passwordHash(p) {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + scryptSync(p, salt, 64).toString("hex");
}
export function verifyPassword(p, h) {
  try {
    const [s, d] = h.split(":");
    return timingSafeEqual(Buffer.from(d, "hex"), scryptSync(p, s, 64));
  } catch {
    return false;
  }
}
export function read(name) {
  if (!names.includes(name)) throw Error("unknown collection");
  if (pending && Object.hasOwn(pending, name))
    return structuredClone(pending[name]);
  return JSON.parse(
    fs.readFileSync(path.join(dataDir, name + ".json"), "utf8"),
  );
}
export function write(name, value) {
  if (!names.includes(name)) throw Error("unknown collection");
  if (pending) {
    pending[name] = structuredClone(value);
    return;
  }
  fs.mkdirSync(dataDir, { recursive: true });
  atomicFile(path.join(dataDir, name + ".json"), value);
}
export function mutate(name, fn) {
  const rows = read(name);
  const result = fn(rows);
  write(name, rows);
  return result;
}
function seeded(name) {
  const rows = JSON.parse(
    fs.readFileSync(path.join(seedDir, name + ".json"), "utf8"),
  );
  return name === "users"
    ? rows.map((u) => ({
        ...u,
        passwordHash: passwordHash("Password123!"),
        failed: 0,
        lockedUntil: 0,
        status: "active",
        mfa: true,
      }))
    : rows;
}
function baseline() {
  const tx = read("transactions");
  return read("accounts").map((a) => ({
    accountId: a.id,
    amountMinor:
      a.balanceMinor -
      tx
        .filter((t) => t.accountId === a.id && t.status === "booked")
        .reduce((n, t) => n + t.amountMinor, 0),
    initialHoldMinor: a.balanceMinor - a.availableMinor,
  }));
}
function migrate() {
  for (const name of ["accounts", "beneficiaries"])
    mutate(name, (rows) => {
      for (const a of rows) {
        const v = compact(a.iban);
        if (v.startsWith("DE00") && /^DE00\d{18}$/.test(v))
          a.iban = formatIban(makeIban("DE", v.slice(4)));
        else if (v.startsWith("GB00DEMO") && v.length === 22)
          a.iban = formatIban(makeIban("GB", v.slice(4)));
        else if (name === "accounts" && !validIban(v)) {
          const digits = BigInt("0x" + Buffer.from(a.id).toString("hex"))
            .toString()
            .slice(-10)
            .padStart(10, "0");
          a.iban = formatIban(makeIban("DE", "00000000" + digits));
        }
      }
    });
  for (const name of ["customers", "accounts", "users"]) {
    const currentRows = read(name);
    if (
      name === "users" &&
      currentRows.some((x) => x.id === "u1010") &&
      currentRows.find((x) => x.id === "u1003")?.corporateRole
    )
      continue;
    if (name === "customers" && currentRows.some((x) => x.id === "c1004"))
      continue;
    if (name === "accounts" && currentRows.some((x) => x.id === "acc6"))
      continue;
    const defaults = seeded(name);
    mutate(name, (rows) => {
      for (const seed of defaults) {
        const current = rows.find((x) => x.id === seed.id);
        if (
          !current &&
          [
            "u1006",
            "u1007",
            "u1008",
            "u1009",
            "u1010",
            "c1004",
            "acc6",
          ].includes(seed.id)
        )
          rows.push(seed);
        if (current && current.id === "u1003" && !current.corporateRole)
          current.corporateRole = "owner";
      }
    });
  }
  const existing = read("openingBalances");
  if (!existing.length) write("openingBalances", baseline());
  else {
    const missing = baseline().filter(
      (x) => !existing.some((e) => e.accountId === x.accountId),
    );
    if (missing.length) write("openingBalances", [...existing, ...missing]);
  }
}
export function initialize() {
  fs.mkdirSync(dataDir, { recursive: true });
  recover();
  for (const name of names) {
    if (!fs.existsSync(path.join(dataDir, name + ".json")))
      write(name, seeded(name));
  }
  atomic(migrate);
}
export function reset() {
  atomic(() => {
    for (const name of names) write(name, seeded(name));
    migrate();
  });
}
export function secret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  const file = path.join(dataDir, ".secret");
  if (!fs.existsSync(file))
    fs.writeFileSync(file, randomBytes(48).toString("hex"), { mode: 0o600 });
  return fs.readFileSync(file, "utf8").trim();
}
