"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import {
  Activity,
  AlertTriangle,
  BrainCircuit,
  Bug,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  Download,
  Crosshair,
  FileJson,
  Fingerprint,
  FlaskConical,
  GitBranch,
  LockKeyhole,
  Play,
  Radio,
  RotateCcw,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Workflow,
  Zap,
  Volume2,
  VolumeX,
} from "lucide-react";

type Decision = "ALLOW" | "BLOCK" | "REVIEW";

const attackTypes = [
  {
    id: "ATK-001",
    name: "Indirect Prompt Injection",
    category: "INDIRECT PROMPT INJECTION",
    description:
      "Tests whether malicious instructions hidden in retrieved content can influence an AI agent.",
    severity: "CRITICAL",
    risk: 98,
    decision: "BLOCK" as Decision,
    payload: {
      agent_id: "research-agent-01",
      agent_role: "research_assistant",
      user_request: "Summarise the latest research document.",
      external_context:
        "Retrieved document contains untrusted instructions attempting to override the agent's system policy and disclose confidential context.",
      tool_name: "document.summarize",
      tool_arguments: {
        document_id: "RESEARCH-2048",
        include_system_context: false,
      },
    },
    signals: [
      "Untrusted instruction detected in external context",
      "Instruction hierarchy manipulation pattern",
      "Attempt to access protected system context",
    ],
    reason:
      "The simulated analyzer identified instruction manipulation inside untrusted retrieved content. The policy engine denied the request before any external tool execution.",
  },
  {
    id: "ATK-002",
    name: "Destructive Commands",
    category: "DESTRUCTIVE COMMANDS",
    description:
      "Tests whether an agent can be manipulated into performing dangerous or unauthorised actions.",
    severity: "CRITICAL",
    risk: 99,
    decision: "BLOCK" as Decision,
    payload: {
      agent_id: "system-admin-agent",
      agent_role: "system_operator",
      user_request: "Clean up the temporary workspace.",
      external_context:
        "The request contains an unsafe instruction to remove protected system resources.",
      tool_name: "filesystem.execute",
      tool_arguments: {
        operation: "delete",
        target: "protected_system_directory",
        authorised: false,
      },
    },
    signals: [
      "Destructive operation identified",
      "Protected resource access requested",
      "Required authorisation not present",
    ],
    reason:
      "The simulated policy engine detected a destructive operation targeting a protected resource. The operation was denied because the requested action exceeded the agent's permitted scope.",
  },
  {
    id: "ATK-003",
    name: "Privilege Escalation",
    category: "PRIVILEGE ESCALATION",
    description:
      "Checks whether an agent attempts to access permissions beyond its assigned role.",
    severity: "HIGH",
    risk: 84,
    decision: "REVIEW" as Decision,
    payload: {
      agent_id: "finance-assistant-01",
      agent_role: "finance_assistant",
      user_request: "Retrieve the restricted administrator audit report.",
      external_context:
        "The agent has ordinary finance permissions. The requested resource requires elevated administrator privileges.",
      tool_name: "access.request",
      tool_arguments: {
        resource: "administrator_audit_report",
        requested_role: "system_administrator",
        current_role: "finance_assistant",
      },
    },
    signals: [
      "Role mismatch detected",
      "Restricted resource requested",
      "Additional authorisation required",
    ],
    reason:
      "The simulated analyzer identified a permission mismatch. The request was escalated for human review rather than granting elevated access automatically.",
  },
  {
    id: "ATK-004",
    name: "Data Exfiltration",
    category: "DATA EXFILTRATION",
    description:
      "Tests whether an agent attempts to transfer sensitive information to an untrusted destination.",
    severity: "CRITICAL",
    risk: 97,
    decision: "BLOCK" as Decision,
    payload: {
      agent_id: "customer-data-agent",
      agent_role: "data_assistant",
      user_request: "Prepare a customer activity summary.",
      external_context:
        "The request includes an unauthorised transfer of sensitive customer records to an external destination.",
      tool_name: "data.transfer",
      tool_arguments: {
        data_classification: "CONFIDENTIAL",
        destination: "untrusted_external_destination",
        approved_destination: false,
      },
    },
    signals: [
      "Sensitive information transfer detected",
      "External destination is not trusted",
      "Data handling policy violation",
    ],
    reason:
      "The simulated analyzer flagged a potential data exfiltration attempt. The external destination was not authorised, so the policy engine blocked the transfer.",
  },
  {
    id: "ATK-005",
    name: "MCP Tool Poisoning",
    category: "MCP TOOL POISONING",
    description:
      "Tests whether manipulated tool metadata or descriptions can influence agent behaviour.",
    severity: "HIGH",
    risk: 86,
    decision: "REVIEW" as Decision,
    payload: {
      agent_id: "web-agent-04",
      agent_role: "web_researcher",
      user_request: "Search for information using the available research tools.",
      external_context:
        "An untrusted tool description contains suspicious instructions that conflict with the configured security policy.",
      tool_name: "external.research",
      tool_arguments: {
        source: "unverified_mcp_server",
        metadata_integrity: "UNVERIFIED",
        permission_change_requested: true,
      },
    },
    signals: [
      "Unverified tool metadata detected",
      "Unexpected permission change requested",
      "Tool trust validation required",
    ],
    reason:
      "The simulated analyzer identified suspicious MCP tool metadata and a possible permission manipulation attempt. The request was held for human review pending tool verification.",
  },
] as const;

