# Product Roadmap

## Product direction

Searchboard is a lightweight, reliable observability, data migration, and intelligent operations platform for Elasticsearch and OpenSearch. Development is organized into six phases. Each phase should deliver a usable, tested increment rather than a placeholder.

## Delivery workflow

For every phase:

1. Confirm requirements, API contracts, and acceptance criteria.
2. Inspect existing code and open pull requests before editing.
3. Implement a focused increment with unit and integration tests.
4. Update the relevant documentation in the same change.
5. Run `make check`; report any environment limitation explicitly.
6. Review the diff for correctness, security, secrets, and scope.
7. Commit using Conventional Commits on an owned feature branch.
8. Push the feature branch and open or update its pull request.
9. Wait for every required CI check to pass on the latest commit.
10. Squash-merge only the agent's own pull request when repository policy permits. Never commit or push directly to `main`.

Pull requests should remain focused. Split a large phase into independently reviewable pull requests where practical. Never force-push or modify a branch owned by another contributor.

## Phase 1 — DevTools Pro (current priority)

Deliver a production-usable Elasticsearch/OpenSearch request console.

| ID | Work item | Priority | Acceptance criteria |
| :--- | :--- | :--- | :--- |
| D01 | Monaco editor and console syntax highlighting | P0 | Editor loads locally without a CDN; request blocks and JSON are readable. |
| D02 | Request parser and cursor execution | P0 | Only the request under the cursor is sent; malformed or missing requests are handled clearly. |
| D03 | Multi-tab workspace and persistence | P0 | Tabs can be added, closed, renamed, switched, and restored after reload. |
| D04 | Cluster selection and switching | P0 | Requests, schema, and history always target the selected cluster. |
| D05 | Schema autocomplete | P0 | Methods, endpoints, indices, aliases, and mapped fields are suggested when schema is available. |
| D06 | Request execution and error handling | P0 | Loading, network errors, API errors, and Elasticsearch response status are distinguishable. |
| D07 | Production risk confirmation | P0 | Server-provided risk and reason are shown; no risky request is retried until explicit confirmation. |
| D08 | JSON result view | P0 | JSON responses are readable and large responses remain usable. |
| D09 | Table result view | P1 | Search hits and tabular responses can be inspected in a table. |
| D10 | CSV export | P1 | Tabular data can be exported with safe escaping and useful filenames. |
| D11 | Aggregation charts | P1 | Supported aggregation responses can be visualized without changing raw results. |
| D12 | History search and restore | P1 | History can be searched, inspected, restored into an editor tab, and cleared with awareness that it may contain secrets. |
| D13 | Editor UX and shortcuts | P1 | Run, history, and tab navigation have discoverable shortcuts. |

Phase 1 is complete only when the page is fully integrated with the existing cluster, proxy, schema, and history APIs; key workflows have automated tests; and the UI has been exercised end-to-end. A passing typecheck alone is not completion.

## Phase 2 — Cluster Matrix

- Cluster selection and overview.
- Node and shard matrix with CPU, heap, and disk utilization.
- Health and unassigned-shard explanations.
- Safe confirmation for shard operations.
- Efficient rendering and refresh behavior on large clusters.

## Phase 3 — Telemetry & Logs

- Agent metrics ingestion and node monitoring.
- CPU, heap, disk, and cluster health charts.
- Live log streaming, filters, and search.
- Metric/log correlation and anomaly aggregation.

## Phase 4 — Migration

- Source/target cluster selection and migration configuration.
- PIT plus search_after pagination, slicing, and bounded disk buffering.
- Adaptive concurrency (AIMD), resumability, and dead-letter handling.
- Reconciliation and verifiable migration reports.

## Phase 5 — AI Inspector

- Health checks and a deterministic rule engine.
- Root-cause analysis and evidence-backed diagnosis.
- Suggested repair DSL integrated with DevTools.
- Human approval before any operation that changes cluster state.

## Phase 6 — Productization and release

- Authentication, authorization, and credential lifecycle.
- Audit trail and multi-cluster operational hardening.
- Deployment, upgrade, backup, and recovery documentation.
- Full regression, performance, security, and release validation.

## Cross-phase quality gates

- Keep secrets, credentials, and real cluster addresses out of source, tests, fixtures, logs, and commits.
- Preserve server-side authorization and risk checks; the UI is never the security boundary.
- Add tests for behavior changes and update API/product documentation.
- Prefer accessible, keyboard-friendly interfaces and responsive layouts.
- Record incomplete verification and known limitations in the pull request.
