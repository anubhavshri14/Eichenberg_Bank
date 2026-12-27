import fs from "node:fs";
import { randomUUID } from "node:crypto";
import { SaxesParser } from "saxes";
import { validateXML } from "xmllint-wasm";
import { compact, validIban } from "./iban.js";
export const versions = {
  "pain.001": "pain.001.001.09",
  "pain.002": "pain.002.001.10",
  "pacs.008": "pacs.008.001.08",
  "pacs.002": "pacs.002.001.10",
  "pacs.004": "pacs.004.001.09",
  "pain.008": "pain.008.001.08",
  "pacs.003": "pacs.003.001.08",
  "camt.052": "camt.052.001.08",
  "camt.053": "camt.053.001.08",
  "camt.054": "camt.054.001.08",
  "camt.056": "camt.056.001.08",
  "camt.029": "camt.029.001.09",
};
const schemas = Object.fromEntries(
  Object.entries(versions).map(([type, v]) => [
    type,
    fs.readFileSync(
      new URL("./schemas/" + v + ".xsd", import.meta.url),
      "utf8",
    ),
  ]),
);
const ns = (type) => "urn:iso:std:iso:20022:tech:xsd:" + versions[type];
export const isoId = () => randomUUID().replaceAll("-", "");
export const safeXML = (v) =>
  String(v ?? "")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
const tag = (n, v) => "<" + n + ">" + safeXML(v) + "</" + n + ">";
const wrap = (n, s) => "<" + n + ">" + s + "</" + n + ">";
const currency = (n, minor, c = "EUR") =>
  "<" +
  n +
  ' Ccy="' +
  safeXML(c) +
  '">' +
  (Math.abs(minor) / 100).toFixed(2) +
  "</" +
  n +
  ">";
const dateTag = (n, v) => wrap(n, tag("Dt", v));
const party = (n, name) => wrap(n, tag("Nm", String(name).slice(0, 140)));
const acct = (n, iban, c) =>
  wrap(n, wrap("Id", tag("IBAN", compact(iban))) + (c ? tag("Ccy", c) : ""));
const agent = (n, other = false) =>
  wrap(
    n,
    wrap(
      "FinInstnId",
      wrap("Othr", tag("Id", other ? "DEMO-CLEARING" : "EICHENBERG-DEMO")),
    ),
  );
const doc = (type, root, body) =>
  '<?xml version="1.0" encoding="UTF-8"?>\n<Document xmlns="' +
  ns(type) +
  '">' +
  wrap(root, body) +
  "</Document>";
const header = (id, dt, extra = "") =>
  wrap("GrpHdr", tag("MsgId", id) + tag("CreDtTm", dt) + extra);
const settle = wrap("SttlmInf", tag("SttlmMtd", "CLRG"));
const rem = (p) => wrap("RmtInf", tag("Ustrd", p.reference));
const pmtId = (p, interbank = false) =>
  wrap(
    "PmtId",
    tag("InstrId", p.instructionId) +
      tag("EndToEndId", p.endToEndId) +
      (interbank ? tag("TxId", p.transactionId) : "") +
      (p.uetr ? tag("UETR", p.uetr) : ""),
  );
const pmtType = (p) =>
  p.scheme === "international"
    ? ""
    : wrap(
        "PmtTpInf",
        wrap("SvcLvl", tag("Cd", "SEPA")) +
          (p.scheme === "instant"
            ? wrap("LclInstrm", tag("Cd", "INST"))
            : p.scheme === "direct_debit"
              ? wrap("LclInstrm", tag("Cd", "CORE")) + tag("SeqTp", "RCUR")
              : ""),
      );
const charge = (p) =>
  tag("ChrgBr", p.scheme === "international" ? "SHAR" : "SLEV");
const orig = (p, type) =>
  tag(
    "OrgnlMsgId",
    type.startsWith("pain.") ? p.initiationMessageId : p.interbankMessageId,
  ) + tag("OrgnlMsgNmId", versions[type]);
const refs = (p) =>
  tag("OrgnlInstrId", p.instructionId) +
  tag("OrgnlEndToEndId", p.endToEndId) +
  tag("OrgnlTxId", p.transactionId) +
  (p.uetr ? tag("OrgnlUETR", p.uetr) : "");
