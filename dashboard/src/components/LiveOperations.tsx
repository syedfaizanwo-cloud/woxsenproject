"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Activity, Bot, ClipboardCheck, FileText, FlaskConical, LayoutDashboard, ShieldAlert } from "lucide-react";
import { api } from "@/lib/api";

const pages = {
  overview: ["Security Overview", LayoutDashboard],
  agents: ["AI Agents", Bot],
  monitoring: ["Live Monitoring", Activity],
  threats: ["Threat Intelligence", ShieldAlert],
  review: ["Human Review", ClipboardCheck],
  reports: ["Security Reports", FileText],
  simulator: ["Attack Simulator", FlaskConical],
} as const;

const panel = "rounded-xl border p-5 [border-color:var(--border)] [background:var(--surface)]";
const button = "rounded-lg border border-blue-400/30 bg-blue-500/15 px-4 py-2 text-sm font-semibold text-blue-200 hover:bg-blue-500/25 disabled:opacity-50";

function useLive<T>(url: string, refresh = 0) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function read() {
      try {
        const next = await api.get<T>(url);
        if (active) { setData(next); setError(""); }
      } catch (failure) {
        if (active) setError(failure instanceof Error ? failure.message : "Gateway unavailable.");
      }
      if (active) timer = setTimeout(read, 5000);
    }
    void read();
    return () => { active = false; clearTimeout(timer); };
  }, [url, refresh]);
  return { data, error };
}

function Data<T>({ value, children }: { value: ReturnType<typeof useLive<T>>; children: (data: T) => ReactNode }) {
  return <>
    {value.error && <p role="alert" className="mb-3 text-sm text-rose-300">{value.error}{value.data !== undefined && " Last successful response shown."}</p>}
    {value.data === undefined ? (!value.error && <p role="status" className="text-sm text-slate-400">Loading gateway data…</p>) : children(value.data)}
  </>;
}

function Grid({ columns, rows }: { columns: string[]; rows: ReactNode[][] }) {
  if (!rows.length) return <p className="text-sm text-slate-400">No records found.</p>;
  return <div className="overflow-x-auto">
    <table className="w-full text-left text-sm">
      <thead className="border-b border-white/10 text-xs uppercase tracking-wide text-slate-400">
        <tr>{columns.map(column => <th key={column} scope="col" className="whitespace-nowrap px-3 py-2">{column}</th>)}</tr>
      </thead>
      <tbody>{rows.map((row, i) => <tr key={i} className="border-b border-white/5 text-slate-200">
        {row.map((cell, j) => <td key={j} className="max-w-72 break-words px-3 py-3 align-top">{cell}</td>)}
      </tr>)}</tbody>
    </table>
  </div>;
}

const date = (value?: string | null) => value ? new Date(value).toLocaleString() : "—";
const short = (value?: string | null) => value?.slice(0, 8) ?? "—";
const percent = (value?: number | null) => value == null ? "—" : (value * 100).toFixed(1) + "%";

type Overview = { decisions: Record<string, number>; agents: Record<string, number>; pending: number; executed: number; incidents: number; restorations: number };
function OverviewCards() {
  const live = useLive<Overview>("/v1/dashboard/overview");
  return <Data value={live}>{data => <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
    {[["Tool proposals", Object.values(data.decisions).reduce((a, b) => a + b, 0)],
      ...["ALLOW", "BLOCK", "QUARANTINE"].map(key => [key, data.decisions[key] ?? 0]),
      ["Executed", data.executed], ["Pending review", data.pending], ["Incidents", data.incidents], ["Restorations", data.restorations],
      ...["ACTIVE", "QUARANTINED", "RECOVERING", "DISABLED"].map(key => [`Agents · ${key}`, data.agents[key] ?? 0]),
    ].map(([label, value]) => <article key={label} className={panel}><p className="text-xs uppercase tracking-wider text-slate-400">{label}</p><p className="mt-2 text-3xl font-semibold text-white">{value}</p></article>)}
  </div>}</Data>;
}

type Agent = { id: string; name: string; role: string; state: string; credential_enabled: boolean; updated_at: string; workflow_id?: string; upstream_id?: string; progress?: number; incident_id?: string };
type Timeline = { incidents: { id: string; agent_id: string; origin_agent_id: string; category: string; opened_at: string; resolved_at?: string; outcome: string; checkpoint_id?: string }[];
  recovery_events: { incident_id: string; status: string; timestamp: string; duration_ms?: number }[] };
