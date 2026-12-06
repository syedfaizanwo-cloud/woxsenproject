"use client";

import Link from "next/link";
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
  FileText,
  ArrowUpRight,
} from "lucide-react";

const navigation = [
  { name: "Overview", href: "/overview", icon: LayoutDashboard },
  { name: "Live Monitoring", href: "/monitoring", icon: Activity },
  { name: "Threat Intelligence", href: "/threats", icon: ShieldAlert },
  { name: "Human Review", href: "/review", icon: ClipboardCheck },
  { name: "AI Agents", href: "/agents", icon: Bot },
  { name: "Battle Arena", href: "/simulator", icon: FlaskConical },
  { name: "Security Reports", href: "/reports", icon: FileText },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="dashboard-sidebar sticky top-0 flex h-screen w-64 shrink-0 flex-col border-r border-white/[0.08] bg-[#0a1020] p-5">
      
      <div className="dashboard-brand mb-10 flex items-center gap-3 px-1">
        <div className="dashboard-brand-mark flex h-10 w-10 items-center justify-center rounded-lg border border-white/[0.09] bg-white/[0.04]">
          <ShieldCheck className="h-5 w-5 text-sky-400" strokeWidth={1.6} />
        </div>

        <div>
          <h1 className="text-lg font-semibold tracking-tight text-white">
            AgentLock<span className="text-sky-400">.</span>
          </h1>
          <p className="mt-0.5 text-[10px] font-medium text-gray-500">
            Security gateway 2.0
          </p>
        </div>
      </div>

      <div className="dashboard-nav-section mb-4 px-3">
        <p className="text-[11px] font-medium text-gray-500">
          Security Operations
        </p>
      </div>

      <nav className="dashboard-navigation flex-1 space-y-1">
        {navigation.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;

          return (
            <Link
              key={item.name}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={`group relative flex items-center justify-between rounded-lg px-3 py-2.5 text-sm transition-colors duration-150 ${
                isActive
                  ? "border border-white/[0.09] bg-white/[0.06] font-medium text-white"
                  : "border border-transparent text-gray-400 hover:bg-white/[0.04] hover:text-white"
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon className={`h-[18px] w-[18px] ${isActive ? "text-sky-400" : "text-gray-500 group-hover:text-gray-300"}`} />
                <span>{item.name}</span>
              </div>

              {isActive && (
                <>
                  <span className="absolute -left-5 top-2 h-8 w-[2px] rounded-r-full bg-sky-400" />
                  <ChevronRight className="h-4 w-4 text-gray-500" />
                </>
              )}
            </Link>
          );
        })}

        <div className="dashboard-nav-section !mt-7 mb-3 px-3">
          <p className="text-[11px] font-medium text-gray-500">
            Configuration
          </p>
        </div>

        <Link
          href="/settings"
          aria-current={pathname === "/settings" ? "page" : undefined}
          className={`group flex items-center gap-3 rounded-lg border px-3 py-2.5 text-sm transition-colors duration-150 ${
            pathname === "/settings"
              ? "border-white/[0.09] bg-white/[0.06] font-medium text-white"
              : "border-transparent text-gray-400 hover:bg-white/[0.04] hover:text-white"
          }`}
        >
          <Settings className="h-[18px] w-[18px] text-gray-500 group-hover:text-gray-300" />
          Settings
        </Link>
      </nav>

      <div className="dashboard-status mb-4 rounded-xl border border-white/[0.09] bg-white/[0.025] p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-2.5 w-2.5 items-center justify-center">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
            </span>
            <span className="text-xs font-medium text-gray-300">
              Security console
            </span>
          </div>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-gray-500">
          Security activity and policy controls.
        </p>
      </div>

      <div className="dashboard-footer border-t border-white/[0.07] pt-4">
        <Link
          href="/landing"
          className="mb-4 flex items-center justify-between rounded-lg border border-white/[0.09] px-3 py-2.5 text-xs font-medium text-gray-400 transition hover:text-white"
        >
          <span>Landing page preview</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
        <p className="text-center text-[10px] font-medium text-gray-500">
          AgentLock 2.0 © 2026
        </p>
        <p className="mt-1 text-center text-[10px] text-gray-500">
          Autonomous AI Security Platform
        </p>
      </div>
    </aside>
  );
}
