import type { User } from "./contracts";

interface SessionData {
  user: User;
  accessToken: string;
}

interface ApiEnvelope<T> {
  data: T;
  error?: { message?: string };
}

let accessToken = "";
let pendingRefresh: Promise<SessionData> | null = null;
let onSessionExpired = () => {};
export class HttpError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export function sessionExpired(callback: () => void) {
  onSessionExpired = callback;
}

async function decode<T>(response: Response): Promise<T> {
  const content: ApiEnvelope<T> = await response.json();
  if (!response.ok)
    throw new HttpError(
      content.error?.message ?? "Request failed.",
      response.status,
    );
  return content.data;
}
async function refreshSession(): Promise<SessionData> {
  const response = await fetch("/api/v1/auth/refresh", {
    method: "POST",
    credentials: "same-origin",
  });
  const session = await decode<SessionData>(response);
  accessToken = session.accessToken;
  return session;
}

export function restoreSession(): Promise<SessionData> {
  if (pendingRefresh) return pendingRefresh;
  pendingRefresh = (
    navigator.locks
      ? navigator.locks.request("stockroom-session-refresh", refreshSession)
      : refreshSession()
  ).finally(() => {
    pendingRefresh = null;
  });
  return pendingRefresh;
}

export async function login(email: string, password: string) {
  const session = await decode<SessionData>(
    await fetch("/api/v1/auth/login", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    }),
  );
  accessToken = session.accessToken;
  return session.user;
}
export async function logout() {
  await fetch("/api/v1/auth/logout", {
    method: "POST",
    credentials: "same-origin",
  });
  accessToken = "";
}
export async function response(
  path: string,
  options: RequestInit = {},
  canRefreshSession = true,
): Promise<Response> {
  const headers = new Headers(options.headers);
  if (accessToken) headers.set("Authorization", "Bearer " + accessToken);
  const result = await fetch("/api/v1" + path, {
    ...options,
    headers,
    credentials: "same-origin",
  });
  if (result.status === 401 && canRefreshSession) {
    try {
      await restoreSession();
      return response(path, options, false);
    } catch {
      accessToken = "";
      onSessionExpired();
    }
  }
  return result;
}
export async function api<T = unknown>(
  path: string,
  method = "GET",
  body?: unknown,
  requestId?: string,
): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (method !== "GET")
    headers["Idempotency-Key"] = requestId ?? crypto.randomUUID();
  return decode<T>(
    await response(path, {
      method,
      headers,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    }),
  );
}
export async function download(path: string, name: string) {
  const result = await response(path);
  if (!result.ok) {
    throw new HttpError("Export could not be completed.", result.status);
  }
  const url = URL.createObjectURL(await result.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
