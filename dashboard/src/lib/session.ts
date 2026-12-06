import { api, ApiError } from "./api";

export type SessionUser = {
  id: string;
  email: string;
  role: "admin" | "developer" | "viewer";
};

async function withSessionLock<T>(operation: () => Promise<T>): Promise<T> {
  return navigator.locks
    ? navigator.locks.request("agentlock-session", operation)
    : operation();
}

let pendingSession: Promise<SessionUser> | undefined;

export function getSession() {
  pendingSession ??= withSessionLock(async () => {
    try {
      return await api.get<SessionUser>("/v1/auth/me");
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401) throw error;
      return api.post<SessionUser>("/v1/auth/refresh");
    }
  }).finally(() => {
    pendingSession = undefined;
  });
  return pendingSession;
}

export function login(email: string, password: string) {
  return withSessionLock(() => api.post<SessionUser>("/v1/auth/login", { email, password }));
}

export function logout() {
  return withSessionLock(() => api.post<void>("/v1/auth/logout"));
}
