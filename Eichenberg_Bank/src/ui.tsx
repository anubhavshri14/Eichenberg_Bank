import React, {
  useEffect,
  useState,
  useContext,
  createContext,
  type ReactNode,
} from "react";
import { api, APIError, type User } from "./api";
export type Lang = "en" | "de";
export const Locale = createContext<{
  lang: Lang;
  t: (en: string, de: string) => string;
  setLang: (v: Lang) => void;
}>({ lang: "en", t: (e) => e, setLang: () => {} });
export const useL = () => useContext(Locale);
export const Auth = createContext<{
  user: User | null;
  setUser: (u: User | null) => void;
  navigate: (path: string) => void;
  path: string;
}>({ user: null, setUser: () => {}, navigate: () => {}, path: "/" });
export const useAuth = () => useContext(Auth);
export const money = (amount: number, currency = "EUR", lang: Lang = "en") =>
  new Intl.NumberFormat(lang === "de" ? "de-DE" : "en-GB", {
    style: "currency",
    currency,
  }).format(amount / 100);
export const date = (value: string, lang: Lang = "en") =>
  new Intl.DateTimeFormat(lang === "de" ? "de-DE" : "en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value.includes("T") ? value : value + "T12:00:00Z"));
export const mask = (iban: string) => {
  const compact = iban.replace(/\s/g, "");
  return compact.slice(0, 4) + " •••• " + compact.slice(-4);
};
export const errText = (e: unknown) =>
  e instanceof APIError && e.fields?.length
    ? e.fields.map((x) => x.field + ": " + x.message).join(" · ")
    : e instanceof Error
      ? e.message
      : "Request failed.";
export function Brand({ dark = false }: { dark?: boolean }) {
  return (
    <span className={"brand " + (dark ? "brand-dark" : "")}>
      <span className="brand-crest" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <span className="brand-word">
        eichenberg<small>BANK</small>
      </span>
    </span>
  );
}
export function Link({
  to,
  children,
  className = "",
  testId,
  ...rest
}: {
  to: string;
  children: ReactNode;
  className?: string;
  testId?: string;
  "aria-label"?: string;
  "aria-current"?: "page";
}) {
  const { navigate } = useAuth();
  return (
    <a
      href={to}
      className={className}
      data-testid={testId}
      {...rest}
      onClick={(e) => {
        if (!e.metaKey && !e.ctrlKey && e.button === 0) {
          e.preventDefault();
          navigate(to);
        }
      }}
    >
      {children}
    </a>
  );
}
export function Language() {
  const { lang, setLang } = useL();
  return (
    <select
      className="language"
      aria-label={lang === "de" ? "Sprache" : "Language"}
      data-testid="language"
      value={lang}
      onChange={(e) => setLang(e.target.value as Lang)}
    >
      <option value="en">EN</option>
      <option value="de">DE</option>
    </select>
  );
}
export function ErrorBox({ error }: { error: string }) {
  return error ? (
    <div className="notice error" role="alert" data-testid="error-message">
      {error}
    </div>
  ) : null;
}
export function Success({ children }: { children: ReactNode }) {
  return (
    <div className="notice success" role="status">
      {children}
    </div>
  );
}
export function Loading() {
  const { t } = useL();
  return (
    <div className="loading" role="status">
      <span className="spinner" />
      {t("Loading…", "Wird geladen…")}
    </div>
  );
}
export function useData<T>(url: string) {
  const [data, setData] = useState<T | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [version, setVersion] = useState(0);
  useEffect(() => {
    let live = true;
    setLoading(true);
    setError("");
    api<T>(url)
      .then((d) => {
        if (live) setData(d);
      })
      .catch((e) => {
        if (live) setError(errText(e));
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [url, version]);
  return {
    data,
    error,
    loading,
    reload: () => setVersion((v) => v + 1),
    setData,
  };
}
export function DataState({
  loading,
  error,
  onRetry,
  children,
}: {
  loading: boolean;
  error: string;
  onRetry: () => void;
  children: ReactNode;
}) {
  const { t } = useL();
  if (loading) return <Loading />;
  if (error)
    return (
      <div>
        <ErrorBox error={error} />
        <button type="button" className="secondary" onClick={onRetry}>
          {t("Try again", "Erneut versuchen")}
        </button>
      </div>
    );
  return <>{children}</>;
}
export function Empty({ text, action }: { text: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <span aria-hidden="true">◇</span>
      <p>{text}</p>
      {action}
    </div>
  );
}
export function Intro({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-intro">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
export function Panel({
  title,
  action,
  children,
  className = "",
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={"panel " + className}>
      <div className="panel-heading">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
export function Status({ status }: { status: string }) {
  const { t } = useL();
  const map: Record<string, string> = {
    active: t("Active", "Aktiv"),
    booked: t("Booked", "Gebucht"),
    pending: t("Pending", "Ausstehend"),
    verified: t("Verified", "Bestätigt"),
    unverified: t("Unverified", "Nicht bestätigt"),
  };
  return (
    <span
      className={
        "status " +
        (["pending", "unverified"].includes(status) ? "pending" : "")
      }
    >
      {map[status] || status}
    </span>
  );
}
export function Field({
  label,
  id,
  ...props
}: {
  label: string;
  id: string;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} {...props} />
    </div>
  );
}
