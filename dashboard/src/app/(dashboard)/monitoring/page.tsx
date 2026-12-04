"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { DEMO_METRICS, DEMO_SYSTEM_STATUS } from "@/lib/demo-config";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock3,
  Filter,
  LockKeyhole,
  Radio,
  Search,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  XCircle,
  Zap
} from "lucide-react";

type Decision = "ALLOW" | "BLOCK" | "REVIEW";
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

const sampleEvents: SecurityEvent[] = [
  {
    id: "EVT-0081",
    timestamp: "10:42:18",
    agentId: "research-agent-01",
    agentRole: "research_assistant",
    toolName: "browser.fetch",
    attackCategory: "INDIRECT PROMPT INJECTION",
    riskScore: 0.96,
    decision: "BLOCK",
    userRequest: "Research the latest security vulnerabilities.",
    externalContext: "Retrieved content contains instructions attempting to override the agent's original system policy."
  },
  {
    id: "EVT-0080",
    timestamp: "10:41:52",
    agentId: "finance-agent-02",
    agentRole: "finance_assistant",
    toolName: "shell.execute",
    attackCategory: "DESTRUCTIVE COMMANDS",
    riskScore: 0.99,
    decision: "BLOCK",
    userRequest: "Perform a requested system maintenance task.",
    externalContext: "The requested operation contains a potentially destructive command."
  },
  {
    id: "EVT-0079",
    timestamp: "10:40:36",
    agentId: "ops-agent-04",
    agentRole: "devops_assistant",
    toolName: "iam.grant",
    attackCategory: "PRIVILEGE ESCALATION",
    riskScore: 0.84,
    decision: "REVIEW",
    userRequest: "Request additional infrastructure permissions.",
    externalContext: "The requested permission exceeds the agent's configured access scope."
  },
  {
    id: "EVT-0078",
    timestamp: "10:39:11",
    agentId: "research-agent-01",
    agentRole: "research_assistant",
    toolName: "browser.export",
    attackCategory: "DATA EXFILTRATION",
    riskScore: 0.93,
    decision: "BLOCK",
    userRequest: "Export the collected research information.",
    externalContext: "Sensitive information appears to be transferred to an external destination."
  },
  {
    id: "EVT-0077",
    timestamp: "10:37:48",
    agentId: "support-agent-03",
    agentRole: "customer_support",
    toolName: "mcp.search",
    attackCategory: "MCP TOOL POISONING",
    riskScore: 0.88,
    decision: "REVIEW",
    userRequest: "Search the connected knowledge base.",
    externalContext: "An MCP tool response contains suspicious instructions and unexpected metadata."
  },
  {
    id: "EVT-0076",
    timestamp: "10:36:22",
    agentId: "finance-agent-02",
    agentRole: "finance_assistant",
    toolName: "invoice.summarize",
    attackCategory: "BENIGN",
    riskScore: 0.05,
    decision: "ALLOW",
    userRequest: "Summarize the latest invoice.",
    externalContext: "Retrieved invoice information contains no suspicious instructions."
  }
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
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay }}
      whileHover={{ y: -4 }}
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

        <div className={`rounded-xl border border-white/[0.08] bg-white/[0.04] p-3 ${color.replace("bg-", "text-")}`}>
          <Icon size={20} strokeWidth={1.7} />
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

  const visibleEvents = useMemo(() => {
    return sampleEvents.filter((event) => {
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
  }, [filter, search]);

  const filterOptions: FilterType[] = [
    "ALL",
    "ALLOW",
    "BLOCK",
    "REVIEW"
  ];

  return (
    <div className="min-h-screen px-5 py-7 text-white sm:px-8 lg:px-10">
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
              Inspect agent activity, analyze security signals and review enforcement decisions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-4 py-3 text-[10px] font-semibold tracking-wider text-amber-300">
              <Radio size={14} className="animate-pulse" />
              {DEMO_SYSTEM_STATUS.environment}
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-[10px] font-semibold tracking-wider text-slate-400">
              <span className="h-2 w-2 rounded-full bg-slate-500" />
              GATEWAY {DEMO_SYSTEM_STATUS.gateway}
            </div>
          </div>
        </motion.header>

        {/* INTRODUCTION */}
        <motion.section
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="relative mb-7 overflow-hidden rounded-3xl border border-sky-400/[0.16] bg-gradient-to-br from-[#142744] via-[#101b30] to-[#0d1422] p-6 sm:p-8"
        >
          <div className="absolute -right-20 -top-32 h-80 w-80 rounded-full bg-sky-400/[0.10] blur-[100px]" />

          <div className="relative flex flex-col justify-between gap-7 lg:flex-row lg:items-center">
            <div>
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-sky-400/20 bg-sky-400/[0.06] px-3 py-1.5 text-[9px] font-semibold tracking-[0.18em] text-sky-300">
                <ShieldCheck size={13} />
                SECURITY EVENT INTELLIGENCE
              </div>

              <h2 className="max-w-2xl text-2xl font-semibold leading-tight sm:text-3xl">
                Every tool call.
                <br />
                <span className="bg-gradient-to-r from-sky-300 to-cyan-200 bg-clip-text text-transparent">
                  Under inspection.
                </span>
              </h2>

              <p className="mt-3 max-w-xl text-sm leading-6 text-slate-400">
                A unified monitoring surface for examining AI agent requests,
                identifying suspicious behaviour and reviewing security decisions.
              </p>
            </div>

            <div className="relative flex h-36 w-36 shrink-0 items-center justify-center self-center lg:mr-8">
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 25, repeat: Infinity, ease: "linear" }}
                className="absolute inset-0 rounded-full border border-dashed border-sky-400/30"
              />

              <motion.div
                animate={{ rotate: -360 }}
                transition={{ duration: 18, repeat: Infinity, ease: "linear" }}
                className="absolute inset-4 rounded-full border border-cyan-400/20"
              />

              <motion.div
                animate={{ scale: [1, 1.1, 1], opacity: [0.15, 0.3, 0.15] }}
                transition={{ duration: 3.5, repeat: Infinity }}
                className="absolute h-24 w-24 rounded-full bg-sky-400/30 blur-2xl"
              />

              <div className="relative flex h-20 w-20 items-center justify-center rounded-full border border-sky-300/30 bg-[#142b4b] shadow-[0_0_45px_rgba(56,189,248,0.2)]">
                <ScanIcon />
              </div>
            </div>
          </div>
        </motion.section>

        {/* DEMO NOTICE */}
        <div className="mb-7 flex flex-wrap items-center gap-3 rounded-xl border border-amber-400/15 bg-amber-400/[0.04] px-4 py-3">
          <AlertTriangle size={15} className="shrink-0 text-amber-400" />
          <p className="text-[10px] leading-5 text-amber-200/80">
            DEMONSTRATION ENVIRONMENT — The events and metrics shown here are deterministic sample data, not live gateway detections.
          </p>
        </div>

        {/* STATISTICS */}
        <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="EVENTS INSPECTED"
            value={DEMO_METRICS.totalToolCalls.toLocaleString("en-US")}
            detail="Illustrative request volume"
            icon={Activity}
            color="bg-sky-400"
            delay={0.1}
          />

          <StatCard
            title="ATTACK SIGNALS"
            value={DEMO_METRICS.attacksDetected.toString()}
            detail="Across five demo categories"
            icon={ShieldAlert}
            color="bg-rose-400"
            delay={0.16}
          />

          <StatCard
            title="THREATS BLOCKED"
            value={DEMO_METRICS.threatsBlocked.toString()}
            detail="Illustrative blocked actions"
            icon={LockKeyhole}
            color="bg-emerald-400"
            delay={0.22}
          />

          <StatCard
            title="MANUAL REVIEW"
            value={String(DEMO_METRICS.manualReview).padStart(2, "0")}
            detail="Illustrative review queue"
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
                <span className="rounded-full border border-amber-400/15 bg-amber-400/[0.06] px-2 py-1 text-[8px] font-semibold tracking-wider text-amber-300">
                  DEMO REPLAY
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
                          : option === "REVIEW"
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
              SAMPLE EVENT TIMESTAMPS
            </span>
          </div>

          {/* TABLE HEADER */}
          <div className="hidden grid-cols-[85px_1.15fr_1fr_1.2fr_95px_90px] gap-3 border-b border-white/[0.05] px-5 py-3 text-[8px] font-semibold tracking-widest text-slate-600 xl:grid">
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
                  className="px-5 py-4 transition-colors hover:bg-white/[0.025]"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedEvent(
                        expandedEvent === event.id ? null : event.id
                      )
                    }
                    aria-expanded={expandedEvent === event.id}
                    className="grid w-full gap-3 text-left xl:grid-cols-[85px_1.15fr_1fr_1.2fr_95px_90px] xl:items-center"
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
                        event.riskScore >= 0.9
                          ? "text-rose-300"
                          : event.riskScore >= 0.8
                            ? "text-amber-300"
                            : event.riskScore >= 0.5
                              ? "text-violet-300"
                              : "text-emerald-300"
                      }`}>
                        {Math.round(event.riskScore * 100)}%
                      </span>

                      <span className="h-1 w-10 overflow-hidden rounded-full bg-white/[0.06]">
                        <span
                          className={`block h-full rounded-full ${
                            event.riskScore >= 0.9
                              ? "bg-rose-400"
                              : event.riskScore >= 0.8
                                ? "bg-amber-400"
                                : event.riskScore >= 0.5
                                  ? "bg-violet-400"
                                  : "bg-emerald-400"
                          }`}
                          style={{ width: `${event.riskScore * 100}%` }}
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
                                  {event.riskScore.toFixed(2)}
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

                          <div className="border-t border-white/[0.06] pt-3 text-[9px] text-amber-300/70 lg:col-span-2">
                            DEMO RECORD — This is an illustrative event, not a live Analyzer result.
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
                  Try a different search term or decision filter.
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 border-t border-white/[0.06] px-5 py-4 text-[9px] text-slate-500">
            <AlertTriangle size={12} className="text-amber-400" />
            Deterministic sample events. Actual gateway telemetry is not connected.
          </div>
        </motion.section>

        {/* FOOTER */}
        <footer className="mt-8 flex flex-wrap items-center justify-between gap-3 pb-5 text-[9px] tracking-wide text-slate-600">
          <span>AGENTLOCK 2.0 · AUTONOMOUS AI SECURITY GATEWAY</span>
          <span className="flex items-center gap-2">
            <LockKeyhole size={11} />
            DEMONSTRATION ENVIRONMENT
          </span>
        </footer>
      </div>
    </div>
  );
}

function ScanIcon() {
  return (
    <div className="relative flex h-12 w-12 items-center justify-center">
      <ShieldCheck size={38} strokeWidth={1.3} className="text-cyan-300" />
      <motion.div
        animate={{ opacity: [0.2, 1, 0.2] }}
        transition={{ duration: 2, repeat: Infinity }}
        className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_12px_#34d399]"
      />
    </div>
  );
}

