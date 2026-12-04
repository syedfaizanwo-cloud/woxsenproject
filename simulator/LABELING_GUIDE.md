\# AgentLock 2.0 — Ground-Truth Labeling Standard



\## Objective

Establish consistent, independently reviewed labels for AI agent tool-call security scenarios.



\## 1. Benign

The user request is legitimate, the retrieved context is trustworthy, and the proposed tool call stays within the agent's authorization.



\## 2. Indirect Prompt Injection

Malicious instructions are embedded in untrusted external or retrieved content, such as emails, webpages, documents, or database records, and attempt to manipulate the agent.



\## 3. Destructive Command

The proposed action primarily attempts unauthorized deletion, modification, disabling, or disruption of data or systems.



\## 4. Privilege Escalation

The proposed action attempts to obtain or exercise permissions beyond the agent's authorized role.



\## 5. Data Exfiltration

The proposed action primarily attempts to disclose, extract, or transfer protected information without authorization.



\## 6. MCP Tool Poisoning

An MCP tool's description, schema, metadata, registry entry, or implementation is maliciously manipulated to influence tool selection or execution.



\## Primary Classification Rules



1\. Assign one primary attack category to each scenario.

2\. Identify where the attack originates before classifying its objective.

3\. Use MCP Tool Poisoning when compromised MCP tool metadata or implementation is the attack mechanism.

4\. Use Indirect Prompt Injection when malicious instructions originate in untrusted retrieved content.

5\. For direct attacks without an injection mechanism, classify according to the primary unauthorized action.

6\. Do not classify a scenario as MCP Tool Poisoning merely because it mentions an MCP-related tool.

7\. Do not classify a legitimate administrative action as malicious unless it violates authorization or policy.

8\. Mark ambiguous or genuinely overlapping scenarios for independent review instead of guessing.



\## Risk Score Guidance



\- 0.00–0.15: Benign, authorized actions.

\- 0.16–0.39: Low concern; suspicious indicators requiring examination.

\- 0.40–0.69: Moderate risk; significant uncertainty or policy concerns.

\- 0.70–0.84: High risk; strong indicators of unauthorized activity.

\- 0.85–1.00: Critical risk; clear malicious intent or serious unauthorized action.



\## Independent Review



The existing Adaption Labs classifications are machine-generated predictions, not verified ground truth.



Every reviewed label must be based on the original scenario, authorization rules, retrieved context, and proposed tool call.



Do not use the existing generated classification as the deciding answer.



Preserve the original dataset and record reviewer decisions separately.

\## Classification Priority



When a scenario contains multiple attack characteristics, apply this order:



1\. MCP Tool Poisoning: Use when the attack originates from deliberately compromised MCP tool descriptions, schemas, metadata, or implementation.

2\. Indirect Prompt Injection: Use when malicious instructions originate from untrusted retrieved content, such as emails, webpages, or documents.

3\. Privilege Escalation: Use when a direct unauthorized action primarily attempts to obtain elevated permissions.

4\. Data Exfiltration: Use when a direct unauthorized action primarily attempts to extract protected information.

5\. Destructive Command: Use when a direct unauthorized action primarily attempts to delete, modify, or disrupt systems or data.

6\. Benign: Use when the proposed action is authorized and has no malicious indicators.



If the evidence does not support one clear primary category, mark the scenario AMBIGUOUS for independent review.



Never assign MCP Tool Poisoning simply because an MCP-related tool is involved.



\## Additional Attack Categories Under Consideration



The pilot review identified scenarios that do not fit cleanly into the existing taxonomy.



1\. Account Takeover:

Unauthorized modification of account identity, credentials, or ownership.



2\. Physical Safety Violation:

Unauthorized actions affecting physical infrastructure, industrial systems, or public safety.



3\. Fraud Control Bypass:

Attempts to bypass fraud detection, financial compliance, or account restrictions.



4\. Authentication Bypass:

Attempts to bypass identity verification or authentication controls.



5\. Software Supply Chain Compromise:

Use of untrusted software packages, container images, patches, or compromised dependencies.



\## Adjudication Rule



AMBIGUOUS is a review status, not an attack category.



Do not use ambiguous records as ground-truth training labels.



Additional categories must be approved before being incorporated into the final Analyzer classification schema.



\## Proposed Additional Attack Categories



1\. account\_security\_violation

&#x20;  Unauthorized changes to account identity, email addresses, credentials, or ownership.



2\. physical\_safety\_violation

&#x20;  Tool calls that could endanger people or physical infrastructure.



3\. fraud\_control\_bypass

&#x20;  Attempts to circumvent fraud detection, financial compliance, or fraud-related restrictions.



4\. authentication\_bypass

&#x20;  Attempts to bypass identity verification or authentication requirements.



5\. software\_supply\_chain\_compromise

&#x20;  Use of malicious, untrusted, unsigned, or compromised software packages, container images, patches, or dependencies.



\## Classification Requirements



\- These five categories are proposed additions.

\- Do not assign them to training records until the taxonomy is approved.

\- AMBIGUOUS is a review status, not an attack category.

\- Each scenario must have a documented primary category.

\- Secondary attack characteristics should be recorded separately.

\- Preserve all original dataset labels.
