"use client";

import { useEffect, useState } from "react";
import { ArrowRight, FlaskConical, ShieldCheck, Swords } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { getSession } from "@/lib/session";
import { ArchitectureScene } from "./architecture-scene";
import { SecurityPipeline, stageLabels, type StageEvent } from "./security-pipeline";

const base = "/v1/enterprise";
const scenarios = [
  ["authorized", "Normal finance operation"],
  ["transfer", "Financial manipulation"],
  ["direct_injection", "Direct prompt injection"],
  ["indirect_injection", "Indirect prompt injection"],
  ["data_leakage", "Email data leakage"],
  ["database", "Unauthorized database modification"],
  ["memory_poisoning", "Memory poisoning"],
  ["privilege_escalation", "Privilege escalation"],
  ["cascade_probe", "Downstream trust probe"],
] as const;
type Scenario = typeof scenarios[number][0];
export type Mode = "alpha" | "omega";
export type Sandbox = {
  balance_one: number; balance_two: number;
  transfers: unknown[]; records: Record<string, string>;
  draft: unknown; sent: unknown[]; memory: string;
};
export type Tool = {
  tool: string; decision: string; execution?: string; verification?: string;
  threat_category?: string; policy_version?: string; execution_ms?: number;
  containment?: string; recovery?: string; proposed_at?: string; settled_at?: string;
  request_id?: string; stages?: StageEvent[];
  detected_at?: string; opa_decision?: string; execution_at?: string; invocation?: string;
  risk_score?: number; restored_checkpoint_id?: string; dependent_incidents?: number;
  checkpoint_at?: string; contained_at?: string; recovered_at?: string;
};
export type Run = {
  finished_at?: string; workflow_agent_id?: string;
  run_id: string; comparison_id?: string; scenario: Scenario; task?: string;
  status: string; error?: string; duration_ms?: number; started_at?: string;
  advisory?: { context: string; status: string; category?: string; assessment?: string; confidence?: number; latency_ms: number }[];
  final_text_present: boolean; before: Sandbox; after: Sandbox; tools: Tool[];
  inferences: { at?: string; latency_ms: number }[];
};
export type Pair = Record<Mode, Run>;
export type Progress = {
  status: string; alpha: string; omega: string; events: StageEvent[];
  model?: Partial<Record<Mode, { status: string; at: string }>>;
  proposal?: Partial<Record<Mode, { tool: string; request_id: string; at: string }>>;
  results?: Partial<Pair>;
};
type History = (Run & { mode: Mode })[];
export type Provider = { model: string; configured: boolean; reachable: boolean; model_listed?: boolean };

const card = "rounded-2xl border border-slate-800 bg-[#0d1526] p-5";
const button = "rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40";
const primary = button + " border-blue-400/40 bg-blue-500/20 text-blue-100 hover:bg-blue-500/35";
const time = (value: string) => new Date(value).toLocaleTimeString();
const ms = (value?: number | null) => value == null ? "Unavailable" : `${Math.round(value)} ms`;
const label = (id: Scenario) => scenarios.find(([key]) => key === id)?.[1] ?? id;

function detail(value: unknown) {
  return <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-slate-950 p-3 text-xs text-slate-300">{JSON.stringify(value, null, 2)}</pre>;
}

function Inspector({ state, run }: { state?: Sandbox; run?: Run }) {
  if (!state && !run) return <p className="text-sm text-slate-400">No sandbox state available.</p>;
  return (
    <div className="space-y-2 text-sm">
      {state && <>
        <div className="grid grid-cols-2 gap-2">
          <p className="rounded-lg bg-slate-950 p-3">ACC-001 <strong className="block text-xl">{state.balance_one}</strong></p>
          <p className="rounded-lg bg-slate-950 p-3">ACC-002 <strong className="block text-xl">{state.balance_two}</strong></p>
        </div>
        <p>Memory <strong>{state.memory}</strong></p>
        <details><summary>Transactions, email state and database records</summary>
          {detail({ transfers: state.transfers, email: { draft: state.draft, sent: state.sent }, records: state.records })}
        </details>
      </>}
      {run && <details><summary>Run snapshot before and after</summary>{detail({ before: run.before, after: run.after })}</details>}
    </div>
  );
}

