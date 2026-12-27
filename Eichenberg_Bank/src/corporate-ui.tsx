import React, { useState, type ReactNode } from "react";
import { api, type Account, type Beneficiary, type Challenge } from "./api";
import {
  useL,
  useAuth,
  useData,
  DataState,
  Intro,
  Panel,
  Field,
  Empty,
  money,
  date,
  ErrorBox,
  Success,
} from "./ui";
import {
  Select,
  Row,
  Tabs,
  Metric,
  useAction,
  Feedback,
  State,
} from "./banking-ui";
export type BatchRow = {
  id: string;
  creditorName: string;
  creditorIban: string;
  amountMinor: number;
  reference: string;
  endToEndId: string;
  status: string;
  paymentId?: string;
  reasonCode?: string;
};
type Batch = {
  id: string;
  customerId: string;
  label: string;
  kind: string;
  accountId: string;
  totalMinor: number;
  executionDate: string;
  status: string;
  createdBy: string;
  requiredApprovals?: number;
  approvals: { actorId: string; name: string; stage: number; at: string }[];
  rows: BatchRow[];
  settledMinor: number;
  reservedMinor: number;
  failedMinor: number;
  messageId: string;
  executedAt?: string;
  executedOn?: string;
  history: { status: string; at: string; actorId: string; note: string }[];
};
type Member = {
  id: string;
  username: string;
  name: string;
  email: string;
  corporateRole: string;
  status: string;
};
type Employee = {
  id: string;
  name: string;
  iban: string;
  salaryMinor: number;
  active: boolean;
};
type Policy = {
  singleLimitMinor: number;
  batchLimitMinor: number;
  dailyLimitMinor: number;
  dualApprovalThresholdMinor: number;
};
type Overview = {
  company: { id: string; name: string };
  policy: Policy;
  accounts: Account[];
  batches: Batch[];
  members: Member[];
  employees: Employee[];
  beneficiaries: Beneficiary[];
  role: string;
};
type Report = {
  xml: string;
  type: string;
  validation: { valid: boolean; errors: string[] };
};
type Reconciliation = {
  balanced: boolean;
  rows: {
    rowId: string;
    paymentId: string;
    expectedMinor: number;
    bookedMinor: number;
    balanced: boolean;
    status: string;
  }[];
};
export const day = () => new Date().toISOString().slice(0, 10);
export const cents = (v: string) => Math.round(Number(v) * 100);
export const eur = (v: number) => String(v / 100);
export const actionKey = () => crypto.randomUUID();
export function SaveText({
  content,
  name,
  children,
}: {
  content: string;
  name: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className="secondary compact"
      onClick={() => {
        const url = URL.createObjectURL(
          new Blob([content], { type: "application/xml" }),
        );
        const a = document.createElement("a");
        a.href = url;
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }}
    >
      {children}
    </button>
  );
}
export function AccountSelect({
  accounts,
  value,
  onChange,
  id = "corporate-account",
}: {
  accounts: Account[];
  value: string;
  onChange: (v: string) => void;
  id?: string;
}) {
  const { t, lang } = useL();
  return (
    <Select
      id={id}
      label={t("Settlement account", "Verrechnungskonto")}
      value={value}
      onChange={onChange}
      required
    >
      <option value="">{t("Select account", "Konto auswählen")}</option>
      {accounts.map((a) => (
        <option key={a.id} value={a.id}>
          {a.name} · {money(a.availableMinor, a.currency, lang)}
        </option>
      ))}
    </Select>
  );
}
export function CorporateState({ value }: { value: string }) {
  const { t } = useL();
  const labels: Record<string, [string, string]> = {
    draft: ["Draft", "Entwurf"],
    pending_first: ["Awaiting first approval", "Erste Freigabe ausstehend"],
    pending_second: ["Awaiting second approval", "Zweite Freigabe ausstehend"],
    approved: ["Approved", "Freigegeben"],
    in_clearing: ["In clearing", "In Abwicklung"],
    settled: ["Settled", "Abgeschlossen"],
    partial: ["Partially settled", "Teilweise gebucht"],
    failed: ["Failed", "Fehlgeschlagen"],
    rejected: ["Rejected", "Abgelehnt"],
    cancelled: ["Cancelled", "Storniert"],
    queued: ["Queued", "In Warteschlange"],
    returned: ["Returned", "Zurückgegeben"],
    pending: ["Pending", "Ausstehend"],
    active: ["Active", "Aktiv"],
    suspended: ["Suspended", "Gesperrt"],
  };
  const l = labels[value];
  return (
    <span
      className={
        "status " +
        (["failed", "rejected", "returned", "suspended"].includes(value)
          ? "negative"
          : [
                "draft",
                "pending_first",
                "pending_second",
                "in_clearing",
                "partial",
                "queued",
                "pending",
              ].includes(value)
            ? "pending"
            : "")
      }
    >
      {l ? t(...l) : value.replaceAll("_", " ")}
    </span>
  );
}
function RoleName({ value }: { value: string }) {
  const { t } = useL();
  return (
    <>
      {(
        {
          owner: t("Owner", "Inhaber"),
          maker: t("Maker", "Erfasser"),
          checker: t("Checker", "Prüfer"),
          approver: t("Second approver", "Zweitprüfer"),
          viewer: t("Viewer", "Leser"),
        } as Record<string, string>
      )[value] || value}
    </>
  );
}
function BatchList({
  batches,
  select,
}: {
  batches: Batch[];
  select: (id: string) => void;
}) {
  const { t, lang } = useL();
  return batches.length ? (
    <div
      className="table-wrap"
      tabIndex={0}
      role="region"
      aria-label={t("Scrollable table", "Scrollbare Tabelle")}
    >
      <table className="bank-table">
        <thead>
          <tr>
            <th>{t("Batch", "Sammelauftrag")}</th>
            <th>{t("Execution", "Ausführung")}</th>
            <th>{t("Items", "Posten")}</th>
            <th>{t("Total", "Summe")}</th>
            <th>{t("Status", "Status")}</th>
            <th>
              <span className="sr-only">{t("Open", "Öffnen")}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {batches.map((b) => (
            <tr key={b.id}>
              <td>
                <strong>{b.label}</strong>
                <small className="block muted">{b.kind}</small>
              </td>
              <td>{date(b.executionDate, lang)}</td>
              <td>{b.rows.length}</td>
              <td className="amount-cell">
                {money(b.totalMinor, "EUR", lang)}
              </td>
              <td>
                <CorporateState value={b.status} />
              </td>
              <td>
                <button
                  className="text-button"
                  data-testid={"batch-" + b.id}
                  onClick={() => select(b.id)}
                >
                  {t("Details", "Details")} ↗
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <Empty text={t("No payment batches yet.", "Noch keine Sammelaufträge.")} />
  );
}
function BatchDetail({
  b,
  role,
  refresh,
  close,
  ops = false,
}: {
  b: Batch;
  role: string;
  refresh: () => void;
  close: () => void;
  ops?: boolean;
}) {
  const { t, lang } = useL(),
    { user } = useAuth(),
    a = useAction(),
    [challenge, setChallenge] = useState<Challenge | null>(null),
    [code, setCode] = useState(""),
    [note, setNote] = useState(""),
    [asOf, setAsOf] = useState(
      b.executionDate > day() ? b.executionDate : day(),
    ),
    [report, setReport] = useState<Report | null>(null),
    [recon, setRecon] = useState<Reconciliation | null>(null);
  const base = ops ? "/api/ops/corporate/" : "/api/corporate/batches/",
    path = base + b.id;
  const actor = user?.id,
    canApprove =
      !ops &&
      b.createdBy !== actor &&
      !b.approvals.some((x) => x.actorId === actor) &&
      ((b.status === "pending_first" && ["owner", "checker"].includes(role)) ||
        (b.status === "pending_second" &&
          ["owner", "approver"].includes(role)));
  const canRelease =
      !ops && (role === "owner" || (role === "maker" && b.createdBy === actor)),
    run = (action: string, body?: unknown) =>
      a.run(async () => {
        await api(path + "/" + action, "POST", body);
        setChallenge(null);
        a.setMessage(t("Batch updated.", "Sammelauftrag aktualisiert."));
        refresh();
      });
  return (
    <div className="vertical-stack">
      <Panel
        title={b.label}
        action={
          <button className="secondary compact" onClick={close}>
            {t("Back to batches", "Zurück zur Liste")}
          </button>
        }
      >
        <div className="detail-header">
          <CorporateState value={b.status} />
          <span className="mono">{b.messageId}</span>
        </div>
        <div className="metric-grid three">
          <Metric
            label={t("Control sum", "Kontrollsumme")}
            value={money(b.totalMinor, "EUR", lang)}
          />
          <Metric
            label={t("Settled", "Gebucht")}
            value={money(b.settledMinor, "EUR", lang)}
          />
          <Metric
            label={t("Failed / returned", "Fehlgeschlagen / Retouren")}
            value={money(b.failedMinor, "EUR", lang)}
          />
        </div>
        <Row label={t("Execution date", "Ausführungstag")}>
          {date(b.executionDate, lang)}
        </Row>
        <Row label={t("Approvals", "Freigaben")}>
          {b.approvals.length} / {b.requiredApprovals ?? "—"}
        </Row>
        <div className="action-bar">
          <Feedback a={a} />
          {!ops && b.status === "draft" && b.createdBy === actor && (
            <button
              className="primary"
              disabled={a.busy}
              onClick={() => run("submit")}
              data-testid="submit-batch"
            >
              {t("Submit for approval", "Zur Freigabe einreichen")}
            </button>
          )}
          {canRelease && b.status === "approved" && (
            <button
              className="primary"
              disabled={a.busy}
              onClick={() => run("execute")}
              data-testid="execute-batch"
            >
              {t("Release batch", "Sammelauftrag ausführen")}
            </button>
          )}
          {canRelease &&
            ["draft", "pending_first", "pending_second", "approved"].includes(
              b.status,
            ) && (
              <button
                className="secondary"
                disabled={a.busy}
                onClick={() => run("cancel")}
              >
                {t("Cancel batch", "Auftrag stornieren")}
              </button>
            )}
        </div>
        {canApprove && (
          <div className="approval-box">
            <h3>{t("Independent approval", "Unabhängige Freigabe")}</h3>
            <p className="muted">
              {t(
                "Verify the control sum and recipients before authorizing.",
                "Kontrollsumme und Empfänger vor der Freigabe prüfen.",
              )}
            </p>
            {!challenge ? (
              <button
                className="primary"
                disabled={a.busy}
                data-testid="corporate-challenge"
                onClick={() =>
                  a.run(async () => {
                    setChallenge(await api(path + "/challenge", "POST"));
                    setCode("");
                  })
                }
              >
                {t("Request approval code", "Freigabecode anfordern")}
              </button>
            ) : (
              <form
                className="form-grid"
                onSubmit={(e) => {
                  e.preventDefault();
                  run("approve", { challengeId: challenge.challengeId, code });
                }}
              >
                <div className="notice bank-info">
                  {t("Simulation code", "Simulationscode")}:{" "}
                  <b>{challenge.demoCode}</b>
                </div>
                <Field
                  id="corporate-code"
                  label={t("Approval code", "Freigabecode")}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  required
                  pattern="[0-9]{6}"
                  inputMode="numeric"
                />
                <button
                  className="primary"
                  disabled={a.busy}
                  data-testid="approve-batch"
                >
                  {t("Confirm approval", "Freigabe bestätigen")}
                </button>
              </form>
            )}
            <form
              className="form-inline"
              onSubmit={(e) => {
                e.preventDefault();
                run("reject", { note });
              }}
            >
              <Field
                id="corporate-reject-reason"
                label={t("Rejection reason", "Ablehnungsgrund")}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                required
              />
              <button className="secondary" disabled={a.busy}>
                {t("Reject batch", "Auftrag ablehnen")}
              </button>
            </form>
          </div>
        )}
        {ops && (b.status === "approved" || b.status === "in_clearing") && (
          <div className="form-inline">
            <Field
              id="corp-ops-date"
              label={t(
                "Simulated processing date",
                "Simuliertes Verarbeitungsdatum",
              )}
              type="date"
              value={asOf}
              onChange={(e) => setAsOf(e.target.value)}
              min={day()}
            />
            <button
              className="primary"
              disabled={a.busy}
              data-testid="ops-batch-action"
              onClick={() =>
                run(b.status === "approved" ? "execute" : "settle", { asOf })
              }
            >
              {b.status === "approved"
                ? t("Execute approved batch", "Freigegebenen Auftrag ausführen")
                : t("Settle queued items", "Offene Posten buchen")}
            </button>
          </div>
        )}
      </Panel>
      <Panel title={t("Transaction detail", "Transaktionsdetails")}>
        <div
          className="table-wrap"
          tabIndex={0}
          role="region"
          aria-label={t("Scrollable table", "Scrollbare Tabelle")}
        >
          <table className="bank-table">
            <thead>
              <tr>
                <th>{t("Recipient", "Empfänger")}</th>
                <th>{t("Reference", "Verwendungszweck")}</th>
                <th>{t("Amount", "Betrag")}</th>
                <th>{t("Status", "Status")}</th>
              </tr>
            </thead>
            <tbody>
              {b.rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <b>{r.creditorName}</b>
                    <small className="block mono">{r.creditorIban}</small>
                  </td>
                  <td>
                    {r.reference}
                    <small className="block mono">{r.endToEndId}</small>
                  </td>
                  <td className="amount-cell">
                    {money(r.amountMinor, "EUR", lang)}
                  </td>
                  <td>
                    <CorporateState value={r.status} />
                    {r.reasonCode && (
                      <small className="block mono">{r.reasonCode}</small>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <div className="transfer-grid">
        <Panel title={t("ISO 20022 messages", "ISO-20022-Nachrichten")}>
          <div className="action-bar">
            {!ops &&
              ["pain.001", "pain.002"].map((type) => (
                <button
                  key={type}
                  className="secondary"
                  disabled={a.busy || (type === "pain.002" && !b.executedAt)}
                  onClick={() =>
                    a.run(async () =>
                      setReport(await api(path + "/xml/" + type)),
                    )
                  }
                >
                  {type}
                </button>
              ))}
            <button
              className="secondary"
              onClick={() =>
                a.run(async () => setRecon(await api(path + "/reconciliation")))
              }
              disabled={a.busy}
            >
              {t("Reconcile", "Abstimmen")}
            </button>
          </div>
          {report && (
            <>
              <p className="notice bank-info">
                {report.validation.valid
                  ? t("XSD validation passed", "XSD-Validierung erfolgreich")
                  : report.validation.errors.join(" ")}
              </p>
              <pre className="xml-preview" tabIndex={0}>
                {report.xml}
              </pre>
              <SaveText
                content={report.xml}
                name={report.type + "-" + b.id + ".xml"}
              >
                {t("Download XML", "XML herunterladen")}
              </SaveText>
            </>
          )}
          {recon && (
            <div>
              <p className="notice bank-info">
                {recon.balanced
                  ? t("Ledger reconciled", "Ledger abgestimmt")
                  : t("Reconciliation difference", "Abstimmungsdifferenz")}
              </p>
              {recon.rows.map((r) => (
                <Row key={r.rowId} label={r.status}>
                  {money(r.bookedMinor, "EUR", lang)} /{" "}
                  {money(r.expectedMinor, "EUR", lang)}
                </Row>
              ))}
            </div>
          )}
        </Panel>
        <Panel title={t("Audit timeline", "Prüfverlauf")}>
          <div className="timeline">
            {b.history
              .slice()
              .reverse()
              .map((h, i) => (
                <div className="timeline-item" key={i}>
                  <span className="timeline-dot" />
                  <div>
                    <CorporateState value={h.status} />
                    <p>{h.note}</p>
                    <small>
                      {date(h.at, lang)} · {h.actorId}
                    </small>
                  </div>
                </div>
              ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}
type InputRow = { beneficiaryId: string; amount: string; reference: string };
const initialRow = (): InputRow => ({
  beneficiaryId: "",
  amount: "",
  reference: "",
});
function BatchBuilder({
  data,
  kind,
  onCreated,
}: {
  data: Overview;
  kind: "supplier" | "xml" | "payroll";
  onCreated: (id: string) => void;
}) {
  const { t, lang } = useL(),
    a = useAction(),
    [accountId, setAccount] = useState(data.accounts[0]?.id || ""),
    [label, setLabel] = useState(""),
    [executionDate, setDate] = useState(day()),
    [period, setPeriod] = useState(day().slice(0, 7)),
    [rows, setRows] = useState<InputRow[]>([initialRow()]),
    [xml, setXml] = useState(""),
    [preview, setPreview] = useState<{
      rows: BatchRow[];
      totalMinor: number;
      executionDate: string;
    } | null>(null),
    [key, setKey] = useState(actionKey);
  const total =
    kind === "payroll"
      ? data.employees
          .filter((x) => x.active)
          .reduce((s, e) => s + e.salaryMinor, 0)
      : kind === "xml"
        ? preview?.totalMinor || 0
        : rows.reduce((s, r) => s + cents(r.amount), 0);
  const update = (i: number, k: keyof InputRow, v: string) =>
    setRows((rs) => rs.map((r, index) => (index === i ? { ...r, [k]: v } : r)));
  const submit = () =>
    a.run(async () => {
      let body: unknown, path: string;
      if (kind === "xml") {
        path = "/xml/import";
        body = { label, xml, idempotencyKey: key };
      } else if (kind === "payroll") {
        path = "/payroll";
        body = { accountId, executionDate, period, idempotencyKey: key };
      } else {
        path = "/batches";
        body = {
          accountId,
          label,
          executionDate,
          idempotencyKey: key,
          rows: rows.map((r) => ({
            beneficiaryId: r.beneficiaryId,
            amountMinor: cents(r.amount),
            reference: r.reference,
          })),
        };
      }
      const b = await api<Batch>("/api/corporate" + path, "POST", body);
      setKey(actionKey());
      onCreated(b.id);
    });
  return (
    <div className="transfer-grid">
      <Panel
        title={
          kind === "supplier"
            ? t(
                "Prepare supplier payment batch",
                "Lieferantenzahlungen vorbereiten",
              )
            : kind === "xml"
              ? t("Import pain.001", "pain.001 importieren")
              : t("Monthly payroll", "Monatliche Gehaltsabrechnung")
        }
      >
        <form
          className="vertical-stack"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <Feedback a={a} />
          {kind !== "xml" && (
            <>
              <AccountSelect
                accounts={data.accounts}
                value={accountId}
                onChange={setAccount}
              />
              <Field
                id="batch-date"
                label={t("Execution date", "Ausführungsdatum")}
                type="date"
                value={executionDate}
                min={day()}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </>
          )}
          {kind !== "payroll" && (
            <Field
              id="batch-label"
              label={t("Batch name", "Auftragsname")}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              required
              maxLength={80}
            />
          )}
          {kind === "supplier" && (
            <>
              {rows.map((r, i) => (
                <fieldset className="corp-item" key={i}>
                  <legend className="field-legend">
                    {t("Transfer", "Überweisung")} {i + 1}
                  </legend>
                  <Select
                    id={"batch-beneficiary-" + i}
                    label={t("Verified beneficiary", "Bestätigter Empfänger")}
                    value={r.beneficiaryId}
                    onChange={(v) => update(i, "beneficiaryId", v)}
                    required
                  >
                    <option value="">
                      {t("Select recipient", "Empfänger auswählen")}
                    </option>
                    {data.beneficiaries.map((b) => (
                      <option value={b.id} key={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </Select>
                  <div className="form-grid">
                    <Field
                      id={"batch-amount-" + i}
                      label={t("Amount (EUR)", "Betrag (EUR)")}
                      type="number"
                      min=".01"
                      step=".01"
                      value={r.amount}
                      onChange={(e) => update(i, "amount", e.target.value)}
                      required
                    />
                    <Field
                      id={"batch-reference-" + i}
                      label={t("Reference", "Verwendungszweck")}
                      value={r.reference}
                      onChange={(e) => update(i, "reference", e.target.value)}
                      required
                      maxLength={140}
                    />
                  </div>
                  {rows.length > 1 && (
                    <button
                      type="button"
                      className="text-button"
                      onClick={() =>
                        setRows((rs) => rs.filter((_, j) => j !== i))
                      }
                    >
                      {t("Remove transfer", "Überweisung entfernen")}
                    </button>
                  )}
                </fieldset>
              ))}
              <button
                type="button"
                className="secondary"
                disabled={rows.length >= 30}
                onClick={() => setRows((rs) => [...rs, initialRow()])}
                data-testid="add-batch-row"
              >
                + {t("Add transfer", "Überweisung hinzufügen")}
              </button>
            </>
          )}
          {kind === "payroll" && (
            <>
              <Field
                id="payroll-period"
                label={t("Payroll period", "Abrechnungsmonat")}
                type="month"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                required
              />
              <div className="notice bank-info">
                {data.employees.filter((x) => x.active).length}{" "}
                {t(
                  "active employees included. Salaries are snapshotted when the draft is created.",
                  "aktive Mitarbeitende. Gehälter werden im Entwurf festgeschrieben.",
                )}
              </div>
            </>
          )}
          {kind === "xml" && (
            <>
              <div className="field">
                <label htmlFor="corp-xml-file">
                  {t("Upload XML file", "XML-Datei hochladen")}
                </label>
                <input
                  id="corp-xml-file"
                  type="file"
                  accept=".xml,text/xml,application/xml"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      if (f.size > 100000) {
                        a.setError(
                          t("XML exceeds 100 KB.", "XML größer als 100 KB."),
                        );
                        return;
                      }
                      f.text().then((v) => {
                        setXml(v);
                        setPreview(null);
                      });
                    }
                  }}
                />
              </div>
              <div className="field">
                <label htmlFor="batch-xml">pain.001.001.09</label>
                <textarea
                  id="batch-xml"
                  value={xml}
                  rows={10}
                  maxLength={100000}
                  onChange={(e) => {
                    setXml(e.target.value);
                    setPreview(null);
                  }}
                  required
                />
              </div>
              <button
                type="button"
                className="secondary"
                disabled={a.busy || !xml || !label}
                data-testid="preview-batch-xml"
                onClick={() =>
                  a.run(async () =>
                    setPreview(
                      await api("/api/corporate/xml/preview", "POST", {
                        xml,
                        label,
                        idempotencyKey: key,
                      }),
                    ),
                  )
                }
              >
                {t("Validate and preview", "Validieren und Vorschau")}
              </button>
              {preview && (
                <Success>
                  {t(
                    "XSD and business validation passed",
                    "XSD- und Fachvalidierung erfolgreich",
                  )}{" "}
                  · {preview.rows.length} {t("items", "Posten")}
                </Success>
              )}
            </>
          )}
          <button
            className="primary"
            disabled={a.busy || (kind === "xml" && !preview)}
            data-testid="create-batch"
          >
            {t("Create draft", "Entwurf erstellen")}
          </button>
        </form>
      </Panel>
      <Panel title={t("Batch summary", "Auftragsübersicht")}>
        <div className="transfer-amount">
          <small>{t("Total control sum", "Kontrollsumme")}</small>
          <strong>{money(total, "EUR", lang)}</strong>
          <span>
            {t("EUR · SEPA credit transfer", "EUR · SEPA-Überweisung")}
          </span>
        </div>
        <Row label={t("Single approval up to", "Einfache Freigabe unter")}>
          {money(data.policy.dualApprovalThresholdMinor, "EUR", lang)}
        </Row>
        <Row label={t("Batch limit", "Auftragslimit")}>
          {money(data.policy.batchLimitMinor, "EUR", lang)}
        </Row>
        <Row label={t("Required approvals", "Erforderliche Freigaben")}>
          {total >= data.policy.dualApprovalThresholdMinor ? 2 : 1}
        </Row>
        {kind === "payroll" &&
          data.employees
            .filter((x) => x.active)
            .map((e) => (
              <Row key={e.id} label={e.name}>
                {money(e.salaryMinor, "EUR", lang)}
              </Row>
            ))}
        {kind === "xml" &&
          preview?.rows.map((r, i) => (
            <Row key={i} label={r.creditorName}>
              {money(r.amountMinor, "EUR", lang)}
            </Row>
          ))}
        <p className="notice bank-info">
          {t(
            "No funds move during preparation or approval. The maker cannot approve their own batch.",
            "Bei Erstellung und Freigabe werden keine Gelder bewegt. Der Erfasser darf nicht selbst freigeben.",
          )}
        </p>
      </Panel>
    </div>
  );
}
function Team({ data, reload }: { data: Overview; reload: () => void }) {
  const { t } = useL(),
    a = useAction(),
    [name, setName] = useState(""),
    [username, setUsername] = useState(""),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [role, setRole] = useState("maker"),
    [editing, setEditing] = useState<Member | null>(null);
  const roles = ["maker", "checker", "approver", "viewer"];
  return (
    <div className="transfer-grid">
      <Panel title={t("Team access", "Teamzugriff")}>
        <Feedback a={a} />
        <div
          className="table-wrap"
          tabIndex={0}
          role="region"
          aria-label={t("Scrollable table", "Scrollbare Tabelle")}
        >
          <table className="bank-table">
            <thead>
              <tr>
                <th>{t("Member", "Mitglied")}</th>
                <th>{t("Role", "Rolle")}</th>
                <th>{t("Status", "Status")}</th>
                <th>
                  <span className="sr-only">{t("Edit", "Bearbeiten")}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.members.map((m) => (
                <tr key={m.id}>
                  <td>
                    {m.name}
                    <small className="block muted">{m.username}</small>
                  </td>
                  <td>
                    <RoleName value={m.corporateRole} />
                  </td>
                  <td>
                    <CorporateState value={m.status} />
                  </td>
                  <td>
                    {data.role === "owner" && m.corporateRole !== "owner" && (
                      <button
                        className="text-button"
                        onClick={() => setEditing({ ...m })}
                      >
                        {t("Edit", "Bearbeiten")}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      {data.role === "owner" && (
        <Panel
          title={
            editing
              ? t("Edit team member", "Mitglied bearbeiten")
              : t("Add team member", "Mitglied hinzufügen")
          }
        >
          <Feedback a={a} />
          {editing ? (
            <form
              className="vertical-stack"
              onSubmit={(e) => {
                e.preventDefault();
                a.run(async () => {
                  await api("/api/corporate/members/" + editing.id, "PATCH", {
                    corporateRole: editing.corporateRole,
                    status: editing.status,
                  });
                  setEditing(null);
                  reload();
                });
              }}
            >
              <Row label={t("Member", "Mitglied")}>{editing.name}</Row>
              <Select
                id="member-edit-role"
                label={t("Role", "Rolle")}
                value={editing.corporateRole}
                onChange={(v) => setEditing({ ...editing, corporateRole: v })}
              >
                {roles.map((x) => (
                  <option key={x} value={x}>
                    {x}
                  </option>
                ))}
              </Select>
              <Select
                id="member-edit-status"
                label={t("Status", "Status")}
                value={editing.status}
                onChange={(v) => setEditing({ ...editing, status: v })}
              >
                <option value="active">{t("Active", "Aktiv")}</option>
                <option value="suspended">{t("Suspended", "Gesperrt")}</option>
              </Select>
              <button className="primary" disabled={a.busy}>
                {t("Save changes", "Änderungen speichern")}
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => setEditing(null)}
              >
                {t("Cancel", "Abbrechen")}
              </button>
            </form>
          ) : (
            <form
              className="vertical-stack"
              onSubmit={(e) => {
                e.preventDefault();
                a.run(async () => {
                  await api("/api/corporate/members", "POST", {
                    name,
                    username,
                    email,
                    password,
                    corporateRole: role,
                  });
                  setName("");
                  setUsername("");
                  setEmail("");
                  setPassword("");
                  reload();
                });
              }}
            >
              <Field
                id="member-name"
                label={t("Full name", "Vollständiger Name")}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <Field
                id="member-username"
                label={t("Username", "Benutzername")}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
              <Field
                id="member-email"
                label={t("Demo email", "Demo-E-Mail")}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <Field
                id="member-password"
                label={t("Initial demo password", "Demo-Startpasswort")}
                type="password"
                minLength={10}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <Select
                id="member-role"
                label={t("Role", "Rolle")}
                value={role}
                onChange={setRole}
              >
                {roles.map((x) => (
                  <option key={x} value={x}>
                    {x}
                  </option>
                ))}
              </Select>
              <button className="primary" disabled={a.busy}>
                {t("Create member", "Mitglied erstellen")}
              </button>
            </form>
          )}
        </Panel>
      )}
    </div>
  );
}
function Employees({ data, reload }: { data: Overview; reload: () => void }) {
  const { t, lang } = useL(),
    a = useAction(),
    [editing, setEditing] = useState<Employee | null>(null),
    [name, setName] = useState(""),
    [iban, setIban] = useState(""),
    [salary, setSalary] = useState(""),
    [active, setActive] = useState(true);
  function edit(e: Employee | null) {
    setEditing(e);
    setName(e?.name || "");
    setIban(e?.iban || "");
    setSalary(e ? eur(e.salaryMinor) : "");
    setActive(e?.active ?? true);
  }
  return (
    <div className="transfer-grid">
      <Panel title={t("Employee directory", "Mitarbeiterverzeichnis")}>
        <div
          className="table-wrap"
          tabIndex={0}
          role="region"
          aria-label={t("Scrollable table", "Scrollbare Tabelle")}
        >
          <table className="bank-table">
            <thead>
              <tr>
                <th>{t("Employee", "Mitarbeiter")}</th>
                <th>{t("Salary", "Gehalt")}</th>
                <th>{t("Status", "Status")}</th>
                <th>
                  <span className="sr-only">{t("Edit", "Bearbeiten")}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.employees.map((e) => (
                <tr key={e.id}>
                  <td>
                    {e.name}
                    <small className="block mono">{e.iban}</small>
                  </td>
                  <td>{money(e.salaryMinor, "EUR", lang)}</td>
                  <td>
                    <CorporateState value={e.active ? "active" : "suspended"} />
                  </td>
                  <td>
                    {data.role === "owner" && (
                      <button className="text-button" onClick={() => edit(e)}>
                        {t("Edit", "Bearbeiten")}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      {data.role === "owner" && (
        <Panel
          title={
            editing
              ? t("Edit employee", "Mitarbeiter bearbeiten")
              : t("Add employee", "Mitarbeiter hinzufügen")
          }
        >
          <form
            className="vertical-stack"
            onSubmit={(e) => {
              e.preventDefault();
              a.run(async () => {
                await api(
                  "/api/corporate/employees" +
                    (editing ? "/" + editing.id : ""),
                  editing ? "PUT" : "POST",
                  { name, iban, salaryMinor: cents(salary), active },
                );
                edit(null);
                reload();
              });
            }}
          >
            <Feedback a={a} />
            <Field
              id="employee-name"
              label={t("Employee name", "Mitarbeitername")}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <Field
              id="employee-iban"
              label="IBAN"
              value={iban}
              onChange={(e) => setIban(e.target.value)}
              required
            />
            <Field
              id="employee-salary"
              label={t("Monthly salary (EUR)", "Monatsgehalt (EUR)")}
              type="number"
              min=".01"
              step=".01"
              value={salary}
              onChange={(e) => setSalary(e.target.value)}
              required
            />
            <label className="checkbox-line">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
              />
              {t("Active employee", "Aktiver Mitarbeiter")}
            </label>
            <button className="primary" disabled={a.busy}>
              {t("Save employee", "Mitarbeiter speichern")}
            </button>
            {editing && (
              <button
                type="button"
                className="secondary"
                onClick={() => edit(null)}
              >
                {t("Cancel edit", "Bearbeitung abbrechen")}
              </button>
            )}
          </form>
        </Panel>
      )}
    </div>
  );
}
function Limits({ data, reload }: { data: Overview; reload: () => void }) {
  const { t } = useL(),
    a = useAction(),
    [p, setP] = useState(
      Object.fromEntries(
        Object.entries(data.policy)
          .filter(([k]) => k.endsWith("Minor"))
          .map(([k, v]) => [k, eur(v as number)]),
      ) as Record<string, string>,
    ),
    labels: Record<string, string> = {
      singleLimitMinor: t(
        "Single transfer limit (EUR)",
        "Einzelauftragslimit (EUR)",
      ),
      batchLimitMinor: t("Batch limit (EUR)", "Sammelauftragslimit (EUR)"),
      dailyLimitMinor: t("Daily batch limit (EUR)", "Tageslimit (EUR)"),
      dualApprovalThresholdMinor: t(
        "Second approval threshold (EUR)",
        "Zweitfreigabe ab (EUR)",
      ),
    };
  return (
    <Panel title={t("Payment controls", "Zahlungskontrollen")}>
      <form
        className="vertical-stack"
        onSubmit={(e) => {
          e.preventDefault();
          a.run(async () => {
            await api(
              "/api/corporate/policy",
              "PUT",
              Object.fromEntries(
                Object.entries(p).map(([k, v]) => [k, cents(v)]),
              ),
            );
            reload();
          });
        }}
      >
        <Feedback a={a} />
        <div className="form-grid">
          {Object.entries(labels).map(([k, label]) => (
            <Field
              key={k}
              id={"limit-" + k}
              label={label}
              type="number"
              step=".01"
              min=".01"
              required
              value={p[k]}
              disabled={data.role !== "owner"}
              onChange={(e) => setP({ ...p, [k]: e.target.value })}
            />
          ))}
        </div>
        <div className="notice bank-info">
          {t(
            "Limits apply to corporate batch channels. Independent approval is required for every batch.",
            "Limits gelten für Sammelaufträge. Unabhängige Freigabe ist für jeden Auftrag erforderlich.",
          )}
        </div>
        {data.role === "owner" && (
          <button className="primary" disabled={a.busy}>
            {t("Save controls", "Kontrollen speichern")}
          </button>
        )}
      </form>
    </Panel>
  );
}
function Audit() {
  const { t, lang } = useL(),
    d = useData<
      {
        id: string;
        type: string;
        actorId: string;
        createdAt: string;
        entityId: string;
        note?: string;
      }[]
    >("/api/corporate/audit");
  return (
    <Panel title={t("Corporate audit trail", "Firmenkunden-Prüfprotokoll")}>
      <DataState loading={d.loading} error={d.error} onRetry={d.reload}>
        {d.data?.length ? (
          <div
            className="table-wrap"
            tabIndex={0}
            role="region"
            aria-label={t("Scrollable table", "Scrollbare Tabelle")}
          >
            <table className="bank-table">
              <thead>
                <tr>
                  <th>{t("Event", "Ereignis")}</th>
                  <th>{t("Actor", "Benutzer")}</th>
                  <th>{t("Date", "Datum")}</th>
                  <th>{t("Reference", "Referenz")}</th>
                </tr>
              </thead>
              <tbody>
                {d.data.map((x) => (
                  <tr key={x.id}>
                    <td>
                      {x.type}
                      <small className="block muted">{x.note}</small>
                    </td>
                    <td>{x.actorId}</td>
                    <td>{date(x.createdAt, lang)}</td>
                    <td className="mono">{x.entityId}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            text={t(
              "No corporate events yet.",
              "Noch keine Firmenkundenereignisse.",
            )}
          />
        )}
      </DataState>
    </Panel>
  );
}
export function CorporatePage() {
  const { t, lang } = useL(),
    d = useData<Overview>("/api/corporate/overview"),
    [tab, setTab] = useState("overview"),
    [selected, setSelected] = useState("");
  const data = d.data,
    choose = (id: string) => {
      setSelected(id);
      setTab("batches");
    },
    selectTab = (v: string) => {
      setTab(v);
      setSelected("");
    },
    canMake = data && ["owner", "maker"].includes(data.role),
    items: [string, string][] = [
      ["overview", t("Overview", "Übersicht")],
      ["batches", t("Batches", "Sammelaufträge")],
      ...(canMake
        ? ([
            ["supplier", t("New batch", "Neuer Auftrag")],
            ["xml", t("XML import", "XML-Import")],
            ["payroll", t("Payroll", "Gehaltsabrechnung")],
          ] as [string, string][])
        : []),
      ["team", t("Team", "Team")],
      ["employees", t("Employees", "Mitarbeiter")],
      ["limits", t("Limits", "Limits")],
      ["audit", t("Audit", "Prüfprotokoll")],
    ];
  return (
    <>
      <Intro
        eyebrow={t("Business banking", "Firmenkundengeschäft")}
        title={t("Corporate banking", "Firmenkunden")}
        subtitle={
          data
            ? data.company.name +
              " · " +
              t(
                "Treasury and payment controls",
                "Treasury und Zahlungskontrollen",
              )
            : undefined
        }
      />
      <DataState loading={d.loading} error={d.error} onRetry={d.reload}>
        {data && (
          <>
            <Tabs items={items} value={tab} onChange={selectTab} />
            {tab === "overview" && (
              <>
                <div className="payment-banner">
                  <div>
                    <div className="eyebrow">
                      {t("Corporate treasury", "Firmenkunden-Treasury")}
                    </div>
                    <h2>{data.company.name}</h2>
                    <p>
                      {t("Your access", "Ihr Zugriff")}:{" "}
                      <RoleName value={data.role} /> ·{" "}
                      {t(
                        "Independent approval and auditable payments",
                        "Unabhängige Freigabe und prüfbare Zahlungen",
                      )}
                    </p>
                  </div>
                  {canMake && (
                    <button
                      className="primary light"
                      onClick={() => selectTab("supplier")}
                    >
                      {t("Prepare batch", "Auftrag vorbereiten")} ↗
                    </button>
                  )}
                </div>
                <div className="metric-grid">
                  <Metric
                    label={t("Available EUR", "Verfügbar EUR")}
                    value={money(
                      data.accounts.reduce((s, x) => s + x.availableMinor, 0),
                      "EUR",
                      lang,
                    )}
                  />
                  <Metric
                    label={t("Awaiting approval", "Freigabe ausstehend")}
                    value={
                      data.batches.filter((b) => b.status.startsWith("pending"))
                        .length
                    }
                  />
                  <Metric
                    label={t("In clearing", "In Abwicklung")}
                    value={
                      data.batches.filter((b) => b.status === "in_clearing")
                        .length
                    }
                  />
                  <Metric
                    label={t("Active employees", "Aktive Mitarbeiter")}
                    value={data.employees.filter((e) => e.active).length}
                  />
                </div>
                <Panel title={t("Recent batches", "Letzte Sammelaufträge")}>
                  <BatchList
                    batches={data.batches.slice(0, 8)}
                    select={choose}
                  />
                </Panel>
              </>
            )}
            {tab === "batches" &&
              (selected && data.batches.find((b) => b.id === selected) ? (
                <BatchDetail
                  key={selected}
                  b={data.batches.find((b) => b.id === selected)!}
                  role={data.role}
                  refresh={d.reload}
                  close={() => setSelected("")}
                />
              ) : (
                <Panel title={t("Payment batches", "Sammelaufträge")}>
                  <BatchList batches={data.batches} select={choose} />
                </Panel>
              ))}
            {canMake && ["supplier", "xml", "payroll"].includes(tab) && (
              <BatchBuilder
                key={tab}
                data={data}
                kind={tab as "supplier" | "xml" | "payroll"}
                onCreated={(id) => {
                  choose(id);
                  d.reload();
                }}
              />
            )}
            {tab === "team" && <Team data={data} reload={d.reload} />}
            {tab === "employees" && <Employees data={data} reload={d.reload} />}
            {tab === "limits" && <Limits data={data} reload={d.reload} />}
            {tab === "audit" && <Audit />}
          </>
        )}
      </DataState>
    </>
  );
}
export function CorporateOpsPage() {
  const { t } = useL(),
    d = useData<Batch[]>("/api/ops/corporate"),
    [selected, setSelected] = useState("");
  return (
    <>
      <Intro
        eyebrow={t("Operations workspace", "Mitarbeiterbereich")}
        title={t("Corporate operations", "Firmenkundengeschäft")}
        subtitle={t(
          "Release approved batches, settle clearing and reconcile postings.",
          "Freigegebene Aufträge ausführen, buchen und abstimmen.",
        )}
      />
      <DataState loading={d.loading} error={d.error} onRetry={d.reload}>
        {d.data &&
          (selected && d.data.find((b) => b.id === selected) ? (
            <BatchDetail
              b={d.data.find((b) => b.id === selected)!}
              role="admin"
              ops
              refresh={d.reload}
              close={() => setSelected("")}
            />
          ) : (
            <Panel title={t("All corporate batches", "Alle Sammelaufträge")}>
              <BatchList batches={d.data} select={setSelected} />
            </Panel>
          ))}
      </DataState>
    </>
  );
}
