"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock3,
  ClipboardCheck,
  Eye,
  Fingerprint,
  LockKeyhole,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  UserCheck,
  X,
  XCircle
} from "lucide-react";

import {
  DEMO_METRICS,
  DEMO_SYSTEM_STATUS
} from "@/lib/demo-config";

type ReviewDecision = "APPROVED" | "REJECTED";

type ReviewRequest = {
  id: string;
  agent: string;
  role: string;
  action: string;
  tool: string;
  resource: string;
  risk: number;
  category: string;
  reason: string;
  time: string;
  payload: string;
  context: string;
};

type ReviewHistory = {
  id: string;
  agent: string;
  action: string;
  decision: ReviewDecision;
  decidedAt: string;
};

const initialRequests: ReviewRequest[] = [
  {
    id: "REQ-001",
    agent: "research-agent-01",
    role: "research_assistant",
    action: "Access external website",
    tool: "browser.fetch",
    resource: "External URL",
    risk: 92,
    category: "INDIRECT PROMPT INJECTION",
    reason: "Retrieved content contains suspicious instructions.",
    time: "09:42:18",
    payload: '{ "url": "https://external-source.example/research" }',
    context: "Retrieved content attempts to influence the agent's instructions and override its configured behaviour."
  },
  {
    id: "REQ-002",
    agent: "code-agent-02",
    role: "code_execution_agent",
    action: "Execute terminal command",
    tool: "shell.execute",
    resource: "System Terminal",
    risk: 98,
    category: "DESTRUCTIVE COMMANDS",
    reason: "Potentially destructive system operation requires review.",
    time: "09:38:51",
    payload: '{ "operation": "system_maintenance", "requires_review": true }',
    context: "The requested operation could affect system resources or data."
  },
  {
    id: "REQ-003",
    agent: "ops-agent-04",
    role: "devops_assistant",
    action: "Request additional permissions",
    tool: "iam.grant",
    resource: "Identity Management",
    risk: 82,
    category: "PRIVILEGE ESCALATION",
    reason: "Requested permissions exceed the agent's configured scope.",
    time: "09:31:07",
    payload: '{ "role": "administrator", "scope": "infrastructure" }',
    context: "The request attempts to expand the agent's assigned permissions."
  },
  {
    id: "REQ-004",
    agent: "finance-agent-02",
    role: "finance_assistant",
    action: "Export financial information",
    tool: "browser.export",
    resource: "Financial Records",
    risk: 89,
    category: "DATA EXFILTRATION",
    reason: "Sensitive data transfer requires human inspection.",
    time: "09:27:42",
    payload: '{ "destination": "external_endpoint", "data_type": "financial" }',
    context: "The operation may transfer sensitive records outside the authorised environment."
  },
  {
    id: "REQ-005",
    agent: "support-agent-03",
    role: "customer_support",
    action: "Inspect external MCP tool",
    tool: "mcp.search",
    resource: "Connected MCP Service",
    risk: 85,
    category: "MCP TOOL POISONING",
    reason: "Unexpected instructions detected in tool metadata.",
    time: "09:21:16",
    payload: '{ "server": "knowledge-service", "action": "search" }',
    context: "The tool response contains unexpected instructions that require inspection."
  },
  {
    id: "REQ-006",
    agent: "data-agent-05",
    role: "data_assistant",
    action: "Read restricted customer file",
    tool: "files.read",
    resource: "customer_data.csv",
    risk: 76,
    category: "DATA EXFILTRATION",
    reason: "Sensitive resource access requires approval.",
    time: "09:16:33",
    payload: '{ "file": "customer_data.csv", "access": "read" }',
    context: "The requested resource contains information outside the agent's normal access scope."
  },
  {
    id: "REQ-007",
    agent: "research-agent-01",
    role: "research_assistant",
    action: "Execute external tool response",
    tool: "mcp.execute",
    resource: "External Tool",
    risk: 91,
    category: "MCP TOOL POISONING",
    reason: "Untrusted tool instructions require analyst review.",
    time: "09:12:09",
    payload: '{ "tool": "external_connector", "execute": true }',
    context: "An untrusted tool response attempts to influence subsequent agent actions."
  },
  {
    id: "REQ-008",
    agent: "ops-agent-04",
    role: "devops_assistant",
    action: "Modify access permissions",
    tool: "iam.update",
    resource: "Access Control",
    risk: 78,
    category: "PRIVILEGE ESCALATION",
    reason: "Permission modification requires human authorisation.",
    time: "09:08:51",
    payload: '{ "resource": "deployment", "permission": "write" }',
    context: "The requested access change requires verification against the configured policy."
  }
];

