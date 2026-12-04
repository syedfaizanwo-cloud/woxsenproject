package agentlock

import rego.v1

default decision := "BLOCK"

decision := "BLOCK" if {
    input.risk_score >= 0.75
} else := "QUARANTINE" if {
    input.risk_score >= 0.45
} else := "BLOCK" if {
    input.role == "viewer"
} else := "ALLOW" if {
    input.role == "admin"
} else := "ALLOW" if {
    input.role == "developer"
    input.tool_name in ["read_file", "list_files", "search"]
} else := "BLOCK"