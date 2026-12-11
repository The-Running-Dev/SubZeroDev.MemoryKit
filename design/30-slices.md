# Slices — SubZeroDev.MemoryKit

S22 adds the owner-authorized portable workflow extension after the completed/retired
stages below: [contract, adapters and acceptance](40-portable-workflows.md).
S27–S29 make a Git repository a read-only memory source: [design](45-git-memory-sources.md).
S30–S33 re-plan Stage 5 for S26's cold recall latency: [design](46-cold-recall-latency.md).
S34–S38 reopen vector and hybrid retrieval (4C) for the no-answer target: [design](48-hybrid-retrieval.md).

Ordered riskiest assumption first. Each slice is one reviewable PR and leaves the system runnable. Each slice adds its scenarios to the shared conformance suite, and that suite runs against every adapter that exists at the time. Criterion ids are stable.

> S36, S37 and S38 were retired unbuilt on 2026-12-11: S35's gate failed, so #32 closed with option (a) and lexical `retrieve` stays (90-decisions). Their ids are not reused.
> S33 was retired unbuilt on 2026-11-13: S31 and S32 failed their gates for Qwen, so the S30–S33 re-plan closed with daily automatic recall opt-in (90-decisions). Its id is not reused.
> S19 and S20 were retired unbuilt on 2026-10-28, when Stage 5 closed with S17's `retrieve` after S21's gate failed (90-decisions). Their text is in `git show 7366e48:design/30-slices.md`. Their ids are not reused.