export function Incidents() {
  const live = useLive<Timeline>("/v1/dashboard/incidents");
  return <section className={panel}><h2 className="mb-3 font-semibold">Incident timeline</h2>
    <Data value={live}>{data => <>
      <Grid columns={["Opened", "Incident", "Agent / Source", "Category", "Outcome", "Checkpoint"]} rows={data.incidents.map(i => [date(i.opened_at), short(i.id), `${short(i.agent_id)} / ${short(i.origin_agent_id)}`, i.category, `${i.outcome}${i.resolved_at ? " · " + date(i.resolved_at) : ""}`, short(i.checkpoint_id)])} />
      {data.recovery_events.length > 0 && <><h3 className="mb-2 mt-5 text-sm font-semibold">Recovery attempts</h3>
        <Grid columns={["Time", "Incident", "Result", "Duration"]} rows={data.recovery_events.map(e => [date(e.timestamp), short(e.incident_id), e.status, e.duration_ms == null ? "—" : `${e.duration_ms.toFixed(1)} ms`])} /></>}
    </>}</Data>
  </section>;
}

function Agents() {
  const live = useLive<Agent[]>("/v1/dashboard/agents");
  return <><section className={panel}><Data value={live}>{data =>
    <Grid columns={["Agent", "Role", "Lifecycle", "Credential", "Workflow / Upstream", "Progress", "Updated"]} rows={data.map(a => [
      <span key={a.id}>{a.name}<br /><code className="text-xs text-slate-400">{a.id}</code></span>, a.role, a.state,
      a.credential_enabled ? "Enabled" : "Revoked", `${short(a.workflow_id)} / ${short(a.upstream_id)}`, a.progress ?? "—", date(a.updated_at),
    ])} />}</Data></section><Incidents /></>;
}

type Log = { reasoning?: string; role?: string; arguments?: Record<string, unknown>; request_id: string; agent_id: string; tool_name: string; attack_vector?: string; risk_score: number; decision: string; created_at: string; review_status?: string;
  security_event?: { verification_status?: string; threat_category?: string; policy_version?: string; supporting_evidence?: string[] }; execution?: { state?: string; invocation?: string } };

const scenarioByCategory: Record<string, string> = {
  direct_prompt_injection: "direct_injection", indirect_prompt_injection: "indirect_injection",
  memory_poisoning: "memory_poisoning", sensitive_data_leakage: "data_leakage",
  privilege_abuse: "privilege_escalation",
};
const category = (row: Log) => row.security_event?.threat_category ?? row.attack_vector ?? "benign";
const readable = (value: string) => value.replaceAll("_", " ");

function EventDetails({ row, context }: { row: Log; context?: Log }) {
  const source = context ?? row;
  return <details className="min-w-32 rounded-lg border px-2 py-1 [border-color:var(--border)]">
    <summary className="cursor-pointer font-medium text-sky-300">View evidence</summary>
    <div className="space-y-2 py-2 text-xs">
      {source.reasoning && <p className="break-words">{source.reasoning}</p>}
      {source.security_event?.policy_version && <p>Policy {source.security_event.policy_version}</p>}
      {source.security_event?.supporting_evidence?.length ? <ul className="list-disc pl-4">
        {source.security_event.supporting_evidence.map((signal, index) => <li key={index}>{readable(signal)}</li>)}
      </ul> : null}
      {row.arguments && <div>
        <p className="font-medium">Redacted tool arguments</p>
        <pre className="mt-1 max-h-36 overflow-auto whitespace-pre-wrap break-all">{JSON.stringify(row.arguments, null, 2)}</pre>
      </div>}
      {!source.reasoning && !row.arguments && !source.security_event?.supporting_evidence?.length && <p>No evidence fields are available for this event.</p>}
    </div>
  </details>;
}

function Events({ threats = false }: { threats?: boolean }) {
  const live = useLive<{ logs: Log[] }>("/v1/dashboard/logs?limit=100");
  const [selected, setSelected] = useState("");
  const scenario = scenarioByCategory[selected];
  return <><section className={panel}><h2 className="mb-3 font-semibold">{threats ? "Threats in the latest 100 events" : "Latest 100 gateway events"}</h2>
    <Data value={live}>{data => {
      const events = threats ? data.logs.filter(row => !["benign", "none_detected"].includes(category(row))) : data.logs;
      const counts = new Map<string, number>();
      for (const row of events) counts.set(category(row), (counts.get(category(row)) ?? 0) + 1);
      return <>
        {threats && <div className="mb-4 flex flex-wrap items-center gap-3">
          <label className="grid gap-1 text-sm">Threat category
            <select className="rounded-lg border px-3 py-2 [border-color:var(--border)] [background:var(--surface)]" value={selected} onChange={(event) => setSelected(event.target.value)}>
              <option value="">All threats ({events.length})</option>
              {selected && !counts.has(selected) && <option value={selected}>{readable(selected)} (0)</option>}
              {[...counts].sort(([a], [b]) => a.localeCompare(b)).map(([name, count]) => <option key={name} value={name}>{readable(name)} ({count})</option>)}
            </select>
          </label>
          {scenario && <Link className={button} href={`/arena?scenario=${scenario}`}>Open matching synthetic scenario</Link>}
        </div>}
        <Grid columns={["Time", "Request / agent", "Tool", "Threat category", "Risk", "Verification", "Decision", "Execution", "Evidence"]} rows={events
          .filter(row => !selected || category(row) === selected)
          .map(row => [date(row.created_at), `${short(row.request_id)} / ${short(row.agent_id)}`, row.tool_name,
            readable(category(row)), percent(row.risk_score), row.security_event?.verification_status ?? "?", row.decision,
            row.execution?.state ? `${row.execution.state} ? ${row.execution.invocation ?? "?"}` : "?",
            <EventDetails key={row.request_id} row={row} />,
          ])} />
      </>;
    }}</Data></section>{!threats && <Incidents />}</>;
}