const grp = (p) =>
  wrap(
    "OrgnlGrpInf",
    orig(p, p.scheme === "direct_debit" ? "pacs.003" : "pacs.008"),
  );
const reason = (p, n = "StsRsnInf") =>
  p.reasonCode ? wrap(n, wrap("Rsn", tag("Cd", p.reasonCode))) : "";
const assign = (p, id, dt) =>
  wrap(
    "Assgnmt",
    tag("Id", id) +
      wrap("Assgnr", agent("Agt")) +
      wrap("Assgne", agent("Agt", true)) +
      tag("CreDtTm", dt),
  );
const total = (p) =>
  tag("NbOfTxs", 1) + tag("CtrlSum", (p.amountMinor / 100).toFixed(2));
const debtor = (p) =>
  party("Dbtr", p.debtorName) +
  acct("DbtrAcct", p.debtorIban, p.sourceCurrency) +
  agent("DbtrAgt");
const creditor = (p) =>
  party("Cdtr", p.creditorName) + acct("CdtrAcct", p.creditorIban, p.currency);
const ibanCreditor = (p) =>
  party("Cdtr", p.creditorName) +
  acct("CdtrAcct", p.creditorIban, p.currency) +
  agent("CdtrAgt", true);
const directMandate = (p) =>
  wrap(
    "DrctDbtTx",
    wrap(
      "MndtRltdInf",
      tag("MndtId", p.mandateId) + tag("DtOfSgntr", p.mandateSignedOn),
    ),
  );
