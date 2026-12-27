import { VerificationFrames, MultiCombo, useBeforeUnload } from "./p0-components";
import React, {
  useState,
  useEffect,
  type ReactNode,
  type FormEvent,
} from "react";
import {
  api,
  download,
  type Account,
  type Beneficiary,
  type Challenge,
  type Transaction,
  type TxPage,
} from "./api";
import {
  useL,
  useAuth,
  useData,
  DataState,
  Intro,
  Panel,
  Link,
  Field,
  ErrorBox,
  Success,
  Empty,
  Loading,
  money,
  date,
  errText,
  mask,
} from "./ui";
type Scheme = "sepa" | "instant" | "international" | "direct_debit";
type Quote = {
  accountId: string;
  beneficiaryId: string;
  scheme: Scheme;
  debtorName: string;
  debtorIban: string;
  creditorName: string;
  creditorIban: string;
  sourceCurrency: string;
  currency: string;
  amountMinor: number;
  sourceAmountMinor: number;
  feeMinor: number;
  debitTotalMinor: number;
  rate: number;
  availableMinor: number;
  canFund: boolean;
  executionDate: string;
  frequency: string;
  reference: string;
  requiresReview: boolean;
};
type Message = {
  id: string;
  msgId: string;
  type: string;
  version: string;
  paymentId: string;
  customerId: string;
  endToEndId: string;
  statusCode: string | null;
  direction: string;
  createdAt: string;
  xml?: string;
  validation?: { valid: boolean; errors: string[] };
};
type Payment = Quote & {
  id: string;
  customerId: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  reservedMinor: number;
  cancellationPending?: boolean;
  reasonCode?: string;
  nextExecutionDate?: string;
  endToEndId: string;
  transactionId: string;
  instructionId: string;
  paymentInfoId: string;
  scheduleId?: string;
  uetr?: string;
  history: { status: string; at: string; actorId: string; note: string }[];
  messages?: Message[];
};
type Card = {
  id: string;
  name: string;
  accountId: string;
  type: string;
  last4: string;
  status: string;
  dailyLimitMinor: number;
  online: boolean;
  international: boolean;
};
type Mandate = {
  id: string;
  accountId: string;
  customerId: string;
  creditorName: string;
  creditorIban: string;
  amountMinor: number;
  reference: string;
  status: string;
  signedOn: string | null;
  lastCollectionDate: string | null;
};
type Dispute = {
  id: string;
  transactionId: string;
  customerId: string;
  amountMinor: number;
  currency: string;
  reason: string;
  description: string;
  status: string;
  resolution: string | null;
  createdAt: string;
};
type Review = {
  id: string;
  status: string;
  risk: string;
  note: string;
  updatedAt: string;
};
type Customer = {
  id: string;
  name: string;
  email: string;
  country: string;
  customerType: string;
  review: Review | null;
};
const today = () => new Date().toISOString().slice(0, 10);
const cents = (v: string) =>
  /^\d+(\.\d{1,2})?$/.test(v) ? Math.round(Number(v) * 100) : NaN;