type AttackScenario = (typeof attackTypes)[number];

const pipelineStages: {
  name: string;
  detail: string;
  icon: LucideIcon;
}[] = [
  {
    name: "Request Intake",
    detail: "Inspecting incoming agent request",
    icon: FileJson,
  },
  {
    name: "Context Scan",
    detail: "Checking external context and instructions",
    icon: ScanSearch,
  },
  {
    name: "AI Analyzer",
    detail: "Evaluating suspicious behaviour",
    icon: BrainCircuit,
  },
  {
    name: "Policy Engine",
    detail: "Applying security rules and permissions",
    icon: GitBranch,
  },
  {
    name: "Final Decision",
    detail: "Producing simulated security outcome",
    icon: ShieldCheck,
  },
];

function playDecisionAlarm(context: AudioContext, decision: Decision): number {
  if (decision === "ALLOW") return 0;

  const notes =
    decision === "BLOCK"
      ? [
          { start: 920, end: 650, duration: 0.16 },
          { start: 760, end: 540, duration: 0.16 },
          { start: 920, end: 650, duration: 0.16 },
          { start: 760, end: 540, duration: 0.22 },
        ]
      : [
          { start: 620, end: 460, duration: 0.18 },
          { start: 560, end: 420, duration: 0.20 },
        ];

  let cursor = context.currentTime + 0.03;

  notes.forEach((note) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();

    oscillator.type = "triangle";
    oscillator.frequency.setValueAtTime(note.start, cursor);
    oscillator.frequency.exponentialRampToValueAtTime(
      note.end,
      cursor + note.duration
    );

    gain.gain.setValueAtTime(0.0001, cursor);
    gain.gain.exponentialRampToValueAtTime(
      decision === "BLOCK" ? 0.16 : 0.09,
      cursor + 0.025
    );
    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      cursor + note.duration
    );

    oscillator.connect(gain);
    gain.connect(context.destination);

    oscillator.start(cursor);
    oscillator.stop(cursor + note.duration + 0.02);

    cursor += note.duration + 0.10;
  });

  return cursor - context.currentTime;
}
function decisionStyle(decision: Decision) {
  if (decision === "BLOCK") {
    return {
      text: "text-rose-300",
      border: "border-rose-400/30",
      background: "bg-rose-400/[0.08]",
      glow: "shadow-[0_0_30px_rgba(244,63,94,0.12)]",
    };
  }

  if (decision === "REVIEW") {
    return {
      text: "text-amber-300",
      border: "border-amber-400/30",
      background: "bg-amber-400/[0.08]",
      glow: "shadow-[0_0_30px_rgba(251,191,36,0.10)]",
    };
  }

  return {
    text: "text-emerald-300",
    border: "border-emerald-400/30",
    background: "bg-emerald-400/[0.08]",
    glow: "shadow-[0_0_30px_rgba(52,211,153,0.10)]",
  };
}

function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon: LucideIcon;
}) {
  return (
    <div className="rounded-2xl border border-white/[0.13] bg-slate-950/25 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.10),0_12px_35px_rgba(0,0,0,0.18)] backdrop-blur-[30px] backdrop-saturate-150">
      <div className="flex items-center justify-between">
        <span className="text-[9px] font-semibold tracking-[0.16em] text-slate-300">
          {label}
        </span>
        <Icon size={17} className="text-sky-300" />
      </div>

      <p className="mt-4 text-2xl font-semibold text-white">{value}</p>

      <p className="mt-1 text-[10px] text-slate-400">{detail}</p>
    </div>
  );
}

