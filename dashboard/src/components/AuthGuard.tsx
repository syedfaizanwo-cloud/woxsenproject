"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ApiError } from "@/lib/api";
import { getSession } from "@/lib/session";

export default function AuthGuard({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [verifiedPath, setVerifiedPath] = useState<string>();
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    async function verify() {
      try {
        await getSession();
        if (active) {
          setVerifiedPath(pathname);
          setError("");
        }
      } catch (failure) {
        if (!active) return;
        setVerifiedPath(undefined);
        if (failure instanceof ApiError && failure.status === 401) {
          router.replace("/");
        } else {
          setError("The security gateway could not verify your session.");
        }
      }
    }
    void verify();
    const timer = window.setInterval(verify, 60_000);
    window.addEventListener("focus", verify);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", verify);
    };
  }, [attempt, pathname, router]);

  if (verifiedPath === pathname) return children;

  return (
        <div className="fixed inset-0 z-[9999] flex min-h-screen items-center justify-center bg-[#080c14]">
          <div className="text-center">
            {error ? (
              <>
                <p role="alert" className="text-sm text-slate-300">{error}</p>
                <button
                  type="button"
                  className="mt-4 rounded-lg border border-blue-400/50 px-4 py-2 text-sm text-blue-300"
                  onClick={() => { setError(""); setAttempt(attempt + 1); }}
                >
                  Retry
                </button>
              </>
            ) : (
              <>
                <div className="mx-auto h-9 w-9 animate-spin rounded-full border-2 border-white/20 border-t-blue-400" />
                <p role="status" className="mt-4 text-xs font-semibold tracking-[0.2em] text-slate-400">
                  VERIFYING SESSION
                </p>
              </>
            )}
          </div>
        </div>
  );
}
