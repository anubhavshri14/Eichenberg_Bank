import React, { useState } from "react";
import { api, download, type Account } from "./api";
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
  Success,
  ErrorBox,
} from "./ui";
import { Select, Row, Tabs, Metric, useAction, Feedback } from "./banking-ui";
import { AccountSelect, actionKey, cents, day, eur } from "./corporate-ui";
type Goal = {
  id: string;
  name: string;
  accountId: string;
  balanceMinor: number;
  targetMinor: number;
  status: string;
  history: { direction: string; amountMinor: number; at: string }[];
};
type Deposit = {
  id: string;
  accountId: string;
  principalMinor: number;
  months: number;
  rateBps: number;
  interestMinor: number;
  maturityMinor: number;
  maturityDate: string;
  status: string;
  paidMinor?: number;
};
type Installment = {
  number: number;
  dueDate: string;
  principalMinor: number;
  interestMinor: number;
  amountMinor: number;
  remainingMinor: number;
  status: string;
};
type Loan = {
  id: string;
  customerId: string;
  accountId: string;
  principalMinor: number;
  months: number;
  rateBps: number;
  installmentMinor: number;
  totalInterestMinor: number;
  totalRepaymentMinor: number;
  outstandingMinor: number;
  purpose: string;
  status: string;
  incomeMinor: number;
  expensesMinor: number;
  affordabilityFlag: string;
  schedule: Installment[];
  history: { status: string; at: string; note?: string }[];
};
type Instrument = {
  id: string;
  name: string;
  type: string;
  priceMinor: number;
  currency: string;
  risk: string;
};
type Position = {
  id: string;
  accountId: string;
  instrumentId: string;
  instrument: Instrument;
  units: number;
  costMinor: number;
  realizedMinor: number;
  valueMinor: number;
  unrealizedMinor: number;
};
type Trade = {
  id: string;
  instrumentId: string;
  side: string;
  units: number;
  priceMinor: number;
  totalMinor: number;
  realizedMinor: number;
  createdAt: string;
};
type Overview = {
  accounts: Account[];
  goals: Goal[];
  deposits: Deposit[];
  loans: Loan[];
  instruments: Instrument[];
  positions: Position[];
  trades: Trade[];
  rates: Record<string, number>;
  loanRates: Record<string, number>;
};
type DepositQuote = Pick<
  Deposit,
  | "accountId"
  | "principalMinor"
  | "months"
  | "rateBps"
  | "interestMinor"
  | "maturityMinor"
  | "maturityDate"
>;
type LoanQuote = Pick<
  Loan,
  | "accountId"
  | "principalMinor"
  | "months"
  | "rateBps"
  | "installmentMinor"
  | "totalInterestMinor"
  | "totalRepaymentMinor"
  | "schedule"
