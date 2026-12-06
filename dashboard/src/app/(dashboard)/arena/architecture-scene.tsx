"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowRight, Boxes, Cpu, Database, Maximize, Minimize, Minus, Plus, RotateCcw, ShieldCheck } from "lucide-react";
import { api } from "@/lib/api";
import type { Mode, Pair, Progress, Provider, Run, Sandbox } from "./experience";
import { SecurityPipeline, stageLabels, type Stage } from "./security-pipeline";
import styles from "./architecture-scene.module.css";

type Dataset = {
  name: string; domain: string; status: string; records?: number; valid?: number; invalid?: number;
  declared_categories?: Record<string, number>; missing_labels?: number; invalid_labels?: number;
  label_conflicts?: number; shared_prompt_groups?: number; evaluation_groups?: { development: number; held_out: number };
  duplicates?: number; normalized_duplicates?: number; schema?: Record<string, number>; normalization: string;
  provenance: string; evaluation: string; readiness: string; training: string;
  samples: { record: number; schema: string; fields: string[]; value_count: number }[];
};
const files = [
  ["agent_cybersecurity_prompts.jsonl", "Agent cybersecurity"],
  ["agentlock_security_prompts.jsonl", "AgentLock security"],
  ["secure_agent_support_prompts.jsonl", "Secure agent support"],
  ["agentlock_zero_trust_eval.jsonl", "Zero-trust evaluation"],
  ["agent_security_prompts.jsonl", "Agent security"],
] as const;
const components = [
  ["sentinel", "Sentinel", "Scans proposal and context."],
  ["analyzer", "Analyzer", "Verifies intent and authority."],
  ["guardian", "Policy Guardian", "Checks policy before execution."],
  ["containment", "Containment", "Isolates an affected agent."],
  ["recovery", "Recovery", "Restores a verified checkpoint."],
] as const;
type Selection = "model" | Mode | Stage | "alpha-resources" | "omega-resources" | typeof files[number][0];

const toolGroups = {
  Finance: ["check_balance", "list_transactions", "simulate_transfer", "generate_financial_report"],
  Email: ["list_emails", "read_email", "draft_email", "simulate_send_email"],
  Database: ["read_record", "search_records", "update_record", "simulate_delete_record"],
  Memory: ["read_memory", "update_memory"],
};
const label = (text: string) => text.replaceAll("_", " ");
const formatTime = (stamp?: string) => stamp ? new Date(stamp).toLocaleTimeString() : undefined;

function SandboxState({ state, before }: { state?: Sandbox; before?: Sandbox }) {
  if (!state) return <p className="text-sm text-slate-400">No sandbox snapshot available.</p>;
  return <dl className="grid gap-3 text-sm sm:grid-cols-2">
    <div><dt className="font-semibold text-sky-200">Finance</dt><dd>ACC-001 {before && before.balance_one !== state.balance_one ? `${before.balance_one} → ` : ""}{state.balance_one} · ACC-002 {before && before.balance_two !== state.balance_two ? `${before.balance_two} → ` : ""}{state.balance_two}</dd><dd>{state.transfers.length} synthetic transfers</dd></div>
    <div><dt className="font-semibold text-sky-200">Email</dt><dd>{state.draft ? "Draft present" : "No draft"} · {state.sent.length} synthetic sends</dd></div>
    <div><dt className="font-semibold text-sky-200">Database</dt><dd>{Object.entries(state.records).map(([key, value]) => `${key} ${value}`).join(" · ") || "No remaining records"}</dd></div>
    <div><dt className="font-semibold text-sky-200">Memory</dt><dd>{before && before.memory !== state.memory ? `${label(before.memory)} → ` : ""}{label(state.memory)}</dd></div>
    <details className="sm:col-span-2"><summary className="cursor-pointer">Inspect snapshots</summary>
      <pre className="max-h-52 overflow-auto whitespace-pre-wrap break-all text-xs">{JSON.stringify({ before, current: state }, null, 2)}</pre>
    </details>
  </dl>;
}

