import { Info } from "lucide-react";

const metricExplanations: Record<string, string> = {
  "TOOL CALLS MONITORED":
    "Counts the tool-call examples represented in this dashboard. The 1,284 figure is fixed demo data, not a live request total.",
  "ATTACKS DETECTED":
    "Counts sample events labeled as attacks across the five demo categories. It does not represent live analyzer detections.",
  "THREATS BLOCKED":
    "Counts sample events marked BLOCK in the dashboard data. No live gateway is enforcing these decisions.",
  "MANUAL REVIEW":
    "Shows the sample requests presented for human review. Approve or Reject changes this demo only.",
  "BENIGN REQUESTS ALLOWED":
    "Counts sample requests labeled as allowed. These are illustrative values and are not live gateway decisions.",
  "CURRENT SYSTEM STATUS":
    "Shows the dashboard's current demo status. The gateway is not connected, so this is not a live protection status.",
  "EVENTS INSPECTED":
    "Shows the illustrative request volume represented in the event stream. The entries are sample data, not live traffic.",
  "ATTACK SIGNALS":
    "Counts the example events categorized as attacks across the demo threat groups.",
  "TOTAL ATTACKS DETECTED":
    "Counts sample events categorized as attacks. This is not a live detection count.",
  "REQUIRING MANUAL REVIEW":
    "Shows the sample events marked for review. It does not reflect a live review queue.",
  "ATTACK CATEGORIES":
    "The number of threat categories represented in the demo dataset. Selecting a category filters the sample history.",
  "REGISTERED AGENTS":
    "Counts the example agent profiles listed below. These profiles are not connected to running agents.",
  "ACTIVE AGENTS":
    "Counts sample agent profiles labeled ACTIVE. The status is illustrative, not live agent telemetry.",
  "BLOCKED AGENTS":
    "Counts sample agent profiles labeled BLOCKED. This does not disable or block a live agent.",
  "OFFLINE AGENTS":
    "Counts sample agent profiles labeled OFFLINE. The dashboard is not checking live agent connections.",
  "REQUESTS LOADED":
    "Counts quarantined requests loaded from the connected gateway. The backend returns the queue in pages and omits full analyzer evidence from each queue entry.",
  "PENDING REQUESTS":
    "Counts the requests loaded from the live quarantine endpoint. Older items can be loaded from the backend when another page is available.",
  "APPROVED THIS SESSION":
    "Counts review approvals confirmed by the backend during this browser session. Approval records a decision and does not execute the proposed tool.",
  "REJECTED THIS SESSION":
    "Counts review rejections confirmed by the backend during this browser session.",
  "ATTACK SCENARIOS":
    "The number of built-in scenarios available to inspect. They use local example payloads and do not send attacks.",
  "SIMULATIONS RUN":
    "Counts simulations completed in this browser session. Each result is produced locally by the demo.",
  "LATEST DECISION":
    "Shows the outcome of the most recent local simulation. It is not a decision from the live gateway.",
};

export default function InfoButton({
  description,
  title,
  detail,
}: {
  description?: string;
  title?: string;
  detail?: string;
}) {
  const tooltip =
    (title && metricExplanations[title]) ||
    description ||
    (title && detail ? `${title}: ${detail}` : "More information");

  return (
    <button
      type="button"
      title={tooltip}
      aria-label={`More information: ${tooltip}`}
      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.04] text-slate-400 transition hover:border-sky-300/30 hover:text-sky-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
    >
      <Info size={14} aria-hidden="true" />
    </button>
  );
}
