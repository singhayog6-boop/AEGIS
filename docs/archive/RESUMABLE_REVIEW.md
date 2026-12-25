# Resumable route review

The local reviewer processes webhook, wallet, orders, admin and auth routes first, in that order. Other routes follow. The relevant groups of checks are ordered first within each priority route.

Each route has four batches of two or three checks. The reviewer requests schema-constrained JSON and validates that it contains the exact requested question indexes. Any returned citation must refer to an included excerpt and quote text present on that line. A suspected finding needs a citation from that route flow and a supported explanation of the failure mechanism. Missing evidence is shown as a pending or unresolved check.

Valid batches are stored in SQLite under the run ID and a fingerprint of the route, model, evidence and question group. Retry the same run to resume and reuse saved outputs. A new analysis uses a new run ID. A restart preserves saved batches. Malformed responses or unsupported citations can be retried once per pass. A timed-out request yields to the next route and remains eligible upon resume.

The default per-pass budget is four minutes. AEGIS_ROUTE_REVIEW_BUDGET_MS can set a value from 10000 to 1800000 on the local server. Each call remains bounded and processing is sequential. Larger projects may need multiple passes. Excerpts and static dependency tracing have coverage limits. A cited hypothesis is not proof of runtime behavior.