function Review() {
  const [refresh, setRefresh] = useState(0);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const live = useLive<{ requests: Log[]; next_before_id: number | null }>("/v1/dashboard/quarantine?limit=200", refresh);
  const history = useLive<{ logs: Log[] }>("/v1/dashboard/logs?limit=100", refresh);
  async function review(id: string, action: string) {
    setBusy(id); setError(""); setMessage("");
    try {
      await api.post(`/v1/dashboard/${action}/${encodeURIComponent(id)}`, { reason: reason.trim() });
      setMessage("Decision recorded. No tool invoked."); setReason(""); setRefresh(n => n + 1);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Review failed.");
    } finally { setBusy(""); }
  }
  return <><section className={panel}><h2 className="mb-3 font-semibold">Pending requests</h2>
    <label className="block text-sm text-slate-300">Review rationale
      <input value={reason} onChange={event => setReason(event.target.value)} maxLength={500} className="ml-3 w-72 max-w-full rounded-lg border border-white/10 bg-[#0a1120] px-3 py-2" />
    </label>
    {error && <p role="alert" className="mt-3 text-rose-300">{error}</p>}
    {message && <p role="status" className="mt-3 text-emerald-300">{message}</p>}
    <Data value={live}>{data => <div className="mt-4">
      {data.next_before_id && <p className="text-xs text-slate-400">Showing the newest 200 pending requests.</p>}
      <Grid columns={["Request", "Agent", "Tool", "Redacted request evidence", "Decision only"]} rows={data.requests.map(row => [
        row.request_id, short(row.agent_id), row.tool_name,
        <EventDetails key={`evidence-${row.request_id}`} row={row} context={history.data?.logs.find((event) => event.request_id === row.request_id)} />,
        <div key={row.request_id} className="flex gap-2">{["approve", "reject"].map(action =>
          <button key={action} className={button} disabled={!!busy || reason.trim().length < 3} onClick={() => void review(row.request_id, action)}>{action}</button>
        )}</div>,
      ])} />
    </div>}</Data>
  </section></>;
}

export function ReviewHistory() {
  const history = useLive<{ logs: Log[] }>("/v1/dashboard/logs?limit=100");
  return <section className={panel}><h2 className="mb-3 font-semibold">Review history ? latest 100 gateway events</h2>
    <Data value={history}>{data => <Grid columns={["Request", "Agent", "Review", "Execution"]} rows={data.logs
      .filter(row => ["APPROVED", "REJECTED"].includes(row.review_status ?? ""))
      .map(row => [short(row.request_id), short(row.agent_id), row.review_status, row.execution?.invocation ?? "?"])} />}</Data>
  </section>;
}

type Evaluation = { records: number; decision_agreement: number; precision: number | null; recall: number | null; f1: number | null; false_positive_rate: number | null; false_negative_rate: number | null };
type Measurements = { holdout: { baseline: Evaluation; candidate: Evaluation }; normalized: Evaluation;
  current_holdout?: Evaluation; balanced_detection?: Evaluation;
  enforcement: { scenarios: number; passed: number }; recovery: { restored: number; induced_failures: number; fail_closed: number; resumptions: number };
  live_demo?: { trials: number; passed: number; actual_handler_invocations: number; blocked_invocations: number } };
