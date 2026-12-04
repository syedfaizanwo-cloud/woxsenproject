"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function AuthGuard({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const session = sessionStorage.getItem("agentlock-demo-auth");

    if (session === "true") {
      setChecking(false);
    } else {
      router.replace("/");
    }
  }, [router]);

  return (
    <>
      {children}

      {checking && (
        <div className="fixed inset-0 z-[9999] flex min-h-screen items-center justify-center bg-[#080c14]">
          <div className="text-center">
            <div className="mx-auto h-9 w-9 animate-spin rounded-full border-2 border-white/20 border-t-blue-400" />
            <p className="mt-4 text-xs font-semibold tracking-[0.2em] text-slate-400">
              VERIFYING DEMO SESSION
            </p>
          </div>
        </div>
      )}
    </>
  );
}