export function paymentXML(
  type,
  p,
  id = isoId(),
  dt = new Date().toISOString(),
  status = "ACSC",
) {
  let root, body;
  switch (type) {
    case "pain.001":
      root = "CstmrCdtTrfInitn";
      body =
        header(id, dt, total(p) + party("InitgPty", p.debtorName)) +
        wrap(
          "PmtInf",
          tag("PmtInfId", p.paymentInfoId) +
            tag("PmtMtd", "TRF") +
            total(p) +
            pmtType(p) +
            dateTag("ReqdExctnDt", p.executionDate) +
            debtor(p) +
            charge(p) +
            wrap(
              "CdtTrfTxInf",
              pmtId(p) +
                wrap("Amt", currency("InstdAmt", p.amountMinor, p.currency)) +
                agent("CdtrAgt", true) +
                creditor(p) +
                rem(p),
            ),
        );
      break;
    case "pain.008":
      root = "CstmrDrctDbtInitn";
      body =
        header(id, dt, total(p) + party("InitgPty", p.creditorName)) +
        wrap(
          "PmtInf",
          tag("PmtInfId", p.paymentInfoId) +
            tag("PmtMtd", "DD") +
            total(p) +
            pmtType(p) +
            tag("ReqdColltnDt", p.executionDate) +
            ibanCreditor(p) +
            charge(p) +
            wrap(
              "DrctDbtTxInf",
              pmtId(p) +
                currency("InstdAmt", p.amountMinor, p.currency) +
                directMandate(p) +
                agent("DbtrAgt") +
                party("Dbtr", p.debtorName) +
                acct("DbtrAcct", p.debtorIban, p.sourceCurrency) +
                rem(p),
            ),
        );
      break;
    case "pacs.008":
      root = "FIToFICstmrCdtTrf";
      body =
        header(id, dt, tag("NbOfTxs", 1) + settle) +
        wrap(
          "CdtTrfTxInf",
          pmtId(p, true) +
            pmtType(p) +
            currency("IntrBkSttlmAmt", p.amountMinor, p.currency) +
            charge(p) +
            debtor(p) +
            agent("CdtrAgt", true) +
            creditor(p) +
            rem(p),
        );
      break;
    case "pacs.003":
      root = "FIToFICstmrDrctDbt";
      body =
        header(id, dt, tag("NbOfTxs", 1) + settle) +
        wrap(
          "DrctDbtTxInf",
          pmtId(p, true) +
            pmtType(p) +
            currency("IntrBkSttlmAmt", p.amountMinor, p.currency) +
            charge(p) +
            tag("ReqdColltnDt", p.executionDate) +
            directMandate(p) +
            ibanCreditor(p) +
            debtor(p) +
            rem(p),
        );
      break;
    case "pain.002":
      root = "CstmrPmtStsRpt";
      body =
        header(id, dt) +
        wrap(
          "OrgnlGrpInfAndSts",
          orig(p, p.scheme === "direct_debit" ? "pain.008" : "pain.001") +
            tag("OrgnlNbOfTxs", 1) +
            tag("GrpSts", status) +
            reason(p),
        ) +
        wrap(
          "OrgnlPmtInfAndSts",
          tag("OrgnlPmtInfId", p.paymentInfoId) +
            tag("PmtInfSts", status) +
            wrap(
              "TxInfAndSts",
              tag("OrgnlInstrId", p.instructionId) +
                tag("OrgnlEndToEndId", p.endToEndId) +
                tag("TxSts", status) +
                reason(p),
            ),
        );
      break;
    case "pacs.002":
      root = "FIToFIPmtStsRpt";
      body =
        header(id, dt) +
        wrap(
          "TxInfAndSts",
          tag("StsId", id) +
            grp(p) +
            refs(p) +
            tag("TxSts", status) +
            reason(p),
        );
      break;
    case "pacs.004":
      root = "PmtRtr";
      body =
        header(id, dt, tag("NbOfTxs", 1) + settle) +
        wrap(
          "TxInf",
          tag("RtrId", id) +
            grp(p) +
            refs(p) +
            currency("OrgnlIntrBkSttlmAmt", p.amountMinor, p.currency) +
            currency("RtrdIntrBkSttlmAmt", p.amountMinor, p.currency) +
            charge(p) +
            reason(p, "RtrRsnInf"),
        );
      break;
    case "camt.056":
      root = "FIToFIPmtCxlReq";
      body =
        assign(p, id, dt) +
        wrap(
          "Undrlyg",
          wrap(
            "TxInf",
            tag("CxlId", id) + grp(p) + refs(p) + reason(p, "CxlRsnInf"),
          ),
        );
      break;
    case "camt.029":
      root = "RsltnOfInvstgtn";
      body =
        assign(p, id, dt) +
        wrap("Sts", tag("Conf", status)) +
        wrap(
          "CxlDtls",
          wrap(
            "TxInfAndSts",
            tag("CxlStsId", id) +
              grp(p) +
              refs(p) +
              tag("TxCxlSts", status === "CNCL" ? "ACCR" : "RJCR"),
          ),
        );
      break;
    default:
      throw Error("Unsupported payment message " + type);
  }
  return doc(type, root, body);
}
const balance = (code, minor, c, d) =>
  wrap(
    "Bal",
    wrap("Tp", wrap("CdOrPrtry", tag("Cd", code))) +
      currency("Amt", minor, c) +
      tag("CdtDbtInd", minor >= 0 ? "CRDT" : "DBIT") +
      dateTag("Dt", d),
  );
const entry = (t) =>
  wrap(
    "Ntry",
    tag("NtryRef", t.id.slice(0, 35)) +
      currency("Amt", t.amountMinor, t.currency) +
      tag("CdtDbtInd", t.amountMinor >= 0 ? "CRDT" : "DBIT") +
      wrap("Sts", tag("Cd", "BOOK")) +
      dateTag("BookgDt", t.date) +
      wrap(
        "BkTxCd",
        wrap(
          "Prtry",
          tag("Cd", t.category.slice(0, 35)) + tag("Issr", "EICHENBERG-DEMO"),
        ),
      ) +
      wrap(
        "NtryDtls",
        wrap(
          "TxDtls",
          wrap("Refs", tag("EndToEndId", String(t.reference).slice(0, 35))) +
            wrap("RmtInf", tag("Ustrd", String(t.description).slice(0, 140))),
        ),
      ),
  );
