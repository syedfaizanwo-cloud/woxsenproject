"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";

export function useApiResource<T>(path: string) {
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
      if (requestError instanceof ApiError) setErrorData(requestError.data);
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
    void Promise.resolve().then(() => {
      if (active) void load();
    });

    return () => {
      active = false;
    };
  }, [load]);

  return { data, error, errorData, isLoading, reload };
}
