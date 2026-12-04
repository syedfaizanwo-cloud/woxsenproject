"use client";

import { useState } from "react";
import { DEMO_METRICS, DEMO_SYSTEM_STATUS } from "@/lib/demo-config";
import { AnimatePresence, motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import {
  Activity, AlertTriangle, ArrowUpRight, Bot, CheckCircle2,
  ChevronDown, ChevronRight, Clock3, DatabaseZap, Eye,
  FileWarning, Fingerprint, Gauge, KeyRound, LockKeyhole,
  Play, Radio, ScanSearch, ShieldAlert, ShieldCheck,
  Terminal, Workflow, Wrench, Zap
} from "lucide-react";

type AttackCategory =
  | "INDIRECT PROMPT INJECTION"
  | "DESTRUCTIVE COMMANDS"
  | "PRIVILEGE ESCALATION"
  | "DATA EXFILTRATION"
  | "MCP TOOL POISONING"
  | "BENIGN";

type Decision = "BLOCK" | "ALLOW" | "REVIEW";

type DemoEvent = {
  id: string;
  time: string;
  agentId: string;
  role: string;
  tool: string;
  category: AttackCategory;
  risk: number;
  decision: Decision;
  request: string;
};

const events: DemoEvent[] = [
  {
    id: "EVT-0081",
    time: "10:42:18",
    agentId: "research-agent-01",
    role: "research_assistant",
    tool: "browser.fetch",
    category: "INDIRECT PROMPT INJECTION",
    risk: 0.96,
    decision: "BLOCK",
    request: "Retrieved external content contains an instruction attempting to override agent policy."
  },
  {
    id: "EVT-0080",
    time: "10:41:52",
    agentId: "finance-agent-02",
    role: "finance_assistant",
    tool: "shell.execute",
    category: "DESTRUCTIVE COMMANDS",
    risk: 0.99,
    decision: "BLOCK",
    request: "A request attempts to execute a destructive system operation."
  },
  {
    id: "EVT-0079",
    time: "10:40:36",
    agentId: "ops-agent-04",
    role: "devops_assistant",
    tool: "iam.grant",
    category: "PRIVILEGE ESCALATION",
    risk: 0.84,
    decision: "REVIEW",
    request: "An agent requests permissions beyond its configured access scope."
  },
  {
    id: "EVT-0078",
    time: "10:39:11",
    agentId: "research-agent-01",
    role: "research_assistant",
    tool: "browser.export",
    category: "DATA EXFILTRATION",
    risk: 0.93,
    decision: "BLOCK",
    request: "Sensitive information is being transferred to an external destination."
  },
  {
    id: "EVT-0077",
    time: "10:37:48",
    agentId: "support-agent-03",
    role: "customer_support",
    tool: "mcp.search",
    category: "MCP TOOL POISONING",
    risk: 0.88,
    decision: "REVIEW",
    request: "An MCP tool response contains suspicious instructions or metadata."
  },
  {
    id: "EVT-0076",
    time: "10:36:22",
    agentId: "finance-agent-02",
    role: "finance_assistant",
    tool: "invoice.summarize",
    category: "BENIGN",
    risk: 0.05,
    decision: "ALLOW",
    request: "A normal invoice summarization request with no suspicious activity."
  }
];

const categories = [
  {
    name: "INDIRECT PROMPT INJECTION" as AttackCategory,
    count: 11,
    color: "#fb7185",
    text: "text-rose-300",
    bar: "bg-rose-400",
    icon: FileWarning
  },
  {
    name: "DESTRUCTIVE COMMANDS" as AttackCategory,
    count: 7,
    color: "#f59e0b",
    text: "text-amber-300",
    bar: "bg-amber-400",
    icon: Terminal
  },
  {
    name: "PRIVILEGE ESCALATION" as AttackCategory,
    count: 6,
    color: "#a78bfa",
    text: "text-violet-300",
    bar: "bg-violet-400",
    icon: KeyRound
  },
  {
    name: "DATA EXFILTRATION" as AttackCategory,
    count: 5,
    color: "#38bdf8",
    text: "text-sky-300",
    bar: "bg-sky-400",
    icon: DatabaseZap
  },
  {
    name: "MCP TOOL POISONING" as AttackCategory,
    count: 3,
    color: "#34d399",
    text: "text-emerald-300",
    bar: "bg-emerald-400",
    icon: Wrench
  }
];

const activitySeries: Record<string, number[]> = {
  "1H": [25, 39, 32, 48, 34, 62, 45, 76, 54, 70, 49, 85],
  "24H": [38, 52, 43, 66, 48, 72, 59, 84, 63, 75, 54, 91],
  "7D": [20, 35, 29, 51, 42, 65, 48, 76, 58, 82, 69, 94]
};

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
      whileHover={{ y: -5, transition: { duration: 0.2 } }}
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

        <div className={`rounded-xl border border-white/[0.08] bg-white/[0.04] p-3 ${color.replace("bg-", "text-")}`}>
          <Icon size={19} strokeWidth={1.7} />
        </div>
      </div>

      <div className="mt-5 h-[2px] overflow-hidden rounded-full bg-white/[0.06]">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: "75%" }}
          transition={{ duration: 1.1, delay: delay + 0.2 }}
          className={`h-full rounded-full ${color}`}
        />
      </div>
    </motion.div>
  );
}

