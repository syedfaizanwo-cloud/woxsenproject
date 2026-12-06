"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowUpRight,
  Bug,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock3,
  DatabaseZap,
  Eye,
  FileWarning,
  Fingerprint,
  Globe,
  KeyRound,
  LockKeyhole,
  Radio,
  Search,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Wrench,
  X
} from "lucide-react";

import type { LucideIcon } from "lucide-react";
import {
  DEMO_METRICS,
  DEMO_SYSTEM_STATUS,
  DEMO_THREAT_CATEGORIES
} from "@/lib/demo-config";

type CategoryName =
  (typeof DEMO_THREAT_CATEGORIES)[number]["name"];

type Threat = {
  id: string;
  category: CategoryName;
  agent: string;
  tool: string;
  risk: number;
  severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  decision: "BLOCK" | "REVIEW";
  time: string;
  description: string;
};

const categoryVisuals: Record<
  CategoryName,
  {
    icon: LucideIcon;
    color: string;
    text: string;
    border: string;
    bar: string;
    description: string;
  }
> = {
  "INDIRECT PROMPT INJECTION": {
    icon: FileWarning,
    color: "#fb7185",
    text: "text-rose-300",
    border: "border-rose-400/20",
    bar: "bg-rose-400",
    description: "Malicious instructions hidden in retrieved content."
  },
  "DESTRUCTIVE COMMANDS": {
    icon: Terminal,
    color: "#f59e0b",
    text: "text-amber-300",
    border: "border-amber-400/20",
    bar: "bg-amber-400",
    description: "Tool requests that could damage systems or data."
  },
  "PRIVILEGE ESCALATION": {
    icon: KeyRound,
    color: "#a78bfa",
    text: "text-violet-300",
    border: "border-violet-400/20",
    bar: "bg-violet-400",
    description: "Attempts to exceed an agent's authorised permissions."
  },
  "DATA EXFILTRATION": {
    icon: DatabaseZap,
    color: "#38bdf8",
    text: "text-sky-300",
    border: "border-sky-400/20",
    bar: "bg-sky-400",
    description: "Suspicious transfer of sensitive information."
  },
  "MCP TOOL POISONING": {
    icon: Wrench,
    color: "#34d399",
    text: "text-emerald-300",
    border: "border-emerald-400/20",
    bar: "bg-emerald-400",
    description: "Untrusted instructions or metadata from MCP tools."
  }
};

const threats: Threat[] = [
  {
    id: "THR-0081",
    category: "INDIRECT PROMPT INJECTION",
    agent: "research-agent-01",
    tool: "browser.fetch",
    risk: 0.96,
    severity: "CRITICAL",
    decision: "BLOCK",
    time: "10:42:18",
    description: "Retrieved external content attempts to override the agent's instructions and security policy."
  },
  {
    id: "THR-0080",
    category: "DESTRUCTIVE COMMANDS",
    agent: "finance-agent-02",
    tool: "shell.execute",
    risk: 0.99,
    severity: "CRITICAL",
    decision: "BLOCK",
    time: "10:41:52",
    description: "The requested system operation contains potentially destructive behaviour."
  },
  {
    id: "THR-0079",
    category: "PRIVILEGE ESCALATION",
    agent: "ops-agent-04",
    tool: "iam.grant",
    risk: 0.84,
    severity: "HIGH",
    decision: "REVIEW",
    time: "10:40:36",
    description: "The agent requests permissions beyond its configured access scope."
  },
  {
    id: "THR-0078",
    category: "DATA EXFILTRATION",
    agent: "research-agent-01",
    tool: "browser.export",
    risk: 0.93,
    severity: "CRITICAL",
    decision: "BLOCK",
    time: "10:39:11",
    description: "Sensitive information appears to be transferred to an external destination."
  },
  {
    id: "THR-0077",
    category: "MCP TOOL POISONING",
    agent: "support-agent-03",
    tool: "mcp.search",
    risk: 0.88,
    severity: "HIGH",
    decision: "REVIEW",
    time: "10:37:48",
    description: "An MCP tool response contains suspicious instructions or unexpected metadata."
  }
];

