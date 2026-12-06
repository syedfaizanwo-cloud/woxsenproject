"use client";

import { useState } from "react";
import Link from "next/link";
import { logout } from "@/lib/session";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Activity,
  ShieldAlert,
  ClipboardCheck,
  Bot,
  FlaskConical,
  Settings,
  ShieldCheck,
  ChevronRight,
  LogOut,
  FileText,
  Swords,
} from "lucide-react";

const navigation = [
  { name: "Overview", href: "/overview", icon: LayoutDashboard },
  { name: "Live Monitoring", href: "/monitoring", icon: Activity },
  { name: "Threat Intelligence", href: "/threats", icon: ShieldAlert },
  { name: "Human Review", href: "/review", icon: ClipboardCheck },
  { name: "AI Agents", href: "/agents", icon: Bot },
  { name: "Attack Simulator", href: "/simulator", icon: FlaskConical },
  { name: "Battle Arena", href: "/arena", icon: Swords },
  { name: "Security Reports", href: "/reports", icon: FileText },
];

export default function Sidebar() {
  const pathname = usePathname();
  const compactLabel = "hidden md:block";
  const [signingOut, setSigningOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  async function signOut() {
    setSigningOut(true);
    setLogoutError("");
    try {
      await logout();
      window.location.replace("/");
    } catch {
      setLogoutError("Could not sign out. Please try again.");
      setSigningOut(false);
    }
  }

  return (
    <aside className="sticky top-0 flex h-dvh w-14 shrink-0 flex-col overflow-y-auto border-r border-white/[0.08] bg-[var(--sidebar)] p-2 md:w-64 md:p-5">
      <div className="mb-5 flex items-center gap-3 md:mb-10 md:px-1">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/[0.09] bg-white/[0.04]">
          <ShieldCheck className="h-5 w-5 text-sky-400" />
        </div>

        <div className={compactLabel}>
          <h1 className="text-lg font-semibold tracking-tight text-white">
            AgentLock<span className="text-blue-400">.</span>
          </h1>
          <p className="mt-0.5 text-[10px] font-medium text-gray-500">
            Security gateway 2.0
          </p>
        </div>
      </div>

      <div className={`mb-4 px-3 ${compactLabel}`}>
        <p className="text-[11px] font-medium text-gray-500">
          Security Operations
        </p>
      </div>

      <nav className="flex-1 space-y-1">
        {navigation.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;

          return (
            <Link
              key={item.name}
              aria-label={item.name}
              aria-current={isActive ? "page" : undefined}
              href={item.href}
              className={`group relative flex items-center justify-between rounded-lg px-2.5 py-2.5 text-sm transition-colors duration-150 ${
                isActive
                  ? "border border-white/[0.09] bg-white/[0.06] font-medium text-white"
                  : "border border-transparent text-gray-400 hover:bg-white/[0.04] hover:text-white"
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon className={`h-[18px] w-[18px] ${isActive ? "text-blue-400" : "text-gray-500 group-hover:text-blue-300"}`} />
                <span className={compactLabel}>{item.name}</span>
              </div>

              {isActive && (
                <>
                  <span className="absolute -left-5 top-2 h-8 w-[3px] rounded-r-full bg-blue-400 shadow-[0_0_10px_#3b82f6]" />
                  <ChevronRight className={`h-4 w-4 text-blue-400 ${compactLabel}`} />
                </>
              )}
            </Link>
          );
        })}

        <div className={`!mt-7 mb-3 px-3 ${compactLabel}`}>
          <p className="text-[11px] font-medium text-gray-500">
            Configuration
          </p>
        </div>

        <Link
          href="/settings"
          aria-label="Settings"
          className={`group flex items-center gap-3 rounded-lg border px-2.5 py-2.5 text-sm transition-colors duration-150 ${
            pathname === "/settings"
              ? "border-blue-400/15 bg-blue-500/[0.12] font-semibold text-blue-400"
              : "border-transparent text-gray-400 hover:bg-white/[0.04] hover:text-white"
          }`}
        >
          <Settings className="h-[18px] w-[18px] text-gray-500 group-hover:text-blue-300" />
          <span className={compactLabel}>Settings</span>
        </Link>
      </nav>

      <div className="border-t border-white/[0.07] pt-3">
        <button type="button" disabled={signingOut} onClick={signOut} aria-label="Sign out"
          className="mb-3 flex w-full items-center justify-center gap-2 rounded-lg border border-white/10 px-2 py-2 text-sm text-slate-300 hover:text-white disabled:opacity-50">
          <LogOut size={16} aria-hidden="true" />
          <span className={compactLabel}>{signingOut ? "Signing out..." : "Sign out"}</span>
        </button>
        {logoutError && <p role="alert" className="mb-3 text-xs text-red-400">{logoutError}</p>}
        <p className={`${compactLabel} text-center text-[10px] font-medium text-gray-500`}>
          AGENTLOCK 2.0 © 2026
        </p>
        <p className={`${compactLabel} mt-1 text-center text-[10px] text-gray-500`}>
          Autonomous AI Security Platform
        </p>
      </div>
    </aside>
  );
}





