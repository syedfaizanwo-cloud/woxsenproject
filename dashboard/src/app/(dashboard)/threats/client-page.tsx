"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import {
  ArrowUpRight,
  Bug,
  ChevronDown,
  ChevronRight,
  Clock3,
  DatabaseZap,
  Eye,
  FileWarning,
  Fingerprint,
  KeyRound,
  LockKeyhole,
  Search,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Wrench,
  X
} from "lucide-react";

import type { LucideIcon } from "lucide-react";
import InfoButton from "@/components/ui/InfoButton";
import {
  type AuditLog,
  type AuditLogResponse,
  type DashboardOverview,
  displayLabel,
  formatApiDate,
  riskAsPercent,
} from "@/lib/dashboard-api";
import { useApiResource } from "@/lib/use-api-resource";

type CategoryName = string;

type Threat = {
  id: string;
  category: CategoryName;
  agent: string;
  tool: string;
  risk: number;
  decision: AuditLog["decision"];
  time: string;
  description: string;
};

const categoryVisuals: Record<
  string,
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

const defaultCategoryVisual = {
  icon: Bug,
  color: "#38bdf8",
  text: "text-sky-300",
  border: "border-sky-400/20",
  bar: "bg-sky-400",
  description: "Category recorded by the backend analyzer.",
};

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

        <div className="flex items-center gap-2">
          <InfoButton
            title={title}
            detail={description}
          />
          <div className={`rounded-xl border border-white/[0.08] bg-white/[0.04] p-3 ${color.replace("bg-", "text-")}`}>
            <Icon size={20} strokeWidth={1.7} />
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function categoryPercentage(count: number, total: number) {
  return total > 0 ? (count / total) * 100 : 0;
}