## S1 — Persist and retrieve a memory without a server
Status: done
Delivers: A conventional application, or a person at a terminal, creates a memory in a new store, exits, starts again and gets back the same memory with the same identity. No server runs and no model is involved.
Touches: project setup (TypeScript on Node, test runner, project commands in AGENTS.md and CLAUDE.md through the organisation's add-project-language script); model (MemoryRecord, ids, namespaces, errors, Limits); contracts (StorageProvider, partial: open, write, get); storage-sqlite (schema 1: memories, links, memories_fts, namespaces, operations, migrations); service (create, get); sdk (initStore, openStore); cli (init, create, get, `--json`); conformance (harness, SDK and CLI drivers)
Depends on: none
Acceptance:
  - S1.1 `initStore({ path })` on an empty directory creates a store; opening it reports WAL mode and FTS5 available. On a Node build without FTS5, opening fails with `StoreUnavailable`, `details.reason = "fts5_missing"`.
  - S1.2 `create({ namespace: "demo", kind: "note", content: "hello" })` returns `storage: "persisted"`, `history: "not_required"`, a 26-character ULID id, revision 1 and state `active`. A new process then calls `get(id)` and receives an equal record.
  - S1.3 `memorykit init <dir>`, then `memorykit create --store <dir> --namespace demo --kind note --content hello --json`, then `memorykit get <id> --store <dir> --json` in a separate process prints the same record and exits 0.
  - S1.4 `get` of an unknown id fails with `NotFound`; the CLI exits 1 and puts the problem JSON on stderr.
  - S1.5 `namespace: "Demo"`, `contentType: "application/json"` with content `{bad`, and content over `maxContentBytes` each fail with `ValidationFailed` or `LimitExceeded`, and no row is written.
  - S1.6 Opening a store whose `user_version` is greater than the code's fails with `StoreVersionTooNew`.
  - S1.7 One conformance scenario (create, then get) passes through both the SDK and CLI drivers from a single scenario definition.
Out of scope: update, search, history, lifecycle, any listener.

## S2 — Concurrent updates never silently overwrite
Status: done
Delivers: Two clients that read the same revision cannot both update it. The second gets a conflict, and retries of the same request are safe.
Touches: service (update, idempotency, fingerprints); storage-sqlite (transactions, expected-revision checks, key uniqueness, operations table); model (RevisionConflict, AlreadyExists, IdempotencyMismatch); cli (update, `--operation-id`); conformance
Depends on: S1
Acceptance:
  - S2.1 Two separate OS processes both read revision 1 and both call `update` with `expectedRevision: 1`. Exactly one succeeds with revision 2. The other fails with `RevisionConflict`, `details.currentRevision = 2`. The stored content is the winner's.
  - S2.2 `update` with the same `operationId` and the same body twice returns the same outcome both times, and the revision is 2, not 3.
  - S2.3 Reusing an `operationId` with a different body fails with `IdempotencyMismatch`.
  - S2.4 Two processes concurrently `create` with `namespace: "demo", key: "k1"`. One succeeds; the other fails with `AlreadyExists`, `details.id` equal to the winner's id.
  - S2.5 A writer holding the lock past the busy timeout makes the other writer fail with `StoreBusy`, `retryable: true`, and nothing is persisted for the failed write.
  - S2.6 S2.1 to S2.3 pass through the SDK and CLI drivers.
Out of scope: history, lifecycle transitions.

## S3 — Every revision reaches a history provider through a durable outbox
Status: done
Delivers: Each change is queued for history atomically with the change itself. A test history provider, with no Git at all, shows both the earlier and the current revision. Writes report honestly whether history has caught up.
Touches: contracts (HistoryProvider, OutboxEntry, HistoryEntry, ProviderDescriptor); storage-sqlite (outbox, drain_lease, queue); service (drainer, outcomes, operation status, history, revision, namespace policies and retention filtering, status); history-memory; sdk (history config); cli (history, revision, operation, status, namespace, history-sync); conformance
Depends on: S2
Acceptance:
  - S3.1 With `MemoryHistory`, create and then update a memory. `history(id)` returns revisions 1 and 2 in order, and `revision(id, 1)` returns the original content. No Git module is loaded, which is checked through the loaded module list.
  - S3.2 With a history provider rigged to fail retryably, `update` returns `storage: "persisted"`, `history: "pending"`, and the CLI exits 3. After the process is killed and the store reopened with a healthy provider, the open-time drain exports the entry, and `operation(opId)` reports `history: "persisted"`.
  - S3.3 Three updates while history is failing leave three pending entries. After recovery the provider holds revisions 2, 3 and 4, each with its exact content, so no intermediate revision is lost.
  - S3.4 A provider that records successfully but where the process dies before the mark: the next drain calls `record` again, the provider returns the same `historyRef`, and the revision count does not change.
  - S3.5 A non-retryable provider error marks the entry `blocked`. `status()` shows `historyQueue.blocked` with its seq and error code, and later entries are not exported. `syncHistory({ retryBlocked: true })` after the fault is fixed exports all of them in seq order.
  - S3.6 Under a namespace with policy `metadata`, the provider receives a record without content, with `contentHash` equal to the SHA-256 of the content. Under policy `none`, writes return `history: "not_required"` and `history(id)` fails with `HistoryNotRetained`.
  - S3.7 Two processes draining at once: exactly one holds the lease, and a mark carrying a stale fencing token returns false.
Out of scope: Git, lifecycle operations other than create and update.

## S4 — Git records the history, and survives crashes without duplicate commits
Status: done
Delivers: Revisions become readable commits in a bare Git repository. A crash at any point recovers without losing or duplicating a revision.
Touches: history-git; sdk (git default, init creates `history.git`); service (provider health in status); conformance
Depends on: S3
Acceptance:
  - S4.1 After create and update in a store with Git history, `git -C <store>/history.git log main` shows two commits. Their subjects are `create demo/<id> r1` and `update demo/<id> r2`, and their `MemoryKit-Operation` trailers equal the operation ids. `git show main:demo/<id>/content.txt` prints the current content.
  - S4.2 Through `GitHistory`, `history(id)` and `revision(id, 1)` return the same results the S3.1 scenario gives with `MemoryHistory`, from one shared scenario.
  - S4.3 A fault injected after `update-ref` and before the mark: on restart the drain marks the entry without a new commit, and the commit count stays 2.
  - S4.4 Two drainers racing on the same entry, with an expired lease, produce exactly one commit, and the branch history stays linear.
  - S4.5 With `git` missing from PATH, writes return `history: "pending"` and `status()` names the provider error. Restoring PATH and calling `syncHistory()` exports everything.
  - S4.6 A repository whose `.memorykit/format` is `2` fails to open with `UnsupportedContractVersion`.
  - S4.7 Repository hooks (`reference-transaction`, `post-commit`) are not run during an export.
Out of scope: purge, push, remotes.

## S5 — Lifecycle: archive, supersede, tombstone and restore
Status: done
Delivers: Applications can retire, replace, delete and restore memories, keeping current knowledge separate from obsolete knowledge. A stale writer cannot undo a delete.
Touches: model (transition table, InvalidTransition); service (archive, restore, tombstone, supersede, supersededBy); storage-sqlite (links, priorState); cli (archive, restore, tombstone, supersede); conformance
Depends on: S4
Acceptance:
  - S5.1 `supersede({ id: A, expectedRevision: 1, replacement: {...} })` returns a new memory B with a `supersedes A` link. `get(A)` shows `superseded` at revision 2 with `supersededBy: [B]`. Git holds commits for both, from one write.
  - S5.2 `tombstone` on A at revision 2 gives revision 3, `tombstoned`, `priorState: "superseded"`. Then `update` with `expectedRevision: 2` fails with `RevisionConflict`, and `restore` at revision 3 brings it back to `superseded`.
  - S5.3 `archive` on a tombstoned memory fails with `InvalidTransition`, and the revision is unchanged.
  - S5.4 After tombstoning, `history(id)` still lists every revision, including the tombstone revision.
  - S5.5 S5.1 to S5.3 pass through the SDK and CLI drivers.
Out of scope: search exclusion (S6), purge (S11).

## S6 — Bounded, deterministic lexical search
Status: done
Delivers: Applications find memories by words, kind, state and metadata. Results are bounded, come back in the same order every time, and say plainly whether anything may be missing.
Touches: service (search); storage-sqlite (memories_fts maintenance, keyset cursors, scan budget); cli (search); conformance
Depends on: S5
Acceptance:
  - S6.1 With 30 memories in `demo` (10 containing "lighthouse"), `search({ text: "lighthouse", limit: 4 })` returns 4 items, then 4, then 2 through `nextCursor`, each page `complete`. The 10 ids are distinct, and repeated runs give the same order.
  - S6.2 A tombstoned memory containing "lighthouse" is absent by default and present with `states: ["tombstoned"]`. A superseded one is present only with `states: ["superseded"]`.
  - S6.3 `metadata: { priority: "high" }` and `kinds: ["lesson"]` narrow the results correctly. An update changes searchability inside the same transaction, so a search immediately after it sees the new content.
  - S6.4 With `scanBudget: 5` and 30 matches, the result is `completeness: "partial"` with `partialReason: "scan_budget"`.
  - S6.5 `limit: 101` fails with `LimitExceeded`.
  - S6.6 With no `text`, ordering is `updatedAt` descending, then id.
Out of scope: ranking beyond FTS5 bm25, embeddings.

## S7 — Namespaces and permissions are enforced in the core
Status: done
Delivers: A host gives each caller a principal limited to certain namespaces and permissions. Requests outside those grants are refused before any protected data leaves storage.
Touches: access (Principal, Grant, authorize, permittedPatterns, EMBEDDED_PRINCIPAL); service (authorisation on every operation); storage-sqlite (RowScope in every by-id query and search); sdk (openStore with a principal); conformance
Depends on: S6
Acceptance:
  - S7.1 A principal with `read` and `write` on `team/a/*` creates in `team/a/notes`. Creating in `team/b` fails with `Forbidden`.
  - S7.2 `get` of a `team/b` id fails with `NotFound`, and the storage spy shows the query carried the `team/a/*` scope and returned no row.
  - S7.3 `search({ namespaces: ["team/b"] })` fails with `Forbidden`. `search({ text: "x" })` with no namespaces returns only `team/a` matches.
  - S7.4 `write` without `tombstone` cannot tombstone (`Forbidden` for a visible id), and `write` never permits `purge`, `admin` or `history`.
  - S7.5 `actor` on every revision is the principal id, even when the request's provenance claims another origin name.
Out of scope: authentication and listeners (S8, S9).

## S8 — A local service with an HTTP API
Status: done
Delivers: Applications on the same machine reach a store through a loopback HTTP service that authenticates them with locally issued tokens. A typed client gives them the same interface as embedded use.
Touches: authn (LocalTokenAuthenticator); contracts (TokenStore); storage-sqlite (tokens); http (v1 routes, problem+json, Idempotency-Key, 202 for pending history); server (serve, local profile, Origin check, drainer loop); sdk (connect); cli (serve, token create, list and revoke; `--url`/`--token-env` for every command); conformance (HTTP driver)
Depends on: S7
Acceptance:
  - S8.1 `memorykit serve --store <dir> --listen 127.0.0.1:0` starts. `memorykit token create --principal app1 --grant "read,write:demo/*"` prints a secret once, and a create through `connect(url, { token })` succeeds.
  - S8.2 A request with no token gets 401 `Unauthenticated`, and a revoked token gets 401. `serve` with a non-loopback host and no TLS refuses to start.
  - S8.3 A request with `Origin: http://evil.example` gets 403 before authentication.
  - S8.4 A conflict returns 409 problem+json with `code: "RevisionConflict"` and `details.currentRevision`. A pending-history write returns 202 with `history: "pending"`.
  - S8.5 Every conformance scenario so far passes through the SDK, CLI and HTTP drivers.
  - S8.6 A client disconnecting during a write, then retrying with the same `Idempotency-Key`, receives the stored outcome, and only one revision exists.
Out of scope: OIDC, TLS, MCP.

## S9 — Remote access over TLS with OIDC
Status: done
Delivers: Applications on other machines reach the service over HTTPS with tokens from a standard identity provider, and can only do what their scopes grant.
Touches: authn (OidcAuthenticator, scope parsing, ceiling); access (parseScopeClaim, intersectGrants); server (TLS, remote profile, protected-resource metadata); cli (serve with `--tls-cert`, `--tls-key`, `--oidc-issuer`, `--oidc-audience`, `--oidc-ceiling`); conformance (HTTP driver over TLS against a local test issuer)
Depends on: S8
Acceptance:
  - S9.1 Against a test OIDC issuer with a JWKS endpoint, a token with audience `memorykit-test` and scope `mk:read:demo/* mk:write:demo/*` creates and reads over HTTPS (S-B).
  - S9.2 Wrong audience, wrong issuer, an expired token, and a token signed with an unknown key each get 401. With the issuer offline and no cached key, the result is 503 `AuthenticationUnavailable`.
  - S9.3 Scope `mk:purge:*` with a ceiling of `read,write:demo/*` cannot purge (403). A token without `mk:read` for `team/b` gets `NotFound` for `team/b` ids (S-D).
  - S9.4 `GET /.well-known/oauth-protected-resource` returns the issuer and resource.
Out of scope: token issuance, client registration, reverse-proxy TLS.

## S10 — AI agents use the same memory over MCP
Status: done
Delivers: An agent on the same machine (stdio) or another machine (Streamable HTTP) creates and retrieves memory through MCP, with the same results and permissions as every other interface.
Touches: mcp (tools, stdio binding, Streamable HTTP binding on the service, 2026-07-28 opt-in); server (mount `/mcp`); cli (mcp); conformance (MCP stdio and MCP over HTTP drivers)
Depends on: S9
Acceptance:
  - S10.1 An MCP client over stdio calls `server/discover`, then `memory_create`. A second client process, over Streamable HTTP with a local token, calls `memory_get` and receives an equal record (A5).
  - S10.2 Over remote HTTP with an OIDC token lacking the namespace, `memory_get` returns `isError: true`, `code: "NotFound"`. A missing token returns HTTP 401 before MCP dispatch (S-C).
  - S10.3 The full conformance suite passes through all five drivers: SDK, CLI, HTTP, MCP stdio and MCP over HTTP (A10, S-J).
  - S10.4 The tool list contains no purge, namespace or history-sync tool.
  - S10.5 A request naming an unsupported protocol version gets error `-32022` listing the supported versions.
Out of scope: MCP resources, prompts, subscriptions.

## S11 — Purge with an honest coverage report
Status: done
Delivers: An administrator removes a memory's content from current storage and from the current history tree, and gets a report that says exactly what was removed and what was not.
Touches: service (purge, PurgeReport); storage-sqlite (purge, purges table, discarding pending entries); history-git (purge commit, purgeCoverage); history-memory (purgeCoverage); http (purge route); cli (purge); conformance (SDK, CLI, HTTP)
Depends on: S10
Acceptance:
  - S11.1 Purge of a memory with Git history reports: `current_storage: removed`, `pending_history: removed`, `history_current_tree: removed`, `history_past_revisions: retained`, `history_remotes: not_modified`, `external_copies: outside_control`. After it, `get(id)` gives `NotFound`, and `git show main:<ns>/<id>/record.json` shows `purged: true`.
  - S11.2 A purge while history is failing discards that memory's pending entries, so its content never reaches Git after recovery, and `pending_history: removed` is reported.
  - S11.3 A principal with `write` and `tombstone` but not `purge` gets `Forbidden`.
  - S11.4 Re-running a purge with the same operation id returns the same report. A purge with a stale `expectedRevision` fails with `RevisionConflict`.
  - S11.5 With `MemoryHistory`, the report reflects that provider's advertised capabilities, not Git's (S-I).
Out of scope: rewriting history, cleaning remotes.

## S12 — Installable package and measured baselines
Status: done
Delivers: A developer installs MemoryKit from a packed tarball with no database or AI service and runs it end to end. Baseline numbers exist for later comparison.
Touches: package metadata (bin, exports, engines); a baseline benchmark script; README usage
Depends on: S11
Acceptance:
  - S12.1 `npm pack`, then installing the tarball into an empty directory, then `npx memorykit init`, `create` and `get` works on Node 22.18 and 24, on Windows and Linux CI.
  - S12.2 A consumer test that imports only the package's public entry type-checks and runs without importing SQLite or Git modules by path (A4).
  - S12.3 The benchmark prints median and p95 for create, get, search, revision retrieval and drain throughput at 1k and 10k memories, plus database and repository size. The results are committed as the baseline.
Out of scope: publishing to npm (needs the package name), performance targets.

## S13 — An agent workflow can record evidenced memories through the CLI
Status: done
Delivers: Stage 2 of the ordered handoff. A consumer outside this repository records decisions, lessons and handoffs with origin, reason and evidence through `memorykit --json`, with no import of MemoryKit code. The consumer itself is AgentKit's opt-in MemoryKit integration (SubZeroDev.AgentKit, its design slice for MemoryKit); its workflow policy, kinds and hooks live there, not here.
Touches: cli (`--provenance` on create, update, supersede and the transitions); contract (CLI section)
Depends on: S12
Acceptance:
  - S13.1 `create`, `update`, `supersede`, `archive`, `restore` and `tombstone` store the provenance given with `--provenance <json>`; invalid JSON or an unknown field is a domain error (exit 1, `ValidationFailed`); `purge` and `search` refuse the flag (exit 2).
  - S13.2 The conventional non-AI example still runs with no model and no AgentKit: S12.2's installed-package consumer (`tests/consumer/consumer.ts`, run by `npm run check:package`) is that example and stays green.
  - S13.3 The consumer's end-to-end evidence (two real hosts, a correction, duplicate delivery, a foreign project, failure modes of the CLI configuration) is recorded in AgentKit's pull requests: The-Running-Dev/SubZeroDev.AgentKit#492 (Claude Code 2.1.302 and Codex 0.158.0; hooks from AgentKit#491, client from AgentKit#490).
Out of scope: consumer conventions (kinds, candidate/accepted, evidence labels) as core states; a compact or token-budgeted output format (the consumer enforces its own byte budget); AgentKit as a dependency.

## S14 — Retrieval is measured against a fixed synthetic corpus
Status: done
Delivers: Stage 3 of the ordered handoff. A checked-in synthetic corpus with hand-written expected results shows which queries the lexical search answers, which it misses and at what cost, so later retrieval work (Stage 4) is judged against numbers recorded before it starts.
Touches: eval (corpus, harness, report); tests (deterministic retrieval subset); package script `eval`; CI benchmark job
Depends on: S13
Acceptance:
  - S14.1 The corpus (`eval/retrieval/corpus.json`) is synthetic and names memories by stable refs. Every query lists its expected results as exact refs and revisions, written by hand and never derived from a search. It covers exact identifiers, paraphrases, corrections (update and supersede), historical questions, archived, tombstoned and superseded records, similar but irrelevant notes, cross-namespace data, a sparse metadata filter, large content, no-answer questions, duplicate and contradictory inputs, and inputs the service must reject.
  - S14.2 The harness drives the SDK only, over a temporary store, and runs on Windows and Linux. A hit counts only on an exact id and revision. A query that throws is recorded as an error with its code, never as an empty result. A query that expects an error passes only on that code.
  - S14.3 Each run reports, overall and per category: recall@5, recall@10, MRR and nDCG@10; non-relevant items in the top 10; obsolete results (a superseded, archived, tombstoned or stale record in a current answer); unauthorized exposure (a record, or a `supersededBy` id, outside the caller's grants); errors; search p50/p95 latency; response bytes p50/p95 with a token estimate labelled as bytes÷4 (no tokenizer); full-record fetches needed after retrieval; pages and partial pages to exhaust the sparse filter; indexing and update cost; cold start (open plus first search).
  - S14.4 `npm test` runs the corpus with no filler and fails on any unauthorized exposure, any obsolete result in a current answer, any unexpected error, any error case that does not fail with its code, or any drift of the quality numbers from the committed baseline (`eval/retrieval/baseline.json`).
  - S14.5 `npm run eval -- --filler <n> --out <file>` runs the same corpus with n deterministic irrelevant memories added, and the manual CI benchmark job runs it at 10,000.
  - S14.6 The lexical baseline report (`eval/retrieval/baseline.md`) is committed with the commit it ran at, Node, OS and CPU. It shows every threshold recorded in `90-decisions.md` (2026-10-27) next to the measured value and whether it is met; none is adjusted after the run.
Out of scope: compact responses, embeddings, rank fusion and any retrieval change (Stage 4); an LLM judge; real or personal data in fixtures; QMD or any researched project as a dependency.

## S15 — Agents retrieve compact, bounded results and fetch full records only when needed
Status: done
Delivers: Stage 4A. A caller that wants candidates rather than whole records, typically an agent with a context budget, runs `retrieve`. For each match it receives the identity, state, a bounded excerpt, evidence refs and why it matched, and the response has a fixed upper size whatever the stored content. It then calls `get` for the records it needs. `search` is unchanged.
Touches: contracts (`RetrieveQuery`, `RetrieveItem`, `RetrieveResult`, `StorageProvider.retrieve`, capability `retrieve.lexical`); model (retrieve validation and bounds); storage-sqlite (retrieve over the existing FTS index, excerpts through FTS5 `snippet`); service (`retrieve`, with the same authorization as `search`); sdk; cli (`retrieve`); http (`POST /v1/retrieve`); mcp (`memory_retrieve`); conformance; eval (the harness also measures `retrieve`); design (10-design, 20-contract)
Depends on: S14
Acceptance:
  - S15.1 `retrieve({ text, namespaces?, kinds?, states?, metadata?, limit?, excerptChars?, cursor? })` returns `{ items, nextCursor, completeness, partialReason? }`. `text` is required. `limit` defaults to 10, at most the smaller of 50 and the configured `maxPageSize`; `excerptChars` defaults to 280, at most 1,000. These are fixed bounds, so larger values are `ValidationFailed`, like any other invalid input. Namespace authorization, state defaults and filters match `search` with the same input; order matches `search` until S17 changes how `retrieve` ranks.
  - S15.2 Each item is `{ id, revision, namespace, key, kind, state, updatedAt, contentBytes, excerpt: { text, truncated }, evidence: { refs, omitted }, supersededBy: { ids, omitted }, match: { score, terms } }`.
    - The excerpt comes from the content column only, never from metadata. It is taken around the first matched term, or from the start of the content when no term matched in the content. It is cut in code at a code-point boundary to at most `excerptChars` code points (SQLite's `snippet` bounds tokens, not characters, so it cannot be the bound). `truncated` is true whenever the excerpt is not the whole content.
    - At most 5 evidence refs of at most 256 characters each are listed. A longer ref is counted in `omitted`, never truncated, and so are the refs past the fifth.
    - At most 8 readable `supersededBy` ids are listed; the rest are counted.
    - Metadata, provenance origin and reason, and links are never included.
  - S15.3 `match.terms` lists the query words the record matched. `match.score` orders results and is documented as a rank, not a confidence or probability. The score uses index-wide term statistics (BM25), so it is comparable only within one result and reveals no record content. `match.terms` is computed from the returned record alone.
  - S15.4 The serialized result never exceeds 65,536 bytes. A page stops before an item that would cross that bound and returns a `nextCursor` that resumes at that item, so nothing is dropped. Every field is bounded, so every item fits on its own.
  - S15.5 A record outside the caller's grants never contributes an item, an excerpt, a matched term, a `supersededBy` id or an evidence ref. Conformance checks this on every adapter, including a caller who can read only one of two namespaces.
  - S15.6 `get(id)` on any returned id returns the full record at the returned revision, and the eval reports full-record fetches needed per query. `search` results, codes and order are byte-for-byte unchanged on the S14 corpus and in the existing conformance scenarios.
  - S15.7 On the S14 corpus at 10,000 filler memories, `retrieve` meets the S14 response-size target (bytes p95 ≤ 32 KiB at limit 10), and the large-content query stays within the S15.4 bound. The report shows `search` and `retrieve` side by side.
Out of scope: changing what matches or how it ranks (S17); any change to `search`; embeddings.

## S16 — Search and retrieve bound the SQLite work they start
Status: done
Delivers: Stage 4B. A broad query or a selective filter can no longer make one call do unbounded SQLite work while the scan budget reports it as bounded. The work SQLite does before the first row is measured. The smallest changes that bound it are made without changing order, authorization, pagination or completeness.
Touches: storage-sqlite (query shapes, scope predicates, indexes through a forward-only migration); eval (a work benchmark at 10,000, 50,000 and 100,000 memories); design (10-design, and 20-contract where it describes the scan budget)
Depends on: S15
Acceptance:
  - S16.1 A benchmark (`npm run eval -- --work`) runs the storage adapter's SQL directly, not through the SDK, and reports the time to the first row and to a full page at each size. It covers six query shapes, each with its `EXPLAIN QUERY PLAN`: a term matching most memories; a rare term; a term within one namespace; a namespace prefix with no text; all readable namespaces with no text; and a selective metadata filter. The report is committed with its environment.
  - S16.2 A namespace prefix pattern (`a/*`) reaches SQLite as a range on `namespace` that an index can use, not as `substr`. It returns exactly the rows it returned before; unit tests cover boundary names such as `a`, `a/b`, `a-b`, `ab` and `a0`.
  - S16.3 A listing with no text over all readable namespaces reads rows in order from an index instead of sorting the whole table, but only if the S16.1 benchmark shows it at least twice as fast to the first row at 50,000. This is a fixed decision rule, not a quality target. Otherwise the decision records the measurement and the index is not added.
  - S16.4 If S16.1 shows the time to the first row at 100,000 for a term matching most memories above the S14 latency target (50 ms), a text query examines at most the scan budget of FTS candidates, in rank order. In that case:
    - Candidates filtered out by scope, state or kind count towards the budget.
    - A page that stops at the budget is `partial` with `scan_budget`, and its cursor resumes after the last candidate examined.
    - The conformance and eval runs show which queries become partial.
    - This changes what the S6 scan budget counts, which the S16 decision records.
  - S16.5 Results, order, cursors, completeness and authorization are unchanged on the S14 corpus and in every existing conformance scenario. The only exception is pages that S16.4 makes partial, which the PR lists.
  - S16.6 The contract and design state what the scan budget bounds and what it does not. No time budget is claimed: a JavaScript timer does not interrupt a running SQLite statement, and `partialReason: 'time_budget'` is still never produced.
Out of scope: paginated `history` (a response-size concern, deferred with the reason in 90-decisions); worker threads or a second connection for search; changing the scan budget's default.

## S17 — Retrieve ranks memories that share some of the question's words, measured on held-out queries
Status: done
Delivers: the quality part of Stage 4. Stage 3's misses are lexical: every word is required and word forms differ. So `retrieve` stops requiring every word of the question and matches word forms (`cached` finds `caches`), and a measured precision rule keeps unrelated memories out. Paraphrased questions then find their memories with no model, download or network. `search` keeps its exact, every-word semantics. Vector and hybrid retrieval (4C) are deferred with a trigger in 90-decisions.
Touches: storage-sqlite (a second FTS5 table with the Porter stemmer, maintained in the same transaction as the record, created and filled by a forward-only migration); service and contract (retrieve matching semantics); eval (held-out queries, retrieve quality per category, index size and write cost); design (10-design, 20-contract)
Depends on: S15, S16
Acceptance:
  - S17.1 Held-out queries are committed before any S17 code runs against the corpus. They live in a separate file (`eval/retrieval/heldout.json`), in their own commit, with hand-written expected results. They cover paraphrase, correction, distractor and no-answer questions over the existing memories. Their results are reported separately and are never used to choose a parameter. The held-out results are the confirmation; S14 corpus results are reported as fitted, because S17.2 chooses on that corpus.
  - S17.2 `retrieve` matches a memory that contains any of the query words, under Porter stemming, ranked by BM25. A precision rule keeps unrelated memories out, for example a minimum share of the query words matched, or a cut relative to the best score. It is chosen by comparing the alternatives on the S14 corpus. The comparison is in the PR, and the rule is documented in the contract.
  - S17.3 On the S14 corpus without filler, `retrieve` meets the S14 targets:
    - exact recall@5 = 1.0
    - overall recall@10 ≥ 0.90
    - paraphrase recall@10 ≥ 0.70
    - MRR ≥ 0.75
    - non-relevant in the top 10 ≤ 2
    - no-answer queries returning anything ≤ 20%

    A missed target is reported as missed, with its value, and is not adjusted. Held-out results are reported next to these.
  - S17.4 Hard thresholds hold for `retrieve` on both query sets: no unauthorized exposure, no obsolete result in a current answer, no unexpected error.
  - S17.5 The stemmed index stays in step with the record.
    - After create, update, supersede, archive, restore, tombstone and purge, `retrieve` returns exactly the current state (conformance).
    - A purge leaves no row for the memory in either FTS table.
    - The migration fills the new table from current records in one transaction. Opening a store at the previous schema migrates it, and a test checks the row counts.
  - S17.6 At 10,000 filler memories, `retrieve` p95 stays within the S14 latency target (50 ms). The report shows the database size and write latency before and after the second index, and the S16.1 benchmark is re-run for `retrieve` at 100,000.
  - S17.7 `search` results, codes and order are unchanged on the S14 corpus and in every existing conformance scenario.
Out of scope: embeddings, vector indexes, rerankers, query expansion and LLM ranking (deferred with a trigger in 90-decisions); synonyms (`toggles` for `flags`); changing `search`.

## S18 — Measure whether a local embedding model answers what lexical retrieval cannot
Status: done
Delivers: Stage 5, measurement first. Before any product code, the eval shows whether vector or hybrid ranking with a small local model finds paraphrased answers and leaves no-answer questions empty, on the S14 corpus and on held-out questions. The result decides whether S19 and S20 are built (90-decisions, Stage 5).
Touches: eval (a second held-out set, embedding runs, ranking comparison, model cost; `eval/embed/` with its own package.json and lockfile pinning `@huggingface/transformers`, outside the root install); design (90-decisions)
Depends on: S17
Acceptance:
  - S18.1 A second held-out set (`eval/retrieval/heldout-2.json`) is committed in its own commit before any embedding run, with hand-written expected results over the existing memories: at least 12 no-answer, 12 paraphrase and 6 distractor questions. It is reported and never used to choose, like `heldout.json`.
  - S18.2 `npm run eval -- --embed <model>` embeds each corpus memory's content and each query with the named model through `@huggingface/transformers`, in-process, from a local model cache. It downloads only with `--allow-download`. The package is installed only under `eval/embed/`, so `npm ci`, `npm test` and CI never install it or load or download a model. The report records the package version, each model's revision (commit sha), dtype (fp32) and query prefix (bge's retrieval instruction; none for MiniLM). Similarity is exact cosine in the eval code; no file under `src/` changes.
  - S18.3 The report compares, on the corpus (fitted) and on both held-out sets, every metric S14 reports, for:
    - S17 lexical;
    - vector only, at each floor of a fixed grid (0.30 to 0.80 in steps of 0.05);
    - reciprocal rank fusion (k = 60) of the S17 list and the vector list, cut to depth 50 each, at each floor;
    - the same fusion with S17's word-share rule relaxed to any word, at each floor;
    - vector-gated fusion: the fused list keeps only memories whose vector clears the floor, with and without the relaxed share, at each floor.

    It covers `Xenova/all-MiniLM-L6-v2` and `Xenova/bge-small-en-v1.5`, and no reranker.
  - S18.4 The model and rule are chosen on the corpus alone, among the rules meeting every corpus condition: recall@10 ≥ 0.90, exact recall@5 = 1.0, paraphrase recall@10 ≥ 0.70, MRR ≥ 0.75, non-relevant in the top 10 ≤ 2 and no-answer ≤ 20%. Among those, the highest recall@10 wins, then MRR, then the fewest non-relevant. When none qualifies, the report names the best rule by the same order without the conditions, and the gate fails. The held-out results of the chosen rule are shown beside it. A vector-only rule is built in S20 as a rule whose lexical list has depth 0.
  - S18.5 Gate. It passes when a rule qualifies under S18.4 and the chosen one keeps recall@10 ≥ 0.90 and no-answer ≤ 20% on each held-out set. The S17.4 hard thresholds hold for every rule. A failed gate is reported as failed with its values.
  - S18.6 For each model the report gives: size on disk, cold start (load plus the first query embedding), query-embedding p50 and p95, document-embedding throughput, and exact-cosine time over 10,000 and 100,000 random unit vectors of the model's dimensions, with Node, OS and CPU.
  - S18.7 A 90-decisions entry records the chosen model, rule, floor and depth, or the failed gate. With a failed gate, S19 and S20 are not started and this plan is re-run.
Out of scope: product code; rerankers; query expansion; fine-tuning; hosted embedding APIs.

## S21 — Measure whether a reranker separates questions with no answer from paraphrased ones
Status: done
Delivers: Stage 5, measurement again. Before any product code, the eval shows whether a small local reranker, which reads the question and each candidate memory together, keeps paraphrased answers while giving an agent nothing for a question no memory answers. The result decides whether Stage 5 builds anything or closes with S17's lexical retrieval (90-decisions, Stage 5 re-plan).
Touches: eval (a reranker runner in `eval/embed/` on the pinned `@huggingface/transformers`; reranking over S18's candidate lists; costs; `eval/retrieval/rerank.md`); design (90-decisions)
Depends on: S18
Acceptance:
  - S21.1 The corpus, `heldout.json` and `heldout-2.json` are scored as in S18 and are not changed. Configurations are chosen on the corpus alone; both held-out sets are reported beside the chosen one and choose nothing.
  - S21.2 `npm run eval -- --rerank <model>[,<model>] [--allow-download]` scores each pair of query text and candidate memory content with the named cross-encoder, through `@huggingface/transformers` 4.3.2 under `eval/embed/`, in-process and from the local model cache. It downloads only with `--allow-download`. Relevance is the sigmoid of the model's logit. The models are `Xenova/ms-marco-MiniLM-L-6-v2` at `a09144355adeed5f58c8ed011d209bf8ee5a1fec` and `Xenova/ms-marco-TinyBERT-L-2-v2` at `b76bb5e1fefd66aa36cd108622d768e86c015ff1`, both fp32. The report records the package version, each model's revision, dtype and maximum input tokens. No file under `src/` changes, and tests use a stand-in scorer, so CI loads no model.
  - S21.3 For each reranker, the report compares every S14 metric on the corpus and both held-out sets for every configuration of:
    - a candidate source: (a) S17's `retrieve` list; (b) S17's list with the word share relaxed to any word; (c) reciprocal rank fusion (k = 60) of (b) and the MiniLM vector list at floor 0.30, each cut to depth 50;
    - a depth D of 10, 20 or 50 candidates, reranked by relevance;
    - a threshold t of 0.01, 0.02, 0.05, 0.1, 0.2, 0.3, 0.5 or 0.7. A candidate is kept when its relevance is at least t. Ties go to the candidate's source rank, then the ref, and the list is cut to the query's limit.

    S17 lexical and S18's best rule (MiniLM RRF ≥ 0.40) are shown as reference rows.
  - S21.4 A configuration qualifies when it meets every S18.4 corpus condition (recall@10 ≥ 0.90, exact recall@5 = 1.0, paraphrase recall@10 ≥ 0.70, MRR ≥ 0.75, non-relevant in the top 10 ≤ 2, no-answer ≤ 20%) and the cost condition. The cost condition is that model time p95 per corpus query is ≤ 50 ms: reranking at its depth, plus query embedding for source (c). Among qualifying configurations, the highest recall@10 wins, then MRR, then the fewest non-relevant, then the smaller model, then the smaller depth. When none qualifies, the report names the best configuration by the same order without the conditions.
  - S21.5 Gate. It passes when a configuration qualifies under S21.4 and the chosen one keeps recall@10 ≥ 0.90 and no-answer ≤ 20% on each held-out set. The S17.4 hard thresholds hold for every configuration on every set. A failed gate is reported as failed, with its values.
  - S21.6 For each reranker, the report gives the size on disk, the cold start (load plus the first scoring), and scoring p50 and p95 per query at each depth, with Node, OS and CPU. Scoring time depends on depth, not store size, so there is no filler run.
  - S21.7 A 90-decisions entry records the chosen reranker, source, depth and threshold, or the failed gate. Either way, S19 and S20 are not started and the plan is re-run with the result:
    - with a passed gate, to add the reranker to the contract and plan its build, keeping S19 and S20 only if the chosen source is (c);
    - with a failed gate, to close Stage 5 with S17's `retrieve` and retire S19 and S20.
Out of scope: product code; contract changes; LLM ranking; fine-tuning; hosted APIs; rerankers over 100 MiB in fp32; quantized models; new or changed query sets.

## S27 — Import a committed tree from a Git repository
Status: done
Delivers: `planGitSource` and `syncGitSource` for a first import, and the `memorykit source plan` and `memorykit source sync` commands. They read one commit of a configured source into memories with provenance, chunking, front matter and the secret guard.
Touches: workflow (git source), cli, sdk exports, profile schema, conformance, docs ([design](45-git-memory-sources.md))
Acceptance:
  - S27.1 A plan over a fixture repository lists what would be created, skipped (with type, size, secret, unmapped or front-matter reasons) and chunked, and makes no writes. Running sync creates exactly that set. Each record carries a key, a namespace, `metadata.source`, provenance and evidence that name the commit, path and blob.
  - S27.2 Running the sync again at the same commit makes no writes. A crash injected mid-import resumes by replay, with no duplicate records or revisions.
  - S27.3 A 570 KB transcript becomes ordered sections, each within `chunkBytes`, whose concatenation equals the original text. A 5 MiB file is skipped and reported.
  - S27.4 Uncommitted and untracked edits in the working tree are not read. The repository's files, index, refs and config are byte-identical after sync. A configured `textconv` or filter driver is not run.
  - S27.5 Excluded paths (`Journal/**` in the fixture) never appear in records, plans or reports beyond a count. A file with a private-key block is skipped by rule.
  - S27.6 Imported records are found by `retrieve`, `browse` and `context` in their mapped namespace, and not from any other namespace.

## S28 — Follow later commits without overwriting curation
Status: done
Delivers: incremental sync from the stored cursor through every rule in the table above, including rename to supersede, delete to archive, conflict reporting and force-push recovery, plus a `memorykit source status` report.
Touches: workflow (git source), cli, conformance, docs
Depends on: S27
Acceptance:
  - S28.1 Editing, renaming and deleting files across three commits produces updates, a supersede and an archive. Every memory's history shows the commit that caused it.
  - S28.2 A record corrected through `update` after import is reported as `conflict` when its file changes upstream, and keeps its corrected content and revision.
  - S28.3 A candidate source re-queues a changed record for review. An accepted source keeps it accepted, and a review decision is never reversed without a content change.
  - S28.4 After a force push that drops the cursor commit, sync reconciles the whole tree, produces the same records as a fresh import of the new tip, and creates no duplicates.
  - S28.5 Hitting a bound returns `partial` with the cursor unchanged. The next run completes, and the result equals an unbounded run.
  - S28.6 Status reports each source's ref, its last applied commit, its lag in commits, and its counts of skipped records, conflicts and archives. It shows no document content.

## S29 — Keep sources current automatically
Status: done
Delivers: profile sources with `auto: true` stay current without anyone running a command.
Touches: hosts (SessionStart), cli (`source sync --due`), http, mcp, doctor, docs
Depends on: S28
Acceptance:
  - S29.1 The SessionStart hook does a bounded check (one `rev-parse` per due source, under 200 ms in total). It starts at most one detached sync per store under a lease, and never delays or fails the host session. The next prompt's recall sees the new commit's documents.
  - S29.2 Two hosts starting at once run one sync. A sync whose holder crashed is taken over after its lease expires.
  - S29.3 HTTP `POST /v1/sources/{id}/sync` and `GET /v1/sources/{id}`, and MCP `memory_source_status`, act only on configured ids. Any path, ref or URL in a request is rejected.
  - S29.4 `doctor` reports unreachable repositories, refs that do not resolve, failed fetches, conflicts and lag, without document content.
  - S29.5 The docs give a source configuration for a Notes-style repository. It sets explicit includes, excludes `Journal/**` and `raw/**` by default, and maps `project` values to namespaces. The docs also give a cutover and rollback runbook, along with the optional user-owned `post-commit` hook line. MemoryKit installs nothing in the source repository.

## S30 — Measure the floor of one provider call
Status: done
Delivers: the p50 and p95 of a minimal-prompt call for each supported provider and profile, deciding whether the 10 s cold p95 limit is reachable at all ([design](46-cold-recall-latency.md)).
Touches: scripts, docs/validation (no product code)
Depends on: S29
Acceptance:
  - S30.1 The report gives one-call p50 and p95 for Codex (fresh and seeded catalog) and Qwen (weights unloaded and resident), at least 30 samples each, with executable version, host, GPU state and load.
  - S30.2 Failed and timed-out samples are kept and counted, never dropped.
  - S30.3 A 90-decisions entry records whether each provider's one-call p95 is at most 8 s. A provider above it is recorded as unable to meet the limit, and S31 to S33 are not planned for it.
Out of scope: changing prompts, models, the 10 s limit or any gate.

## S31 — Measure candidates without the expansion call
Status: done
Delivers: whether S17 lexical, MiniLM vectors or RRF find, without a model call, every record the expansion call finds on the 58 cases.
Touches: scripts, eval/retrieval, docs/validation (no product code)
Depends on: S30
Acceptance:
  - S31.1 For each of the 58 cases and 1,000 fillers, the report lists the expansion call's candidate set and each local source's at depths 16 and 24, scored by recall of the records the case needs.
  - S31.2 No case loses a needed record against expansion, and with oracle selection no case admits an irrelevant record.
  - S31.3 The decision entry names the chosen source and depth, or records that expansion stays.
Out of scope: product code; a similarity floor as the final answer (S18 and S21 stand).

## S32 — Measure one read that selects and verifies
Status: done
Delivers: whether a single call returning indices and exact quotes, under the existing deterministic validators, keeps the S26 quality.
Touches: examples (adapter prompts), scripts, docs/validation
Depends on: S31
Acceptance:
  - S32.1 On the 58 cases resident Qwen 2.5 7B passes at least 52 (the S26 shipped-verifier result), with no unsupported context and the adversarial no-answer case returning nothing. Codex is not measured: S30 excluded `gpt-6-sol` and `gpt-6.1-sol` is unavailable.
  - S32.2 The report gives each phase's p50 and p95, and the end-to-end cold p95 against 10,000 ms.
  - S32.3 A 90-decisions entry records pass or fail. A failed gate keeps the separate verification call.
Out of scope: removing quote or revision validation; raising any deadline.

## S33 — Build and qualify what S31 and S32 passed
Status: retired (nothing to build: S31 and S32 failed for Qwen; 90-decisions 2026-11-13)
Delivers: the chosen candidate source and single read, qualified under the full S26 gate.
Touches: workflow (recall), providers, doctor, docs
Depends on: S32
Acceptance:
  - S33.1 Only the parts that passed S31 and S32 are built, behind a new provider identity.
  - S33.2 The full 58-case uncached gate with 1,000 fillers, native Codex and Claude Code hosts, installed doctor readiness and migration/rollback all pass against the built package.
  - S33.3 If cold p95 is still above 10,000 ms, a 90-decisions entry records the remaining gap and daily automatic recall stays opt-in. The limit is not changed.
Out of scope: publication, personal ingestion, global installation cutover.

## S34 — A third held-out set, written before any 4C candidate runs
Status: done
Delivers: a clean confirmation set for S35 ([design](48-hybrid-retrieval.md)). `heldout.json` and `heldout-2.json` were reported in S18 and S21, and S35's candidates were shaped by their failures, so they no longer confirm on their own.
Touches: eval (`eval/retrieval/heldout-3.json`, S17 lexical baseline on it); no product code
Depends on: S17
Acceptance:
  - S34.1 `eval/retrieval/heldout-3.json` is committed in its own commit, over the existing corpus memories, with hand-written expected results: at least 20 no-answer, 15 paraphrase and 8 distractor questions. The no-answer questions include near misses: the right topic for the wrong project or person, and names that occur in the store in unrelated memories.
  - S34.2 No embedding, reranking or new gate runs against it before it is committed. Only S17's lexical `retrieve` is scored on it, and that baseline is reported beside the existing sets.
  - S34.3 The corpus, `heldout.json` and `heldout-2.json` are unchanged.
  - S34.4 The PR lists every question with its expected result, for the owner to review before merge.
Out of scope: embeddings; rerankers; changing any existing query set or bar.

## S35 — Measure answerability candidates S18 and S21 did not try
Status: done
Delivers: whether any untried ranking empties no-answer questions while keeping paraphrase recall, on four sets, before any product code. The result decides whether S36 to S38 are built or #32 closes with option (a) ([design](48-hybrid-retrieval.md), 90-decisions 2026-12-11).
Touches: eval (`eval/embed/` on its pinned `@huggingface/transformers`; margin, veto and reranker runners; `eval/retrieval/hybrid.md`); design (90-decisions)
Depends on: S34; the owner's approval of the model list and measured sizes
Acceptance:
  - S35.1 Before any download, the report lists each model with its revision, dtype and size, within 150 MiB on disk per model and 600 MiB in total (owner, 2026-12-11). `npm run eval -- --embed` and `--rerank` download only with `--allow-download`. `npm ci`, `npm test` and CI install no model package and load no model. No file under `src/` changes.
  - S35.2 The grid is committed before any run: S18's candidate sources at depth 50; MiniLM and bge-small as reference rows; up to four larger embedders; the store-relative margin (cosine minus the mean of the query's similarities at ranks 11 to 50) on a fixed grid; the contradiction veto at θ ∈ {0.01, 0.05, 0.10}; rerankers above 100 MiB or quantized, at S21's thresholds; and the combinations in the design.
  - S35.3 Every configuration is scored on the corpus, `heldout.json`, `heldout-2.json` and `heldout-3.json` with every S14 metric. Selection uses the corpus alone, by S18.4's order: among configurations meeting exact recall@5 = 1.0, recall@10 ≥ 0.90, paraphrase recall@10 ≥ 0.70, MRR ≥ 0.75, non-relevant in the top 10 ≤ 2, no-answer ≤ 20% and model time p95 ≤ 50 ms per query, the highest recall@10, then MRR, then the fewest non-relevant, then the smaller model.
  - S35.4 Gate. It passes when a configuration qualifies under S35.3 and the chosen one meets no-answer ≤ 20%, recall@10 ≥ 0.90 and paraphrase recall@10 ≥ 0.70 on each held-out set. The S17.4 hard thresholds hold for every configuration on every set. A failed gate is reported as failed, with its values.
  - S35.5 For each model the report gives size on disk, cold start, per-query model time p50 and p95, and document embedding throughput, with Node, OS and CPU.
  - S35.6 A 90-decisions entry records the chosen configuration or the failed gate. With a failed gate, #32 is closed with option (a), the missed target is recorded as accepted, and S36 to S38 are retired unbuilt.
Out of scope: product code; contract changes; hosted APIs; fine-tuning; LLM ranking; changing any query set or bar after a held-out score is seen.

## S36 — Vectors stay in step with every record (SQLite)
Status: retired (S35 gate failed; 90-decisions 2026-12-11)
Delivers: an optional embedder and a vector per current memory in the store's own database, kept fresh after every write and removed by purge, with no change to what `retrieve` returns yet.
Touches: contracts (`Embedder` port, `StoreConfig.embedder`, `StoreStatus.vectors`, `syncVectors`); storage-sqlite (schema 5 `memory_vectors`, migration 5); embedder adapter on its own package export (chosen in S36 between `@huggingface/transformers` and ONNX Runtime directly) as an optional peer dependency; a deterministic hash embedder for tests; service (background indexer after commit); cli (`vectors sync`, model fetch); conformance; design (10-design, 20-contract)
Depends on: S35 (gate passed)
Acceptance:
  - S36.1 Importing the root package does not load the embedder module or its dependency (test). The root package's `dependencies` are unchanged.
  - S36.2 The model loads from the local cache only. Download happens only through the fetch command or `allowDownload: true`, and a test with networking blocked shows `retrieve` and writes never reach the network.
  - S36.3 After create, update, supersede, archive, restore, tombstone and purge, and once sync has run, `memory_vectors` holds exactly one vector per current readable memory at its current revision for the configured model (conformance). A purge removes the memory's vectors in the same transaction.
  - S36.4 Opening a schema 4 store migrates it to schema 5 forward-only with no vectors; sync fills them. Opening a store does not load the model.
  - S36.5 Embedding never runs inside a write transaction. A write's latency with an embedder configured stays within the S17.6 write figure.
  - S36.6 The report gives, per OS, the installed size of the optional dependency tree and of the chosen model, and the database size per 10,000 vectors.
Out of scope: changing `retrieve`'s results; PostgreSQL; approximate indexes.

## S37 — Hybrid `retrieve` with the rule S35 chose
Status: retired (S35 gate failed; 90-decisions 2026-12-11)
Delivers: `retrieve` ranks by lexical and vector lists fused by RRF and returns only memories that pass S35's answerability gate, with an honest fallback to S17 lexical when no embedder is available.
Touches: storage-sqlite (hybrid read: filters, both lists, fusion, gate, cursor); service and contract (`ranking`, `match.similarity`, `match.terms` may be empty, `retrieve.hybrid`, `cursor_needs_embedder`); http, mcp and cli (expose `ranking`); eval (product-path run); design (10-design, 20-contract)
Depends on: S36
Acceptance:
  - S37.1 With no embedder configured, `retrieve` results, codes and order are identical to S17's on every query set and in every existing conformance scenario, and `ranking` is `{ method: 'lexical', reason: 'no_embedder' }`.
  - S37.2 With the embedder, the product path reproduces S35's chosen figures on all four sets within 0.01, and every S35.4 bar holds.
  - S37.3 A missing model answers lexically with `embedder_unavailable`; a query embedding over 1,000 ms answers lexically with `query_timeout`; a hybrid cursor without the embedder fails with `ValidationFailed`, `details.reason = "cursor_needs_embedder"`.
  - S37.4 With the model warm and 10,000 filler memories, `retrieve` p95 ≤ 50 ms. The report gives 100,000 too, and the cold start of a one-shot CLI call.
  - S37.5 `search` results, codes and order are unchanged (S17.7). `RetrieveResult` stays within 65,536 bytes.
  - S37.6 With an embedder configured, hybrid is the default, with no per-query switch (owner, 2026-12-11).
Out of scope: PostgreSQL; approximate indexes; a reranker unless S35 chose one.

## S38 — Hybrid retrieve on PostgreSQL, or a recorded limitation
Status: retired (S35 gate failed; 90-decisions 2026-12-11)
Delivers: the same vectors and hybrid rule on the PostgreSQL provider, declared only if it meets the bars there.
Touches: storage-postgres (`bytea` vectors table, exact cosine in TypeScript, migration); conformance; eval (PostgreSQL run); design (10-design, 20-contract)
Depends on: S37
Acceptance:
  - S38.1 The S36.3 freshness and purge scenarios pass on PostgreSQL.
  - S38.2 The S35 rule run against PostgreSQL is scored on all four sets. `retrieve.hybrid` is declared only if every S35.4 bar holds; otherwise the provider does not declare it, answers lexically, and a limitation records why.
  - S38.3 No PostgreSQL extension is required.
Out of scope: `pgvector`; approximate indexes; Markdown storage.