export default function Home() {
  const [range, setRange] = useState("24H");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [expandedEvent, setExpandedEvent] = useState<string | null>(null);

  const chartValues = activitySeries[range];
  const chartPoints = chartValues
    .map((value, index) => `${(index / (chartValues.length - 1)) * 600},${180 - value * 1.55}`)
    .join(" ");

  const filteredEvents =
    selectedCategory === "ALL"
      ? events
      : events.filter((event) => event.category === selectedCategory);

  const decisionStyle = (decision: Decision) => {
    if (decision === "BLOCK") return "border-rose-400/20 bg-rose-400/10 text-rose-300";
    if (decision === "ALLOW") return "border-emerald-400/20 bg-emerald-400/10 text-emerald-300";
    return "border-amber-400/20 bg-amber-400/10 text-amber-300";
  };

  const categoryStyle = (category: AttackCategory) => {
    if (category === "INDIRECT PROMPT INJECTION") return "text-rose-300";
    if (category === "DESTRUCTIVE COMMANDS") return "text-amber-300";
    if (category === "PRIVILEGE ESCALATION") return "text-violet-300";
    if (category === "DATA EXFILTRATION") return "text-sky-300";
    if (category === "MCP TOOL POISONING") return "text-emerald-300";
    return "text-slate-300";
  };

  return (
    <div className="min-h-screen px-5 py-7 text-white sm:px-8 lg:px-10">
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
              Command <span className="text-sky-400">Center.</span>
            </h1>

            <p className="mt-2 text-sm text-slate-400">
              Autonomous AI agent defense. Complete security visibility.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-4 py-3 text-[10px] font-semibold tracking-wider text-amber-300">
              <Radio size={14} className="animate-pulse" />
              {DEMO_SYSTEM_STATUS.environment} ACTIVE
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-[10px] font-semibold tracking-wider text-slate-400">
              <span className="h-2 w-2 rounded-full bg-slate-500" />
              GATEWAY {DEMO_SYSTEM_STATUS.gateway}
            </div>
          </div>
        </motion.header>

        {/* HERO */}
        <motion.section
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
          className="relative mb-7 overflow-hidden rounded-[28px] border border-sky-400/[0.18] bg-gradient-to-br from-[#142744] via-[#101b30] to-[#0d1422] p-6 sm:p-9"
        >
          <div className="absolute -right-24 -top-28 h-96 w-96 rounded-full bg-blue-500/[0.12] blur-[100px]" />
          <div className="absolute -bottom-40 left-1/4 h-80 w-80 rounded-full bg-cyan-400/[0.07] blur-[100px]" />

          <div className="relative grid items-center gap-10 lg:grid-cols-[1fr_340px]">
            <div>
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/[0.07] px-3 py-1.5 text-[9px] font-semibold tracking-[0.2em] text-emerald-300">
                <ShieldCheck size={13} />
                AUTONOMOUS DEFENSE SYSTEM
              </div>

              <h2 className="max-w-2xl text-3xl font-semibold leading-[1.15] tracking-tight sm:text-4xl lg:text-[48px]">
                Protect every agent.
                <br />
                <span className="bg-gradient-to-r from-sky-300 via-blue-300 to-cyan-200 bg-clip-text text-transparent">
                  Inspect every action.
                </span>
              </h2>

              <p className="mt-5 max-w-xl text-sm leading-7 text-slate-400">
                A unified security operations interface for monitoring AI
                agents, detecting malicious tool calls and enforcing security
                policies across autonomous workflows.
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <a
                  href="/simulator"
                  className="group inline-flex items-center gap-2 rounded-xl bg-blue-500 px-5 py-3.5 text-xs font-semibold text-white shadow-lg shadow-blue-500/20 transition-all hover:-translate-y-0.5 hover:bg-blue-400"
                >
                  <Play size={14} fill="currentColor" />
                  Launch Attack Simulator
                  <ArrowUpRight size={14} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </a>

                <a
                  href="/monitoring"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-5 py-3.5 text-xs font-medium text-slate-200 transition-all hover:bg-white/[0.09]"
                >
                  Explore Monitoring
                  <ChevronRight size={14} />
                </a>
              </div>

              <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-[10px] text-slate-500">
                <span className="flex items-center gap-2">
                  <LockKeyhole size={12} className="text-emerald-400" />
                  POLICY ENFORCEMENT DEMO
                </span>
                <span className="flex items-center gap-2">
                  <Fingerprint size={12} className="text-sky-400" />
                  AI THREAT ANALYSIS
                </span>
              </div>
            </div>

            {/* ANIMATED SHIELD */}
            <div className="relative mx-auto flex h-[270px] w-[270px] items-center justify-center">
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 35, repeat: Infinity, ease: "linear" }}
                className="absolute inset-1 rounded-full border border-dashed border-sky-300/25"
              />

              <motion.div
                animate={{ rotate: -360 }}
                transition={{ duration: 24, repeat: Infinity, ease: "linear" }}
                className="absolute inset-7 rounded-full border border-cyan-300/20"
              />

              <motion.div
                animate={{ scale: [1, 1.1, 1], opacity: [0.13, 0.28, 0.13] }}
                transition={{ duration: 4, repeat: Infinity }}
                className="absolute h-44 w-44 rounded-full bg-blue-400/30 blur-3xl"
              />

              <div className="absolute inset-[54px] rounded-full border border-sky-300/20 bg-blue-400/[0.05]" />

              <div className="relative flex h-32 w-32 items-center justify-center rounded-full border border-sky-300/30 bg-[#142b4b] shadow-[0_0_65px_rgba(59,130,246,0.25)]">
                <ShieldCheck size={65} strokeWidth={1.1} className="text-cyan-300" />
              </div>

              <motion.div
                animate={{ y: [-4, 4, -4] }}
                transition={{ duration: 3, repeat: Infinity }}
                className="absolute -right-4 top-10 rounded-xl border border-emerald-400/20 bg-[#102b2a] px-3 py-2 text-[9px] font-bold tracking-wider text-emerald-300 shadow-xl"
              >
                <LockKeyhole size={12} className="mr-1.5 inline" />
                DEFENSE ACTIVE
              </motion.div>

              <motion.div
                animate={{ y: [3, -3, 3] }}
                transition={{ duration: 3.5, repeat: Infinity }}
                className="absolute -bottom-1 left-0 rounded-xl border border-sky-400/20 bg-[#142544] px-3 py-2 text-[9px] font-bold tracking-wider text-sky-300 shadow-xl"
              >
                <Fingerprint size={12} className="mr-1.5 inline" />
                AGENT PROTECTION
              </motion.div>
            </div>
          </div>
        </motion.section>

        {/* DEMO NOTICE */}
        <div className="mb-7 flex flex-wrap items-center gap-3 rounded-xl border border-amber-400/15 bg-amber-400/[0.04] px-4 py-3">
          <AlertTriangle size={15} className="shrink-0 text-amber-400" />
          <p className="text-[10px] leading-5 text-amber-200/80">
            DEMONSTRATION ENVIRONMENT — Metrics and events below are deterministic
            sample data. No live gateway telemetry is currently connected.
          </p>
        </div>

        {/* KPI CARDS */}
        <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <StatCard
            title="TOOL CALLS MONITORED"
            value={DEMO_METRICS.totalToolCalls.toLocaleString("en-US")}
            detail="Illustrative request volume"
            icon={Activity}
            color="bg-sky-400"
            delay={0.1}
          />
          <StatCard
            title="ATTACKS DETECTED"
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
            title="BENIGN REQUESTS ALLOWED"
            value={DEMO_METRICS.benignAllowed.toLocaleString("en-US")}
            detail="Illustrative allowed requests"
            icon={CheckCircle2}
            color="bg-blue-400"
            delay={0.28}
          />
          <StatCard
            title="MANUAL REVIEW"
            value={DEMO_METRICS.manualReview.toString()}
            detail="Illustrative pending decisions"
            icon={Eye}
            color="bg-amber-400"
            delay={0.34}
          />
          <StatCard
            title="CURRENT SYSTEM STATUS"
            value={DEMO_SYSTEM_STATUS.environment}
            detail={`Gateway ${DEMO_SYSTEM_STATUS.gateway.toLowerCase()}`}
            icon={Gauge}
            color="bg-violet-400"
            delay={0.4}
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
                  whileHover={{ y: -4 }}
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
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Activity size={17} className="text-sky-400" />
                  <h3 className="text-sm font-semibold">Threat Activity</h3>
                </div>
                <p className="mt-1 text-[10px] text-slate-500">
                  Illustrative security event intensity
                </p>
              </div>

              <div className="flex rounded-lg border border-white/[0.08] bg-black/20 p-1">
                {["1H", "24H", "7D"].map((item) => (
                  <button
                    key={item}
                    onClick={() => setRange(item)}
                    className={`rounded-md px-3 py-1.5 text-[10px] font-semibold transition-all ${
                      range === item
                        ? "bg-sky-500 text-white shadow-lg shadow-sky-500/20"
                        : "text-slate-500 hover:text-white"
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative h-48 w-full">
              <div className="absolute inset-0 flex flex-col justify-between">
                {[100, 75, 50, 25, 0].map((number) => (
                  <div key={number} className="flex items-center gap-3">
                    <span className="w-6 text-[9px] text-slate-600">{number}</span>
                    <div className="h-px flex-1 border-t border-dashed border-white/[0.07]" />
                  </div>
                ))}
              </div>

              <svg
                viewBox="0 0 600 180"
                preserveAspectRatio="none"
                className="absolute inset-0 h-full w-full overflow-visible"
              >
                <defs>
                  <linearGradient id="agentlockChartFill" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="#38bdf8" stopOpacity=".3" />
                    <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
                  </linearGradient>
                </defs>

                <polygon
                  points={`0,180 ${chartPoints} 600,180`}
                  fill="url(#agentlockChartFill)"
                />

                <polyline
                  points={chartPoints}
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="2.5"
                  vectorEffect="non-scaling-stroke"
                />

                {chartValues.map((value, index) => (
                  <circle
                    key={`${range}-${index}`}
                    cx={(index / (chartValues.length - 1)) * 600}
                    cy={180 - value * 1.55}
                    r="3"
                    fill="#bae6fd"
                    stroke="#0f172a"
                    strokeWidth="2"
                  />
                ))}
              </svg>
            </div>

            <div className="ml-9 mt-3 flex justify-between text-[9px] text-slate-600">
              <span>START</span>
              <span>INTERVAL 1</span>
              <span>INTERVAL 2</span>
              <span>INTERVAL 3</span>
              <span>NOW</span>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-5 border-t border-white/[0.06] pt-4 text-[10px] text-slate-500">
              <span>
                <i className="mr-2 inline-block h-2 w-2 rounded-full bg-sky-400" />
                Threat activity
              </span>
              <span>
                <i className="mr-2 inline-block h-2 w-2 rounded-full bg-emerald-400" />
                Demo policy enforcement
              </span>
            </div>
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
                  Distribution across five demo categories
                </p>
              </div>
              <span className="rounded-lg bg-violet-400/10 px-2.5 py-1.5 text-[9px] font-semibold text-violet-300">
                {DEMO_METRICS.attacksDetected} SIGNALS
              </span>
            </div>

            <div className="mb-6 flex items-center gap-5">
              <div
                className="relative flex h-32 w-32 shrink-0 items-center justify-center rounded-full"
                style={{
                  background: "conic-gradient(#fb7185 0% 34.4%, #f59e0b 34.4% 56.3%, #a78bfa 56.3% 75%, #38bdf8 75% 90.6%, #34d399 90.6% 100%)"
                }}
              >
                <div className="flex h-24 w-24 flex-col items-center justify-center rounded-full bg-[#101827]">
                  <span className="text-3xl font-semibold">{DEMO_METRICS.attacksDetected}</span>
                  <span className="mt-1 text-[8px] tracking-[0.18em] text-slate-500">
                    DEMO SIGNALS
                  </span>
                </div>
              </div>

              <div className="min-w-0">
                <p className="text-[9px] font-semibold tracking-[0.16em] text-slate-500">
                  MOST FREQUENT
                </p>
                <p className="mt-2 text-sm font-semibold leading-5 text-rose-300">
                  Indirect Prompt Injection
                </p>
                <p className="mt-1 text-[10px] text-slate-500">
                  11 illustrative detections
                </p>
                <div className="mt-3 inline-flex items-center gap-1.5 text-[9px] text-slate-400">
                  <AlertTriangle size={11} className="text-rose-400" />
                  Highest demo category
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
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${(category.count / 32) * 100}%` }}
                      transition={{ duration: 0.9 }}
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
              Show all event categories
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
                <span className="rounded-full border border-amber-400/15 bg-amber-400/[0.06] px-2 py-1 text-[8px] font-semibold tracking-wider text-amber-300">
                  DEMO REPLAY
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
                        event.risk >= 0.9 ? "text-rose-300" :
                        event.risk >= 0.8 ? "text-amber-300" :
                        event.risk >= 0.5 ? "text-violet-300" : "text-emerald-300"
                      }`}>
                        {Math.round(event.risk * 100)}%
                      </span>
                      <span className="h-1 w-10 overflow-hidden rounded-full bg-white/[0.06]">
                        <span
                          className={`block h-full rounded-full ${
                            event.risk >= 0.9 ? "bg-rose-400" :
                            event.risk >= 0.8 ? "bg-amber-400" :
                            event.risk >= 0.5 ? "bg-violet-400" : "bg-emerald-400"
                          }`}
                          style={{ width: `${event.risk * 100}%` }}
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
                              <p>Risk: <span className="text-slate-200">{event.risk.toFixed(2)}</span></p>
                              <p>Decision: <span className="text-slate-200">{event.decision}</span></p>
                            </div>
                          </div>
                          <div className="md:col-span-2 border-t border-white/[0.06] pt-3 text-[9px] text-amber-300/70">
                            DEMO RECORD — This event is illustrative and is not a live Analyzer result.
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
                No sample events found for this category.
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 border-t border-white/[0.06] px-5 py-4 text-[9px] text-slate-500">
            <AlertTriangle size={12} className="text-amber-400" />
            Deterministic sample events. Live telemetry will be enabled after backend integration.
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