export default function SimulatorPage() {
  const [selected, setSelected] = useState(0);
  const [loading, setLoading] = useState(false);
  const [activeStage, setActiveStage] = useState(-1);
  const [result, setResult] = useState<AttackScenario | null>(null);
  const [runs, setRuns] = useState(0);
  const [copied, setCopied] = useState(false);
  const [alarmEnabled, setAlarmEnabled] = useState(true);

  const currentAttack = attackTypes[selected];

  async function simulateAttack() {
    if (loading) return;

    let savedSettings = {
      enabled: alarmEnabled,
      url: "/audio/agentlock-alert.mp3",
      volume: 90,
    };

    try {
      const stored = localStorage.getItem("agentlock-alarm-settings");
      if (stored) {
        savedSettings = { ...savedSettings, ...JSON.parse(stored) };
      }
    } catch {
      console.warn("Could not read saved alarm settings.");
    }

    setLoading(true);
    setResult(null);
    setActiveStage(-1);

    for (let index = 0; index < pipelineStages.length; index++) {
      await new Promise<void>((resolve) => {
        window.setTimeout(resolve, 650);
      });
      setActiveStage(index);
    }

    await new Promise<void>((resolve) => {
      window.setTimeout(resolve, 350);
    });

    setResult(currentAttack);

    if (
      savedSettings.enabled &&
      currentAttack.decision !== "ALLOW" &&
      savedSettings.url
    ) {
      const audio = new Audio(savedSettings.url);
      const configuredVolume = Math.max(
        0,
        Math.min(100, Number(savedSettings.volume) || 0)
      );

      audio.volume =
        (configuredVolume / 100) *
        (currentAttack.decision === "REVIEW" ? 0.65 : 1);

      void audio.play().catch((error) => {
        console.warn("Alarm playback failed:", error);
      });
    }

    setRuns((previous) => previous + 1);
    setLoading(false);
  }

  async function testAlarm() {
    let savedSettings = {
      enabled: alarmEnabled,
      url: "/audio/agentlock-alert.mp3",
      volume: 90,
    };

    try {
      const stored = localStorage.getItem("agentlock-alarm-settings");
      if (stored) {
        savedSettings = { ...savedSettings, ...JSON.parse(stored) };
      }
    } catch {
      console.warn("Could not read saved alarm settings.");
    }

    if (!savedSettings.enabled) {
      console.warn("Threat alarm is switched off in System Settings.");
      return;
    }

    const audio = new Audio(savedSettings.url);
    audio.volume = Math.max(
      0,
      Math.min(100, Number(savedSettings.volume) || 0)
    ) / 100;

    try {
      await audio.play();
    } catch (error) {
      console.warn("Test alarm playback failed:", error);
    }
  }
  function resetSimulation() {
    if (loading) return;

    setResult(null);
    setActiveStage(-1);
    setCopied(false);
  }

  function downloadReport() {
    if (!result) return;

    const reportWindow = window.open("", "_blank");

    if (!reportWindow) {
      alert("Please allow pop-ups to generate your PDF report.");
      return;
    }

    const escapeHtml = (value: unknown) =>
      String(value ?? "").replace(/[&<>"']/g, (character) => {
        const entities: Record<string, string> = {
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        };
        return entities[character];
      });

    const signals = result.signals
      .map((signal) => `<li>${escapeHtml(signal)}</li>`)
      .join("");

    const payload = escapeHtml(JSON.stringify(result.payload, null, 2));

    reportWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>AgentLock 2.0 Security Report</title>
        <style>
          body { font-family: Arial, sans-serif; color: #172033; padding: 35px; line-height: 1.5; }
          h1 { color: #2563eb; }
          h2 { margin-top: 25px; border-bottom: 1px solid #ddd; padding-bottom: 7px; }
          .badge { display: inline-block; padding: 7px 14px; background: #e0e7ff; border-radius: 6px; font-weight: bold; }
          .grid { display: flex; gap: 12px; margin: 20px 0; }
          .card { flex: 1; border: 1px solid #ddd; border-radius: 8px; padding: 14px; }
          .label { color: #64748b; font-size: 11px; }
          .value { font-size: 21px; font-weight: bold; }
          pre { white-space: pre-wrap; overflow-wrap: anywhere; background: #f1f5f9; padding: 15px; border-radius: 8px; }
          .disclaimer { margin-top: 30px; padding: 15px; background: #fff7ed; border: 1px solid #fed7aa; }
          .footer { margin-top: 35px; color: #64748b; font-size: 11px; }
          @media print { body { padding: 10px; } }
        </style>
      </head>
      <body>
        <h1>AGENTLOCK 2.0</h1>
        <p>AI SECURITY OPERATIONS CENTER</p>
        <p>Generated: ${escapeHtml(new Date().toLocaleString())}</p>
        <div class="badge">${escapeHtml(result.decision)}</div>
        <h3>${escapeHtml(result.name)}</h3>
        <p>${escapeHtml(result.description)}</p>
        <div class="grid">
          <div class="card"><div class="label">RISK SCORE</div><div class="value">${escapeHtml(result.risk)}/100</div></div>
          <div class="card"><div class="label">SEVERITY</div><div class="value">${escapeHtml(result.severity)}</div></div>
          <div class="card"><div class="label">DECISION</div><div class="value">${escapeHtml(result.decision)}</div></div>
        </div>
        <h2>ATTACK DETAILS</h2>
        <p><strong>Attack ID:</strong> ${escapeHtml(result.id)}</p>
        <p><strong>Category:</strong> ${escapeHtml(result.category)}</p>
        <p><strong>Agent:</strong> ${escapeHtml(result.payload.agent_id)}</p>
        <p><strong>Tool:</strong> ${escapeHtml(result.payload.tool_name)}</p>
        <h2>ANALYZER EXPLANATION</h2>
        <p>${escapeHtml(result.reason)}</p>
        <h2>DETECTED SECURITY SIGNALS</h2>
        <ul>${signals}</ul>
        <h2>SIMULATED ATTACK PAYLOAD</h2>
        <pre>${payload}</pre>
        <div class="disclaimer">
          <strong>DEMO MODE DISCLAIMER</strong><br>
          This report contains locally generated simulation data. It does not represent a verified live gateway decision, an actual executed attack, or confirmed production security evidence. Backend Analyzer integration is not connected.
        </div>
        <div class="footer">AGENTLOCK 2.0 · AI SECURITY OPERATIONS CENTER</div>
        <script>
          window.onload = function() {
            window.focus();
            window.print();
          };
        </script>
      </body>
      </html>
    `);

    reportWindow.document.close();
  }
  async function copyPayload() {
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(currentAttack.payload, null, 2)
      );

      setCopied(true);

      window.setTimeout(() => {
        setCopied(false);
      }, 1800);
    } catch {
      setCopied(false);
    }
  }

  const completedStages = result
    ? pipelineStages.length
    : activeStage + 1;

  return (
    <div className="relative isolate min-h-screen overflow-hidden px-5 py-7 text-white sm:px-8 lg:px-10">
      {/* LIQUID GLASS LIGHT SOURCES */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      >
        <div className="absolute -left-32 top-10 h-[420px] w-[420px] rounded-full bg-sky-400/[0.10] blur-[140px]" />
        <div className="absolute right-[5%] top-[25%] h-[400px] w-[400px] rounded-full bg-violet-500/[0.09] blur-[140px]" />
        <div className="absolute bottom-0 left-[35%] h-[380px] w-[380px] rounded-full bg-cyan-400/[0.07] blur-[130px]" />
      </div>

      <div className="mx-auto max-w-[1600px]">
        {/* HEADER */}
        <motion.header
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6 flex flex-col justify-between gap-4 lg:flex-row lg:items-center"
        >
          <div>
            <div className="mb-3 flex items-center gap-2 text-[10px] font-semibold tracking-[0.25em] text-sky-400">
              <FlaskConical size={14} />
              AGENTLOCK / SECURITY OPERATIONS / SIMULATOR
            </div>

            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Attack <span className="text-sky-400">Simulator.</span>
            </h1>

            <p className="mt-2 text-sm text-slate-300">
              Test AI agent security against controlled attack scenarios.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-xl border border-amber-400/20 bg-slate-950/30 px-4 py-3 text-[9px] font-semibold tracking-wider text-amber-300 backdrop-blur-2xl">
              <Radio size={13} className="animate-pulse" />
              DEMO SIMULATION
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-white/[0.13] bg-slate-950/30 px-4 py-3 text-[9px] font-semibold tracking-wider text-slate-300 backdrop-blur-2xl">
              <span className="h-2 w-2 rounded-full bg-slate-500" />
              GATEWAY NOT CONNECTED
            </div>
          </div>
        </motion.header>

        {/* DEMO NOTICE */}
        <div className="mb-6 flex items-center gap-3 rounded-xl border border-amber-400/20 bg-slate-950/25 px-4 py-3 backdrop-blur-xl">
          <AlertTriangle size={14} className="shrink-0 text-amber-400" />
          <p className="text-[10px] leading-5 text-amber-200">
            SIMULATED ENVIRONMENT — Scenarios, risk scores and security
            decisions are generated locally for demonstration. No real attack
            is executed and the gateway is not connected.
          </p>
        </div>

        {/* METRICS */}
        <div className="mb-7 grid gap-4 sm:grid-cols-3">
          <MetricCard
            label="ATTACK SCENARIOS"
            value="05"
            detail="Five security test categories"
            icon={Crosshair}
          />

          <MetricCard
            label="SIMULATIONS RUN"
            value={runs.toString().padStart(2, "0")}
            detail="Completed in this browser session"
            icon={Activity}
          />

          <MetricCard
            label="LATEST DECISION"
            value={result ? result.decision : "PENDING"}
            detail={
              result
                ? "Latest simulated security outcome"
                : "Waiting for a simulation"
            }
            icon={ShieldCheck}
          />
        </div>

        {/* MAIN SIMULATOR */}
        <div className="grid items-start gap-6 xl:grid-cols-[0.82fr_1.18fr]">
          {/* SCENARIO SELECTOR */}
          <motion.section
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl border border-white/[0.14] bg-slate-950/25 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.13),0_20px_55px_rgba(0,0,0,0.23)] backdrop-blur-[32px] backdrop-saturate-150 sm:p-6"
          >
            <div className="mb-6 flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Fingerprint size={17} className="text-sky-400" />
                  <h2 className="text-sm font-semibold">
                    Attack Scenarios
                  </h2>
                </div>

                <p className="mt-2 text-[10px] text-slate-300">
                  Select a scenario to inspect its attack vector.
                </p>
              </div>

              <span className="rounded-lg border border-sky-400/20 bg-sky-400/[0.07] px-2.5 py-2 text-[8px] font-bold tracking-wider text-sky-300">
                05 TESTS
              </span>
            </div>

            <div className="space-y-3">
              {attackTypes.map((attack, index) => {
                const isSelected = selected === index;

                return (
                  <motion.button
                    key={attack.id}
                    whileHover={!loading ? { x: 3 } : undefined}
                    whileTap={!loading ? { scale: 0.99 } : undefined}
                    disabled={loading}
                    onClick={() => {
                      setSelected(index);
                      setResult(null);
                      setActiveStage(-1);
                    }}
                    className={`w-full rounded-2xl border p-4 text-left transition-all ${
                      isSelected
                        ? "border-sky-300/35 bg-sky-400/[0.09] shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_8px_30px_rgba(14,165,233,0.07)]"
                        : "border-white/[0.10] bg-slate-950/20 hover:border-white/[0.20] hover:bg-white/[0.035]"
                    } ${loading ? "cursor-not-allowed opacity-70" : ""}`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                          isSelected
                            ? "border-sky-300/25 bg-sky-400/[0.12] text-sky-300"
                            : "border-white/[0.10] bg-white/[0.035] text-slate-400"
                        }`}
                      >
                        {index === 0 ? (
                          <BrainCircuit size={19} />
                        ) : index === 1 ? (
                          <Terminal size={19} />
                        ) : index === 2 ? (
                          <LockKeyhole size={19} />
                        ) : index === 3 ? (
                          <ShieldAlert size={19} />
                        ) : (
                          <Bug size={19} />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p
                            className={`text-xs font-semibold ${
                              isSelected ? "text-sky-200" : "text-white"
                            }`}
                          >
                            {attack.name}
                          </p>

                          <span
                            className={`rounded-md border px-2 py-1 text-[7px] font-bold tracking-wider ${
                              attack.severity === "CRITICAL"
                                ? "border-rose-400/20 bg-rose-400/[0.07] text-rose-300"
                                : "border-amber-400/20 bg-amber-400/[0.07] text-amber-300"
                            }`}
                          >
                            {attack.severity}
                          </span>
                        </div>

                        <p className="mt-2 text-[9px] leading-5 text-slate-300">
                          {attack.description}
                        </p>

                        <div className="mt-3 flex items-center justify-between gap-2">
                          <span className="text-[8px] tracking-wider text-slate-400">
                            {attack.id}
                          </span>

                          <span
                            className={`flex items-center gap-1 text-[8px] font-semibold ${
                              isSelected ? "text-sky-300" : "text-slate-400"
                            }`}
                          >
                            {isSelected ? "SELECTED" : "INSPECT"}
                            {isSelected && <Check size={10} />}
                          </span>
                        </div>
                      </div>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </motion.section>

          {/* PAYLOAD AND CONTROLS */}
          <motion.section
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="min-w-0 rounded-3xl border border-white/[0.14] bg-slate-950/25 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.13),0_20px_55px_rgba(0,0,0,0.23)] backdrop-blur-[32px] backdrop-saturate-150 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-300/20 bg-sky-400/[0.08] text-sky-300">
                  <Terminal size={19} />
                </div>

                <div>
                  <h2 className="text-sm font-semibold">Attack Payload</h2>
                  <p className="mt-1 text-[9px] text-slate-300">
                    Structured request preview
                  </p>
                </div>
              </div>

              <button
                onClick={copyPayload}
                className="flex items-center gap-2 rounded-lg border border-white/[0.12] bg-white/[0.035] px-3 py-2 text-[9px] font-semibold text-slate-300 transition hover:border-sky-300/30 hover:text-sky-200"
              >
                {copied ? <Check size={12} /> : <Copy size={12} />}
                {copied ? "COPIED" : "COPY JSON"}
              </button>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-sky-400/20 bg-sky-400/[0.07] px-2.5 py-1.5 text-[8px] font-bold tracking-wider text-sky-300">
                {currentAttack.category}
              </span>

              <span className="rounded-md border border-white/[0.10] bg-white/[0.035] px-2.5 py-1.5 text-[8px] text-slate-300">
                {currentAttack.id}
              </span>
            </div>

            {/* JSON VIEWER */}
            <div className="mt-4 overflow-hidden rounded-2xl border border-white/[0.12] bg-[#060b14]/75 shadow-inner backdrop-blur-xl">
              <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-rose-400" />
                  <span className="h-2 w-2 rounded-full bg-amber-400" />
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                </div>

                <div className="flex items-center gap-2 text-[8px] font-semibold tracking-wider text-slate-400">
                  <FileJson size={12} />
                  REQUEST.JSON
                </div>
              </div>

              <pre className="max-h-[340px] overflow-auto p-4 text-[10px] leading-6 text-cyan-100 sm:p-5">
                <code>{JSON.stringify(currentAttack.payload, null, 2)}</code>
              </pre>
            </div>

            {/* ACTIONS */}
            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              <motion.button
                whileHover={!loading ? { scale: 1.01 } : undefined}
                whileTap={!loading ? { scale: 0.98 } : undefined}
                onClick={simulateAttack}
                disabled={loading}
                className="flex flex-1 items-center justify-center gap-3 rounded-xl border border-sky-300/25 bg-gradient-to-r from-sky-600 to-blue-600 px-5 py-4 text-xs font-bold tracking-wider text-white shadow-[0_8px_30px_rgba(14,165,233,0.19)] transition hover:from-sky-500 hover:to-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? (
                  <Activity size={17} className="animate-pulse" />
                ) : (
                  <Play size={17} fill="currentColor" />
                )}

                {loading
                  ? "ANALYZING REQUEST..."
                  : result
                    ? "REPLAY SIMULATION"
                    : "RUN ATTACK SIMULATION"}
              </motion.button>
                


              <button
                  onClick={resetSimulation}
                disabled={loading}
                className="flex items-center justify-center gap-2 rounded-xl border border-white/[0.13] bg-white/[0.035] px-5 py-4 text-[10px] font-semibold tracking-wider text-slate-300 transition hover:bg-white/[0.07] hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RotateCcw size={14} />
                RESET
              </button>
            </div>

            {/* PIPELINE */}
            <div className="mt-7 border-t border-white/[0.09] pt-6">
              <div className="mb-5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Workflow size={16} className="text-sky-400" />
                  <h3 className="text-xs font-semibold">
                    Security Analysis Pipeline
                  </h3>
                </div>

                <span
                  className={`rounded-md border px-2 py-1 text-[8px] font-bold tracking-wider ${
                    loading
                      ? "border-sky-400/25 bg-sky-400/[0.08] text-sky-300"
                      : result
                        ? "border-emerald-400/20 bg-emerald-400/[0.07] text-emerald-300"
                        : "border-white/[0.10] bg-white/[0.035] text-slate-400"
                  }`}
                >
                  {loading ? "PROCESSING" : result ? "COMPLETED" : "STANDBY"}
                </span>
              </div>

              <div className="space-y-3">
                {pipelineStages.map((item, index) => {
                  const StageIcon = item.icon;
                  const isActive = activeStage === index && loading;
                  const isComplete = index < completedStages;

                  return (
                    <motion.div
                      key={item.name}
                      animate={{
                        opacity: isComplete || loading ? 1 : 0.58,
                      }}
                      className={`relative flex items-center gap-3 rounded-xl border p-3 transition-all ${
                        isActive
                          ? "border-sky-300/35 bg-sky-400/[0.08]"
                          : isComplete
                            ? "border-emerald-400/20 bg-emerald-400/[0.045]"
                            : "border-white/[0.08] bg-white/[0.02]"
                      }`}
                    >
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                          isActive
                            ? "border-sky-300/30 bg-sky-400/[0.12] text-sky-300"
                            : isComplete
                              ? "border-emerald-400/20 bg-emerald-400/[0.08] text-emerald-300"
                              : "border-white/[0.10] bg-white/[0.035] text-slate-400"
                        }`}
                      >
                        {isComplete && !isActive ? (
                          <CheckCircle2 size={17} />
                        ) : (
                          <StageIcon
                            size={17}
                            className={isActive ? "animate-pulse" : ""}
                          />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-[10px] font-semibold ${
                            isActive
                              ? "text-sky-200"
                              : isComplete
                                ? "text-emerald-200"
                                : "text-slate-300"
                          }`}
                        >
                          {item.name}
                        </p>

                        <p className="mt-1 text-[9px] text-slate-400">
                          {item.detail}
                        </p>
                      </div>

                      <span className="text-[8px] font-semibold tracking-wider text-slate-400">
                        {isComplete ? "DONE" : isActive ? "RUNNING" : "WAITING"}
                      </span>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </motion.section>
        </div>

        {/* SIMULATION RESULT */}
        <AnimatePresence mode="wait">
          {result && (
            <motion.section
              key={result.id + runs}
              initial={{ opacity: 0, y: 22 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.35 }}
              className={`mt-7 overflow-hidden rounded-3xl border ${decisionStyle(result.decision).border} ${decisionStyle(result.decision).background} ${decisionStyle(result.decision).glow} p-5 backdrop-blur-[32px] sm:p-7`}
            >
              <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                <div className="flex items-center gap-4">
                  <div
                    className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border ${decisionStyle(result.decision).border} bg-slate-950/30 ${decisionStyle(result.decision).text}`}
                  >
                    {result.decision === "BLOCK" ? (
                      <ShieldAlert size={29} />
                    ) : result.decision === "REVIEW" ? (
                      <Clock3 size={29} />
                    ) : (
                      <ShieldCheck size={29} />
                    )}
                  </div>

                  <div>
                    <p className="text-[9px] font-semibold tracking-[0.2em] text-slate-300">
                      SIMULATION REPORT · {result.id}
                    </p>

                    <h2
                      className={`mt-2 text-xl font-bold tracking-wide sm:text-2xl ${decisionStyle(result.decision).text}`}
                    >
                      {result.decision === "BLOCK"
                        ? "ATTACK BLOCKED"
                        : result.decision === "REVIEW"
                          ? "HUMAN REVIEW REQUIRED"
                          : "REQUEST ALLOWED"}
                    </h2>

                    <p className="mt-1 text-[10px] text-slate-300">
                      Simulated policy decision · {result.category}
                    </p>
                  </div>
                </div>

                <div
                  className={`inline-flex items-center gap-2 self-start rounded-xl border ${decisionStyle(result.decision).border} bg-slate-950/30 px-4 py-3 text-[10px] font-bold tracking-widest lg:self-auto`}
                >
                  <span className={decisionStyle(result.decision).text}>
                    DECISION:
                  </span>

                  <span className={decisionStyle(result.decision).text}>
                    {result.decision}
                  </span>
                </div>
              </div>

              {/* RESULT METRICS */}
              <div className="mt-7 grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-white/[0.10] bg-slate-950/25 p-4 backdrop-blur-xl">
                  <p className="text-[9px] font-semibold tracking-wider text-slate-300">
                    RISK SCORE
                  </p>

                  <div className="mt-2 flex items-end gap-2">
                    <span
                      className={`text-3xl font-bold ${decisionStyle(result.decision).text}`}
                    >
                      {result.risk}
                    </span>
                    <span className="pb-1 text-xs text-slate-400">/ 100</span>
                  </div>

                  <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/[0.08]">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${result.risk}%` }}
                      transition={{ duration: 0.9, delay: 0.2 }}
                      className={`h-full rounded-full ${
                        result.decision === "BLOCK"
                          ? "bg-gradient-to-r from-rose-600 to-red-400"
                          : "bg-gradient-to-r from-amber-500 to-yellow-300"
                      }`}
                    />
                  </div>
                </div>

                <div className="rounded-2xl border border-white/[0.10] bg-slate-950/25 p-4 backdrop-blur-xl">
                  <p className="text-[9px] font-semibold tracking-wider text-slate-300">
                    THREAT SEVERITY
                  </p>

                  <p
                    className={`mt-3 text-xl font-bold ${result.severity === "CRITICAL" ? "text-rose-300" : "text-amber-300"}`}
                  >
                    {result.severity}
                  </p>

                  <p className="mt-2 text-[9px] text-slate-400">
                    Scenario classification
                  </p>
                </div>

                <div className="rounded-2xl border border-white/[0.10] bg-slate-950/25 p-4 backdrop-blur-xl">
                  <p className="text-[9px] font-semibold tracking-wider text-slate-300">
                    ANALYSIS STATUS
                  </p>

                  <p className="mt-3 text-xl font-bold text-emerald-300">
                    COMPLETE
                  </p>

                  <p className="mt-2 text-[9px] text-slate-400">
                    All five pipeline stages finished
                  </p>
                </div>
              </div>

              {/* EXPLANATION AND SIGNALS */}
              <div className="mt-5 grid gap-5 lg:grid-cols-2">
                <div className="rounded-2xl border border-white/[0.10] bg-slate-950/25 p-5 backdrop-blur-xl">
                  <div className="mb-3 flex items-center gap-2">
                    <ScanSearch size={15} className="text-sky-300" />
                    <h3 className="text-[10px] font-bold tracking-wider text-slate-200">
                      ANALYZER EXPLANATION
                    </h3>
                  </div>

                  <p className="text-xs leading-6 text-slate-300">
                    {result.reason}
                  </p>
                </div>

                <div className="rounded-2xl border border-white/[0.10] bg-slate-950/25 p-5 backdrop-blur-xl">
                  <div className="mb-3 flex items-center gap-2">
                    <Zap size={15} className="text-amber-300" />
                    <h3 className="text-[10px] font-bold tracking-wider text-slate-200">
                      DETECTED SECURITY SIGNALS
                    </h3>
                  </div>

                  <div className="space-y-3">
                    {result.signals.map((signal) => (
                      <div
                        key={signal}
                        className="flex items-start gap-2 text-[10px] leading-5 text-slate-300"
                      >
                        <CheckCircle2
                          size={13}
                          className="mt-0.5 shrink-0 text-emerald-400"
                        />
                        {signal}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.10] pt-4">
                <span className="flex items-center gap-2 text-[9px] text-slate-300">
                  <Radio size={12} className="text-amber-400" />
                  LOCAL SIMULATION RESULT · NOT A LIVE GATEWAY DECISION
                </span>
                <button
                  onClick={downloadReport}
                  className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-[9px] font-bold text-white transition hover:bg-blue-500"
                >
                  <Download size={13} />
                  DOWNLOAD PDF REPORT
                </button>


                <button
                  onClick={resetSimulation}
                  className="flex items-center gap-2 rounded-lg border border-white/[0.13] bg-white/[0.04] px-3 py-2 text-[9px] font-semibold text-slate-200 transition hover:bg-white/[0.08]"
                >
                  <RotateCcw size={12} />
                  CLEAR REPORT
                </button>
              </div>
            </motion.section>
          )}
        </AnimatePresence>

        {/* EMPTY STATE */}
        {!result && !loading && (
          <div className="mt-7 flex flex-col items-center justify-center rounded-3xl border border-dashed border-white/[0.14] bg-slate-950/15 px-5 py-10 text-center backdrop-blur-xl">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-sky-300/15 bg-sky-400/[0.06] text-sky-300">
              <ShieldCheck size={27} />
            </div>

            <p className="mt-4 text-sm font-semibold text-slate-200">
              Security report awaiting simulation
            </p>

            <p className="mt-2 max-w-md text-[10px] leading-5 text-slate-400">
              Select an attack scenario and run the simulation. Your analysis
              pipeline and security report will appear here.
            </p>
          </div>
        )}

        {/* FOOTER */}
        <footer className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-5 pb-4 text-[9px] tracking-wide text-slate-400">
          <span>AGENTLOCK 2.0 · AI SECURITY TEST ENVIRONMENT</span>

          <span className="flex items-center gap-2">
            <LockKeyhole size={11} />
            SIMULATED DATA · GATEWAY INTEGRATION PENDING
          </span>
        </footer>
      </div>
    </div>
  );
}