>;
type TradeQuote = {
  accountId: string;
  instrumentId: string;
  instrument: Instrument;
  side: string;
  units: number;
  priceMinor: number;
  totalMinor: number;
};
const pct = (n: number) => (n / 100).toFixed(2) + "%";
function PStatus({ value }: { value: string }) {
  const { t } = useL();
  const labels: Record<string, [string, string]> = {
    active: ["Active", "Aktiv"],
    closed: ["Closed", "Geschlossen"],
    closed_early: ["Closed early", "Vorzeitig beendet"],
    matured: ["Matured", "Fällig ausgezahlt"],
    pending: ["Pending review", "Prüfung ausstehend"],
    approved: ["Approved", "Genehmigt"],
    declined: ["Declined", "Abgelehnt"],
    repaid: ["Repaid", "Getilgt"],
    due: ["Due", "Offen"],
    paid: ["Paid", "Bezahlt"],
  };
  return (
    <span
      className={
        "status " +
        (value === "declined"
          ? "negative"
          : ["pending", "due", "approved"].includes(value)
            ? "pending"
            : "")
      }
    >
      {labels[value] ? t(...labels[value]) : value}
    </span>
  );
}
function ProductNotice() {
  const { t } = useL();
  return (
    <div className="notice bank-info">
      {t(
        "Simulation only — fictional products, rates and investment prices. No real application, funds, financial advice or trading.",
        "Nur Simulation – fiktive Produkte, Zinssätze und Anlagepreise. Keine echten Anträge, Gelder, Finanzberatung oder Handelsgeschäfte.",
      )}
    </div>
  );
}
function Confirm({
  id,
  checked,
  setChecked,
  label,
}: {
  id: string;
  checked: boolean;
  setChecked: (v: boolean) => void;
  label: string;
}) {
  return (
    <label className="checkbox-line" htmlFor={id}>
      <input
        id={id}
        type="checkbox"
        required
        checked={checked}
        onChange={(e) => setChecked(e.target.checked)}
      />
      {label}
    </label>
  );
}
function GoalCard({ g, reload }: { g: Goal; reload: () => void }) {
  const { t, lang } = useL(),
    a = useAction(),
    [direction, setDirection] = useState("fund"),
    [amount, setAmount] = useState(""),
    [key, setKey] = useState(actionKey);
  const progress = Math.min(
    100,
    Math.round((g.balanceMinor / g.targetMinor) * 100),
  );
  return (
    <Panel title={g.name} action={<PStatus value={g.status} />}>
      <div className="goal-progress">
        <div>
          <strong>{money(g.balanceMinor, "EUR", lang)}</strong>
          <small>
            {t("of", "von")} {money(g.targetMinor, "EUR", lang)}
          </small>
        </div>
        <progress
          value={progress}
          max={100}
          aria-label={t("Goal progress", "Sparfortschritt")}
        />
        <span>
          {progress}% {t("of target", "des Ziels")}
        </span>
      </div>
      <Feedback a={a} />
      {g.status === "active" && (
        <>
          <form
            className="form-inline"
            onSubmit={(e) => {
              e.preventDefault();
              a.run(async () => {
                await api("/api/products/goals/" + g.id + "/move", "POST", {
                  direction,
                  amountMinor: cents(amount),
                  idempotencyKey: key,
                });
                setKey(actionKey());
                setAmount("");
                reload();
              });
            }}
          >
            <Select
              id={"goal-direction-" + g.id}
              label={t("Action", "Aktion")}
              value={direction}
              onChange={setDirection}
            >
              <option value="fund">{t("Add funds", "Einzahlen")}</option>
              <option value="withdraw">{t("Withdraw", "Auszahlen")}</option>
            </Select>
            <Field
              id={"goal-amount-" + g.id}
              label={t("Amount (EUR)", "Betrag (EUR)")}
              type="number"
              min=".01"
              step=".01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
            <button className="primary" disabled={a.busy}>
              {t("Confirm transfer", "Umbuchung bestätigen")}
            </button>
          </form>
          {!g.balanceMinor && (
            <button
              className="text-button"
              disabled={a.busy}
              onClick={() =>
                a.run(async () => {
                  await api("/api/products/goals/" + g.id + "/close", "POST", {
                    idempotencyKey: actionKey(),
                  });
                  reload();
                })
              }
            >
              {t("Close goal", "Sparziel schließen")}
            </button>
          )}
        </>
      )}
      {g.history.length > 0 && (
        <details>
          <summary>{t("Transfer history", "Umbuchungsverlauf")}</summary>
          {g.history
            .slice()
            .reverse()
            .map((h, i) => (
              <Row key={i} label={h.direction + " · " + date(h.at, lang)}>
                {money(h.amountMinor, "EUR", lang)}
              </Row>
            ))}
        </details>
      )}
    </Panel>
  );
}
function Goals({ data, reload }: { data: Overview; reload: () => void }) {
  const { t } = useL(),
    a = useAction(),
    [accountId, setAccount] = useState(data.accounts[0]?.id || ""),
    [name, setName] = useState(""),
    [target, setTarget] = useState(""),
    [key, setKey] = useState(actionKey);
  return (
    <div className="transfer-grid">
      <div className="vertical-stack">
        {data.goals.length ? (
          data.goals.map((g) => <GoalCard g={g} reload={reload} key={g.id} />)
        ) : (
          <Panel title={t("Savings goals", "Sparziele")}>
            <Empty
              text={t(
                "Create a goal and set money aside at your own pace.",
                "Erstellen Sie ein Ziel und sparen Sie in Ihrem eigenen Tempo.",
              )}
            />
          </Panel>
        )}
      </div>
      <Panel title={t("Create savings goal", "Sparziel erstellen")}>
        <form
          className="vertical-stack"
          onSubmit={(e) => {
            e.preventDefault();
            a.run(async () => {
              await api("/api/products/goals", "POST", {
                name,
                accountId,
                targetMinor: cents(target),
                idempotencyKey: key,
              });
              setKey(actionKey());
              setName("");
              setTarget("");
              reload();
            });
          }}
        >
          <Feedback a={a} />
          <AccountSelect
            accounts={data.accounts}
            value={accountId}
            onChange={setAccount}
            id="goal-account"
          />
          <Field
            id="goal-name"
            label={t("Goal name", "Zielname")}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={80}
          />
          <Field
            id="goal-target"
            label={t("Target (EUR)", "Sparziel (EUR)")}
            type="number"
            min=".01"
            step=".01"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            required
          />
          <button
            className="primary"
            disabled={a.busy}
            data-testid="create-goal"
          >
            {t("Create goal", "Sparziel erstellen")}
          </button>
        </form>
      </Panel>
    </div>
  );
}
function DepositCard({ d, reload }: { d: Deposit; reload: () => void }) {
  const { t, lang } = useL(),
    a = useAction(),
    [confirmed, setConfirmed] = useState(false),
    [closing, setClosing] = useState(false);
  return (
    <Panel
      title={t("Fixed term deposit", "Festgeld")}
      action={<PStatus value={d.status} />}
    >
      <div className="transfer-amount">
        <small>{t("Principal", "Einlage")}</small>
        <strong>{money(d.principalMinor, "EUR", lang)}</strong>
        <span>
          {d.months} {t("months", "Monate")} · {pct(d.rateBps)} p.a.
        </span>
      </div>
      <Row label={t("Maturity date", "Fälligkeit")}>
        {date(d.maturityDate, lang)}
      </Row>
      <Row label={t("Expected maturity payout", "Erwartete Auszahlung")}>
        {money(d.maturityMinor, "EUR", lang)}
      </Row>
      {d.paidMinor !== undefined && (
        <Row label={t("Actual payout", "Tatsächliche Auszahlung")}>
          {money(d.paidMinor, "EUR", lang)}
        </Row>
      )}
      <Feedback a={a} />
      {d.status === "active" && (
        <>
          {!closing ? (
            <button className="secondary" onClick={() => setClosing(true)}>
              {t("Close early", "Vorzeitig beenden")}
            </button>
          ) : (
            <form
              className="vertical-stack"
              onSubmit={(e) => {
                e.preventDefault();
                a.run(async () => {
                  await api(
                    "/api/products/deposits/" + d.id + "/close",
                    "POST",
                    { confirmed, idempotencyKey: actionKey() },
                  );
                  reload();
                });
              }}
            >
              <p className="notice bank-info">
                {t(
                  "Early closure returns principal only. All accrued demo interest is forfeited.",
                  "Bei vorzeitiger Beendigung wird nur die Einlage zurückgezahlt; Demo-Zinsen entfallen.",
                )}
              </p>
              <Confirm
                id={"early-" + d.id}
                checked={confirmed}
                setChecked={setConfirmed}
                label={t(
                  "I confirm early closure.",
                  "Ich bestätige die vorzeitige Beendigung.",
                )}
              />
              <button className="primary" disabled={!confirmed || a.busy}>
                {t("Confirm closure", "Beendigung bestätigen")}
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => setClosing(false)}
              >
                {t("Cancel", "Abbrechen")}
              </button>
            </form>
          )}
        </>
      )}
    </Panel>
  );
}
function Deposits({ data, reload }: { data: Overview; reload: () => void }) {
  const { t, lang } = useL(),
    a = useAction(),
    [accountId, setAccount] = useState(data.accounts[0]?.id || ""),
    [principal, setPrincipal] = useState(""),
    [months, setMonths] = useState("6"),
    [quote, setQuote] = useState<DepositQuote | null>(null),
    [confirmed, setConfirmed] = useState(false),
    [key, setKey] = useState(actionKey);
  const reset = () => {
    setQuote(null);
    setConfirmed(false);
  };
  return (
    <>
      <div className="transfer-grid">
        <Panel title={t("Open a fixed term deposit", "Festgeld eröffnen")}>
          <form
            className="vertical-stack"
            onSubmit={(e) => {
              e.preventDefault();
              a.run(async () => {
                setQuote(
                  await api("/api/products/deposits/quote", "POST", {
                    accountId,
                    principalMinor: cents(principal),
                    months: Number(months),
                  }),
                );
                setConfirmed(false);
              });
            }}
          >
            <Feedback a={a} />
            <AccountSelect
              accounts={data.accounts}
              value={accountId}
              onChange={(v) => {
                setAccount(v);
                reset();
              }}
              id="deposit-account"
            />
            <Field
              id="deposit-principal"
              label={t("Deposit amount (EUR)", "Einlage (EUR)")}
              type="number"
              min="100"
              max="100000"
              step=".01"
              value={principal}
              onChange={(e) => {
                setPrincipal(e.target.value);
                reset();
              }}
              required
            />
            <Select
              id="deposit-months"
              label={t("Term", "Laufzeit")}
              value={months}
              onChange={(v) => {
                setMonths(v);
                reset();
              }}
            >
              {Object.entries(data.rates).map(([m, r]) => (
                <option value={m} key={m}>
                  {m} {t("months", "Monate")} · {pct(r)} p.a.
                </option>
              ))}
            </Select>
            <button
              className="primary"
              disabled={a.busy}
              data-testid="quote-deposit"
            >
              {t("Calculate deposit", "Festgeld berechnen")}
            </button>
          </form>
        </Panel>
        <Panel title={t("Your deposit quote", "Ihr Festgeldangebot")}>
          {quote ? (
            <form
              className="vertical-stack"
              onSubmit={(e) => {
                e.preventDefault();
                a.run(async () => {
                  await api("/api/products/deposits", "POST", {
                    accountId: quote.accountId,
                    principalMinor: quote.principalMinor,
                    months: quote.months,
                    expectedRateBps: quote.rateBps,
                    confirmed,
                    idempotencyKey: key,
                  });
                  setKey(actionKey());
                  reload();
                });
              }}
            >
              <div className="transfer-amount">
                <small>
                  {t("Maturity payout", "Auszahlung bei Fälligkeit")}
                </small>
                <strong>{money(quote.maturityMinor, "EUR", lang)}</strong>
                <span>{pct(quote.rateBps)} p.a.</span>
              </div>
              <Row label={t("Principal", "Einlage")}>
                {money(quote.principalMinor, "EUR", lang)}
              </Row>
              <Row label={t("Simple demo interest", "Einfache Demo-Zinsen")}>
                {money(quote.interestMinor, "EUR", lang)}
              </Row>
              <Row label={t("Maturity", "Fälligkeit")}>
                {date(quote.maturityDate, lang)}
              </Row>
              <Confirm
                id="deposit-confirm"
                checked={confirmed}
                setChecked={setConfirmed}
                label={t(
                  "I understand that early closure forfeits interest.",
                  "Ich verstehe, dass vorzeitige Beendigung die Zinsen entfallen lässt.",
                )}
              />
              <button
                className="primary"
                disabled={!confirmed || a.busy}
                data-testid="open-deposit"
              >
                {t("Open deposit", "Festgeld eröffnen")}
              </button>
            </form>
          ) : (
            <Empty
              text={t(
                "Calculate a quote to see principal, interest and maturity.",
                "Berechnen Sie ein Angebot für Einlage, Zinsen und Fälligkeit.",
              )}
            />
          )}
        </Panel>
      </div>
      <div className="product-record-grid">
        {data.deposits.map((d) => (
          <DepositCard key={d.id} d={d} reload={reload} />
        ))}
      </div>
    </>
  );
}
function Schedule({ items }: { items: Installment[] }) {
  const { t, lang } = useL();
  return (
    <div
      className="table-wrap schedule-table"
      tabIndex={0}
      role="region"
      aria-label={t("Amortization schedule", "Tilgungsplan")}
    >
      <table className="bank-table">
        <thead>
          <tr>
            <th>#</th>
            <th>{t("Due date", "Fälligkeit")}</th>
            <th>{t("Principal", "Tilgung")}</th>
            <th>{t("Interest", "Zinsen")}</th>
            <th>{t("Payment", "Rate")}</th>
            <th>{t("Outstanding", "Restschuld")}</th>
            <th>{t("Status", "Status")}</th>
          </tr>
        </thead>
        <tbody>
          {items.map((x) => (
            <tr key={x.number}>
              <td>{x.number}</td>
              <td>{date(x.dueDate, lang)}</td>
              <td>{money(x.principalMinor, "EUR", lang)}</td>
              <td>{money(x.interestMinor, "EUR", lang)}</td>
              <td className="amount-cell">
                {money(x.amountMinor, "EUR", lang)}
              </td>
              <td>{money(x.remainingMinor, "EUR", lang)}</td>
              <td>
                <PStatus value={x.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function LoanCard({
  loan,
  reload,
  ops = false,
}: {
  loan: Loan;
  reload: () => void;
  ops?: boolean;
}) {
  const { t, lang } = useL(),
    a = useAction(),
    [note, setNote] = useState(""),
    [repay, setRepay] = useState(false),
    [key, setKey] = useState(actionKey),
    next = loan.schedule.find((x) => x.status === "due");
  const action = (name: string, b?: unknown) =>
    a.run(async () => {
      await api("/api/ops/products/loans/" + loan.id + "/" + name, "POST", b);
      reload();
    });
  return (
    <Panel title={loan.purpose} action={<PStatus value={loan.status} />}>
      <div className="metric-grid three">
        <Metric
          label={t("Loan amount", "Darlehensbetrag")}
          value={money(loan.principalMinor, "EUR", lang)}
        />
        <Metric
          label={t("Monthly installment", "Monatsrate")}
          value={money(loan.installmentMinor, "EUR", lang)}
        />
        <Metric
          label={t("Outstanding", "Restschuld")}
          value={money(loan.outstandingMinor, "EUR", lang)}
        />
      </div>
      <Row label={t("Term", "Laufzeit")}>
        {loan.months} {t("months", "Monate")} · {pct(loan.rateBps)} p.a.
      </Row>
      <Feedback a={a} />
      {ops && (
        <>
          <Row label={t("Customer ID", "Kunden-ID")}>{loan.customerId}</Row>
          <Row
            label={t(
              "Simulated monthly income / expenses",
              "Simulierte Einnahmen / Ausgaben",
            )}
          >
            {money(loan.incomeMinor, "EUR", lang)} /{" "}
            {money(loan.expensesMinor, "EUR", lang)}
          </Row>
          <Row
            label={t("Demo affordability flag", "Demo-Tragfähigkeitsprüfung")}
          >
            {loan.affordabilityFlag.replaceAll("_", " ")}
          </Row>
          {loan.status === "pending" && (
            <form
              className="vertical-stack"
              onSubmit={(e) => {
                e.preventDefault();
                action("decision", { decision: "approve", note });
              }}
            >
              <Field
                id={"loan-note-" + loan.id}
                label={t("Decision note", "Entscheidungsnotiz")}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                required
              />
              <div className="action-bar">
                <button
                  className="primary"
                  disabled={a.busy}
                  data-testid={"approve-loan-" + loan.id}
                >
                  {t("Approve", "Genehmigen")}
                </button>
                <button
                  type="button"
                  className="secondary"
                  disabled={a.busy || !note.trim()}
                  onClick={() =>
                    action("decision", { decision: "decline", note })
                  }
                >
                  {t("Decline", "Ablehnen")}
                </button>
              </div>
            </form>
          )}
          {loan.status === "approved" && (
            <button
              className="primary"
              disabled={a.busy}
              data-testid={"disburse-loan-" + loan.id}
              onClick={() => action("disburse")}
            >
              {t("Disburse loan", "Darlehen auszahlen")}
            </button>
          )}
        </>
      )}
      {!ops && loan.status === "active" && next && (
        <div className="approval-box">
          <Row label={t("Next installment", "Nächste Rate")}>
            {money(next.amountMinor, "EUR", lang)} · {date(next.dueDate, lang)}
          </Row>
          {repay ? (
            <div className="action-bar">
              <button
                className="primary"
                disabled={a.busy}
                onClick={() =>
                  a.run(async () => {
                    await api(
                      "/api/products/loans/" + loan.id + "/repay",
                      "POST",
                      { installmentNumber: next.number, idempotencyKey: key },
                    );
                    setKey(actionKey());
                    reload();
                  })
                }
              >
                {t("Confirm repayment", "Tilgung bestätigen")}
              </button>
              <button className="secondary" onClick={() => setRepay(false)}>
                {t("Cancel", "Abbrechen")}
              </button>
            </div>
          ) : (
            <button className="secondary" onClick={() => setRepay(true)}>
              {t("Pay next installment", "Nächste Rate bezahlen")}
            </button>
          )}
        </div>
      )}
      <details className="schedule-details">
        <summary>{t("Amortization schedule", "Tilgungsplan")}</summary>
        <Schedule items={loan.schedule} />
        {!ops && (
          <button
            className="secondary compact"
            onClick={() =>
              a.run(async () =>
                download(
                  "/api/products/loans/" + loan.id + "/schedule",
                  "loan-schedule.csv",
                ),
              )
            }
          >
            {t("Download schedule (CSV)", "Tilgungsplan herunterladen (CSV)")}
          </button>
        )}
      </details>
      {loan.history.length > 1 && (
        <details>
          <summary>{t("Application history", "Antragsverlauf")}</summary>
          {loan.history.map((h, i) => (
            <Row key={i} label={date(h.at, lang)}>
              <PStatus value={h.status} /> {h.note}
            </Row>
          ))}
        </details>
      )}
    </Panel>
  );
}
function Loans({ data, reload }: { data: Overview; reload: () => void }) {
  const { t, lang } = useL(),
    a = useAction(),
    [accountId, setAccount] = useState(data.accounts[0]?.id || ""),
    [principal, setPrincipal] = useState(""),
    [months, setMonths] = useState("24"),
    [purpose, setPurpose] = useState(""),
    [income, setIncome] = useState(""),
    [expenses, setExpenses] = useState(""),
    [confirmed, setConfirmed] = useState(false),
    [quote, setQuote] = useState<LoanQuote | null>(null),
    [key, setKey] = useState(actionKey);
  const reset = () => {
    setQuote(null);
    setConfirmed(false);
  };
  return (
    <>
      <div className="transfer-grid">
        <Panel title={t("Personal loan calculator", "Privatkredit-Rechner")}>
          <form
            className="vertical-stack"
            onSubmit={(e) => {
              e.preventDefault();
              a.run(async () => {
                setQuote(
                  await api("/api/products/loans/quote", "POST", {
                    accountId,
                    principalMinor: cents(principal),
                    months: Number(months),
                  }),
                );
                setConfirmed(false);
              });
            }}
          >
            <Feedback a={a} />
            <AccountSelect
              accounts={data.accounts}
              value={accountId}
              onChange={(v) => {
                setAccount(v);
                reset();
              }}
              id="loan-account"
            />
            <Field
              id="loan-principal"
              label={t("Loan amount (EUR)", "Darlehensbetrag (EUR)")}
              type="number"
              min="1000"
              max="50000"
              step=".01"
              required
              value={principal}
              onChange={(e) => {
                setPrincipal(e.target.value);
                reset();
              }}
            />
            <div className="field p0-loan-range">
              <label htmlFor="loan-amount-slider">{t("Adjust loan amount","Darlehensbetrag anpassen")}</label>
              <div className="p0-range-values"><span>€1,000</span><b>{principal?money(Math.round(Number(principal)*100),"EUR",lang):t("Choose amount","Betrag wählen")}</b><span>€50,000</span></div>
              <input type="range" id="loan-amount-slider" data-testid="loan-amount-slider" min="1000" max="50000" step="500" value={Math.min(50000,Math.max(1000,Number(principal)||1000))} onChange={e=>{setPrincipal(e.target.value);reset();}} />
            </div>
            <Select
              id="loan-months"
              label={t("Term", "Laufzeit")}
              value={months}
              onChange={(v) => {
                setMonths(v);
                reset();
              }}
            >
              {Object.entries(data.loanRates).map(([m, r]) => (
                <option key={m} value={m}>
                  {m} {t("months", "Monate")} · {pct(r)} p.a.
                </option>
              ))}
            </Select>
            <div className="field p0-loan-range">
              <label htmlFor="loan-term-slider">{t("Adjust repayment period","Laufzeit anpassen")}</label>
              <div className="p0-range-values"><span>{Object.keys(data.loanRates)[0]} {t("months","Monate")}</span><b>{months} {t("months","Monate")}</b><span>{Object.keys(data.loanRates).at(-1)} {t("months","Monate")}</span></div>
              <input type="range" id="loan-term-slider" data-testid="loan-term-slider" min="0" max={Object.keys(data.loanRates).length-1} step="1" value={Math.max(0,Object.keys(data.loanRates).indexOf(months))} aria-valuetext={months+" "+t("months","Monate")} onChange={e=>{setMonths(Object.keys(data.loanRates)[Number(e.target.value)]);reset();}} />
            </div>

            <button
              className="primary"
              disabled={a.busy}
              data-testid="quote-loan"
            >
              {t("Calculate repayment", "Rate berechnen")}
            </button>
          </form>
        </Panel>
        <Panel
          title={t("Loan quote & application", "Kreditangebot und Antrag")}
        >
          {quote ? (
            <form
              className="vertical-stack"
              onSubmit={(e) => {
                e.preventDefault();
                a.run(async () => {
                  await api("/api/products/loans", "POST", {
                    accountId: quote.accountId,
                    principalMinor: quote.principalMinor,
                    months: quote.months,
                    expectedRateBps: quote.rateBps,
                    purpose,
                    incomeMinor: cents(income),
                    expensesMinor: cents(expenses),
                    confirmed,
                    idempotencyKey: key,
                  });
                  setKey(actionKey());
                  reload();
                });
              }}
            >
              <div className="transfer-amount">
                <small>
                  {t("Estimated monthly installment", "Geschätzte Monatsrate")}
                </small>
                <strong>{money(quote.installmentMinor, "EUR", lang)}</strong>
                <span>
                  {pct(quote.rateBps)} {t("nominal rate p.a.", "Sollzins p.a.")}
                </span>
              </div>
              <Row label={t("Total interest", "Gesamtzinsen")}>
                {money(quote.totalInterestMinor, "EUR", lang)}
              </Row>
              <Row label={t("Total repayment", "Gesamtrückzahlung")}>
                {money(quote.totalRepaymentMinor, "EUR", lang)}
              </Row>
              <Field
                id="loan-purpose"
                label={t("Demo purpose", "Demo-Verwendungszweck")}
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                required
                maxLength={100}
              />
              <div className="form-grid">
                <Field
                  id="loan-income"
                  label={t(
                    "Synthetic monthly income (EUR)",
                    "Fiktive Monatseinnahmen (EUR)",
                  )}
                  type="number"
                  min=".01"
                  step=".01"
                  value={income}
                  onChange={(e) => setIncome(e.target.value)}
                  required
                />
                <Field
                  id="loan-expenses"
                  label={t(
                    "Synthetic monthly expenses (EUR)",
                    "Fiktive Monatsausgaben (EUR)",
                  )}
                  type="number"
                  min="0"
                  step=".01"
                  value={expenses}
                  onChange={(e) => setExpenses(e.target.value)}
                  required
                />
              </div>
              <Confirm
                id="loan-confirm"
                checked={confirmed}
                setChecked={setConfirmed}
                label={t(
                  "This is a simulated application using fictional data.",
                  "Dies ist ein simulierter Antrag mit fiktiven Daten.",
                )}
              />
              <button
                className="primary"
                disabled={!confirmed || a.busy}
                data-testid="apply-loan"
              >
                {t("Submit application", "Antrag einreichen")}
              </button>
            </form>
          ) : (
            <Empty
              text={t(
                "Calculate a quote to see repayment and apply.",
                "Berechnen Sie ein Angebot, um einen Antrag zu stellen.",
              )}
            />
          )}
        </Panel>
      </div>
      {quote && (
        <Panel
          title={t(
            "Illustrative amortization schedule",
            "Beispiel-Tilgungsplan",
          )}
        >
          <Schedule items={quote.schedule} />
        </Panel>
      )}
      <div className="vertical-stack">
        {data.loans.map((loan) => (
          <LoanCard key={loan.id} loan={loan} reload={reload} />
        ))}
      </div>
    </>
  );
}
function Investments({ data, reload }: { data: Overview; reload: () => void }) {
  const { t, lang } = useL(),
    a = useAction(),
    [accountId, setAccount] = useState(data.accounts[0]?.id || ""),
    [instrumentId, setInstrument] = useState(data.instruments[0]?.id || ""),
    [side, setSide] = useState("buy"),
    [units, setUnits] = useState(""),
    [quote, setQuote] = useState<TradeQuote | null>(null),
    [confirmed, setConfirmed] = useState(false),
    [key, setKey] = useState(actionKey);
  const reset = () => {
    setQuote(null);
    setConfirmed(false);
  };
  const value = data.positions.reduce((s, p) => s + p.valueMinor, 0),
    gain = data.positions.reduce((s, p) => s + p.unrealizedMinor, 0),
    realized = data.positions.reduce((s, p) => s + p.realizedMinor, 0);
  return (
    <>
      <div className="metric-grid three">
        <Metric
          label={t("Portfolio market value", "Depotwert")}
          value={money(value, "EUR", lang)}
        />
        <Metric
          label={t("Unrealized P/L", "Nicht realisierter G/V")}
          value={money(gain, "EUR", lang)}
        />
        <Metric
          label={t("Realized P/L", "Realisierter G/V")}
          value={money(realized, "EUR", lang)}
        />
      </div>
      <Panel title={t("Demo instrument universe", "Demo-Anlageuniversum")}>
        <div className="product-record-grid instrument-universe">
          {data.instruments.map((x) => (
            <div key={x.id} className="instrument-card">
              <small>{x.type}</small>
              <h3>{x.name}</h3>
              <strong>{money(x.priceMinor, "EUR", lang)}</strong>
              <button
                className="secondary compact"
                onClick={() => {
                  setInstrument(x.id);
                  setSide("buy");
                  reset();
                }}
              >
                {t("Select instrument", "Instrument wählen")}
              </button>
            </div>
          ))}
        </div>
      </Panel>
      <div className="transfer-grid">
        <Panel title={t("Simulated trade ticket", "Simulierte Order")}>
          <form
            className="vertical-stack"
            onSubmit={(e) => {
              e.preventDefault();
              a.run(async () => {
                setQuote(
                  await api("/api/products/investments/quote", "POST", {
                    accountId,
                    instrumentId,
                    side,
                    units: Number(units),
                  }),
                );
                setConfirmed(false);
              });
            }}
          >
            <Feedback a={a} />
            <AccountSelect
              accounts={data.accounts}
              value={accountId}
              onChange={(v) => {
                setAccount(v);
                reset();
              }}
              id="trade-account"
            />
            <Select
              id="trade-instrument"
              label={t("Instrument", "Instrument")}
              value={instrumentId}
              onChange={(v) => {
                setInstrument(v);
                reset();
              }}
              required
            >
              {data.instruments.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </Select>
            <div className="form-grid">
              <Select
                id="trade-side"
                label={t("Side", "Transaktion")}
                value={side}
                onChange={(v) => {
                  setSide(v);
                  reset();
                }}
              >
                <option value="buy">{t("Buy", "Kaufen")}</option>
                <option value="sell">{t("Sell", "Verkaufen")}</option>
              </Select>
              <Field
                id="trade-units"
                label={t("Whole units", "Ganze Anteile")}
                type="number"
                min="1"
                max="10000"
                step="1"
                value={units}
                onChange={(e) => {
                  setUnits(e.target.value);
                  reset();
                }}
                required
              />
            </div>
            <button
              className="primary"
              disabled={a.busy}
              data-testid="quote-trade"
            >
              {t("Preview trade", "Ordervorschau")}
            </button>
          </form>
        </Panel>
        <Panel title={t("Order preview", "Ordervorschau")}>
          {quote ? (
            <form
              className="vertical-stack"
              onSubmit={(e) => {
                e.preventDefault();
                a.run(async () => {
                  await api("/api/products/investments/trade", "POST", {
                    accountId: quote.accountId,
                    instrumentId: quote.instrumentId,
                    side: quote.side,
                    units: quote.units,
                    expectedPriceMinor: quote.priceMinor,
                    confirmed,
                    idempotencyKey: key,
                  });
                  setKey(actionKey());
                  reload();
                });
              }}
            >
              <div className="transfer-amount">
                <small>
                  {quote.side === "buy"
                    ? t("Total debit", "Gesamtbelastung")
                    : t("Total credit", "Gesamtgutschrift")}
                </small>
                <strong>{money(quote.totalMinor, "EUR", lang)}</strong>
                <span>{quote.instrument.name}</span>
              </div>
              <Row label={t("Units", "Anteile")}>{quote.units}</Row>
              <Row label={t("Demo unit price", "Demo-Anteilspreis")}>
                {money(quote.priceMinor, "EUR", lang)}
              </Row>
              <Confirm
                id="trade-confirm"
                checked={confirmed}
                setChecked={setConfirmed}
                label={t(
                  "I confirm this fictional trade.",
                  "Ich bestätige diese fiktive Order.",
                )}
              />
              <button
                className="primary"
                disabled={!confirmed || a.busy}
                data-testid="execute-trade"
              >
                {t("Execute demo trade", "Demo-Order ausführen")}
              </button>
            </form>
          ) : (
            <Empty
              text={t(
                "Preview a fictional order before executing it.",
                "Fiktive Order vor der Ausführung prüfen.",
              )}
            />
          )}
        </Panel>
      </div>
      <Panel title={t("Holdings", "Depotbestand")}>
        {data.positions.length ? (
          <div
            className="table-wrap"
            tabIndex={0}
            role="region"
            aria-label={t("Scrollable table", "Scrollbare Tabelle")}
          >
            <table className="bank-table">
              <thead>
                <tr>
                  <th>{t("Instrument", "Instrument")}</th>
                  <th>{t("Units", "Anteile")}</th>
                  <th>{t("Cost basis", "Einstandswert")}</th>
                  <th>{t("Market value", "Marktwert")}</th>
                  <th>{t("Unrealized P/L", "Nicht realisierter G/V")}</th>
                </tr>
              </thead>
              <tbody>
                {data.positions.map((p) => (
                  <tr key={p.id}>
                    <td>{p.instrument.name}</td>
                    <td>{p.units}</td>
                    <td>{money(p.costMinor, "EUR", lang)}</td>
                    <td>{money(p.valueMinor, "EUR", lang)}</td>
                    <td>{money(p.unrealizedMinor, "EUR", lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty text={t("No holdings yet.", "Noch keine Depotpositionen.")} />
        )}
      </Panel>
      <Panel title={t("Trade history", "Orderverlauf")}>
        {data.trades.length ? (
          <div
            className="table-wrap"
            tabIndex={0}
            role="region"
            aria-label={t("Scrollable table", "Scrollbare Tabelle")}
          >
            <table className="bank-table">
              <thead>
                <tr>
                  <th>{t("Date", "Datum")}</th>
                  <th>{t("Instrument", "Instrument")}</th>
                  <th>{t("Side", "Transaktion")}</th>
                  <th>{t("Units", "Anteile")}</th>
                  <th>{t("Total", "Summe")}</th>
                </tr>
              </thead>
              <tbody>
                {data.trades.map((x) => (
                  <tr key={x.id}>
                    <td>{date(x.createdAt, lang)}</td>
                    <td>
                      {
                        data.instruments.find((i) => i.id === x.instrumentId)
                          ?.name
                      }
                    </td>
                    <td>
                      {x.side === "buy"
                        ? t("Buy", "Kauf")
                        : t("Sell", "Verkauf")}
                    </td>
                    <td>{x.units}</td>
                    <td>{money(x.totalMinor, "EUR", lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty text={t("No trades yet.", "Noch keine Orders.")} />
        )}
      </Panel>
    </>
  );
}
export function ProductsPage() {
  const { t, lang } = useL(),
    { user } = useAuth(),
    d = useData<Overview>("/api/products/overview"),
    [tab, setTab] = useState("overview"),
    data = d.data;
  return (
    <>
      <Intro
        eyebrow={t("Personal banking", "Privatkundengeschäft")}
        title={t("Financial products", "Finanzprodukte")}
        subtitle={t(
          "Save, plan and explore your financial future in a demo environment.",
          "Sparen, planen und Ihre finanzielle Zukunft in einer Demoumgebung erkunden.",
        )}
      />
      <ProductNotice />
      <DataState loading={d.loading} error={d.error} onRetry={d.reload}>
        {data && (
          <>
            <Tabs
              items={[
                ["overview", t("Overview", "Übersicht")],
                ["goals", t("Savings goals", "Sparziele")],
                ["deposits", t("Term deposits", "Festgeld")],
                ["loans", t("Loans", "Kredite")],
                ...(user?.role === "private"
                  ? ([["investments", t("Investments", "Anlagen")]] as [
                      string,
                      string,
                    ][])
                  : []),
              ]}
              value={tab}
              onChange={setTab}
            />
            {tab === "overview" && (
              <>
                <div className="payment-banner">
                  <div>
                    <div className="eyebrow">
                      {t("Your financial plans", "Ihre Finanzplanung")}
                    </div>
                    <h2>
                      {t("Build what comes next.", "Planen Sie Ihre Zukunft.")}
                    </h2>
                    <p>
                      {t(
                        "Explore your goals, term deposits and borrowing within the simulation.",
                        "Entdecken Sie Sparziele, Festgeld und Kredite in der Simulation.",
                      )}
                    </p>
                  </div>
                </div>
                <div className="metric-grid three">
                  <Metric
                    label={t("Set aside for goals", "Für Sparziele reserviert")}
                    value={money(
                      data.goals.reduce((s, x) => s + x.balanceMinor, 0),
                      "EUR",
                      lang,
                    )}
                  />
                  <Metric
                    label={t("Active term deposits", "Aktives Festgeld")}
                    value={money(
                      data.deposits
                        .filter((x) => x.status === "active")
                        .reduce((s, x) => s + x.principalMinor, 0),
                      "EUR",
                      lang,
                    )}
                  />
                  <Metric
                    label={t("Outstanding loans", "Offene Kredite")}
                    value={money(
                      data.loans.reduce((s, x) => s + x.outstandingMinor, 0),
                      "EUR",
                      lang,
                    )}
                  />
                </div>
                <div className={"product-record-grid product-catalog " + (user?.role === "private" ? "private-catalog" : "")}>
                  {[
                    [
                      "goals",
                      t("Savings goals", "Sparziele"),
                      t(
                        "Set aside funds and track progress.",
                        "Geld zurücklegen und Fortschritt verfolgen.",
                      ),
                    ],
                    [
                      "deposits",
                      t("Term deposits", "Festgeld"),
                      t(
                        "Preview fixed rates and maturity payouts.",
                        "Festzinsen und Fälligkeitsauszahlungen berechnen.",
                      ),
                    ],
                    [
                      "loans",
                      t("Personal loans", "Privatkredite"),
                      t(
                        "Calculate installments and follow application status.",
                        "Raten berechnen und Antragsstatus verfolgen.",
                      ),
                    ],
                    ...(user?.role === "private"
                      ? [
                          [
                            "investments",
                            t("Demo investments", "Demo-Anlagen"),
                            t(
                              "Explore a fictional portfolio and trade history.",
                              "Fiktives Depot und Orderverlauf erkunden.",
                            ),
                          ],
                        ]
                      : []),
                  ].map(([id, title, desc]) => (
                    <article className="instrument-card product-tile" key={id}>
                      <h3>{title}</h3>
                      <p>{desc}</p>
                      <button className="secondary" onClick={() => setTab(id)}>
                        {t("Explore", "Entdecken")} ↗
                      </button>
                    </article>
                  ))}
                </div>
              </>
            )}
            {tab === "goals" && <Goals data={data} reload={d.reload} />}
            {tab === "deposits" && <Deposits data={data} reload={d.reload} />}
            {tab === "loans" && <Loans data={data} reload={d.reload} />}
            {tab === "investments" && user?.role === "private" && (
              <Investments data={data} reload={d.reload} />
            )}
          </>
        )}
      </DataState>
    </>
  );
}
type Ops = { loans: Loan[]; deposits: Deposit[]; instruments: Instrument[] };
function PriceEditor({
  instrument,
  reload,
}: {
  instrument: Instrument;
  reload: () => void;
}) {
  const { t } = useL(),
    a = useAction(),
    [price, setPrice] = useState(eur(instrument.priceMinor));
  return (
    <div className="instrument-card">
      <h3>{instrument.name}</h3>
      <form
        className="vertical-stack"
        onSubmit={(e) => {
          e.preventDefault();
          a.run(async () => {
            await api("/api/ops/products/instruments/" + instrument.id, "PUT", {
              priceMinor: cents(price),
            });
            reload();
          });
        }}
      >
        <Feedback a={a} />
        <Field
          id={"price-" + instrument.id}
          label={t("New demo price (EUR)", "Neuer Demokurs (EUR)")}
          type="number"
          step=".01"
          min=".01"
          max="10000"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          required
        />
        <button className="secondary" disabled={a.busy}>
          {t("Update price", "Kurs aktualisieren")}
        </button>
      </form>
    </div>
  );
}
function Maturities({ data, reload }: { data: Ops; reload: () => void }) {
  const { t, lang } = useL(),
    a = useAction(),
    [asOf, setAsOf] = useState(day()),
    [result, setResult] = useState<
      { id: string; status: string; message?: string }[] | null
    >(null);
  return (
    <Panel
      title={t(
        "Deposit maturity processing",
        "Festgeld-Fälligkeitsverarbeitung",
      )}
    >
      <form
        className="form-inline"
        onSubmit={(e) => {
          e.preventDefault();
          a.run(async () => {
            const r = await api<{
              results: { id: string; status: string; message?: string }[];
            }>("/api/ops/products/maturities", "POST", { asOf });
            setResult(r.results);
            a.setMessage(
              t("Maturity run complete", "Fälligkeitslauf abgeschlossen") +
                " · " +
                r.results.length,
            );
            reload();
          });
        }}
      >
        <Feedback a={a} />
        <Field
          id="maturity-date"
          label={t(
            "Simulated processing date",
            "Simuliertes Verarbeitungsdatum",
          )}
          type="date"
          min={day()}
          value={asOf}
          onChange={(e) => setAsOf(e.target.value)}
          required
        />
        <button
          className="primary"
          data-testid="run-maturities"
          disabled={a.busy}
        >
          {t("Process maturities", "Fälligkeiten verarbeiten")}
        </button>
      </form>
      {result?.map((x) => (
        <Row key={x.id} label={x.id}>
          {x.status} {x.message}
        </Row>
      ))}
      <div
        className="table-wrap"
        tabIndex={0}
        role="region"
        aria-label={t("Scrollable table", "Scrollbare Tabelle")}
      >
        <table className="bank-table">
          <thead>
            <tr>
              <th>{t("Customer account", "Kundenkonto")}</th>
              <th>{t("Principal", "Einlage")}</th>
              <th>{t("Maturity", "Fälligkeit")}</th>
              <th>{t("Payout", "Auszahlung")}</th>
              <th>{t("Status", "Status")}</th>
            </tr>
          </thead>
          <tbody>
            {data.deposits.map((x) => (
              <tr key={x.id}>
                <td>{x.accountId}</td>
                <td>{money(x.principalMinor, "EUR", lang)}</td>
                <td>{date(x.maturityDate, lang)}</td>
                <td>{money(x.paidMinor ?? x.maturityMinor, "EUR", lang)}</td>
                <td>
                  <PStatus value={x.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
function ProductRecon() {
  const { t, lang } = useL(),
    d = useData<{
      balanced: boolean;
      rows: {
        id: string;
        type: string;
        customerId: string;
        expectedMinor: number;
        bookedMinor: number;
        balanced: boolean;
      }[];
    }>("/api/ops/products/reconciliation");
  return (
    <Panel
      title={t("Product ledger reconciliation", "Produkt-Ledger-Abstimmung")}
      action={
        <button className="secondary compact" onClick={d.reload}>
          {t("Refresh", "Aktualisieren")}
        </button>
      }
    >
      <DataState loading={d.loading} error={d.error} onRetry={d.reload}>
        {d.data && (
          <>
            {d.data.balanced ? (
              <Success>
                {t(
                  "All product subledgers reconcile.",
                  "Alle Produkt-Nebenbücher sind abgestimmt.",
                )}
              </Success>
            ) : (
              <ErrorBox
                error={t(
                  "Reconciliation differences detected.",
                  "Abstimmungsdifferenzen erkannt.",
                )}
              />
            )}
            <div
              className="table-wrap"
              tabIndex={0}
              role="region"
              aria-label={t("Scrollable table", "Scrollbare Tabelle")}
            >
              <table className="bank-table">
                <thead>
                  <tr>
                    <th>{t("Product", "Produkt")}</th>
                    <th>{t("Reference", "Referenz")}</th>
                    <th>{t("Expected", "Erwartet")}</th>
                    <th>{t("Booked", "Gebucht")}</th>
                    <th>{t("Balanced", "Abgestimmt")}</th>
                  </tr>
                </thead>
                <tbody>
                  {d.data.rows.map((x) => (
                    <tr key={x.id}>
                      <td>{x.type}</td>
                      <td className="mono">{x.id}</td>
                      <td>{money(x.expectedMinor, "EUR", lang)}</td>
                      <td>{money(x.bookedMinor, "EUR", lang)}</td>
                      <td>{x.balanced ? "✓" : "!"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </DataState>
    </Panel>
  );
}
export function ProductOpsPage() {
  const { t } = useL(),
    d = useData<Ops>("/api/ops/products"),
    [tab, setTab] = useState("loans");
  return (
    <>
      <Intro
        eyebrow={t("Operations workspace", "Mitarbeiterbereich")}
        title={t("Product operations", "Produktverwaltung")}
        subtitle={t(
          "Review loan applications, process maturities and simulate market prices.",
          "Kreditanträge prüfen, Fälligkeiten verarbeiten und Marktpreise simulieren.",
        )}
      />
      <Tabs
        items={[
          ["loans", t("Loan review", "Kreditprüfung")],
          ["maturities", t("Deposit maturities", "Festgeldfälligkeiten")],
          ["prices", t("Demo prices", "Demokurse")],
          ["reconciliation", t("Reconciliation", "Abstimmung")],
        ]}
        value={tab}
        onChange={setTab}
      />
      <DataState loading={d.loading} error={d.error} onRetry={d.reload}>
        {d.data && (
          <>
            {tab === "loans" &&
              (d.data.loans.length ? (
                <div className="vertical-stack">
                  {d.data.loans.map((x) => (
                    <LoanCard key={x.id} loan={x} reload={d.reload} ops />
                  ))}
                </div>
              ) : (
                <Panel title={t("Loan applications", "Kreditanträge")}>
                  <Empty
                    text={t("No applications yet.", "Noch keine Anträge.")}
                  />
                </Panel>
              ))}
            {tab === "maturities" && (
              <Maturities data={d.data} reload={d.reload} />
            )}
            {tab === "prices" && (
              <div className="product-record-grid">
                {d.data.instruments.map((x) => (
                  <PriceEditor key={x.id} instrument={x} reload={d.reload} />
                ))}
              </div>
            )}
            {tab === "reconciliation" && <ProductRecon />}
          </>
        )}
      </DataState>
    </>
  );
}
