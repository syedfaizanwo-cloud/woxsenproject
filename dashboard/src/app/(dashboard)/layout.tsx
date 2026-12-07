import Sidebar from "@/components/Sidebar";
import AuthGuard from "@/components/AuthGuard";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

const sessionCookieNames = [
  "__Host-agentlock_access",
  "__Host-agentlock_refresh",
  "agentlock_access",
  "agentlock_refresh",
];

async function VerifiedDashboard({ children }: { children: React.ReactNode }) {
  const jar = await cookies();
  const sessionCookies = sessionCookieNames.flatMap((name) => {
    const cookie = jar.get(name);
    return cookie && /^[\w.-]+$/.test(cookie.value) ? [`${name}=${cookie.value}`] : [];
  });
  if (!sessionCookies.length) redirect("/");

  const base = (process.env.AGENTLOCK_API_URL || process.env.NEXT_PUBLIC_AGENTLOCK_API_URL)
    ?.replace(/\/+$/, "");
  const response = base
    ? await fetch(`${base}/v1/auth/check`, {
        headers: { Cookie: sessionCookies.join("; ") },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(5000),
      }).catch(() => null)
    : null;
  if (response?.status === 401) redirect("/");
  if (response?.status !== 204) {
    return (
      <p role="alert" className="p-8 text-sm text-slate-300">
        The security gateway could not verify your session. Reload the page to retry.
      </p>
    );
  }
  return <AuthGuard>{children}</AuthGuard>;
}

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <Suspense fallback={<p role="status" className="p-8 text-sm text-slate-300">Verifying session…</p>}>
      <VerifiedDashboard>
        <div className="dashboard-shell flex min-h-screen" data-skin="editorial">
          <Sidebar />
          <main className="dashboard-content min-w-0 flex-1">{children}</main>
        </div>
      </VerifiedDashboard>
    </Suspense>
  );
}
