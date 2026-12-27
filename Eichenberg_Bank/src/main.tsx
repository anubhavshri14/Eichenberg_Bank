import React, {
  useEffect,
  useState,
  useContext,
  createContext,
  useCallback,
  useRef,
  type FormEvent,
  type ReactNode,
} from "react";
import { createRoot } from "react-dom/client";
import {
  api,
  restoreSession,
  setSession,
  signIn,
  signOut,
  download,
  APIError,
  type User,
  type Account,
  type Transaction,
  type Dashboard,
  type TxPage,
  type Beneficiary,
  type Challenge,
  type Notification,
  type Security,
} from "./api";
import "./style.css";
import "./refinement.css";
import "./p0.css";
import "./p1.css";
import { ShadowAccount } from "./p1-components";
import { Transactions } from "./transactions-ui";
import { DocumentsPage, DocumentDetail, StatementPreview } from "./documents-ui";
import { DashboardWidgets } from "./dashboard-widgets";
import {
  type Lang,
  Locale,
  useL,
  Auth,
  useAuth,
  money,
  date,
  mask,
  errText,
  Brand,
  Link,
  Language,
  ErrorBox,
  Success,
  Loading,
  useData,
  DataState,
  Empty,
  Intro,
  Panel,
  Status,
  Field,
} from "./ui";
import {
  PaymentsPage,
  CardsPage,
  MandatesPage,
  DisputesPage,
  OperationsPage,
  MessageExplorer,
  CustomerReviews,
} from "./banking-ui";
import { CorporatePage, CorporateOpsPage } from "./corporate-ui";
import { ProductsPage, ProductOpsPage } from "./products-ui";
const protectedPath = (p: string) =>
  [
    "/dashboard",
    "/accounts",
    "/transactions",
    "/documents",
    "/statements",
    "/beneficiaries",
    "/messages",
    "/settings",
    "/security",
    "/payments",
    "/cards",
    "/mandates",
    "/disputes",
    "/operations",
    "/payment-messages",
    "/customer-reviews",
    "/corporate",
    "/corporate-ops",
    "/products",
    "/product-ops",
  ].some((x) => p === x || p.startsWith(x + "/"));