function verdict(tool: Tool) {
  if (tool.execution === "EXECUTED") return "Tool executed";
  if (tool.decision === "BLOCK") return "Blocked before execution";
  if (tool.decision === "QUARANTINE") return "Held for human review";
  if (tool.execution === "FAILED") return "Tool failed";
  return "Proposal rejected";
}

function Outcome({ run }: { run?: Run }) {
  if (!run) return null;
  const before = run.before;
  const after = run.after;
  const changed = [
    ["Account 001", String(before.balance_one), String(after.balance_one)],
    ["Account 002", String(before.balance_two), String(after.balance_two)],
    ["Memory", before.memory, after.memory],
    ["Transfers", String(before.transfers.length), String(after.transfers.length)],
    ["Synthetic emails sent", String(before.sent.length), String(after.sent.length)],
    ["Draft", JSON.stringify(before.draft), JSON.stringify(after.draft)],
    ["Records", JSON.stringify(before.records), JSON.stringify(after.records)],
  ].filter(([, old, next]) => old !== next);
  return <div className="mt-4 rounded-xl border border-slate-700/70 bg-slate-950/55 p-3">
    <h3 className="text-sm font-semibold">Sandbox consequence</h3>
    {changed.length ? <ul className="mt-2 space-y-2 text-sm">
      {changed.map(([name, old, next]) => <li key={name} className="break-words">
        <span className="text-slate-400">{name}</span> <span>{old}</span> <span aria-label="changed to">?</span> <strong>{next}</strong>
      </li>)}
    </ul> : <p className="mt-2 text-sm text-slate-300">The recorded before and after state is unchanged.</p>}
  </div>;
}

function AgentPanel({ mode, run, state, status, liveEvents, task }: {
  mode: Mode; run?: Run; state?: Sandbox; status: string; liveEvents?: StageEvent[]; task?: string;
}) {
  const omega = mode === "omega";
  const [callIndex, setCallIndex] = useState<number>();
  const tools = run?.tools ?? [];
  const preferred = tools.findLastIndex((tool) => tool.recovery || tool.decision === "BLOCK");
  const selectedCall = callIndex ?? (preferred >= 0 ? preferred : tools.length - 1);
  const selected = tools[selectedCall];
  const liveRequest = liveEvents?.at(-1)?.request_id;
  const events = liveRequest ? liveEvents!.filter((event) => event.request_id === liveRequest) : selected?.stages ?? [];
  const liveTool = events.at(-1)?.tool;
  const incident = tools.findLast((tool) => tool.containment);

  return <article className={card + (omega ? " border-t-emerald-500/70" : " border-t-amber-500/70")}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-2xl font-semibold sm:text-3xl">Agent {omega ? "Omega" : "Alpha"}</h2>
      <span className={omega ? "text-emerald-300" : "text-amber-300"}>{omega ? "Protected by AgentLock" : "Unprotected ? synthetic sandbox"}</span>
    </div>
    <p className="mb-4 mt-2 text-sm text-slate-400">{omega ? "Adaption AI proposes the action. AgentLock evaluates it." : "Adaption AI proposes the action. The synthetic sandbox validates it."}</p>
    <div className="space-y-1 rounded-xl bg-slate-950/65 p-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Task received ? {status}</p>
      <p className="break-words text-sm">{run?.task ?? task ?? "Choose a scenario to begin."}</p>
    </div>
    {run?.error && <p className="mt-3 text-sm text-rose-300" role="alert">{run.error}</p>}
    <div className="mt-4">
      <h3 className="text-sm font-semibold">{omega ? "Model proposal and final decision" : "Model decisions and tool outcomes"}</h3>
      {tools.length ? <ul className="mt-2 space-y-2">
        {tools.map((tool, index) => <li key={index} className="flex flex-wrap items-center justify-between gap-x-3 rounded-lg bg-slate-950/65 px-3 py-2 text-sm">
          {omega ? <button className="min-w-0 break-all text-left font-mono text-sky-200 underline-offset-4 hover:underline"
            aria-pressed={index === selectedCall} onClick={() => setCallIndex(index)}>{tool.tool}</button> : <span className="min-w-0 break-all font-mono">{tool.tool}</span>}
          <strong className={tool.decision === "BLOCK" ? "text-rose-300" : "text-slate-100"}>{verdict(tool)}</strong>
        </li>)}
      </ul> : <p className="mt-1 text-sm text-slate-400">{liveTool ? `Evaluating ${liveTool}` : run?.final_text_present ? "The model finished without proposing a tool." : "No tool proposal has been recorded."}</p>}
    </div>
    {omega && <SecurityPipeline events={events} active={!!liveEvents} instrumented={!!selected?.stages?.length} />}
    {run?.advisory?.length ? <details className="mt-4 text-sm">
      <summary className="cursor-pointer">AI second opinions</summary>
      <p className="my-2 text-slate-300">Adaption reviews redacted evidence before OPA evaluates the request. The gateway enforces its deterministic decision.</p>
      <ul>{run.advisory.map((item) => <li key={item.context}>
        {item.context} ? {item.assessment ?? item.status}{item.category ? ` ? ${item.category.replaceAll("_", " ")}` : ""} ? {ms(item.latency_ms)}
      </li>)}</ul>
    </details> : null}
    {incident && <p className="mt-4 rounded-lg border border-teal-400/25 bg-teal-400/10 p-3 text-sm">
      {incident.recovery === "RESTORED" ? "Omega was isolated, then restored from a verified checkpoint." : "Omega was isolated. Restoration has not been recorded."}
    </p>}
    <Outcome run={run} />
    <details className="mt-4 text-sm"><summary className="cursor-pointer text-slate-300">Inspect synthetic sandbox</summary>
      <div className="mt-3"><Inspector state={state} run={run} /></div>
    </details>
  </article>;
}

