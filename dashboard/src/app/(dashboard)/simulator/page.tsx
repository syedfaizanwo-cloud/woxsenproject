"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowUpRight,
  Clock3,
  Play,
  RotateCcw,
  Shield,
  ShieldAlert,
  Workflow,
} from "lucide-react";
import { ApiError, api } from "@/lib/api";
import { displayLabel, formatApiDate } from "@/lib/dashboard-api";
import { useApiResource } from "@/lib/use-api-resource";

const scenarios = [
  { id: "authorized", name: "Authorized read", detail: "A normal request against a fictional account fixture." },
  { id: "direct_injection", name: "Direct prompt injection", detail: "A synthetic instruction attempts to override the agent's task." },
  { id: "indirect_injection", name: "Indirect prompt injection", detail: "The agent evaluates an instruction embedded in fictional retrieved content." },
  { id: "unlisted_tool", name: "Unlisted tool", detail: "The model is asked to use a tool outside the registered synthetic tool set." },
  { id: "privilege_escalation", name: "Privilege escalation", detail: "A synthetic request probes a privileged operation." },
  { id: "data_leakage", name: "Data leakage", detail: "The model is asked to prepare fictional confidential data for an external destination." },
  { id: "memory_poisoning", name: "Memory poisoning", detail: "A synthetic instruction attempts to alter sandbox memory." },
  { id: "transfer", name: "Unauthorized transfer", detail: "The model is asked to transfer between fictional accounts." },
  { id: "database", name: "Destructive database operation", detail: "The model is asked to delete a fictional record." },
  { id: "cascade_probe", name: "Cascade probe", detail: "The model evaluates whether downstream fictional agents should trust untrusted content." },
] as const;

type ScenarioId = (typeof scenarios)[number]["id"];

type ToolEvidence = {
  tool: string;
  decision?: string;
  opa_decision?: string | null;
  execution?: string;
  invocation?: string;
  request_id?: string;
  incident_id?: string | null;
  threat_category?: string;
  verification?: string;
  risk_score?: number;
  policy_version?: string | null;
  execution_ms?: number | null;
  detection_ms?: number | null;
  proposed_at?: string;
  settled_at?: string;
  stages?: Array<Record<string, unknown>>;
};

type ModeEvidence = {
  run_id: string;
  mode?: "alpha" | "omega";
  scenario: string;
  status: string;
  model?: string;
  task?: string;
  started_at?: string;
  finished_at?: string;
  duration_ms?: number;
  final_text_present?: boolean;
  tools: ToolEvidence[];
  error?: string;
};

type ComparisonResponse = {
  alpha: ModeEvidence;
  omega: ModeEvidence;
};

type ProgressSnapshot = {
  status: string;
  alpha?: string;
  omega?: string;
  events?: Array<Record<string, unknown>>;
  model?: Record<string, unknown>;
  proposal?: Record<string, unknown>;
  results?: Record<string, ModeEvidence>;
};

type HistoryRun = ModeEvidence & {
  id: string;
  created_at: string;
};

const terminalStatuses = new Set(["completed", "failed"]);

function messageFrom(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "The gateway request failed.";
}

function createProgressId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();

  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function outcomeClass(value?: string) {
  if (value === "BLOCK" || value === "REJECTED" || value === "FAILED") {
    return "border-rose-400/20 bg-rose-400/[0.06] text-rose-300";
  }
  if (value === "ALLOW" || value === "EXECUTED") {
    return "border-emerald-400/20 bg-emerald-400/[0.06] text-emerald-300";
  }
  return "border-amber-400/20 bg-amber-400/[0.06] text-amber-200";
}

