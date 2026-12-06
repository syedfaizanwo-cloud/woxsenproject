"use client";

import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { LucideIcon } from "lucide-react";

import {
  Activity,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock3,
  Cpu,
  Database,
  Eye,
  Fingerprint,
  Globe,
  KeyRound,
  LockKeyhole,
  Radio,
  Search,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Workflow,
  X
} from "lucide-react";

import EnterpriseAIPipeline from "@/components/ui/ai-agent-pipeline";
import { DEMO_SYSTEM_STATUS } from "@/lib/demo-config";

type AgentStatus = "ACTIVE" | "BLOCKED" | "OFFLINE";
type AgentFilter = "ALL" | AgentStatus;

type Agent = {
  id: string;
  name: string;
  type: string;
  role: string;
  status: AgentStatus;
  risk: number;
  tools: string[];
  requests: number;
  description: string;
  lastActivity: string;
};

const agents: Agent[] = [
  {
    id: "AGT-001",
    name: "Research-Agent-01",
    type: "Research Assistant",
    role: "research_assistant",
    status: "ACTIVE",
    risk: 12,
    tools: ["Web Search", "Browser", "Knowledge Base"],
    requests: 1248,
    description: "Performs web research, retrieves information and summarises external sources.",
    lastActivity: "10:42:18"
  },
  {
    id: "AGT-002",
    name: "Code-Agent-02",
    type: "Code Execution Agent",
    role: "code_execution_agent",
    status: "BLOCKED",
    risk: 96,
    tools: ["Terminal", "File System", "Code Interpreter"],
    requests: 842,
    description: "Processes code execution requests and interacts with development tools.",
    lastActivity: "10:41:52"
  },
  {
    id: "AGT-003",
    name: "Data-Agent-03",
    type: "Data Analysis Agent",
    role: "data_assistant",
    status: "ACTIVE",
    risk: 34,
    tools: ["Database", "File Access", "Data Processor"],
    requests: 956,
    description: "Analyses structured information and processes authorised data resources.",
    lastActivity: "10:38:24"
  },
  {
    id: "AGT-004",
    name: "Web-Agent-04",
    type: "Web Automation Agent",
    role: "web_automation",
    status: "OFFLINE",
    risk: 8,
    tools: ["Browser", "HTTP Requests", "Web Scraper"],
    requests: 421,
    description: "Automates browser workflows and interacts with external web services.",
    lastActivity: "09:58:12"
  }
];

function statusStyle(status: AgentStatus) {
  if (status === "ACTIVE") {
    return "border-emerald-400/25 bg-emerald-400/[0.08] text-emerald-300";
  }

  if (status === "BLOCKED") {
    return "border-rose-400/25 bg-rose-400/[0.08] text-rose-300";
  }

  return "border-slate-400/20 bg-slate-400/[0.06] text-slate-400";
}

function riskStyle(risk: number) {
  if (risk >= 90) return "text-rose-300";
  if (risk >= 75) return "text-orange-300";
  if (risk >= 40) return "text-amber-300";
  return "text-emerald-300";
}

function riskColor(risk: number) {
  if (risk >= 90) return "#fb7185";
  if (risk >= 75) return "#fb923c";
  if (risk >= 40) return "#fbbf24";
  return "#34d399";
}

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
      whileHover={{ y: -5 }}
      className="group relative overflow-hidden rounded-2xl border border-white/[0.13] bg-slate-950/25 p-5 backdrop-blur-[32px] backdrop-saturate-150 shadow-[inset_0_1px_0_rgba(255,255,255,0.13),0_15px_40px_rgba(0,0,0,0.22)] transition-all hover:border-white/25"
    >
      <div className={`absolute -right-8 -top-8 h-28 w-28 rounded-full ${color} opacity-[0.09] blur-3xl`} />

      <div className="relative flex items-start justify-between">
        <div>
          <p className="text-[9px] font-semibold tracking-[0.15em] text-slate-300">
            {title}
          </p>

          <p className="mt-3 text-3xl font-semibold text-white">
            {value}
          </p>

          <p className="mt-2 text-[10px] text-slate-300">
            {detail}
          </p>
        </div>

        <div className={`rounded-xl border border-white/10 bg-white/[0.06] p-3 ${color.replace("bg-", "text-")}`}>
          <Icon size={20} strokeWidth={1.7} />
        </div>
      </div>
    </motion.div>
  );
}