const formKey = () => crypto.randomUUID();
export function State({ value }: { value: string }) {
  const { t } = useL();
  const labels: Record<string, string> = {
    draft: t("Draft", "Entwurf"),
    scheduled: t("Scheduled", "Geplant"),
    queued: t("In clearing", "In Verrechnung"),
    review: t("Needs approval", "Freigabe erforderlich"),
    settled: t("Settled", "Gebucht"),
    rejected: t("Rejected", "Abgelehnt"),
    returned: t("Returned", "Zurückgegeben"),
    cancelled: t("Cancelled", "Storniert"),
    active: t("Active", "Aktiv"),
    pending: t("Pending", "Ausstehend"),
    frozen: t("Frozen", "Gesperrt"),
    closed: t("Closed", "Geschlossen"),
    open: t("Open", "Offen"),
    refunded: t("Refunded", "Erstattet"),
    declined: t("Declined", "Abgelehnt"),
    approved: t("Approved", "Freigegeben"),
    reviewed: t("Reviewed", "Geprüft"),
  };
  return (
    <span
      className={
        "status " +
        ([
          "draft",
          "scheduled",
          "queued",
          "review",
          "pending",
          "frozen",
          "open",
          "reviewed",
        ].includes(value)
          ? "pending"
          : [
                "rejected",
                "closed",
                "declined",
                "cancelled",
                "returned",
              ].includes(value)
            ? "state-negative"
            : "")
      }
    >
      {labels[value] || value}
    </span>
  );
}
function SchemeName({ value }: { value: Scheme }) {
  const { t } = useL();
  return (
    <>
      {
        {
          sepa: t("SEPA transfer", "SEPA-Überweisung"),
          instant: t("SEPA Instant", "Echtzeitüberweisung"),
          international: t("International transfer", "Auslandsüberweisung"),
          direct_debit: t("SEPA Direct Debit", "SEPA-Lastschrift"),
        }[value]
      }
    </>
  );
}
export function Select({
  id,
  label,
  value,
  onChange,
  children,
  required = false,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
  required?: boolean;
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        data-testid={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
      >
        {children}
      </select>
    </div>
  );
}
export function Row({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="summary-row">
      <span>{label}</span>
      <b>{children}</b>
    </div>
  );
}
export function Tabs({
  items,
  value,
  onChange,
}: {
  items: [string, string][];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="bank-tabs" role="group">
      {items.map(([id, label]) => (
        <button
          type="button"
          key={id}
          className={value === id ? "selected" : ""}
          aria-pressed={value === id}
          data-testid={"tab-" + id}
          onClick={() => onChange(id)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
export function Metric({
  label,
  value,
  detail,
}: {
  label: string;
  value: ReactNode;
  detail?: string;
}) {
  return (
    <div className="metric">
      <span>{label}</span>
      <strong>{value}</strong>
      {detail && <small>{detail}</small>}
    </div>
  );
}
export function useAction() {
  const [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  async function run(fn: () => Promise<void>) {
    setError("");
    setMessage("");
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }
  return { error, message, busy, run, setError, setMessage };
}
export function Feedback({ a }: { a: ReturnType<typeof useAction> }) {
  return (
    <>
      <ErrorBox error={a.error} />
      {a.message && <Success>{a.message}</Success>}
    </>
  );
}
function QuoteSummary({ q }: { q: Quote }) {
  const { t, lang } = useL();
  return (
    <>
      <div className="transfer-amount">
        <small>{t("Recipient receives", "Empfänger erhält")}</small>
        <strong>{money(q.amountMinor, q.currency, lang)}</strong>
        <span>
          <SchemeName value={q.scheme} />
        </span>
      </div>
      <Row label={t("Recipient", "Empfänger")}>{q.creditorName}</Row>
      <Row label="IBAN">
        <span className="mono">{q.creditorIban}</span>
      </Row>
      <Row label={t("From", "Von")}>{mask(q.debtorIban)}</Row>
      <Row label={t("Amount debited", "Belastungsbetrag")}>
        {money(q.sourceAmountMinor, q.sourceCurrency, lang)}
      </Row>
      {q.currency !== q.sourceCurrency && (
        <Row label={t("Fixed demo rate", "Fester Demokurs")}>
          1 EUR = {q.rate} {q.currency}
        </Row>
      )}
      <Row label={t("Fee", "Gebühr")}>
        {money(q.feeMinor, q.sourceCurrency, lang)}
      </Row>
      <Row label={t("Total debit", "Gesamtbelastung")}>
        {money(q.debitTotalMinor, q.sourceCurrency, lang)}
      </Row>
      <Row label={t("Execution date", "Ausführungsdatum")}>
        {date(q.executionDate, lang)}
      </Row>
      <Row label={t("Reference", "Verwendungszweck")}>{q.reference}</Row>
      {q.requiresReview && (
        <div className="notice bank-info">
          {t(
            "Operations approval is required before settlement.",
            "Eine Freigabe durch den Zahlungsverkehr ist erforderlich.",
          )}
        </div>
      )}
    </>
  );
}
function VerifyBox({ path, onDone }: { path: string; onDone: () => void }) {
  const { t } = useL(),
    a = useAction(),
    [challenge, setChallenge] = useState<Challenge | null>(null),
    [code, setCode] = useState("");
  return (
    <div className="verify-box">
      <Feedback a={a} />
      {!challenge ? (
        <button
          className="primary"
          disabled={a.busy}
          data-testid="request-payment-code"
          onClick={() =>
            a.run(async () => {
              setChallenge(await api<Challenge>(path + "/challenge", "POST"));
              setCode("");
            })
          }
        >
          {t("Request verification code", "Bestätigungscode anfordern")} ↗
        </button>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            a.run(async () => {
              await api(path + "/authorize", "POST", {
                challengeId: challenge.challengeId,
                code,
              });
              setChallenge(null);
              setCode("");
              onDone();
            });
          }}
        >
          <div className="demo-code">
            {t("Demo code", "Demo-Code")}: <b>{challenge.demoCode}</b>
          </div>
          <Field
            id="payment-code"
            data-testid="payment-code"
            label={t("Verification code", "Bestätigungscode")}
            value={code}
            required
            pattern="[0-9]{6}"
            maxLength={6}
            inputMode="numeric"
            autoComplete="one-time-code"
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          />
          <VerificationFrames onCode={setCode} />
          <div className="form-actions">
            <button
              className="primary"
              data-testid="authorize-payment"
              disabled={a.busy}
            >
              {t("Authorize", "Autorisieren")} ↗
            </button>
            <button
              className="secondary"
              type="button"
              onClick={() => {
                setChallenge(null);
                setCode("");
              }}
            >
              {t("Request a new code", "Neuen Code anfordern")}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
function PaymentTable({
  items,
  open,
  staff = false,
}: {
  items: Payment[];
  open: (p: Payment) => void;
  staff?: boolean;
}) {
  const { t, lang } = useL();
  return items.length ? (
    <div className="table-wrap" tabIndex={0} role="region" aria-label={t("Scrollable table", "Scrollbare Tabelle")}>
      <table className="bank-table">
        <thead>
          <tr>
            <th>{t("Recipient / Reference", "Empfänger / Referenz")}</th>
            {staff && <th>{t("Customer", "Kunde")}</th>}
            <th>{t("Execution", "Ausführung")}</th>
            <th>{t("Scheme", "Verfahren")}</th>
            <th>{t("Status", "Status")}</th>
            <th className="right">{t("Amount", "Betrag")}</th>
            <th>
              <span className="sr-only">{t("Details", "Details")}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((p) => (
            <tr key={p.id} data-testid={"payment-" + p.id}>
              <td>
                <b>{p.creditorName}</b>
                <small>{p.reference}</small>
              </td>
              {staff && <td>{p.debtorName}</td>}
              <td>{date(p.nextExecutionDate || p.executionDate, lang)}</td>
              <td>
                <SchemeName value={p.scheme} />
              </td>
              <td>
                <State value={p.status} />
                {p.cancellationPending && (
                  <small>
                    {t("Cancellation requested", "Storno angefragt")}
                  </small>
                )}
              </td>
              <td className="right amount-cell">
                {money(p.amountMinor, p.currency, lang)}
              </td>
              <td>
                <button
                  className="text-button"
                  onClick={() => open(p)}
                  aria-label={
                    t("View payment", "Zahlung anzeigen") + " " + p.reference
                  }
                >
                  {t("View payment", "Zahlung anzeigen")}{" "}
                  <span aria-hidden="true">›</span>
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <Empty
      text={t(
        "No payments match this view.",
        "Keine Zahlungen in dieser Ansicht.",
      )}
    />
  );
}
function PaymentList() {
  const { t, lang } = useL(),
    { navigate } = useAuth(),
    r = useData<Payment[]>("/api/payments"),
    [filter, setFilter] = useState("all"),
    [search, setSearch] = useState(""),
    [page, setPage] = useState(1);
  const rows = r.data || [],
    items = rows.filter(
      (p) =>
        (filter === "all" ||
          p.status === filter ||
          (filter === "standing" && p.frequency !== "once")) &&
        (!search ||
          (p.creditorName + " " + p.reference + " " + p.endToEndId)
            .toLowerCase()
            .includes(search.toLowerCase())),
    ),
    pages = Math.max(1, Math.ceil(items.length / 8));
  return (
    <>
      <Intro
        eyebrow={t("MOVE YOUR MONEY", "GELD ÜBERWEISEN")}
        title={t("Payments", "Zahlungen")}
        subtitle={t(
          "Make transfers, manage standing orders and follow payment status.",
          "Tätigen Sie Überweisungen, verwalten Sie Daueraufträge und verfolgen Sie den Status.",
        )}
        action={
          <Link to="/payments/new" className="primary" testId="new-payment">
            {t("New payment", "Neue Zahlung")} ↗
          </Link>
        }
      />
      <div className="payment-banner">
        <div>
          <div className="eyebrow gold">ISO 20022 · SEPA</div>
          <h2>
            {t("Every payment, a clear journey.", "Jede Zahlung im Blick.")}
          </h2>
          <p>
            {t(
              "European credit transfers, instant payments and cross-border simulated transfers.",
              "Europäische Überweisungen, Echtzeitüberweisungen und simulierte Auslandszahlungen.",
            )}
          </p>
        </div>
        <div className="payment-banner-actions">
          <Link to="/payments/import" className="primary light-button">
            {t("Import pain.001 XML", "pain.001 XML importieren")} ↑
          </Link>
          <Link to="/mandates" className="hero-link">
            {t("Direct debits", "Lastschriften")} →
          </Link>
        </div>
      </div>
      <DataState {...r} onRetry={r.reload}>
        <div className="metric-grid">
          <Metric
            label={t("In progress", "In Bearbeitung")}
            value={
              rows.filter((p) => ["queued", "review"].includes(p.status)).length
            }
          />
          <Metric
            label={t("Reserved · EUR", "Reserviert · EUR")}
            value={money(
              rows.reduce((n, p) => n + p.reservedMinor, 0),
              "EUR",
              lang,
            )}
          />
          <Metric
            label={t("Scheduled", "Geplant")}
            value={rows.filter((p) => p.status === "scheduled").length}
          />
          <Metric
            label={t("Settled", "Gebucht")}
            value={rows.filter((p) => p.status === "settled").length}
          />
        </div>
        <Panel
          title={t("Payment activity", "Zahlungsaktivität")}
          action={
            <button className="secondary" onClick={r.reload}>
              {t("Refresh", "Aktualisieren")} ↻
            </button>
          }
        >
          <Tabs
            items={[
              ["all", t("All payments", "Alle Zahlungen")],
              ["draft", t("Draft", "Entwurf")],
              ["queued", t("In clearing", "In Verrechnung")],
              ["review", t("Review", "Prüfung")],
              ["scheduled", t("Scheduled", "Geplant")],
              ["standing", t("Standing orders", "Daueraufträge")],
              ["settled", t("Settled", "Gebucht")],
              ["rejected", t("Rejected", "Abgelehnt")],
              ["cancelled", t("Cancelled", "Storniert")],
              ["returned", t("Returned", "Zurückgegeben")],
            ]}
            value={filter}
            onChange={(v) => {
              setFilter(v);
              setPage(1);
            }}
          />
          <Field
            id="payment-search"
            label={t("Search payments", "Zahlungen suchen")}
            placeholder={t(
              "Recipient, reference or EndToEndId",
              "Empfänger, Referenz oder EndToEndId",
            )}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <PaymentTable
            items={items.slice((page - 1) * 8, page * 8)}
            open={(p) => navigate("/payments/" + p.id)}
          />
          <div className="pagination">
            <button
              className="secondary"
              disabled={page <= 1}
              onClick={() => setPage((x) => x - 1)}
            >
              {t("Previous", "Zurück")}
            </button>
            <span>
              {page} / {pages} · {items.length} {t("payments", "Zahlungen")}
            </span>
            <button
              className="secondary"
              disabled={page >= pages}
              onClick={() => setPage((x) => x + 1)}
            >
              {t("Next", "Weiter")}
            </button>
          </div>
        </Panel>
      </DataState>
    </>
  );
}
function NewPayment() {
  const { t, lang } = useL(),
    { navigate } = useAuth(),
    accounts = useData<Account[]>("/api/accounts"),
    beneficiaries = useData<Beneficiary[]>("/api/beneficiaries"),
    a = useAction();
  const [scheme, setScheme] = useState<Exclude<Scheme, "direct_debit">>("sepa"),
    [accountId, setAccountId] = useState(""),
    [beneficiaryId, setBeneficiaryId] = useState(""),
    [amount, setAmount] = useState(""),
    [reference, setReference] = useState(""),
    [executionDate, setDate] = useState(today),
    [frequency, setFrequency] = useState("once"),
    [quote, setQuote] = useState<Quote | null>(null),
    [key, setKey] = useState(formKey);
  useBeforeUnload(!!(amount || reference) && !quote);
  const accts = (accounts.data || []).filter(
      (a) =>
        a.currency === "EUR" && a.type !== "savings" && a.status === "active",
    ),
    bens = (beneficiaries.data || []).filter(
      (b) =>
        b.status === "verified" &&
        (scheme === "international"
          ? b.currency !== "EUR"
          : b.currency === "EUR"),
    );
  useEffect(() => {
    if (!accts.some((x) => x.id === accountId))
      setAccountId(accts[0]?.id || "");
    if (!bens.some((x) => x.id === beneficiaryId))
      setBeneficiaryId(bens[0]?.id || "");
  }, [accounts.data, beneficiaries.data, scheme, accountId, beneficiaryId]);
  function change(fn: () => void) {
    fn();
    setQuote(null);
    setKey(formKey());
    a.setError("");
  }
  const selected = bens.find((b) => b.id === beneficiaryId),
    currency = selected?.currency || "EUR";
  const body = () => ({
    accountId,
    beneficiaryId,
    scheme,
    amountMinor: cents(amount),
    reference,
    executionDate,
    frequency,
  });
  async function submit(e: FormEvent) {
    e.preventDefault();
    a.run(async () => {
      if (!Number.isSafeInteger(cents(amount)) || cents(amount) <= 0)
        throw Error(
          t(
            "Enter a positive amount with up to two decimals.",
            "Geben Sie einen positiven Betrag mit höchstens zwei Dezimalstellen ein.",
          ),
        );
      setQuote(await api<Quote>("/api/payments/quote", "POST", body()));
      setKey(formKey());
    });
  }
  return (
    <>
      <Link className="inline-link" to="/payments">
        ← {t("All payments", "Alle Zahlungen")}
      </Link>
      <div className="top-space">
        <Intro
          title={t("New payment", "Neue Zahlung")}
          subtitle={t(
            "Choose a transfer, review the details and confirm securely.",
            "Wählen, prüfen und bestätigen Sie Ihre Überweisung.",
          )}
        />
      </div>
      <div className="steps">
        <span className={!quote ? "current" : "done"}>
          1 <b>{t("Payment details", "Zahlungsdetails")}</b>
        </span>
        <span className={quote ? "current" : ""}>
          2 <b>{t("Review", "Prüfen")}</b>
        </span>
        <span>
          3 <b>{t("Authorize", "Autorisieren")}</b>
        </span>
      </div>
      <Feedback a={a} />
      <DataState
        loading={accounts.loading || beneficiaries.loading}
        error={accounts.error || beneficiaries.error}
        onRetry={() => {
          accounts.reload();
          beneficiaries.reload();
        }}
      >
        <div className="transfer-grid">
          <Panel title={t("Transfer details", "Überweisungsdetails")}>
            <form onSubmit={submit}>
              <fieldset disabled={a.busy || !!quote}>
                <legend className="field-legend">
                  {t("Payment type", "Zahlungsart")}
                </legend>
                <div className="scheme-grid">
                  {(["sepa", "instant", "international"] as const).map(
                    (v, i) => (
                      <label
                        className={
                          "scheme-option " + (scheme === v ? "chosen" : "")
                        }
                        key={v}
                      >
                        <input
                          type="radio"
                          name="scheme"
                          value={v}
                          checked={scheme === v}
                          onChange={() =>
                            change(() => {
                              setScheme(v);
                              setFrequency("once");
                              if (v === "instant") setDate(today());
                            })
                          }
                        />
                        <span>
                          <b>
                            <SchemeName value={v} />
                          </b>
                          <small>
                            {
                              [
                                t("Standard clearing", "Standardverrechnung"),
                                t(
                                  "Immediate simulation",
                                  "Sofortige Simulation",
                                ),
                                t("Fixed FX quote", "Fester Wechselkurs"),
                              ][i]
                            }
                          </small>
                        </span>
                      </label>
                    ),
                  )}
                </div>
                <Select
                  id="payment-account"
                  label={t("From account", "Vom Konto")}
                  value={accountId}
                  onChange={(v) => change(() => setAccountId(v))}
                  required
                >
                  {accts.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name} · {money(x.availableMinor, x.currency, lang)}
                    </option>
                  ))}
                </Select>
                <Select
                  id="payment-beneficiary"
                  label={t("Beneficiary", "Empfänger")}
                  value={beneficiaryId}
                  onChange={(v) => change(() => setBeneficiaryId(v))}
                  required
                >
                  <option value="">
                    {t(
                      "Select verified beneficiary",
                      "Bestätigten Empfänger wählen",
                    )}
                  </option>
                  {bens.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name} · {mask(x.iban)} · {x.currency}
                    </option>
                  ))}
                </Select>
                {bens.length>0 && <details className="p0-search-beneficiary"><summary>{t("Search verified beneficiaries","Bestätigte Empfänger suchen")}</summary>
                  <MultiCombo id="beneficiary-combo" label={t("Find beneficiary by name","Empfänger nach Name suchen")} options={bens.map(b=>({value:b.id,label:b.name+" · "+b.currency,group:b.currency}))} selected={beneficiaryId?[beneficiaryId]:[]} multiple={false} onChange={v=>change(()=>setBeneficiaryId(v[0]||""))}/>
                </details>}
                {!bens.length && (
                  <p className="footnote">
                    {t(
                      "No eligible verified beneficiary.",
                      "Kein passender bestätigter Empfänger.",
                    )}{" "}
                    <Link className="inline-link" to="/beneficiaries">
                      {t("Manage beneficiaries", "Empfänger verwalten")} ↗
                    </Link>
                  </p>
                )}
                <div className="form-grid">
                  <Field
                    id="payment-amount"
                    data-testid="payment-amount"
                    label={
                      t("Recipient amount", "Empfängerbetrag") +
                      " (" +
                      currency +
                      ")"
                    }
                    value={amount}
                    onChange={(e) => change(() => setAmount(e.target.value))}
                    inputMode="decimal"
                    placeholder="0.00"
                    required
                  />
                  <Field
                    id="payment-date"
                    label={t("Execution date", "Ausführungsdatum")}
                    type="date"
                    min={today()}
                    value={executionDate}
                    readOnly={scheme === "instant"}
                    required
                    onChange={(e) => change(() => setDate(e.target.value))}
                  />
                  <div className="span-two">
                    <Field
                      id="payment-reference"
                      data-testid="payment-reference"
                      label={t("Payment reference", "Verwendungszweck")}
                      value={reference}
                      onChange={(e) =>
                        change(() => setReference(e.target.value))
                      }
                      maxLength={140}
                      required
                    />
                  </div>
                </div>
                {scheme === "sepa" && (
                  <Select
                    id="payment-frequency"
                    label={t("Frequency", "Häufigkeit")}
                    value={frequency}
                    onChange={(v) => change(() => setFrequency(v))}
                  >
                    <option value="once">
                      {t("One-time transfer", "Einmalige Überweisung")}
                    </option>
                    <option value="weekly">
                      {t("Weekly standing order", "Wöchentlicher Dauerauftrag")}
                    </option>
                    <option value="monthly">
                      {t("Monthly standing order", "Monatlicher Dauerauftrag")}
                    </option>
                  </Select>
                )}
                <button
                  type="submit"
                  className="primary"
                  disabled={a.busy || !accountId || !beneficiaryId || !!quote}
                  data-testid="review-payment"
                >
                  {t("Review payment", "Zahlung prüfen")} →
                </button>
              </fieldset>
            </form>
            {quote && (
              <button
                className="secondary top-space"
                onClick={() => setQuote(null)}
              >
                {t("Edit details", "Details ändern")}
              </button>
            )}
          </Panel>
          <Panel
            title={t("Payment summary", "Zahlungsübersicht")}
            className="summary-panel"
          >
            {quote ? (
              <>
                <QuoteSummary q={quote} />
                {!quote.canFund &&
                quote.executionDate === today() &&
                quote.frequency === "once" ? (
                  <ErrorBox
                    error={t(
                      "Insufficient available funds.",
                      "Nicht genügend verfügbares Guthaben.",
                    )}
                  />
                ) : (
                  <button
                    className="primary full"
                    disabled={a.busy}
                    data-testid="create-payment"
                    onClick={() =>
                      a.run(async () => {
                        const p = await api<Payment>("/api/payments", "POST", {
                          ...body(),
                          idempotencyKey: key,
                        });
                        navigate("/payments/" + p.id);
                      })
                    }
                  >
                    {t("Continue to authorization", "Weiter zur Autorisierung")}{" "}
                    ↗
                  </button>
                )}
              </>
            ) : (
              <>
                <div className="transfer-amount">
                  <small>{t("Recipient receives", "Empfänger erhält")}</small>
                  <strong>
                    {money(
                      Number.isFinite(cents(amount)) ? cents(amount) : 0,
                      currency,
                      lang,
                    )}
                  </strong>
                  <span>
                    <SchemeName value={scheme} />
                  </span>
                </div>
                <p className="muted">
                  {t(
                    "Review to see the complete amount, fee and processing details before authorization.",
                    "Prüfen Sie Betrag, Gebühr und Verarbeitung vor der Autorisierung.",
                  )}
                </p>
                <div className="notice bank-info">
                  ISO 20022 ·{" "}
                  {t(
                    "Simulated payment. No real funds move.",
                    "Simulierte Zahlung. Es fließen keine echten Gelder.",
                  )}
                </div>
              </>
            )}
          </Panel>
        </div>
      </DataState>
    </>
  );
}
function XMLDetail({ id, onClose }: { id: string; onClose?: () => void }) {
  const { t } = useL(),
    r = useData<Message>("/api/payment-messages/" + id),
    a = useAction();
  return (
    <Panel
      title={t("Message details", "Nachrichtendetails")}
      action={
        onClose && (
          <button className="secondary" onClick={onClose}>
            {t("Close", "Schließen")}
          </button>
        )
      }
    >
      <DataState {...r} onRetry={r.reload}>
        {r.data && (
          <>
            <div className="xml-heading">
              <div>
                <h3>{r.data.version}</h3>
                <p className="muted">{r.data.direction}</p>
              </div>
              <span
                className={
                  "status " +
                  (!r.data.validation?.valid ? "state-negative" : "")
                }
              >
                {r.data.validation?.valid
                  ? t("XSD valid", "XSD gültig")
                  : t("XSD invalid", "XSD ungültig")}
              </span>
            </div>
            <Row label="MsgId">
              <span className="mono">{r.data.msgId}</span>
            </Row>
            <Row label="EndToEndId">
              <span className="mono">{r.data.endToEndId}</span>
            </Row>
            <Row label={t("Status code", "Statuscode")}>
              {r.data.statusCode || "—"}
            </Row>
            {r.data.validation?.errors.length ? (
              <ErrorBox error={r.data.validation.errors.join(" · ")} />
            ) : null}
            <pre
              className="xml-preview"
              data-testid="xml-preview"
              tabIndex={0}
              role="region"
              aria-label={t("XML message content", "XML-Nachrichteninhalt")}
            >
              {r.data.xml?.replace(/></g, ">\n<")}
            </pre>
            <Feedback a={a} />
            <button
              className="secondary top-space"
              data-testid="download-xml"
              disabled={a.busy}
              onClick={() =>
                a.run(() =>
                  download(
                    "/api/payment-messages/" + id + "/xml",
                    r.data!.version + ".xml",
                  ),
                )
              }
            >
              {t("Download XML", "XML herunterladen")} ↓
            </button>
          </>
        )}
      </DataState>
    </Panel>
  );
}
function PaymentDetails({
  id,
  staff = false,
  onChanged,
}: {
  id: string;
  staff?: boolean;
  onChanged?: () => void;
}) {
  const { t, lang } = useL(),
    url = (staff ? "/api/ops/payments/" : "/api/payments/") + id,
    r = useData<Payment>(url),
    a = useAction(),
    [selected, setSelected] = useState(""),
    [note, setNote] = useState(""),
    [action, setAction] = useState(""),
    [confirmCancel, setConfirmCancel] = useState(false);
  const p = r.data;
  const refresh = () => {
    r.reload();
    onChanged?.();
  };
  const actions = p?.cancellationPending
    ? ["accept_cancel", "deny_cancel"]
    : p?.status === "review"
      ? ["approve", "reject"]
      : p?.status === "queued"
        ? ["settle", "reject"]
        : p?.status === "settled"
          ? ["return"]
          : [];
  const labels: Record<string, string> = {
    approve: t("Approve", "Freigeben"),
    reject: t("Reject", "Ablehnen"),
    settle: t("Settle payment", "Zahlung buchen"),
    return: t("Return payment", "Zahlung zurückgeben"),
    accept_cancel: t("Accept cancellation", "Storno annehmen"),
    deny_cancel: t("Deny cancellation", "Storno ablehnen"),
  };
  return (
    <DataState {...r} onRetry={r.reload}>
      {p && (
        <>
          <Intro
            title={p.creditorName}
            subtitle={p.reference}
            action={<State value={p.status} />}
          />
          <Feedback a={a} />
          <div className="transfer-grid">
            <Panel title={t("Payment details", "Zahlungsdetails")}>
              <QuoteSummary q={p} />
              <Row label="EndToEndId">
                <span className="mono">{p.endToEndId}</span>
              </Row>
              {p.uetr && (
                <Row label="UETR">
                  <span className="mono">{p.uetr}</span>
                </Row>
              )}
              {p.scheduleId && (
                <Row label={t("Standing order", "Dauerauftrag")}>
                  {p.scheduleId}
                </Row>
              )}
              {p.nextExecutionDate && (
                <Row label={t("Next execution", "Nächste Ausführung")}>
                  {date(p.nextExecutionDate, lang)}
                </Row>
              )}
              {p.reasonCode && (
                <Row label={t("Reason code", "Grundcode")}>{p.reasonCode}</Row>
              )}
              {p.reservedMinor > 0 && (
                <Row label={t("Reserved", "Reserviert")}>
                  {money(p.reservedMinor, p.sourceCurrency, lang)}
                </Row>
              )}
              {p.status === "draft" && !staff && (
                <VerifyBox path={"/api/payments/" + p.id} onDone={refresh} />
              )}{" "}
              {!staff &&
                !p.cancellationPending &&
                ["draft", "queued", "scheduled", "review"].includes(
                  p.status,
                ) && (
                  <div className="form-actions">
                    {confirmCancel ? (
                      <>
                        <button
                          className="danger"
                          disabled={a.busy}
                          onClick={() =>
                            a.run(async () => {
                              await api(url + "/cancel", "POST");
                              setConfirmCancel(false);
                              refresh();
                            })
                          }
                        >
                          {t("Confirm cancellation", "Storno bestätigen")}
                        </button>
                        <button
                          className="secondary"
                          onClick={() => setConfirmCancel(false)}
                        >
                          {t("Keep payment", "Zahlung behalten")}
                        </button>
                      </>
                    ) : (
                      <button
                        className="secondary"
                        onClick={() => setConfirmCancel(true)}
                      >
                        {t("Cancel payment", "Zahlung stornieren")}
                      </button>
                    )}
                  </div>
                )}
              {p.cancellationPending && (
                <div className="notice bank-info">
                  {t(
                    "Cancellation requested; awaiting operations resolution.",
                    "Storno angefragt; Freigabe ausstehend.",
                  )}
                </div>
              )}
            </Panel>
            <div className="vertical-stack">
              <Panel title={t("Payment timeline", "Zahlungsverlauf")}>
                <div className="timeline">
                  {p.history.map((h, i) => (
                    <div className="timeline-item" key={i}>
                      <span className="timeline-dot" />
                      <div>
                        <State value={h.status} />
                        <p>{h.note}</p>
                        <small>
                          {new Date(h.at).toLocaleString(
                            lang === "de" ? "de-DE" : "en-GB",
                          )}
                        </small>
                      </div>
                    </div>
                  ))}
                </div>
              </Panel>
              {staff && actions.length > 0 && (
                <Panel
                  title={t("Processing decision", "Verarbeitungsentscheidung")}
                >
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      a.run(async () => {
                        await api(url + "/action", "POST", { action, note });
                        setAction("");
                        setNote("");
                        refresh();
                      });
                    }}
                  >
                    <Select
                      id="ops-action"
                      label={t("Action", "Aktion")}
                      value={action}
                      onChange={setAction}
                      required
                    >
                      <option value="">
                        {t("Select action", "Aktion auswählen")}
                      </option>
                      {actions.map((x) => (
                        <option value={x} key={x}>
                          {labels[x]}
                        </option>
                      ))}
                    </Select>
                    <Field
                      id="ops-note"
                      label={t("Decision note", "Entscheidungsnotiz")}
                      value={note}
                      required
                      minLength={3}
                      maxLength={250}
                      onChange={(e) => setNote(e.target.value)}
                    />
                    <button
                      className="primary"
                      disabled={a.busy || !action}
                      data-testid="apply-ops-action"
                    >
                      {t("Apply decision", "Entscheidung anwenden")}
                    </button>
                  </form>
                </Panel>
              )}
            </div>
          </div>
          <Panel title={t("ISO 20022 messages", "ISO 20022 Nachrichten")}>
            <MessageTable
              items={p.messages || []}
              onSelect={(m) => setSelected(m.id)}
              selected={selected}
            />
          </Panel>
          {selected && (
            <XMLDetail
              key={selected}
              id={selected}
              onClose={() => setSelected("")}
            />
          )}
        </>
      )}
    </DataState>
  );
}
function MessageTable({
  items,
  onSelect,
  selected,
}: {
  items: Message[];
  onSelect: (m: Message) => void;
  selected?: string;
}) {
  const { t, lang } = useL();
  return items.length ? (
    <div className="table-wrap" tabIndex={0} role="region" aria-label={t("Scrollable table", "Scrollbare Tabelle")}>
      <table className="bank-table">
        <thead>
          <tr>
            <th>{t("Message type", "Nachrichtentyp")}</th>
            <th>{t("Direction", "Richtung")}</th>
            <th>MsgId</th>
            <th>{t("Code", "Code")}</th>
            <th>{t("Created", "Erstellt")}</th>
            <th>
              <span className="sr-only">XML</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((m) => (
            <tr key={m.id} className={selected === m.id ? "selected-row" : ""}>
              <td>
                <b>{m.type}</b>
                <small>{m.version}</small>
              </td>
              <td>{m.direction}</td>
              <td className="mono reference-cell">{m.msgId}</td>
              <td>{m.statusCode || "—"}</td>
              <td>{date(m.createdAt, lang)}</td>
              <td>
                <button
                  className="text-button"
                  aria-label={"Inspect XML " + m.type + " " + m.msgId}
                  onClick={() => onSelect(m)}
                >
                  XML <span aria-hidden="true">›</span>
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <Empty
      text={t(
        "Messages will appear after authorization.",
        "Nachrichten erscheinen nach der Autorisierung.",
      )}
    />
  );
}
type XMLValidation = {
  valid: boolean;
  version: string;
  schema: { valid: boolean; errors: string[] };
  business: { valid: boolean; errors: string[]; preview: Quote | null };
};
function ImportPayment() {
  const { t } = useL(),
    { navigate } = useAuth(),
    a = useAction(),
    [xml, setXML] = useState(""),
    [result, setResult] = useState<XMLValidation | null>(null);
  return (
    <>
      <Link to="/payments" className="inline-link">
        ← {t("All payments", "Alle Zahlungen")}
      </Link>
      <div className="top-space">
        <Intro
          title={t("Import payment XML", "Zahlungs-XML importieren")}
          subtitle={t(
            "Validate a single ISO 20022 pain.001 credit transfer before creating a draft.",
            "Validieren Sie eine einzelne ISO 20022 pain.001-Überweisung vor dem Entwurf.",
          )}
        />
      </div>
      <div className="transfer-grid">
        <Panel title="pain.001.001.09">
          <Feedback a={a} />
          <div className="form-actions">
            <button
              className="secondary"
              disabled={a.busy}
              onClick={() =>
                a.run(() =>
                  download(
                    "/api/payments/xml/template",
                    "eichenberg-pain.001.xml",
                  ),
                )
              }
            >
              {t("Download sample XML", "Beispiel-XML herunterladen")} ↓
            </button>
          </div>
          <div className="field top-space">
            <label htmlFor="xml-file">
              {t(
                "Select XML file (max 100 KB)",
                "XML-Datei wählen (max. 100 KB)",
              )}
            </label>
            <input
              id="xml-file"
              type="file"
              disabled={a.busy}
              accept=".xml,text/xml,application/xml"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                setResult(null);
                if (f.size > 100000) {
                  a.setError(t("File is too large.", "Datei ist zu groß."));
                  setXML("");
                  return;
                }
                try {
                  setXML(await f.text());
                  a.setError("");
                } catch (e) {
                  a.setError(errText(e));
                }
              }}
            />
          </div>
          <div className="field">
            <label htmlFor="xml-input">{t("XML content", "XML-Inhalt")}</label>
            <textarea
              id="xml-input"
              data-testid="xml-input"
              disabled={a.busy}
              value={xml}
              rows={14}
              className="xml-editor"
              placeholder={'<?xml version="1.0"?>'}
              onChange={(e) => {
                setXML(e.target.value);
                setResult(null);
              }}
            />
          </div>
          <button
            className="primary"
            disabled={a.busy || !xml}
            data-testid="validate-xml"
            onClick={() => {
              setResult(null);
              a.run(async () =>
                setResult(
                  await api<XMLValidation>(
                    "/api/payments/xml/validate",
                    "POST",
                    { xml },
                  ),
                ),
              );
            }}
          >
            {t("Validate XML", "XML validieren")}
          </button>
        </Panel>
        <Panel title={t("Validation results", "Validierungsergebnis")}>
          {result ? (
            <>
              <Row label={t("ISO XSD schema", "ISO XSD-Schema")}>
                <span
                  className={
                    "status " + (!result.schema.valid ? "state-negative" : "")
                  }
                >
                  {result.schema.valid
                    ? t("Passed", "Bestanden")
                    : t("Failed", "Fehlgeschlagen")}
                </span>
              </Row>
              {result.schema.errors.length > 0 && (
                <ErrorBox error={result.schema.errors.join(" · ")} />
              )}
              <Row label={t("Business validation", "Fachliche Validierung")}>
                <span
                  className={
                    "status " + (!result.business.valid ? "state-negative" : "")
                  }
                >
                  {result.business.valid
                    ? t("Passed", "Bestanden")
                    : result.schema.valid
                      ? t("Failed", "Fehlgeschlagen")
                      : t("Not run", "Nicht ausgeführt")}
                </span>
              </Row>
              {result.business.errors.length > 0 && (
                <ErrorBox error={result.business.errors.join(" · ")} />
              )}{" "}
              {result.valid && result.business.preview && (
                <>
                  <QuoteSummary q={result.business.preview} />
                  <button
                    className="primary full"
                    disabled={a.busy}
                    data-testid="import-xml"
                    onClick={() =>
                      a.run(async () => {
                        const p = await api<Payment>(
                          "/api/payments/xml/import",
                          "POST",
                          { xml },
                        );
                        navigate("/payments/" + p.id);
                      })
                    }
                  >
                    {t("Create payment draft", "Zahlungsentwurf erstellen")} ↗
                  </button>
                </>
              )}
            </>
          ) : (
            <Empty
              text={t(
                "Upload or paste a payment document to check schema, checksum, control sum and ownership.",
                "Laden Sie ein Dokument hoch, um Schema, Prüfsumme, Kontrollsumme und Kontozuordnung zu prüfen.",
              )}
            />
          )}
          <p className="footnote">
            {t(
              "Only single EUR credit transfer files are accepted in this release. Batch processing comes later.",
              "Nur Einzelüberweisungen in EUR werden unterstützt. Sammelverarbeitung folgt später.",
            )}
          </p>
        </Panel>
      </div>
    </>
  );
}
export function PaymentsPage({ page }: { page: string }) {
  const { t } = useL();
  return page === "/payments" ? (
    <PaymentList />
  ) : page === "/payments/new" ? (
    <NewPayment />
  ) : page === "/payments/import" ? (
    <ImportPayment />
  ) : (
    <>
      <Link to="/payments" className="inline-link">
        ← {t("All payments", "Alle Zahlungen")}
      </Link>
      <div className="top-space">
        <PaymentDetails id={page.slice("/payments/".length)} />
      </div>
    </>
  );
}
function CardTile({
  card,
  selected,
  onClick,
}: {
  card: Card;
  selected: boolean;
  onClick: () => void;
}) {
  const { t } = useL();
  return (
    <button
      className={
        "bank-card " +
        (card.type === "virtual" ? "virtual-card" : "") +
        (selected ? " selected-card" : "")
      }
      onClick={onClick}
      aria-pressed={selected}
      data-testid={"card-" + card.id}
    >
      <div className="card-top">
        <div>
          <span className="card-brand">eichenberg</span>
          <small>BANK</small>
        </div>
        <span className="card-chip" aria-hidden="true" />
      </div>
      <div className="card-number">
        •••• &nbsp; •••• &nbsp; •••• &nbsp; {card.last4}
      </div>
      <div className="card-bottom">
        <span>
          {card.name}
          <small>
            {t("SIMULATED", "SIMULIERT")} · {card.type.toUpperCase()}
          </small>
        </span>
        <State value={card.status} />
      </div>
    </button>
  );
}
export function CardsPage() {
  const { t, lang } = useL(),
    r = useData<Card[]>("/api/cards"),
    accounts = useData<Account[]>("/api/accounts"),
    a = useAction(),
    [selected, setSelected] = useState(""),
    [newAccount, setNewAccount] = useState(""),
    [limit, setLimit] = useState(""),
    [merchant, setMerchant] = useState(""),
    [amount, setAmount] = useState(""),
    [channel, setChannel] = useState("online"),
    [international, setInternational] = useState(false),
    [confirmClose, setConfirmClose] = useState(false),
    [chargeKey, setChargeKey] = useState(formKey);
  const cards = r.data || [],
    card = cards.find((c) => c.id === selected) || cards[0],
    account = accounts.data?.find((x) => x.id === card?.accountId);
  useEffect(() => {
    setLimit(card ? String(card.dailyLimitMinor / 100) : "");
    setConfirmClose(false);
  }, [card?.id, card?.dailyLimitMinor]);
  useEffect(() => {
    if (!newAccount)
      setNewAccount(accounts.data?.find((a) => a.type !== "savings")?.id || "");
  }, [accounts.data, newAccount]);
  function update(body: unknown) {
    a.run(async () => {
      await api("/api/cards/" + card.id, "PATCH", body);
      r.reload();
      a.setMessage(
        t("Card settings updated.", "Karteneinstellungen aktualisiert."),
      );
    });
  }
  return (
    <>
      <Intro
        title={t("Cards", "Karten")}
        subtitle={t(
          "Manage your debit and virtual cards, limits and security controls.",
          "Verwalten Sie Debit- und virtuelle Karten, Limits und Sicherheit.",
        )}
      />
      <Feedback a={a} />
      <DataState
        loading={r.loading || accounts.loading}
        error={r.error || accounts.error}
        onRetry={() => {
          r.reload();
          accounts.reload();
        }}
      >
        <div className="bank-card-grid">
          {cards.map((c) => (
            <CardTile
              key={c.id}
              card={c}
              selected={card?.id === c.id}
              onClick={() => setSelected(c.id)}
            />
          ))}
        </div>
        {card && (
          <div className="transfer-grid top-space">
            <Panel
              title={card.name + " · •••• " + card.last4}
              action={<State value={card.status} />}
            >
              <Row label={t("Linked account", "Verknüpftes Konto")}>
                {account?.name || card.accountId}
              </Row>
              <Row label={t("Available funds", "Verfügbar")}>
                {account
                  ? money(account.availableMinor, account.currency, lang)
                  : "—"}
              </Row>
              <div className="control-row">
                <div>
                  <b>{t("Freeze card", "Karte sperren")}</b>
                  <small>
                    {t(
                      "Temporarily decline purchases.",
                      "Käufe vorübergehend ablehnen.",
                    )}
                  </small>
                </div>
                <button
                  role="switch"
                  aria-checked={card.status === "frozen"}
                  aria-label={t("Freeze card", "Karte sperren")}
                  className={"switch " + (card.status === "frozen" ? "on" : "")}
                  disabled={a.busy || card.status === "closed"}
                  onClick={() =>
                    update({
                      status: card.status === "frozen" ? "active" : "frozen",
                    })
                  }
                >
                  <span />
                </button>
              </div>
              <div className="control-row">
                <b>{t("Online purchases", "Online-Zahlungen")}</b>
                <button
                  role="switch"
                  aria-checked={card.online}
                  aria-label={t("Online purchases", "Online-Zahlungen")}
                  className={"switch " + (card.online ? "on" : "")}
                  disabled={a.busy || card.status === "closed"}
                  onClick={() => update({ online: !card.online })}
                >
                  <span />
                </button>
              </div>
              <div className="control-row">
                <b>{t("International purchases", "Auslandszahlungen")}</b>
                <button
                  role="switch"
                  aria-checked={card.international}
                  aria-label={t("International purchases", "Auslandszahlungen")}
                  className={"switch " + (card.international ? "on" : "")}
                  disabled={a.busy || card.status === "closed"}
                  onClick={() => update({ international: !card.international })}
                >
                  <span />
                </button>
              </div>
              <form
                className="top-space"
                onSubmit={(e) => {
                  e.preventDefault();
                  update({ dailyLimitMinor: cents(limit) });
                }}
              >
                <Field
                  id="card-limit"
                  label={
                    t("Daily spend limit", "Tageslimit") +
                    " (" +
                    (account?.currency || "EUR") +
                    ")"
                  }
                  type="number"
                  step=".01"
                  min="1"
                  max="10000"
                  required
                  value={limit}
                  onChange={(e) => setLimit(e.target.value)}
                  disabled={card.status === "closed"}
                />
                <button
                  className="primary"
                  disabled={a.busy || card.status === "closed"}
                >
                  {t("Save daily limit", "Tageslimit speichern")}
                </button>
              </form>
              {card.status !== "closed" && (
                <div className="form-actions">
                  {confirmClose ? (
                    <>
                      <button
                        className="danger"
                        disabled={a.busy}
                        onClick={() => update({ status: "closed" })}
                      >
                        {t("Permanently close", "Endgültig schließen")}
                      </button>
                      <button
                        className="secondary"
                        onClick={() => setConfirmClose(false)}
                      >
                        {t("Cancel", "Abbrechen")}
                      </button>
                    </>
                  ) : (
                    <button
                      className="text-button destructive"
                      onClick={() => setConfirmClose(true)}
                    >
                      {t("Close card", "Karte schließen")}
                    </button>
                  )}
                </div>
              )}
            </Panel>
            <Panel
              title={t("Simulate a card purchase", "Kartenzahlung simulieren")}
            >
              <p className="muted">
                {t(
                  "Use a fictional merchant to exercise authorization, limits and balance updates.",
                  "Testen Sie Autorisierung, Limits und Kontostände mit einem fiktiven Händler.",
                )}
              </p>
              <form
                className="top-space"
                onSubmit={(e) => {
                  e.preventDefault();
                  a.run(async () => {
                    await api("/api/cards/" + card.id + "/charge", "POST", {
                      merchant,
                      amountMinor: cents(amount),
                      channel,
                      international,
                      idempotencyKey: chargeKey,
                    });
                    setChargeKey(formKey());
                    a.setMessage(
                      t(
                        "Purchase booked successfully.",
                        "Kartenzahlung erfolgreich gebucht.",
                      ),
                    );
                    setAmount("");
                    accounts.reload();
                  });
                }}
              >
                <Field
                  id="card-merchant"
                  label={t("Merchant", "Händler")}
                  placeholder="Muster Café"
                  required
                  minLength={2}
                  maxLength={80}
                  value={merchant}
                  onChange={(e) => {
                    setMerchant(e.target.value);
                    setChargeKey(formKey());
                  }}
                />
                <Field
                  id="card-amount"
                  label={
                    t("Amount", "Betrag") +
                    " (" +
                    (account?.currency || "EUR") +
                    ")"
                  }
                  type="number"
                  min=".01"
                  step=".01"
                  required
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    setChargeKey(formKey());
                  }}
                />
                <Select
                  id="card-channel"
                  label={t("Channel", "Kanal")}
                  value={channel}
                  onChange={(v) => {
                    setChannel(v);
                    setChargeKey(formKey());
                  }}
                >
                  <option value="online">Online</option>
                  <option value="pos">{t("Point of sale", "Kasse")}</option>
                </Select>
                <label className="check-line">
                  <input
                    type="checkbox"
                    checked={international}
                    onChange={(e) => {
                      setInternational(e.target.checked);
                      setChargeKey(formKey());
                    }}
                  />
                  {t("International purchase", "Auslandszahlung")}
                </label>
                <button
                  className="primary"
                  disabled={a.busy}
                  data-testid="simulate-card-purchase"
                >
                  {t("Simulate purchase", "Zahlung simulieren")} ↗
                </button>
              </form>
            </Panel>
          </div>
        )}
        <Panel
          title={t("Request a virtual card", "Virtuelle Karte beantragen")}
        >
          <form
            className="form-grid"
            onSubmit={(e) => {
              e.preventDefault();
              a.run(async () => {
                const c = await api<Card>("/api/cards", "POST", {
                  accountId: newAccount,
                });
                setSelected(c.id);
                r.reload();
                a.setMessage(
                  t("Virtual card issued.", "Virtuelle Karte erstellt."),
                );
              });
            }}
          >
            <Select
              id="virtual-account"
              label={t("Linked account", "Verknüpftes Konto")}
              value={newAccount}
              onChange={setNewAccount}
              required
            >
              {accounts.data
                ?.filter((x) => x.type !== "savings")
                .map((x) => (
                  <option value={x.id} key={x.id}>
                    {x.name} · {x.currency}
                  </option>
                ))}
            </Select>
            <div className="align-end">
              <button className="secondary" disabled={a.busy || !newAccount}>
                {t("Issue virtual card", "Virtuelle Karte erstellen")} ＋
              </button>
            </div>
          </form>
        </Panel>
      </DataState>
    </>
  );
}
export function MandatesPage() {
  const { t, lang } = useL(),
    r = useData<Mandate[]>("/api/mandates"),
    accounts = useData<Account[]>("/api/accounts"),
    a = useAction(),
    [show, setShow] = useState(false),
    [selected, setSelected] = useState(""),
    [accountId, setAccount] = useState(""),
    [name, setName] = useState(""),
    [iban, setIban] = useState(""),
    [amount, setAmount] = useState(""),
    [reference, setReference] = useState(""),
    [consent, setConsent] = useState(false),
    [cancel, setCancel] = useState(false);
  const m = r.data?.find((m) => m.id === selected);
  useEffect(() => {
    if (!accountId)
      setAccount(
        accounts.data?.find((a) => a.currency === "EUR" && a.type !== "savings")
          ?.id || "",
      );
  }, [accounts.data, accountId]);
  return (
    <>
      <Intro
        title={t("Direct debits", "Lastschriften")}
        subtitle={t(
          "Manage simulated SEPA Core direct debit mandates and collection history.",
          "Verwalten Sie simulierte SEPA-Basislastschriftmandate und Einzüge.",
        )}
        action={
          <button className="primary" onClick={() => setShow((v) => !v)}>
            {show
              ? t("Close form", "Formular schließen")
              : t("New mandate", "Neues Mandat")}{" "}
            ＋
          </button>
        }
      />
      <Feedback a={a} />
      {show && (
        <Panel
          title={t(
            "Create a direct debit mandate",
            "Lastschriftmandat erstellen",
          )}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              a.run(async () => {
                const m = await api<Mandate>("/api/mandates", "POST", {
                  accountId,
                  creditorName: name,
                  creditorIban: iban,
                  amountMinor: cents(amount),
                  reference,
                  consent,
                });
                setSelected(m.id);
                setShow(false);
                setConsent(false);
                setName("");
                setIban("");
                setAmount("");
                setReference("");
                r.reload();
              });
            }}
          >
            <div className="form-grid">
              <Select
                id="mandate-account"
                label={t("Debit account", "Belastungskonto")}
                value={accountId}
                required
                onChange={setAccount}
              >
                {accounts.data
                  ?.filter((x) => x.currency === "EUR" && x.type !== "savings")
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
              </Select>
              <Field
                id="mandate-creditor"
                label={t("Creditor name", "Gläubigername")}
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <Field
                id="mandate-iban"
                label={t("Synthetic creditor IBAN", "Fiktive Gläubiger-IBAN")}
                placeholder="DE88 0000 0000 0000 0011 01"
                required
                value={iban}
                onChange={(e) => setIban(e.target.value)}
              />
              <Field
                id="mandate-amount"
                label={t("Collection amount (EUR)", "Einzugsbetrag (EUR)")}
                required
                type="number"
                min=".01"
                step=".01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
              <div className="span-two">
                <Field
                  id="mandate-reference"
                  label={t("Reference", "Verwendungszweck")}
                  required
                  maxLength={140}
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                />
              </div>
            </div>
            <label className="check-line">
              <input
                type="checkbox"
                required
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
              />
              {t(
                "I authorize this fictional mandate for simulation purposes.",
                "Ich erteile dieses fiktive Mandat ausschließlich zur Simulation.",
              )}
            </label>
            <button className="primary" disabled={a.busy || !consent}>
              {t("Create mandate", "Mandat erstellen")}
            </button>
          </form>
        </Panel>
      )}
      <DataState {...r} onRetry={r.reload}>
        <Panel title={t("Your mandates", "Ihre Mandate")}>
          {r.data?.length ? (
            <div className="table-wrap" tabIndex={0} role="region" aria-label={t("Scrollable table", "Scrollbare Tabelle")}>
              <table>
                <thead>
                  <tr>
                    <th>{t("Creditor", "Gläubiger")}</th>
                    <th>{t("Amount", "Betrag")}</th>
                    <th>{t("Last collection", "Letzter Einzug")}</th>
                    <th>{t("Status", "Status")}</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {r.data.map((m) => (
                    <tr key={m.id}>
                      <td>
                        <b>{m.creditorName}</b>
                        <small>{m.reference}</small>
                      </td>
                      <td>{money(m.amountMinor, "EUR", lang)}</td>
                      <td>{m.lastCollectionDate || "—"}</td>
                      <td>
                        <State value={m.status} />
                      </td>
                      <td>
                        <button
                          className="text-button"
                          onClick={() => {
                            setSelected(m.id);
                            setCancel(false);
                          }}
                        >
                          {t("Details", "Details")} ›
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty
              text={t(
                "No direct debit mandates yet.",
                "Noch keine Lastschriftmandate.",
              )}
            />
          )}
        </Panel>
        {m && (
          <Panel
            title={m.creditorName}
            action={
              <button className="secondary" onClick={() => setSelected("")}>
                {t("Close", "Schließen")}
              </button>
            }
          >
            <Row label={t("Mandate ID", "Mandatsreferenz")}>
              <span className="mono">{m.id}</span>
            </Row>
            <Row label="IBAN">
              <span className="mono">{m.creditorIban}</span>
            </Row>
            <Row label={t("Signed on", "Unterzeichnet am")}>
              {m.signedOn || "—"}
            </Row>
            <Row label={t("Status", "Status")}>
              <State value={m.status} />
            </Row>
            {m.status === "pending" && (
              <VerifyBox path={"/api/mandates/" + m.id} onDone={r.reload} />
            )}{" "}
            {m.status !== "cancelled" && (
              <div className="form-actions">
                {cancel ? (
                  <>
                    <button
                      className="danger"
                      disabled={a.busy}
                      onClick={() =>
                        a.run(async () => {
                          await api(
                            "/api/mandates/" + m.id + "/cancel",
                            "POST",
                          );
                          r.reload();
                          setCancel(false);
                        })
                      }
                    >
                      {t("Confirm cancellation", "Widerruf bestätigen")}
                    </button>
                    <button
                      className="secondary"
                      onClick={() => setCancel(false)}
                    >
                      {t("Keep mandate", "Mandat behalten")}
                    </button>
                  </>
                ) : (
                  <button className="secondary" onClick={() => setCancel(true)}>
                    {t("Cancel mandate", "Mandat widerrufen")}
                  </button>
                )}
              </div>
            )}
          </Panel>
        )}
      </DataState>
    </>
  );
}
export function DisputesPage() {
  const { t, lang } = useL(),
    r = useData<Dispute[]>("/api/disputes"),
    tx = useData<TxPage>("/api/transactions?category=card&pageSize=100"),
    a = useAction(),
    [show, setShow] = useState(false),
    [transactionId, setTx] = useState(""),
    [reason, setReason] = useState("unrecognized"),
    [description, setDesc] = useState("");
  const eligible =
    tx.data?.items.filter(
      (x) => !r.data?.some((d) => d.transactionId === x.id),
    ) || [];
  return (
    <>
      <Intro
        title={t("Card disputes", "Kartenreklamationen")}
        subtitle={t(
          "Report disputed card purchases and monitor their resolution.",
          "Melden Sie beanstandete Kartenzahlungen und verfolgen Sie die Bearbeitung.",
        )}
        action={
          <button className="primary" onClick={() => setShow((v) => !v)}>
            {t("New dispute", "Neue Reklamation")} ＋
          </button>
        }
      />
      <Feedback a={a} />
      {show && (
        <Panel
          title={t(
            "Dispute a booked card purchase",
            "Gebuchte Kartenzahlung reklamieren",
          )}
        >
          <DataState {...tx} onRetry={tx.reload}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                a.run(async () => {
                  await api("/api/disputes", "POST", {
                    transactionId,
                    reason,
                    description,
                  });
                  setShow(false);
                  setTx("");
                  setDesc("");
                  r.reload();
                  a.setMessage(
                    t(
                      "Dispute submitted to operations.",
                      "Reklamation zur Prüfung eingereicht.",
                    ),
                  );
                });
              }}
            >
              <Select
                id="dispute-transaction"
                label={t("Transaction", "Umsatz")}
                required
                value={transactionId}
                onChange={setTx}
              >
                <option value="">
                  {t("Select transaction", "Umsatz wählen")}
                </option>
                {eligible.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.description} · {money(x.amountMinor, x.currency, lang)} ·{" "}
                    {x.date}
                  </option>
                ))}
              </Select>
              {!eligible.length && (
                <p className="footnote">
                  {t(
                    "Make a simulated card purchase first.",
                    "Simulieren Sie zuerst eine Kartenzahlung.",
                  )}{" "}
                  <Link to="/cards" className="inline-link">
                    {t("Cards", "Karten")} ↗
                  </Link>
                </p>
              )}
              <Select
                id="dispute-reason"
                label={t("Reason", "Grund")}
                value={reason}
                onChange={setReason}
              >
                <option value="unrecognized">
                  {t("Unrecognized transaction", "Unbekannter Umsatz")}
                </option>
                <option value="duplicate">
                  {t("Duplicate charge", "Doppelte Belastung")}
                </option>
                <option value="incorrect_amount">
                  {t("Incorrect amount", "Falscher Betrag")}
                </option>
                <option value="service_issue">
                  {t("Service issue", "Leistungsproblem")}
                </option>
              </Select>
              <div className="field">
                <label htmlFor="dispute-description">
                  {t("Description", "Beschreibung")}
                </label>
                <textarea
                  id="dispute-description"
                  required
                  minLength={5}
                  maxLength={500}
                  rows={4}
                  value={description}
                  onChange={(e) => setDesc(e.target.value)}
                />
              </div>
              <button className="primary" disabled={a.busy || !transactionId}>
                {t("Submit dispute", "Reklamation einreichen")}
              </button>
            </form>
          </DataState>
        </Panel>
      )}
      <DataState {...r} onRetry={r.reload}>
        <Panel title={t("Your cases", "Ihre Fälle")}>
          {r.data?.length ? (
            r.data.map((d) => (
              <article key={d.id} className="case-row">
                <div>
                  <State value={d.status} />
                  <h3>{d.description}</h3>
                  <small className="muted">
                    {date(d.createdAt, lang)} · {d.id}
                  </small>
                  {d.resolution && <p>{d.resolution}</p>}
                </div>
                <b>{money(d.amountMinor, d.currency, lang)}</b>
              </article>
            ))
          ) : (
            <Empty
              text={t(
                "No disputes submitted.",
                "Keine Reklamationen eingereicht.",
              )}
            />
          )}
        </Panel>
      </DataState>
    </>
  );
}
type OpsSummary = {
  payments: number;
  review: number;
  queued: number;
  scheduled: number;
  settled: number;
  cancellations: number;
  messages: number;
  disputes: number;
  customerReviews: number;
};
type Reconciliation = {
  balanced: boolean;
  accounts: {
    accountId: string;
    name: string;
    currency: string;
    balanceMinor: number;
    availableMinor: number;
    expectedBalance: number;
    expectedAvailable: number;
    reservedMinor: number;
    differenceMinor: number;
    availableDifferenceMinor: number;
  }[];
  journalCount: number;
  journalIssues: string[];
  unlinkedTransactions: string[];
  journal: {
    id: string;
    reference: string;
    kind: string;
    currency: string;
    createdAt: string;
    entries: {
      accountId: string;
      amountMinor: number;
      transactionId?: string;
    }[];
  }[];
};
function Reconcile() {
  const { t, lang } = useL(),
    r = useData<Reconciliation>("/api/ops/reconciliation");
  return (
    <DataState {...r} onRetry={r.reload}>
      {r.data && (
        <>
          <Panel
            title={t("Account reconciliation", "Kontenabstimmung")}
            action={
              <button className="secondary" onClick={r.reload}>
                {t("Refresh", "Aktualisieren")} ↻
              </button>
            }
          >
            <div
              className={"notice " + (r.data.balanced ? "success" : "error")}
              role="status"
              data-testid="reconciliation-status"
            >
              {r.data.balanced
                ? t(
                    "All accounts and journal entries reconcile.",
                    "Alle Konten und Journalbuchungen sind abgestimmt.",
                  )
                : t(
                    "Reconciliation differences detected.",
                    "Abstimmungsdifferenzen erkannt.",
                  )}
            </div>
            <div className="metric-grid three">
              <Metric
                label={t("Accounts", "Konten")}
                value={r.data.accounts.length}
              />
              <Metric
                label={t("Journal batches", "Journalbuchungen")}
                value={r.data.journalCount}
              />
              <Metric
                label={t("Exceptions", "Abweichungen")}
                value={
                  r.data.accounts.filter(
                    (a) => a.differenceMinor || a.availableDifferenceMinor,
                  ).length +
                  r.data.journalIssues.length +
                  r.data.unlinkedTransactions.length
                }
              />
            </div>
            <div className="table-wrap" tabIndex={0} role="region" aria-label={t("Scrollable table", "Scrollbare Tabelle")}>
              <table>
                <thead>
                  <tr>
                    <th>{t("Account", "Konto")}</th>
                    <th>{t("Booked", "Gebucht")}</th>
                    <th>{t("Expected", "Erwartet")}</th>
                    <th>{t("Reserved", "Reserviert")}</th>
                    <th>{t("Available", "Verfügbar")}</th>
                    <th>
                      {t(
                        "Booked / available diff.",
                        "Saldo- / Verfügbarkeitsdiff.",
                      )}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {r.data.accounts.map((a) => (
                    <tr key={a.accountId}>
                      <td>
                        <b>{a.name}</b>
                        <small>{a.accountId}</small>
                      </td>
                      <td>{money(a.balanceMinor, a.currency, lang)}</td>
                      <td>{money(a.expectedBalance, a.currency, lang)}</td>
                      <td>{money(a.reservedMinor, a.currency, lang)}</td>
                      <td>{money(a.availableMinor, a.currency, lang)}</td>
                      <td>
                        <span
                          className={
                            "status " +
                            (a.differenceMinor || a.availableDifferenceMinor
                              ? "state-negative"
                              : "")
                          }
                        >
                          {money(a.differenceMinor, a.currency, lang)} /{" "}
                          {money(a.availableDifferenceMinor, a.currency, lang)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!r.data.balanced && (
              <ErrorBox
                error={[
                  ...r.data.journalIssues,
                  ...r.data.unlinkedTransactions,
                ].join(", ")}
              />
            )}
          </Panel>
          <Panel title={t("Recent journal entries", "Letzte Journalbuchungen")}>
            {r.data.journal.length ? (
              r.data.journal.map((j) => (
                <details key={j.id} className="journal-entry">
                  <summary>
                    <span>
                      <b>{j.kind.replaceAll("_", " ")}</b>
                      <small>{j.reference}</small>
                    </span>
                    <span className="status">
                      {j.currency} · {t("Balanced", "Ausgeglichen")}
                    </span>
                  </summary>
                  {j.entries.map((e, i) => (
                    <Row key={i} label={e.accountId}>
                      {money(e.amountMinor, j.currency, lang)}
                    </Row>
                  ))}
                </details>
              ))
            ) : (
              <Empty
                text={t(
                  "No new journal entries yet.",
                  "Noch keine neuen Journalbuchungen.",
                )}
              />
            )}
          </Panel>
        </>
      )}
    </DataState>
  );
}
function OpsMandates({ onChanged }: { onChanged: () => void }) {
  const { t, lang } = useL(),
    r = useData<Mandate[]>("/api/ops/mandates"),
    a = useAction();
  return (
    <Panel title={t("Direct debit collections", "Lastschrifteinzüge")}>
      <Feedback a={a} />
      <DataState {...r} onRetry={r.reload}>
        {r.data?.length ? (
          <div className="table-wrap" tabIndex={0} role="region" aria-label={t("Scrollable table", "Scrollbare Tabelle")}>
            <table>
              <thead>
                <tr>
                  <th>{t("Creditor", "Gläubiger")}</th>
                  <th>{t("Mandate", "Mandat")}</th>
                  <th>{t("Amount", "Betrag")}</th>
                  <th>{t("Status", "Status")}</th>
                  <th>{t("Last collection", "Letzter Einzug")}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {r.data.map((m) => (
                  <tr key={m.id}>
                    <td>{m.creditorName}</td>
                    <td className="mono reference-cell">{m.id}</td>
                    <td>{money(m.amountMinor, "EUR", lang)}</td>
                    <td>
                      <State value={m.status} />
                    </td>
                    <td>{m.lastCollectionDate || "—"}</td>
                    <td>
                      <button
                        className="secondary"
                        disabled={
                          a.busy ||
                          m.status !== "active" ||
                          m.lastCollectionDate === today()
                        }
                        onClick={() =>
                          a.run(async () => {
                            const p = await api<Payment>(
                              "/api/ops/mandates/" + m.id + "/collect",
                              "POST",
                            );
                            a.setMessage(
                              t("Collection created: ", "Einzug erstellt: ") +
                                p.status,
                            );
                            r.reload();
                            onChanged();
                          })
                        }
                      >
                        {t("Collect", "Einziehen")}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            text={t(
              "No mandates to process.",
              "Keine Mandate zur Bearbeitung.",
            )}
          />
        )}
      </DataState>
    </Panel>
  );
}
function OpsDisputes({ onChanged }: { onChanged: () => void }) {
  const { t, lang } = useL(),
    r = useData<Dispute[]>("/api/ops/disputes"),
    a = useAction(),
    [selected, setSelected] = useState(""),
    [decision, setDecision] = useState("refund"),
    [note, setNote] = useState("");
  const current = r.data?.find((x) => x.id === selected);
  return (
    <>
      <Panel title={t("Dispute cases", "Reklamationsfälle")}>
        <Feedback a={a} />
        <DataState {...r} onRetry={r.reload}>
          {r.data?.length ? (
            r.data.map((d) => (
              <div className="case-row" key={d.id}>
                <div>
                  <State value={d.status} />
                  <h3>{d.description}</h3>
                  <p className="muted">
                    {d.customerId} · {d.reason} ·{" "}
                    {money(d.amountMinor, d.currency, lang)}
                  </p>
                  {d.resolution && <p>{d.resolution}</p>}
                </div>
                {d.status === "open" && (
                  <button
                    className="secondary"
                    onClick={() => {
                      setSelected(d.id);
                      setNote("");
                      setDecision("refund");
                    }}
                  >
                    {t("Review case", "Fall prüfen")} ›
                  </button>
                )}
              </div>
            ))
          ) : (
            <Empty text={t("No dispute cases.", "Keine Reklamationsfälle.")} />
          )}
        </DataState>
      </Panel>
      {current?.status === "open" && (
        <Panel title={t("Resolve case", "Fall abschließen")}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              a.run(async () => {
                await api(
                  "/api/ops/disputes/" + current.id + "/resolve",
                  "POST",
                  { decision, note },
                );
                setSelected("");
                r.reload();
                onChanged();
                a.setMessage(
                  t("Dispute resolved.", "Reklamation abgeschlossen."),
                );
              });
            }}
          >
            <Select
              id="dispute-decision"
              label={t("Decision", "Entscheidung")}
              value={decision}
              onChange={setDecision}
            >
              <option value="refund">
                {t("Refund purchase", "Zahlung erstatten")}
              </option>
              <option value="decline">
                {t("Decline dispute", "Reklamation ablehnen")}
              </option>
            </Select>
            <Field
              id="dispute-note"
              label={t("Resolution note", "Bearbeitungsnotiz")}
              minLength={3}
              maxLength={250}
              required
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <button className="primary" disabled={a.busy}>
              {t("Resolve case", "Fall abschließen")}
            </button>
          </form>
        </Panel>
      )}
    </>
  );
}
function AuditLog() {
  const { t, lang } = useL(),
    [q, setQ] = useState(""),
    r = useData<
      {
        id: string;
        type: string;
        actorId: string;
        entityId?: string;
        createdAt: string;
        note?: string;
      }[]
    >("/api/ops/audit?q=" + encodeURIComponent(q));
  return (
    <Panel
      title={t("Audit trail", "Prüfprotokoll")}
      action={
        <button className="secondary" onClick={r.reload}>
          {t("Refresh", "Aktualisieren")}
        </button>
      }
    >
      <Field
        id="audit-search"
        label={t("Search events", "Ereignisse suchen")}
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <DataState {...r} onRetry={r.reload}>
        {r.data?.length ? (
          <div className="table-wrap" tabIndex={0} role="region" aria-label={t("Scrollable table", "Scrollbare Tabelle")}>
            <table>
              <thead>
                <tr>
                  <th>{t("Event", "Ereignis")}</th>
                  <th>{t("Actor", "Bearbeiter")}</th>
                  <th>{t("Entity", "Objekt")}</th>
                  <th>{t("Time", "Zeit")}</th>
                </tr>
              </thead>
              <tbody>
                {r.data.map((x) => (
                  <tr key={x.id}>
                    <td>
                      <b>{x.type}</b>
                      {x.note && <small>{x.note}</small>}
                    </td>
                    <td>{x.actorId || "—"}</td>
                    <td className="mono reference-cell">{x.entityId || "—"}</td>
                    <td>
                      {new Date(x.createdAt).toLocaleString(
                        lang === "de" ? "de-DE" : "en-GB",
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            text={t("No matching events.", "Keine passenden Ereignisse.")}
          />
        )}
      </DataState>
    </Panel>
  );
}
export function OperationsPage() {
  const { t } = useL(),
    summary = useData<OpsSummary>("/api/ops/summary"),
    r = useData<Payment[]>("/api/ops/payments"),
    a = useAction(),
    [tab, setTab] = useState("queue"),
    [filter, setFilter] = useState("work"),
    [search, setSearch] = useState(""),
    [selected, setSelected] = useState(""),
    [asOf, setAsOf] = useState(today),
    [page, setPage] = useState(1);
  const items = (r.data || []).filter(
      (p) =>
        (filter === "all" ||
          (filter === "work" && ["queued", "review"].includes(p.status)) ||
          (filter === "cancellations" && p.cancellationPending) ||
          p.status === filter) &&
        (!search ||
          (
            p.creditorName +
            " " +
            p.debtorName +
            " " +
            p.reference +
            " " +
            p.endToEndId
          )
            .toLowerCase()
            .includes(search.toLowerCase())),
    ),
    pageCount = Math.max(1, Math.ceil(items.length / 8));
  const refresh = () => {
    summary.reload();
    r.reload();
  };
  return (
    <>
      <Intro
        eyebrow={t("STAFF WORKSPACE", "MITARBEITERBEREICH")}
        title={t("Payment operations", "Zahlungsverkehr")}
        subtitle={t(
          "Review instructions, process simulated clearing, resolve cases and reconcile accounts.",
          "Prüfen Sie Aufträge, simulieren Sie die Verrechnung und stimmen Sie Konten ab.",
        )}
        action={
          <Link className="primary" to="/payment-messages">
            {t("Message explorer", "Nachrichten-Explorer")} ↗
          </Link>
        }
      />
      <DataState {...summary} onRetry={summary.reload}>
        {summary.data && (
          <div className="metric-grid">
            <Metric
              label={t("Awaiting approval", "Freigabe ausstehend")}
              value={summary.data.review}
            />
            <Metric
              label={t("Clearing queue", "Verrechnungswarteschlange")}
              value={summary.data.queued}
            />
            <Metric
              label={t("Cancellation requests", "Stornoanfragen")}
              value={summary.data.cancellations}
            />
            <Metric
              label={t("Open disputes", "Offene Reklamationen")}
              value={summary.data.disputes}
            />
          </div>
        )}
      </DataState>
      <Tabs
        value={tab}
        onChange={(v) => {
          setTab(v);
          setSelected("");
        }}
        items={[
          ["queue", t("Payment queue", "Zahlungsaufträge")],
          ["schedule", t("Scheduled run", "Terminlauf")],
          ["mandates", t("Direct debit", "Lastschrift")],
          ["disputes", t("Disputes", "Reklamationen")],
          ["reconcile", t("Reconciliation", "Abstimmung")],
          ["audit", t("Audit trail", "Prüfprotokoll")],
        ]}
      />
      <Feedback a={a} />
      {tab === "queue" && (
        <>
          <Panel
            title={t("Processing queue", "Verarbeitungswarteschlange")}
            action={
              <button className="secondary" onClick={refresh}>
                {t("Refresh", "Aktualisieren")} ↻
              </button>
            }
          >
            <div className="form-grid">
              <Select
                id="ops-filter"
                label={t("Status filter", "Statusfilter")}
                value={filter}
                onChange={(v) => {
                  setFilter(v);
                  setPage(1);
                }}
              >
                {[
                  ["work", t("Action required", "Aktion erforderlich")],
                  ["all", t("All", "Alle")],
                  [
                    "cancellations",
                    t("Cancellation requested", "Storno angefragt"),
                  ],
                  ["review", t("Review", "Prüfung")],
                  ["queued", t("In clearing", "In Verrechnung")],
                  ["settled", t("Settled", "Gebucht")],
                  ["scheduled", t("Scheduled", "Geplant")],
                  ["returned", t("Returned", "Zurückgegeben")],
                  ["rejected", t("Rejected", "Abgelehnt")],
                ].map(([v, l]) => (
                  <option value={v} key={v}>
                    {l}
                  </option>
                ))}
              </Select>
              <Field
                id="ops-search"
                label={t("Search payment", "Zahlung suchen")}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <DataState {...r} onRetry={r.reload}>
              <PaymentTable
                items={items.slice((page - 1) * 8, page * 8)}
                open={(p) => setSelected(p.id)}
                staff
              />
              <div className="pagination">
                <button
                  className="secondary"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  {t("Previous", "Zurück")}
                </button>
                <span>
                  {page} / {pageCount} · {items.length}
                </span>
                <button
                  className="secondary"
                  disabled={page >= pageCount}
                  onClick={() => setPage((p) => p + 1)}
                >
                  {t("Next", "Weiter")}
                </button>
              </div>
            </DataState>
          </Panel>
          {selected && (
            <div className="selected-workspace">
              <button className="secondary" onClick={() => setSelected("")}>
                {t("Close payment details", "Zahlungsdetails schließen")}
              </button>
              <PaymentDetails
                key={selected}
                id={selected}
                staff
                onChanged={refresh}
              />
            </div>
          )}
        </>
      )}
      {tab === "schedule" && (
        <Panel
          title={t("Run scheduled instructions", "Terminaufträge ausführen")}
        >
          <p className="muted">
            {t(
              "Advance the simulation for due payments and standing orders. Each occurrence is created once; settlement is handled from the payment queue.",
              "Führen Sie fällige Aufträge und Daueraufträge aus. Jede Ausführung wird einmal erstellt; die Buchung erfolgt in den Zahlungsaufträgen.",
            )}
          </p>
          <form
            className="form-actions"
            onSubmit={(e) => {
              e.preventDefault();
              a.run(async () => {
                const result = await api<{ processed: number }>(
                  "/api/ops/run-due",
                  "POST",
                  { asOf },
                );
                a.setMessage(
                  result.processed +
                    " " +
                    t(
                      "due payment(s) processed.",
                      "fällige Zahlungen verarbeitet.",
                    ),
                );
                refresh();
              });
            }}
          >
            <Field
              id="schedule-date"
              label={t("Simulation date", "Simulationsdatum")}
              type="date"
              required
              min={today()}
              value={asOf}
              onChange={(e) => setAsOf(e.target.value)}
            />
            <button className="primary" disabled={a.busy}>
              {t("Run due payments", "Fällige Zahlungen ausführen")} ↗
            </button>
          </form>
        </Panel>
      )}
      {tab === "mandates" && <OpsMandates onChanged={refresh} />}
      {tab === "disputes" && <OpsDisputes onChanged={refresh} />}
      {tab === "reconcile" && <Reconcile />}
      {tab === "audit" && <AuditLog />}
    </>
  );
}
export function MessageExplorer() {
  const { t } = useL(),
    [q, setQ] = useState(""),
    [type, setType] = useState(""),
    [page, setPage] = useState(1),
    [selected, setSelected] = useState(""),
    r = useData<{
      items: Message[];
      total: number;
      page: number;
      pageSize: number;
    }>(
      "/api/ops/messages?" +
        new URLSearchParams({ q, type, page: String(page), pageSize: "10" }),
    ),
    pages = Math.max(1, Math.ceil((r.data?.total || 0) / 10));
  return (
    <>
      <Intro
        eyebrow="ISO 20022"
        title={t("Message explorer", "Nachrichten-Explorer")}
        subtitle={t(
          "Inspect correlated payment instructions, statuses, returns and notifications.",
          "Prüfen Sie korrelierte Zahlungsaufträge, Status, Rückgaben und Benachrichtigungen.",
        )}
      />
      <Panel
        title={t("Message stream", "Nachrichtenstrom")}
        action={
          <button className="secondary" onClick={r.reload}>
            {t("Refresh", "Aktualisieren")} ↻
          </button>
        }
      >
        <div className="form-grid">
          <Field
            id="message-reference"
            label={t(
              "Search by message or payment reference",
              "Nachrichten- oder Zahlungsreferenz suchen",
            )}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
          <Select
            id="message-type"
            label={t("Message type", "Nachrichtentyp")}
            value={type}
            onChange={(v) => {
              setType(v);
              setPage(1);
            }}
          >
            <option value="">{t("All types", "Alle Typen")}</option>
            {[
              "pain.001",
              "pain.002",
              "pacs.008",
              "pacs.002",
              "pacs.004",
              "pain.008",
              "pacs.003",
              "camt.054",
              "camt.056",
              "camt.029",
            ].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </Select>
        </div>
        <DataState {...r} onRetry={r.reload}>
          <MessageTable
            items={r.data?.items || []}
            onSelect={(m) => setSelected(m.id)}
            selected={selected}
          />
          <div className="pagination">
            <button
              className="secondary"
              onClick={() => setPage((p) => p - 1)}
              disabled={page <= 1}
            >
              {t("Previous", "Zurück")}
            </button>
            <span>
              {page} / {pages} · {r.data?.total || 0}{" "}
              {t("messages", "Nachrichten")}
            </span>
            <button
              className="secondary"
              onClick={() => setPage((p) => p + 1)}
              disabled={page >= pages}
            >
              {t("Next", "Weiter")}
            </button>
          </div>
        </DataState>
      </Panel>
      {selected && (
        <XMLDetail
          key={selected}
          id={selected}
          onClose={() => setSelected("")}
        />
      )}
    </>
  );
}
export function CustomerReviews() {
  const { t } = useL(),
    { user } = useAuth(),
    r = useData<Customer[]>("/api/ops/customers"),
    a = useAction(),
    [search, setSearch] = useState(""),
    [selected, setSelected] = useState(""),
    [decision, setDecision] = useState("reviewed"),
    [risk, setRisk] = useState("standard"),
    [note, setNote] = useState("");
  const c = r.data?.find((x) => x.id === selected);
  return (
    <>
      <Intro
        title={t("Customer reviews", "Kundenprüfung")}
        subtitle={t(
          "Review fictional customer profiles and record demo risk decisions.",
          "Prüfen Sie fiktive Kundenprofile und dokumentieren Sie Demo-Risikoentscheidungen.",
        )}
      />
      <Feedback a={a} />
      <Panel title={t("Customer directory", "Kundenverzeichnis")}>
        <Field
          id="customer-search"
          label={t("Search customer", "Kunde suchen")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <DataState {...r} onRetry={r.reload}>
          <div className="table-wrap" tabIndex={0} role="region" aria-label={t("Scrollable table", "Scrollbare Tabelle")}>
            <table>
              <thead>
                <tr>
                  <th>{t("Customer", "Kunde")}</th>
                  <th>{t("Market", "Markt")}</th>
                  <th>{t("Type", "Typ")}</th>
                  <th>{t("Review status", "Prüfstatus")}</th>
                  <th>{t("Risk", "Risiko")}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {r.data
                  ?.filter((x) =>
                    (x.name + " " + x.id + " " + x.email)
                      .toLowerCase()
                      .includes(search.toLowerCase()),
                  )
                  .map((x) => (
                    <tr key={x.id}>
                      <td>
                        <b>{x.name}</b>
                        <small>{x.id}</small>
                      </td>
                      <td>{x.country}</td>
                      <td>{x.customerType}</td>
                      <td>
                        <State value={x.review?.status || "pending"} />
                      </td>
                      <td>{x.review?.risk || "—"}</td>
                      <td>
                        <button
                          className="secondary"
                          onClick={() => {
                            setSelected(x.id);
                            setNote(x.review?.note || "");
                            setRisk(x.review?.risk || "standard");
                            setDecision("reviewed");
                          }}
                        >
                          {t("Review", "Prüfen")} ›
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </DataState>
      </Panel>
      {c && (
        <Panel
          title={c.name}
          action={
            <button className="secondary" onClick={() => setSelected("")}>
              {t("Close", "Schließen")}
            </button>
          }
        >
          <Row label={t("Synthetic email", "Fiktive E-Mail")}>{c.email}</Row>
          <Row label={t("Current status", "Aktueller Status")}>
            <State value={c.review?.status || "pending"} />
          </Row>
          <form
            className="top-space"
            onSubmit={(e) => {
              e.preventDefault();
              a.run(async () => {
                await api("/api/ops/customers/" + c.id + "/review", "POST", {
                  decision,
                  risk,
                  note,
                });
                r.reload();
                a.setMessage(t("Review saved.", "Prüfung gespeichert."));
              });
            }}
          >
            <div className="form-grid">
              <Select
                id="review-decision"
                label={t("Decision", "Entscheidung")}
                value={decision}
                onChange={setDecision}
              >
                <option value="reviewed">
                  {t("Mark reviewed", "Als geprüft markieren")}
                </option>
                {user?.role === "admin" && (
                  <>
                    <option value="approved">
                      {t("Approve", "Freigeben")}
                    </option>
                    <option value="rejected">{t("Reject", "Ablehnen")}</option>
                  </>
                )}
              </Select>
              <Select
                id="review-risk"
                label={t("Risk rating", "Risikoeinstufung")}
                value={risk}
                onChange={setRisk}
              >
                <option value="standard">{t("Standard", "Standard")}</option>
                <option value="elevated">{t("Elevated", "Erhöht")}</option>
              </Select>
              <div className="span-two">
                <Field
                  id="review-note"
                  label={t("Review note", "Prüfnotiz")}
                  required
                  minLength={3}
                  maxLength={250}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
            </div>
            <button className="primary top-space" disabled={a.busy}>
              {t("Save review", "Prüfung speichern")}
            </button>
          </form>
          <p className="footnote">
            {t(
              "Demo review only, not real identity or regulatory KYC validation.",
              "Nur Demo-Prüfung, keine echte Identitäts- oder regulatorische KYC-Prüfung.",
            )}
          </p>
        </Panel>
      )}
    </>
  );
}