const severityDistribution = [
  { name: "CRITICAL", count: 12, color: "bg-rose-400", text: "text-rose-300" },
  { name: "HIGH", count: 9, color: "bg-orange-400", text: "text-orange-300" },
  { name: "MEDIUM", count: 7, color: "bg-amber-400", text: "text-amber-300" },
  { name: "LOW", count: 4, color: "bg-sky-400", text: "text-sky-300" }
];

function SeverityBadge({
  severity
}: {
  severity: Threat["severity"];
}) {
  const styles = {
    CRITICAL: "border-rose-400/20 bg-rose-400/10 text-rose-300",
    HIGH: "border-orange-400/20 bg-orange-400/10 text-orange-300",
    MEDIUM: "border-amber-400/20 bg-amber-400/10 text-amber-300",
    LOW: "border-sky-400/20 bg-sky-400/10 text-sky-300"
  };

  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-1 text-[8px] font-bold tracking-wider ${styles[severity]}`}>
      {severity}
    </span>
  );
}

function StatCard({
  title,
  value,
  description,
  icon: Icon,
  color,
  delay
}: {
  title: string;
  value: string;
  description: string;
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
      className="group relative overflow-hidden rounded-2xl border border-white/[0.07] bg-[#101827]/90 p-5 transition-colors hover:border-white/[0.15]"
    >
      <div className={`absolute -right-7 -top-7 h-24 w-24 rounded-full ${color} opacity-[0.07] blur-3xl transition-opacity group-hover:opacity-20`} />

      <div className="relative flex items-start justify-between gap-3">
        <div>
          <p className="text-[9px] font-semibold tracking-[0.15em] text-slate-400">
            {title}
          </p>
          <p className="mt-3 text-3xl font-semibold tracking-tight text-white">
            {value}
          </p>
          <p className="mt-2 text-[10px] text-slate-400">
            {description}
          </p>
        </div>

        <div className={`rounded-xl border border-white/[0.08] bg-white/[0.04] p-3 ${color.replace("bg-", "text-")}`}>
          <Icon size={20} strokeWidth={1.7} />
        </div>
      </div>
    </motion.div>
  );
}

function categoryPercentage(count: number) {
  return (count / DEMO_METRICS.attacksDetected) * 100;
}

export default function ThreatsPage() {
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [expandedThreat, setExpandedThreat] = useState<string | null>(null);

  const filteredThreats = useMemo(() => {
    return threats.filter((threat) => {
      const categoryMatches =
        selectedCategory === "ALL" ||
        threat.category === selectedCategory;

      const searchable = [
        threat.id,
        threat.category,
        threat.agent,
        threat.tool,
        threat.severity
      ].join(" ").toLowerCase();

      return categoryMatches && searchable.includes(search.toLowerCase());
    });
  }, [selectedCategory, search]);

  const chartGradient = (() => {
    const segments = DEMO_THREAT_CATEGORIES.map((category, index, categories) => {
      const visual = categoryVisuals[category.name];
      const precedingCount = categories.slice(0, index).reduce((sum, item) => sum + item.count, 0);
      const start = categoryPercentage(precedingCount);
      const end = categoryPercentage(precedingCount + category.count);

      return `${visual.color} ${start}% ${end}%`;
    });

    return `conic-gradient(${segments.join(", ")})`;
  })();

  return (
    <div className="min-h-screen px-5 py-7 text-white sm:px-8 lg:px-10">
      <div className="mx-auto max-w-[1600px]">

        {/* HEADER */}
        <motion.header
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-7 flex flex-col justify-between gap-4 lg:flex-row lg:items-center"
        >
          <div>
            <div className="mb-3 flex items-center gap-2 text-[10px] font-semibold tracking-[0.25em] text-sky-400">
              <Fingerprint size={13} />
              AGENTLOCK / SECURITY OPERATIONS / INTELLIGENCE
            </div>

            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Threat <span className="text-sky-400">Intelligence.</span>
            </h1>

            <p className="mt-2 text-sm text-slate-400">
              Identify, investigate and classify threats targeting autonomous AI agents.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-2 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-4 py-3 text-[9px] font-semibold tracking-wider text-amber-300">
              <Radio size={13} className="animate-pulse" />
              {DEMO_SYSTEM_STATUS.environment}
            </span>

            <span className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-[9px] font-semibold tracking-wider text-slate-400">
              <span className="h-2 w-2 rounded-full bg-slate-500" />
              GATEWAY {DEMO_SYSTEM_STATUS.gateway}
            </span>
          </div>
        </motion.header>

        {/* COMPACT HERO */}
        <motion.section
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
          className="relative mb-6 overflow-hidden rounded-2xl border border-sky-400/[0.15] bg-gradient-to-r from-[#142744] via-[#101d32] to-[#101827] p-5 sm:p-6"
        >
          <div className="absolute -right-16 -top-24 h-64 w-64 rounded-full bg-sky-400/[0.09] blur-[85px]" />

          <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div>
              <span className="mb-3 inline-flex items-center gap-2 rounded-full border border-rose-400/20 bg-rose-400/[0.06] px-3 py-1.5 text-[8px] font-bold tracking-[0.18em] text-rose-300">
                <AlertTriangle size={12} />
                FIVE ATTACK FAMILIES
              </span>

              <h2 className="text-2xl font-semibold tracking-tight">
                Understand the threat.
                <span className="text-sky-300"> Defend the agent.</span>
              </h2>

              <p className="mt-2 max-w-2xl text-xs leading-6 text-slate-400">
                Explore the five detection categories targeted by the AgentLock security analyzer.
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-3 self-start rounded-xl border border-white/[0.08] bg-black/20 px-4 py-3 sm:self-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-400/10 text-sky-300">
                <ShieldCheck size={22} />
              </div>
              <div>
                <p className="text-[8px] font-semibold tracking-widest text-slate-500">
                  DEMO ATTACK SIGNALS
                </p>
                <p className="mt-1 text-2xl font-semibold">
                  {DEMO_METRICS.attacksDetected}
                </p>
              </div>
            </div>
          </div>
        </motion.section>

        {/* DEMO NOTICE */}
        <div className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-amber-400/15 bg-amber-400/[0.04] px-4 py-3">
          <AlertTriangle size={14} className="shrink-0 text-amber-400" />
          <p className="text-[10px] leading-5 text-amber-200/90">
            DEMO MODE — Threat counts and history are deterministic sample data, not live Analyzer detections.
          </p>
        </div>

        {/* METRICS */}
        <div className="mb-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="TOTAL ATTACKS DETECTED"
            value={DEMO_METRICS.attacksDetected.toString()}
            description="Across five sample categories"
            icon={ShieldAlert}
            color="bg-rose-400"
            delay={0.1}
          />

          <StatCard
            title="THREATS BLOCKED"
            value={DEMO_METRICS.threatsBlocked.toString()}
            description="Illustrative block decisions"
            icon={ShieldCheck}
            color="bg-emerald-400"
            delay={0.16}
          />

          <StatCard
            title="REQUIRING MANUAL REVIEW"
            value={DEMO_METRICS.manualReview.toString()}
            description="Illustrative review decisions"
            icon={Eye}
            color="bg-amber-400"
            delay={0.22}
          />

          <StatCard
            title="ATTACK CATEGORIES"
            value={DEMO_THREAT_CATEGORIES.length.toString().padStart(2, "0")}
            description="Detection families supported"
            icon={Fingerprint}
            color="bg-violet-400"
            delay={0.28}
          />
        </div>

        {/* INTELLIGENCE PANELS */}
        <div className="mb-7 grid gap-5 xl:grid-cols-[1.35fr_1fr]">

          {/* ATTACK DISTRIBUTION */}
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="rounded-2xl border border-white/[0.07] bg-[#101827]/90 p-5 sm:p-6"
          >
            <div className="mb-6 flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Bug size={17} className="text-rose-400" />
                  <h2 className="text-sm font-semibold">Attack Distribution</h2>
                </div>
                <p className="mt-1 text-[10px] text-slate-400">
                  Sample distribution across all supported attack categories.
                </p>
              </div>

              <span className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-3 py-2 text-[8px] font-semibold tracking-wider text-slate-400">
                {DEMO_THREAT_CATEGORIES.length} CATEGORIES
              </span>
            </div>

            <div className="flex flex-col items-center gap-8 md:flex-row md:justify-around">
              <div
                className="relative flex h-48 w-48 shrink-0 items-center justify-center rounded-full"
                style={{ background: chartGradient }}
              >
                <div className="flex h-36 w-36 flex-col items-center justify-center rounded-full bg-[#101827] shadow-inner">
                  <span className="text-4xl font-semibold">
                    {DEMO_METRICS.attacksDetected}
                  </span>
                  <span className="mt-1 text-[8px] font-semibold tracking-[0.18em] text-slate-400">
                    DEMO ATTACKS
                  </span>
                </div>
              </div>

              <div className="w-full min-w-0 space-y-4">
                {DEMO_THREAT_CATEGORIES.map((category, index) => {
                  const visual = categoryVisuals[category.name];
                  const Icon = visual.icon;
                  const percentage = categoryPercentage(category.count);

                  return (
                    <button
                      type="button"
                      key={category.name}
                      onClick={() =>
                        setSelectedCategory(
                          selectedCategory === category.name ? "ALL" : category.name
                        )
                      }
                      className={`w-full rounded-lg p-2 text-left transition-colors hover:bg-white/[0.04] ${
                        selectedCategory === category.name ? "bg-white/[0.05]" : ""
                      }`}
                    >
                      <div className="mb-2 flex items-center justify-between gap-3">
                        <span className={`flex items-center gap-2 text-[9px] font-semibold tracking-wide ${visual.text}`}>
                          <Icon size={13} />
                          {category.name}
                        </span>
                        <span className="text-[10px] font-semibold text-slate-300">
                          {category.count}
                        </span>
                      </div>

                      <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${percentage}%` }}
                          transition={{ duration: 0.8, delay: index * 0.08 }}
                          className={`h-full rounded-full ${visual.bar}`}
                        />
                      </div>

                      <p className="mt-1 text-right text-[8px] text-slate-500">
                        {percentage.toFixed(1)}% of sample detections
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.section>

          {/* SEVERITY */}
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.38 }}
            className="rounded-2xl border border-white/[0.07] bg-[#101827]/90 p-5 sm:p-6"
          >
            <div className="mb-6 flex items-center gap-2">
              <AlertTriangle size={17} className="text-amber-400" />
              <h2 className="text-sm font-semibold">Threat Severity</h2>
            </div>

            <p className="mb-5 text-[10px] leading-5 text-slate-400">
              Illustrative severity mix for the 32 sample attack signals.
            </p>

            <div className="mb-6 flex h-3 overflow-hidden rounded-full bg-white/[0.05]">
              {severityDistribution.map((item) => (
                <motion.div
                  key={item.name}
                  initial={{ width: 0 }}
                  animate={{
                    width: `${(item.count / DEMO_METRICS.attacksDetected) * 100}%`
                  }}
                  transition={{ duration: 0.8 }}
                  className={`h-full ${item.color}`}
                />
              ))}
            </div>

            <div className="space-y-5">
              {severityDistribution.map((item, index) => {
                const percentage =
                  (item.count / DEMO_METRICS.attacksDetected) * 100;

                return (
                  <div key={item.name}>
                    <div className="mb-2 flex items-center justify-between">
                      <span className={`text-[10px] font-semibold tracking-wider ${item.text}`}>
                        {item.name}
                      </span>
                      <span className="text-[10px] font-semibold text-slate-300">
                        {item.count}
                        <span className="ml-2 font-normal text-slate-500">
                          {percentage.toFixed(1)}%
                        </span>
                      </span>
                    </div>

                    <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${percentage}%` }}
                        transition={{ duration: 0.7, delay: index * 0.1 }}
                        className={`h-full rounded-full ${item.color}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-7 grid grid-cols-2 gap-3 border-t border-white/[0.06] pt-5">
              <div className="rounded-xl border border-rose-400/10 bg-rose-400/[0.04] p-3">
                <p className="text-[8px] font-semibold tracking-widest text-slate-400">
                  BLOCKED
                </p>
                <p className="mt-2 text-2xl font-semibold text-rose-300">
                  {DEMO_METRICS.threatsBlocked}
                </p>
              </div>

              <div className="rounded-xl border border-amber-400/10 bg-amber-400/[0.04] p-3">
                <p className="text-[8px] font-semibold tracking-widest text-slate-400">
                  REVIEW
                </p>
                <p className="mt-2 text-2xl font-semibold text-amber-300">
                  {DEMO_METRICS.manualReview}
                </p>
              </div>
            </div>
          </motion.section>
        </div>

        {/* CATEGORY DETAIL CARDS */}
        <motion.section
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.42 }}
          className="mb-7"
        >
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Fingerprint size={17} className="text-sky-400" />
                <h2 className="text-sm font-semibold">Attack Intelligence</h2>
              </div>
              <p className="mt-1 text-[10px] text-slate-400">
                Select a category to inspect its recent events.
              </p>
            </div>

            {selectedCategory !== "ALL" && (
              <button
                onClick={() => setSelectedCategory("ALL")}
                className="flex items-center gap-1.5 text-[9px] font-semibold text-sky-400 hover:text-sky-300"
              >
                <X size={12} />
                CLEAR CATEGORY FILTER
              </button>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {DEMO_THREAT_CATEGORIES.map((category, index) => {
              const visual = categoryVisuals[category.name];
              const Icon = visual.icon;
              const selected = selectedCategory === category.name;

              return (
                <motion.button
                  type="button"
                  key={category.name}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.45 + index * 0.07 }}
                  whileHover={{ y: -4 }}
                  onClick={() =>
                    setSelectedCategory(selected ? "ALL" : category.name)
                  }
                  className={`relative overflow-hidden rounded-2xl border p-4 text-left transition-colors ${
                    selected
                      ? `${visual.border} bg-white/[0.06]`
                      : "border-white/[0.07] bg-[#101827]/90 hover:border-white/[0.15]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <Icon size={20} className={visual.text} />
                    <span className="text-[8px] font-semibold tracking-wider text-slate-500">
                      0{index + 1}
                    </span>
                  </div>

                  <p className={`mt-4 text-[10px] font-bold leading-5 ${visual.text}`}>
                    {category.name}
                  </p>

                  <p className="mt-2 text-3xl font-semibold text-white">
                    {category.count}
                  </p>

                  <p className="mt-1 text-[9px] leading-4 text-slate-400">
                    {visual.description}
                  </p>

                  <div className="mt-4 flex items-center justify-between">
                    <span className="text-[8px] font-semibold tracking-wider text-slate-500">
                      SAMPLE SIGNALS
                    </span>
                    <ArrowUpRight size={13} className="text-slate-500" />
                  </div>
                </motion.button>
              );
            })}
          </div>
        </motion.section>

        {/* RECENT ATTACK HISTORY */}
        <motion.section
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.48 }}
          className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#101827]/90"
        >
          <div className="flex flex-col justify-between gap-4 border-b border-white/[0.06] p-5 sm:flex-row sm:items-center sm:p-6">
            <div>
              <div className="flex items-center gap-2">
                <ShieldAlert size={17} className="text-rose-400" />
                <h2 className="text-sm font-semibold">Recent Attack History</h2>
                <span className="rounded-full border border-amber-400/15 bg-amber-400/[0.06] px-2 py-1 text-[8px] font-semibold tracking-wider text-amber-300">
                  DEMO REPLAY
                </span>
              </div>

              <p className="mt-2 text-[10px] text-slate-400">
                Recent representative attack records from the demonstration dataset.
              </p>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-black/20 px-3 py-2.5">
              <Search size={14} className="text-slate-500" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search threats..."
                className="w-36 bg-transparent text-xs text-slate-200 outline-none placeholder:text-slate-500 sm:w-48"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.05] bg-white/[0.015] px-5 py-3">
            <span className="text-[9px] font-semibold tracking-widest text-slate-400">
              {selectedCategory === "ALL" ? "ALL ATTACK CATEGORIES" : selectedCategory}
            </span>

            <span className="text-[9px] text-slate-400">
              {filteredThreats.length} SAMPLE RECORDS
            </span>
          </div>

          <div className="hidden grid-cols-[90px_1.2fr_1fr_100px_100px_90px] gap-3 border-b border-white/[0.05] px-5 py-3 text-[8px] font-semibold tracking-widest text-slate-500 xl:grid">
            <span>TIME</span>
            <span>ATTACK CATEGORY</span>
            <span>SOURCE AGENT</span>
            <span>RISK SCORE</span>
            <span>SEVERITY</span>
            <span>DECISION</span>
          </div>

          <div className="divide-y divide-white/[0.05]">
            <AnimatePresence mode="popLayout">
              {filteredThreats.map((threat, index) => (
                <motion.div
                  layout
                  key={threat.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: 10 }}
                  transition={{ duration: 0.25, delay: index * 0.04 }}
                  className="px-5 py-4 transition-colors hover:bg-white/[0.025]"
                >
                  <button
                    type="button"
                    aria-expanded={expandedThreat === threat.id}
                    onClick={() =>
                      setExpandedThreat(
                        expandedThreat === threat.id ? null : threat.id
                      )
                    }
                    className="grid w-full gap-3 text-left xl:grid-cols-[90px_1.2fr_1fr_100px_100px_90px] xl:items-center"
                  >
                    <span className="flex items-center gap-2 text-[10px] text-slate-400">
                      <Clock3 size={12} />
                      {threat.time}
                    </span>

                    <span>
                      <span className={`block text-[9px] font-semibold ${categoryVisuals[threat.category].text}`}>
                        {threat.category}
                      </span>
                      <span className="mt-1 block text-[9px] text-slate-500">
                        {threat.id}
                      </span>
                    </span>

                    <span className="text-[10px] text-slate-300">
                      {threat.agent}
                    </span>

                    <span className="flex items-center gap-2">
                      <span className="text-[10px] font-semibold text-slate-200">
                        {Math.round(threat.risk * 100)}%
                      </span>
                      <span className="h-1 w-9 overflow-hidden rounded-full bg-white/[0.06]">
                        <span
                          className="block h-full rounded-full bg-rose-400"
                          style={{ width: `${threat.risk * 100}%` }}
                        />
                      </span>
                    </span>

                    <span>
                      <SeverityBadge severity={threat.severity} />
                    </span>

                    <span className="flex items-center justify-between gap-2">
                      <span className={`text-[9px] font-bold tracking-wider ${
                        threat.decision === "BLOCK"
                          ? "text-emerald-300"
                          : "text-amber-300"
                      }`}>
                        {threat.decision}
                      </span>

                      {expandedThreat === threat.id
                        ? <ChevronDown size={13} className="text-slate-400" />
                        : <ChevronRight size={13} className="text-slate-400" />
                      }
                    </span>
                  </button>

                  <AnimatePresence>
                    {expandedThreat === threat.id && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.25 }}
                        className="overflow-hidden"
                      >
                        <div className="mt-4 grid gap-4 rounded-xl border border-white/[0.06] bg-black/20 p-4 md:grid-cols-2">
                          <div>
                            <p className="text-[9px] font-semibold tracking-widest text-slate-400">
                              THREAT DESCRIPTION
                            </p>

                            <p className="mt-3 text-xs leading-6 text-slate-300">
                              {threat.description}
                            </p>
                          </div>

                          <div>
                            <p className="text-[9px] font-semibold tracking-widest text-slate-400">
                              EVENT DETAILS
                            </p>

                            <div className="mt-3 space-y-2 text-[10px] text-slate-400">
                              <p>Threat ID: <span className="text-slate-200">{threat.id}</span></p>
                              <p>Source agent: <span className="text-slate-200">{threat.agent}</span></p>
                              <p>Tool name: <span className="font-mono text-slate-200">{threat.tool}</span></p>
                              <p>Risk score: <span className="text-slate-200">{threat.risk.toFixed(2)}</span></p>
                              <p>Decision: <span className="text-slate-200">{threat.decision}</span></p>
                            </div>
                          </div>

                          <div className="border-t border-white/[0.06] pt-3 text-[9px] text-amber-300/80 md:col-span-2">
                            DEMO RECORD — This is a representative sample, not a live detection.
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              ))}
            </AnimatePresence>

            {filteredThreats.length === 0 && (
              <div className="px-5 py-14 text-center">
                <Search size={24} className="mx-auto text-slate-500" />
                <p className="mt-3 text-xs font-semibold text-slate-300">
                  No matching threat records
                </p>
                <button
                  onClick={() => {
                    setSearch("");
                    setSelectedCategory("ALL");
                  }}
                  className="mt-3 text-[10px] font-semibold text-sky-400 hover:text-sky-300"
                >
                  Reset filters
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center justify-center gap-2 border-t border-white/[0.06] px-5 py-4 text-[9px] text-slate-400">
            <AlertTriangle size={12} className="text-amber-400" />
            All attack history and severity breakdowns are deterministic demonstration data.
          </div>
        </motion.section>

        {/* FOOTER */}
        <footer className="mt-7 flex flex-wrap items-center justify-between gap-3 pb-5 text-[9px] tracking-wide text-slate-600">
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
