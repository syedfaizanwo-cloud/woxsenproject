"use client";

import { useMemo, useState } from "react";
import InfoButton from "@/components/ui/InfoButton";
import { AnimatePresence, motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import {
  Activity, AlertTriangle, ArrowUpRight, CheckCircle2,
  ChevronDown, ChevronRight, Clock3, DatabaseZap, Eye,
  FileWarning, Fingerprint, Gauge, KeyRound, LockKeyhole,
  Radio, ScanSearch, ShieldAlert, ShieldCheck,
  Terminal, Workflow, Wrench
} from "lucide-react";
import {
  type AuditLog,
  type AuditLogResponse,
  type DashboardOverview,
  displayLabel,
  formatApiDate,
  riskAsPercent,
} from "@/lib/dashboard-api";
import { useApiResource } from "@/lib/use-api-resource";

type Decision = AuditLog["decision"];

type DashboardEvent = {
  id: string;
  time: string;
  agentId: string;
  role: string;
  tool: string;
  category: string;
  risk: number;
  decision: Decision;
  request: string;
};

const categoryVisuals = [
  { color: "#fb7185", text: "text-rose-300", bar: "bg-rose-400", icon: FileWarning },
  { color: "#f59e0b", text: "text-amber-300", bar: "bg-amber-400", icon: Terminal },
  { color: "#a78bfa", text: "text-violet-300", bar: "bg-violet-400", icon: KeyRound },
  { color: "#38bdf8", text: "text-sky-300", bar: "bg-sky-400", icon: DatabaseZap },
  { color: "#34d399", text: "text-emerald-300", bar: "bg-emerald-400", icon: Wrench },
];

const pipeline = [
  { name: "INCOMING CALL", subtitle: "Agent request", icon: Radio },
  { name: "CONTEXT SCAN", subtitle: "Input inspection", icon: ScanSearch },
  { name: "AI ANALYZER", subtitle: "Threat detection", icon: Fingerprint },
  { name: "POLICY ENGINE", subtitle: "Risk evaluation", icon: Workflow },
  { name: "DECISION", subtitle: "Allow / Block / Review", icon: ShieldCheck }
];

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
      initial={{ opacity: 0, y: 22 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay }}
      className="group relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#101827]/90 p-5 transition-colors hover:border-white/[0.16]"
    >
      <div className={`absolute -right-8 -top-8 h-28 w-28 rounded-full ${color} opacity-[0.07] blur-3xl transition-opacity group-hover:opacity-20`} />

      <div className="relative flex items-start justify-between">
        <div>
          <p className="text-[10px] font-semibold tracking-[0.14em] text-slate-500">
            {title}
          </p>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            {value}
          </p>
          <p className="mt-2 text-[11px] text-slate-500">{detail}</p>
        </div>

        <div className="flex items-center gap-2">
          <InfoButton
            title={title}
            detail={detail}
          />
          <div className={`rounded-xl border border-white/[0.08] bg-white/[0.04] p-3 ${color.replace("bg-", "text-")}`}>
            <Icon size={19} strokeWidth={1.7} />
          </div>
        </div>
      </div>

    </motion.div>
  );
}