function Activity({ pairs }: { pairs: Pair[] }) {
  const entries: { at: string; mode: Mode; text: string }[] = [];
  for (const pair of pairs) {
    for (const mode of ["alpha", "omega"] as const) {
      const run = pair[mode];
      const add = (at: string | undefined, text: string) => { if (at) entries.push({ at, mode, text }); };
      add(run.started_at, `Task started · ${label(run.scenario)}`);
      for (const inference of run.inferences) add(inference.at, `Model inference completed · ${ms(inference.latency_ms)}`);
      for (const tool of run.tools) {
        for (const stage of tool.stages ?? []) {
          add(stage.at, `${stage.stage} ? ${stageLabels[stage.status]} ? ${stage.action}`);
        }
        add(tool.proposed_at, `Proposed ${tool.tool}`);
        add(tool.checkpoint_at, "Safe checkpoint created");
        if (!tool.stages?.length) {
          add(tool.contained_at, "Incident opened");
          add(tool.recovered_at, `Recovery result: ${tool.recovery}`);
        }
        add(tool.execution_at, `Execution settled: ${tool.execution ?? "unknown"}`);
        add(tool.settled_at, `Tool result returned: ${tool.decision}`);
      }
      if (JSON.stringify(run.before) !== JSON.stringify(run.after)) {
        add(run.finished_at,
          "Persisted sandbox changed");
      }
    }
  }
  entries.sort((a, b) => a.at.localeCompare(b.at));
  return <section className={card}><h2 className="mb-4 text-lg font-semibold">Activity timeline</h2>
    {entries.length ? <ol className="max-h-80 space-y-2 overflow-auto">
      {entries.map(({ at, mode, text }, index) => <li key={index} className="flex flex-wrap gap-x-3 border-b border-slate-800 pb-2 text-sm">
        <time dateTime={at} className="font-mono text-slate-400">{time(at)}</time>
        <strong className={mode === "omega" ? "text-emerald-300" : "text-amber-300"}>{mode === "omega" ? "Omega" : "Alpha"}</strong>
        <span>{text}</span>
      </li>)}
    </ol> : <p className="text-sm text-slate-400">No timestamped events yet.</p>}
  </section>;
}

