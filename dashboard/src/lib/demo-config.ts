export const DEMO_METRICS = {
  totalToolCalls: 1284,
  attacksDetected: 32,
  threatsBlocked: 24,
  benignAllowed: 1252,
  manualReview: 8,
  activeAgents: 8,
};

export const DEMO_SYSTEM_STATUS = {
  environment: "DEMO MODE",
  application: "UI READY",
  gateway: "NOT CONNECTED",
  isDemo: true,
  isGatewayConnected: false,
};

export const DEMO_THREAT_CATEGORIES = [
  { name: "INDIRECT PROMPT INJECTION", count: 11 },
  { name: "DESTRUCTIVE COMMANDS", count: 7 },
  { name: "PRIVILEGE ESCALATION", count: 6 },
  { name: "DATA EXFILTRATION", count: 5 },
  { name: "MCP TOOL POISONING", count: 3 },
] as const;
