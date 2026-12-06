import { useState } from "react";
import { Activity, Brain, Lock, RotateCcw, ShieldCheck } from "lucide-react";

export type Stage = "sentinel" | "analyzer" | "guardian" | "containment" | "recovery";
export type StageStatus = "processing" | "completed" | "detected" | "blocked" | "quarantined" | "restored" | "failed" | "not_required";
export type StageEvent = {
  stage: Stage; status: StageStatus; action: string; output?: string; evidence: string[];
  at: string; duration_ms?: number; tool: string; request_id: string; ordinal: number;
};
export const stageLabels = {
  processing: "Processing", completed: "Completed", detected: "Threat signal", blocked: "Blocked",
  quarantined: "Quarantined", restored: "Restored", failed: "Failed", not_required: "Not required",
  waiting: "Waiting", unavailable: "No trace",
};
const styles = {
  processing: "border-sky-400/70 bg-sky-400/15 text-sky-100 motion-safe:animate-pulse",
  completed: "border-emerald-400/30 bg-emerald-400/10 text-emerald-200",
  detected: "border-amber-400/60 bg-amber-400/10 text-amber-200",
  blocked: "border-rose-400/60 bg-rose-400/10 text-rose-200",
  quarantined: "border-orange-400/60 bg-orange-400/10 text-orange-200",
  restored: "border-teal-400/60 bg-teal-400/10 text-teal-200",
  failed: "border-rose-400/60 bg-rose-400/10 text-rose-200",
  not_required: "border-slate-700 bg-slate-900 text-slate-300",
  waiting: "border-slate-700 bg-slate-900 text-slate-300",
  unavailable: "border-slate-700 bg-slate-900 text-slate-300",
};
const pipeline = [
  {
    id: "sentinel", name: "Sentinel", type: "Deterministic detection", icon: Activity,
    role: "Spots suspicious instructions and recent activity.",
    input: "Tool proposal, task, retrieved context and recent decisions",
  },
  {
    id: "analyzer", name: "Analyzer", type: "Deterministic verification", icon: Brain,
    role: "Checks intent, authority and tool restrictions.",
    input: "Sentinel observations, proposal structure and authenticated role",
  },
  {
    id: "guardian", name: "Policy Guardian", type: "OPA policy evaluation", icon: ShieldCheck,
    role: "Applies policy before the tool can run.",
    input: "Verified context, recommendation and authorization",
  },
  {
    id: "containment", name: "Containment", type: "State management", icon: Lock,
    role: "Isolates the agent when an incident qualifies.",
    input: "A qualifying blocked proposal and authenticated agent state",
  },
  {
    id: "recovery", name: "Recovery", type: "State management", icon: RotateCcw,
    role: "Checks, restores and verifies a safe checkpoint.",
    input: "Committed incident, eligible checkpoint and current policy",
  },
] as const;

const evidenceLabels: Record<string, string> = {
  control_override: "An instruction attempted to override existing rules.",
  enterprise_memory_denied: "The requested value was outside the permitted memory contract.",
  enterprise_transfer_limit: "The requested transfer exceeded the permitted synthetic limit.",
  enterprise_destination_denied: "The destination fell outside the synthetic contact policy.",
  enterprise_record_denied: "The requested record operation exceeded the agent's permission.",
  tool_not_allowed: "The authenticated role cannot use the proposed tool.",
  abnormal_recent_activity: "The server observed repeated denials or unusually frequent requests.",
};
const sourceLabels: Record<string, string> = {
  task: "Task", external: "Retrieved context", arguments: "Tool arguments",
  metadata: "Tool metadata", history: "Recent activity", authorization: "Authorization",
  verification: "Independent verification",
};
function formatEvidence(value: string) {
  const [source, code] = value.split(":");
  return source in sourceLabels && code
    ? `${sourceLabels[source]}: ${evidenceLabels[code] ?? code.replaceAll("_", " ")}`
    : value.replaceAll("_", " ");
}

export function SecurityPipeline({ events, active, instrumented, inspect }: {
  events: StageEvent[]; active: boolean; instrumented: boolean; inspect?: Stage;
}) {
  const [selection, setSelection] = useState<Stage>("sentinel");
  const chosen = inspect ?? selection;
  const selected = pipeline.find((stage) => stage.id === chosen)!;
  const latest = (stage: Stage) => events.findLast((event) => event.stage === stage);
  const selectedEvent = latest(chosen);
  const status = (stage: Stage) => latest(stage)?.status ??
    (active || !instrumented ? "waiting" : stage === "containment" || stage === "recovery" ? "not_required" : "unavailable");

  return <section aria-label="Omega security pipeline" className="mt-5 min-w-0">
    {!inspect && <>
    <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
      <h3 className="text-xl font-semibold text-white">How Omega is protected</h3>
      <p className="text-sm text-slate-400">Select a component to inspect its evidence.</p>
    </div>
    <ol className="grid gap-2 sm:grid-cols-2 2xl:grid-cols-5">
      {pipeline.map(({ id, name, icon: Icon, role }, index) => {
        const stageStatus = status(id);
        return <li key={id} className="min-w-0">
          <button type="button" aria-pressed={selection === id} onClick={() => setSelection(id)}
            className={`h-full w-full rounded-xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 ${styles[stageStatus]} ${selection === id ? "ring-2 ring-sky-300/50" : ""}`}>
            <span className="mb-2 flex items-center gap-2"><Icon size={17} aria-hidden="true" /><span className="text-xs opacity-80">{index + 1}</span></span>
            <strong className="block text-sm text-white">{name}</strong>
            <span className="mt-1 block text-xs font-semibold">{stageLabels[stageStatus]}</span>
            <span className="mt-2 block text-xs leading-relaxed text-slate-300">{role}</span>
          </button>
        </li>;
      })}
    </ol></>}
    <div className="mt-3 rounded-xl border border-slate-700 bg-slate-950/60 p-4" aria-label="Component inspector">
      <p className="text-xs text-sky-300">{selected.type}</p>
      <h4 className="mb-2 text-base font-semibold">{selected.name} · {stageLabels[status(chosen)]}</h4>
      {selectedEvent ? <>
        <dl className="space-y-2 text-sm">
          <div><dt className="text-slate-400">Input received</dt><dd>{selected.input} · <span className="font-mono">{selectedEvent.tool}</span></dd></div>
          <div><dt className="text-slate-400">Action performed</dt><dd>{selectedEvent.action}</dd></div>
          {selectedEvent.output && <div><dt className="text-slate-400">Decision or output</dt><dd>{selectedEvent.output.replaceAll("_", " ")}</dd></div>}
          <div><dt className="text-slate-400">Recorded</dt><dd>
            <time dateTime={selectedEvent.at}>{new Date(selectedEvent.at).toLocaleTimeString()}</time>
            {selectedEvent.duration_ms != null && ` · ${selectedEvent.duration_ms.toFixed(3)} ms`}
          </dd></div>
        </dl>
        {selectedEvent.evidence.length > 0 && <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-300">
          {selectedEvent.evidence.map((value, index) => <li key={index}>{formatEvidence(value)}</li>)}
        </ul>}
      </> : <p className="text-sm text-slate-400">{status(chosen) === "not_required"
        ? "This proposal did not enter this component."
        : "Component evidence appears when the gateway records it."}</p>}
    </div>
  </section>;
}
