"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import {
  type AuditLog,
  type AuditLogResponse,
  type DashboardOverview,
  displayLabel,
  formatApiDate,
  riskAsPercent,
} from "@/lib/dashboard-api";
import { useApiResource } from "@/lib/use-api-resource";
import InfoButton from "@/components/ui/InfoButton";
import {
  Activity,
  Bot,
  ChevronDown,
  ChevronRight,
  Clock3,
  Filter,
  LockKeyhole,
  Search,
  ShieldAlert,
  ShieldCheck,
  Terminal,
} from "lucide-react";

type Decision = AuditLog["decision"];
type FilterType = "ALL" | Decision;

type SecurityEvent = {
  id: string;
  timestamp: string;
  agentId: string;
  agentRole: string;
  toolName: string;
  attackCategory: string;
  riskScore: number;
  decision: Decision;
  userRequest: string;
  externalContext: string;
};

function StatCard({
  title,
  value,
  detail,
  icon: Icon,
  color,
  delay
}: {
  title: string;
  value: string;
  detail: string;
  icon: LucideIcon;
  color: string;
  delay: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay }}
      className="group relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#101827]/90 p-5 transition-colors hover:border-white/[0.16]"
    >
      <div className={`absolute -right-8 -top-8 h-28 w-28 rounded-full ${color} opacity-[0.07] blur-3xl transition-opacity group-hover:opacity-20`} />

      <div className="relative flex items-start justify-between">
        <div>
          <p className="text-[10px] font-semibold tracking-[0.14em] text-slate-500">
            {title}
          </p>
          <p className="mt-3 text-3xl font-semibold tracking-tight text-white">
            {value}
          </p>
          <p className="mt-2 text-[10px] text-slate-500">{detail}</p>
        </div>

        <div className="flex items-center gap-2">
          <InfoButton
            title={title}
            detail={detail}
          />
          <div className={`rounded-xl border border-white/[0.08] bg-white/[0.04] p-3 ${color.replace("bg-", "text-")}`}>
            <Icon size={20} strokeWidth={1.7} />
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function decisionStyle(decision: Decision) {
  if (decision === "BLOCK") {
    return "border-rose-400/20 bg-rose-400/10 text-rose-300";
  }

  if (decision === "ALLOW") {
    return "border-emerald-400/20 bg-emerald-400/10 text-emerald-300";
  }

  return "border-amber-400/20 bg-amber-400/10 text-amber-300";
}

function categoryStyle(category: string) {
  if (category === "INDIRECT PROMPT INJECTION") return "text-rose-300";
  if (category === "DESTRUCTIVE COMMANDS") return "text-amber-300";
  if (category === "PRIVILEGE ESCALATION") return "text-violet-300";
  if (category === "DATA EXFILTRATION") return "text-sky-300";
  if (category === "MCP TOOL POISONING") return "text-emerald-300";
  return "text-slate-300";
}

