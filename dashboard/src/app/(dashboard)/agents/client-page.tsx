"use client";

import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { LucideIcon } from "lucide-react";

import {
  Activity,
  Bot,
  ChevronDown,
  ChevronRight,
  Clock3,
  Cpu,
  Eye,
  Fingerprint,
  LockKeyhole,
  Radio,
  Search,
  ShieldAlert,
  ShieldCheck,
  Workflow,
  X
} from "lucide-react";

import EnterpriseAIPipeline from "@/components/ui/ai-agent-pipeline";
import InfoButton from "@/components/ui/InfoButton";
import {
  type DashboardAgent,
  displayLabel,
  formatApiDate,
} from "@/lib/dashboard-api";
import { useApiResource } from "@/lib/use-api-resource";

type AgentFilter = "ALL" | string;
function statusStyle(status: string) {
  const normalized = status.toLowerCase();
  if (["active", "ready", "enabled"].includes(normalized)) {
    return "border-emerald-400/25 bg-emerald-400/[0.08] text-emerald-300";
  }
  if (["quarantined", "blocked", "disabled"].includes(normalized)) {
    return "border-rose-400/25 bg-rose-400/[0.08] text-rose-300";
  }
  return "border-slate-400/20 bg-slate-400/[0.06] text-slate-300";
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

        <div className="flex items-center gap-2">
          <InfoButton
            title={title}
            detail={detail}
          />
          <div className={`rounded-xl border border-white/10 bg-white/[0.06] p-3 ${color.replace("bg-", "text-")}`}>
            <Icon size={20} strokeWidth={1.7} />
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export default function AgentsPage() {
  const [filter, setFilter] = useState<AgentFilter>("ALL");
  const [search, setSearch] = useState("");
  const [expandedAgent, setExpandedAgent] = useState<string | null>(null);
  const registry = useApiResource<DashboardAgent[]>("/v1/dashboard/agents", 5000);
  const agents = useMemo(() => registry.data ?? [], [registry.data]);
  const states = [...new Set(agents.map((agent) => agent.state))].sort();

  const visibleAgents = useMemo(() => {
    return agents.filter((agent) => {
      const matchesFilter =
        filter === "ALL" || agent.state === filter;

      const searchable = [
        agent.name,
        agent.id,
        agent.role,
        agent.state,
        agent.incident_id ?? "",
        agent.workflow_id ?? "",
      ].join(" ").toLowerCase();

      return matchesFilter && searchable.includes(search.toLowerCase());
    });
  }, [agents, filter, search]);

  const enabledCredentials = agents.filter((agent) => agent.credential_enabled).length;
  const openIncidents = agents.filter((agent) => Boolean(agent.incident_id)).length;
  const activeWorkflows = agents.filter((agent) => Boolean(agent.workflow_id)).length;
  const filters: AgentFilter[] = ["ALL", ...states];

  return (
    <div className="dashboard-page relative isolate overflow-hidden text-white">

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
              AI <span className="text-sky-400">agents</span>
            </h1>

            <p className="mt-2 text-sm text-slate-300">
              Review registered agent identities and their current gateway lifecycle state.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-xl border border-white/[0.13] bg-slate-950/25 px-4 py-3 text-[9px] font-semibold tracking-wider text-slate-300 backdrop-blur-2xl">
              <span className={`h-2 w-2 rounded-full ${registry.error ? "bg-rose-400" : "bg-emerald-400"}`} />
              GATEWAY {registry.error ? "UNAVAILABLE" : registry.isLoading ? "CHECKING" : "CONNECTED"}
            </div>
          </div>
        </motion.header>

        {/* AUTONOMOUS PIPELINE */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="relative mb-7 overflow-hidden rounded-3xl border border-white/[0.14] bg-slate-950/25 p-5 backdrop-blur-[32px] backdrop-saturate-150 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_20px_60px_rgba(0,0,0,0.22)] sm:p-6"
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
                Reference view of the AgentLock request inspection stages.
              </p>
            </div>

            <span className="rounded-lg border border-sky-400/20 bg-sky-400/[0.06] px-3 py-2 text-[8px] font-semibold tracking-wider text-sky-300">
              REFERENCE FLOW
            </span>
          </div>

          <div className="relative">
            <EnterpriseAIPipeline />
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2 border-t border-white/[0.08] pt-4 text-[9px] text-slate-300">
            <Radio size={12} className="text-amber-400" />
            Pipeline stages are illustrative; agent state below is returned by the gateway.
          </div>
        </motion.section>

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
                Agents at a glance.
              </h2>

              <p className="mt-3 max-w-2xl text-xs leading-6 text-slate-300">
                Check each agent&apos;s registered identity, lifecycle and linked workflow or incident.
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
                  {registry.data ? agents.length.toString().padStart(2, "0") : "—"}
                </p>
              </div>
            </div>
          </div>
        </motion.section>

        {/* KPI CARDS */}
        <div className="mb-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="REGISTERED AGENTS"
            value={registry.data ? agents.length.toString().padStart(2, "0") : "—"}
            detail="Gateway agent registry"
            icon={Bot}
            color="bg-sky-400"
            delay={0.1}
          />

          <StatCard
            title="CREDENTIALS ENABLED"
            value={registry.data ? enabledCredentials.toString().padStart(2, "0") : "—"}
            detail="Registry credential state"
            icon={Activity}
            color="bg-emerald-400"
            delay={0.16}
          />

          <StatCard
            title="LINKED INCIDENTS"
            value={registry.data ? openIncidents.toString().padStart(2, "0") : "—"}
            detail="Agents with incident IDs"
            icon={ShieldAlert}
            color="bg-rose-400"
            delay={0.22}
          />

          <StatCard
            title="ACTIVE WORKFLOWS"
            value={registry.data ? activeWorkflows.toString().padStart(2, "0") : "—"}
            detail="Agents with workflow IDs"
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
                Live agent identities and lifecycle metadata returned by the gateway.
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
                    ? ["active", "ready", "enabled"].includes(item.toLowerCase())
                      ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                      : ["quarantined", "blocked", "disabled"].includes(item.toLowerCase())
                        ? "border-rose-400/30 bg-rose-400/10 text-rose-300"
                        : "border-sky-400/30 bg-sky-400/10 text-sky-300"
                    : "border-white/[0.09] bg-white/[0.025] text-slate-400 hover:bg-white/[0.07] hover:text-white"
                }`}
              >
                {item === "ALL" ? "ALL AGENTS" : displayLabel(item).toUpperCase()}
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
                            ["active", "ready", "enabled"].includes(agent.state.toLowerCase())
                              ? "bg-emerald-400 shadow-[0_0_10px_#34d399]"
                              : ["quarantined", "blocked", "disabled"].includes(agent.state.toLowerCase())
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
                          {agent.id}
                        </p>

                        <p className="mt-1 truncate text-[9px] text-slate-400">
                          {agent.role}
                        </p>
                      </div>
                    </div>

                    <span className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-[8px] font-bold tracking-wider ${statusStyle(agent.state)}`}>
                      {displayLabel(agent.state).toUpperCase()}
                    </span>
                  </div>

                  <div className="relative mt-7 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-white/[0.10] bg-slate-900/30 p-4">
                      <p className="text-[9px] font-semibold tracking-widest text-slate-400">CREDENTIAL</p>
                      <p className="mt-2 text-sm font-semibold text-white">
                        {agent.credential_enabled ? "Enabled" : "Disabled"}
                      </p>
                    </div>
                    <div className="rounded-xl border border-white/[0.10] bg-slate-900/30 p-4">
                      <p className="text-[9px] font-semibold tracking-widest text-slate-400">REVISION</p>
                      <p className="mt-2 text-sm font-semibold text-white">{agent.revision}</p>
                    </div>
                  </div>

                  {/* ASSESSMENT */}
                  <div className="relative mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.09] pt-4">
                    <div>
                      <p className="text-[9px] text-slate-400">
                        SECURITY ASSESSMENT
                      </p>

                      <p className="mt-1 flex items-center gap-1.5 text-[10px] font-semibold text-slate-200">
                        <ShieldCheck size={13} />
                        {displayLabel(agent.state)}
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
                              AGENT REGISTRY DETAILS
                            </p>
                            <p className="mt-2 text-xs leading-6 text-slate-300">
                              Registered as {agent.name} with role {agent.role}.
                            </p>
                          </div>

                          <div className="grid gap-3 sm:grid-cols-2">
                            <div className="rounded-xl border border-white/[0.10] bg-slate-900/30 p-3 backdrop-blur-xl">
                              <div className="flex items-center gap-2 text-[9px] text-slate-300">
                                <Clock3 size={12} className="text-sky-400" />
                                UPDATED AT
                              </div>
                              <p className="mt-2 text-sm font-semibold text-white">
                                {formatApiDate(agent.updated_at)}
                              </p>
                            </div>

                            <div className="rounded-xl border border-white/[0.10] bg-slate-900/30 p-3 backdrop-blur-xl">
                              <div className="flex items-center gap-2 text-[9px] text-slate-300">
                                <LockKeyhole size={12} className="text-emerald-400" />
                                INCIDENT
                              </div>
                              <p className="mt-2 text-sm font-semibold text-white">
                                {agent.incident_id ?? "None recorded"}
                              </p>
                            </div>
                            <div className="rounded-xl border border-white/[0.10] bg-slate-900/30 p-3 backdrop-blur-xl">
                              <div className="flex items-center gap-2 text-[9px] text-slate-300">
                                <Activity size={12} className="text-sky-400" />
                                WORKFLOW
                              </div>
                              <p className="mt-2 break-all text-sm font-semibold text-white">
                                {agent.workflow_id ?? "None recorded"}
                              </p>
                            </div>
                            <div className="rounded-xl border border-white/[0.10] bg-slate-900/30 p-3 backdrop-blur-xl">
                              <div className="flex items-center gap-2 text-[9px] text-slate-300">
                                <Activity size={12} className="text-sky-400" />
                                UPSTREAM AGENT
                              </div>
                              <p className="mt-2 text-sm font-semibold text-white">
                                {agent.upstream_id ?? "None recorded"}
                              </p>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.article>
              ))}
            </AnimatePresence>
          </div>

          {registry.error && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-400/20 bg-rose-400/[0.05] p-4 text-xs text-rose-200">
              <span>{registry.error}</span>
              <button onClick={() => void registry.reload()} className="font-semibold underline">Retry</button>
            </div>
          )}

          {visibleAgents.length === 0 && (
            <div className="py-14 text-center">
              <Search size={24} className="mx-auto text-slate-400" />
              <p className="mt-3 text-sm font-semibold text-slate-200">
                {registry.isLoading ? "Loading registered agents…" : "No matching agents"}
              </p>
              <p className="mt-1 text-[10px] text-slate-400">
                {registry.error ? "Retry the request to load the live registry." : "Try another search or lifecycle-state filter."}
              </p>
            </div>
          )}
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

          <p className="text-xs leading-6 text-slate-300">
            This registry exposes lifecycle and ownership metadata, not per-agent risk scores or tool permissions.
            Security decisions and risk assessments are returned by the gateway for individual requests and are
            intentionally not inferred from an agent&apos;s state here.
          </p>
        </motion.section>

        {/* FOOTER */}
        <footer className="mt-8 flex flex-wrap items-center justify-between gap-3 pb-5 text-[9px] tracking-wide text-slate-400">
          <span>
            AGENTLOCK 2.0 · AUTONOMOUS AI SECURITY GATEWAY
          </span>

          <span className="flex items-center gap-2">
            <LockKeyhole size={11} />
            LIVE AGENT REGISTRY
          </span>
        </footer>
      </div>
    </div>
  );
}
