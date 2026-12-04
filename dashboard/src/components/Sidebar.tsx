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
  Zap,
  FileText,
} from "lucide-react";

const navigation = [
  { name: "Overview", href: "/overview", icon: LayoutDashboard },
  { name: "Live Monitoring", href: "/monitoring", icon: Activity },
  { name: "Threat Intelligence", href: "/threats", icon: ShieldAlert },
  { name: "Human Review", href: "/review", icon: ClipboardCheck },
  { name: "AI Agents", href: "/agents", icon: Bot },
  { name: "Attack Simulator", href: "/simulator", icon: FlaskConical },
  { name: "Security Reports", href: "/reports", icon: FileText },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col border-r border-white/[0.08] bg-[#0a1020]/95 p-5 backdrop-blur-xl">
      
      <div className="mb-10 flex items-center gap-3 px-1">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-blue-400/20 bg-gradient-to-br from-blue-500/20 to-purple-500/10 shadow-lg shadow-blue-500/10">
          <ShieldCheck className="h-6 w-6 text-blue-400" />
        </div>

        <div>
          <h1 className="text-xl font-bold tracking-tight text-white">
            AgentLock<span className="text-blue-400">.</span>
          </h1>
          <p className="mt-0.5 text-[10px] font-semibold tracking-[0.18em] text-gray-500">
            SECURITY GATEWAY 2.0
          </p>
        </div>
      </div>

      <div className="mb-4 px-3">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gray-500">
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
              href={item.href}
              className={`group relative flex items-center justify-between rounded-xl px-3 py-3 text-sm transition-all duration-200 ${
                isActive
                  ? "border border-blue-400/15 bg-blue-500/[0.12] font-semibold text-blue-400 shadow-sm shadow-blue-500/5"
                  : "border border-transparent text-gray-400 hover:bg-white/[0.04] hover:text-white"
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon className={`h-[18px] w-[18px] ${isActive ? "text-blue-400" : "text-gray-500 group-hover:text-blue-300"}`} />
                <span>{item.name}</span>
              </div>

              {isActive && (
                <>
                  <span className="absolute -left-5 top-2 h-8 w-[3px] rounded-r-full bg-blue-400 shadow-[0_0_10px_#3b82f6]" />
                  <ChevronRight className="h-4 w-4 text-blue-400" />
                </>
              )}
            </Link>
          );
        })}

        <div className="!mt-7 mb-3 px-3">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gray-500">
            Configuration
          </p>
        </div>

        <Link
          href="/settings"
          className={`group flex items-center gap-3 rounded-xl border px-3 py-3 text-sm transition-all duration-200 ${
            pathname === "/settings"
              ? "border-blue-400/15 bg-blue-500/[0.12] font-semibold text-blue-400"
              : "border-transparent text-gray-400 hover:bg-white/[0.04] hover:text-white"
          }`}
        >
          <Settings className="h-[18px] w-[18px] text-gray-500 group-hover:text-blue-300" />
          Settings
        </Link>
      </nav>

      <div className="mb-4 rounded-xl border border-green-500/15 bg-gradient-to-br from-green-500/[0.08] to-transparent p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-40" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-green-400" />
            </span>
            <span className="text-xs font-bold tracking-wide text-green-400">
              SYSTEM ONLINE
            </span>
          </div>
          <Zap className="h-4 w-4 text-green-400" />
        </div>

        <p className="mt-3 text-xs leading-relaxed text-gray-500">
          Security gateway dashboard is running.
        </p>
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/5">
          <div className="h-full w-full rounded-full bg-green-500/70" />
        </div>
      </div>

      <div className="border-t border-white/[0.07] pt-4">
        <p className="text-center text-[10px] font-medium tracking-wider text-gray-600">
          AGENTLOCK 2.0 © 2026
        </p>
        <p className="mt-1 text-center text-[10px] text-gray-700">
          Autonomous AI Security Platform
        </p>
      </div>
    </aside>
  );
}