export default function MonitoringPage() {
  const [filter, setFilter] = useState<FilterType>("ALL");
  const [search, setSearch] = useState("");
  const [expandedEvent, setExpandedEvent] = useState<string | null>(null);
  const audit = useApiResource<AuditLogResponse>("/v1/dashboard/logs?limit=100", 5000);
  const overview = useApiResource<DashboardOverview>("/v1/dashboard/overview", 5000);

  const visibleEvents = useMemo(() => {
    const records: SecurityEvent[] = (audit.data?.logs ?? []).map((log) => ({
      id: log.request_id,
      timestamp: formatApiDate(log.created_at),
      agentId: log.agent_id,
      agentRole: log.role,
      toolName: log.tool_name,
      attackCategory: displayLabel(log.attack_vector || "Uncategorized").toUpperCase(),
      riskScore: riskAsPercent(log.risk_score),
      decision: log.decision,
      userRequest: log.arguments ? JSON.stringify(log.arguments, null, 2) : "No arguments were returned.",
      externalContext: log.reasoning,
    }));
    return records.filter((event) => {
      const matchesFilter =
        filter === "ALL" || event.decision === filter;

      const searchable = [
        event.agentId,
        event.agentRole,
        event.toolName,
        event.attackCategory,
        event.id
      ].join(" ").toLowerCase();

      const matchesSearch = searchable.includes(search.toLowerCase());

      return matchesFilter && matchesSearch;
    });
  }, [audit.data, filter, search]);

  const filterOptions: FilterType[] = ["ALL", "ALLOW", "BLOCK", "QUARANTINE"];
  const decisions = overview.data?.decisions ?? {};
  const totalDecisions = Object.values(decisions).reduce((sum, count) => sum + count, 0);

  return (
    <div className="dashboard-page text-white">
      <div className="mx-auto max-w-[1600px]">

        {/* PAGE HEADER */}
        <motion.header
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8 flex flex-col justify-between gap-5 lg:flex-row lg:items-center"
        >
          <div>
            <div className="mb-3 flex items-center gap-2 text-[10px] font-semibold tracking-[0.28em] text-sky-400">
              <Activity size={13} />
              AGENTLOCK / SECURITY OPERATIONS / MONITORING
            </div>

            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Live <span className="text-sky-400">Monitoring.</span>
            </h1>

            <p className="mt-2 text-sm text-slate-400">
              Browse gateway audit records and the decisions made for each request.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-[10px] font-semibold tracking-wider text-slate-400">
              <span className={`h-2 w-2 rounded-full ${audit.error ? "bg-rose-400" : "bg-emerald-400"}`} />
              GATEWAY {audit.error ? "UNAVAILABLE" : audit.isLoading ? "CHECKING" : "CONNECTED"}
            </div>
          </div>
        </motion.header>

        {/* STATISTICS */}
        <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="EVENTS INSPECTED"
            value={overview.data ? totalDecisions.toLocaleString("en-US") : "—"}
            detail="Recorded gateway decisions"
            icon={Activity}
            color="bg-sky-400"
            delay={0.1}
          />

          <StatCard
            title="QUARANTINED"
            value={overview.data ? String(decisions.QUARANTINE ?? 0) : "—"}
            detail="Backend QUARANTINE decisions"
            icon={ShieldAlert}
            color="bg-rose-400"
            delay={0.16}
          />

          <StatCard
            title="THREATS BLOCKED"
            value={overview.data ? String(decisions.BLOCK ?? 0) : "—"}
            detail="Backend BLOCK decisions"
            icon={LockKeyhole}
            color="bg-emerald-400"
            delay={0.22}
          />

          <StatCard
            title="MANUAL REVIEW"
            value={overview.data ? String(overview.data.pending).padStart(2, "0") : "—"}
            detail="Requests awaiting review"
            icon={Filter}
            color="bg-amber-400"
            delay={0.28}
          />
        </div>

        {/* EVENT FEED */}
        <motion.section
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#101827]/90"
        >
          <div className="flex flex-col justify-between gap-5 border-b border-white/[0.06] p-5 sm:p-6 lg:flex-row lg:items-center">
            <div>
              <div className="flex items-center gap-2">
                <Terminal size={18} className="text-cyan-400" />
                <h2 className="text-sm font-semibold">Security Event Stream</h2>
                <span className="rounded-full border border-emerald-400/15 bg-emerald-400/[0.06] px-2 py-1 text-[8px] font-semibold tracking-wider text-emerald-300">
                  AUDIT RECORDS
                </span>
              </div>

              <p className="mt-2 text-[10px] text-slate-500">
                Structured tool-call inspection and security decision history.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-black/20 px-3 py-2.5">
                <Search size={14} className="text-slate-500" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search events..."
                  className="w-36 bg-transparent text-xs text-slate-200 outline-none placeholder:text-slate-600 sm:w-48"
                />
              </div>

              <span className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2.5 text-[9px] font-semibold text-slate-400">
                {visibleEvents.length} EVENTS
              </span>
            </div>
          </div>

          {/* FILTERS */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.05] bg-white/[0.015] px-5 py-4">
            <div className="flex flex-wrap items-center gap-2">
              {filterOptions.map((option) => (
                <button
                  key={option}
                  onClick={() => setFilter(option)}
                  className={`rounded-lg border px-3 py-2 text-[9px] font-semibold tracking-wider transition-all ${
                    filter === option
                      ? option === "BLOCK"
                        ? "border-rose-400/30 bg-rose-400/10 text-rose-300"
                        : option === "ALLOW"
                          ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                          : option === "QUARANTINE"
                            ? "border-amber-400/30 bg-amber-400/10 text-amber-300"
                            : "border-sky-400/30 bg-sky-400/10 text-sky-300"
                      : "border-white/[0.06] bg-white/[0.02] text-slate-500 hover:text-white"
                  }`}
                >
                  {option === "ALL" ? "ALL EVENTS" : option}
                </button>
              ))}
            </div>

            <span className="flex items-center gap-2 text-[9px] text-slate-500">
              <Clock3 size={12} />
              BACKEND TIMESTAMPS
            </span>
          </div>

          {/* TABLE HEADER */}
          <div className="hidden grid-cols-[76px_1.1fr_0.9fr_1.05fr_80px_80px] gap-2 border-b border-white/[0.05] px-4 py-2.5 text-[8px] font-semibold tracking-widest text-slate-600 xl:grid">
            <span>TIME</span>
            <span>AGENT / ROLE</span>
            <span>TOOL</span>
            <span>ATTACK CATEGORY</span>
            <span>RISK SCORE</span>
            <span>DECISION</span>
          </div>

          {/* EVENTS */}
          <div className="divide-y divide-white/[0.05]">
            <AnimatePresence mode="popLayout">
              {visibleEvents.map((event, index) => (
                <motion.div
                  layout
                  key={event.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: 12 }}
                  transition={{ duration: 0.25, delay: index * 0.04 }}
                  className="px-4 py-2.5 transition-colors hover:bg-white/[0.025]"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedEvent(
                        expandedEvent === event.id ? null : event.id
                      )
                    }
                    aria-expanded={expandedEvent === event.id}
                    className="grid w-full gap-2 text-left xl:grid-cols-[76px_1.1fr_0.9fr_1.05fr_80px_80px] xl:items-center"
                  >
                    <span className="flex items-center gap-2 text-[10px] text-slate-500">
                      <Clock3 size={12} />
                      {event.timestamp}
                    </span>

                    <span className="min-w-0">
                      <span className="block truncate text-[10px] font-semibold text-slate-200">
                        {event.agentId}
                      </span>
                      <span className="mt-1 block text-[9px] text-slate-600">
                        {event.agentRole}
                      </span>
                    </span>

                    <span className="font-mono text-[10px] text-slate-400">
                      {event.toolName}
                    </span>

                    <span className={`text-[9px] font-semibold ${categoryStyle(event.attackCategory)}`}>
                      {event.attackCategory}
                    </span>

                    <span className="flex items-center gap-2">
                      <span className={`text-[10px] font-semibold ${
                        event.riskScore >= 90
                          ? "text-rose-300"
                          : event.riskScore >= 80
                            ? "text-amber-300"
                            : event.riskScore >= 50
                              ? "text-violet-300"
                              : "text-emerald-300"
                      }`}>
                        {Math.round(event.riskScore)}%
                      </span>

                      <span className="h-1 w-10 overflow-hidden rounded-full bg-white/[0.06]">
                        <span
                          className={`block h-full rounded-full ${
                            event.riskScore >= 90
                              ? "bg-rose-400"
                              : event.riskScore >= 80
                                ? "bg-amber-400"
                                : event.riskScore >= 50
                                  ? "bg-violet-400"
                                  : "bg-emerald-400"
                          }`}
                          style={{ width: `${Math.min(event.riskScore, 100)}%` }}
                        />
                      </span>
                    </span>

                    <span className="flex items-center justify-between gap-2">
                      <span className={`rounded-md border px-2 py-1 text-[8px] font-bold tracking-wider ${decisionStyle(event.decision)}`}>
                        {event.decision}
                      </span>

                      {expandedEvent === event.id
                        ? <ChevronDown size={13} className="text-slate-500" />
                        : <ChevronRight size={13} className="text-slate-500" />
                      }
                    </span>
                  </button>

                  {/* EXPANDED EVENT INSPECTION */}
                  <AnimatePresence>
                    {expandedEvent === event.id && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.25 }}
                        className="overflow-hidden"
                      >
                        <div className="mt-4 grid gap-5 rounded-xl border border-white/[0.06] bg-black/20 p-4 lg:grid-cols-2">
                          <div>
                            <p className="flex items-center gap-2 text-[9px] font-semibold tracking-widest text-slate-500">
                              <Bot size={12} className="text-sky-400" />
                              AGENT REQUEST
                            </p>

                            <p className="mt-3 text-xs leading-6 text-slate-300">
                              {event.userRequest}
                            </p>

                            <p className="mt-4 text-[9px] font-semibold tracking-widest text-slate-500">
                              EXTERNAL CONTEXT
                            </p>

                            <p className="mt-2 text-xs leading-6 text-slate-400">
                              {event.externalContext}
                            </p>
                          </div>

                          <div>
                            <p className="flex items-center gap-2 text-[9px] font-semibold tracking-widest text-slate-500">
                              <ShieldCheck size={12} className="text-cyan-400" />
                              SECURITY INSPECTION
                            </p>

                            <div className="mt-3 space-y-3 rounded-lg border border-white/[0.05] bg-white/[0.02] p-3 text-[10px]">
                              <div className="flex justify-between gap-3">
                                <span className="text-slate-500">Event ID</span>
                                <span className="font-mono text-slate-200">{event.id}</span>
                              </div>

                              <div className="flex justify-between gap-3">
                                <span className="text-slate-500">Agent role</span>
                                <span className="text-slate-200">{event.agentRole}</span>
                              </div>

                              <div className="flex justify-between gap-3">
                                <span className="text-slate-500">Tool name</span>
                                <span className="font-mono text-slate-200">{event.toolName}</span>
                              </div>

                              <div className="flex justify-between gap-3">
                                <span className="text-slate-500">Attack category</span>
                                <span className={categoryStyle(event.attackCategory)}>
                                  {event.attackCategory}
                                </span>
                              </div>

                              <div className="flex justify-between gap-3">
                                <span className="text-slate-500">Risk score</span>
                                <span className="font-semibold text-slate-200">
                                  {event.riskScore.toFixed(1)}%
                                </span>
                              </div>

                              <div className="flex justify-between gap-3">
                                <span className="text-slate-500">Decision</span>
                                <span className={`font-bold ${decisionStyle(event.decision).split(" ").at(-1)}`}>
                                  {event.decision}
                                </span>
                              </div>
                            </div>
                          </div>

                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              ))}
            </AnimatePresence>

            {visibleEvents.length === 0 && (
              <div className="px-5 py-14 text-center">
                <Search size={24} className="mx-auto text-slate-600" />
                <p className="mt-3 text-xs font-semibold text-slate-300">
                  No matching security events
                </p>
                <p className="mt-1 text-[10px] text-slate-500">
                  {audit.isLoading ? "Loading audit records…" : "Try a different search term or decision filter."}
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] px-5 py-4 text-[9px] text-slate-500">
            <span>Showing {visibleEvents.length} filtered records from {audit.data?.total ?? "—"} available records.</span>
            {audit.error && (
              <span className="flex items-center gap-2 text-rose-300">
                {audit.error}
                <button onClick={() => void audit.reload()} className="font-semibold underline">Retry</button>
              </span>
            )}
          </div>
        </motion.section>

        {/* FOOTER */}
        <footer className="mt-8 flex flex-wrap items-center justify-between gap-3 pb-5 text-[9px] tracking-wide text-slate-600">
          <span>AGENTLOCK 2.0 · AUTONOMOUS AI SECURITY GATEWAY</span>
          <span className="flex items-center gap-2">
            <LockKeyhole size={11} />
            BACKEND AUDIT VIEW
          </span>
        </footer>
      </div>
    </div>
  );
}