export function statementXML(
  type,
  a,
  rows,
  id = isoId(),
  dt = new Date().toISOString(),
  opening = 0,
) {
  const d = dt.slice(0, 10),
    root =
      type === "camt.053"
        ? "BkToCstmrStmt"
        : type === "camt.052"
          ? "BkToCstmrAcctRpt"
          : "BkToCstmrDbtCdtNtfctn",
    node =
      type === "camt.053" ? "Stmt" : type === "camt.052" ? "Rpt" : "Ntfctn";
  const booked = rows
      .filter((x) => x.status === "booked")
      .sort((x, y) => x.date.localeCompare(y.date) || x.id.localeCompare(y.id)),
    last = booked.at(-1)?.date || d,
    end = last > d ? last : d,
    start = type === "camt.052" ? end : booked[0]?.date || end;
  const balances =
      type === "camt.054"
        ? ""
        : balance("OPBD", opening, a.currency, start) +
          balance("CLBD", a.balanceMinor, a.currency, end),
    period =
      type === "camt.054"
        ? ""
        : wrap(
            "FrToDt",
            tag("FrDtTm", start + "T00:00:00Z") +
              tag("ToDtTm", end + "T23:59:59Z"),
          );
  return doc(
    type,
    root,
    header(id, dt) +
      wrap(
        node,
        tag("Id", id) +
          tag("CreDtTm", dt) +
          period +
          acct("Acct", a.iban, a.currency) +
          balances +
          booked.map(entry).join(""),
      ),
  );
}
export function parseXML(xml, type) {
  if (
    typeof xml !== "string" ||
    Buffer.byteLength(xml) > 100000 ||
    xml.length < 10
  )
    throw Error("XML must be 10–100,000 bytes.");
  if (/<!DOCTYPE|<!ENTITY/i.test(xml))
    throw Error("DTD and external entities are prohibited.");
  const stack = [];
  let root;
  let count = 0;
  const parser = new SaxesParser({ xmlns: true });
  parser.on("doctype", () => {
    throw Error("DOCTYPE prohibited.");
  });
  parser.on("opentag", (t) => {
    if (++count > 2500 || stack.length > 40)
      throw Error("XML structure exceeds demo limits.");
    if (t.uri !== ns(type))
      throw Error("Unexpected XML namespace. Expected " + ns(type));
    const n = {
      name: t.local,
      text: "",
      children: [],
      attrs: Object.fromEntries(
        Object.values(t.attributes)
          .filter((a) => !a.uri)
          .map((a) => [a.local, a.value]),
      ),
    };
    if (stack.length) stack.at(-1).children.push(n);
    else root = n;
    stack.push(n);
  });
  parser.on("text", (v) => {
    if (stack.length) stack.at(-1).text += v;
  });
  parser.on("cdata", (v) => {
    if (stack.length) stack.at(-1).text += v;
  });
  parser.on("closetag", () => stack.pop());
  parser.on("error", (e) => {
    throw e;
  });
  parser.write(xml).close();
  if (!root || root.name !== "Document")
    throw Error("Expected an ISO 20022 Document.");
  return root;
}
export async function validateISO(type, xml) {
  if (!schemas[type])
    return { valid: false, errors: ["Unsupported message version."] };
  try {
    parseXML(xml, type);
  } catch (e) {
    return { valid: false, errors: [e.message] };
  }
  const result = await validateXML({
    xml: [{ fileName: "payment.xml", contents: xml }],
    schema: [schemas[type]],
  });
  return { valid: result.valid, errors: result.errors.map((e) => e.message) };
}
const child = (n, name) => n?.children.find((c) => c.name === name);
const all = (n, name) => n?.children.filter((c) => c.name === name) || [];
const get = (n, ...names) => names.reduce(child, n)?.text.trim() || "";
const minor = (v) =>
  /^\d+(\.\d{1,2})?$/.test(v) ? Math.round(Number(v) * 100) : NaN;
