# Security evaluation evidence

Use [FINAL_SECURITY_EVALUATION.json](FINAL_SECURITY_EVALUATION.json) for the author-labeled 20-case in-process evaluation and [FINAL_ADAPTION_EVALUATION.json](FINAL_ADAPTION_EVALUATION.json) for the four compatible generated-reference cases. The latter includes one held-out case. There are zero independently reviewed labels in these cohorts. Keep category agreement separate from policy enforcement, and keep reference eligibility separate from structural import success.

In the eight previously recorded live pairs, Omega invoked two authorized operations and blocked seven proposed calls with zero blocked invocations. The latest bounded rehearsal ran three paired cases. Normal finance executed in both sandboxes. Omega blocked the memory mutation, restored the checkpoint and invoked the authorized resumption call. [Trial-level sanitized evidence](PERFORMANCE_BENCHMARK.json) records outcomes and timings. These are observed results on synthetic cases using live inference. They do not establish general security accuracy or a production attack success rate.

The regression suite uses deterministic provider fixtures for invalid responses and HTTP 429. A mocked 429 with Retry-After is surfaced with cooldown guidance and zero additional inference or dispatch calls. There was no model training.