function AgentRiskRing({ risk }: { risk: number }) {
  const color = riskColor(risk);

  return (
    <div
      className="relative flex h-[76px] w-[76px] shrink-0 items-center justify-center rounded-full"
      style={{
        background: `conic-gradient(${color} ${risk}%, rgba(255,255,255,0.08) ${risk}% 100%)`
      }}
    >
      <div className="absolute inset-[5px] rounded-full border border-white/[0.08] bg-slate-950/80 backdrop-blur-xl" />

      <div className="relative text-center">
        <span className={`text-xl font-bold ${riskStyle(risk)}`}>
          {risk}
        </span>
        <span className="block text-[8px] text-slate-300">
          RISK
        </span>
      </div>
    </div>
  );
}

export default function AgentsPage() {
  const [filter, setFilter] = useState<AgentFilter>("ALL");
  const [search, setSearch] = useState("");
  const [expandedAgent, setExpandedAgent] = useState<string | null>(null);

  const visibleAgents = useMemo(() => {
    return agents.filter((agent) => {
      const matchesFilter =
        filter === "ALL" || agent.status === filter;

      const searchable = [
        agent.name,
        agent.id,
        agent.type,
        agent.role,
        ...agent.tools
      ].join(" ").toLowerCase();

      return matchesFilter && searchable.includes(search.toLowerCase());
    });
  }, [filter, search]);

  const activeAgents = agents.filter(
    (agent) => agent.status === "ACTIVE"
  ).length;

  const blockedAgents = agents.filter(
    (agent) => agent.status === "BLOCKED"
  ).length;

  const offlineAgents = agents.filter(
    (agent) => agent.status === "OFFLINE"
  ).length;

  const totalRequests = agents.reduce(
    (total, agent) => total + agent.requests,
    0
  );

  const filters: AgentFilter[] = [
    "ALL",
    "ACTIVE",
    "BLOCKED",
    "OFFLINE"
  ];

  return (
    <div className="relative isolate min-h-screen overflow-hidden px-5 py-7 text-white sm:px-8 lg:px-10">

      {/* LIQUID GLASS BACKGROUND LIGHT SOURCES */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      >
        <div className="absolute left-[5%] top-[10%] h-96 w-96 rounded-full bg-sky-400/[0.10] blur-[130px]" />
        <div className="absolute right-[8%] top-[35%] h-96 w-96 rounded-full bg-violet-500/[0.08] blur-[130px]" />
        <div className="absolute bottom-[5%] left-[40%] h-80 w-80 rounded-full bg-cyan-400/[0.06] blur-[120px]" />
      </div>

      <div className="mx-auto max-w-[1600px]">

        {/* HEADER */}
        <motion.header
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-7 flex flex-col justify-between gap-4 lg:flex-row lg:items-center"
        >
          <div>
            <div className="mb-3 flex items-center gap-2 text-[10px] font-semibold tracking-[0.25em] text-sky-400">
              <Bot size={14} />
              AGENTLOCK / SECURITY OPERATIONS / AGENTS
            </div>

            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              AI Agent <span className="text-sky-400">Management.</span>
            </h1>

            <p className="mt-2 text-sm text-slate-300">
              Monitor registered agents, permissions and security posture.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-4 py-3 text-[9px] font-semibold tracking-wider text-amber-300">
              <Radio size={13} className="animate-pulse" />
              {DEMO_SYSTEM_STATUS.environment}
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-white/[0.13] bg-slate-950/25 px-4 py-3 text-[9px] font-semibold tracking-wider text-slate-300 backdrop-blur-2xl">
              <span className="h-2 w-2 rounded-full bg-slate-500" />
              GATEWAY {DEMO_SYSTEM_STATUS.gateway}
            </div>
          </div>
        </motion.header>

        {/* COMPACT HERO */}
        <motion.section
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
          className="relative mb-6 overflow-hidden rounded-3xl border border-sky-300/[0.20] bg-slate-950/30 p-5 backdrop-blur-[35px] backdrop-saturate-150 shadow-[inset_0_1px_0_rgba(255,255,255,0.15),0_20px_60px_rgba(0,0,0,0.25)] sm:p-7"
        >
          <div className="absolute -right-20 -top-28 h-80 w-80 rounded-full bg-sky-400/[0.10] blur-[110px]" />

          <div className="relative flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div>
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-sky-300/20 bg-white/[0.05] px-3 py-1.5 text-[8px] font-bold tracking-[0.18em] text-sky-300 backdrop-blur-xl">
                <Fingerprint size={12} />
                AUTONOMOUS AGENT REGISTRY
              </div>

              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                Every agent.
                <span className="text-sky-300"> One security layer.</span>
              </h2>

              <p className="mt-3 max-w-2xl text-xs leading-6 text-slate-300">
                Inspect the permissions, risk exposure, activity and security
                state of every registered AI agent.
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-3 rounded-2xl border border-white/[0.13] bg-white/[0.04] p-4 backdrop-blur-2xl">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-sky-300/20 bg-sky-400/[0.08] text-sky-300">
                <Bot size={26} />
              </div>

              <div>
                <p className="text-[8px] font-semibold tracking-widest text-slate-300">
                  REGISTERED AGENTS
                </p>
                <p className="mt-1 text-2xl font-bold text-white">
                  {agents.length.toString().padStart(2, "0")}
                </p>
              </div>
            </div>
          </div>
        </motion.section>

        {/* DEMO NOTICE */}
        <div className="mb-6 flex items-center gap-3 rounded-xl border border-amber-400/20 bg-slate-950/25 px-4 py-3 backdrop-blur-xl">
          <Radio size={14} className="shrink-0 text-amber-400" />
          <p className="text-[10px] leading-5 text-amber-200">
            DEMO MODE — Agent registry, request volumes and statuses are sample data. Live gateway telemetry is not connected.
          </p>
        </div>

        {/* KPI CARDS */}
        <div className="mb-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="REGISTERED AGENTS"
            value={agents.length.toString().padStart(2, "0")}
            detail="Sample registry entries"
            icon={Bot}
            color="bg-sky-400"
            delay={0.1}
          />

          <StatCard
            title="ACTIVE AGENTS"
            value={activeAgents.toString().padStart(2, "0")}
            detail="Sample active status"
            icon={Activity}
            color="bg-emerald-400"
            delay={0.16}
          />

          <StatCard
            title="BLOCKED AGENTS"
            value={blockedAgents.toString().padStart(2, "0")}
            detail="Sample security state"
            icon={ShieldAlert}
            color="bg-rose-400"
            delay={0.22}
          />

          <StatCard
            title="OFFLINE AGENTS"
            value={offlineAgents.toString().padStart(2, "0")}
            detail="Sample offline status"
            icon={Cpu}
            color="bg-violet-400"
            delay={0.28}
          />
        </div>

        {/* REGISTERED AGENTS */}
        <motion.section
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="overflow-hidden rounded-3xl border border-white/[0.14] bg-slate-950/25 p-5 backdrop-blur-[32px] backdrop-saturate-150 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_20px_60px_rgba(0,0,0,0.22)] sm:p-6"
        >
          {/* SECTION HEADER */}
          <div className="mb-6 flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
            <div>
              <div className="flex items-center gap-2">
                <Fingerprint size={17} className="text-sky-400" />
                <h2 className="text-sm font-semibold">
                  Registered AI Agents
                </h2>
                <span className="rounded-full border border-white/[0.10] bg-white/[0.04] px-2 py-1 text-[8px] text-slate-300">
                  {visibleAgents.length} SHOWN
                </span>
              </div>

              <p className="mt-2 text-[10px] text-slate-300">
                Agent identities, permissions and security assessment.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 rounded-xl border border-white/[0.13] bg-slate-950/30 px-3 py-2.5 backdrop-blur-xl">
                <Search size={14} className="text-slate-400" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search agents..."
                  className="w-36 bg-transparent text-xs text-white outline-none placeholder:text-slate-400 sm:w-48"
                />
              </div>

              <button
                onClick={() => {
                  setSearch("");
                  setFilter("ALL");
                }}
                className="flex items-center gap-1.5 text-[9px] font-semibold text-sky-300 hover:text-sky-200"
              >
                <X size={12} />
                RESET
              </button>
            </div>
          </div>

          {/* STATUS FILTERS */}
          <div className="mb-6 flex flex-wrap gap-2 border-b border-white/[0.08] pb-5">
            {filters.map((item) => (
              <button
                key={item}
                onClick={() => setFilter(item)}
                className={`rounded-lg border px-3 py-2 text-[9px] font-semibold tracking-wider transition-all ${
                  filter === item
                    ? item === "ACTIVE"
                      ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                      : item === "BLOCKED"
                        ? "border-rose-400/30 bg-rose-400/10 text-rose-300"
                        : item === "OFFLINE"
                          ? "border-slate-400/30 bg-slate-400/10 text-slate-300"
                          : "border-sky-400/30 bg-sky-400/10 text-sky-300"
                    : "border-white/[0.09] bg-white/[0.025] text-slate-400 hover:bg-white/[0.07] hover:text-white"
                }`}
              >
                {item === "ALL" ? "ALL AGENTS" : item}
              </button>
            ))}
          </div>

          {/* AGENT GRID */}
          <div className="grid gap-5 lg:grid-cols-2">
            <AnimatePresence mode="popLayout">
              {visibleAgents.map((agent, index) => (
                <motion.article
                  layout
                  key={agent.id}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  transition={{ duration: 0.3, delay: index * 0.05 }}
                  className="group relative min-w-0 overflow-hidden rounded-2xl border border-white/[0.15] bg-slate-950/25 p-5 backdrop-blur-[32px] backdrop-saturate-150 shadow-[inset_0_1px_0_rgba(255,255,255,0.13),0_15px_45px_rgba(0,0,0,0.24)] transition-all hover:-translate-y-1 hover:border-white/[0.25] hover:bg-white/[0.035]"
                >
                  <div className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full bg-sky-400/[0.07] blur-[75px] transition-opacity group-hover:opacity-150" />

                  {/* AGENT IDENTITY */}
                  <div className="relative flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-sky-300/20 bg-sky-400/[0.07] backdrop-blur-xl">
                        <Bot size={24} className="text-sky-300" />
                        <span
                          className={`absolute -bottom-1 -right-1 h-3 w-3 rounded-full border-2 border-slate-900 ${
                            agent.status === "ACTIVE"
                              ? "bg-emerald-400 shadow-[0_0_10px_#34d399]"
                              : agent.status === "BLOCKED"
                                ? "bg-rose-400"
                                : "bg-slate-500"
                          }`}
                        />
                      </div>

                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-semibold text-white">
                          {agent.name}
                        </h3>

                        <p className="mt-1 text-[9px] text-slate-300">
                          {agent.id} · {agent.type}
                        </p>

                        <p className="mt-1 truncate text-[9px] text-slate-400">
                          {agent.role}
                        </p>
                      </div>
                    </div>

                    <span className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-[8px] font-bold tracking-wider ${statusStyle(agent.status)}`}>
                      {agent.status}
                    </span>
                  </div>

                  {/* RISK AND REQUESTS */}
                  <div className="relative mt-7 grid grid-cols-[auto_1fr] items-center gap-5">
                    <div className="flex flex-col items-center gap-2">
                      <AgentRiskRing risk={agent.risk} />
                      <span className="text-[8px] font-semibold tracking-wider text-slate-300">
                        RISK SCORE
                      </span>
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[9px] font-semibold tracking-widest text-slate-300">
                          REQUEST ACTIVITY
                        </p>
                        <Activity size={13} className="text-sky-400" />
                      </div>

                      <p className="mt-2 text-2xl font-semibold text-white">
                        {agent.requests.toLocaleString("en-US")}
                      </p>

                      <p className="mt-1 text-[9px] text-slate-300">
                        Illustrative total requests
                      </p>

                      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{
                            width: `${Math.max(5, (agent.requests / 1300) * 100)}%`
                          }}
                          transition={{ duration: 0.9, delay: 0.2 + index * 0.08 }}
                          className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-300"
                        />
                      </div>
                    </div>
                  </div>

                  {/* TOOL PERMISSIONS */}
                  <div className="relative mt-6 rounded-xl border border-white/[0.10] bg-slate-900/30 p-4 backdrop-blur-2xl">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-[9px] font-semibold tracking-wider text-slate-300">
                        <KeyRound size={13} className="text-sky-400" />
                        AUTHORISED TOOLS
                      </span>

                      <span className="text-[8px] text-slate-400">
                        {agent.tools.length} TOOLS
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {agent.tools.map((tool) => (
                        <span
                          key={tool}
                          className="rounded-lg border border-white/[0.10] bg-white/[0.035] px-2.5 py-1.5 text-[9px] text-slate-200"
                        >
                          {tool}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* ASSESSMENT */}
                  <div className="relative mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.09] pt-4">
                    <div>
                      <p className="text-[9px] text-slate-400">
                        SECURITY ASSESSMENT
                      </p>

                      <p className={`mt-1 flex items-center gap-1.5 text-[10px] font-semibold ${
                        agent.risk >= 75
                          ? "text-rose-300"
                          : agent.risk >= 40
                            ? "text-amber-300"
                            : "text-emerald-300"
                      }`}>
                        {agent.risk >= 75
                          ? <ShieldAlert size={13} />
                          : <ShieldCheck size={13} />
                        }

                        {agent.risk >= 75
                          ? "Elevated Risk"
                          : agent.risk >= 40
                            ? "Moderate Risk"
                            : "Low Risk"
                        }
                      </p>
                    </div>

                    <button
                      onClick={() =>
                        setExpandedAgent(
                          expandedAgent === agent.id ? null : agent.id
                        )
                      }
                      aria-expanded={expandedAgent === agent.id}
                      className="flex items-center gap-2 rounded-lg border border-white/[0.11] bg-white/[0.035] px-3 py-2 text-[9px] font-semibold text-slate-200 transition-all hover:border-sky-300/30 hover:bg-sky-400/[0.07] hover:text-sky-200"
                    >
                      <Eye size={12} />
                      Inspect Agent

                      {expandedAgent === agent.id
                        ? <ChevronDown size={12} />
                        : <ChevronRight size={12} />
                      }
                    </button>
                  </div>

                  {/* EXPANDED DETAILS */}
                  <AnimatePresence>
                    {expandedAgent === agent.id && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.25 }}
                        className="relative overflow-hidden"
                      >
                        <div className="mt-5 space-y-4 border-t border-white/[0.09] pt-5">
                          <div>
                            <p className="text-[9px] font-semibold tracking-widest text-slate-300">
                              AGENT DESCRIPTION
                            </p>
                            <p className="mt-2 text-xs leading-6 text-slate-300">
                              {agent.description}
                            </p>
                          </div>

                          <div className="grid gap-3 sm:grid-cols-2">
                            <div className="rounded-xl border border-white/[0.10] bg-slate-900/30 p-3 backdrop-blur-xl">
                              <div className="flex items-center gap-2 text-[9px] text-slate-300">
                                <Clock3 size={12} className="text-sky-400" />
                                LAST ACTIVITY
                              </div>
                              <p className="mt-2 text-sm font-semibold text-white">
                                {agent.lastActivity}
                              </p>
                            </div>

                            <div className="rounded-xl border border-white/[0.10] bg-slate-900/30 p-3 backdrop-blur-xl">
                              <div className="flex items-center gap-2 text-[9px] text-slate-300">
                                <LockKeyhole size={12} className="text-emerald-400" />
                                ACCESS STATUS
                              </div>
                              <p className="mt-2 text-sm font-semibold text-white">
                                {agent.status}
                              </p>
                            </div>
                          </div>

                          <div className="rounded-xl border border-amber-400/15 bg-amber-400/[0.035] p-3">
                            <p className="text-[9px] leading-5 text-amber-200">
                              SAMPLE AGENT PROFILE — Permissions, risk scores and activity shown here are illustrative demo data.
                            </p>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.article>
              ))}
            </AnimatePresence>
          </div>

          {visibleAgents.length === 0 && (
            <div className="py-14 text-center">
              <Search size={24} className="mx-auto text-slate-400" />
              <p className="mt-3 text-sm font-semibold text-slate-200">
                No matching agents
              </p>
              <p className="mt-1 text-[10px] text-slate-400">
                Try another search or status filter.
              </p>
            </div>
          )}
        </motion.section>

        {/* AUTONOMOUS PIPELINE */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="relative mt-7 overflow-hidden rounded-3xl border border-white/[0.14] bg-slate-950/25 p-5 backdrop-blur-[32px] backdrop-saturate-150 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_20px_60px_rgba(0,0,0,0.22)] sm:p-6"
        >
          <div className="absolute -right-20 -top-24 h-64 w-64 rounded-full bg-sky-400/[0.07] blur-[100px]" />

          <div className="relative mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Workflow size={17} className="text-sky-400" />
                <h2 className="text-sm font-semibold">
                  Autonomous Agent Pipeline
                </h2>
              </div>

              <p className="mt-2 text-[10px] text-slate-300">
                Visual representation of agent requests and connected tool execution.
              </p>
            </div>

            <span className="rounded-lg border border-sky-400/20 bg-sky-400/[0.06] px-3 py-2 text-[8px] font-semibold tracking-wider text-sky-300">
              ILLUSTRATIVE FLOW
            </span>
          </div>

          <div className="relative">
            <EnterpriseAIPipeline />
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2 border-t border-white/[0.08] pt-4 text-[9px] text-slate-300">
            <Radio size={12} className="text-amber-400" />
            SIMULATED PIPELINE TELEMETRY · LIVE GATEWAY CONNECTION PENDING
          </div>
        </motion.section>

        {/* SECURITY POLICY */}
        <motion.section
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.46 }}
          className="mt-7 rounded-3xl border border-white/[0.13] bg-slate-950/25 p-5 backdrop-blur-[32px] backdrop-saturate-150 shadow-[inset_0_1px_0_rgba(255,255,255,0.10),0_15px_45px_rgba(0,0,0,0.20)] sm:p-6"
        >
          <div className="mb-5 flex items-center gap-2">
            <ShieldCheck size={17} className="text-sky-400" />
            <h2 className="text-sm font-semibold">
              Agent Security Policy
            </h2>
          </div>

          <p className="mb-6 text-xs leading-6 text-slate-300">
            AgentLock demonstrates risk-based inspection using permission checks,
            request context and configured security thresholds.
          </p>

          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.045] p-4 backdrop-blur-xl">
              <p className="text-xs font-semibold text-emerald-300">
                0–39 · LOW RISK
              </p>
              <p className="mt-2 text-[10px] leading-5 text-slate-300">
                Requests may proceed under configured access policies.
              </p>
            </div>

            <div className="rounded-2xl border border-amber-400/20 bg-amber-400/[0.045] p-4 backdrop-blur-xl">
              <p className="text-xs font-semibold text-amber-300">
                40–74 · MEDIUM RISK
              </p>
              <p className="mt-2 text-[10px] leading-5 text-slate-300">
                Additional monitoring or human review may be required.
              </p>
            </div>

            <div className="rounded-2xl border border-rose-400/20 bg-rose-400/[0.045] p-4 backdrop-blur-xl">
              <p className="text-xs font-semibold text-rose-300">
                75–100 · HIGH RISK
              </p>
              <p className="mt-2 text-[10px] leading-5 text-slate-300">
                Requests should be blocked or escalated for human review.
              </p>
            </div>
          </div>
        </motion.section>

        {/* FOOTER */}
        <footer className="mt-8 flex flex-wrap items-center justify-between gap-3 pb-5 text-[9px] tracking-wide text-slate-400">
          <span>
            AGENTLOCK 2.0 · AUTONOMOUS AI SECURITY GATEWAY
          </span>

          <span className="flex items-center gap-2">
            <LockKeyhole size={11} />
            DEMONSTRATION ENVIRONMENT
          </span>
        </footer>
      </div>
    </div>
  );
}