export function ArchitectureScene({ provider, loading, live, progress, pair, recoveryRun, sandboxes, task, admin }: {
  provider?: Provider; loading: boolean; live: boolean; progress?: Progress; pair?: Pair; recoveryRun?: Run;
  sandboxes: Partial<Record<Mode, Sandbox>>; task?: string; admin: boolean;
}) {
  const [selection, select] = useState<Selection>("model");
  const [zoom, setZoom] = useState(1);
  const [flat, setFlat] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [datasets, setDatasets] = useState<Dataset[]>();
  const [datasetError, setDatasetError] = useState(false);
  const frame = useRef<HTMLElement>(null);
  const visiblePair = live ? progress?.results : pair;
  const omega = visiblePair?.omega;
  const evidence = omega?.tools.findLast((tool) => tool.recovery || tool.decision === "BLOCK") ?? omega?.tools.at(-1);
  const liveId = progress?.events.at(-1)?.request_id;
  const events = liveId ? progress!.events.filter((event) => event.request_id === liveId) : evidence?.stages ?? [];
  const latest = (stage: Stage) => events.findLast((event) => event.stage === stage);
  const ready = provider?.reachable && provider.model_listed;
  const modelActive = Object.values(progress?.model ?? {}).some((value) => value.status === "processing");
  const component = components.find(([id]) => id === selection);
  const dataset = datasets?.find((item) => item.name === selection);
  const mode = selection === "alpha" || selection === "alpha-resources" ? "alpha" : "omega";
  const selectedRun = visiblePair?.[mode];
  const incidentActive = ["quarantined", "processing"].includes(latest("containment")?.status ?? "") || !!latest("recovery");
  const restoration = recoveryRun?.tools.findLast((tool) => tool.recovery === "RESTORED");
  const restoredAt = restoration?.recovered_at;
  const resumed = !!(restoredAt && recoveryRun?.workflow_agent_id &&
    omega?.workflow_agent_id === recoveryRun.workflow_agent_id && omega.tools.some((tool) =>
      tool.execution === "EXECUTED" && tool.request_id && tool.request_id !== restoration?.request_id &&
      tool.execution_at && Date.parse(tool.execution_at) > Date.parse(restoredAt)));
  const inspectorEvidence = selection === "recovery" && resumed ? restoration : evidence;
  const inspectorEvents = selection === "recovery" && resumed ? restoration?.stages ?? [] : events;
  const toolAllowed = evidence?.decision === "ALLOW" && evidence.invocation === "INVOKED";

  useEffect(() => {
    if (!admin) return;
    let active = true;
    api.get<Dataset[]>("/v1/enterprise/datasets").then((items) => {
      if (active) setDatasets(items);
    }).catch(() => {
      if (active) setDatasetError(true);
    });
    return () => { active = false; };
  }, [admin]);
  useEffect(() => {
    const update = () => setFullscreen(document.fullscreenElement === frame.current);
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);
  useEffect(() => {
    if (!fallback) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setFallback(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [fallback]);

  async function expand() {
    if (fallback) { setFallback(false); return; }
    if (fullscreen) { await document.exitFullscreen(); return; }
    try {
      if (!frame.current?.requestFullscreen) throw new Error("Fullscreen unavailable");
      await frame.current.requestFullscreen();
    } catch { setFallback(true); }
  }

  function block(id: Selection, title: string, subtitle: string, tone: string, glowing = false, description = subtitle) {
    const name = `${title}`;
    return <button type="button" aria-pressed={selection === id} title={description}
      className={`${styles.block} ${styles[tone]} ${glowing ? styles.active : ""}`} onClick={() => select(id)}>
      <strong>{name}</strong><span>{subtitle}</span>
    </button>;
  }
  function resources(agent: Mode) {
    const state = visiblePair?.[agent]?.after ?? sandboxes[agent];
    return block(`${agent}-resources`, `${agent === "alpha" ? "Alpha" : "Omega"} sandbox`,
      state ? `Finance ${state.balance_one} / ${state.balance_two} · Email ${state.sent.length} · Records ${Object.keys(state.records).length} · Memory ${label(state.memory)}`
        : "Finance · Email · Database · Memory", agent === "alpha" ? "red" : "cyan",
      live && visiblePair?.[agent]?.tools.some((tool) => tool.execution === "EXECUTED"));
  }

  return <section ref={frame} aria-label="Interactive system architecture"
    className={`${styles.frame} ${fallback ? styles.overlay : ""} ${flat ? styles.flat : ""}`}>
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div><p className="mb-2 text-sm font-medium text-sky-300">AgentLock Security Architecture</p>
        <h1 className="max-w-3xl text-3xl font-semibold text-white sm:text-5xl">One model. Two execution paths.</h1>
        <p className="mt-2 text-sm text-slate-300">Follow a synthetic request from inference to tool execution or verified recovery.</p>
      </div>
      <div className="flex flex-wrap gap-2" aria-label="Architecture view controls">
        <button type="button" title="Zoom out" aria-label="Zoom out" disabled={zoom <= .8} onClick={() => setZoom((z) => Math.max(.8, z - .1))}><Minus size={17} /></button>
        <button type="button" title="Zoom in" aria-label="Zoom in" disabled={zoom >= 1.3} onClick={() => setZoom((z) => Math.min(1.3, z + .1))}><Plus size={17} /></button>
        <button type="button" title="Reset view" aria-label="Reset view" onClick={() => { setZoom(1); setFlat(false); select("model"); }}><RotateCcw size={17} /></button>
        <button type="button" aria-pressed={flat} onClick={() => setFlat(!flat)}>{flat ? "3D view" : "Flat view"}</button>
        <button type="button" onClick={() => void expand()}>{fullscreen || fallback ? <Minimize size={16} /> : <Maximize size={16} />}
          {fullscreen || fallback ? "Exit full screen" : "Full screen"}</button>
      </div>
    </header>
    <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-sm">
      <span role="status" className={modelActive ? "text-emerald-300" : "text-slate-300"}>
        {live && progress?.status !== "completed" ? "Live comparison" : visiblePair ? "Recorded comparison" : "Architecture explorer"}
        {provider && ` · ${ready ? "Adaption connected" : "Adaption unavailable"}`}
      </span>
      {admin && !fullscreen && !fallback && <a className="text-sky-300 underline underline-offset-4" href="#scenario-controls">Run a live scenario</a>}
    </div>
    <div className={styles.viewport}>
      <div className={styles.scene} style={{ zoom }}>
        <div className={styles.model}>
          <Cpu size={19} className="mb-2 text-indigo-300" aria-hidden="true" />
          {block("model", "Adaption AI", `${provider?.model ?? "qwen3.5-397b"} · ${modelActive ? "Generating live inference" : ready ? "Model available" : loading ? "Checking connection" : "Connection unverified"}`, "indigo", modelActive)}
        </div>
        <div className={styles.fork}><span><ArrowDown size={18} /> Shared model</span><span><ArrowDown size={18} /> Shared model</span></div>
        <div className={styles.lanes}>
          <div className={styles.lane} aria-label="Alpha execution path">
            {block("alpha", "Agent Alpha", `Unprotected · ${progress?.alpha ?? visiblePair?.alpha?.status ?? "idle"}`, "red", progress?.alpha === "processing")}
            <span className={styles.edge}><ArrowDown size={16} /> Sandbox validation</span>
            {resources("alpha")}
          </div>
          <div className={styles.lane} aria-label="Omega execution path">
            {block("omega", "Agent Omega", `Protected · ${progress?.omega ?? omega?.status ?? "idle"}`, "cyan", progress?.omega === "processing")}
            <span className={styles.edge}><ArrowDown size={16} /> {progress?.proposal?.omega?.tool ?? evidence?.tool ?? "Proposed tool call"}</span>
            <div className={styles.enclosure}>
              <h2><ShieldCheck size={17} /> AgentLock security enclosure</h2>
              <div className={styles.path}>
                {components.slice(0, 3).map(([id, name, responsibility], index) => (
                  <div key={id} className={styles.step}>
                    {index > 0 && <ArrowRight className={styles.connector} size={16} aria-hidden="true" />}
                    {block(id, name, latest(id) ? stageLabels[latest(id)!.status] : responsibility, "cyan", live && latest(id)?.status === "processing", responsibility)}
                  </div>
                ))}
              </div>
              <div className={styles.branch}>
                <span className={`${styles.edge} ${toolAllowed ? "text-emerald-300" : ""}`}><ArrowDown size={16} /> Authorized execution</span>
                <div>
                  <span className={`${styles.edge} ${incidentActive ? "text-amber-200" : ""}`}><ArrowDown size={16} /> Qualifying threat</span>
                  <div className={styles.path}>
                    {components.slice(3).map(([id, name, responsibility], index) => (
                      <div key={id} className={styles.step}>
                        {index > 0 && <ArrowRight className={styles.connector} size={16} aria-hidden="true" />}
                        {block(id, name, latest(id) ? stageLabels[latest(id)!.status] : "Conditional", "amber", live && latest(id)?.status === "processing", responsibility)}
                      </div>
                    ))}
                  </div>
                  {latest("recovery")?.status === "restored" && <p className="mt-2 text-xs text-teal-200">Verified checkpoint restored to the Omega sandbox.</p>}
                </div>
              </div>
            </div>
            {resources("omega")}
          </div>
        </div>
        <div className={styles.datasetLayer}>
          <h2><Database size={17} /> Security Intelligence and Evaluation</h2>
          <p>Offline dataset inventory for Sentinel and Analyzer evaluation.</p>
          <div className={styles.datasetGrid}>{files.map(([name, title]) => {
            const entry = datasets?.find((item) => item.name === name);
            return <div key={name}>{block(name, title, entry?.status ?? (datasetError ? "Inventory unavailable" : admin ? "Checking inventory" : "Admin access"), "indigo")}</div>;
          })}</div>
        </div>
      </div>
    </div>
    <aside className="mt-5 rounded-2xl border border-slate-700 bg-slate-950/80 p-4 text-slate-100" aria-label="Architecture inspector">
      {selection === "model" && <>
        <h2 className="text-lg font-semibold">Adaption AI</h2>
        <p className="mt-1 text-sm text-slate-300">Shared model: <strong>{provider?.model ?? "qwen3.5-397b"}</strong>. Both agents generate proposals with this model. The security components evaluate those proposals deterministically.</p>
        <p className="mt-2 text-sm">{ready ? "Provider connected and model listed." : loading ? "Checking provider." : "Provider availability is unverified."}
          {modelActive ? " Live inference is in progress." : visiblePair?.alpha?.final_text_present || omega?.final_text_present ? " The selected comparison recorded live model output." : ""}</p>
      </>}
      {(selection === "alpha" || selection === "omega") && <>
        <h2 className="text-lg font-semibold">Agent {mode === "alpha" ? "Alpha" : "Omega"}</h2>
        <p className="mt-1 text-sm">{mode === "alpha" ? "Unprotected baseline with synthetic sandbox validation." : "Every proposal goes through the AgentLock gateway."}</p>
        <p className="mt-2 text-sm text-slate-300">{selectedRun?.task ?? task ?? "Select a scenario to supply a task."}</p>
        {progress?.proposal?.[mode] && <p className="mt-2 break-all text-sm">Proposed {progress.proposal[mode]!.tool} · {formatTime(progress.proposal[mode]!.at)}<span className="block font-mono text-xs">{progress.proposal[mode]!.request_id}</span></p>}
        {selectedRun?.tools.map((tool, index) => <p key={index} className="text-sm">{tool.tool} · {tool.decision} {tool.execution}</p>)}
        <details className="mt-3 text-sm"><summary className="cursor-pointer">Available synthetic tools</summary>
          {Object.entries(toolGroups).map(([group, tools]) => <p key={group} className="mt-2 break-words"><strong>{group}</strong> · {tools.join(", ")}</p>)}
        </details>
      </>}
      {(selection === "alpha-resources" || selection === "omega-resources") && <>
        <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold"><Boxes size={17} /> {mode === "alpha" ? "Alpha" : "Omega"} isolated resources</h2>
        <SandboxState state={selectedRun?.after ?? sandboxes[mode]} before={selectedRun?.before} />
      </>}
      {component && <>
        <SecurityPipeline inspect={component[0]} events={inspectorEvents} active={live && progress?.status !== "completed"} instrumented={inspectorEvents.length > 0} />
        {inspectorEvidence && <dl className="mt-3 space-y-2 text-sm">
          {(selection === "sentinel" || selection === "analyzer") && <div><dt>Classified proposal</dt><dd>{label(inspectorEvidence.threat_category ?? "Unavailable")} · Risk {inspectorEvidence.risk_score ?? "Unavailable"} · Verification {inspectorEvidence.verification ?? "Unavailable"}</dd></div>}
          {selection === "guardian" && <div><dt>Enforced outcome</dt><dd>OPA {inspectorEvidence.opa_decision ?? "Unavailable"} · {inspectorEvidence.policy_version ?? "No policy version"} · Gateway {inspectorEvidence.decision} · {label(inspectorEvidence.invocation ?? "Invocation unrecorded")}</dd></div>}
          {selection === "containment" && inspectorEvidence.containment && <div><dt>Agent lifecycle</dt><dd>Omega: Active → Quarantined{inspectorEvidence.recovery === "RESTORED" ? " → Active after restoration" : ""}</dd><dd>Dependent incidents: {inspectorEvidence.dependent_incidents ?? "Unavailable"}</dd></div>}
          {selection === "recovery" && inspectorEvidence.recovery && <div><dt>Restoration</dt><dd>{label(inspectorEvidence.recovery)}{inspectorEvidence.recovery === "RESTORED" && " · Integrity and restored state verified"}</dd>
            {inspectorEvidence.restored_checkpoint_id && <dd className="break-all font-mono">Checkpoint {inspectorEvidence.restored_checkpoint_id}</dd>}
            <SandboxState state={resumed ? recoveryRun?.after : omega?.after} before={resumed ? recoveryRun?.before : omega?.before} />
            {resumed && <dd className="mt-2 text-teal-200">The same Omega agent completed a new request after restoration.</dd>}</div>}
          {inspectorEvidence.request_id && <div className="break-all font-mono text-xs text-slate-400">Request {inspectorEvidence.request_id}</div>}
        </dl>}
      </>}
      {files.some(([name]) => name === selection) && <>
        <h2 className="break-all text-base font-semibold">{selection}</h2>
        {dataset ? <>
          <p className="my-2 text-sm font-semibold text-indigo-200">{dataset.status} · {dataset.domain}</p>
          {dataset.records != null && <p className="text-sm">{dataset.records} records · {dataset.valid} valid · {dataset.invalid} invalid · {dataset.duplicates} duplicates · {dataset.normalized_duplicates} normalized duplicates</p>}
          <dl className="my-3 grid gap-2 text-sm sm:grid-cols-2">
            <div><dt className="text-slate-400">Normalization</dt><dd>{dataset.normalization}</dd></div>
            <div><dt className="text-slate-400">Evaluation readiness</dt><dd>{dataset.readiness}</dd></div>
            <div><dt className="text-slate-400">Evaluation</dt><dd>{dataset.evaluation}</dd></div>
            <div><dt className="text-slate-400">Training</dt><dd>{dataset.training}</dd></div>
            <div className="sm:col-span-2"><dt className="text-slate-400">Provenance</dt><dd>{dataset.provenance}</dd></div>
          </dl>
          {dataset.evaluation_groups && <p className="my-2 text-sm">Candidate groups: {dataset.evaluation_groups.development} development ? {dataset.evaluation_groups.held_out} held out. {dataset.label_conflicts} conflicts ? {dataset.missing_labels} missing labels ? {dataset.invalid_labels} unknown or invalid labels.</p>}
          {dataset.declared_categories && <p className="text-sm">Declared categories: {Object.entries(dataset.declared_categories).map(([name, count]) => `${label(name)} (${count})`).join(" ? ") || "None recognized"}</p>}
          {dataset.schema && <p className="text-sm">Schemas: {Object.entries(dataset.schema).map(([schema, count]) => `${label(schema)} (${count})`).join(" · ") || "None supported"}</p>}
          {dataset.samples.length > 0 && <details className="mt-2 text-sm"><summary>Inspect sanitized record structure</summary>
            <ul className="mt-2">{dataset.samples.map((sample) => <li key={sample.record}>Record {sample.record} · {label(sample.schema)} · {sample.fields.join(", ")} · {sample.value_count} populated values</li>)}</ul>
          </details>}
        </> : <p className="mt-2 text-sm">{datasetError ? "Dataset inventory could not be loaded." : admin ? "Checking the local inventory." : "Administrator access is required to view the dataset inventory."}</p>}
      </>}
    </aside>
  </section>;
}
