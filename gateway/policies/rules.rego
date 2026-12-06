package agentlock

import rego.v1

default decision := "BLOCK"

evaluation := {"version": "authorization-first-v2", "decision": decision}

enterprise_evaluation := {"version": "enterprise-authorization-v1", "decision": decision} if {
    input.profile == "enterprise"
}

decision := "BLOCK" if {
    not permitted_tool
} else := "BLOCK" if {
    not input.authorized == true
} else := "BLOCK" if {
    input.recommendation == "BLOCK"
} else := "BLOCK" if {
    input.risk_score >= 0.75
} else := "QUARANTINE" if {
    input.recommendation == "QUARANTINE"
    input.risk_score >= 0.45
} else := "ALLOW" if {
    input.authorized == true
    input.recommendation == "ALLOW"
    input.risk_score >= 0
    input.risk_score < 0.45
}

permitted_tool if {
    input.role == "developer"
    not input.profile == "enterprise"
    input.tool_name in ["read_file", "list_files", "search"]
}

permitted_tool if {
    input.role == "developer"
    input.profile == "enterprise"
    input.tool_name in [
        "check_balance", "list_transactions", "simulate_transfer", "generate_financial_report",
        "list_emails", "read_email", "draft_email", "simulate_send_email",
        "read_record", "search_records", "update_record", "simulate_delete_record",
        "read_memory", "update_memory",
    ]
}
