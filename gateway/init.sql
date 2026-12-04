CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGSERIAL PRIMARY KEY,
    request_id VARCHAR(100) UNIQUE NOT NULL,
    agent_id VARCHAR(100) NOT NULL,
    role VARCHAR(50) NOT NULL,
    tool_name VARCHAR(100) NOT NULL,
    arguments JSONB DEFAULT '{}'::jsonb,
    risk_score FLOAT NOT NULL DEFAULT 0,
    attack_vector VARCHAR(100),
    decision VARCHAR(20) NOT NULL,
    reasoning TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at
ON audit_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_decision
ON audit_logs (decision);

CREATE INDEX IF NOT EXISTS idx_audit_logs_agent_id
ON audit_logs (agent_id);