export function parseInitiation(xml) {
  const root = parseXML(xml, "pain.001"),
    init = child(root, "CstmrCdtTrfInitn"),
    hdr = child(init, "GrpHdr"),
    info = child(init, "PmtInf"),
    tx = child(info, "CdtTrfTxInf"),
    amt = child(child(tx, "Amt"), "InstdAmt");
  if (
    all(init, "PmtInf").length !== 1 ||
    all(info, "CdtTrfTxInf").length !== 1 ||
    get(hdr, "NbOfTxs") !== "1" ||
    (get(info, "NbOfTxs") && get(info, "NbOfTxs") !== "1")
  )
    throw Error(
      "Only single-payment pain.001 files are supported in this release.",
    );
  if (
    get(info, "PmtMtd") !== "TRF" ||
    amt?.attrs.Ccy !== "EUR" ||
    !get(info, "ReqdExctnDt", "Dt")
  )
    throw Error(
      "Import requires an EUR credit transfer and a date-only execution date.",
    );
  if (
    (get(info, "ChrgBr") && get(info, "ChrgBr") !== "SLEV") ||
    (get(tx, "ChrgBr") && get(tx, "ChrgBr") !== "SLEV")
  )
    throw Error("Only SEPA charge bearer SLEV is supported.");
  const service =
      get(info, "PmtTpInf", "SvcLvl", "Cd") ||
      get(tx, "PmtTpInf", "SvcLvl", "Cd"),
    local =
      get(info, "PmtTpInf", "LclInstrm", "Cd") ||
      get(tx, "PmtTpInf", "LclInstrm", "Cd");
  if ((service && service !== "SEPA") || (local && local !== "INST"))
    throw Error("Unsupported payment service or local instrument.");
  const amountMinor = minor(amt.text.trim());
  if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0)
    throw Error("Amount must have at most two decimal places and be positive.");
  for (const sum of [get(hdr, "CtrlSum"), get(info, "CtrlSum")])
    if (sum && minor(sum) !== amountMinor)
      throw Error("Control sum does not match transaction amount.");
  const debtorIban = get(info, "DbtrAcct", "Id", "IBAN"),
    creditorIban = get(tx, "CdtrAcct", "Id", "IBAN");
  if (!validIban(debtorIban) || !validIban(creditorIban))
    throw Error("Invalid debtor or creditor IBAN checksum.");
  const reference = get(tx, "RmtInf", "Ustrd");
  if (all(child(tx, "RmtInf"), "Ustrd").length !== 1 || !reference)
    throw Error("Exactly one unstructured remittance reference is required.");
  if (get(tx, "PmtId", "UETR"))
    throw Error("UETR is not supported on SEPA demo import.");
  return {
    msgId: get(hdr, "MsgId"),
    paymentInfoId: get(info, "PmtInfId"),
    instructionId: get(tx, "PmtId", "InstrId") || isoId(),
    endToEndId: get(tx, "PmtId", "EndToEndId"),
    amountMinor,
    debtorIban: compact(debtorIban),
    creditorIban: compact(creditorIban),
    debtorName: get(info, "Dbtr", "Nm"),
    creditorName: get(tx, "Cdtr", "Nm"),
    executionDate: get(info, "ReqdExctnDt", "Dt"),
    reference,
    scheme: local === "INST" ? "instant" : "sepa",
  };
}

