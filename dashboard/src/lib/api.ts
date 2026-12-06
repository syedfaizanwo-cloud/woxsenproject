const BROWSER_REQUEST_HEADER = "X-AgentLock-Request";
const SESSION_LOCK_NAME = "agentlock-session";
let refreshRequest: Promise<boolean> | undefined;

async function refreshSession(): Promise<boolean> {
  const refresh = async () => {
    try {
      await request<unknown>("/v1/auth/refresh", { method: "POST" }, false);
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        return false;
      }
      throw error;
    }
  };

  if (typeof navigator !== "undefined" && navigator.locks) {
    return navigator.locks.request(SESSION_LOCK_NAME, refresh);
  }
  return refresh();
}

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  retryAfterRefresh = true,
  timeoutMs = 10_000
): Promise<T> {
  try {
    const response = await fetch(
      path.startsWith("/") ? path : `/${path}`,
      {
        ...options,
        credentials: "include",
        redirect: "error",
        signal: options.signal ?? AbortSignal.timeout(timeoutMs),
        headers: {
          ...(options.body ? { "Content-Type": "application/json" } : {}),
          ...(options.method === "POST"
            ? { [BROWSER_REQUEST_HEADER]: "1" }
            : {}),
          ...options.headers,
        },
        cache: "no-store",
      }
    );

    if (
      response.status === 401 &&
      retryAfterRefresh &&
      !["/v1/auth/login", "/v1/auth/check", "/v1/auth/refresh", "/v1/auth/logout"].includes(
        path.split("?")[0]
      )
    ) {
      refreshRequest ??= refreshSession().finally(() => {
        refreshRequest = undefined;
      });

      if (await refreshRequest) {
        return request<T>(path, options, false, timeoutMs);
      }
    }

    const text = await response.text();

    let data: unknown = null;

    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }

    if (!response.ok) {
      const message =
        typeof data === "object" &&
        data !== null &&
        "detail" in data &&
        typeof data.detail === "string"
          ? data.detail
          : `API request failed with status ${response.status}`;

      throw new ApiError(message, response.status, data);
    }

    return data as T;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }

    throw new Error(
      error instanceof Error
        ? `Backend connection failed: ${error.message}`
        : "Backend connection failed."
    );
  }
}

export const api = {
  get<T>(path: string, timeoutMs?: number): Promise<T> {
    return request<T>(path, { method: "GET" }, true, timeoutMs);
  },

  post<TResponse, TBody = unknown>(
    path: string,
    body?: TBody,
    timeoutMs?: number
  ): Promise<TResponse> {
    return request<TResponse>(path, {
      method: "POST",
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    }, true, timeoutMs);
  },
};
