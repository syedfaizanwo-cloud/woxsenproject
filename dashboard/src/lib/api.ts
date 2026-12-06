const API_BASE_URL = process.env.NEXT_PUBLIC_AGENTLOCK_API_URL?.replace(/\/+$/, "");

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
  options: RequestInit = {}
): Promise<T> {
  try {
    const response = await fetch(
      `${API_BASE_URL ?? ""}${path.startsWith("/") ? path : `/${path}`}`,
      {
        ...options,
        credentials: "include",
        redirect: "error",
        signal: options.signal ?? AbortSignal.timeout(10_000),
        headers: {
          ...(options.body ? { "Content-Type": "application/json" } : {}),
          ...(options.method === "POST" ? { "X-AgentLock-Request": "1" } : {}),
          ...options.headers,
        },
        cache: "no-store",
      }
    );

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
    return request<T>(path, { method: "GET", signal: timeoutMs ? AbortSignal.timeout(timeoutMs) : undefined });
  },

  post<TResponse, TBody = unknown>(
    path: string,
    body?: TBody,
    timeoutMs?: number
  ): Promise<TResponse> {
    return request<TResponse>(path, {
      method: "POST",
      ...(timeoutMs ? { signal: AbortSignal.timeout(timeoutMs) } : {}),
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  },
};