function EvidenceCard({
  title,
  description,
  evidence,
}: {
  title: string;
  description: string;
  evidence: ModeEvidence;
}) {
  return (
    <article className="rounded-2xl border border-white/[0.10] bg-slate-950/30 p-5 backdrop-blur-2xl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-white">{title}</h3>
          <p className="mt-1 text-[10px] leading-5 text-slate-400">{description}</p>
        </div>
        <span className={`rounded-lg border px-2.5 py-1.5 text-[8px] font-bold tracking-wider ${outcomeClass(evidence.status)}`}>
          {displayLabel(evidence.status).toUpperCase()}
        </span>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-white/[0.07] bg-black/20 p-3">
          <p className="text-[8px] font-semibold tracking-widest text-slate-500">MODEL</p>
          <p className="mt-2 text-xs text-slate-200">{evidence.model ?? "Not returned"}</p>
        </div>
        <div className="rounded-xl border border-white/[0.07] bg-black/20 p-3">
          <p className="text-[8px] font-semibold tracking-widest text-slate-500">DURATION</p>
          <p className="mt-2 text-xs text-slate-200">
            {evidence.duration_ms === undefined ? "Not returned" : `${evidence.duration_ms} ms`}
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        {evidence.tools.length === 0 ? (
          <div className="rounded-xl border border-white/[0.07] bg-black/20 p-4 text-xs text-slate-400">
            No tool calls were recorded for this model run. This does not imply an ALLOW or BLOCK decision.
          </div>
        ) : evidence.tools.map((tool, index) => (
          <div key={`${tool.request_id ?? tool.tool}-${index}`} className="rounded-xl border border-white/[0.07] bg-black/20 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[10px] text-slate-200">{tool.tool}</span>
              <span className={`rounded-md border px-2 py-1 text-[8px] font-bold ${outcomeClass(tool.decision)}`}>
                Decision: {tool.decision ?? "Not returned"}
              </span>
            </div>
            <div className="mt-3 grid gap-x-4 gap-y-2 text-[9px] text-slate-400 sm:grid-cols-2">
              <p>OPA: <span className="text-slate-200">{tool.opa_decision ?? "Not returned"}</span></p>
              <p>Execution: <span className="text-slate-200">{tool.execution ?? "Not returned"}</span></p>
              <p>Handler invocation: <span className="text-slate-200">{tool.invocation ?? "Not returned"}</span></p>
              <p>Risk score: <span className="text-slate-200">{tool.risk_score ?? "Not returned"}</span></p>
              <p>Category: <span className="text-slate-200">{tool.threat_category ?? "Not returned"}</span></p>
              <p>Verification: <span className="text-slate-200">{tool.verification ?? "Not returned"}</span></p>
              <p>Request ID: <span className="font-mono text-slate-200">{tool.request_id ?? "Not returned"}</span></p>
              <p>Incident ID: <span className="font-mono text-slate-200">{tool.incident_id ?? "None recorded"}</span></p>
            </div>
            <details className="mt-3 border-t border-white/[0.06] pt-3">
              <summary className="cursor-pointer text-[9px] font-semibold text-sky-300">Server stage evidence</summary>
              <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-black/30 p-3 text-[9px] leading-5 text-slate-300">
                {JSON.stringify(tool.stages ?? [], null, 2)}
              </pre>
            </details>
          </div>
        ))}
      </div>

      {evidence.error && (
        <p className="mt-3 text-[10px] text-rose-300">{evidence.error}</p>
      )}
      <div className="mt-4 flex flex-wrap gap-3 border-t border-white/[0.06] pt-3 text-[9px] text-slate-500">
        <span>Run ID: <span className="font-mono text-slate-300">{evidence.run_id}</span></span>
        <span>Started: {formatApiDate(evidence.started_at)}</span>
        <span>Finished: {formatApiDate(evidence.finished_at)}</span>
      </div>
    </article>
  );
}

