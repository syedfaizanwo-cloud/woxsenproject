export type DashboardOverview = {
  decisions: Record<string, number>;
  agents: Record<string, number>;
  pending: number;
  executed: number;
  incidents: number;
  restorations: number;
};

export type DashboardAgent = {
  id: string;
  name: string;
  role: string;
  state: string;
  credential_enabled: boolean;
  revision: number;
  incident_id: string | null;
  updated_at: string | null;
  workflow_id: string | null;
  upstream_id: string | null;
  progress: number | null;
};

export type AuditLog = {
  request_id: string;
  agent_id: string;
  role: string;
  tool_name: string;
  arguments?: Record<string, unknown>;
  risk_score: number;
  attack_vector: string;
  decision: "ALLOW" | "BLOCK" | "QUARANTINE";
  reasoning: string;
  security_event: Record<string, unknown> | null;
  execution: Record<string, unknown> | null;
  review_status: string | null;
  reviewer_id: string | null;
  reviewed_at: string | null;
  review_reason?: string | null;
  created_at: string | null;
};

export type AuditLogResponse = {
  total: number;
  limit: number;
  offset: number;
  logs: AuditLog[];
};

export type DashboardIncidents = {
  incidents: Array<{
    id: string;
    agent_id: string;
    origin_agent_id: string | null;
    request_id: string | null;
    category: string;
    opened_at: string;
    resolved_at: string | null;
    outcome: string | null;
    checkpoint_id: string | null;
  }>;
  recovery_events: Array<{
    incident_id: string;
    status: string;
    timestamp: string;
    duration_ms: number | null;
  }>;
};

export type GatewayReadiness = {
  status?: string;
  detail?: string;
  checks?: Record<string, boolean>;
};

export function parseGatewayReadiness(value: unknown): GatewayReadiness | undefined {
  if (!value || typeof value !== "object") return undefined;
  const candidate = value as Record<string, unknown>;
  const checks =
    candidate.checks && typeof candidate.checks === "object"
      ? Object.fromEntries(
          Object.entries(candidate.checks).filter(
            (entry): entry is [string, boolean] => typeof entry[1] === "boolean"
          )
        )
      : undefined;

  return {
    ...(typeof candidate.status === "string" ? { status: candidate.status } : {}),
    ...(typeof candidate.detail === "string" ? { detail: candidate.detail } : {}),
    ...(checks ? { checks } : {}),
  };
}

export function riskAsPercent(value: number): number {
  return value >= 0 && value <= 1 ? value * 100 : value;
}

export function formatApiDate(value: string | null | undefined): string {
  if (!value) return "Time not recorded";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export function displayLabel(value: string): string {
  return value.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}
