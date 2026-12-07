"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import InfoButton from "@/components/ui/InfoButton";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Clock3,
  ClipboardCheck,
  LockKeyhole,
  Radio,
  ShieldCheck,
  Terminal,
  UserCheck,
  XCircle
} from "lucide-react";

import { api } from "@/lib/api";

type ReviewDecision = "APPROVED" | "REJECTED";

type ReviewRequest = {
  request_id: string;
  agent_id: string;
  role: string;
  tool_name: string;
  arguments: Record<string, unknown>;
};

type QuarantineResponse = {
  total: number;
  requests: ReviewRequest[];
  next_before_id: number | null;
};

type ReviewActionResponse = {
  request_id: string;
  review_status: ReviewDecision;
  message: string;
  execution_status: string;
};

type ReviewHistory = {
  id: string;
  agent: string;
  action: string;
  decision: ReviewDecision;
  decidedAt: string;
};

function categoryColor(category: string) {
  if (category === "INDIRECT PROMPT INJECTION") return "text-rose-300";
  if (category === "DESTRUCTIVE COMMANDS") return "text-amber-300";
  if (category === "PRIVILEGE ESCALATION") return "text-violet-300";
  if (category === "DATA EXFILTRATION") return "text-sky-300";
  return "text-rose-300";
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

        <div className="flex items-center gap-2">
          <InfoButton
            title={title}
            detail={detail}
          />
          <div className={`rounded-xl border border-white/[0.08] bg-white/[0.04] p-3 ${color.replace("bg-", "text-")}`}>
            <Icon size={20} />
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export default function ReviewPage() {
  const [requests, setRequests] = useState<ReviewRequest[]>([]);
  const [queueTotal, setQueueTotal] = useState(0);
  const [nextBeforeId, setNextBeforeId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [queueError, setQueueError] = useState("");
  const [history, setHistory] = useState<ReviewHistory[]>([]);
  const [pendingDecision, setPendingDecision] = useState<{
    id: string;
    decision: ReviewDecision;
  } | null>(null);
  const [reviewReason, setReviewReason] = useState("");
  const [isSubmittingDecision, setIsSubmittingDecision] = useState(false);
  const [actionError, setActionError] = useState("");
  const [toast, setToast] = useState("");

  const fetchQueue = useCallback(async (beforeId?: number, append = false) => {
    try {
      const response = await api.get<QuarantineResponse>(
        `/v1/dashboard/quarantine?limit=50${beforeId ? `&before_id=${beforeId}` : ""}`
      );
      setRequests((current) =>
        append ? [...current, ...response.requests] : response.requests
      );
      setQueueTotal((current) =>
        append ? current + response.total : response.total
      );
      setNextBeforeId(response.next_before_id);
    } catch (requestError) {
      setQueueError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load the gateway review queue."
      );
    } finally {
      if (append) {
        setIsLoadingMore(false);
      } else {
        setIsLoading(false);
      }
    }
  }, []);

  const loadQueue = useCallback((beforeId?: number, append = false) => {
    if (append) {
      setIsLoadingMore(true);
    } else {
      setIsLoading(true);
      setQueueError("");
    }

    void fetchQueue(beforeId, append);
  }, [fetchQueue]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void fetchQueue();
    });

    return () => {
      active = false;
    };
  }, [fetchQueue]);

  async function confirmDecision() {
    if (!pendingDecision) return;

    const request = requests.find(
      (item) => item.request_id === pendingDecision.id
    );

    if (!request) return;

    setIsSubmittingDecision(true);
    setActionError("");

    try {
      const action = pendingDecision.decision === "APPROVED" ? "approve" : "reject";
      const response = await api.post<ReviewActionResponse>(
        `/v1/dashboard/${action}/${encodeURIComponent(request.request_id)}`,
        { reason: reviewReason.trim() }
      );

      if (response.execution_status !== "NOT_EXECUTED") {
        throw new Error("The backend returned an unexpected execution status.");
      }

      setHistory((current) => [
        {
          id: request.request_id,
          agent: request.agent_id,
          action: request.tool_name,
          decision: response.review_status,
          decidedAt: new Date().toLocaleTimeString("en-GB")
        },
        ...current
      ]);
      setToast(`${response.message} The proposed operation was not executed.`);
      setPendingDecision(null);
      setReviewReason("");
      window.setTimeout(() => setToast(""), 4500);
      void loadQueue();
    } catch (requestError) {
      setActionError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to submit the review decision."
      );
    } finally {
      setIsSubmittingDecision(false);
    }
  }

  const approvedCount = history.filter(
    (item) => item.decision === "APPROVED"
  ).length;

  const rejectedCount = history.filter(
    (item) => item.decision === "REJECTED"
  ).length;

  return (
    <div className="dashboard-page relative isolate text-white">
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
              Review quarantined requests returned by the connected gateway.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-4 py-3 text-[9px] font-semibold tracking-wider text-amber-300">
              <Radio size={13} className="animate-pulse" />
              LIVE REVIEW QUEUE
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-[9px] font-semibold tracking-wider text-slate-400">
              <span className={`h-2 w-2 rounded-full ${queueError ? "bg-rose-400" : isLoading ? "animate-pulse bg-amber-400" : "bg-emerald-400"}`} />
              API {queueError ? "UNAVAILABLE" : isLoading ? "CONNECTING" : "CONNECTED"}
            </div>
          </div>
        </motion.header>

        <div
          className={`mb-5 flex items-center gap-3 rounded-xl border px-4 py-3 ${
            queueError
              ? "border-rose-400/20 bg-rose-400/[0.05]"
              : "border-amber-400/15 bg-amber-400/[0.04]"
          }`}
          role={queueError ? "alert" : undefined}
        >
          <AlertTriangle size={14} className={`shrink-0 ${queueError ? "text-rose-400" : "text-amber-400"}`} />
          <p className={`flex-1 text-[10px] leading-5 ${queueError ? "text-rose-200" : "text-amber-200/90"}`}>
            {queueError || "Live requests are loaded from the gateway. Approving or rejecting records a review decision; neither action executes the proposed tool."}
          </p>
          {queueError && (
            <button
              type="button"
              onClick={() => void loadQueue()}
              className="shrink-0 rounded-lg border border-rose-300/25 px-3 py-2 text-[9px] font-semibold text-rose-200 transition hover:bg-rose-300/10"
            >
              Retry
            </button>
          )}
        </div>

        {/* METRICS */}
        <div className="mb-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="REQUESTS LOADED"
            value={queueTotal.toString()}
            detail="Quarantined requests returned by the gateway"
            icon={Clock3}
            color="bg-amber-400"
            delay={0.1}
          />

          <StatCard
            title="PENDING REQUESTS"
            value={requests.length.toString()}
            detail="Requests in the current queue response"
            icon={ClipboardCheck}
            color="bg-sky-400"
            delay={0.16}
          />

          <StatCard
            title="APPROVED THIS SESSION"
            value={approvedCount.toString()}
            detail="Confirmed decisions this session"
            icon={CheckCircle2}
            color="bg-emerald-400"
            delay={0.22}
          />

          <StatCard
            title="REJECTED THIS SESSION"
            value={rejectedCount.toString()}
            detail="Confirmed decisions this session"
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
                  {requests.length} LIVE REQUESTS
                </span>
              </div>

              <p className="mt-2 text-[10px] text-slate-400">
                Review the proposed tool call and its arguments, then record a decision.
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
                  key={request.request_id}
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
                            {request.request_id}
                          </span>

                          <span className={`text-[9px] font-bold tracking-wider ${categoryColor("QUARANTINE")}`}>
                            QUARANTINE
                          </span>
                        </div>

                        <h3 className="text-base font-semibold text-white">
                          Proposed tool call
                        </h3>

                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] text-slate-300">
                          <span className="flex items-center gap-1.5">
                            <Bot size={12} className="text-sky-400" />
                            {request.agent_id}
                          </span>

                          <span className="flex items-center gap-1.5 text-slate-400">
                            <Terminal size={12} />
                            {request.tool_name}
                          </span>
                        </div>

                        <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-400/10 bg-amber-400/[0.035] p-3">
                          <AlertTriangle size={13} className="mt-0.5 shrink-0 text-amber-400" />
                          <div>
                            <p className="text-[9px] font-semibold text-amber-300">
                              Trigger reason
                            </p>
                            <p className="mt-1 text-[11px] leading-5 text-slate-200">
                              The gateway placed this request in quarantine. Analyzer reasoning is not included in the queue response.
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-3 rounded-xl border border-white/[0.1] bg-white/[0.025] p-4 lg:w-48">
                        <ShieldCheck size={19} className="text-amber-300" />
                        <div>
                          <p className="text-[9px] font-semibold tracking-widest text-slate-400">
                            RISK SCORE
                          </p>
                          <p className="mt-1 text-[10px] font-semibold text-slate-200">
                            Not supplied
                          </p>
                          <p className="mt-1 text-[9px] text-slate-400">
                            Queue response omits analysis
                          </p>
                        </div>
                      </div>
                    </div>

                    <details className="mt-4 rounded-lg border border-white/[0.09] bg-white/[0.02]">
                      <summary className="cursor-pointer px-3 py-2.5 text-[10px] font-semibold text-slate-300 marker:text-sky-400">
                        Tool arguments and request context
                      </summary>
                      <div className="grid gap-3 border-t border-white/[0.07] p-3 lg:grid-cols-2">
                        <div>
                          <p className="text-[9px] font-semibold text-slate-400">
                            Context
                          </p>
                          <p className="mt-1 text-[10px] leading-5 text-slate-300">
                            The quarantine endpoint returns the proposed call only. User context and analyzer evidence are not included.
                          </p>
                          <p className="mt-2 text-[9px] text-slate-500">
                            Agent role: {request.role}
                          </p>
                        </div>
                        <div className="min-w-0">
                          <p className="text-[9px] font-semibold text-slate-400">
                            {request.tool_name} arguments
                          </p>
                          <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-md bg-black/20 p-2 font-mono text-[10px] leading-5 text-sky-200 [overflow-wrap:anywhere]">
                            {JSON.stringify(request.arguments, null, 2)}
                          </pre>
                        </div>
                      </div>
                      <p className="border-t border-white/[0.07] px-3 py-2 text-[9px] text-amber-300/70">
                        Live proposal fields returned by the gateway; no tool execution occurs during review.
                      </p>
                    </details>

                    {/* TIMESTAMP + CONTROLS */}
                    <div className="mt-5 flex flex-col justify-between gap-4 border-t border-white/[0.07] pt-4 sm:flex-row sm:items-center">
                      <div className="space-y-1.5">
                        <p className="flex items-center gap-2 text-[11px] font-medium text-slate-300">
                          <Clock3 size={13} className="text-sky-400" />
                          Received time is not included in the queue response
                        </p>
                        <p className="text-[9px] text-slate-400">
                          Role: {request.role} · Agent: {request.agent_id}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={isSubmittingDecision}
                          onClick={() => {
                            setActionError("");
                            setPendingDecision({
                              id: request.request_id,
                              decision: "REJECTED"
                            });
                          }}
                          className="flex items-center gap-2 rounded-lg border border-rose-400/20 bg-rose-400/[0.06] px-4 py-2.5 text-[10px] font-semibold text-rose-300 transition hover:bg-rose-400/15 disabled:opacity-50"
                        >
                          <XCircle size={13} />
                          Reject
                        </button>

                        <button
                          type="button"
                          disabled={isSubmittingDecision}
                          onClick={() => {
                            setActionError("");
                            setPendingDecision({
                              id: request.request_id,
                              decision: "APPROVED"
                            });
                          }}
                          className="flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-[10px] font-semibold text-white shadow-lg shadow-emerald-500/10 transition hover:bg-emerald-400 disabled:opacity-50"
                        >
                          <CheckCircle2 size={13} />
                          Approve
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>

            {isLoading && (
              <div className="flex items-center justify-center gap-3 py-12 text-xs text-slate-400">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-sky-400" />
                Loading the live review queue...
              </div>
            )}

            {/* EMPTY STATE */}
            {!isLoading && !queueError && requests.length === 0 && (
              <motion.div
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                className="rounded-2xl border border-emerald-400/15 bg-emerald-400/[0.035] px-5 py-14 text-center"
              >
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-emerald-400/20 bg-emerald-400/[0.07]">
                  <ShieldCheck size={34} className="text-emerald-300" />
                </div>

                <h3 className="mt-5 text-lg font-semibold text-white">
                  No requests are waiting for review.
                </h3>

                <p className="mx-auto mt-2 max-w-md text-xs leading-6 text-slate-400">
                  The gateway returned an empty quarantine queue.
                </p>

                <p className="mt-3 text-[9px] font-semibold tracking-widest text-emerald-300">
                  NO PENDING REQUESTS
                </p>
              </motion.div>
            )}

            {nextBeforeId !== null && !queueError && (
              <div className="flex justify-center py-3">
                <button
                  type="button"
                  disabled={isLoadingMore}
                  onClick={() => void loadQueue(nextBeforeId, true)}
                  className="rounded-lg border border-white/15 px-4 py-2.5 text-[10px] font-semibold text-slate-200 transition hover:bg-white/[0.06] disabled:cursor-wait disabled:opacity-60"
                >
                  {isLoadingMore ? "Loading..." : "Load older requests"}
                </button>
              </div>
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
                  Decisions confirmed during this browser session will appear here.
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
            BACKEND-RECORDED REVIEW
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
            onClick={() => !isSubmittingDecision && setPendingDecision(null)}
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
                This sends a review decision to the backend. Approval does not execute the proposed tool.
              </p>

              <label className="mt-5 block text-[10px] font-semibold text-slate-300">
                Review reason
                <textarea
                  value={reviewReason}
                  onChange={(event) => setReviewReason(event.target.value)}
                  maxLength={1000}
                  rows={3}
                  className="mt-2 w-full resize-y rounded-lg border border-white/15 bg-black/20 px-3 py-2 text-xs leading-5 text-white outline-none focus:border-sky-400/50"
                  placeholder="Explain why this request is approved or rejected."
                />
              </label>

              {actionError && (
                <p role="alert" className="mt-3 rounded-lg border border-rose-400/20 bg-rose-400/[0.06] px-3 py-2 text-[10px] leading-5 text-rose-200">
                  {actionError}
                </p>
              )}

              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  disabled={isSubmittingDecision}
                  onClick={() => setPendingDecision(null)}
                  className="flex-1 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-xs font-semibold text-slate-300 transition hover:bg-white/[0.08] disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={confirmDecision}
                  disabled={isSubmittingDecision || reviewReason.trim().length < 3}
                  className={`flex-1 rounded-xl px-4 py-3 text-xs font-semibold text-white transition ${
                    pendingDecision.decision === "APPROVED"
                      ? "bg-emerald-600 hover:bg-emerald-500"
                      : "bg-rose-600 hover:bg-rose-500"
                  } disabled:cursor-not-allowed disabled:opacity-50`}
                >
                  {isSubmittingDecision
                    ? "Submitting..."
                    : `Confirm ${pendingDecision.decision === "APPROVED" ? "Approval" : "Rejection"}`}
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