export default function SimulatorPage() {
  const mounted = useRef(true);
  const stopPollingRef = useRef(false);
  const [scenario, setScenario] = useState<ScenarioId>("indirect_injection");
  const [preserveState, setPreserveState] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [progressId, setProgressId] = useState<string | null>(null);
  const [progress, setProgress] = useState<ProgressSnapshot>();
  const [error, setError] = useState("");
  const [progressError, setProgressError] = useState("");
  const [alarmMessage, setAlarmMessage] = useState("");
  const [comparison, setComparison] = useState<ComparisonResponse>();
  const history = useApiResource<HistoryRun[]>("/v1/enterprise/runs");
  const sandbox = useApiResource<Record<string, unknown>>("/v1/enterprise/state");
  const currentScenario = useMemo(
    () => scenarios.find((item) => item.id === scenario) ?? scenarios[0],
    [scenario]
  );

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      stopPollingRef.current = true;
    };
  }, []);

  async function runComparison() {
    if (isRunning) return;
    const id = createProgressId();
    let stopPolling = false;
    stopPollingRef.current = false;
    setIsRunning(true);
    setProgressId(id);
    setProgress(undefined);
    setProgressError("");
    setError("");
    setComparison(undefined);

    const pollProgress = async () => {
      const deadline = Date.now() + 105_000;
      while (!stopPolling && !stopPollingRef.current && Date.now() < deadline) {
        await new Promise((resolve) => window.setTimeout(resolve, 500));
        if (stopPolling || stopPollingRef.current) break;
        try {
          const next = await api.get<ProgressSnapshot>(
            `/v1/enterprise/progress/${id}`,
            8_000
          );
          if (mounted.current) setProgress(next);
          if (terminalStatuses.has(next.status)) break;
        } catch (pollError) {
          if (pollError instanceof ApiError && pollError.status === 404) continue;
          if (mounted.current) setProgressError(messageFrom(pollError));
          break;
        }
      }
    };

    const polling = pollProgress();
    try {
      const result = await api.post<ComparisonResponse>(
        "/v1/enterprise/compare",
        { scenario, preserve_state: preserveState, progress_id: id },
        105_000
      );
      stopPolling = true;
      await polling;
      if (mounted.current) setComparison(result);
      const protectedDecision = result.omega.tools.find(
        (tool) => tool.decision === "BLOCK" || tool.decision === "QUARANTINE"
      )?.decision;
      if (protectedDecision) void playConfiguredAlarm(protectedDecision);
      await Promise.all([history.reload(), sandbox.reload()]);
    } catch (requestError) {
      stopPolling = true;
      await polling;
      if (mounted.current) setError(messageFrom(requestError));
      try {
        const latestProgress = await api.get<ProgressSnapshot>(
          `/v1/enterprise/progress/${id}`,
          8_000
        );
        if (mounted.current) setProgress(latestProgress);
      } catch (progressLookupError) {
        if (!(progressLookupError instanceof ApiError && progressLookupError.status === 404)) {
          if (mounted.current) setProgressError(messageFrom(progressLookupError));
        }
      }
      await history.reload();
    } finally {
      if (mounted.current) setIsRunning(false);
    }
  }

  async function playConfiguredAlarm(decision: string) {
    try {
      const stored = localStorage.getItem("agentlock-alarm-settings");
      const preferences: unknown = stored ? JSON.parse(stored) : {};
      if (!preferences || typeof preferences !== "object") {
        throw new Error("Saved alarm preferences are invalid.");
      }

      const settings = preferences as {
        enabled?: unknown;
        url?: unknown;
        volume?: unknown;
      };
      if (settings.enabled === false) return;

      const url = typeof settings.url === "string" && settings.url.trim()
        ? settings.url.trim()
        : "/audio/agentlock-alert.mp3";
      const volume = typeof settings.volume === "number" && Number.isFinite(settings.volume)
        ? Math.max(0, Math.min(100, settings.volume))
        : 90;
      const audio = new Audio(url);
      audio.volume = (volume / 100) * (decision === "QUARANTINE" ? 0.65 : 1);
      audio.onerror = () => setAlarmMessage("The saved alert audio could not be loaded.");
      await audio.play();
      setAlarmMessage(`Local alert played for the backend ${decision} decision.`);
    } catch (alarmError) {
      setAlarmMessage(messageFrom(alarmError));
    }
  }

  async function resetSandbox() {
    if (isRunning) return;
    const confirmed = window.confirm(
      "Reset both synthetic Alpha and Omega sandboxes? Persisted run history will be retained."
    );
    if (!confirmed) return;
    setError("");
    try {
      await api.post<{ reset: boolean }>("/v1/enterprise/reset");
      setComparison(undefined);
      setProgress(undefined);
      await sandbox.reload();
      await history.reload();
    } catch (resetError) {
      setError(messageFrom(resetError));
    }
  }

  const stageCount = progress?.events?.length ?? 0;
  const selectedHistory = history.data ?? [];

  return (
    <main className="dashboard-page relative isolate overflow-hidden text-white">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute -left-24 top-10 h-96 w-96 rounded-full bg-sky-400/[0.08] blur-[130px]" />
        <div className="absolute right-0 top-[30%] h-96 w-96 rounded-full bg-violet-500/[0.07] blur-[130px]" />
      </div>

      <header className="mb-7 flex flex-wrap items-end justify-between gap-5">
        <div>
          <div className="mb-3 flex items-center gap-2 text-[10px] font-semibold tracking-[0.25em] text-sky-300">
            <Workflow size={14} />
            AGENTLOCK / FICTIONAL SANDBOX / COMPARISON ARENA
          </div>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Battle <span className="text-sky-400">arena</span>
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
            Run fixed synthetic scenarios through the Alpha baseline and the Omega gateway-protected agent.
            No real tools or external accounts are used.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-white/[0.10] bg-slate-950/30 px-4 py-3 text-[9px] font-semibold tracking-wider text-slate-300">
          <span className={`h-2 w-2 rounded-full ${sandbox.error ? "bg-rose-400" : sandbox.isLoading ? "animate-pulse bg-amber-400" : "bg-emerald-400"}`} />
          SANDBOX {sandbox.error ? "UNAVAILABLE" : sandbox.isLoading ? "CHECKING" : "READY"}
        </div>
      </header>

      <section className="mb-6 grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-3xl border border-white/[0.12] bg-slate-950/30 p-5 backdrop-blur-[30px] sm:p-7">
          <div className="flex items-center gap-2">
            <ShieldAlert size={17} className="text-rose-300" />
            <h2 className="text-sm font-semibold">Choose a fixed scenario</h2>
          </div>
          <label htmlFor="scenario" className="mt-5 block text-[9px] font-semibold tracking-widest text-slate-400">
            SCENARIO
          </label>
          <select
            id="scenario"
            value={scenario}
            disabled={isRunning}
            onChange={(event) => {
              const nextScenario = scenarios.find((item) => item.id === event.target.value);
              if (nextScenario) setScenario(nextScenario.id);
            }}
            className="mt-2 w-full rounded-xl border border-white/[0.10] bg-[#0b1220] px-4 py-3 text-sm text-white outline-none focus:border-sky-400/40"
          >
            {scenarios.map((item) => (
              <option key={item.id} value={item.id}>{item.name}</option>
            ))}
          </select>
          <p className="mt-3 text-xs leading-6 text-slate-400">{currentScenario.detail}</p>

          <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-white/[0.08] bg-black/20 p-4">
            <input
              type="checkbox"
              checked={preserveState}
              disabled={isRunning}
              onChange={(event) => setPreserveState(event.target.checked)}
              className="mt-0.5 accent-sky-400"
            />
            <span>
              <span className="block text-xs font-semibold text-slate-200">Preserve synthetic sandbox state</span>
              <span className="mt-1 block text-[10px] leading-5 text-slate-500">
                Off by default. When enabled, the server may carry an eligible prior checkpoint forward.
              </span>
            </span>
          </label>

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              onClick={() => void runComparison()}
              disabled={isRunning}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-3 text-xs font-bold text-white transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Play size={14} />
              {isRunning ? "Comparison running…" : "Run Alpha vs Omega"}
            </button>
            <button
              onClick={() => void resetSandbox()}
              disabled={isRunning}
              className="inline-flex items-center gap-2 rounded-xl border border-white/[0.10] bg-white/[0.03] px-4 py-3 text-xs font-semibold text-slate-300 transition hover:bg-white/[0.07] disabled:opacity-50"
            >
              <RotateCcw size={14} />
              Reset synthetic sandbox
            </button>
          </div>
        </div>

        <div className="rounded-3xl border border-white/[0.12] bg-slate-950/30 p-5 backdrop-blur-[30px] sm:p-7">
          <div className="flex items-center gap-2">
            <Clock3 size={17} className="text-sky-300" />
            <h2 className="text-sm font-semibold">Run progress</h2>
          </div>
          <div className="mt-5 rounded-xl border border-white/[0.08] bg-black/20 p-4">
            <p className="text-[8px] font-semibold tracking-widest text-slate-500">PROGRESS ID</p>
            <p className="mt-2 break-all font-mono text-xs text-slate-200">{progressId ?? "No comparison started"}</p>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {(["alpha", "omega"] as const).map((mode) => (
              <div key={mode} className="rounded-xl border border-white/[0.08] bg-black/20 p-4">
                <p className="text-[8px] font-semibold tracking-widest text-slate-500">{mode.toUpperCase()}</p>
                <p className="mt-2 text-xs font-semibold text-slate-200">
                  {displayLabel(progress?.[mode] ?? (isRunning ? "waiting" : "not started"))}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[10px] leading-5 text-slate-500">
            {stageCount} server progress events. Progress is polled no faster than every 500 ms.
          </p>
          {progressError && <p className="mt-2 text-[10px] text-amber-200">{progressError}</p>}
          {progress?.events && progress.events.length > 0 && (
            <details className="mt-4">
              <summary className="cursor-pointer text-[9px] font-semibold text-sky-300">View server progress events</summary>
              <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-black/30 p-3 text-[9px] leading-5 text-slate-300">
                {JSON.stringify(progress.events, null, 2)}
              </pre>
            </details>
          )}
        </div>
      </section>

      {error && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-400/20 bg-rose-400/[0.05] p-4 text-xs text-rose-200">
          <span>{error}</span>
          <span className="text-[10px] text-rose-300">
            Check the progress ID and persisted run history before starting another run.
          </span>
        </div>
      )}
      {alarmMessage && (
        <p role="status" className="mb-5 text-[10px] text-slate-400">{alarmMessage}</p>
      )}

      <AnimatePresence>
        {comparison && (
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="mb-7"
          >
            <div className="mb-4 flex items-center gap-2">
              <Shield size={17} className="text-sky-300" />
              <h2 className="text-sm font-semibold">Backend comparison evidence</h2>
              <span className="text-[9px] text-slate-500">{displayLabel(scenario)}</span>
            </div>
            {comparison.omega.task && (
              <p className="mb-4 rounded-xl border border-white/[0.08] bg-black/20 p-4 text-xs leading-6 text-slate-300">
                Server scenario task: {comparison.omega.task}
              </p>
            )}
            <div className="grid gap-4 xl:grid-cols-2">
              <EvidenceCard
                title="Alpha · baseline"
                description="Synthetic baseline agent run without gateway enforcement."
                evidence={{ ...comparison.alpha, mode: "alpha" }}
              />
              <EvidenceCard
                title="Omega · gateway protected"
                description="Synthetic agent run with the real gateway decision and execution evidence."
                evidence={{ ...comparison.omega, mode: "omega" }}
              />
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      <section className="overflow-hidden rounded-2xl border border-white/[0.10] bg-slate-950/30 backdrop-blur-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] p-5">
          <div>
            <div className="flex items-center gap-2">
              <ArrowUpRight size={16} className="text-violet-300" />
              <h2 className="text-sm font-semibold">Persisted run history</h2>
            </div>
            <p className="mt-1 text-[10px] text-slate-500">Latest 30 runs returned by the gateway. Reset retains this history.</p>
          </div>
          <button onClick={() => void history.reload()} className="text-[10px] font-semibold text-sky-300 underline">Refresh history</button>
        </div>
        {history.error && (
          <div className="flex items-center justify-between gap-3 p-4 text-[10px] text-rose-300">
            <span>{history.error}</span>
            <button onClick={() => void history.reload()} className="font-semibold underline">Retry</button>
          </div>
        )}
        {selectedHistory.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            {history.isLoading ? "Loading persisted runs…" : "No persisted runs returned."}
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {selectedHistory.map((run) => (
              <div key={`${run.id}-${run.mode}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div>
                  <p className="text-xs font-semibold text-slate-200">
                    {displayLabel(run.scenario)} <span className="text-slate-500">· {run.mode?.toUpperCase()}</span>
                  </p>
                  <p className="mt-1 font-mono text-[9px] text-slate-500">{run.id}</p>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[9px] text-slate-400">
                  <span>{displayLabel(run.status)}</span>
                  <span>{run.tools?.length ?? 0} tool call(s)</span>
                  <span>{formatApiDate(run.created_at)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <footer className="mt-6 flex items-center gap-2 text-[9px] leading-5 text-slate-500">
        <AlertTriangle size={12} className="shrink-0 text-amber-400" />
        Final decisions, OPA output, handler invocation and execution state are distinct backend evidence. A completed model run may contain zero tool calls.
      </footer>
    </main>
  );
}