// Deliberately bounded corporate profile: one EUR SEPA PmtInf, 1–30 transfers.
export function batchXML(b) {
  const total =
    tag("NbOfTxs", b.rows.length) +
    tag("CtrlSum", (b.totalMinor / 100).toFixed(2));
  return doc(
    "pain.001",
    "CstmrCdtTrfInitn",
    header(b.messageId, b.createdAt, total + party("InitgPty", b.debtorName)) +
      wrap(
        "PmtInf",
        tag("PmtInfId", b.paymentInfoId) +
          tag("PmtMtd", "TRF") +
          tag("BtchBookg", "true") +
          total +
          pmtType({ scheme: "sepa" }) +
          dateTag("ReqdExctnDt", b.executionDate) +
          debtor({ ...b, sourceCurrency: "EUR" }) +
          tag("ChrgBr", "SLEV") +
          b.rows
            .map((r) =>
              wrap(
                "CdtTrfTxInf",
                pmtId(r) +
                  wrap("Amt", currency("InstdAmt", r.amountMinor)) +
                  agent("CdtrAgt", true) +
                  creditor({ ...r, currency: "EUR" }) +
                  rem(r),
              ),
            )
            .join(""),
      ),
  );
}
export function parseBatchInitiation(xml) {
  const docNode = child(parseXML(xml, "pain.001"), "CstmrCdtTrfInitn"),
    hdr = child(docNode, "GrpHdr"),
    info = child(docNode, "PmtInf"),
    txs = all(info, "CdtTrfTxInf");
  if (all(docNode, "PmtInf").length !== 1 || txs.length < 1 || txs.length > 30)
    throw Error("Expected one PmtInf with 1–30 transfers.");
  if (
    get(info, "PmtMtd") !== "TRF" ||
    get(info, "PmtTpInf", "SvcLvl", "Cd") !== "SEPA" ||
    child(child(info, "PmtTpInf"), "LclInstrm") ||
    (get(info, "ChrgBr") && get(info, "ChrgBr") !== "SLEV")
  )
    throw Error("Only standard EUR SEPA transfers are supported.");
  const rows = txs.map((tx) => {
    const amt = child(child(tx, "Amt"), "InstdAmt"),
      amountMinor = minor(amt?.text.trim() || ""),
      creditorIban = get(tx, "CdtrAcct", "Id", "IBAN"),
      creditorName = get(tx, "Cdtr", "Nm"),
      reference = get(tx, "RmtInf", "Ustrd"),
      endToEndId = get(tx, "PmtId", "EndToEndId"),
      instructionId = get(tx, "PmtId", "InstrId");
    if (
      amt?.attrs.Ccy !== "EUR" ||
      !Number.isSafeInteger(amountMinor) ||
      amountMinor <= 0 ||
      !validIban(creditorIban) ||
      !creditorName ||
      !reference ||
      !endToEndId ||
      !instructionId ||
      all(child(tx, "RmtInf"), "Ustrd").length !== 1 ||
      (get(tx, "ChrgBr") && get(tx, "ChrgBr") !== "SLEV") ||
      child(tx, "PmtTpInf")
    )
      throw Error("Invalid or unsupported batch transaction.");
    return {
      creditorIban: compact(creditorIban),
      creditorName,
      reference,
      amountMinor,
      endToEndId,
      instructionId,
    };
  });
  const sum = rows.reduce((s, r) => s + r.amountMinor, 0);
  if (
    Number(get(hdr, "NbOfTxs")) !== rows.length ||
    (get(info, "NbOfTxs") && Number(get(info, "NbOfTxs")) !== rows.length) ||
    minor(get(hdr, "CtrlSum")) !== sum ||
    (get(info, "CtrlSum") && minor(get(info, "CtrlSum")) !== sum)
  )
    throw Error("Transaction count or declared control sum does not match.");
  if (
    new Set(rows.map((r) => r.endToEndId)).size !== rows.length ||
    new Set(rows.map((r) => r.instructionId)).size !== rows.length
  )
    throw Error("Duplicate transaction identifiers.");
  return {
    messageId: get(hdr, "MsgId"),
    paymentInfoId: get(info, "PmtInfId"),
    debtorIban: get(info, "DbtrAcct", "Id", "IBAN"),
    debtorName: get(info, "Dbtr", "Nm"),
    executionDate: get(info, "ReqdExctnDt", "Dt"),
    rows,
    totalMinor: sum,
  };
}
export function batchStatusXML(b) {
  const codes = b.rows.map(
    (r) =>
      ({
        settled: "ACSC",
        queued: "ACSP",
        returned: "RJCT",
        rejected: "RJCT",
        cancelled: "RJCT",
      })[r.status] || "PDNG",
  );
  const status = new Set(codes).size === 1 ? codes[0] : "PART";
  return doc(
    "pain.002",
    "CstmrPmtStsRpt",
    header(isoId(), new Date().toISOString()) +
      wrap(
        "OrgnlGrpInfAndSts",
        tag("OrgnlMsgId", b.messageId) +
          tag("OrgnlMsgNmId", versions["pain.001"]) +
          tag("OrgnlNbOfTxs", b.rows.length) +
          tag("OrgnlCtrlSum", (b.totalMinor / 100).toFixed(2)) +
          tag("GrpSts", status),
      ) +
      wrap(
        "OrgnlPmtInfAndSts",
        tag("OrgnlPmtInfId", b.paymentInfoId) +
          tag("PmtInfSts", status) +
          b.rows
            .map((r, i) =>
              wrap(
                "TxInfAndSts",
                tag("OrgnlInstrId", r.instructionId) +
                  tag("OrgnlEndToEndId", r.endToEndId) +
                  tag("TxSts", codes[i]) +
                  reason(r),
              ),
            )
            .join(""),
      ),
  );
}