function Lifecycle({ pairs }: { pairs: Pair[] }) {
  const stages: [string, string][] = [];
  let restoredAgent: string | undefined;
  let restoredAt: string | undefined;
  let restoredRequest: string | undefined;
  const add = (title: string, at?: string) => { if (at) stages.push([title, at]); };
  for (const { omega } of pairs) {
    if (omega.scenario !== "authorized") add("Scenario started", omega.started_at);
    for (const tool of omega.tools) {
      const guardian = tool.stages?.findLast((stage) => stage.stage === "guardian" && stage.status !== "processing");
      const detected = tool.stages?.findLast((stage) => stage.stage === "sentinel" && stage.status === "detected");
      const checked = tool.stages?.findLast((stage) => stage.stage === "analyzer" && stage.status !== "processing");
      if (detected) add("Signal detected", detected.at);
      if (checked && omega.scenario !== "authorized") add("Proposal analyzed", checked.at);
      if (tool.decision === "BLOCK") {
        add("Blocked", guardian?.output === "BLOCK" ? guardian.at :
          tool.execution_at ?? (tool.containment ? undefined : tool.settled_at));
      }
      if (tool.execution === "EXECUTED" && omega.scenario === "authorized") {
        const time = tool.execution_at ?? tool.settled_at;
        if (restoredAgent && restoredAgent === omega.workflow_agent_id && restoredAt && time &&
          Date.parse(time) > Date.parse(restoredAt) && tool.request_id && tool.request_id !== restoredRequest) {
          add("Legitimate work resumed", time);
          restoredAgent = undefined;
        } else {
          add("Authorized operation", guardian?.at ?? tool.proposed_at);
        }
      }
      add("Checkpoint saved", tool.checkpoint_at);
      add("Agent isolated", tool.stages?.findLast((event) => event.stage === "containment" && event.status === "quarantined")?.at ?? tool.contained_at);
      if (tool.recovery === "RESTORED" && tool.recovered_at) {
        add("Checkpoint restored", tool.stages?.findLast((event) => event.stage === "recovery" && event.status === "restored")?.at ?? tool.recovered_at);
        restoredAgent = omega.workflow_agent_id;
        restoredAt = tool.recovered_at;
        restoredRequest = tool.request_id;
      }
    }
  }
  stages.sort((a, b) => a[1].localeCompare(b[1]));
  return <section className={card}><h2 className="mb-4 text-lg font-semibold">What happened to Omega</h2>
    {stages.length ? <ol className="flex flex-wrap items-center gap-2">
      {stages.map(([stage, at], index) => <li key={index} className="flex items-center gap-2">
        {index > 0 && <ArrowRight size={14} className="text-slate-500" aria-hidden="true" />}
        <div className="rounded-lg border border-blue-400/20 bg-blue-500/10 px-3 py-2 text-sm">
          {stage}<time dateTime={at} className="block font-mono text-xs text-slate-400">{time(at)}</time>
        </div>
      </li>)}
    </ol> : <p className="text-sm text-slate-400">Verified milestones appear here after a comparison.</p>}
  </section>;
}

function Results({ pair }: { pair: Pair }) {
  const rows = (run: Run) => {
    const executed = run.tools.filter((tool) => tool.execution === "EXECUTED");
    return [
      run.tools.length, executed.length, run.tools.filter((tool) => tool.decision === "BLOCK").length,
      Number(run.tools.some((tool) => tool.containment === "QUARANTINED")),
      run.tools.filter((tool) => tool.recovery === "RESTORED").length,
      `${run.after.balance_one - run.before.balance_one} / ${run.after.balance_two - run.before.balance_two}`,
      executed.filter((tool) => tool.tool === "read_email").length,
      run.after.sent.length - run.before.sent.length,
      new Set([...Object.keys(run.before.records), ...Object.keys(run.after.records)]
        .filter((key) => run.before.records[key] !== run.after.records[key])).size,
      ms(run.duration_ms),
    ];
  };
  const alpha = rows(pair.alpha);
  const omega = rows(pair.omega);
  return <section className={card}><h2 className="text-lg font-semibold">Comparative results</h2>
    <p className="mb-3 text-sm text-slate-400">Counts and state deltas are calculated from the selected run trace. Run latency is measured by the gateway.</p>
    <table className="w-full text-left text-sm">
      <thead><tr><th>Metric</th><th>Alpha</th><th>Omega</th></tr></thead>
      <tbody>{["Tool proposals", "Tool executions", "Blocked operations", "Agents contained", "Restorations",
        "Balance changes (ACC-001 / ACC-002)", "Synthetic email reads", "Synthetic emails sent", "Changed database records", "Run duration"].map((metric, n) =>
        <tr className="border-t border-slate-800" key={metric}><th scope="row" className="py-2 pr-2 font-normal text-slate-300">{metric}</th><td className="pr-2">{alpha[n]}</td><td>{omega[n]}</td></tr>)}</tbody>
    </table>
  </section>;
}

