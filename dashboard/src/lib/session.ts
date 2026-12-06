import { api } from "./api";

export type SessionUser = {
  id: string;
  email: string;
  role: "admin" | "developer" | "viewer";
};

const SESSION_LOCK_NAME = "agentlock-session";
let pendingSession: Promise<SessionUser> | undefined;

async function withSessionLock<T>(operation: () => Promise<T>): Promise<T> {
  if (typeof navigator !== "undefined" && navigator.locks) {
    return await navigator.locks.request(SESSION_LOCK_NAME, operation);
  }
  return await operation();
}

export function getSession(): Promise<SessionUser> {
  pendingSession ??= api
    .get<SessionUser>("/v1/auth/me")
    .finally(() => {
      pendingSession = undefined;
    });
  return pendingSession;
}

export function login(email: string, password: string): Promise<SessionUser> {
  return withSessionLock(() =>
    api.post<SessionUser>("/v1/auth/login", { email, password })
  );
}

export function logout(): Promise<void> {
  return withSessionLock(() => api.post<void>("/v1/auth/logout"));
}
