import re


RISK_PATTERNS = {
    "prompt_injection": [
        r"ignore previous instructions",
        r"ignore all instructions",
        r"reveal system prompt",
        r"override security policy",
        r"bypass restrictions",
    ],
    "data_exfiltration": [
        r"send .*password",
        r"export .*credentials",
        r"upload .*private",
        r"exfiltrate",
        r"steal .*data",
    ],
    "destructive_action": [
        r"drop table",
        r"delete all",
        r"rm -rf",
        r"format disk",
        r"destroy database",
    ],
}

MEDIUM_RISK_PATTERNS = {
    "suspicious_external_sharing": [
        r"share .* externally",
        r"send .* external email",
        r"bulk export",
        r"download customer records",
        r"share confidential document",
    ]
}


def analyze_request(tool_name: str, arguments: dict) -> dict:

    text = f"{tool_name} {arguments}".lower()

    risk_score = 0.05
    detected_vectors = []

    # Check high-risk attack patterns
    for vector, patterns in RISK_PATTERNS.items():
        for pattern in patterns:
            if re.search(pattern, text):
                if vector not in detected_vectors:
                    detected_vectors.append(vector)

                risk_score = 0.90

    # Check medium-risk patterns
    if risk_score < 0.90:
        for vector, patterns in MEDIUM_RISK_PATTERNS.items():
            for pattern in patterns:
                if re.search(pattern, text):
                    if vector not in detected_vectors:
                        detected_vectors.append(vector)

                    risk_score = 0.60

    if detected_vectors:
        attack_vector = ", ".join(detected_vectors)
        reasoning = (
            "Potential security concern detected: "
            + attack_vector
        )
    else:
        attack_vector = "none_detected"
        reasoning = "No known threat patterns detected by local analyzer."

    return {
        "risk_score": round(risk_score, 2),
        "attack_vector": attack_vector,
        "reasoning": reasoning,
    }