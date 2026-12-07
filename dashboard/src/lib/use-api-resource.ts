"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";

export function useApiResource<T>(path: string, refreshMs?: number) {
  const [data, setData] = useState<T>();
  const [errorData, setErrorData] = useState<unknown>();
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const response = await api.get<T>(path);
      setData(response);
      setError("");
      setErrorData(undefined);
    } catch (requestError) {
      setErrorData(requestError instanceof ApiError ? requestError.data : undefined);
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load data from the gateway."
      );
    } finally {
      setIsLoading(false);
    }
  }, [path]);

  const reload = useCallback(async () => {
    setIsLoading(true);
    setError("");
    setErrorData(undefined);
    await load();
  }, [load]);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function refresh() {
      if (!active) return;
      await load();
      if (active && refreshMs) timer = setTimeout(refresh, refreshMs);
    }
    void Promise.resolve().then(refresh);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [load, refreshMs]);

  return { data, error, errorData, isLoading, reload };
}