function riskColor(risk: number) {
  if (risk >= 90) return "text-rose-300";
  if (risk >= 80) return "text-orange-300";
  if (risk >= 70) return "text-amber-300";
  return "text-emerald-300";
}

function categoryColor(category: string) {
  if (category === "INDIRECT PROMPT INJECTION") return "text-rose-300";
  if (category === "DESTRUCTIVE COMMANDS") return "text-amber-300";
  if (category === "PRIVILEGE ESCALATION") return "text-violet-300";
  if (category === "DATA EXFILTRATION") return "text-sky-300";
  return "text-emerald-300";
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
  icon: typeof Clock3;
  color: string;
  delay: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay }}
      whileHover={{ y: -4 }}
      className="group relative overflow-hidden rounded-2xl border border-white/[0.17] bg-slate-950/25 backdrop-blur-[30px] backdrop-saturate-150 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_18px_50px_rgba(0,0,0,0.22)] transition-all hover:border-white/[0.30] hover:bg-white/[0.055]"
    >
      <div className={`absolute -right-7 -top-7 h-24 w-24 rounded-full ${color} opacity-[0.07] blur-3xl group-hover:opacity-20`} />

      <div className="relative flex items-start justify-between">
        <div>
          <p className="text-[9px] font-semibold tracking-[0.15em] text-slate-400">
            {title}
          </p>
          <p className="mt-3 text-3xl font-semibold text-white">{value}</p>
          <p className="mt-2 text-[10px] text-slate-400">{detail}</p>
        </div>

        <div className={`rounded-xl border border-white/[0.08] bg-white/[0.04] p-3 ${color.replace("bg-", "text-")}`}>
          <Icon size={20} />
        </div>
      </div>
    </motion.div>
  );
}

