# Hackathon presentation

1. **Problem.** Model-generated tool calls turn prompt or document manipulation into state-changing operations.
2. **Security challenge.** Identity, tool access, intent and resource boundaries must be enforced independently of model instructions.
3. **Solution.** Put a zero-trust gateway between Omega and the registered tools.
4. **Architecture.** Use the diagram in [Project architecture](PROJECT_ARCHITECTURE.md).
5. **Alpha and Omega.** Use the same qwen3.5-397b model and equivalent isolated synthetic state. Omega adds the security gateway.
6. **Five components.** Explain Sentinel detection, Analyzer verification, Policy Guardian, Containment and Recovery.
7. **Adaption.** Show live model calls and separate optional Sentinel and Analyzer advisory contexts.
8. **Datasets.** Five exports, 5,000 validated rows and 40 curated local references spanning eight concepts. No model training occurred.
9. **Prevention.** Open the blocked tool evidence and verify the invocation status and sandbox outcome.
10. **Recovery.** Show isolation, checkpoint integrity and a new legitimate request after restoration.
11. **Human review.** An administrator records a decision with attribution. Approval does not invoke the tool.
12. **Stack.** See [Technology stack](TECHNOLOGY_STACK.md).
13. **Results.** Use [the measured benchmark](PERFORMANCE_BENCHMARK.json), with one live pair per scenario and no independent claim.
14. **Applications.** Candidate use cases include synthetic analogues for finance controls, support email and record management.
15. **Limitations.** Controlled mock tools, limited evaluation sample, provider variability and incomplete independent validation.
16. **Future scope.** Add scoped connectors, authorization-aware workflow orchestration and independent evaluations after the hackathon.