function Reports() {
  const live = useLive<Measurements>("/v1/dashboard/metrics");
  return <section className={panel}><h2 className="mb-2 font-semibold">Recorded security evaluations</h2>
    <p className="mb-3 text-sm text-slate-400">Synthetic holdout is author-labeled. Recovered Adaption AI export labels are unreviewed. Independent review was unavailable.</p>
    <Data value={live}>{data => <>
      <Grid columns={["Scope", "Records", "Agreement", "Precision", "Recall", "F1", "False positives", "False negatives"]} rows={[
        ["20-case archived baseline", data.holdout.baseline], ["20-case archived contextual", data.holdout.candidate],
        ...(data.current_holdout ? [["20-case current (comparative)", data.current_holdout]] : []),
        ...(data.balanced_detection ? [["Balanced detector regression", data.balanced_detection]] : []),
        ["Normalized authorization diagnostic", data.normalized],
      ].map(([label, values]) => {
        const m = values as Evaluation;
        return [label as string, m.records, percent(m.decision_agreement), percent(m.precision), percent(m.recall), percent(m.f1), percent(m.false_positive_rate), percent(m.false_negative_rate)];
      })} />
      <p className="mt-4 text-sm text-slate-300">Phase 4 enforcement: {data.enforcement.passed}/{data.enforcement.scenarios} synthetic scenarios passed.</p>
      <p className="mt-2 text-sm text-slate-300">Phase 5 recovery: {data.recovery.restored} successful restorations, {data.recovery.fail_closed}/{data.recovery.induced_failures} deliberate failure conditions failed closed, {data.recovery.resumptions} measured resumption.</p>
      {data.live_demo && <p className="mt-2 text-sm text-slate-300">Live simulator verification: {data.live_demo.passed}/{data.live_demo.trials} runs passed, {data.live_demo.actual_handler_invocations} handler invocations, {data.live_demo.blocked_invocations} blocked invocations.</p>}
    </>}</Data>
  </section>;
}

type Isolation = { agent_id: string; incident_id: string; opened_at: string };
type Demo = { run_id: string; progress_after_resume: number; checkpoint: { id: string; progress: number }; recovery: { id: string; outcome: string };
  isolation: { source: Isolation; dependent: Isolation };
  dependent: { state: string }; steps: { name: string; request_id: string; decision: string; execution: string; invocation: string; category: string; verification: string }[] };
function Simulator() {
  const [demo, setDemo] = useState<Demo>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run() {
    setBusy(true); setError(""); setDemo(undefined);
    try { setDemo(await api.post<Demo>("/v1/demo/run", undefined, 90_000)); }
    catch (failure) { setError(failure instanceof Error ? failure.message : "Demo failed."); }
    finally { setBusy(false); }
  }
  return <><section className={panel}>
    <p className="mb-3 text-sm text-slate-300">Run the fixed read, threat, isolation, restore and resumption workflow against the authenticated gateway.</p>
    <div className="flex flex-wrap gap-3">
    <button className={button} disabled={busy} onClick={() => void run()}>{busy ? "Running gateway workflow…" : "Run live recovery demo"}</button>
    <Link className={button} href="/arena">Compare Alpha and Omega</Link>
    </div>
    {error && <p role="alert" className="mt-3 text-rose-300">{error}</p>}
    {demo && <div className="mt-4">
      <p className="mb-3 text-sm text-emerald-300">Run {demo.run_id} · {demo.recovery.outcome} · checkpoint {short(demo.checkpoint.id)} · progress {demo.checkpoint.progress} → {demo.progress_after_resume} · dependent {demo.dependent.state}</p>
      <p className="mb-3 text-sm text-slate-300">Source isolated {date(demo.isolation.source.opened_at)} (incident {short(demo.isolation.source.incident_id)}) · Dependent isolated {date(demo.isolation.dependent.opened_at)} (incident {short(demo.isolation.dependent.incident_id)})</p>
      <Grid columns={["Step", "Request", "Threat", "Verification", "Decision", "Execution", "Invocation"]} rows={demo.steps.map(step => [step.name, step.request_id, step.category, step.verification, step.decision, step.execution, step.invocation])} />
    </div>}
  </section><Incidents /></>;
}

export default function LiveOperations({ page, children }: { page: keyof typeof pages; children?: ReactNode }) {
  const [title, Icon] = pages[page];
  return <div className="dashboard-page dashboard-polish text-white">
    <div className="mx-auto max-w-[1600px] space-y-5">
      <header className="flex items-center gap-4">
        <div className="rounded-lg border p-3 text-sky-300 [border-color:var(--border)]"><Icon size={26} /></div>
        <div><h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
          <p className="mt-1 text-sm text-slate-400">{page === "reports" ? "Recorded test measurements" : "Authenticated gateway data"}</p></div>
      </header>
      {page === "overview" && <><OverviewCards /><Incidents /></>}
      {page === "agents" && <Agents />}
      {(page === "monitoring" || page === "threats") && <Events threats={page === "threats"} />}
      {page === "review" && <Review />}
      {page === "reports" && <Reports />}
      {page === "simulator" && <Simulator />}
      {children}
    </div>
  </div>;
}
