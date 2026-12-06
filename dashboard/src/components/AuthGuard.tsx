"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError } from "@/lib/api";
import { getSession } from "@/lib/session";

export default function AuthGuard({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<"checking" | "authenticated" | "error">(
    "checking"
  );
  const [error, setError] = useState("");

  const verifySession = useCallback(async () => {
    setStatus("checking");
    setError("");

    try {
      await getSession();
      setStatus("authenticated");
    } catch (requestError) {
      if (requestError instanceof ApiError && requestError.status === 401) {
        router.replace("/");
        return;
      }

      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to verify your session."
      );
      setStatus("error");
    }
  }, [router]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void verifySession();
    });

    return () => {
      active = false;
    };
  }, [verifySession]);

  return (
    <div className="min-h-screen">
      {status === "authenticated" ? (
        children
      ) : (
        <div className="flex min-h-screen items-center justify-center bg-[#080c14] px-5 text-center">
          <div className="max-w-md">
            {status === "checking" ? (
              <>
                <div className="mx-auto h-9 w-9 animate-spin rounded-full border-2 border-white/20 border-t-blue-400" />
                <p className="mt-4 text-xs font-semibold tracking-[0.2em] text-slate-400">
                  VERIFYING SECURE SESSION
                </p>
              </>
            ) : (
              <>
                <p role="alert" className="text-sm text-red-300">
                  {error}
                </p>
                <button
                  type="button"
                  onClick={() => void verifySession()}
                  className="mt-5 rounded-lg border border-white/20 px-4 py-2 text-sm text-white transition hover:bg-white/10"
                >
                  Retry connection
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