export default function Home() {
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [expandedEvent, setExpandedEvent] = useState<string | null>(null);
  const overview = useApiResource<DashboardOverview>("/v1/dashboard/overview", 5000);
  const audit = useApiResource<AuditLogResponse>("/v1/dashboard/logs?limit=100", 5000);

  const events = useMemo<DashboardEvent[]>(
    () =>
      (audit.data?.logs ?? []).map((log: AuditLog) => ({
        id: log.request_id,
        time: formatApiDate(log.created_at),
        agentId: log.agent_id,
        role: log.role,
        tool: log.tool_name,
        category: displayLabel(log.attack_vector || "Uncategorized").toUpperCase(),
        risk: riskAsPercent(log.risk_score),
        decision: log.decision,
        request: log.reasoning,
      })),
    [audit.data]
  );
  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const log of audit.data?.logs ?? []) {
      const category = displayLabel(log.attack_vector || "Uncategorized").toUpperCase();
      counts.set(category, (counts.get(category) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort((left, right) => right[1] - left[1])
      .map(([name, count], index) => ({
        name,
        count,
        ...categoryVisuals[index % categoryVisuals.length],
      }));
  }, [audit.data]);
  const filteredEvents = selectedCategory === "ALL"
    ? events
    : events.filter((event) => event.category === selectedCategory);
  const decisions = overview.data?.decisions ?? {};
  const totalDecisions = Object.values(decisions).reduce((sum, count) => sum + count, 0);
  const gatewayStatus = overview.error || audit.error
    ? "UNAVAILABLE"
    : overview.isLoading || audit.isLoading
      ? "CHECKING"
      : "CONNECTED";

  const decisionStyle = (decision: Decision) => {
    if (decision === "BLOCK") return "border-rose-400/20 bg-rose-400/10 text-rose-300";
    if (decision === "ALLOW") return "border-emerald-400/20 bg-emerald-400/10 text-emerald-300";
    return "border-amber-400/20 bg-amber-400/10 text-amber-300";
  };

  const categoryStyle = (category: string) =>
    categories.find((item) => item.name === category)?.text ?? "text-slate-300";

  return (
    <div className="dashboard-page text-white">
      <div className="mx-auto max-w-[1600px]">

        {/* HEADER */}
        <motion.header
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8 flex flex-col justify-between gap-5 lg:flex-row lg:items-center"
        >
          <div>
            <div className="mb-3 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.28em] text-sky-400">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-sky-400" />
              AGENTLOCK / SECURITY OPERATIONS
            </div>

            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl lg:text-[42px]">
              Security <span className="text-sky-400">overview</span>
            </h1>

            <p className="mt-2 text-sm text-slate-400">
              A live view of gateway decisions, audit records and review activity.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-[10px] font-semibold tracking-wider text-slate-400">
              <span className={`h-2 w-2 rounded-full ${gatewayStatus === "CONNECTED" ? "bg-emerald-400" : "bg-amber-400"}`} />
              GATEWAY {gatewayStatus}
            </div>
          </div>
        </motion.header>

        {/* KPI CARDS */}
        <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="GATEWAY DECISIONS"
            value={overview.data ? totalDecisions.toLocaleString("en-US") : "—"}
            detail="Recorded gateway decisions"
            icon={Activity}
            color="bg-sky-400"
            delay={0.1}
          />
          <StatCard
            title="EXECUTED ACTIONS"
            value={overview.data ? String(overview.data.executed) : "—"}
            detail="Recorded tool executions"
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
            value={overview.data ? String(overview.data.pending) : "—"}
            detail="Requests awaiting review"
            icon={Eye}
            color="bg-amber-400"
            delay={0.28}
          />
        </div>

        <div className="mb-8 grid gap-4 sm:grid-cols-2">
          <StatCard
            title="BENIGN REQUESTS ALLOWED"
            value={overview.data ? String(decisions.ALLOW ?? 0) : "—"}
            detail="Backend ALLOW decisions"
            icon={CheckCircle2}
            color="bg-blue-400"
            delay={0.1}
          />
          <StatCard
            title="CURRENT SYSTEM STATUS"
            value={gatewayStatus}
            detail={overview.data ? `${overview.data.incidents} recorded incidents` : "Gateway status"}
            icon={Gauge}
            color="bg-violet-400"
            delay={0.16}
          />
        </div>

        {/* SECURITY PIPELINE */}
        <motion.section
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="mb-8 rounded-2xl border border-white/[0.08] bg-[#101827]/90 p-5 sm:p-7"
        >
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Workflow size={17} className="text-sky-400" />
                <h3 className="text-sm font-semibold">AI Security Pipeline</h3>
              </div>
              <p className="mt-1 text-[10px] text-slate-500">
                Visual representation of the AgentLock request inspection process
              </p>
            </div>
            <span className="rounded-lg border border-sky-400/15 bg-sky-400/[0.05] px-3 py-2 text-[9px] font-semibold tracking-wider text-sky-300">
              ILLUSTRATIVE FLOW
            </span>
          </div>

          <div className="grid gap-3 md:grid-cols-5">
            {pipeline.map((stage, index) => {
              const Icon = stage.icon;
              return (
                <motion.div
                  key={stage.name}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.35 + index * 0.1 }}
                  className="relative rounded-xl border border-white/[0.07] bg-white/[0.025] p-4"
                >
                  <div className="mb-4 flex items-center justify-between">
                    <span className="text-[9px] font-semibold tracking-widest text-slate-600">
                      STEP 0{index + 1}
                    </span>
                    <Icon size={17} className={index === 4 ? "text-emerald-400" : "text-sky-400"} />
                  </div>
                  <p className="text-[10px] font-bold tracking-wide text-slate-200">
                    {stage.name}
                  </p>
                  <p className="mt-1 text-[10px] text-slate-500">
                    {stage.subtitle}
                  </p>

                  {index !== 4 && (
                    <div className="absolute -right-2.5 top-1/2 z-10 hidden h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full border border-white/10 bg-[#101827] md:flex">
                      <ChevronRight size={12} className="text-sky-400" />
                    </div>
                  )}
                </motion.div>
              );
            })}
          </div>
        </motion.section>

        {/* CHARTS */}
        <div className="mb-8 grid gap-5 xl:grid-cols-[1.55fr_1fr]">

          {/* ACTIVITY CHART */}
          <motion.section
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="rounded-2xl border border-white/[0.08] bg-[#101827]/90 p-5 sm:p-6"
          >
            <div className="mb-6">
              <div className="flex items-center gap-2">
                <Activity size={17} className="text-sky-400" />
                <h3 className="text-sm font-semibold">Gateway Decisions</h3>
              </div>
              <p className="mt-1 text-[10px] text-slate-500">
                Recorded counts returned by the backend overview endpoint
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {["ALLOW", "BLOCK", "QUARANTINE"].map((decision) => (
                <div key={decision} className="rounded-xl border border-white/[0.07] bg-black/20 p-4">
                  <p className="text-[9px] font-semibold tracking-widest text-slate-500">{decision}</p>
                  <p className="mt-3 text-2xl font-semibold text-white">
                    {overview.data ? decisions[decision] ?? 0 : "—"}
                  </p>
                </div>
              ))}
            </div>
            {overview.error && (
              <div className="mt-5 flex items-center justify-between rounded-lg border border-rose-400/20 bg-rose-400/[0.05] p-3 text-[10px] text-rose-200">
                <span>{overview.error}</span>
                <button onClick={() => void overview.reload()} className="font-semibold underline">Retry</button>
              </div>
            )}
          </motion.section>

          {/* THREAT INTELLIGENCE */}
          <motion.section
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.46 }}
            className="rounded-2xl border border-white/[0.08] bg-[#101827]/90 p-5 sm:p-6"
          >
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Eye size={17} className="text-violet-400" />
                  <h3 className="text-sm font-semibold">Threat Intelligence</h3>
                </div>
                <p className="mt-1 text-[10px] text-slate-500">
                  Recorded categories in the latest audit page
                </p>
              </div>
              <span className="rounded-lg bg-violet-400/10 px-2.5 py-1.5 text-[9px] font-semibold text-violet-300">
                {audit.data?.total ?? "—"} RECORDS
              </span>
            </div>

            <div className="mb-6 flex items-center gap-5">
              <div
                className="relative flex h-32 w-32 shrink-0 items-center justify-center rounded-full border-4 border-sky-400/40"
              >
                <div className="flex h-24 w-24 flex-col items-center justify-center rounded-full bg-[#101827]">
                  <span className="text-3xl font-semibold">{audit.data?.logs.length ?? "—"}</span>
                  <span className="mt-1 text-[8px] tracking-[0.18em] text-slate-500">
                    RECENT RECORDS
                  </span>
                </div>
              </div>

              <div className="min-w-0">
                <p className="text-[9px] font-semibold tracking-[0.16em] text-slate-500">
                  MOST FREQUENT
                </p>
                <p className="mt-2 text-sm font-semibold leading-5 text-rose-300">
                  {categories[0]?.name ?? "No categories recorded"}
                </p>
                <p className="mt-1 text-[10px] text-slate-500">
                  {categories[0]?.count ?? 0} in this page
                </p>
                <div className="mt-3 inline-flex items-center gap-1.5 text-[9px] text-slate-400">
                  <AlertTriangle size={11} className="text-rose-400" />
                  Most frequent in the latest page
                </div>
              </div>
            </div>

            <div className="space-y-4">
              {categories.map((category) => (
                <button
                  key={category.name}
                  onClick={() => setSelectedCategory(
                    selectedCategory === category.name ? "ALL" : category.name
                  )}
                  className={`block w-full rounded-lg p-2 text-left transition-colors hover:bg-white/[0.035] ${
                    selectedCategory === category.name ? "bg-white/[0.05]" : ""
                  }`}
                >
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <span className={`text-[9px] font-semibold tracking-wide ${category.text}`}>
                      {category.name}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-300">
                      {category.count}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      style={{ width: `${categories[0]?.count ? (category.count / categories[0].count) * 100 : 0}%` }}
                      className={`h-full rounded-full ${category.bar}`}
                    />
                  </div>
                </button>
              ))}
            </div>

            <button
              onClick={() => setSelectedCategory("ALL")}
              className="mt-3 text-[10px] font-semibold text-sky-400 transition-colors hover:text-sky-300"
            >
              Show all recorded categories
            </button>
          </motion.section>
        </div>

        {/* EVENT FEED */}
        <motion.section
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.52 }}
          className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#101827]/90"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.06] p-5 sm:p-6">
            <div>
              <div className="flex items-center gap-2">
                <Terminal size={17} className="text-cyan-400" />
                <h3 className="text-sm font-semibold">Security Event Stream</h3>
                <span className="rounded-full border border-emerald-400/15 bg-emerald-400/[0.06] px-2 py-1 text-[8px] font-semibold tracking-wider text-emerald-300">
                  LIVE AUDIT DATA
                </span>
              </div>
              <p className="mt-1 text-[10px] text-slate-500">
                Structured tool-call events and security decisions
              </p>
            </div>

            <a
              href="/monitoring"
              className="flex items-center gap-1 text-[10px] font-semibold text-sky-400 transition-colors hover:text-sky-300"
            >
              Open Live Monitoring
              <ArrowUpRight size={13} />
            </a>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.05] bg-white/[0.015] px-5 py-3">
            <span className="text-[9px] font-semibold tracking-widest text-slate-500">
              {selectedCategory === "ALL" ? "ALL SECURITY EVENTS" : selectedCategory}
            </span>

            <button
              onClick={() => setSelectedCategory("ALL")}
              className="text-[9px] font-semibold text-sky-400 hover:text-sky-300"
            >
              CLEAR FILTER
            </button>
          </div>

          <div className="hidden grid-cols-[85px_1.1fr_1fr_1.1fr_90px_85px] gap-3 px-5 py-3 text-[8px] font-semibold tracking-widest text-slate-600 xl:grid">
            <span>TIME</span>
            <span>AGENT</span>
            <span>TOOL</span>
            <span>ATTACK CATEGORY</span>
            <span>RISK SCORE</span>
            <span>DECISION</span>
          </div>

          <div className="divide-y divide-white/[0.05]">
            <AnimatePresence mode="popLayout">
              {filteredEvents.map((event, index) => (
                <motion.div
                  layout
                  key={event.id}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 12 }}
                  transition={{ duration: 0.25, delay: index * 0.035 }}
                  className="px-5 py-4 transition-colors hover:bg-white/[0.025]"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedEvent(
                      expandedEvent === event.id ? null : event.id
                    )}
                    className="grid w-full gap-3 text-left xl:grid-cols-[85px_1.1fr_1fr_1.1fr_90px_85px] xl:items-center"
                  >
                    <span className="flex items-center gap-2 text-[10px] text-slate-500">
                      <Clock3 size={12} />
                      {event.time}
                    </span>

                    <span className="min-w-0">
                      <span className="block truncate text-[10px] font-semibold text-slate-200">
                        {event.agentId}
                      </span>
                      <span className="mt-1 block text-[9px] text-slate-600">
                        {event.role}
                      </span>
                    </span>

                    <span className="font-mono text-[10px] text-slate-400">
                      {event.tool}
                    </span>

                    <span className={`text-[9px] font-semibold ${categoryStyle(event.category)}`}>
                      {event.category}
                    </span>

                    <span className="flex items-center gap-2">
                      <span className={`text-[10px] font-semibold ${
                        event.risk >= 90 ? "text-rose-300" :
                        event.risk >= 80 ? "text-amber-300" :
                        event.risk >= 50 ? "text-violet-300" : "text-emerald-300"
                      }`}>
                        {Math.round(event.risk)}%
                      </span>
                      <span className="h-1 w-10 overflow-hidden rounded-full bg-white/[0.06]">
                        <span
                          className={`block h-full rounded-full ${
                            event.risk >= 90 ? "bg-rose-400" :
                            event.risk >= 80 ? "bg-amber-400" :
                            event.risk >= 50 ? "bg-violet-400" : "bg-emerald-400"
                          }`}
                          style={{ width: `${Math.min(event.risk, 100)}%` }}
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

                  <AnimatePresence>
                    {expandedEvent === event.id && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="mt-4 grid gap-4 rounded-xl border border-white/[0.06] bg-black/20 p-4 md:grid-cols-2">
                          <div>
                            <p className="text-[9px] font-semibold tracking-widest text-slate-500">
                              REQUEST INSPECTION
                            </p>
                            <p className="mt-2 text-xs leading-6 text-slate-300">
                              {event.request}
                            </p>
                          </div>
                          <div>
                            <p className="text-[9px] font-semibold tracking-widest text-slate-500">
                              EVENT METADATA
                            </p>
                            <div className="mt-2 space-y-2 text-[10px] text-slate-400">
                              <p>Event ID: <span className="text-slate-200">{event.id}</span></p>
                              <p>Agent role: <span className="text-slate-200">{event.role}</span></p>
                              <p>Tool: <span className="font-mono text-slate-200">{event.tool}</span></p>
                              <p>Risk score: <span className="text-slate-200">{event.risk.toFixed(1)}%</span></p>
                              <p>Decision: <span className="text-slate-200">{event.decision}</span></p>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              ))}
            </AnimatePresence>

            {filteredEvents.length === 0 && (
              <div className="px-5 py-12 text-center text-xs text-slate-500">
                {audit.isLoading ? "Loading audit records…" : "No recorded events found for this category."}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] px-5 py-4 text-[9px] text-slate-500">
            <span>Showing {events.length} of {audit.data?.total ?? "—"} audit records.</span>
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
            LIVE GATEWAY OVERVIEW
          </span>
        </footer>
      </div>
    </div>
  );
}
