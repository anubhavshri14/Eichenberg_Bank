export type User = {
  id: string;
  username: string;
  name: string;
  role: string;
  corporateRole?: string;
  customerId: string | null;
  email: string;
  mfa: boolean;
};
export type Account = {
  id: string;
  customerId: string;
  name: string;
  type: string;
  iban: string;
  currency: string;
  balanceMinor: number;
  availableMinor: number;
  status: string;
};
export type Transaction = {
  id: string;
  accountId: string;
  date: string;
  description: string;
  category: string;
  amountMinor: number;
  currency: string;
  status: string;
  reference: string;
};
export type Beneficiary = {
  id: string;
  customerId: string;
  name: string;
  iban: string;
  country: string;
  currency: string;
  nickname: string;
  status: string;
};
export type Notification = {
  id: string;
  title: string;
  body: string;
  date: string;
  read: boolean;
};
export type Challenge = {
  challengeId: string;
  demoCode: string;
  expiresIn: number;
  mfaRequired?: boolean;
  status?: string;
};
export type Dashboard = {
  accounts: Account[];
  totalEURMinor: number;
  availableEURMinor: number;
  recentTransactions: Transaction[];
  beneficiaryCount: number;
  unreadMessages: number;
};
export type TxPage = {
  items: Transaction[];
  total: number;
  page: number;
  pageSize: number;
};
export type Security = {
  sessions: { id: string; createdAt: string; current: boolean }[];
  events: { id: string; type: string; createdAt: string }[];
};
type Session = { accessToken: string; expiresIn: number; user: User };
let token: string | null = null;
let refreshing: Promise<Session> | null = null;
export class APIError extends Error {
  status: number;
  code: string;
  fields?: { field: string; message: string }[];
  constructor(status: number, data: any) {
    super(data?.message || "Request failed");
    this.status = status;
    this.code = data?.code || "request_failed";
    this.fields = data?.fields;
  }
}
export function setSession(s: Session | null) {
  token = s?.accessToken || null;
}
async function request<T>(
  route: string,
  options: RequestInit = {},
  retry = true,
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", "Bearer " + token);
  const res = await fetch(route, {
    ...options,
    headers,
    credentials: "same-origin",
  });
  if (res.status === 401 && retry && !route.startsWith("/api/auth/")) {
    try {
      await restoreSession();
      return request<T>(route, options, false);
    } catch {
      token = null;
      window.dispatchEvent(new Event("eb-session-expired"));
      throw new APIError(401, {
        message: "Session expired. Please sign in.",
        code: "session_expired",
      });
    }
  }
  if (!res.ok) {
    throw new APIError(
      res.status,
      await res.json().catch(() => ({ message: "Request failed" })),
    );
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}
export function api<T>(route: string, method = "GET", body?: unknown) {
  return request<T>(route, {
    method,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}
export async function restoreSession() {
  if (!refreshing)
    refreshing = (navigator.locks
      ? (async () => await navigator.locks.request("eb-refresh-session", () => request<Session>("/api/auth/refresh",{method:"POST"},false)))()
      : request<Session>("/api/auth/refresh",{method:"POST"},false))
      .then((s) => {
        setSession(s);
        return s;
      })
      .finally(() => {
        refreshing = null;
      });
  return refreshing;
}
export async function signIn(challengeId: string, code: string) {
  const s = await api<Session>("/api/auth/verify", "POST", {
    challengeId,
    code,
  });
  setSession(s);
  return s.user;
}
export async function signOut() {
  try {
    await api("/api/auth/logout", "POST");
  } finally {
    setSession(null);
    try { localStorage.setItem("eb-session-event", JSON.stringify({type:"logout",at:Date.now(),nonce:Math.random()})); } catch {}
  }
}
export async function download(route: string, name: string) {
  let headers = token ? { Authorization: "Bearer " + token } : undefined;
  let res = await fetch(route, { headers, credentials: "same-origin" });
  if (res.status === 401) {
    await restoreSession();
    headers = token ? { Authorization: "Bearer " + token } : undefined;
    res = await fetch(route, { headers, credentials: "same-origin" });
  }
  if (!res.ok)
    throw new APIError(res.status, await res.json().catch(() => ({})));
  const url = URL.createObjectURL(await res.blob()),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