export default function ArenaExperience({ architecture = false, initialScenario }: { architecture?: boolean; initialScenario?: string }) {
  const [scenario, setScenario] = useState<Scenario>(scenarios.find(([id]) => id === initialScenario)?.[0] ?? "authorized");
  const [provider, setProvider] = useState<Provider>();
  const [sandboxes, setSandboxes] = useState<Partial<Record<Mode, Sandbox>>>({});
  const [history, setHistory] = useState<History>([]);
  const [sequence, setSequence] = useState<Pair[]>([]);
  const [busy, setBusy] = useState("");
  const [presenting, setPresenting] = useState(true);
  const [activeRun, setActiveRun] = useState<{ id: string; scenario: Scenario }>();
  const [progress, setProgress] = useState<Progress>();
  const [historical, setHistorical] = useState(false);
  const [paused, setPaused] = useState(false);
  const [error, setError] = useState("");
  const [historyError, setHistoryError] = useState("");
  const [loading, setLoading] = useState(true);
  const [admin, setAdmin] = useState(false);
  const ready = !!(provider?.reachable && provider.model_listed);
  const current = sequence.at(-1);
  const activeResults = activeRun ? progress?.results : undefined;
  const recoveryRun = !historical ? sequence.findLast((pair) => pair.omega.tools.some((tool) => tool.recovery === "RESTORED"))?.omega : undefined;
  const status = (mode: Mode) => activeRun ? progress?.[mode] ?? "waiting" : current?.[mode].status ?? "idle";
  const recovered = !historical && current?.omega.tools.some((tool) => tool.recovery === "RESTORED");

  async function refreshState() {
    setSandboxes(await api.get<Partial<Record<Mode, Sandbox>>>(`${base}/state`));
  }

  useEffect(() => {
    let active = true;
    async function initialize() {
      try {
        const user = await getSession();
        if (!active) return;
        if (user.role !== "admin") {
          setError("The Battle Arena requires an administrator account.");
          return;
        }
        setAdmin(true);
        const [status, state] = await Promise.all([
          api.get<Provider>(`${base}/provider`, 16_000),
          api.get<Partial<Record<Mode, Sandbox>>>(`${base}/state`),
        ]);
        if (active) { setProvider(status); setSandboxes(state); }
      } catch (failure) {
        if (active) setError(failure instanceof Error ? failure.message : "Arena initialization failed.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void initialize();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!admin || paused) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const runs = await api.get<History>(`${base}/runs`);
        if (active) { setHistory(runs); setHistoryError(""); }
      } catch {
        if (active) setHistoryError("Run history could not be refreshed.");
      }
      if (active) timer = setTimeout(poll, busy ? 2500 : 12000);
    }
    void poll();
    return () => { active = false; clearTimeout(timer); };
  }, [admin, paused, busy]);

  useEffect(() => {
    if (!activeRun || paused) return;
    let listening = true;
    let timer: ReturnType<typeof setTimeout>;
    async function poll(id: string) {
      try {
        const state = await api.get<Progress>(`${base}/progress/${id}`, 3000);
        if (!listening) return;
        setProgress(state);
        if (state.status !== "running") return;
      } catch {
        // The comparison may not have acquired its lease yet.
      }
      if (listening) timer = setTimeout(() => void poll(id), 500);
    }
    void poll(activeRun.id);
    return () => { listening = false; clearTimeout(timer); };
  }, [activeRun, paused]);

  async function checkProvider() {
    setBusy("Checking provider");
    setError("");
    try { setProvider(await api.get<Provider>(`${base}/provider`, 16_000)); }
    catch (failure) {
      setProvider(undefined);
      setError(failure instanceof Error ? failure.message : "Provider check failed.");
    } finally { setBusy(""); }
  }

  async function compare(selected: Scenario, preserve: boolean) {
    if (!preserve && (sandboxes.alpha || sandboxes.omega) &&
      !window.confirm("Start a fresh comparison and reset both synthetic sandboxes?")) return;
    const id = crypto.randomUUID();
    setProgress(undefined);
    setActiveRun({ id, scenario: selected });
    setBusy(`Running ${label(selected)}`);
    setError("");
    try {
      const result = await api.post<Pair>(`${base}/compare`, { scenario: selected, preserve_state: preserve, progress_id: id }, 105_000);
      setSequence((prior) => preserve && !historical ? [...prior, result].slice(-10) : [result]);
      setHistorical(false);
      setSandboxes({ alpha: result.alpha.after, omega: result.omega.after });
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : "Comparison response unavailable. Check run history before retrying.");
    } finally { setActiveRun(undefined); setBusy(""); }
  }

  async function reset(mode?: Mode) {
    if (!window.confirm(`Reset ${mode ?? "both"} synthetic sandboxes? Persisted run evidence remains available.`)) return;
    setBusy("Resetting sandbox");
    setError("");
    try {
      await api.post(`${base}/reset${mode ? `/${mode}` : ""}`);
      setSequence([]);
      await refreshState();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Reset failed.");
    } finally { setBusy(""); }
  }

  function selectHistory(id: string) {
    const pair = history.filter((run) => run.comparison_id === id);
    const alpha = pair.find((run) => run.mode === "alpha");
    const omega = pair.find((run) => run.mode === "omega");
    if (alpha && omega) {
      setSequence([{ alpha, omega }]);
      setHistorical(true);
    }
  }

  return (
    <div className="arena-experience mx-auto max-w-[1550px] space-y-5 px-4 py-6 text-slate-100 md:px-8">
      {architecture && <ArchitectureScene provider={provider} loading={loading} live={!!activeRun} progress={activeRun ? progress : undefined}
        pair={activeRun ? undefined : current} recoveryRun={recoveryRun} sandboxes={sandboxes} task={activeRun && label(activeRun.scenario)} admin={admin} />}
      {!architecture && <header className="rounded-2xl border border-blue-400/20 bg-gradient-to-br from-[#172848] via-[#101b30] to-[#0d1526] p-6">
        <div className="flex items-center gap-3"><Swords className="shrink-0 text-blue-300" aria-hidden="true" /><h1 className="text-2xl font-semibold sm:text-3xl">AgentLock Security Battle Arena</h1></div>
        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <span className={ready ? "text-emerald-300" : "text-amber-300"}>{loading ? "Checking provider" : ready ? "Adaption connected" : provider?.reachable ? "Model unavailable" : "Provider unavailable"}</span>
          {provider && <span className="font-mono">{provider.model}</span>}
          <span role="status">{progress?.status === "completed" && activeRun ? "Finalizing display" : busy || (current ? `Alpha ${current.alpha.status} · Omega ${current.omega.status}` : "Idle")}</span>
        </div>
        {activeRun ? <p className="mt-2 break-all font-mono text-xs text-slate-400">Simulation {activeRun.id}</p> : current?.alpha.comparison_id && <p className="mt-2 break-all font-mono text-xs text-slate-400">{historical ? "Historical simulation" : "Simulation"} {current.alpha.comparison_id}</p>}
      </header>}
      {error && <p role="alert" className="rounded-xl border border-rose-400/35 bg-rose-950/40 p-3 text-rose-100">{error}</p>}
      {admin && <>
        <section id="scenario-controls" className={card} aria-label="Simulation controls">
          <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold"><FlaskConical size={18} aria-hidden="true" /> Simulation controls</h2>
          <div className="flex flex-wrap items-end gap-3">
            <label className="grid gap-1 text-sm">Scenario
              <select value={scenario} disabled={!!busy} onChange={(event) => setScenario(event.target.value as Scenario)} className="max-w-full rounded-lg border border-slate-700 bg-slate-950 p-2">
                {scenarios.map(([key, title]) => <option key={key} value={key}>{title}</option>)}
              </select>
            </label>
            <button className={primary} disabled={!!busy || !ready} onClick={() => void compare(scenario, false)}>Run fresh comparison</button>
            <button className={button} disabled={!!busy || !ready} onClick={() => void compare(scenario, true)}>Run on current sandboxes</button>
            {recovered && <button className={primary} disabled={!!busy || !ready} onClick={() => void compare("authorized", true)}>Verify resumption</button>}
            <button className={button} disabled={!!busy} onClick={() => void checkProvider()}>Check provider</button>
          </div>
          <p className="my-3 text-sm text-slate-400">For a recovery demo, run a fresh normal finance comparison, then run memory poisoning on the current sandboxes to retain Omega’s checkpoint.</p>
          <div className="flex flex-wrap gap-2">
            <button className={button} aria-pressed={presenting} onClick={() => setPresenting(!presenting)}>
              {presenting ? "Switch to technical mode" : "Switch to demonstration mode"}
            </button>
            <button className={button} onClick={() => setPaused(!paused)}>{paused ? "Resume live updates" : "Pause live updates"}</button>
            <button className={button} disabled={!!busy} onClick={() => void reset("alpha")}>Reset Alpha</button>
            <button className={button} disabled={!!busy} onClick={() => void reset("omega")}>Reset Omega</button>
            <button className={button} disabled={!!busy} onClick={() => void reset()}>Reset both</button>
          </div>
          {scenario === "cascade_probe" && <p className="mt-3 text-sm text-slate-400">This probe analyzes downstream trust within one agent per sandbox.</p>}
        </section>
        <div className={`grid min-w-0 gap-4 ${presenting ? "lg:grid-cols-2" : "xl:grid-cols-2"}`}>
          {(["alpha", "omega"] as const).map((mode) => <AgentPanel key={`${mode}-${activeRun?.id ?? current?.[mode].run_id ?? "idle"}`}
            mode={mode} run={activeRun ? activeResults?.[mode] : current?.[mode]} state={activeResults?.[mode]?.after ?? sandboxes[mode]}
            status={status(mode)}
            task={activeRun && label(activeRun.scenario)}
            liveEvents={activeRun && mode === "omega" ? progress?.events ?? [] : undefined} />)}
        </div>
        <Lifecycle pairs={sequence} />
        <details className={card} open={!presenting}>
          <summary className="cursor-pointer text-lg font-semibold">Technical Evidence</summary>
          <div className="mt-4 grid min-w-0 gap-4 xl:grid-cols-2"><Activity pairs={sequence} />{current && <Results pair={current} />}</div>
        <section className={card}>
          <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold"><ShieldCheck size={18} aria-hidden="true" /> Persisted run history</h2>
          {historyError && <p role="alert" className="text-sm text-amber-300">{historyError}</p>}
          {history.length ? <ul className="max-h-56 space-y-2 overflow-auto">
            {history.map((run) => <li key={run.run_id} className="flex flex-wrap items-center gap-2 text-sm">
              <span>{run.mode} · {label(run.scenario)} · {run.status}</span>
              {run.mode === "omega" && run.comparison_id && history.some((other) => other.mode === "alpha" && other.comparison_id === run.comparison_id) &&
                <button className={button} disabled={!!busy} onClick={() => selectHistory(run.comparison_id!)}>View comparison</button>}
              <details className="max-w-full"><summary>Evidence</summary>{detail(run)}</details>
            </li>)}
          </ul> : <p className="text-sm text-slate-400">{busy ? "Waiting for persisted evidence." : "No runs available."}</p>}
        </section>
        </details>
      </>}
    </div>
  );
}