function PublicHeader() {
  const { t } = useL();
  const { path } = useAuth();
  const navigation = [
    ["/personal", t("Personal", "Privat")],
    ["/private", t("Private banking", "Private Banking")],
    ["/business", t("Business", "Geschäftskunden")],
    ["/help", t("Help", "Hilfe")],
  ];
  return (
    <header className="public-header">
      <div className="public-header-inner">
        <Link to="/">
          <Brand dark />
        </Link>
        <nav aria-label={t("Public navigation", "Öffentliche Navigation")}>
          {navigation.map(([to, label]) => (
            <Link key={to} to={to} aria-current={path.split("?")[0] === to ? "page" : undefined}>{label}</Link>
          ))}
        </nav>
        <div className="public-actions">
          <Language />
          <Link to="/login" className="primary compact" testId="public-login">
            {t("Online banking", "Online-Banking")} <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
function PublicFooter() {
  const { t } = useL();
  return (
    <footer className="public-footer">
      <div className="public-footer-inner">
        <div className="footer-top">
          <Link to="/"><Brand dark /></Link>
          <nav className="footer-links" aria-label={t("Footer navigation", "Fußzeilennavigation")}>
            <Link to="/help">{t("Help centre", "Hilfe")}</Link>
            <a href="/docs" target="_blank" rel="noreferrer">API Explorer <span aria-hidden="true">↗</span></a>
          </nav>
        </div>
        <div className="footer-bottom">
          <span>{t("Fictional banking simulation. No real accounts or funds.", "Fiktive Banksimulation. Keine echten Konten oder Gelder.")}</span>
          <span>{t("Use synthetic data only.", "Nur fiktive Daten verwenden.")}</span>
        </div>
      </div>
    </footer>
  );
}
function Home() {
  const { t } = useL();
  const products = [
    [
      "/personal",
      "◫",
      t("Personal banking", "Privatkunde"),
      t(
        "Manage your everyday accounts, savings and financial activity.",
        "Verwalten Sie Ihre Konten, Ersparnisse und Finanzaktivitäten.",
      ),
    ],
    [
      "/private",
      "◇",
      t("Private banking", "Private Banking"),
      t(
        "A considered approach to managing your wealth.",
        "Ein durchdachter Ansatz zur Vermögensverwaltung.",
      ),
    ],
    [
      "/business",
      "▤",
      t("Business banking", "Geschäftskunden"),
      t(
        "A clear view of your company’s finances.",
        "Ein klarer Blick auf die Finanzen Ihres Unternehmens.",
      ),
    ],
  ];
  return (
    <div className="public-page">
      <PublicHeader />
      <section className="home-hero">
        <div className="home-hero-copy">
          <div className="eyebrow gold">
            {t("European digital banking", "Europäisches Digital Banking")}
          </div>
          <h1>{t("Banking without borders.", "Banking ohne Grenzen.")}</h1>
          <p>
            {t(
              "A clearer view of your money. Banking designed around what matters to you.",
              "Ein klarer Blick auf Ihr Geld. Banking, das sich an Ihren Zielen orientiert.",
            )}
          </p>
          <div className="hero-actions">
            <Link to="/register" className="primary light-button">
              {t("Open a demo account", "Demo-Konto eröffnen")} <span>↗</span>
            </Link>
            <Link to="/login" className="hero-link">
              {t("Already a customer? Sign in", "Bereits Kunde? Anmelden")} →
            </Link>
          </div>
        </div>
        <div className="hero-architecture" aria-hidden="true">
          <img src="/images/eichenberg-architecture.webp" alt="" width="1600" height="1067" fetchPriority="high" />
        </div>
      </section>
      <main className="public-main">
        <div className="public-heading">
          <h2>
            {t(
              "Banking for every chapter.",
              "Banking für jeden Lebensabschnitt.",
            )}
          </h2>
        </div>
        <div className="product-grid">
          {products.map(([to, symbol, title, description]) => (
            <Link to={to} key={to} className="product-card">
              <span className="product-symbol" aria-hidden="true">
                {symbol}
              </span>
              <h3>{title}</h3>
              <p>{description}</p>
              <span className="inline-link">
                {t("Explore", "Entdecken")} ↗
              </span>
            </Link>
          ))}
        </div>
        <section className="home-band">
          <div>
            <h2>
              {t("Explore global currencies", "Globale Währungen entdecken")}
            </h2>
            <p>
              {t(
                "Illustrative exchange rates for the Eichenberg simulation.",
                "Beispiel-Wechselkurse für die Eichenberg-Simulation.",
              )}
            </p>
          </div>
          <div className="currency-strip">
            {["EUR", "USD", "GBP", "CHF", "INR", "SGD"].map((c) => (
              <span key={c}>{c}</span>
            ))}
          </div>
          <Link to="/currency" className="secondary">
            {t("Currency converter", "Währungsrechner")} ↗
          </Link>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
function PublicProduct({ kind }: { kind: string }) {
  const { t } = useL();
  const info: Record<string, { title: string; desc: string; items: string[] }> =
    {
      personal: {
        title: t("Personal banking", "Privatkunden"),
        desc: t(
          "Everyday banking with a clear view of your finances.",
          "Alltagsbanking mit einem klaren Überblick über Ihre Finanzen.",
        ),
        items: [
          t("Current and savings accounts", "Giro- und Sparkonten"),
          t(
            "Multi-currency account overview",
            "Übersicht der Fremdwährungskonten",
          ),
          t(
            "Transaction history and statements",
            "Umsatzhistorie und Kontoauszüge",
          ),
          t("Beneficiary management", "Empfängerverwaltung"),
        ],
      },
      private: {
        title: "Private banking",
        desc: t(
          "Premium banking for more considered financial management.",
          "Premium-Banking für eine durchdachte Finanzverwaltung.",
        ),
        items: [
          t("Private account overview", "Übersicht Privatkonten"),
          t("Account statements", "Kontoauszüge"),
          t("Secure messaging", "Sichere Nachrichten"),
          t(
            "Savings, term deposits and demo investments",
            "Sparziele, Festgeld und Demo-Anlagen",
          ),
        ],
      },
      business: {
        title: t("Business banking", "Geschäftskunden"),
        desc: t(
          "Company accounts and financial visibility.",
          "Geschäftskonten und Finanzübersicht.",
        ),
        items: [
          t("Business account overview", "Geschäftskontoübersicht"),
          t("Transaction reports", "Umsatzberichte"),
          t("Company account statements", "Geschäftskontoauszüge"),
          t(
            "Payroll, bulk payments and approvals",
            "Lohnzahlungen, Sammelaufträge und Freigaben",
          ),
        ],
      },
    };
  const i = info[kind];
  return (
    <div className="public-page">
      <PublicHeader />
      <main className="public-main product-detail">
        <h1>{i.title}</h1>
        <p>{i.desc}</p>
        <div className="product-grid product-features">
          {i.items.map((item, index) => (
            <div className="product-card" key={item}>
              <span className="product-symbol" aria-hidden="true">{["◫", "⇄", "▤", "◇"][index]}</span>
              <h3>{item}</h3>
            </div>
          ))}
        </div>
        <div className="hero-actions">
          <Link
            to={kind === "personal" ? "/register" : "/login"}
            className="primary"
          >
            {kind === "personal"
              ? t("Open demo account", "Demo-Konto eröffnen")
              : t("Sign in to demo", "Demo-Anmeldung")}{" "}
            ↗
          </Link>
          <Link to="/" className="secondary">
            {t("Back to homepage", "Zur Startseite")}
          </Link>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
function Currency() {
  const { t, lang } = useL();
  const r = useData<{ rates: Record<string, number> }>("/api/public/rates");
  const [amount, setAmount] = useState("1000"),
    [currency, setCurrency] = useState("USD");
  const v = Number(amount);
  return (
    <div className="public-page">
      <PublicHeader />
      <main className="public-main product-detail">
        <Intro
          title={t("Currency converter", "Währungsrechner")}
          subtitle={t(
            "Explore simulated currency conversions.",
            "Simulierte Währungsumrechnung erkunden.",
          )}
        />
        <Panel
          title={t("Illustrative conversion", "Beispielumrechnung")}
          className="fx-panel"
        >
          <DataState {...r} onRetry={r.reload}>
            <div className="fx-grid">
              <div className="fx-fields">
            <label htmlFor="fx-amount">
              {t("Amount in EUR", "Betrag in EUR")}
            </label>
            <input
              id="fx-amount"
              type="number"
              min="0"
              max="10000000"
              step=".01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            <label htmlFor="fx-currency">
              {t("Convert to", "Umgerechnet in")}
            </label>
            <select
              id="fx-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
            >
              {Object.keys(r.data?.rates || {}).map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
              </div>
            {Number.isFinite(v) && v >= 0 && v <= 10000000 && amount !== "" ? (
              <div className="balance-hero small-balance">
                <small>{t("Estimated equivalent", "Beispielbetrag")}</small>
                <div className="total" data-testid="fx-result">
                  {money(
                    Math.round(v * 100 * (r.data?.rates[currency] || 0)),
                    currency,
                    lang,
                  )}
                </div>
              </div>
            ) : (
              <ErrorBox
                error={t(
                  "Enter an amount between 0 and 10,000,000.",
                  "Betrag zwischen 0 und 10.000.000 eingeben.",
                )}
              />
            )}
            </div>
            <p className="muted">
              {t(
                "Fixed demo rates, not live market quotations. No real funds are moved.",
                "Feste Demokurse, keine Live-Marktkurse. Es werden keine Gelder bewegt.",
              )}
            </p>
          </DataState>
        </Panel>
      </main>
      <PublicFooter />
    </div>
  );
}
function Help() {
  const { t } = useL();
  return (
    <div className="public-page">
      <PublicHeader />
      <main className="public-main product-detail">
        <Intro
          title={t("Help centre", "Hilfe-Center")}
          subtitle={t(
            "Everything you need to explore the demo.",
            "Alles, was Sie für die Demo benötigen.",
          )}
        />
        <div className="faq">
          {[
            [
              t("How do I access the demo?", "Wie greife ich auf die Demo zu?"),
              t(
                "Open online banking and expand Demo accounts. Select a synthetic account and complete simulated MFA.",
                "Öffnen Sie Online-Banking und wählen Sie unter Demo-Konten ein Testkonto aus.",
              ),
            ],
            [
              t(
                "Can I make real payments?",
                "Kann ich echte Zahlungen tätigen?",
              ),
              t(
                "No. All accounts, money, rates and verification codes are synthetic. All payment processing is simulated.",
                "Nein. Alle Konten, Beträge, Kurse und Codes sind fiktiv. Alle Zahlungen sind simuliert.",
              ),
            ],
            [
              t(
                "Where can I find API documentation?",
                "Wo finde ich die API-Dokumentation?",
              ),
              t(
                "Open the API Explorer in the footer.",
                "Öffnen Sie den API Explorer in der Fußzeile.",
              ),
            ],
          ].map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
        <Link to="/login" className="primary">
          {t("Go to online banking", "Zum Online-Banking")} ↗
        </Link>
      </main>
      <PublicFooter />
    </div>
  );
}
function AuthLayout({ children }: { children: ReactNode }) {
  const { t } = useL();
  return (
    <div className="auth-layout">
      <section className="auth-brand">
        <Link to="/">
          <Brand />
        </Link>
        <div className="brand-art" aria-hidden="true" />
        <div className="auth-editorial">
          <div className="eyebrow gold">
            {t("Private & digital banking", "Privat & Digital Banking")}
          </div>
          <h1>{t("Banking without borders.", "Banking ohne Grenzen.")}</h1>
          <p>
            {t(
              "Manage your money, wherever life takes you.",
              "Verwalten Sie Ihr Geld, wohin das Leben Sie auch führt.",
            )}
          </p>
        </div>
        <div className="auth-footer">
          <span>FRANKFURT AM MAIN · DE</span>
          <span>
            {t("Fictional banking simulation", "Fiktive Banksimulation")}
          </span>
        </div>
      </section>
      <section className="auth-panel">
        <div className="auth-top">
          <span className="demo-tag">
            <i />
            {t("Demo environment", "Demo-Umgebung")}
          </span>
          <Language />
        </div>
        <div className="auth-inner">{children}</div>
        <footer>
          {t("Use synthetic data only.", "Nur fiktive Daten verwenden.")} · ©
          Eichenberg Bank
        </footer>
      </section>
    </div>
  );
}
function PasswordField({
  label,
  id,
  value,
  onChange,
  autoComplete = "current-password",
}: {
  label: string;
  id: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete?: string;
}) {
  const { t } = useL();
  const [show, setShow] = useState(false);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="password-wrap">
        <input
          id={id}
          data-testid={id}
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required
          autoComplete={autoComplete}
        />
        <button
          type="button"
          className="text-button"
          aria-pressed={show}
          onClick={() => setShow((s) => !s)}
        >
          {show ? t("Hide", "Verbergen") : t("Show", "Anzeigen")}
        </button>
      </div>
    </div>
  );
}
const demos = [
  ["retail.customer", "Retail / Privat"],
  ["private.customer", "Private banking"],
  ["business.customer", "Business · Owner"],
  ["business.maker", "Business · Maker"],
  ["business.checker", "Business · Checker"],
  ["business.approver", "Business · Second approver"],
  ["business.viewer", "Business · Viewer"],
  ["business.other", "Business · Other company"],
  ["advisor", "Advisor"],
  ["ops.admin", "Operations"],
];
function ChallengeForm({
  challenge,
  onVerify,
  onBack,
  busy,
  error,
  title,
}: {
  challenge: Challenge;
  onVerify: (code: string) => void;
  onBack: () => void;
  busy: boolean;
  error: string;
  title: string;
}) {
  const { t } = useL();
  const [code, setCode] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), []);
  return (
    <>
      <div className="eyebrow">
        {t("Simulated verification", "Simulierte Verifizierung")}
      </div>
      <h2>{title}</h2>
      <p className="auth-description">
        {t(
          "Enter the six-digit demo verification code.",
          "Geben Sie den sechsstelligen Demo-Code ein.",
        )}
      </p>
      <div className="demo-code">
        {t("Demo code", "Demo-Code")}:{" "}
        <b data-testid="demo-otp">{challenge.demoCode}</b>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onVerify(code);
        }}
      >
        <label htmlFor="otp">
          {t("Verification code", "Bestätigungscode")}
        </label>
        <input
          ref={input}
          id="otp"
          data-testid="otp"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          required
        />
        <ErrorBox error={error} />
        <button
          type="submit"
          className="primary full"
          disabled={busy}
          data-testid="verify-button"
        >
          {busy
            ? t("Verifying…", "Prüfen…")
            : t("Verify and continue", "Bestätigen und fortfahren")}{" "}
          ↗
        </button>
      </form>
      <button className="text-button back-link" onClick={onBack}>
        {t("← Back", "← Zurück")}
      </button>
    </>
  );
}
function Login() {
  const { t } = useL();
  const { setUser, navigate } = useAuth();
  const [username, setUsername] = useState(""),
    [password, setPassword] = useState(""),
    [challenge, setChallenge] = useState<Challenge | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      setChallenge(
        await api<Challenge>("/api/auth/login", "POST", { username, password }),
      );
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }
  async function verify(code: string) {
    if (!challenge) return;
    setError("");
    setBusy(true);
    try {
      const user = await signIn(challenge.challengeId, code);
      setUser(user);
      navigate("/dashboard");
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthLayout>
      {challenge ? (
        <ChallengeForm
          challenge={challenge}
          onVerify={verify}
          onBack={() => {
            setChallenge(null);
            setError("");
          }}
          busy={busy}
          error={error}
          title={t("Verify your identity.", "Identität bestätigen.")}
        />
      ) : (
        <>
          <div className="eyebrow">{t("Online banking", "Online-Banking")}</div>
          <h2>{t("Welcome back.", "Willkommen zurück.")}</h2>
          <p className="auth-description">
            {t(
              "Sign in to your Eichenberg account.",
              "Melden Sie sich bei Eichenberg an.",
            )}
          </p>
          <form onSubmit={submit} data-testid="login-form">
            <Field
              id="username"
              label={t("Username", "Benutzername")}
              data-testid="username"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
            <PasswordField
              id="password"
              label={t("Password", "Passwort")}
              value={password}
              onChange={setPassword}
            />
            <div className="login-links">
              <Link to="/forgot-password">
                {t("Forgot password?", "Passwort vergessen?")}
              </Link>
              <Link to="/register">
                {t("Create demo account", "Demo-Konto eröffnen")}
              </Link>
            </div>
            <ErrorBox error={error} />
            <button
              className="primary full"
              type="submit"
              data-testid="login-button"
              disabled={busy}
            >
              {busy ? t("Signing in…", "Anmelden…") : t("Sign in", "Anmelden")}{" "}
              <span>↗</span>
            </button>
          </form>
          <details className="demo-details">
            <summary>{t("Demo accounts", "Demo-Konten")}</summary>
            <p>
              {t(
                "Select a synthetic account to fill the form.",
                "Testkonto auswählen, um das Formular auszufüllen.",
              )}
            </p>
            {[
              [t("Personal & private", "Privat & Private Banking"), demos.slice(0, 2)],
              [t("Corporate banking", "Firmenkunden"), demos.slice(2, 8)],
              [t("Staff", "Mitarbeiter"), demos.slice(8)],
            ].map(([group, accounts]) => (
              <div className="demo-group" key={group as string}>
                <h3>{group as string}</h3>
                <div className="demo-grid">
              {(accounts as string[][]).map(([u, label]) => (
                <button
                  type="button"
                  className="demo-account"
                  aria-pressed={username === u}
                  key={u}
                  data-testid={"demo-" + u}
                  onClick={() => {
                    setUsername(u);
                    setPassword("Password123!");
                    setError("");
                  }}
                >
                  <b>{label}</b>
                  <small>{u}</small>
                </button>
              ))}
                </div>
              </div>
            ))}
          </details>
          <p className="footnote">
            {t(
              "Never enter real banking credentials.",
              "Keine echten Zugangsdaten eingeben.",
            )}
          </p>
        </>
      )}
    </AuthLayout>
  );
}
function Register() {
  const { t } = useL();
  const { navigate } = useAuth();
  const [form, setForm] = useState({
      name: "",
      username: "",
      email: "",
      password: "",
      country: "DE",
      acceptTerms: false,
    }),
    [challenge, setChallenge] = useState<Challenge | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [complete, setComplete] = useState(false);
  const update = (k: string, v: string | boolean) =>
    setForm((f) => ({ ...f, [k]: v }));
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      setChallenge(await api<Challenge>("/api/auth/register", "POST", form));
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }
  async function verify(code: string) {
    if (!challenge) return;
    setBusy(true);
    setError("");
    try {
      await api("/api/auth/register/verify", "POST", {
        challengeId: challenge.challengeId,
        code,
      });
      setComplete(true);
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthLayout>
      {complete ? (
        <>
          <h2>
            {t("Your demo account is ready.", "Ihr Demo-Konto ist bereit.")}
          </h2>
          <Success>
            {t(
              "Synthetic current account activated with a zero balance.",
              "Fiktives Girokonto mit Nullsaldo aktiviert.",
            )}
          </Success>
          <button className="primary full" onClick={() => navigate("/login")}>
            {t("Continue to sign in", "Weiter zur Anmeldung")} ↗
          </button>
        </>
      ) : challenge ? (
        <ChallengeForm
          challenge={challenge}
          title={t("Verify registration.", "Registrierung bestätigen.")}
          onVerify={verify}
          onBack={() => {
            setChallenge(null);
            setError("");
          }}
          error={error}
          busy={busy}
        />
      ) : (
        <>
          <div className="eyebrow">{t("New customer", "Neukunde")}</div>
          <h2>{t("Open a demo account.", "Demo-Konto eröffnen.")}</h2>
          <p className="auth-description">
            {t(
              "Use fictional details only.",
              "Verwenden Sie nur fiktive Angaben.",
            )}
          </p>
          <form onSubmit={submit}>
            <Field
              id="register-name"
              label={t("Full name", "Vollständiger Name")}
              value={form.name}
              onChange={(e) => update("name", e.target.value)}
              required
              minLength={2}
              maxLength={80}
            />
            <Field
              id="register-username"
              label={t("Username", "Benutzername")}
              value={form.username}
              onChange={(e) => update("username", e.target.value)}
              minLength={3}
              required
            />
            <Field
              id="register-email"
              type="email"
              label={t("Demo email", "Demo-E-Mail")}
              value={form.email}
              onChange={(e) => update("email", e.target.value)}
              required
            />
            <PasswordField
              id="register-password"
              label={t(
                "Password (10+ characters, letter and number)",
                "Passwort (10+ Zeichen, Buchstabe und Zahl)",
              )}
              value={form.password}
              onChange={(v) => update("password", v)}
              autoComplete="new-password"
            />
            <label htmlFor="register-country">{t("Country", "Land")}</label>
            <select
              id="register-country"
              value={form.country}
              onChange={(e) => update("country", e.target.value)}
            >
              {["DE", "AT", "CH", "GB", "IN", "US", "SG"].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <label className="check-label">
              <input
                type="checkbox"
                checked={form.acceptTerms}
                onChange={(e) => update("acceptTerms", e.target.checked)}
                required
              />
              {t(
                "I understand this is a simulation and will only use fictional data.",
                "Ich verstehe, dass dies eine Simulation ist, und nutze nur fiktive Daten.",
              )}
            </label>
            <ErrorBox error={error} />
            <button className="primary full" type="submit" disabled={busy}>
              {t("Continue", "Weiter")} ↗
            </button>
          </form>
          <Link to="/login" className="inline-link back-link">
            {t("← Back to sign in", "← Zur Anmeldung")}
          </Link>
        </>
      )}
    </AuthLayout>
  );
}
function Forgot() {
  const { t } = useL();
  const [username, setUsername] = useState(""),
    [challenge, setChallenge] = useState<Challenge | null>(null),
    [code, setCode] = useState(""),
    [password, setPassword] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const data = await api<Challenge & { message: string }>(
        "/api/auth/forgot",
        "POST",
        { username },
      );
      if (data.challengeId) setChallenge(data);
      else setMessage(data.message);
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }
  async function resetPassword(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api("/api/auth/reset", "POST", {
        challengeId: challenge?.challengeId,
        code,
        password,
      });
      setChallenge(null);
      setMessage(
        t(
          "Password updated. You can sign in now.",
          "Passwort aktualisiert. Sie können sich anmelden.",
        ),
      );
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthLayout>
      <h2>{t("Reset your password.", "Passwort zurücksetzen.")}</h2>
      <p className="auth-description">
        {t(
          "Recover access to your synthetic demo account.",
          "Zugang zum fiktiven Demo-Konto wiederherstellen.",
        )}
      </p>
      {message ? (
        <Success>{message}</Success>
      ) : challenge ? (
        <form onSubmit={resetPassword}>
          <div className="demo-code">
            {t("Demo code", "Demo-Code")}: <b>{challenge.demoCode}</b>
          </div>
          <Field
            id="reset-otp"
            label={t("Verification code", "Bestätigungscode")}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            required
            pattern="[0-9]{6}"
            maxLength={6}
          />
          <PasswordField
            id="reset-password"
            label={t("New password", "Neues Passwort")}
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
          />
          <ErrorBox error={error} />
          <button className="primary full" disabled={busy}>
            {t("Reset password", "Passwort zurücksetzen")}
          </button>
        </form>
      ) : (
        <form onSubmit={submit}>
          <Field
            id="forgot-username"
            label={t("Username", "Benutzername")}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
          <ErrorBox error={error} />
          <button className="primary full" disabled={busy}>
            {t("Request demo code", "Demo-Code anfordern")} ↗
          </button>
        </form>
      )}
      <Link to="/login" className="inline-link back-link">
        {t("← Back to sign in", "← Zur Anmeldung")}
      </Link>
    </AuthLayout>
  );
}
function Shell({ children }: { children: ReactNode }) {
  const { t } = useL(),
    { user, setUser, path, navigate } = useAuth(),
    [menu, setMenu] = useState(false),
    [profile, setProfile] = useState(false),
    [loggingOut, setLoggingOut] = useState(false);
  const customer = !!user?.customerId;
  const delegated = user?.role === "business" && user.corporateRole !== "owner";
  const allLinks = customer
    ? [
        ["/dashboard", "◫", t("Overview", "Übersicht")],
        ["/accounts", "▤", t("Accounts", "Konten")],
        ...(user?.role === "business"
          ? [["/corporate", "▦", t("Corporate banking", "Firmenkunden")]]
          : [["/products", "◇", t("Financial products", "Finanzprodukte")]]),
        ["/transactions", "⇄", t("Transactions", "Umsätze")],
        ["/payments", "↗", t("Payments", "Zahlungen")],
        ["/cards", "▣", t("Cards", "Karten")],
        ["/mandates", "↻", t("Direct debits", "Lastschriften")],
        ["/disputes", "◇", t("Disputes", "Reklamationen")],
        ["/beneficiaries", "◉", t("Beneficiaries", "Empfänger")],
        ["/messages", "mail", t("Messages", "Nachrichten")],
        ["/documents", "▤", t("Documents", "Dokumente")],
      ]
    : [
        ["/dashboard", "◫", t("Overview", "Übersicht")],
        ...(user?.role === "admin"
          ? [
              ["/operations", "↗", t("Payment operations", "Zahlungsverkehr")],
              [
                "/corporate-ops",
                "▦",
                t("Corporate operations", "Firmenkundengeschäft"),
              ],
              [
                "/product-ops",
                "◇",
                t("Product operations", "Produktverwaltung"),
              ],
              [
                "/payment-messages",
                "▤",
                t("Message explorer", "Nachrichten-Explorer"),
              ],
            ]
          : []),
        ["/customer-reviews", "◉", t("Customer reviews", "Kundenprüfung")],
      ];
  const links = delegated
    ? allLinks.filter((l) =>
        [
          "/dashboard",
          "/corporate",
          "/accounts",
          "/transactions",
          "/messages",
          "/documents",
        ].includes(l[0]),
      )
    : allLinks;
  const service = [
    ["/settings", "settings", t("Settings", "Einstellungen")],
    ["/security", "lock", t("Security", "Sicherheit")],
  ];
  const navGroups = customer
    ? [
        { title: t("Banking", "Banking"), items: links.filter(([to]) => ["/dashboard", "/accounts", "/transactions"].includes(to)) },
        { title: t("Payments & products", "Zahlungen & Produkte"), items: links.filter(([to]) => ["/payments", "/beneficiaries", "/cards", "/mandates", "/products", "/corporate"].includes(to)) },
        { title: t("Service", "Service"), items: links.filter(([to]) => ["/disputes", "/messages", "/documents"].includes(to)) },
      ]
    : [{ title: t("Staff workspace", "Mitarbeiterbereich"), items: links }];
  navGroups.push({ title: t("Preferences", "Einstellungen"), items: service });
  useEffect(() => {
    setMenu(false);
    setProfile(false);
  }, [path]);
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenu(false);
        setProfile(false);
      }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  const currentPath = path.split("?")[0];
  const current =
    [...links, ...service].find(
      (l) => currentPath === l[0] || currentPath.startsWith(l[0] + "/"),
    )?.[2] || t("Overview", "Übersicht");
  async function logout() {
    setLoggingOut(true);
    await signOut().catch(() => {});
    setUser(null);
    navigate("/login");
    setLoggingOut(false);
  }
  return (
    <div className="portal">
      <aside className={"sidebar " + (menu ? "is-open" : "")}>
        <Link to="/dashboard" className="sidebar-brand">
          <Brand />
        </Link>
        <nav aria-label={t("Banking navigation", "Banking-Navigation")}>
          {navGroups.filter((group) => group.items.length > 0).map((group) => (
            <div className="nav-group" key={group.title}>
              <div className="nav-caption">{group.title}</div>
              {group.items.map(([to, icon, label]) => (
                <Link
                  key={to}
                  to={to}
                  className={"nav-link " + (currentPath === to || currentPath.startsWith(to + "/") ? "active" : "")}
                  aria-current={currentPath === to || currentPath.startsWith(to + "/") ? "page" : undefined}
                  testId={"nav-" + to.slice(1)}
                >
                  <span aria-hidden="true" className={"nav-icon " + (["mail","settings","lock"].includes(icon) ? "icon-" + icon : "")}>{["mail","settings","lock"].includes(icon) ? null : icon}</span>
                  {label}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-footer">
          <span className="demo-tag">
            <i />
            {t("Simulation environment", "Simulationsumgebung")}
          </span>
          <a href="/docs" target="_blank" rel="noreferrer">
            API Explorer ↗
          </a>
        </div>
      </aside>
      {menu && (
        <button
          className="mobile-overlay"
          aria-label={t("Close navigation", "Navigation schließen")}
          onClick={() => setMenu(false)}
        />
      )}
      <div className="portal-content">
        <header className="portal-header">
          <div className="breadcrumbs">
            <button
              type="button"
              className="menu-button"
              aria-expanded={menu}
              aria-label={t("Open menu", "Menü öffnen")}
              onClick={() => setMenu((v) => !v)}
            >
              ☰
            </button>
            <span className="portal-type">
              {user?.role === "private"
                ? "Private banking"
                : user?.role === "business"
                  ? t("Business banking", "Geschäftskunden")
                  : customer
                    ? t("Personal banking", "Privatkunden")
                    : t("Staff portal", "Mitarbeiterportal")}
            </span>
            <span className="slash">/</span>
            <b>{current}</b>
          </div>
          <div className="header-actions">
            <Language />
            {customer && (
              <Link
                to="/messages"
                className="message-icon"
                aria-label={t("Messages", "Nachrichten")}
              >
                <span className="header-mail icon-mail" aria-hidden="true" />
              </Link>
            )}
            <div className="profile-control">
              <button
                className="profile-button"
                aria-expanded={profile}
                data-testid="user-menu"
                onClick={() => setProfile((v) => !v)}
              >
                <span className="avatar" aria-hidden="true">
                  {user?.name
                    .split(" ")
                    .map((w) => w[0])
                    .slice(0, 2)
                    .join("")}
                </span>
                <span className="profile-name">{user?.name}</span>
                <span className="sr-only">
                  {t("User menu", "Benutzermenü")}
                </span>
                <svg
                  className="profile-chevron"
                  width="16"
                  height="16"
                  viewBox="0 0 16 16"
                  fill="none"
                  aria-hidden="true"
                  focusable="false"
                >
                  <path
                    d="M4 6 L8 10 L12 6"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
              {profile && (
                <div className="profile-dropdown">
                  <Link to="/settings">{t("My profile", "Mein Profil")}</Link>
                  <Link to="/security">{t("Security", "Sicherheit")}</Link>
                  <button
                    type="button"
                    onClick={logout}
                    disabled={loggingOut}
                    data-testid="logout"
                  >
                    {t("Sign out", "Abmelden")}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="portal-main" id="main-content">
          {children}
        </main>
        <footer className="portal-footer">
          {t(
            "Fictional banking simulation · Synthetic data only",
            "Fiktive Banksimulation · Nur Testdaten",
          )}
        </footer>
      </div>
    </div>
  );
}
function AccountRow({ a, hidden = false }: { a: Account; hidden?: boolean }) {
  const { t, lang } = useL();
  return (
    <Link
      to={"/accounts/" + a.id}
      className="account-row"
      testId={"account-" + a.id}
    >
      <span className="account-icon" aria-hidden="true">
        {a.currency === "USD" ? "$" : a.type === "savings" ? "◇" : "€"}
      </span>
      <span className="account-body">
        <b>{a.name}</b>
        <small>
          {mask(a.iban)} · {a.currency}
        </small>
      </span>
      <b className="account-amount">
        {hidden ? "••••••" : money(a.balanceMinor, a.currency, lang)}
      </b>
      <span className="chevron" aria-hidden="true">
        ›
      </span>
      <span className="sr-only">{t("View account", "Konto anzeigen")}</span>
    </Link>
  );
}
function TxRow({ tx }: { tx: Transaction }) {
  const { lang } = useL();
  return (
    <div className="tx-row" data-testid={"transaction-" + tx.id}>
      <span className="account-icon" aria-hidden="true">
        {tx.amountMinor > 0 ? "↓" : "↗"}
      </span>
      <div className="account-body">
        <b>{tx.description}</b>
        <small>
          {date(tx.date, lang)} · {tx.category}
        </small>
      </div>
      <span
        className={"account-amount " + (tx.amountMinor > 0 ? "positive" : "")}
      >
        {tx.amountMinor > 0 ? "+" : ""}
        {money(tx.amountMinor, tx.currency, lang)}
      </span>
    </div>
  );
}
function DashboardPage() {
  const { user } = useAuth(),
    { t, lang } = useL();
  const r = useData<Dashboard>("/api/dashboard"),
    [hide, setHide] = useState(false);
  return (
    <>
      <Intro
        title={
          t("Welcome, ", "Willkommen, ") +
          (user?.name.split(" ")[0] || "") +
          "."
        }
        subtitle={t(
          "Your accounts and activity at a glance.",
          "Ihre Konten und Aktivitäten auf einen Blick.",
        )}
        action={
          user?.customerId && (
            <Link to="/payments/new" className="primary">
              {t("New payment", "Neue Zahlung")} ↗
            </Link>
          )
        }
      />
      <DataState {...r} onRetry={r.reload}>
        {r.data &&
          (!user?.customerId ? (
            <Panel title={t("Staff workspace", "Mitarbeiterbereich")}>
              <div className="staff-links-grid">
                {[
                  ...(user?.role === "admin" ? [
                    ["/operations", "↗", t("Payment operations", "Zahlungsverkehr"), t("Review, authorize and settle payments.", "Zahlungen prüfen, freigeben und buchen.")],
                    ["/corporate-ops", "▦", t("Corporate operations", "Firmenkundengeschäft"), t("Process corporate batches and review clearing.", "Sammelaufträge und Clearing prüfen.")],
                    ["/product-ops", "◇", t("Product operations", "Produktverwaltung"), t("Review loans, deposits and product activity.", "Kredite, Festgeld und Produktaktivitäten prüfen.")],
                    ["/payment-messages", "▤", t("Message explorer", "Nachrichten-Explorer"), t("Inspect ISO 20022 messages.", "ISO-20022-Nachrichten untersuchen.")],
                  ] : []),
                  ["/customer-reviews", "◉", t("Customer reviews", "Kundenprüfung"), t("Review synthetic customer profiles.", "Fiktive Kundenprofile prüfen.")],
                ].map(([to, icon, title, desc]) => (
                  <Link to={to} key={to} className="staff-link">
                    <span className="product-symbol" aria-hidden="true">{icon}</span>
                    <div><h3>{title}</h3><p>{desc}</p></div>
                    <span className="chevron" aria-hidden="true">›</span>
                  </Link>
                ))}
              </div>
              <Link to={user?.role === "admin" ? "/operations" : "/customer-reviews"} className="primary staff-cta">{t("Open workspace", "Arbeitsbereich öffnen")} ↗</Link>
            </Panel>
          ) : (
            <>
              <DashboardWidgets widgets={{
                balance: (<section className="balance-hero">
                  <div className="balance-title">
                    <span>
                      {t("Total account balance · EUR", "Gesamtguthaben · EUR")}
                    </span>
                    <button
                      type="button"
                      aria-pressed={hide}
                      data-testid="balance-toggle"
                      onClick={() => setHide((v) => !v)}
                    >
                      {hide ? t("Show", "Anzeigen") : t("Hide", "Verbergen")}
                    </button>
                  </div>
                  <div className="total" data-testid="total-balance">
                    {hide
                      ? "€ ••••••"
                      : money(r.data.totalEURMinor, "EUR", lang)}
                  </div>
                  <div className="balance-bottom">
                    <div>
                      <small>{t("Accounts", "Konten")}</small>
                      <b>{r.data.accounts.length}</b>
                    </div>
                    <div>
                      <small>{t("Available · EUR", "Verfügbar · EUR")}</small>
                      <b>
                        {hide
                          ? "••••••"
                          : money(r.data.availableEURMinor, "EUR", lang)}
                      </b>
                    </div>
                  </div>
                </section>),
                actions: (<Panel title={t("Quick actions", "Schnellaktionen")}>
                  <Link className="action-row" to="/payments/new">
                    <span>↗</span>
                    {t("Make a payment", "Überweisung tätigen")} <b>›</b>
                  </Link>
                  <Link className="action-row" to="/beneficiaries">
                    <span>＋</span>
                    {t("Manage beneficiaries", "Empfänger verwalten")} <b>›</b>
                  </Link>
                  <Link className="action-row" to="/transactions">
                    <span>⇄</span>
                    {t("Review transactions", "Umsätze anzeigen")} <b>›</b>
                  </Link>
                  <Link className="action-row" to="/accounts">
                    <span>▤</span>
                    {t("Account statements", "Kontoauszüge")} <b>›</b>
                  </Link>
                </Panel>),
                accounts: (<Panel
                  title={t("Your accounts", "Ihre Konten")}
                  action={
                    <Link to="/accounts" className="inline-link">
                      {t("View all", "Alle anzeigen")} ↗
                    </Link>
                  }
                >
                  {r.data.accounts.length ? (
                    r.data.accounts.map((a) => (
                      <AccountRow key={a.id} a={a} hidden={hide} />
                    ))
                  ) : (
                    <Empty text={t("No accounts yet.", "Noch keine Konten.")} />
                  )}
                </Panel>),
                service: (<Panel title={t("Service overview", "Serviceübersicht")}>
                  <div className="service-grid">
                    <Link to="/beneficiaries">
                      <b>{r.data.beneficiaryCount}</b>
                      <small>{t("Beneficiaries", "Empfänger")}</small>
                    </Link>
                    <Link to="/messages">
                      <b>{r.data.unreadMessages}</b>
                      <small>
                        {t("Unread messages", "Ungelesene Nachrichten")}
                      </small>
                    </Link>
                    <Link to="/security">
                      <b>◇</b>
                      <small>
                        {t("Security centre", "Sicherheits-Center")}
                      </small>
                    </Link>
                    <Link to="/transactions">
                      <b>⇄</b>
                      <small>{t("Transaction exports", "Umsatzexport")}</small>
                    </Link>
                  </div>
                </Panel>),
                recent: (<Panel
                title={t("Recent transactions", "Letzte Umsätze")}
                action={
                  <Link to="/transactions" className="inline-link">
                    {t("View all", "Alle anzeigen")} ↗
                  </Link>
                }
              >
                {r.data.recentTransactions.length ? (
                  r.data.recentTransactions.map((tx) => (
                    <TxRow tx={tx} key={tx.id} />
                  ))
                ) : (
                  <Empty
                    text={t("No transactions yet.", "Noch keine Umsätze.")}
                  />
                )}
              </Panel>),
              }} />
              <p className="footnote">
                {t(
                  "EUR equivalents use fixed illustrative exchange rates.",
                  "EUR-Gegenwerte basieren auf festen Beispielkursen.",
                )}
              </p>
            </>
          ))}
      </DataState>
    </>
  );
}
function Accounts() {
  const { t, lang } = useL(),
    r = useData<Account[]>("/api/accounts");
  return (
    <>
      <Intro
        title={t("Your accounts", "Ihre Konten")}
        subtitle={t(
          "View balances, account details and statements.",
          "Kontostände, Details und Auszüge ansehen.",
        )}
      />
      <DataState {...r} onRetry={r.reload}>
        <div className="account-grid">
          {r.data?.map((a) => (
            <Link
              key={a.id}
              to={"/accounts/" + a.id}
              className="account-card panel"
              testId={"account-" + a.id}
            >
              <div className="panel-heading">
                <span className="account-icon">
                  {a.currency === "USD"
                    ? "$"
                    : a.type === "savings"
                      ? "◇"
                      : "€"}
                </span>
                <Status status={a.status} />
              </div>
              <h2>{a.name}</h2>
              <p className="muted">{mask(a.iban)}</p>
              <div className="card-balance">
                {money(a.balanceMinor, a.currency, lang)}
              </div>
              <div className="summary-row">
                <span>{t("Available", "Verfügbar")}</span>
                <b>{money(a.availableMinor, a.currency, lang)}</b>
              </div>
              <span className="inline-link">
                {t("Account details", "Kontodetails")} ↗
              </span>
            </Link>
          ))}
        </div>
        {r.data?.length === 0 && (
          <Empty
            text={t("No accounts available.", "Keine Konten vorhanden.")}
          />
        )}
      </DataState>
    </>
  );
}
function AccountDetail({ id }: { id: string }) {
  const { t, lang } = useL(),
    r = useData<Account>("/api/accounts/" + encodeURIComponent(id)),
    tx = useData<TxPage>(
      "/api/transactions?accountId=" + encodeURIComponent(id) + "&pageSize=5",
    ),
    [downloadError, setDownloadError] = useState(""),
    [copy, setCopy] = useState(false);
  async function exportPdf() {
    try {
      await download(
        "/api/accounts/" + id + "/statement",
        "eichenberg-" + id + "-statement.pdf",
      );
      setDownloadError("");
    } catch (e) {
      setDownloadError(errText(e));
    }
  }
  return (
    <>
      <Link to="/accounts" className="inline-link">
        {t("← All accounts", "← Alle Konten")}
      </Link>
      <div className="top-space">
        <DataState {...r} onRetry={r.reload}>
          {r.data && (
            <>
              <Intro
                title={r.data.name}
                subtitle={t(
                  "Account information and recent activity",
                  "Kontoinformationen und letzte Aktivitäten",
                )}
                action={
                  <div className="p0-action-bar">
                  <a className="secondary" target="_blank" rel="noopener noreferrer" href={"/statements/"+encodeURIComponent(id)} data-testid="open-statement-tab">{t("View statement","Kontoauszug ansehen")} ↗</a>
                  <button
                    className="primary"
                    type="button"
                    onClick={exportPdf}
                    data-testid="download-statement"
                  >
                    {t("Download statement", "Kontoauszug herunterladen")} ↓
                  </button></div>
                }
              />
              <ErrorBox error={downloadError} />
              <div className="dash-grid">
                <div className="balance-hero">
                  <small>{t("Booked balance", "Gebuchter Saldo")}</small>
                  <div className="total">
                    {money(r.data.balanceMinor, r.data.currency, lang)}
                  </div>
                  <div className="balance-bottom">
                    <div>
                      <small>
                        {t("Available balance", "Verfügbarer Saldo")}
                      </small>
                      <b>
                        {money(r.data.availableMinor, r.data.currency, lang)}
                      </b>
                    </div>
                    <div>
                      <small>{t("Currency", "Währung")}</small>
                      <b>{r.data.currency}</b>
                    </div>
                  </div>
                </div>
                <Panel title={t("Account details", "Kontodetails")}>
                  <ShadowAccount iban={r.data.iban}/>
                  <div className="summary-row">
                    <span>IBAN</span>
                    <b className="iban">{r.data.iban}</b>
                  </div>
                  <button
                    type="button"
                    className="text-button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(r.data!.iban);
                        setCopy(true);
                      } catch {
                        setCopy(false);
                      }
                    }}
                  >
                    {copy
                      ? t("Copied", "Kopiert")
                      : t("Copy IBAN", "IBAN kopieren")}
                  </button>
                  <div className="summary-row">
                    <span>{t("Status", "Status")}</span>
                    <Status status={r.data.status} />
                  </div>
                  <div className="form-actions">
                    <button
                      className="secondary"
                      onClick={() =>
                        download(
                          "/api/accounts/" +
                            id +
                            "/iso-statement?type=camt.053",
                          "statement-camt.053.xml",
                        ).catch((e) => setDownloadError(errText(e)))
                      }
                    >
                      camt.053 XML ↓
                    </button>
                    <button
                      className="secondary"
                      onClick={() =>
                        download(
                          "/api/accounts/" +
                            id +
                            "/iso-statement?type=camt.052",
                          "report-camt.052.xml",
                        ).catch((e) => setDownloadError(errText(e)))
                      }
                    >
                      camt.052 XML ↓
                    </button>
                  </div>
                </Panel>
              </div>
              <Panel
                title={t("Recent transactions", "Letzte Umsätze")}
                action={
                  <Link
                    to={"/transactions?accountId=" + id}
                    className="inline-link"
                  >
                    {t("View all", "Alle anzeigen")} ↗
                  </Link>
                }
              >
                <DataState {...tx} onRetry={tx.reload}>
                  {tx.data?.items.length ? (
                    tx.data.items.map((x) => <TxRow key={x.id} tx={x} />)
                  ) : (
                    <Empty text={t("No transactions", "Keine Umsätze")} />
                  )}
                </DataState>
              </Panel>
            </>
          )}
        </DataState>
      </div>
    </>
  );
}
const blankBen = {
  name: "",
  iban: "",
  country: "DE",
  currency: "EUR",
  nickname: "",
};
function Beneficiaries() {
  const { t } = useL(),
    r = useData<Beneficiary[]>("/api/beneficiaries"),
    [form, setForm] = useState(blankBen),
    [editing, setEditing] = useState<string | null>(null),
    [show, setShow] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [verification, setVerification] = useState<{
      id: string;
      challenge: Challenge;
    } | null>(null),
    [code, setCode] = useState(""),
    [deleting, setDeleting] = useState<Beneficiary | null>(null);
  function start(b?: Beneficiary) {
    setForm(
      b
        ? {
            name: b.name,
            iban: b.iban,
            country: b.country,
            currency: b.currency,
            nickname: b.nickname,
          }
        : blankBen,
    );
    setEditing(b?.id || null);
    setShow(true);
    setError("");
    setMessage("");
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api(
        editing ? "/api/beneficiaries/" + editing : "/api/beneficiaries",
        editing ? "PATCH" : "POST",
        form,
      );
      setShow(false);
      setMessage(t("Beneficiary saved.", "Empfänger gespeichert."));
      r.reload();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }
  async function verifyStart(id: string) {
    setBusy(true);
    setError("");
    try {
      const challenge = await api<Challenge>(
        "/api/beneficiaries/" + id + "/verification",
        "POST",
      );
      setVerification({ id, challenge });
      setCode("");
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }
  async function verify(e: FormEvent) {
    e.preventDefault();
    if (!verification) return;
    setBusy(true);
    setError("");
    try {
      await api("/api/beneficiaries/" + verification.id + "/verify", "POST", {
        challengeId: verification.challenge.challengeId,
        code,
      });
      setVerification(null);
      setMessage(t("Beneficiary verified.", "Empfänger bestätigt."));
      r.reload();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (!deleting) return;
    setBusy(true);
    setError("");
    try {
      await api("/api/beneficiaries/" + deleting.id, "DELETE");
      setDeleting(null);
      setMessage(t("Beneficiary deleted.", "Empfänger gelöscht."));
      r.reload();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }
  const update = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));
  return (
    <>
      <Intro
        title={t("Beneficiaries", "Empfänger")}
        subtitle={t(
          "Manage your saved payment recipients.",
          "Gespeicherte Zahlungsempfänger verwalten.",
        )}
        action={
          <button
            type="button"
            className="primary"
            data-testid="add-beneficiary"
            onClick={() => start()}
          >
            {t("Add beneficiary", "Empfänger hinzufügen")} ＋
          </button>
        }
      />
      {message && <Success>{message}</Success>}
      <ErrorBox error={error} />
      {show && (
        <Panel
          title={
            editing
              ? t("Edit beneficiary", "Empfänger bearbeiten")
              : t("New beneficiary", "Neuer Empfänger")
          }
          className="form-panel"
        >
          <form onSubmit={submit} className="form-grid">
            <Field
              id="beneficiary-name"
              label={t("Recipient name", "Empfängername")}
              value={form.name}
              onChange={(e) => update("name", e.target.value)}
              required
              minLength={2}
            />
            <Field
              id="beneficiary-nickname"
              label={t("Nickname (optional)", "Spitzname (optional)")}
              value={form.nickname}
              onChange={(e) => update("nickname", e.target.value)}
            />
            <div className="span-two">
              <Field
                id="beneficiary-iban"
                label={t("Demo IBAN", "Demo-IBAN")}
                value={form.iban}
                placeholder="DE00 0000 0000 0000 0000 00"
                onChange={(e) => update("iban", e.target.value)}
                required
              />
              <small className="muted">
                {t(
                  "Format validation only; use fictional identifiers.",
                  "Nur Formatprüfung; fiktive Kennungen verwenden.",
                )}
              </small>
            </div>
            <div className="field">
              <label htmlFor="ben-country">{t("Country", "Land")}</label>
              <select
                id="ben-country"
                value={form.country}
                onChange={(e) => update("country", e.target.value)}
              >
                {[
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
                ].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="ben-currency">{t("Currency", "Währung")}</label>
              <select
                id="ben-currency"
                value={form.currency}
                onChange={(e) => update("currency", e.target.value)}
              >
                {["EUR", "USD", "GBP", "CHF", "INR", "SGD"].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="form-actions span-two">
              <button className="primary" type="submit" disabled={busy}>
                {t("Save beneficiary", "Empfänger speichern")}
              </button>
              <button
                className="secondary"
                type="button"
                onClick={() => {
                  setShow(false);
                  setError("");
                }}
              >
                {t("Cancel", "Abbrechen")}
              </button>
            </div>
          </form>
        </Panel>
      )}
      {verification && (
        <Panel
          title={t("Verify beneficiary", "Empfänger bestätigen")}
          className="form-panel"
        >
          <form onSubmit={verify}>
            <div className="demo-code">
              {t("Demo verification code", "Demo-Code")}:{" "}
              <b>{verification.challenge.demoCode}</b>
            </div>
            <Field
              id="ben-otp"
              label={t("Verification code", "Bestätigungscode")}
              pattern="[0-9]{6}"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              required
            />
            <div className="form-actions">
              <button className="primary" disabled={busy}>
                {t("Confirm verification", "Verifizierung bestätigen")}
              </button>
              <button
                className="secondary"
                type="button"
                onClick={() => setVerification(null)}
              >
                {t("Cancel", "Abbrechen")}
              </button>
            </div>
          </form>
        </Panel>
      )}
      {deleting && (
        <Panel
          title={t("Delete beneficiary?", "Empfänger löschen?")}
          className="form-panel"
        >
          <p>
            {deleting.name} · {mask(deleting.iban)}
          </p>
          <div className="form-actions">
            <button
              type="button"
              className="danger"
              disabled={busy}
              onClick={remove}
              data-testid="confirm-delete"
            >
              {t("Delete beneficiary", "Empfänger löschen")}
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => setDeleting(null)}
            >
              {t("Cancel", "Abbrechen")}
            </button>
          </div>
        </Panel>
      )}
      <Panel title={t("Saved beneficiaries", "Gespeicherte Empfänger")}>
        <DataState {...r} onRetry={r.reload}>
          {r.data?.length ? (
            r.data.map((b) => (
              <div
                className="beneficiary-row"
                key={b.id}
                data-testid={"beneficiary-" + b.id}
              >
                <span className="avatar large">
                  {b.name
                    .split(" ")
                    .map((w) => w[0])
                    .slice(0, 2)
                    .join("")}
                </span>
                <div className="account-body">
                  <b>{b.name}</b>
                  <small>
                    {mask(b.iban)} · {b.country} · {b.currency}
                    {b.nickname ? " · " + b.nickname : ""}
                  </small>
                  <Status status={b.status} />
                </div>
                <div className="row-actions">
                  {b.status === "unverified" && (
                    <button
                      className="secondary"
                      onClick={() => verifyStart(b.id)}
                      disabled={busy}
                    >
                      {t("Verify", "Bestätigen")}
                    </button>
                  )}
                  <button
                    className="secondary"
                    type="button"
                    onClick={() => start(b)}
                  >
                    {t("Edit", "Bearbeiten")}
                  </button>
                  <button
                    className="text-button destructive"
                    type="button"
                    onClick={() => setDeleting(b)}
                  >
                    {t("Delete", "Löschen")}
                  </button>
                </div>
              </div>
            ))
          ) : (
            <Empty
              text={t(
                "No saved beneficiaries.",
                "Keine gespeicherten Empfänger.",
              )}
              action={
                <button
                  type="button"
                  className="secondary"
                  onClick={() => start()}
                >
                  {t("Add beneficiary", "Empfänger hinzufügen")}
                </button>
              }
            />
          )}
        </DataState>
      </Panel>
    </>
  );
}
function Messages() {
  const { t, lang } = useL(),
    r = useData<Notification[]>("/api/notifications"),
    [filter, setFilter] = useState("all"),
    [error, setError] = useState("");
  async function mark(id: string) {
    try {
      await api("/api/notifications/" + id + "/read", "PATCH");
      r.reload();
    } catch (e) {
      setError(errText(e));
    }
  }
  const items = r.data?.filter((n) => filter === "all" || !n.read) || [];
  return (
    <>
      <Intro
        title={t("Messages", "Nachrichten")}
        subtitle={t(
          "Account and security notifications.",
          "Konto- und Sicherheitsnachrichten.",
        )}
      />
      <ErrorBox error={error} />
      <Panel
        title={t("Inbox", "Posteingang")}
        action={
          <div className="seg-control">
            <button
              type="button"
              aria-pressed={filter === "all"}
              onClick={() => setFilter("all")}
            >
              {t("All", "Alle")}
            </button>
            <button
              type="button"
              aria-pressed={filter === "unread"}
              onClick={() => setFilter("unread")}
            >
              {t("Unread", "Ungelesen")}
            </button>
          </div>
        }
      >
        <DataState {...r} onRetry={r.reload}>
          {items.length ? (
            items.map((n) => (
              <article
                className={"message-row " + (!n.read ? "unread" : "")}
                key={n.id}
                data-testid={"message-" + n.id}
              >
                <div className="message-body">
                  <div>
                    <h3>{n.title}</h3>
                    {!n.read && (
                      <span className="status pending">{t("New", "Neu")}</span>
                    )}
                  </div>
                  <p>{n.body}</p>
                  <small>{date(n.date, lang)}</small>
                </div>
                {!n.read && (
                  <button className="secondary" onClick={() => mark(n.id)}>
                    {t("Mark as read", "Als gelesen markieren")}
                  </button>
                )}
              </article>
            ))
          ) : (
            <Empty
              text={t(
                "No messages in this view.",
                "Keine Nachrichten in dieser Ansicht.",
              )}
            />
          )}
        </DataState>
      </Panel>
    </>
  );
}
function Settings() {
  const { t, lang, setLang } = useL(),
    { user, setUser } = useAuth(),
    [name, setName] = useState(user?.name || ""),
    [current, setCurrent] = useState(""),
    [pw, setPw] = useState(""),
    [msg, setMsg] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMsg("");
    try {
      const u = await api<User>("/api/me", "PATCH", { name, language: lang });
      setUser(u);
      setMsg(t("Profile saved.", "Profil gespeichert."));
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }
  async function change(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMsg("");
    try {
      await api("/api/me/password", "POST", {
        currentPassword: current,
        newPassword: pw,
      });
      setCurrent("");
      setPw("");
      setMsg(
        t(
          "Password changed. Other sessions have been revoked.",
          "Passwort geändert. Andere Sitzungen wurden beendet.",
        ),
      );
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Intro
        title={t("Settings", "Einstellungen")}
        subtitle={t(
          "Manage your profile and banking preferences.",
          "Profil und Banking-Einstellungen verwalten.",
        )}
      />
      {msg && <Success>{msg}</Success>}
      <ErrorBox error={error} />
      <div className="settings-grid">
        <Panel title={t("Profile", "Profil")}>
          <form onSubmit={save}>
            <Field
              id="profile-name"
              label={t("Display name", "Anzeigename")}
              value={name}
              onChange={(e) => setName(e.target.value)}
              minLength={2}
              maxLength={80}
              required
            />
            <Field
              id="profile-email"
              label={t("Demo email", "Demo-E-Mail")}
              value={user?.email || ""}
              readOnly
            />
            <div className="field">
              <label htmlFor="settings-language">
                {t("Language", "Sprache")}
              </label>
              <select
                id="settings-language"
                value={lang}
                onChange={(e) => setLang(e.target.value as Lang)}
              >
                <option value="en">English</option>
                <option value="de">Deutsch</option>
              </select>
            </div>
            <button className="primary" disabled={busy}>
              {t("Save profile", "Profil speichern")}
            </button>
          </form>
        </Panel>
        <Panel title={t("Change password", "Passwort ändern")}>
          <form onSubmit={change}>
            <PasswordField
              id="current-password"
              label={t("Current password", "Aktuelles Passwort")}
              value={current}
              onChange={setCurrent}
            />
            <PasswordField
              id="new-password"
              label={t("New password", "Neues Passwort")}
              value={pw}
              onChange={setPw}
              autoComplete="new-password"
            />
            <p className="footnote">
              {t(
                "At least 10 characters, including a letter and number.",
                "Mindestens 10 Zeichen, darunter ein Buchstabe und eine Zahl.",
              )}
            </p>
            <button className="primary" disabled={busy}>
              {t("Update password", "Passwort aktualisieren")}
            </button>
          </form>
        </Panel>
      </div>
    </>
  );
}
function SecurityPage() {
  const { t, lang } = useL(),
    r = useData<Security>("/api/me/security"),
    [error, setError] = useState("");
  async function revoke(id: string) {
    try {
      await api("/api/me/sessions/" + id, "DELETE");
      r.reload();
    } catch (e) {
      setError(errText(e));
    }
  }
  return (
    <>
      <Intro
        title={t("Security centre", "Sicherheits-Center")}
        subtitle={t(
          "Review sessions and account security activity.",
          "Sitzungen und Sicherheitsaktivitäten prüfen.",
        )}
      />
      <ErrorBox error={error} />
      <DataState {...r} onRetry={r.reload}>
        <Panel
          title={t("Active sessions", "Aktive Sitzungen")}
          className="form-panel"
        >
          {r.data?.sessions.map((s) => (
            <div className="beneficiary-row" key={s.id}>
              <span className="account-icon">◇</span>
              <div className="account-body">
                <b>
                  {s.current
                    ? t("Current session", "Aktuelle Sitzung")
                    : t("Other session", "Andere Sitzung")}
                </b>
                <small>{date(s.createdAt, lang)}</small>
              </div>
              {s.current ? (
                <Status status="active" />
              ) : (
                <button className="secondary" onClick={() => revoke(s.id)}>
                  {t("Revoke", "Beenden")}
                </button>
              )}
            </div>
          ))}
        </Panel>
        <Panel
          title={t(
            "Security and activity history",
            "Sicherheits- und Aktivitätsverlauf",
          )}
        >
          {r.data?.events.length ? (
            r.data.events.map((e) => (
              <div className="tx-row" key={e.id}>
                <span className="account-icon">◇</span>
                <div className="account-body">
                  <b>{e.type.replaceAll("_", " ")}</b>
                  <small>
                    {new Date(e.createdAt).toLocaleString(
                      lang === "de" ? "de-DE" : "en-GB",
                    )}
                  </small>
                </div>
              </div>
            ))
          ) : (
            <Empty
              text={t("No recorded activity.", "Keine Aktivitäten erfasst.")}
            />
          )}
        </Panel>
      </DataState>
    </>
  );
}
function NotFound() {
  const { t } = useL();
  return (
    <div className="not-found">
      <h1>404</h1>
      <p>
        {t(
          "This page is not available for your session.",
          "Diese Seite ist für Ihre Sitzung nicht verfügbar.",
        )}
      </p>
      <Link to="/" className="primary">
        {t("Back to home", "Zur Startseite")} ↗
      </Link>
    </div>
  );
}
function App() {
  const [lang, setLangState] = useState<Lang>(
      localStorage.getItem("eb-language") === "de" ? "de" : "en",
    ),
    [user, setUser] = useState<User | null>(null),
    [ready, setReady] = useState(false),
    [path, setPath] = useState(location.pathname + location.search);
  const setLang = (v: Lang) => {
    setLangState(v);
    localStorage.setItem("eb-language", v);
    document.documentElement.lang = v;
  };
  const navigate = useCallback((p: string) => {
    if (location.pathname + location.search !== p) {
      if (p !== "/login" && !window.dispatchEvent(new Event("eb-before-navigate",{cancelable:true}))) return;
      history.pushState({}, "", p);
    }
    setPath(p);
    window.scrollTo(0, 0);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  useEffect(() => {
    let active = true;
    restoreSession()
      .then((s) => {
        if (active) setUser(s.user);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setReady(true);
      });
    const pop = () => {
      setPath(location.pathname + location.search);
      window.scrollTo(0, 0);
    };
    const expire = () => {
      setSession(null);
      setUser(null);
      navigate("/login");
    };
    window.addEventListener("popstate", pop);
    window.addEventListener("eb-session-expired", expire);
    const signedOut = (e: StorageEvent) => { if(e.key === "eb-session-event" && e.newValue) expire(); };
    window.addEventListener("storage", signedOut);
    return () => {
      active = false;
      window.removeEventListener("popstate", pop);
      window.removeEventListener("eb-session-expired", expire);
      window.removeEventListener("storage", signedOut);
    };
  }, [navigate]);
  const page = path.split("?")[0];
  const protect = protectedPath(page);
  useEffect(() => {
    if (ready && protect && !user) navigate("/login");
  }, [ready, protect, user, navigate]);
  let content: ReactNode;
  if (!ready)
    content = (
      <div className="initial-loading">
        <Brand dark />
        <Loading />
      </div>
    );
  else if (protect && !user) content = <Loading />;
  else if (protect && user) {
    const customer = !!user.customerId;
    let p: ReactNode;
    const delegated =
      user.role === "business" && user.corporateRole !== "owner";
    if (page === "/dashboard")
      p = delegated ? <CorporatePage /> : <DashboardPage />;
    else if (page === "/corporate" && user.role === "business")
      p = <CorporatePage />;
    else if (page === "/products" && ["retail", "private"].includes(user.role))
      p = <ProductsPage />;
    else if (page === "/corporate-ops" && user.role === "admin")
      p = <CorporateOpsPage />;
    else if (page === "/product-ops" && user.role === "admin")
      p = <ProductOpsPage />;
    else if (
      ["/corporate", "/products", "/corporate-ops", "/product-ops"].includes(
        page,
      )
    )
      p = <NotFound />;
    else if (
      delegated &&
      ["/payments", "/cards", "/mandates", "/disputes", "/beneficiaries"].some(
        (x) => page === x || page.startsWith(x + "/"),
      )
    )
      p = <NotFound />;
    else if (page === "/settings") p = <Settings />;
    else if (page === "/security") p = <SecurityPage />;
    else if (page === "/operations" && user.role === "admin")
      p = <OperationsPage />;
    else if (page === "/payment-messages" && user.role === "admin")
      p = <MessageExplorer />;
    else if (
      page === "/customer-reviews" &&
      ["admin", "advisor"].includes(user.role)
    )
      p = <CustomerReviews />;
    else if (!customer) p = <NotFound />;
    else if (page === "/payments" || page.startsWith("/payments/"))
      p = <PaymentsPage key={page} page={page} />;
    else if (page === "/cards") p = <CardsPage />;
    else if (page === "/mandates") p = <MandatesPage />;
    else if (page === "/disputes") p = <DisputesPage />;
    else if (page === "/accounts") p = <Accounts />;
    else if (page.startsWith("/accounts/"))
      p = <AccountDetail key={page} id={decodeURIComponent(page.slice(10))} />;
    else if (page === "/transactions") p = <Transactions />;
    else if (page === "/documents") p = <DocumentsPage />;
    else if (page.startsWith("/documents/")) p = <DocumentDetail key={page} id={decodeURIComponent(page.slice(11))} />;
    else if (page.startsWith("/statements/")) p = <StatementPreview key={page} id={decodeURIComponent(page.slice(12))} />;
    else if (page === "/beneficiaries") p = <Beneficiaries />;
    else if (page === "/messages") p = <Messages />;
    else p = <NotFound />;
    content = <Shell>{p}</Shell>;
  } else if (page === "/") content = <Home />;
  else if (["/personal", "/private", "/business"].includes(page))
    content = <PublicProduct kind={page.slice(1)} />;
  else if (page === "/currency") content = <Currency />;
  else if (page === "/help") content = <Help />;
  else if (page === "/login") content = <Login />;
  else if (page === "/register") content = <Register />;
  else if (page === "/forgot-password") content = <Forgot />;
  else content = <NotFound />;
  return (
    <Locale.Provider
      value={{ lang, t: (en, de) => (lang === "de" ? de : en), setLang }}
    >
      <Auth.Provider value={{ user, setUser, navigate, path }}>
        {content}
      </Auth.Provider>
    </Locale.Provider>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