export default function ThreatsPage() {
  const [selectedCategory, setSelectedCategory] = useState<CategoryName | "ALL">("ALL");
  const [search, setSearch] = useState("");
  const [expandedThreat, setExpandedThreat] = useState<string | null>(null);
  const audit = useApiResource<AuditLogResponse>("/v1/dashboard/logs?limit=100", 5000);
  const overview = useApiResource<DashboardOverview>("/v1/dashboard/overview", 5000);
  const threats = useMemo<Threat[]>(
    () =>
      (audit.data?.logs ?? [])
        .filter((log) => log.decision !== "ALLOW")
        .map((log) => ({
          id: log.request_id,
          category: displayLabel(log.attack_vector || "Uncategorized").toUpperCase(),
          agent: log.agent_id,
          tool: log.tool_name,
          risk: riskAsPercent(log.risk_score),
          decision: log.decision,
          time: formatApiDate(log.created_at),
          description: log.reasoning,
        })),
    [audit.data]
  );
  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const threat of threats) {
      counts.set(threat.category, (counts.get(threat.category) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort((left, right) => right[1] - left[1])
      .map(([name, count], index) => ({
        name,
        count,
        visual: Object.values(categoryVisuals)[index] ?? defaultCategoryVisual,
      }));
  }, [threats]);
  const decisions = overview.data?.decisions ?? {};
  const totalThreats = threats.length;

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
        threat.decision
      ].join(" ").toLowerCase();

      return categoryMatches && searchable.includes(search.toLowerCase());
    });
  }, [threats, selectedCategory, search]);

  const chartSegments = categories.map((category, index) => {
    const start = categories
      .slice(0, index)
      .reduce(
        (total, previous) =>
          total + categoryPercentage(previous.count, totalThreats),
        0
      );
    const end = start + categoryPercentage(category.count, totalThreats);
    return `${category.visual.color} ${start}% ${end}%`;
  });
  const chartGradient = chartSegments.length
    ? `conic-gradient(${chartSegments.join(", ")})`
    : "rgba(255,255,255,0.08)";

  return (
    <div className="dashboard-page text-white">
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
              Review categories and non-allow decisions recorded by the gateway.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-[9px] font-semibold tracking-wider text-slate-400">
              <span className={`h-2 w-2 rounded-full ${audit.error ? "bg-rose-400" : "bg-emerald-400"}`} />
              GATEWAY {audit.error ? "UNAVAILABLE" : audit.isLoading ? "CHECKING" : "CONNECTED"}
            </span>
          </div>
        </motion.header>

        {/* METRICS */}
        <div className="mb-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="NON-ALLOW DECISIONS"
            value={audit.data ? totalThreats.toString() : "—"}
            description="In the latest audit page"
            icon={ShieldAlert}
            color="bg-rose-400"
            delay={0.1}
          />

          <StatCard
            title="THREATS BLOCKED"
            value={overview.data ? String(decisions.BLOCK ?? 0) : "—"}
            description="Backend BLOCK decisions"
            icon={ShieldCheck}
            color="bg-emerald-400"
            delay={0.16}
          />

          <StatCard
            title="REQUIRING MANUAL REVIEW"
            value={overview.data ? String(decisions.QUARANTINE ?? 0) : "—"}
            description="Backend QUARANTINE decisions"
            icon={Eye}
            color="bg-amber-400"
            delay={0.22}
          />

          <StatCard
            title="ATTACK CATEGORIES"
            value={audit.data ? categories.length.toString().padStart(2, "0") : "—"}
            description="Categories in recent records"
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
                  Distribution in the latest page of non-allow audit records.
                </p>
              </div>

              <span className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-3 py-2 text-[8px] font-semibold tracking-wider text-slate-400">
                {categories.length} CATEGORIES
              </span>
            </div>

            <div className="flex flex-col items-center gap-8 md:flex-row md:justify-around">
              <div
                className="relative flex h-48 w-48 shrink-0 items-center justify-center rounded-full"
                style={{ background: chartGradient }}
              >
                <div className="flex h-36 w-36 flex-col items-center justify-center rounded-full bg-[#101827] shadow-inner">
                  <span className="text-4xl font-semibold">
                    {audit.data ? totalThreats : "—"}
                  </span>
                  <span className="mt-1 text-[8px] font-semibold tracking-[0.18em] text-slate-400">
                    AUDIT RECORDS
                  </span>
                </div>
              </div>

              <div className="w-full min-w-0 space-y-4">
                {categories.map((category) => {
                  const visual = category.visual;
                  const Icon = visual.icon;
                  const percentage = categoryPercentage(category.count, totalThreats);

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
                        <div
                          style={{ width: `${percentage}%` }}
                          className={`h-full rounded-full ${visual.bar}`}
                        />
                      </div>

                      <p className="mt-1 text-right text-[8px] text-slate-500">
                        {percentage.toFixed(1)}% of latest records
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.section>

          {/* DECISION OUTCOMES */}
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.38 }}
            className="rounded-2xl border border-white/[0.07] bg-[#101827]/90 p-5 sm:p-6"
          >
            <div className="mb-6 flex items-center gap-2">
              <ShieldCheck size={17} className="text-amber-400" />
              <h2 className="text-sm font-semibold">Policy Outcomes</h2>
            </div>

            <p className="mb-5 text-[10px] leading-5 text-slate-400">
              Decision counts reported by the authenticated dashboard overview.
            </p>

            <div className="grid gap-3 sm:grid-cols-3">
              {[
                { label: "ALLOW", color: "text-emerald-300" },
                { label: "BLOCK", color: "text-rose-300" },
                { label: "QUARANTINE", color: "text-amber-300" },
              ].map(({ label, color }) => (
                <div key={label} className="rounded-xl border border-white/[0.07] bg-black/20 p-4">
                  <p className="text-[9px] font-semibold tracking-widest text-slate-500">{label}</p>
                  <p className={`mt-3 text-2xl font-semibold ${color}`}>
                    {overview.data ? decisions[label] ?? 0 : "—"}
                  </p>
                </div>
              ))}
            </div>
            {overview.error && (
              <div className="mt-4 flex justify-between gap-3 text-[10px] text-rose-300">
                <span>{overview.error}</span>
                <button onClick={() => void overview.reload()} className="font-semibold underline">Retry</button>
              </div>
            )}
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
            {categories.map((category, index) => {
              const visual = category.visual;
              const Icon = visual.icon;
              const selected = selectedCategory === category.name;

              return (
                <motion.button
                  type="button"
                  key={category.name}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.45 + index * 0.07 }}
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
                      RECORDED SIGNALS
                    </span>
                    <ArrowUpRight size={13} className="text-slate-500" />
                  </div>
                </motion.button>
              );
            })}
          </div>

          {selectedCategory !== "ALL" && (
            <div className="mt-4 flex justify-end">
              <Link
                href="/monitoring"
                className="inline-flex items-center gap-2 rounded-lg border border-sky-400/20 bg-sky-400/[0.06] px-3 py-2 text-xs font-semibold text-sky-300 transition-colors hover:bg-sky-400/[0.12]"
              >
                View matching audit records
                <ArrowUpRight size={14} />
              </Link>
            </div>
          )}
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
                <span className="rounded-full border border-emerald-400/15 bg-emerald-400/[0.06] px-2 py-1 text-[8px] font-semibold tracking-wider text-emerald-300">
                  AUDIT RECORDS
                </span>
              </div>

              <p className="mt-2 text-[10px] text-slate-400">
                Recent non-allow decisions returned by the gateway audit log.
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
              {filteredThreats.length} RECORDS
            </span>
          </div>

          <div className="hidden grid-cols-[90px_1.2fr_1fr_100px_100px_90px] gap-3 border-b border-white/[0.05] px-5 py-3 text-[8px] font-semibold tracking-widest text-slate-500 xl:grid">
            <span>TIME</span>
            <span>ATTACK CATEGORY</span>
            <span>SOURCE AGENT</span>
            <span>RISK SCORE</span>
            <span>TOOL</span>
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
                      <span className={`block text-[9px] font-semibold ${(categoryVisuals[threat.category] ?? defaultCategoryVisual).text}`}>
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
                        {Math.round(threat.risk)}%
                      </span>
                      <span className="h-1 w-9 overflow-hidden rounded-full bg-white/[0.06]">
                        <span
                          className="block h-full rounded-full bg-rose-400"
                          style={{ width: `${Math.min(threat.risk, 100)}%` }}
                        />
                      </span>
                    </span>

                    <span className="truncate font-mono text-[9px] text-slate-300">
                      {threat.tool}
                    </span>

                    <span className="flex items-center justify-between gap-2">
                      <span className={`text-[9px] font-bold tracking-wider ${
                        threat.decision === "BLOCK" ? "text-rose-300" : "text-amber-300"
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
                              <p>Risk score: <span className="text-slate-200">{threat.risk.toFixed(1)}%</span></p>
                              <p>Decision: <span className="text-slate-200">{threat.decision}</span></p>
                            </div>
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
                  {audit.isLoading ? "Loading recent audit records…" : "No matching threat records"}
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

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] px-5 py-4 text-[9px] text-slate-400">
            <span>Showing {filteredThreats.length} of {totalThreats} non-allow decisions from the latest audit page.</span>
            {audit.error && (
              <span className="flex items-center gap-2 text-rose-300">
                {audit.error}
                <button onClick={() => void audit.reload()} className="font-semibold underline">Retry</button>
              </span>
            )}
          </div>
        </motion.section>

        {/* FOOTER */}
        <footer className="mt-7 flex flex-wrap items-center justify-between gap-3 pb-5 text-[9px] tracking-wide text-slate-600">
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