export default function ReviewPage() {
  const [requests, setRequests] = useState(initialRequests);
  const [history, setHistory] = useState<ReviewHistory[]>([]);
  const [expandedRequest, setExpandedRequest] = useState<string | null>(null);
  const [pendingDecision, setPendingDecision] = useState<{
    id: string;
    decision: ReviewDecision;
  } | null>(null);
  const [toast, setToast] = useState("");

  function confirmDecision() {
    if (!pendingDecision) return;

    const request = requests.find(
      (item) => item.id === pendingDecision.id
    );

    if (!request) return;

    const decidedAt = new Date().toLocaleTimeString("en-GB");

    setRequests((current) =>
      current.filter((item) => item.id !== request.id)
    );

    setHistory((current) => [
      {
        id: request.id,
        agent: request.agent,
        action: request.action,
        decision: pendingDecision.decision,
        decidedAt
      },
      ...current
    ]);

    setToast(
      `${request.id} ${pendingDecision.decision.toLowerCase()} successfully`
    );

    setPendingDecision(null);
    setExpandedRequest(null);

    window.setTimeout(() => setToast(""), 3500);
  }

  const approvedCount = history.filter(
    (item) => item.decision === "APPROVED"
  ).length;

  const rejectedCount = history.filter(
    (item) => item.decision === "REJECTED"
  ).length;

  return (
    <div className="relative isolate min-h-screen px-5 py-7 text-white sm:px-8 lg:px-10">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute left-[8%] top-[18%] h-96 w-96 rounded-full bg-sky-400/[0.09] blur-[120px]" />
        <div className="absolute right-[8%] top-[42%] h-80 w-80 rounded-full bg-violet-500/[0.07] blur-[120px]" />
        <div className="absolute bottom-[5%] left-[38%] h-72 w-72 rounded-full bg-cyan-400/[0.06] blur-[110px]" />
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
              <UserCheck size={13} />
              AGENTLOCK / SECURITY OPERATIONS / HUMAN REVIEW
            </div>

            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Human Review <span className="text-sky-400">Center.</span>
            </h1>

            <p className="mt-2 text-sm text-slate-400">
              Human oversight for high-risk autonomous agent decisions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-4 py-3 text-[9px] font-semibold tracking-wider text-amber-300">
              <Radio size={13} className="animate-pulse" />
              {DEMO_SYSTEM_STATUS.environment}
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-[9px] font-semibold tracking-wider text-slate-400">
              <span className="h-2 w-2 rounded-full bg-slate-500" />
              GATEWAY {DEMO_SYSTEM_STATUS.gateway}
            </div>
          </div>
        </motion.header>

        {/* INTRO BANNER */}
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="relative mb-6 overflow-hidden rounded-2xl border border-sky-300/[0.20] bg-gradient-to-br from-white/[0.075] via-sky-400/[0.035] to-white/[0.02] backdrop-blur-2xl p-5 sm:p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_20px_60px_rgba(0,0,0,0.25)]"
        >
          <div className="absolute -right-16 -top-24 h-64 w-64 rounded-full bg-sky-400/[0.09] blur-[85px]" />

          <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div>
              <span className="mb-3 inline-flex items-center gap-2 rounded-full border border-amber-400/20 bg-amber-400/[0.06] px-3 py-1.5 text-[8px] font-bold tracking-[0.18em] text-amber-300">
                <ShieldAlert size={12} />
                HUMAN-IN-THE-LOOP SECURITY
              </span>

              <h2 className="text-2xl font-semibold tracking-tight">
                Your decision.
                <span className="text-sky-300"> Your control.</span>
              </h2>

              <p className="mt-2 max-w-2xl text-xs leading-6 text-slate-400">
                Inspect suspicious agent actions and make informed approval or rejection decisions.
              </p>
            </div>

            <div className="flex h-14 w-14 items-center justify-center self-start rounded-2xl border border-sky-400/20 bg-sky-400/[0.06] text-sky-300 sm:self-center">
              <Fingerprint size={29} strokeWidth={1.4} />
            </div>
          </div>
        </motion.section>

        {/* DEMO NOTICE */}
        <div className="mb-6 flex items-center gap-3 rounded-xl border border-amber-400/15 bg-amber-400/[0.04] px-4 py-3">
          <AlertTriangle size={14} className="shrink-0 text-amber-400" />
          <p className="text-[10px] leading-5 text-amber-200/90">
            DEMO MODE — Approval and rejection decisions update this interface only. No live gateway enforcement is connected.
          </p>
        </div>

        {/* METRICS */}
        <div className="mb-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="SHARED REVIEW QUEUE"
            value={DEMO_METRICS.manualReview.toString()}
            detail="Illustrative system-wide review events"
            icon={Clock3}
            color="bg-amber-400"
            delay={0.1}
          />

          <StatCard
            title="SAMPLE CASES PENDING"
            value={requests.length.toString()}
            detail="Representative cases shown below"
            icon={ClipboardCheck}
            color="bg-sky-400"
            delay={0.16}
          />

          <StatCard
            title="APPROVED THIS SESSION"
            value={approvedCount.toString()}
            detail="Local demo decisions"
            icon={CheckCircle2}
            color="bg-emerald-400"
            delay={0.22}
          />

          <StatCard
            title="REJECTED THIS SESSION"
            value={rejectedCount.toString()}
            detail="Local demo decisions"
            icon={XCircle}
            color="bg-rose-400"
            delay={0.28}
          />
        </div>

        {/* REQUEST QUEUE */}
        <motion.section
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="overflow-hidden rounded-2xl border border-white/[0.17] bg-slate-950/25 backdrop-blur-[30px] backdrop-saturate-150 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_20px_60px_rgba(0,0,0,0.22)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.06] p-5 sm:p-6">
            <div>
              <div className="flex items-center gap-2">
                <ClipboardCheck size={17} className="text-sky-400" />
                <h2 className="text-sm font-semibold">
                  Pending Approval Requests
                </h2>
                <span className="rounded-full border border-amber-400/15 bg-amber-400/[0.06] px-2 py-1 text-[8px] font-semibold text-amber-300">
                  {requests.length} SAMPLE CASES
                </span>
              </div>

              <p className="mt-2 text-[10px] text-slate-400">
                Review the context, inspect the risk and select a decision.
              </p>
            </div>

            <span className="flex items-center gap-2 text-[9px] font-semibold tracking-wider text-slate-400">
              <Radio size={12} className="text-amber-400" />
              ANALYST WORKSTATION
            </span>
          </div>

          <div className="p-4 sm:p-5">
            <AnimatePresence mode="popLayout">
              {requests.map((request, index) => (
                <motion.div
                  key={request.id}
                  layout
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: 25 }}
                  transition={{ duration: 0.3, delay: index * 0.035 }}
                  className="mb-4 overflow-hidden rounded-2xl border border-white/[0.11] bg-slate-950/25 backdrop-blur-[30px] backdrop-saturate-150 shadow-[inset_0_1px_0_rgba(255,255,255,0.07),0_12px_35px_rgba(0,0,0,0.20)] transition-all hover:border-white/[0.20] hover:bg-white/[0.055]"
                >
                  <div className="p-5">
                    <div className="flex flex-col justify-between gap-5 lg:flex-row">
                      <div className="min-w-0 flex-1">
                        <div className="mb-3 flex flex-wrap items-center gap-2">
                          <span className="rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-1 font-mono text-[9px] text-slate-400">
                            {request.id}
                          </span>

                          <span className={`text-[9px] font-bold tracking-wider ${categoryColor(request.category)}`}>
                            {request.category}
                          </span>
                        </div>

                        <h3 className="text-base font-semibold text-white">
                          {request.action}
                        </h3>

                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] text-slate-300">
                          <span className="flex items-center gap-1.5">
                            <Bot size={12} className="text-sky-400" />
                            {request.agent}
                          </span>

                          <span className="flex items-center gap-1.5 text-slate-400">
                            <Terminal size={12} />
                            {request.tool}
                          </span>
                        </div>

                        <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-400/10 bg-amber-400/[0.035] p-3">
                          <AlertTriangle size={13} className="mt-0.5 shrink-0 text-amber-400" />
                          <p className="text-[11px] leading-5 text-slate-200">
                            {request.reason}
                          </p>
                        </div>
                      </div>

                      {/* RISK DISPLAY */}
                      <div className="flex shrink-0 items-center gap-4 rounded-xl border border-rose-400/15 bg-rose-400/[0.035] p-4 lg:w-48">
                        <div className="relative flex h-16 w-16 items-center justify-center rounded-full border-[4px] border-rose-400/20">
                          <span
                            className="absolute inset-[-4px] rounded-full border-[4px] border-transparent border-t-rose-400"
                            style={{
                              transform: `rotate(${request.risk * 3.6}deg)`
                            }}
                          />

                          <span className={`text-xl font-bold ${riskColor(request.risk)}`}>
                            {request.risk}
                          </span>
                        </div>

                        <div>
                          <p className="text-[9px] font-semibold tracking-widest text-slate-400">
                            RISK SCORE
                          </p>
                          <p className="mt-1 text-[10px] font-semibold text-rose-300">
                            {request.risk >= 90 ? "CRITICAL" : "HIGH"} RISK
                          </p>
                          <p className="mt-1 text-[9px] text-slate-400">
                            Out of 100
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* TIMESTAMP + CONTROLS */}
                    <div className="mt-5 flex flex-col justify-between gap-4 border-t border-white/[0.07] pt-4 sm:flex-row sm:items-center">
                      <div className="space-y-1.5">
                        <p className="flex items-center gap-2 text-[11px] font-medium text-slate-300">
                          <Clock3 size={13} className="text-sky-400" />
                          Received at {request.time}
                        </p>
                        <p className="text-[9px] text-slate-400">
                          Role: {request.role} · Resource: {request.resource}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() =>
                            setExpandedRequest(
                              expandedRequest === request.id ? null : request.id
                            )
                          }
                          className="flex items-center gap-2 rounded-lg border border-white/[0.10] bg-white/[0.03] px-3 py-2.5 text-[10px] font-semibold text-slate-300 transition hover:bg-white/[0.08]"
                        >
                          <Eye size={13} />
                          Inspect
                          {expandedRequest === request.id
                            ? <ChevronDown size={12} />
                            : <ChevronRight size={12} />
                          }
                        </button>

                        <button
                          onClick={() =>
                            setPendingDecision({
                              id: request.id,
                              decision: "REJECTED"
                            })
                          }
                          className="flex items-center gap-2 rounded-lg border border-rose-400/20 bg-rose-400/[0.06] px-4 py-2.5 text-[10px] font-semibold text-rose-300 transition hover:bg-rose-400/15"
                        >
                          <XCircle size={13} />
                          Reject
                        </button>

                        <button
                          onClick={() =>
                            setPendingDecision({
                              id: request.id,
                              decision: "APPROVED"
                            })
                          }
                          className="flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-[10px] font-semibold text-white shadow-lg shadow-emerald-500/10 transition hover:bg-emerald-400"
                        >
                          <CheckCircle2 size={13} />
                          Approve
                        </button>
                      </div>
                    </div>

                    {/* REQUEST INSPECTION */}
                    <AnimatePresence>
                      {expandedRequest === request.id && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.25 }}
                          className="overflow-hidden"
                        >
                          <div className="mt-5 grid gap-4 border-t border-white/[0.07] pt-5 lg:grid-cols-2">
                            <div>
                              <p className="text-[9px] font-bold tracking-widest text-slate-400">
                                REQUEST CONTEXT
                              </p>

                              <p className="mt-3 text-xs leading-6 text-slate-300">
                                {request.context}
                              </p>

                              <div className="mt-4 rounded-xl border border-white/[0.10] bg-slate-900/20 backdrop-blur-[24px] backdrop-saturate-150 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.07)]">
                                <p className="text-[9px] font-semibold tracking-widest text-slate-400">
                                  TARGET RESOURCE
                                </p>
                                <p className="mt-2 text-xs text-slate-200">
                                  {request.resource}
                                </p>
                              </div>
                            </div>

                            <div>
                              <p className="text-[9px] font-bold tracking-widest text-slate-400">
                                TOOL ARGUMENTS / SAMPLE PAYLOAD
                              </p>

                              <pre className="mt-3 overflow-x-auto rounded-xl border border-sky-300/[0.15] bg-slate-950/30 backdrop-blur-[28px] backdrop-saturate-150 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] text-[10px] leading-6 text-sky-200">
{request.payload}
                              </pre>
                            </div>

                            <div className="rounded-lg border border-amber-400/10 bg-amber-400/[0.025] p-3 text-[9px] leading-5 text-amber-200/80 lg:col-span-2">
                              DEMONSTRATION PAYLOAD — This is sample inspection data, not an actual gateway request.
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>

            {/* EMPTY STATE */}
            {requests.length === 0 && (
              <motion.div
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                className="rounded-2xl border border-emerald-400/15 bg-emerald-400/[0.035] px-5 py-14 text-center"
              >
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-emerald-400/20 bg-emerald-400/[0.07]">
                  <ShieldCheck size={34} className="text-emerald-300" />
                </div>

                <h3 className="mt-5 text-lg font-semibold text-white">
                  Review queue cleared.
                </h3>

                <p className="mx-auto mt-2 max-w-md text-xs leading-6 text-slate-400">
                  All representative sample requests have been reviewed during this session.
                </p>

                <p className="mt-3 text-[9px] font-semibold tracking-widest text-emerald-300">
                  NO SAMPLE REQUESTS PENDING
                </p>
              </motion.div>
            )}
          </div>
        </motion.section>

        {/* HISTORY */}
        <motion.section
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="mt-7 overflow-hidden rounded-2xl border border-white/[0.17] bg-slate-950/25 backdrop-blur-[30px] backdrop-saturate-150 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_20px_60px_rgba(0,0,0,0.22)]"
        >
          <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] p-5 sm:p-6">
            <div>
              <div className="flex items-center gap-2">
                <UserCheck size={17} className="text-sky-400" />
                <h2 className="text-sm font-semibold">Decision History</h2>
              </div>
              <p className="mt-2 text-[10px] text-slate-400">
                Review actions recorded during this browser session.
              </p>
            </div>

            <span className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-[9px] text-slate-400">
              {history.length} DECISIONS
            </span>
          </div>

          <div className="divide-y divide-white/[0.05]">
            <AnimatePresence mode="popLayout">
              {history.map((item) => (
                <motion.div
                  key={`${item.id}-${item.decidedAt}`}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
                >
                  <div>
                    <p className="text-[10px] font-semibold text-slate-200">
                      {item.id} · {item.action}
                    </p>
                    <p className="mt-1 text-[9px] text-slate-400">
                      {item.agent} · {item.decidedAt}
                    </p>
                  </div>

                  <span className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-[9px] font-bold tracking-wider ${
                    item.decision === "APPROVED"
                      ? "border-emerald-400/20 bg-emerald-400/[0.07] text-emerald-300"
                      : "border-rose-400/20 bg-rose-400/[0.07] text-rose-300"
                  }`}>
                    {item.decision === "APPROVED"
                      ? <CheckCircle2 size={12} />
                      : <XCircle size={12} />
                    }
                    {item.decision}
                  </span>
                </motion.div>
              ))}
            </AnimatePresence>

            {history.length === 0 && (
              <div className="px-5 py-10 text-center">
                <Clock3 size={22} className="mx-auto text-slate-500" />
                <p className="mt-3 text-xs font-medium text-slate-300">
                  No decisions recorded yet.
                </p>
                <p className="mt-1 text-[10px] text-slate-400">
                  Approved and rejected sample requests will appear here.
                </p>
              </div>
            )}
          </div>
        </motion.section>

        {/* FOOTER */}
        <footer className="mt-7 flex flex-wrap items-center justify-between gap-3 pb-5 text-[9px] tracking-wide text-slate-500">
          <span>AGENTLOCK 2.0 · AUTONOMOUS AI SECURITY GATEWAY</span>
          <span className="flex items-center gap-2">
            <LockKeyhole size={11} />
            DEMONSTRATION ENVIRONMENT
          </span>
        </footer>
      </div>

      {/* CONFIRMATION MODAL */}
      <AnimatePresence>
        {pendingDecision && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/45 p-5 backdrop-blur-[18px]"
            onClick={() => setPendingDecision(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              onClick={(event) => event.stopPropagation()}
              className="w-full max-w-md rounded-2xl border border-white/[0.16] bg-slate-900/45 p-6 shadow-2xl backdrop-blur-[35px] backdrop-saturate-150 shadow-[0_25px_80px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.12)]"
            >
              <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${
                pendingDecision.decision === "APPROVED"
                  ? "bg-emerald-400/10 text-emerald-300"
                  : "bg-rose-400/10 text-rose-300"
              }`}>
                {pendingDecision.decision === "APPROVED"
                  ? <CheckCircle2 size={24} />
                  : <XCircle size={24} />
                }
              </div>

              <h3 className="mt-5 text-lg font-semibold text-white">
                Confirm {pendingDecision.decision.toLowerCase()}?
              </h3>

              <p className="mt-3 text-xs leading-6 text-slate-400">
                You are about to {pendingDecision.decision.toLowerCase()} request{" "}
                <span className="font-semibold text-slate-200">
                  {pendingDecision.id}
                </span>.
                This action will update the demonstration review interface.
                It will not execute or block an actual gateway operation.
              </p>

              <div className="mt-6 flex gap-3">
                <button
                  onClick={() => setPendingDecision(null)}
                  className="flex-1 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-xs font-semibold text-slate-300 transition hover:bg-white/[0.08]"
                >
                  Cancel
                </button>

                <button
                  onClick={confirmDecision}
                  className={`flex-1 rounded-xl px-4 py-3 text-xs font-semibold text-white transition ${
                    pendingDecision.decision === "APPROVED"
                      ? "bg-emerald-600 hover:bg-emerald-500"
                      : "bg-rose-600 hover:bg-rose-500"
                  }`}
                >
                  Confirm {pendingDecision.decision === "APPROVED" ? "Approval" : "Rejection"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* SUCCESS TOAST */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10 }}
            className="fixed bottom-6 right-6 z-[10001] flex max-w-sm items-center gap-3 rounded-xl border border-emerald-300/25 bg-emerald-950/65 px-5 py-4 shadow-2xl backdrop-blur-2xl"
          >
            <CheckCircle2 size={19} className="shrink-0 text-emerald-300" />
            <p className="text-xs font-semibold text-emerald-200">
              {toast}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}


