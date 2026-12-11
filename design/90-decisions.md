# Decision log

Append-only. Newest at the top. The rejected alternatives are the point — without them, every future session relitigates the same choice.

## 2026-12-11 — S35 gate failed: no untried ranking empties no-answer questions on the held-out sets; #32 closes with option (a), S36 to S38 retired unbuilt

- **Context:** S35 scored the grid committed in `907fd3b` before any model ran: 7,224 configurations in 116 shapes over five sources at depth 50 (S17's list, any-word, vector, and both RRF fusions), the store-relative margin, the contradiction veto at θ ∈ {0.01, 0.05, 0.10} and `mixedbread-ai/mxbai-rerank-xsmall-v1` (q8) at S21's thresholds, with the four embedders of the entry below. Every configuration was scored on the corpus, `heldout.json`, `heldout-2.json` and `heldout-3.json`. Node 26.12.1, win32, i7-11850H. Report: `eval/retrieval/hybrid.md`; two full runs gave the same verdict and the same figures.
- **Result:** the gate failed.
  - No configuration meets every S35.3 corpus condition with the cost. The configuration named by S35.3's order is S17 with any word, veto off, mxbai ≥ 0.1: corpus recall@10 1, MRR 0.985, non-relevant 0.758, no-answer 0.250, model time p95 5,629 ms.
  - Held-out, it fails every no-answer bar: `heldout.json` 1.000, `heldout-2.json` 0.615, `heldout-3.json` 0.875, against ≤ 0.20. `heldout-2.json` recall@10 is 0.667 and paraphrase recall@10 0.500.
  - Among the configurations nearest to qualifying (one corpus condition failed), corpus no-answer reaches 0 only with the veto at θ 0.05 and the reranker ≥ 0.1, on any source; their one failure is the cost. Those configurations lose recall on every held-out set: `heldout.json` 0.722 with no-answer 0.750, `heldout-2.json` 0.524 to 0.571, `heldout-3.json` 0.556 to 0.593.
  - Without the reranker, the nearest are arctic or bge-base on the any-word source at margin ≥ 0 (corpus recall@10 0.955 to 0.970, model time p95 under 9 ms) and the vector sources with the veto at θ 0.05 (corpus recall@10 0.939). Both keep corpus no-answer at 0.750 and held-out no-answer at 0.417 to 1.000.
  - The larger embedders do lift recall: arctic on the any-word source reaches `heldout-3.json` recall@10 0.926 and paraphrase 0.882.
  - The S17.4 hard thresholds hold for every configuration on every set.
- **Cost finding:** the reranker's p95 is inflated by the corpus's large-content memory (`arch-overview`, about 187,000 characters). The tokenizer reads the whole text before cutting it to 512 tokens and pads every pair in the batch to the longest, so a batch holding that memory takes 5 to 17 s and one without it about 0.1 to 0.3 s. Cutting each document to 8,000 characters before scoring gives identical scores (checked). A scratch run of the same grid with the cut text and the cost set to 0 (not committed; it changes no method or bar) finds 15 configurations meeting every other corpus condition. S35.3's order chooses S17 with any word, veto θ 0.05, mxbai ≥ 0.1, which fails the gate: `heldout.json` recall@10 0.722 and no-answer 0.750; `heldout-2.json` recall@10 0.524, paraphrase 0.286 and no-answer 0.231; `heldout-3.json` recall@10 0.556, paraphrase 0.412 and no-answer 0.333. None of the 15 passes every held-out bar, and no eligible configuration of the 7,224 does, whatever its corpus scores. The cost does not decide the verdict. A product reranker would cut text before tokenizing.
- **Consequence (S35.6):**
  - #32 closes with option (a): lexical `retrieve` (S17's rule) stays, and its no-answer miss (0.500 on the corpus and `heldout.json`) is recorded as accepted.
  - S36, S37 and S38 are retired unbuilt. Their ids are not reused. No product code, contract or dependency changed.
  - The eval harness (`eval/embed/`, `eval/retrieval/hybrid.ts`, `--hybrid`) and the five pinned models stay as measurement tools; the models stay out of the repository and out of `npm ci`.
- **Rejected:**
  - Choosing the veto-and-reranker rows that empty corpus no-answer questions: they fail recall@10 and no-answer on every held-out set, and choosing on held-out scores breaks S35.3.
  - Changing the grid, a bar or a held-out set after seeing the scores: forbidden by the stop rules of `48-hybrid-retrieval.md`.
  - Re-running with a pre-truncating reranker as the committed method: it changes cost only, and the check above shows cost does not decide the verdict.
- **Revisit:** a third round needs a new owner decision (the stop rules), for example a ranking with a learned no-answer signal or a different kind of candidate, measured on all four sets with its gate fixed before any run.

## 2026-12-11 — S35 model list: two reference rows, two larger embedders and one reranker, 517.4 MiB

- **Context:** S35 depends on the owner's approval of the model list with measured sizes, within 150 MiB per model and 600 MiB in total (the entry below). Sizes were read from Hugging Face's file metadata at each pinned revision, with no weights downloaded: the ONNX file for the dtype plus `config.json`, `tokenizer.json`, `tokenizer_config.json` and `special_tokens_map.json`. The method reproduces S18's on-disk sizes for both reference models (86.9 and 127.6 MiB). `eval/embed/.cache/` is empty, so the reference rows count against the total. The seven candidates within the per-model ceiling come to 754.7 MiB.
- **Chosen:** the owner approved this list:

  | Role | Model | Revision | dtype | Size |
  | --- | --- | --- | --- | --- |
  | Reference | Xenova/all-MiniLM-L6-v2 | `751bff37182d3f1213fa05d7196b954e230abad9` | fp32 | 86.9 MiB |
  | Reference | Xenova/bge-small-en-v1.5 | `ea104dacec62c0de699686887e3f920caeb4f3e3` | fp32 | 127.6 MiB |
  | Embedder | Xenova/bge-base-en-v1.5 | `4d6cd88e18e51a5e020c2c305726d76ada9c03cf` | q8 | 105.7 MiB |
  | Embedder | Snowflake/snowflake-arctic-embed-m-v1.5 | `e58a8f756156a1293d763f17e3aae643474e9b8a` | q8 | 105.7 MiB |
  | Reranker | mixedbread-ai/mxbai-rerank-xsmall-v1 | `b5c6e9da73abc3711f593f705371cdbe9e0fe422` | q8 | 91.5 MiB |

  The total is 517.4 MiB. The reference rows stay fp32 so they compare with S18. The larger embedders fit only as q8 (fp16 is 208.7 MiB), so their rows measure the quantized model. S35.1 measures every size again on disk after the download.
- **Rejected:**
  - `Xenova/bge-reranker-base`: 282.7 MiB quantized, over the 150 MiB ceiling (decision 2 of the entry below).
  - `Xenova/gte-base` (q8, 105.7 MiB): over the total with the rows above, and the same BERT-base architecture and size as bge-base.
  - `nomic-ai/nomic-embed-text-v1.5` (q8, 131.6 MiB): over the total with the rows above, the largest of the four, and it needs task prefixes on both queries and documents.
  - Raising the total to about 755 MiB to measure all four embedders: the owner kept 600 MiB.
  - Reference rows at q8 to make room: they would no longer compare with S18's fp32 rows.
- **Revisit:** if a download's measured size differs from the figure above by enough to break either ceiling, that model is dropped and the owner is told before any run.

## 2026-12-11 — Retrieval reopened toward vector or hybrid ranking (4C), measurement first

- **Context:** [issue #32](https://github.com/The-Running-Dev/SubZeroDev.MemoryKit/issues/32). Lexical `retrieve` returns something for 0.500 of the no-answer questions on the S14 corpus and on `heldout.json`, against S17.3's target of at most 20%. The stem de-duplication of 2026-12-10 left that figure unchanged. The owner chose option (b) of #32: a no-answer rate under 20% is required. That is the second condition of the Revisit line in the 2026-10-28 entry "S17 precision rule: share ≥ 0.5 and cut 0.35 without stopwords; the no-answer target is missed". The same condition fired once before, on 2026-10-28, and its measurements failed: S18 (MiniLM and bge-small vectors; best corpus no-answer 0.750) and S21 (two cross-encoders; best corpus no-answer 0.250). Stage 5 then closed with S17's `retrieve` and retired S19 and S20 (2026-10-28 entries "S18 gate failed", "S21 gate failed" and "Stage 5 closed with S17's `retrieve`").
- **Chosen:**
  - Reopen 4C through the Revisit line of the Stage 5 closure: a ranking method that, measured on the unchanged corpus and held-out sets, gets no-answer questions under 20% while keeping S18.4's recall conditions. The plan is [48-hybrid-retrieval.md](48-hybrid-retrieval.md), with slices S34 to S38 in `30-slices.md`.
  - Measure before building, with candidates S18 and S21 did not try: larger local embedders, a store-relative similarity margin, a lexical contradiction veto and rerankers above S21's 100 MiB limit or quantized. S34 commits a third held-out set before any of them runs. S35's gate is fixed in the plan before any run.
  - Product slices (S36 to S38) start only after S35 passes. A failed S35 gate closes #32 with option (a), recorded as an accepted miss.
  - The owner took the plan's five recommendations the same day: in-process ONNX as an optional peer dependency; a download ceiling of 150 MiB per model and 600 MiB in total, with the measured list shown before any download; PostgreSQL vectors as `bytea` scored in TypeScript, no extension; hybrid by default whenever an embedder is configured; `heldout-3.json` written in S34 and reviewed by the owner in its PR.
  - With no embedder configured, `retrieve` stays S17's lexical rule, byte for byte. The embedder is optional, so premise 6 and the brief's install-footprint and offline lines hold.
- **Rejected:**
  - Building the retired S19 and S20 as written: their gates failed, and they would ship a ranking that misses the same target.
  - Re-running the S18 or S21 grids: measured, and the result is recorded.
  - Lowering the no-answer bar or counting fewer no-answer questions: that is option (a), not (b).
  - A hosted embedding API as the default: it needs an account, a key and a network on every query, against the brief's install-footprint and offline lines. The owner chose in-process ONNX, so it is not measured or built.
  - A mandatory embedder: brief premise 6.
  - LLM ranking inside `retrieve`: S26's verifier already abstains at seconds per call, and `retrieve` has a 50 ms p95 target.
- **Revisit:** when S35 reports. A pass leads to S36, which reports the optional dependency's installed size before it ships. A fail closes #32 with option (a) and retires S36 to S38 unbuilt.

## 2026-12-10 — retrieve counts the query's distinct stems, not its distinct word forms

- **Context:** issue #33, from the review of #31. `retrieve` de-duplicated the query's words by lower-cased surface form, so `cache caches` was two words towards the half-share rule that one memory word satisfies. `20-contract.md` says "the query's distinct words".
- **Chosen:** de-duplicate by the tokens each word becomes under `memories_stem`'s own tokenizer (`porter unicode61 remove_diacritics 2`), read from an in-memory FTS5 table with that tokenizer, keeping the first form in query order. Stopwords are dropped before de-duplication, so a stopword cannot take the place of a content word with the same stem. "Distinct words" in the contract now means distinct stems. The S17.2 comparison was rerun: every quality figure on the corpus, the held-out queries and the rule table is unchanged, and the chosen rule stays.
- **Rejected:**
  - A Porter stemmer in TypeScript: it could drift from SQLite's tokenizer, and the index is what decides a match.
  - Keeping surface-form de-duplication: a query that repeats one word in several forms could keep a memory holding none of its other words.
- **Revisit:** if `memories_stem`'s tokenizer changes, `STEM_TOKENIZER` in `src/storage-sqlite/index.ts` changes with it.

## 2026-11-13 — Stage 5 re-plan closed: S33 retired, daily automatic recall stays opt-in

- **Context:** S30 excluded Codex (`gpt-6-sol` unmeasured, `gpt-6.1-sol` unavailable) and left resident Qwen 2.5 7B. S31 found no local candidate source that keeps every record the expansion call finds. S32 found one read passes 49 of 58 (gate 52) at cold p95 13,186 ms (limit 10,000 ms).
- **Chosen:** retire S33 unbuilt. Nothing passed S31 or S32 for Qwen, so there is no candidate source or single read to build or qualify. S26 stays as shipped: three serial calls, quality passes, cold p95 above 10 s on this host, so daily automatic recall stays opt-in and manual. The 10 s limit, verification, abstention, exact quotes and revision checks are unchanged.
- **Rejected:**
  - Building S33 anyway as an opt-in variant: it would ship a slower, lower-quality path than S26 for no gain.
  - Raising the limit or retuning prompts to pass: the stop rules forbid weakening the gate.
- **Revisit:** a faster host, a larger resident model, or a Codex model that passes S30's 8 s floor reopens S31 and S32 as new candidates (`scripts/measure-local-candidates.ts`, `scripts/verify-recall-quality.ts --single-read`) under a new slice id.

## 2026-11-13 — S32: one read fails the quality gate on Qwen; the separate verification call stays

- **Context:** S32 ran resident Qwen 2.5 7B (21 GPU layers, 4 threads, 4,096 context, 12 passages of 384 characters) with expansion kept (S31) and `select` returning indices with exact quotes, no `verify` call, under the unchanged quote and revision validators. 58 cases, SQLite, 1,000 newer fillers, uncached, zero retries ([report](../docs/validation/s32-single-read-qwen.md)). Codex was not measured: S30 excluded it.
- **Chosen:** record fail and keep the separate verification call. 49 of 58 pass, below the 52 the shipped verifier reached. Every failure is a wrongly empty selection or a missed second record; no case admitted unsupported context and the adversarial no-answer case returned nothing. Cold end-to-end p95 was 13,186 ms against 10,000 ms (p50 9,248): expansion p50/p95 2,321/3,968 ms, select p50/p95 6,850/10,122 ms. The single read removes one call, but its quoted output is slower than index-only selection and still misses the limit.
- **Rejected:**
  - Retuning the prompt until 52 pass: S32 measures one read as specified; a retuned prompt is a new candidate that needs its own held-out check, and the latency gap would remain.
  - Counting resident-weights timing as the cold result for hosts that unload Qwen: S30 measured that at p95 12.4 s for one call.
- **Revisit:** if a larger resident model or a faster Qwen host passes quality, rerun `scripts/verify-recall-quality.ts` with `--single-read`. S33 builds nothing from S31 or S32 for Qwen; daily automatic recall stays opt-in and the 10 s limit is unchanged.

---

## 2026-11-13 — S31: expansion stays; no local source finds every needed record

- **Context:** S31 replayed the expansion queries recorded by the S26 Codex run through the real `discover`, on a rebuilt store with 1,000 newer fillers, and compared its candidates with S17 lexical, MiniLM vectors and RRF at depths 16, 24, 32 and 50 ([report](../docs/validation/s31-local-candidates.md)). No provider was called. 58 cases, 49 with a needed record; expansion found every one.
- **Chosen:** expansion stays. S31.2 fails for every source and depth. RRF is best and loses only `old-verbose` at every depth (the long task sentence buries "cycling equipment" for lexical and for MiniLM, and "bicycle" appears only in the expansion queries). Vectors alone also lose `deep-passage` (MiniLM truncates it); lexical alone also loses `old-paraphrase`, and at depth 16 `para-token-lifetime`. More depth does not help: the miss persists at 50. S32 (one read that selects and verifies) is the remaining route to fewer calls.
- **Rejected:**
  - Dropping expansion on RRF at depth 24 because 48 of 49 needed cases pass: S31.2 requires none lost, and the lost case is the paraphrased one expansion exists for.
  - Raising depth or adding a similarity floor to rescue `old-verbose`: depth 50 still misses it, and a floor is out of scope (S18 and S21 stand).
  - Reading oracle selection as proof that no irrelevant record is admitted: it admits only needed records by construction, so S32 is the real test.
- **Revisit:** if a stronger embedding model or a query rewrite that needs no model call recovers `old-verbose` and `deep-passage`, rerun `scripts/measure-local-candidates.ts`. The expansion queries are from `gpt-6.1-sol`; a resident Qwen expansion set was not replayed.

---

## 2026-11-12 — S30: one Codex call is already above 8 s; resident Qwen is not

- **Context:** S30 measured one minimal provider call, 30 samples per profile ([report](../docs/validation/s30-floor.md)). `gpt-6.1-sol`, the model S26 qualified, is rejected for this ChatGPT account, so Codex was measured as `gpt-6-sol`, a different identity.
- **Chosen:** apply the 8 s stop rule per provider profile. Codex `gpt-6-sol` is above it: p95 11,038 ms with a seeded catalog and 10,114 ms with a fresh one, so S31 to S33 are not planned for Codex, and it is recorded as unable to meet the 10 s limit with three serial calls or with one. Qwen 2.5 7B with weights resident is far below it (p95 884 ms) and continues into S31 to S33. Qwen with weights unloaded is above it (p95 12,445 ms), so Qwen is only a candidate where the host keeps the model resident.
- **Rejected:**
  - Calling the Codex result a model-wide finding: it is one window on one account for one identity, and `gpt-6.1-sol` was not measurable.
  - Reading the resident Qwen floor as a pass: the request was one passage, so it bounds real calls from below only, and Qwen failed S26 quality (52/58) with an index-only verifier.
  - Choosing another Codex model to keep Codex in the plan: that is a new provider identity and the owner's call.
- **Revisit:** if `gpt-6.1-sol` or another Codex model returns, rerun S30 for it with `scripts/measure-provider-floor.ts`; if resident Qwen fails S31 or S32, close the plan the same way.

---

## 2026-11-12 — Stage 5 re-planned for S26's cold recall latency (S30–S33)

- **Context:** S26 passes quality (Codex 58/58) and fails the unchanged 10 s cold p95 (Codex 37.8 s, Qwen 29.2 s). 99.6% of that time is three serial provider calls: expansion 39%, selection 32%, verification 28%. The Stage 5 closure concerned a model score as the final answer; it does not cover replacing a model call that only proposes candidates.
- **Chosen:** measure before building ([design](46-cold-recall-latency.md)). S30 measures one call's floor per provider and stops the plan for any provider above 8 s p95. S31 tests local candidates against the expansion call, S32 a single select-and-verify read, S33 builds only what passed and re-runs the full S26 gate. The 10 s limit and every verification, abstention, quote, revision and scope rule stay.
- **Rejected:**
  - Raising the 10 s limit: the owner kept it, and a looser gate would hide the shortfall.
  - Dropping independent verification outright: the index-only Qwen run admitted unsupported context for five queries.
  - Reopening S17's `retrieve` or a similarity floor: S18 and S21 stand.
  - Building an embedder first: nothing shows one call fits the budget, so S30 comes first.
  - A cache or prefetch as the fix: it helps repeats, and the gate is a cold, uncached run.
- **Revisit:** after S30, if a provider's one-call p95 is above 8 s, or after S32 if the fused read fails quality.

---

## 2026-11-10 — Git repositories become read-only memory sources (S27–S29)

- **Context:** The owner wants memories drawn from the private Notes repository that `/note` writes. Each save there commits a write-up, a companion and a verbatim transcript, with YAML front matter, straight to `main`. The owner asked for Git as a general source, not a Notes importer. The skill states that a save does not authorize memory ingestion. The only existing imports are claude-mem exports and MemoryKit archives. Markdown storage is a managed directory and cannot point at someone's own files.
- **Chosen:** a profile-configured Git source ([design](45-git-memory-sources.md)), on a fixed ref, with required include paths. It reads only committed objects through plumbing, with no checkout, hooks or filters. Each document, or each heading section above 32 KiB, is one memory keyed by source and path, carrying commit, blob and content-hash provenance. Later commits update, supersede or archive memories. A local edit is reported as a conflict and never overwritten. Sources are candidates by default; `accepted` is an explicit per-source choice for owner-curated repositories. A SessionStart check starts a detached, leased sync, so sources stay current without a daemon or anything installed in the source repository.
- **Rejected:**
  - A Notes-specific importer: the same mechanism serves any repository's docs.
  - Pointing Markdown storage at the repository: it is managed, and edits outside MemoryKit fail its integrity checks.
  - Reading the working tree: it would ingest unfinished, uncommitted text and depend on checkout state.
  - Installing a `post-commit` hook in the source repository: MemoryKit must not write to a source. A user may add one.
  - A background daemon or watcher: it adds a service to run; the session-start check covers the use.
  - A full YAML dependency: a bounded subset covers the front matter in use, and the runtime dependency list stays at one.
  - Accepting every source automatically: it conflicts with S22's review default for anything not explicitly owner-curated.
  - Purging on delete: deletion archives, and purging remains an owner action.
  - Re-importing over corrections: curation wins, as in claude-mem reconciliation.
- **Revisit:** if documents need memory links, if a non-text format is requested, or if one memory per section proves too coarse or too fine in retrieval evaluation over a Notes-shaped fixture. Ingesting the owner's real Notes repository is a cutover step after S29, not part of any slice. The S26 cold-latency blocker on daily automatic recall is unaffected.

## 2026-11-01 — Restore the portable end-user workflow

The owner clarified the general-purpose, cross-project/cross-LLM goal and authorized
implementation of capture/context and claude-mem migration. Add application workflows above
the authorized client, with standalone Claude/Codex adapters and optional model ports.
Keep core semantics, schema and lexical defaults. Experimental explicit embedding integration
does not invalidate failed S18/S21 measurements or restart retired S19/S20. See
[S22](40-portable-workflows.md) and [ADR-0002](../docs/decisions/0002-portable-memory-workflows.md).

## Open

- npm package name and scope.

Reopen any entry below only on a demonstrable contradiction or a genuine blocker (user, 2026-10-25).

---

## 2026-10-28 — Stage 5 closed with S17's `retrieve`; S19 and S20 retired unbuilt

- Context: S21's gate failed (entry below), and S21.7 asks for this re-run to close Stage 5 with S17's `retrieve` and retire S19 and S20. No embedder, vector or hybrid code was built; the store is at schema 4.
- Chosen:
  - Retire S19 and S20 by removing their unbuilt sections from `30-slices.md`, with a note at its top. Their text is in `git show 7366e48:design/30-slices.md`, and their ids are not reused.
  - Revert the Stage 5 additions PR #34 made to `10-design.md` and `20-contract.md`: invariants 20 and 21, the embedder, vector and hybrid signatures, `RetrieveResult.ranking`, `match.similarity`, `StoreStatus.vectors`, `syncVectors`, the `ServiceConfig` and `MemoryService` additions, `retrieve.hybrid`, `StoreConfig.embedder`, `HashEmbedder`, `TransformersEmbedder`, `POST /v1/vectors/sync`, `vectors-sync` and `--embedder`, `memory_vectors` and migration 5, the vector indexing control flow, the hybrid read step, the embedder modules and requirement, and the embedder failure modes.
  - Keep what PR #34 reconciled with code already built: `readable` on the storage `search` and `retrieve` signatures, schema version 4, the `memories_updated` index and migration 3, and "retrieval" in the storage-sqlite module row.
  - Add no slices. Stage 5 ends with S17's lexical `retrieve`, measured by S14, S17, S18 and S21.
- Rejected:
  - Leaving S19 and S20 as `todo`. `/next` reads S19's dependency line as S21 and S5, both done, and would start S19.
  - Marking them `done` or listing them under a landed index. They were never built, and the plan would then claim they were.
  - Building a reranker on S17's list, which halves corpus no-answer. It still fails the gate on every set (entry below).
  - Leaving the contract describing signatures nothing implements. The contract is the source of truth, and a later slice would build against it.
- Revisit: a ranking method that, measured on the unchanged corpus and held-out sets, gets no-answer questions under 20% while keeping S18.4's recall conditions (the S18 and S21 triggers). Re-planning then starts from the retired text and the PR #34 contract diff (`git show a210371 -- design`).

---

## 2026-10-28 — S21 gate failed: no reranker configuration gets no-answer questions under 20%; Stage 5 closes with S17 after a plan re-run

- Context:
  - S21 reranked three candidate sources (S17's list, S17 with any word, and their fusion with MiniLM vectors at floor 0.30), each at depths 10, 20 and 50 and eight relevance thresholds from 0.01 to 0.7.
  - Two cross-encoders, both `@huggingface/transformers` 4.3.2, fp32, measured on Node 26.12.1, win32, i7-11850H: `Xenova/ms-marco-MiniLM-L-6-v2` at `a091443` (87.5 MiB) and `Xenova/ms-marco-TinyBERT-L-2-v2` at `b76bb5e` (17.5 MiB). Report: `eval/retrieval/rerank.md`.
- Result: the gate failed.
  - No configuration meets every corpus condition. Across all 144 configurations, corpus no-answer is never below 0.250, against the ≤ 20% limit.
    - One of the 4 corpus no-answer questions (`none-scattered-words`) keeps `owner-billing` at every threshold up to 0.7.
  - The best configuration by S21.4's order is MiniLM, S17 with any word, depth 50, relevance ≥ 0.05.
    - Corpus: recall@10 0.939, paraphrase recall@10 0.857, MRR 0.924, no-answer 0.250, model time p95 2,561 ms.
    - `heldout.json`: no-answer 0.750.
    - `heldout-2.json`: recall@10 0.524 and no-answer 0.462.
  - The held-out sets confirm the floor. No configuration gets no-answer below 0.250 on `heldout.json` or below 0.231 on `heldout-2.json`.
  - Reranking S17's own list does help a little. MiniLM at depth 10, relevance ≥ 0.05, keeps corpus recall@10 at 0.909.
    - It halves corpus no-answer from 0.500 to 0.250 and lifts MRR from 0.870 to 0.909.
    - It leaves `heldout.json` no-answer at 0.500.
    - It cannot add what S17 misses: `heldout-2.json` recall@10 0.333.
  - Costs:
    - Reranking S17's own list costs model time p95 18–33 ms with MiniLM at depths 20 and 50, and ≤ 3.3 ms with TinyBERT.
    - The any-word and fused sources cost 0.96–2.6 s with MiniLM and 91–275 ms with TinyBERT.
    - The depth-10 figure on S17's list, 68.9 ms with MiniLM, is the first cell timed. It runs on a cold model because the runner does no warm-up; an earlier uncommitted run measured 17.6 ms for it. Tail timings also vary between runs.
    - TinyBERT never reaches paraphrase recall@10 0.70 on the corpus.
  - The S17.4 hard thresholds hold for every configuration on every set.
- Consequence (S21.7):
  - S19 and S20 are not started.
  - The plan is re-run with this result, to close Stage 5 with S17's `retrieve` and retire S19 and S20.
  - The Stage 5 re-plan's revisit, quantized rerankers, is not triggered: no configuration meets every quality condition.
- Departures from the slice:
  - S21 reuses S18's runner. `eval/retrieval/embed.ts` now exports how a query's lists are built and scored, rather than copying them. The test pins S17's reference row to `baseline.json`.
  - Each candidate's full content is scored, truncated by the tokenizer at 512 tokens, so the memory's start is kept.
  - Model time scores a query's candidates in one batch, padded to the longest pair. Long memories padded to 512 tokens cause the long tail on the any-word and fused sources. Scoring pair by pair might shorten it, but the outcome does not depend on cost, since no configuration meets the quality conditions.
- Rejected:
  - Choosing the best configuration anyway, or dropping the no-answer condition. The S18 and Stage 5 re-plan entries both rejected that, and no configuration reaches it even on the corpus it is chosen on.
  - Adding a larger reranker, a third held-out set or another threshold grid now. The grid was fixed before any run. The 0.25 floor holds up to relevance 0.7 for both models. Larger rerankers were rejected in the re-plan.
- Revisit: a reranker or ranking method that, measured on the unchanged sets, gets no-answer questions under 20% while keeping S18.4's recall conditions.

---

## 2026-10-28 — Stage 5 re-planned: measure a cross-encoder reranker (S21) before building anything; S17 stays if it fails

- Context: S18's gate failed (entry below), and that entry leaves this re-plan to choose between a reranker, a recall-first rule without the no-answer condition, and keeping S17.
  - On the corpus, 21 rules fail only the no-answer condition. On `heldout-2.json` the closest of them also misses recall@10 (0.857).
  - S17 lexical returns something for no-answer questions at 0.500 on the corpus, 0.500 on `heldout.json` and 0.308 on `heldout-2.json`. On `heldout-2.json` it reaches recall@10 0.429 and paraphrase recall@10 0.143 (`eval/retrieval/embed.md`).
- Chosen:
  - Measure a reranker first (S21), the path the Stage 5 entry's revisit names. A cosine floor does not separate a question with no answer from a paraphrase: MiniLM vector-only reaches no-answer 0 at floor 0.45 only by dropping paraphrase recall@10 to 0.571. A cross-encoder reads the question and the memory together and is trained to score relevance, so its score is the remaining candidate for a threshold that empties no-answer questions and keeps paraphrases. That is unverified, which is why it is measured before anything is built.
  - The rerankers are two MS MARCO cross-encoders published as ONNX for `@huggingface/transformers`:
    - `Xenova/ms-marco-MiniLM-L-6-v2`, 86.8 MiB fp32, revision `a091443`;
    - `Xenova/ms-marco-TinyBERT-L-2-v2`, 16.8 MiB, revision `b76bb5e`.

    Each is downloaded only with the user's approval.
  - Three candidate sources, so the result also says whether vectors are needed:
    - S17's list;
    - S17's list with any word;
    - that list fused with MiniLM vectors at floor 0.30.

    The first two need no embedder and no vector index.
  - The gate keeps S18's quality conditions unchanged. It adds a cost condition: model time p95 ≤ 50 ms per query, the S14 latency target. Reranking cost is fixed by depth, not store size, so it is known at measurement time.
  - The reranker's contract and build slices wait for S21's result. S19 now depends on S21 and is kept only if the chosen source fuses vectors. With a failed gate, Stage 5 closes with S17's `retrieve`, and S19 and S20 are retired.
- Rejected:
  - A recall-first rule without the no-answer condition. It drops a gate condition after seeing the results, which the S18 entry rejected as "choosing the best rule anyway", and nothing since contradicts that condition. The best fusion rule returns something for 75% of corpus no-answer questions, against S17's 50%.
  - Keeping S17 without measuring a reranker. `heldout-2.json` shows S17 finds fresh paraphrases poorly (recall@10 0.429), and the Stage 5 entry committed to a reranker when the gate fails on no-answer alone, which it did on the corpus.
  - Writing the reranker contract and build slices now. The S19 and S20 contract was written before S18 measured anything and is unused after its gate failed; measuring first avoids repeating that.
  - A third held-out set. `heldout-2.json` has chosen nothing, and S21's grid is fixed here, before any reranker run.
  - Larger rerankers: `Xenova/bge-reranker-base` (1,061 MiB fp32) and `mixedbread-ai/mxbai-rerank-xsmall-v1` (271 MiB) are several times the embedder's size.
  - Quantized models. S18 measured fp32, and quantization is a cost choice once quality is shown.
  - LLM ranking: a far larger model, and too much latency for a per-query step.
- Revisit: quantized variants of the rerankers if a configuration meets every quality condition and misses only the cost condition.

---

## 2026-10-28 — S18 gate failed: embeddings recover paraphrases but no floor empties no-answer questions; S19 and S20 are not started

- Context: S18 compared S17 lexical with 55 vector and hybrid rules per model (`eval/retrieval/embed.md`; `Xenova/all-MiniLM-L6-v2` at `751bff3`, `Xenova/bge-small-en-v1.5` at `ea104da`, `@huggingface/transformers` 4.3.2, fp32, exact cosine, RRF k = 60, depth 50; Node 26.12.1, win32, i7-11850H). `heldout-2.json` was committed alone first (d4a00fc) and chose nothing.
- Result: no rule meets every corpus condition, so the gate fails (S18.5).
  - Best by recall@10, then MRR, then non-relevant, without the conditions: MiniLM, RRF ≥ 0.40. Corpus recall@10 1.0, exact recall@5 1.0, paraphrase recall@10 1.0, MRR 0.947, non-relevant 3.64, no-answer 0.750. heldout.json: recall@10 1.0, no-answer 0.500. heldout-2.json: recall@10 0.857, paraphrase 0.786, no-answer 0.846.
  - No-answer is the condition no rule meets with the rest. 21 rules fail only it on the corpus (all RRF, both models), at 0.500 or 0.750. Among them, MiniLM RRF ≥ 0.50: corpus recall@10 0.939, MRR 0.900, non-relevant 1.18, no-answer 0.500; heldout.json recall@10 1.0, no-answer 0.500; heldout-2.json recall@10 0.857, no-answer 0.385. So held-out recall@10 also falls short on the second set.
  - Raising the floor does not separate questions with no answer from paraphrases. MiniLM vector-only reaches no-answer 0 at 0.45, where paraphrase recall@10 is 0.571 and recall@10 0.818. bge returns something for every no-answer question below 0.55 and drops below recall@10 0.90 at 0.65. Plain fusion cannot return less than S17 for a no-answer question, as planned.
  - What the vectors do buy: on heldout-2.json, S17 lexical has recall@10 0.429 and paraphrase recall@10 0.143; MiniLM RRF ≥ 0.50 raises them to 0.857 and 0.786. On heldout.json, S17 already reaches recall@10 0.944.
  - Hard thresholds hold for every rule on all three sets: no exposure, no obsolete results, no unexpected errors.
  - Costs (S18.6): MiniLM 86.9 MiB, cold start 537 ms p50, query 3.8 / 5.0 ms p50 / p95, 137 documents/s. bge 127.6 MiB, cold start 716 ms, query 8.9 / 15.6 ms, 87 documents/s. Exact cosine top 10 over 384 dimensions: about 12–17 ms at 10,000 vectors and 136–138 ms p50 at 100,000.
- Chosen: no model or rule. S19 and S20 are not started, and the Stage 5 plan is re-run (S18.7).
- Implementation notes: `@huggingface/transformers` 4.3.2 looks up which tokenizer files exist without the revision, so offline it cannot read a revision-keyed cache by repository id. The eval loads each model from its revision directory as a local path with remote models off; a download goes by repository id and pinned revision. Fused rules are ranked outside `retrieve`, so their response bytes and latency were not measured.
- Rejected:
  - Choosing the best rule anyway, since recall gains are real: S18.4 and the Stage 5 entry made the no-answer condition part of the gate, and the best rule returns something for 75% of the corpus no-answer questions, worse than S17.
  - Re-tuning on the held-out sets: they choose nothing.
- Revisit: the Stage 5 entry names a reranker if the gate fails on no-answer alone. On the corpus it does, but heldout-2.json recall@10 (0.857) also misses for the closest rule, so the re-plan decides between a reranker, a recall-first rule that drops the no-answer condition, or keeping S17.

---

## 2026-10-28 — Stage 5: retrieval reopened toward hybrid ranking through an optional local embedder (4C)

- Context: the Stage 4 reopen trigger fired. S17 misses the no-answer target on both query sets (0.500 fitted and held-out; target ≤ 20%), and the lexical precision options are exhausted: every rule that keeps recall@10 ≥ 0.90 returns something for half the no-answer questions (S17 precision rule entry). Issue #32. The user reopened 4C on 2026-10-28.
- The brief allows this only as an option. Lines 70, 104 and 156 rule out mandatory embeddings, vector-database integration, large-scale semantic indexing and model inference in the v1 retrieval provider, and lines 76 and 169 require search and retrieval without a model or a network. This plan keeps all of them:
  - The embedder is an optional provider and off by default (line 167: "An optional provider may need more"). With none configured, `retrieve` returns the S17 result and nothing is downloaded or loaded.
  - Vectors live in the store's own SQLite database. No vector database, extension or service is added.
  - Similarity is exact and in-process over the caller's scope. Approximate and large-scale semantic indexing stay deferred.
  - `search` is unchanged and stays the deterministic retrieval of line 156.
- Chosen:
  - Measure before building (S18). The eval compares lexical, vector and hybrid ranking with two small local models on the S14 corpus and on held-out questions, before any product code. A second held-out set with at least 12 no-answer questions is committed first, since 4 no-answer questions per set measure in steps of 25 points.
  - Rank fusion, vector-gated fusion (a lexical match is kept only if its vector clears the floor) and a similarity floor are compared. Plain fusion keeps every lexical match, so it cannot return less than S17 does for a question with no answer; only a rule that needs the vector to agree can. A reranker is not compared (carry-over: fusion before a reranker).
  - Gate: S19 and S20 are built only if some rule meets every corpus condition (recall@10 ≥ 0.90, exact recall@5 = 1.0, paraphrase recall@10 ≥ 0.70, MRR ≥ 0.75, non-relevant in the top 10 ≤ 2, no-answer ≤ 20%), and the one chosen among those keeps recall@10 ≥ 0.90 and no-answer ≤ 20% on both held-out sets. Otherwise S18 records the result here and the plan is re-run.
  - An `Embedder` port in contracts turns texts into unit-length vectors of a declared model, as plain number arrays (invariant 19). It is a model port, not a retrieval contract. StorageProvider keeps owning search and retrieval, and stores and ranks the vectors behind capability `retrieve.hybrid`. So no separate retrieval contract is introduced, which the carry-over allows only with an implementation and a migration plan.
  - Two embedders:
    - `TransformersEmbedder` on its own package entry, over `@huggingface/transformers` (ONNX, in-process, no API key). It is an optional peer dependency, loaded only when configured, like the Git provider.
    - `HashEmbedder`, deterministic and dependency-free, for tests and conformance. CI never downloads a model.
  - A model is downloaded only when the configuration allows it (`allowDownload`, default false). Otherwise a missing model makes the embedder unavailable; it never causes a network call.
  - Vectors are derived data. A background indexer in the service writes them after the record commits, like the history drainer, so a write never waits on or fails with the model. Each vector records the revision and model it was computed from and is used only while both are current. Status reports indexed and stale counts and the last error. A purge deletes the vector in the purge transaction.
  - What is embedded is the content alone, as for excerpts; metadata and evidence are not.
  - Hybrid ranking runs inside the storage query with the scope, filters and authorization of lexical `retrieve`. Each list is cut to a fixed depth, the lists are fused, and the fused list is paged with a cursor. The fusion rule, floor and depth are S18's.
  - Fallback: with no embedder, a model that does not load, or a query embedding that fails or exceeds its timeout, `retrieve` returns the lexical result and says why in `ranking`. A cursor names the method that produced it; a hybrid cursor whose query can no longer be embedded fails with the existing `ValidationFailed`, and the caller restarts. No new error code reaches a caller.
  - Indexing never holds a short-lived process: an embedder that fails to open leaves the store open, `close` waits for an embed call only up to a timeout, and one-shot CLI commands do not index after a write.
- Rejected:
  - sqlite-vec or another SQLite extension: it adds a native binary per platform, `node:sqlite` loads extensions only when allowed at open, and exact scoring has not been shown too slow.
  - A vector database or a hosted embedding API: excluded by the brief's install footprint and offline lines.
  - Embedding inside the write transaction: a write would wait on, and could fail with, the model. Invariant 5 covers the row and its search text; vectors are explicitly outside it (invariant 20).
  - Changing `search`, or making hybrid the default: callers rely on `search`'s every-word semantics (Stage 4 entry), and the brief's v1 retrieval is deterministic.
  - A cross-encoder reranker or LLM ranking first: a second model and more latency, before fusion has been measured.
- Revisit: sqlite-vec or approximate search when hybrid `retrieve` p95 exceeds 50 ms at 10,000 memories in S20, or 100,000 memories are required; a reranker if S18's gate fails on no-answer alone.

---

## 2026-10-28 — S17 precision rule: share ≥ 0.5 and cut 0.35 without stopwords; the no-answer target is missed

- Context: S17.2 asks for a precision rule chosen by comparison on the S14 corpus. The comparison ran ten rules over the corpus queries without filler (`eval/retrieval/baseline.md`, "Precision rules"; Node 26.12.1, win32, i7-11850H). The held-out queries in `heldout.json` were committed first (2bafec4) and chose nothing.
- Chosen:
  - Stopwords are dropped unless nothing else is left. A memory is kept when it holds at least half of the remaining distinct words and scores at least 0.35 times the best kept score. The rule with the highest recall@10, then MRR, then the fewest non-relevant results wins.
  - Fitted, on the corpus: exact recall@5 1.0, recall@10 0.909, paraphrase recall@10 0.714, MRR 0.870, non-relevant in the top 10 0.70, no-answer queries returning anything 0.500. Held-out: recall@10 0.944, paraphrase recall@10 1.0, MRR 0.917, non-relevant 0.33, no-answer 0.500. Hard thresholds hold on both sets.
  - The no-answer target (≤ 20%) is missed on both sets and reported as missed. Every rule that keeps recall@10 ≥ 0.90 returns something for at least half the no-answer queries; share ≥ 0.67 reaches 0 but drops paraphrase recall to 0. A lexical rule cannot tell a question with no answer from one whose words a memory happens to hold.
  - The share is applied inside the index query: for each word, the set of rows holding it, and a row is dropped when it holds too few. Probing each word per row cost 549 ms p95 at 10,000 filler notes, because filler holding one common word was probed up to the scan budget before the first kept row set a cut. With the share in SQL, retrieve p95 is 46 ms there (target 50). Rows the share drops no longer count towards the scan budget; the contract says so.
  - The second index costs, against the S16 baseline (separate runs, so noisy): at 10,000 filler notes the database grows from 15.8 to 20.3 MiB; create p95 was 8.52 ms before and 7.77 ms after, so the extra write is within the noise. At 100,000 rows a term in 90% of memories takes about 296 ms to the first retrieve row, against 157 ms for search, since FTS5 ranks every match of the OR query (`eval/retrieval/work.md`).
- Rejected:
  - Share ≥ 0.67 or 1: no-answer 0, but paraphrase recall@10 0 and recall@10 below 0.76.
  - Cut alone (share 0, cut 0.35): recall@10 0.970, but no-answer 0.750 and 1.39 non-relevant.
  - Keeping stopwords: paraphrase recall@10 falls to 0.286, since question words carry half the share.
  - An OR of AND-groups of ceil(n/2) words as the FTS query: it applies the share too, but the groups grow combinatorially and FTS5's BM25 over repeated phrases would change the scores the rule was chosen on.
- Revisit: reopen toward vector or hybrid retrieval (4C) when held-out paraphrase recall@10 falls below 0.70, or when a no-answer rate under 20% is required, since the lexical options are exhausted.

---

## 2026-10-28 — S16 measured: ordering index and FTS candidate cap adopted; the budget counts FTS candidates

- Context: S16 ran `npm run eval -- --work` on synthetic stores of 10,000, 50,000 and 100,000 rows (`eval/retrieval/work.md`, Node 26.12.1, SQLite 3.54.0, win32, i7-11850H). Both rules fixed in the slice applied.
  - S16.3: a listing over all namespaces took 86 ms to the first row at 50,000 without an ordering index and 0.07 ms with one.
  - S16.4: a term in about 90% of rows took 536 ms to the first row at 100,000 with the pre-S16 SQL, which joined every match to `memories` and sorted them before returning one.
- Chosen:
  - Schema 3 adds `memories_updated ON memories(updated_at DESC, id)`. A listing then reads rows in order. Scoped listings still find their rows through `memories_ns_state_updated` and sort them, so a small namespace stays under 0.2 ms and a broad prefix pays for the sort (98 ms below).
  - With text, SQLite ranks the matches and returns only the best `budget + 1` FTS candidates after the cursor, which are then joined to `memories`. The scan counts every candidate, including those the scope, state, kind and metadata filters drop. A page that reaches the budget is `partial` / `scan_budget`, and its cursor resumes after the last candidate examined. This amends the 2026-10-25 entry "Search as built (S6)": with text, the budget counts FTS candidates, not rows after the SQL filters. Without text it is unchanged.
  - The term in 90% of rows now takes 190 ms to the first row at 100,000. What remains is FTS5 ranking every match, which the budget does not bound; the contract says so.
  - Prefix scope is a range, `namespace = base OR (namespace >= base/ AND namespace < base0)`, which uses the namespace index. Before, every prefix scanned the whole table (81 ms at 100,000 for one covering 10% of rows). Now a 20-row prefix takes 0.07 ms, but the 10% prefix still sorts its rows and takes 98 ms.
  - No query in the eval or conformance suites became partial at the default budget.
- Rejected:
  - Keeping the old budget semantics with text: bounding the join needs a `LIMIT` on candidates before the filters run.
  - Making a broad prefix walk `memories_updated` instead: without statistics the planner cannot tell a broad prefix from a small one, and walking the whole index is the worse failure for a small one.
  - A time budget, again: nothing can interrupt the synchronous FTS ranking.

---

## 2026-10-28 — S15 excerpts are located with `highlight`, not `snippet`

- Context: implementing S15. The entry below says `snippet` only locates the match. `snippet` can choose the kind or metadata column, and it returns a token-bounded fragment, not a position, so the content offset of the match is not recoverable from it.
- Chosen:
  - FTS5's `highlight` on the content column, for each item on the page, marks the matched tokens in the original content. The first mark is the anchor. The index's own tokenizer decides what matched, so the excerpt follows it in every script and case. When only the kind or metadata matched, the excerpt starts at the beginning.
  - The excerpt starts min(40, a quarter of `excerptChars`) code points before the anchor and shifts left near the end of the content, so short excerpts still show the match and a match near the end still fills the excerpt.
  - `match.terms` are the query's distinct terms. The words are ANDed, so every match contains all of them.
  - The item type is named `RetrievedItem`; the slice's Touches line says `RetrieveItem`.
- Rejected:
  - Tokenizing and folding in code to mimic `unicode61 remove_diacritics 2`. A sweep of code points 0x80–0x2FFFF against SQLite differed on about 60,000: SQLite's diacritic table is narrower than NFD stripping, its Unicode tables are older, and marks outside the table split tokens. Thai, Greek final sigma and many Latin letters anchored wrongly.
  - `snippet` and then a code-point cut: no position to cut from, as above.
- Revisit: an item costs one `highlight` query on its own row; if S16's cost bounds show it matters, fold it into the scan.

---

## 2026-10-28 — Stage 4: compact retrieval is a separate `retrieve` operation (S15)

- Context: Stage 4A. `search` returns whole records, so a page of 100 records at the 256 KiB content limit is about 25 MiB. An agent needs candidates it can judge before fetching any record whole. The contract must be chosen before implementing.
- Chosen:
  - A new operation, `retrieve`, on every adapter. It has the same filters, authorization and paging as `search`, and returns bounded items: identity and state, a bounded excerpt, evidence refs, `supersededBy` ids, matched terms and a rank score. Full records come from `get`.
  - The bounds are fixed in the contract, so exceeding one is `ValidationFailed`: limit 10 by default and at most the smaller of 50 and `maxPageSize`; excerpt 280 code points by default and 1,000 at most; 5 evidence refs of up to 256 characters; 8 `supersededBy` ids. Omitted refs and ids are counted; a longer ref is omitted, never truncated.
  - The excerpt comes from the content column only and is cut in code at a code-point boundary. SQLite's `snippet` bounds tokens, not characters, and can pick the metadata column, so it only locates the match.
  - The serialized result never exceeds 64 KiB. A page that would cross the bound ends early with a cursor to the next item, so the bound never drops an item.
  - `match.score` is documented as a rank, never as confidence or probability. BM25 uses index-wide term statistics, so the score is comparable only within one result.
  - `search` is untouched, so its documented behaviour cannot drift.
- Rejected:
  - A `view: 'compact'` flag on `search`. One operation would then return two shapes, which weakens the SDK types and the MCP output schema. It would also tie `search`'s documented every-word semantics to the ranked matching that S17 gives `retrieve`.
  - Truncating `content` inside `search` results. A full-record response would then be silently incomplete.
  - Including metadata in compact items. Its size is bounded only at 16 KiB per record, and it is application-owned.
  - A size bound enforced by refusing the request. It would fail a valid query because of what is stored, not what was asked.

## 2026-10-28 — Stage 4: the SQLite work a query starts is measured and bounded where it is unbounded (S16)

- Context: Stage 4B. The scan budget counts the rows JavaScript examines. It does not count what SQLite does before the first row, and SQLite calls are synchronous.
- A probe on 2026-10-28 used an in-memory database with 50,000 synthetic rows, Node 26.12.1, win32 and an i7-11850H. It is a probe for planning, not a benchmark.
  - A term matching every row: 117 ms to the first row. The plan scans all FTS matches, joins each to `memories` and sorts them in a temporary B-tree before returning any.
  - The same term within one namespace: 50 ms, because scope is applied after the full match.
  - No text over all namespaces: 37 ms, from a full scan and a sort.
  - A namespace prefix: 8 ms. `substr` cannot use `memories_ns_state_updated`, so it also scans and sorts.
  - One exact namespace uses the index: 0.1 ms.
- Chosen:
  - S16 first commits a benchmark at 10,000, 50,000 and 100,000 rows with the query plans.
  - Prefix scope always becomes an indexable range, since that changes no result.
  - An ordering index, and capping FTS candidates at the scan budget, are each adopted only if the benchmark shows they are needed. The thresholds are fixed in the slice before it runs: the index must make the first row at least twice as fast at 50,000; the cap applies if a term matching most memories takes more than 50 ms to the first row at 100,000.
  - If the cap applies, it amends the 2026-10-25 entry "Search as built (S6)": the budget then counts FTS candidates, including those the scope, state and kind filters drop, not only rows after those filters.
  - The contract will say what the scan budget bounds and what it does not.
- Rejected:
  - Claiming a time budget. A JavaScript timer cannot interrupt a statement running synchronously on the same thread.
  - Moving search to a worker thread or a second connection. That adds concurrency to the storage layer to hide work that a smaller query shape bounds.
  - Paginating `history` in Stage 4. Its size grows with one memory's revisions, not with the store, and paging it changes the return type on every adapter. It is deferred to Stage 5's API review.

## 2026-10-28 — Stage 4: ranked lexical retrieval first; vector and hybrid retrieval deferred with a trigger (S17)

- Context: Stage 3 baseline at filler 0: paraphrase recall@10 0, correction 0.6 and overall 0.735. Two causes:
  - `search` ANDs every word (the 2026-10-25 entry "Search as built (S6)"), so "how long do Alpha credentials stay valid" needs "how", "long" and "do" in the memory.
  - The `unicode61` tokenizer treats "cached" and "caches" as different words.
- A probe on 2026-10-28 ran the S14 corpus at filler 0 with the words ORed, then ORed under Porter stemming. The probe code was not kept.

  | Metric | Baseline | Words ORed | ORed + Porter |
  | --- | --- | --- | --- |
  | overall recall@10 | 0.735 | 0.912 | 0.971 |
  | paraphrase recall@10 | 0 | 0.571 | 0.857 |
  | MRR | 0.691 | 0.831 | 0.896 |
  | non-relevant in top 10 | 0.15 | 5.71 | 5.65 |
  | no-answer returning anything | 0% | 100% | 100% |

  Hard thresholds held in all three. Recall is within lexical reach; precision is the open problem.
- Chosen:
  - S17 gives `retrieve` any-word matching under Porter stemming, ranked by BM25. A second FTS5 table keeps `search` on its existing tokenizer and semantics.
  - A precision rule is chosen by comparing alternatives on the S14 corpus.
  - Held-out queries are committed before any tuning run, and are reported but never tuned on. They are the confirmation; S14 corpus numbers are reported as fitted.
  - The S14 targets are unchanged.
- Deferred: embeddings, vector indexes, rank fusion, rerankers, query expansion and LLM ranking.
  - Reopen trigger: after S17, held-out paraphrase recall@10 is below 0.70, or the non-relevant or no-answer target is missed with the lexical precision options exhausted.
  - If reopened, these requirements carry over:
    - Lexical, vector and hybrid are compared on the same fixture, with rank fusion considered before a reranker.
    - Models are optional, and lexical keeps working with no download or network.
    - Freshness and rebuilds are tracked after update, supersede and delete.
    - Any derived index respects namespaces and purge.
    - A separate retrieval contract is introduced only with a concrete implementation and a migration plan, since StorageProvider owns search.
    - Model or backend unavailability follows a documented fallback or error.
    - This needs a new entry, because brief lines 70, 104 and 156 rule out mandatory embeddings and model inference.
- Rejected:
  - Changing `search` to any-word or stemmed matching. Callers rely on its documented every-word semantics.
  - Vector retrieval now. Stemmed lexical matching already reaches the recall targets on the corpus, and it adds no model, download or index-freshness risk.
  - Reporting S14-fitted numbers as the result. A rule chosen on the 42 S14 queries would report its own fit, so the held-out set confirms it.

## 2026-10-27 — Stage 3: retrieval is evaluated on a synthetic corpus, with thresholds fixed before tuning

- Context: Stage 3 of the ordered handoff must show which queries the lexical search fails and what better retrieval must improve, before Stage 4 changes ranking or response shape. S14 delivers it.
- Chosen:
  - Expected results are exact `{ref, revision}` pairs written by hand in `eval/retrieval/corpus.json`. Refs map to ids only when the harness builds the store, so no expectation comes from a search.
  - The harness uses the SDK in process with no history provider. A query error is recorded with its code and kept out of the ranking metrics; it is never an empty result.
  - Metrics: recall@5 and recall@10 (relevant found ÷ relevant expected), MRR (1 ÷ rank of the first relevant, 0 if none), nDCG@10 with binary gains. No-answer queries are left out of these and reported as the share that returned anything.
  - Response bytes are the UTF-8 length of the SDK result as JSON. The token estimate is bytes ÷ 4, rounded up, and is labelled as such; no tokenizer is claimed.
  - The storage does not expose scanned rows, so the sparse filter is measured as pages and partial pages to exhaust it at a fixed scan budget of 10.
  - CI runs the corpus without filler and gates only what is deterministic: safety invariants, error codes, and drift of the quality numbers from `eval/retrieval/baseline.json`. Timing, bytes and filler runs belong to `npm run eval` and the manual benchmark job.
  - Ideas taken from QMD at `86d2365d17fc682e491c2c53d1e4a884aee8682a` (`test/eval-harness.ts`): exact expected ids, failures not swallowed as empty results, and hit@k, reciprocal rank, latency and bytes tracked separately. No QMD code is copied or depended on.
- Thresholds, recorded before the first run. Hard thresholds apply to every retrieval implementation and gate CI. Targets are what Stage 4 must reach and are reported without gating.
  - Hard: unauthorized exposure 0; obsolete results in current answers 0; unexpected errors 0; every error case fails with its expected code.
  - Target, corpus without filler: exact-identifier recall@5 = 1.0; overall recall@10 ≥ 0.90; paraphrase recall@10 ≥ 0.70; overall MRR ≥ 0.75; mean non-relevant items in the top 10 ≤ 2; no-answer queries returning anything ≤ 20%.
  - Target, at 10,000 filler memories: search p95 ≤ 50 ms; response bytes p95 ≤ 32 KiB at limit 10; cold start ≤ 500 ms.
- Rejected:
  - Gating recall or MRR targets in CI: the lexical baseline is expected to miss paraphrases, and a red build would not tell Stage 4 more than the report does.
  - An LLM judge or generated relevance labels: they make expectations depend on a model.
  - A token count from a specific tokenizer: it would add a dependency and tie the numbers to one model family.
  - Live or personal data, even redacted.
- Reversibility: the targets may be revised only in a new entry made before tuning starts, never after a measured run.

## 2026-10-25 — Stage 2: AgentKit integrates through the JSON CLI, and provenance is one JSON flag

- Context: Stage 2 of the ordered handoff needs one real agent-workflow integration. The user settled that it lives in AgentKit and uses MemoryKit's JSON CLI. The CLI could not record provenance, so captured memories could not carry origin, reason or evidence.
- Chosen:
  - The integration is AgentKit's opt-in consumer. It runs `memorykit ... --json` as a child process; neither repository imports the other. Workflow policy (kinds, candidate/accepted, evidence labels, context budget, hooks) is the consumer's, recorded in AgentKit's design.
  - The CLI takes `--provenance <json>` on every write that the service gives a provenance: create, update, supersede and the three transitions. It is parsed like `--metadata` and validated only by the service.
  - The installed-package consumer from S12.2 is the conventional non-AI example; no second example.
- Rejected:
  - Separate `--origin kind:name:version`, `--reason` and repeatable `--evidence ref=note` flags: names, refs and notes may contain the separators, and the consumer builds the object anyway.
  - Running the integration over MCP or HTTP: a service process to keep alive per machine for no gain at this stage.
  - A budgeted context output in the core: the budget is consumer policy and can change without a MemoryKit release.
- Reversibility: the flag is additive; discrete flags can be added later as sugar over the same object.

## 2026-10-25 — supersededBy is scoped to what the caller can read

- Context: a supersede may put the replacement in another namespace. `supersededBy` was derived from every `supersedes` link, so a caller who could read only the target saw the replacement's id on get, search, write outcomes and history revisions.
- Chosen:
  - Every read derives `supersededBy` only from replacements in the caller's `read` patterns: get, search (whatever namespaces the search names), write outcomes and their replays. `StorageProvider.supersededBy` takes a `RowScope`, and `StorageSearch` carries `readable`.
  - A history revision keeps the `supersededBy` it was exported with; Git is not rewritten. The service returns it with only the replacements the caller can read now, so one that has since been purged is no longer named either.
  - The history payload still records the whole relationship (the transaction's `supersededBy` stays unscoped).
  - Explicit `links` are the writer's own data and are returned as written; only the derived field is scoped.
- Rejected:
  - Refusing a supersede across namespaces: it is valid, and authorized readers still need the relationship.
  - Scoping by the search's named namespaces: a caller would see different `supersededBy` for the same record from get and from search.

## 2026-10-25 — Resolve technical disagreements in issue #14

- Context: PR #15 left four technical disagreements and package naming open. The user authorized resolving the technical items while retaining the settled v1 architecture and leaving naming/publication pending.
- Chosen:
  - Preserve history idempotency by `(operationId, memoryId, revision)` and state it in the design and contract. Supersede exports the replacement and target under one operation id; retries return each entry's original ref.
  - Expose `GitHistory` and `GitHistoryOptions` through the explicit public `<package>/history-git` entry. Keep the root free of Git imports and retain S4's dynamic SDK provider selection. The installed-package checks exercise the root in fresh processes for both `memory` and `none`, and direct Git composition through the public provider entry.
  - Describe init as database creation plus opening/closing the selected provider, without persisted configuration or default policy. Each open supplies configuration; namespace policy is persisted on first write or explicit set. The top-level default takes precedence over the service default, then falls back to `full`.
  - Reject the three unused search flags as usage errors before opening storage or making a connection.
- Rejected:
  - Deduplicating by operation id alone: it would discard one of a supersede's two records.
  - An eager root re-export of GitHistory: it would contradict the S4 promise that memory/none do not load the Git provider. A root wrapper would add a second provider facade and asynchronous lifecycle state without a need.
  - Persisting a new configuration format: v1 has no consumer for it, and namespace policies already have their own persisted state.
  - Closing all of #14 or publishing: the npm package name/scope remains undecided and the package remains private.
- Reversibility: the code and documentation changes are cheap to revise before publication; no schema or history format changes.

## 2026-10-25 — No batched Git exports for now

- Context: batching pending revisions into fewer commits was approved only if cutting git processes did not fix drain throughput. On CI Linux the baseline drained 15.6 revisions per second at 1k memories and 4.4 at 10k; with five processes per export and the revision index it drains 53.5 and 27.8, so 10k revisions take 6 minutes instead of 38.
- Chosen: keep one commit per revision. Batching would add ordering, idempotency and per-revision addressing rules inside a commit to win back a factor below two.
- Revisit when: drain at 10k falls under about 20 revisions per second on CI, or a workload needs bulk import at a higher rate. What still grows with the store is the per-export `update-index` and `write-tree` over the whole tree, which batching would amortize.
- Rejected: batching now, as complexity the numbers do not call for.

## 2026-10-25 — Revision index for historical reads

- Context: revision retrieval scanned the whole branch with `git log` and then ran `git show` per file, so it took 94 ms at 1k memories and 928 ms at 10k on CI Linux, growing with history.
- Chosen:
  - A rebuildable index file, `memorykit/revisions` inside the repository directory, with one line per commit: commit, first parent, memory id, revision and directory, each line ending in a truncated SHA-256 checksum. It is appended after each successful `update-ref` and rewritten from `git log --first-parent` when a read finds it short, damaged or wrong.
  - Entries record only facts a commit id fixes, so an entry is never stale for its commit. Branch membership is decided on every read by `rev-parse` and a walk of the parent links from the head, so entries of commits that are no longer on the branch are never used.
  - Every returned field is read from Git: one `cat-file --batch` returns the commit, `record.json` and content. A commit whose trailers do not match its entry, a missing object, or a requested revision absent from the walk triggers one rebuild and then the full scan.
  - A read is two git processes regardless of history length.
- Known limit: `list` takes the set of a memory's commits from the walk. A line that passes its checksum but names the wrong memory would hide a revision from `list` until the next rebuild; `get` of a missing revision always falls back to the scan.
- Rejected: storing the index in SQLite, which would make the store database hold history facts; `git notes` or a second ref, which add writes to every export; a full cache of record contents, which would become a second copy of history.

## 2026-10-25 — Fewer git processes per exported revision

- Context: the S12 baseline drained 15.6 revisions per second at 1k memories and 4.4 at 10k on CI Linux, and about 1.3 on Windows. A profile at 200 memories showed eleven `git` processes per export, each costing 66 to 84 ms on Windows, and a `read-tree` of the whole tree per export that grows with the repository.
- Chosen:
  - The provider remembers the commit it last moved the branch to and keeps its temporary index, which holds that commit's tree. When the entry's `after` is that commit, it skips reading the head, the scan and `read-tree`, and uses the commit as the compare-and-swap's old value. If another writer has moved the branch, the compare-and-swap is refused and the next attempt reads the head and scans as before, so a commit made by a drainer that crashed before its mark is still found.
  - The scan is skipped whenever the head is `after`, since the range between them is empty.
  - One `hash-object --stdin-paths` writes every blob, from files in the provider's scratch directory. The format file is written only with the first commit; later trees already hold it.
  - Exports run one at a time per provider, since they share the index. Any failure or refused compare-and-swap discards the kept index.
  - The happy path is five processes: `hash-object`, `update-index`, `write-tree`, `commit-tree` and `update-ref`. `bench/baseline.ts` now counts processes per exported and per retrieved revision and checks that every revision is a commit addressable by memory and revision.
- Rejected: `git fast-import`, which writes one pack per run and has no compare-and-swap of its own; `update-index --add` from a worktree, which brings line-ending and filter conversion back; writing objects in-process, against plumbing-only access to the repository.

## 2026-10-25 — Package and baseline as built (S12)

- Context: S12 needs an installed package exercised end to end on the CI matrix, a consumer limited to the public entry, and committed baseline numbers. Exporting each revision to Git spawns about ten `git` processes, which on the Windows development machine drains about 1.4 revisions per second, so 10k memories would take about two hours there.
- Chosen:
  - `scripts/check-package.ts` (`npm run check:package`) packs the package, installs the tarball into an empty directory, runs `memorykit init`, `create` and `get` through `npx`, then type-checks `tests/consumer/consumer.ts` against the installed declarations and runs it. CI runs it as a step on every matrix job.
  - The consumer imports only `subzerodev-memorykit` and asserts a deep import fails with `ERR_PACKAGE_PATH_NOT_EXPORTED`. It is excluded from the repository type check, since only an install resolves the package by name.
  - `bench/baseline.ts` (`npm run bench`) times creates while holding the drain lease, so they measure the write path alone, then drains the whole backlog in one timed sync. A fixed-seed generator makes every run write the same store.
  - The committed baseline in `bench/baseline.md` comes from the `bench` CI job on ubuntu-latest with Node 24, run by `workflow_dispatch` only, which writes the table to the job summary.
- Rejected:
  - Running the benchmark in `npm test` or on every push: it takes minutes and its numbers are not pass or fail.
  - A local Windows baseline: the drain figure would describe process spawning on that machine, not the store.
  - Uploading the table as a workflow artifact: the job summary is readable without a download.

## 2026-10-25 — Purge as built (S11)

- Context: S11 adds purge on the SDK, HTTP and CLI. The contract's storage signature returned a boundary result and an outbox seq the service does not need, and did not say how a replay rebuilds its report or what happens to history the purge cannot wait for.
- Chosen:
  - `StorageProvider.purge(id, scope, PurgeRequest): Promise<PurgeOutcome>` in one transaction: replay check, revision check, discard of the memory's pending and blocked entries (exported, `history_ref = 'discarded'`, payload nulled), row deletion, the purge outbox entry, the operations row and the `purges` row.
  - The `purges.report` column stores the facts `{ pendingDiscarded, queued }`; the service derives the report on every call. Re-running the same operation id after history catches up reports `history_current_tree: removed`, which S11.2 relies on.
  - A history boundary the provider would remove is reported `failed` until the purge entry is persisted, with a detail saying to re-run the same operation id. The CLI exits 3 for that, as for any write with history pending.
  - No purge entry is queued without a history provider, or when the namespace policy is `none` and nothing of the memory was exported; history boundaries are then `not_modified`. A queued entry under policy `none` (exported earlier) is recorded as `metadata`.
  - Stored outcomes of earlier writes that name the purged id are scrubbed: the outcome is nulled when it is that memory, and the id is dropped from `related` otherwise. Replays of those writes then report only what still exists.
  - `operation()` skips discarded entries, so an operation whose entries were all discarded reports history `not_required`; `lastExportedRef` ignores them.
  - Git: a purge commit writes `record.json` as `{ id, namespace, purged: true, at }` and removes every content file; the provider advertises `purge.history` and the limitation `purge-keeps-past-revisions`. Past revisions are `retained`, remotes `not_modified`.
  - MemoryHistory drops every stored revision of the memory, so it reports past revisions `removed` (S11.5). Its refs now come from a counter, since a purge shrinks the list.
  - Visibility follows writes: any id the caller can read, write, tombstone or purge is `Forbidden` without `purge`; anything else is `NotFound`. Purge stays off MCP.
- Rejected:
  - Storing the rendered report: a replay could never report an export that completed after the first call.
  - Waiting for history inside the storage transaction, or failing the purge when history is down: the row and pending content would stay while the outage lasts.
  - Rewriting Git history to drop past revisions: out of scope for S11, and the report says they are retained.
  - Cancelling an export already in flight when the purge commits: it may still land, but the purge commit then replaces its tree, and past revisions are already reported retained, so the report stays true.

## 2026-10-25 — MCP as built (S10)

- Context: S10 serves the service over MCP on stdio and Streamable HTTP. The design left the accepted revisions open and did not say how tool schemas, validation, write options or the HTTP principal are handled.
- Chosen:
  - Only 2026-07-28 is accepted, on stdio and HTTP (`legacy: 'reject'` in SDK v2 2.4.0). A 2025-era request gets `-32022` with `data.supported: ["2026-07-28"]`. This settles the open question on MCP revisions.
  - Tool input schemas are hand-written JSON Schema passed through `fromJsonSchema` with a validator that accepts everything, so the service is the only validator and a bad input is the same domain error as on every other surface. No `outputSchema`.
  - Write tools take optional `operationId` and `waitForHistoryMs` beside the service input; they are taken off before the call because the service rejects unknown fields.
  - `memory_history` returns `{ revisions: [...] }`, because `structuredContent` must be an object.
  - `/mcp` is authenticated by the server's own authenticator before MCP dispatch, so 401/403 and the resource-metadata challenge are unchanged. Only the principal reaches the MCP handler (`authInfo.extra.principal`); the token is not forwarded.
  - HTTP uses `responseMode: 'json'`; the SDK logs once to stderr that this drops mid-call notifications, which these tools never send.
  - `subscriptions/listen` over HTTP is answered `-32601` before dispatch: no subscriptions are offered, and an open stream would hold `close()` forever. Each MCP request is aborted when its client disconnects.
  - `memorykit mcp --store <dir>` serves stdio for the embedded principal; stdout carries only protocol messages.
  - `@modelcontextprotocol/server` ^2.4.0 is a runtime dependency; `@modelcontextprotocol/client` is a dev dependency used only by tests.
  - The MCP conformance drivers run `init`, `status` and namespace calls through the SDK, since those are not MCP tools.
- Rejected:
  - Also answering 2025-era clients statelessly: a second protocol surface to test and secure for clients the design does not target.
  - Zod schemas or SDK-side validation: they turn bad input into protocol errors instead of domain codes.
  - Forwarding the bearer token to the MCP layer: nothing there needs it.

## 2026-10-25 — Remote access as built (S9)

- Context: S9 adds TLS, the remote profile and OIDC bearer tokens. The contract fixes the shapes but not the token rules, key handling or how scopes become grants.
- Chosen:
  - Signatures RS256/384/512, PS256/384/512, ES256/384 and EdDSA, with Node's crypto only. `none` and HMAC are refused.
  - Keys come from the issuer's discovery document and JWKS. They are trusted for 10 minutes after a fetch and used until then even when the issuer is down. A key miss refreshes at most once every 30 seconds. With no usable key the answer is 503 `AuthenticationUnavailable`; an unknown key while keys are fresh is 401.
  - `iss` must equal the configured issuer exactly, `aud` must include the audience, `exp` and `nbf` allow 60 seconds of clock skew, and `sub` (at most 256 characters) is the principal id.
  - Only `mk:<permission>:<pattern>` scope items grant anything; others are ignored. Each permission takes the narrower of its pattern and a ceiling pattern holding it. Patterns that only partly overlap grant nothing.
  - `OidcAuthenticator` also takes optional `keyTtlMs`, `minRefreshIntervalMs` and `fetch`, beyond the contract's options.
  - The issuer must be https, or http on a loopback host (for tests and local issuers). The `jwks_uri` is held to the same rule, redirects are not followed, a key set with no usable key counts as a failed fetch, and the key TTL is never shorter than the refresh interval.
  - Protected-resource metadata has `resource` set to the audience, one authorization server and header bearer only. Remote 401s carry `WWW-Authenticate: Bearer resource_metadata="…"`, built from the request's Host when it is a bare host[:port], else from the bound address, so a wildcard bind or a proxy still names a reachable URL.
  - TLS works with either profile; without it only loopback is allowed. CLI `serve` takes `--tls-cert`/`--tls-key` and `--oidc-issuer`/`--oidc-audience`/`--oidc-ceiling`, each group all or none.
  - A self-signed localhost certificate is committed under `tests/fixtures/tls` (expires 2126). The certificate and key are checked as a pair before the store opens.
- Rejected:
  - A JWT library: a runtime dependency for what Node's crypto already verifies.
  - Unioning partially overlapping patterns: it would grant namespaces neither side named alone.
  - Refetching keys on every miss: forged key ids or an outage would turn every request into an issuer call.
  - Generating the test certificate at test time: it needs openssl on every runner.
  - A configured public base URL for the challenge: a contract option for what the Host already says; a spoofed Host only misleads the client that sent it.

## 2026-10-25 — HTTP service as built (S8)

- **Context:** S8 serves the store over HTTP API v1 with local tokens. The design left the listen default, Origin handling, body limits, status mapping for non-exported history, and the token CLI shape to the build.
- **Chosen:**
  - A write whose history is `pending` or `blocked` answers 202; a fully exported write answers 200 or 201. The body is the same `WriteOutcome` either way.
  - `waitForHistoryMs` is not carried over HTTP; the service applies its own configured wait.
  - `memorykit serve` listens on `127.0.0.1:7600` by default. A non-loopback host without TLS is refused with `ValidationFailed` on `tls`; TLS and the remote profile answer `Unsupported` (`server.remote`) until S9.
  - The Origin allow-list is empty by default. A request carrying a disallowed `Origin` gets 403 `Forbidden` (`reason: origin`) before its token is read; a request with no `Origin` is allowed. No CORS response headers or preflight handling: browser use is out of scope for v1.
  - Request bodies are capped at 4 MiB; a larger one gets 413 `LimitExceeded` and the connection is closed.
  - An unknown route or method is 404 `NotFound`. No purge route until S11.
  - Token secrets are `mk_` plus 32 random bytes in base64url; only their SHA-256 is stored. `token create|list|revoke` run against `--store` only, never over the API. Grants are checked when issued and again when a request is served.
  - `--grant` is `<permissions>:<pattern>`, split at the first `:`.
  - CLI commands reach a service with `--url` and read the token from the variable named by `--token-env`, so the secret never appears in a process list.
- **Rejected:**
  - 200 for pending history: hides that the export has not happened yet.
  - Passing tokens as a CLI argument: visible to other local users.
  - Answering preflight requests: no browser client is planned for v1, and an allow-list without CORS headers is the smaller surface.

## 2026-10-25 — Permissions as built (S7)
- **Context:** S2 to S6 already authorised every operation as it was built. S7 had to prove the rules end to end and settle what happens to a host-supplied principal that is malformed.
- **Chosen:**
  - `MemoryService.as(principal)` validates the principal (a non-empty id of at most 256 characters, a known profile, valid grant patterns, known permissions) and keeps a frozen copy. A malformed principal is `ValidationFailed` with a `principal.*` field, and a host changing its object later cannot widen an open client.
  - `history` and `revision` look the id up within the `history` grants only, so a visible id without `history` is `NotFound`, as the design's by-id rule says; transitions stay `Forbidden` for a visible id.
  - The `actor` on every revision is the client's principal id. Provenance is stored as given and never read for the actor.
  - The acceptance tests drive the SDK directly. The conformance surfaces get a principal only once S8 issues local tokens, so the cross-surface permission scenarios land with S8.
  - `purge` never being implied by `write` is tested with purge itself in S11.
- **Rejected:**
  - Trusting the host's principal as given: one bad grant pattern would otherwise fail later, inside a query, as an internal error.
  - `Forbidden` for history on a visible id: it would tell a caller without `history` that the id exists in a namespace it can read, which the by-id rule does not distinguish.

## 2026-10-25 — Search as built (S6)
- **Context:** The contract fixes the query, the result shape and the scan budget, but leaves open what a cursor holds, how a partial page resumes, where the metadata filter runs and how a named pattern is authorised.
- **Chosen:**
  - A cursor is base64url JSON holding the last row a page examined (its bm25 rank with text, its `updatedAt` without) and its id, plus a SHA-256 fingerprint of the text, kinds, states, metadata and the namespace patterns the search ran with. A cursor from another query or principal scope is `ValidationFailed` (`invalid_cursor`).
  - A page that stops at the scan budget is `partial` / `scan_budget` and still carries a cursor, so following cursors reaches every match. The budget counts rows examined after the SQL scope, state and kind filters; the metadata filter runs on those rows in JS, by own-key strict equality.
  - Text is split on whitespace; each word holding a letter or digit is quoted for FTS5 and the words are ANDed. Text with no such word is `ValidationFailed` (`no_terms`), never an empty page.
  - A named pattern must be covered by one `read` grant: `*` only by `*`, a subtree `a/*` only by a subtree grant over `a`, an exact namespace by any grant matching it. An empty `namespaces` array is `ValidationFailed`.
  - The CLI repeats `--namespace`, `--kind` and `--state` for search; every other command rejects a repeated `--namespace` or `--kind`.
  - The default scan budget is 10,000 rows, set per store through `SqliteStorageOptions.scanBudget`.
- **Rejected:**
  - A time budget: `time_budget` stays in the contract, but nothing produces it until a provider needs one.
  - Offset cursors: inserts between pages shift them. Keyset cursors can still move a row whose bm25 rank changes between pages, because rank depends on the whole corpus; pages are stable while the corpus is.
  - Metadata filtering in SQL through `json_extract`: equality on mixed JSON types is easier to get exactly right in JS, and the budget bounds the cost.

## 2026-10-25 — Lifecycle as built (S5)
- **Context:** The contract names archive, restore, tombstone and supersede but leaves open how a supersede is recorded, which permission a restore needs, and what a transition may change besides the state.
- **Chosen:**
  - A supersede is one operation, `supersede`, with two writes: the replacement first (revision 1), then the target (its revision + 1, `superseded`). Each write gets its own outbox entry, so Git holds two commits sharing one `MemoryKit-Operation` trailer. The outcome's `memory` is the replacement and `related` holds the target.
  - The replacement's namespace defaults to the target's. An explicit namespace needs `write` there as well. A `supersedes` link to the target is added when the caller leaves it out, never duplicated.
  - Replacement validation errors name the field without a prefix (`content`, not `replacement.content`), matching create.
  - Transitions load the memory within the caller's `read`, `write` and `tombstone` patterns, then authorise before comparing the revision: `archive` needs `write`, `tombstone` needs `tombstone`, `restore` needs `tombstone` when the memory is tombstoned and `write` otherwise. A visible id without the permission is `Forbidden` (S7.4), never `RevisionConflict`; an id outside all three is `NotFound`.
  - A principal allowed to change a memory sees it in the outcome, so `tombstone` without `read` reveals the record it tombstones.
  - A transition takes an optional `provenance`, which replaces the memory's when given. Content, kind, metadata and links never change in a transition.
  - Replays load the outcome with the same patterns as the operation's first load, and leave out related records no longer visible under them.
  - An operation's history status is the worst of its outbox entries (`blocked`, then `pending`, then `persisted`); its ref is the last entry's.
  - An exported target's `supersededBy` may name a replacement in a namespace with policy `none`: only the opaque id leaves, never its content.
  - The CLI transitions take an id and `--expected-revision` only; record flags fail with `UsageError`. The text output prints one line per related record.
- **Rejected:** Recording a supersede as a create plus a separate transition (two operations, so a crash could leave the replacement without the superseded target); prefixing replacement field names; letting a transition edit fields.

---

## 2026-10-25 — Git export hardening from the S4 review (S4)
- **Context:** Review of the S4 provider found ways an export could duplicate commits, write outside the repository, crash the host or block on an outage.
- **Chosen:**
  - The actor is percent-encoded in its `MemoryKit-Actor` trailer and decoded on read, so a principal id with a line break or comma cannot forge a trailer.
  - Inherited `GIT_*` variables are dropped from the git environment; only the identity, index and prompt variables the provider sets are passed.
  - Only an `update-ref` refusal that names a moved, existing or locked ref counts as contention; any other exit 128 fails with `git_failed`. The format check uses `ls-tree`, so a failed read is not taken as a missing format file.
  - A failed object write during an attempt (two drainers writing the same loose object collide on Windows) retries the attempt.
  - A provider error may carry `details.outage: true`. The drainer never blocks an entry for an outage, however many attempts it takes; `git_unavailable` is one.
- **Rejected:**
  - Rejecting control characters in principal ids at the service: tokens and OIDC subjects arrive in S8 and S9, and the provider should not depend on that.

## 2026-10-25 — Git history as built (S4)
- **Context:** S4 makes Git the default history and needs provider health in status; building it settled details the design left open.
- **Chosen:**
  - With no `history` config a store uses Git at `<path>/history.git`. `initStore` creates the repository, and providers load by dynamic import, so a store on `memory` or `none` never loads the Git module (S3.1 still holds).
  - Provider health is `historyQueue.lastError`: the code of the oldest pending entry's last failed export (`git_unavailable`, `git_failed`, `contention`), read from the outbox. It is a contract addition to `HistoryQueue`, so it reaches `status()`, `syncHistory()` and the CLI (`history error:` line).
  - The branch moves with `update-ref <ref> <new> <old>` (empty old value when the branch is absent). A refused swap exits 128; the export rescans for its commit and retries up to 8 times, then fails retryably with `contention`.
  - A revision's `at` comes from `record.json` `updatedAt`, since Git dates keep whole seconds.
  - A missing `git` executable does not stop a store opening: exports stay pending with `git_unavailable`. A repository of an unknown format does stop it, and `MemoryService.open` closes storage when the history provider fails to open.
  - Every git call passes `-c core.hooksPath=<repo>/memorykit-no-hooks -c commit.gpgSign=false` and uses plumbing only.
- **Rejected:**
  - Holding the last provider error in the service: a CLI `status` in another process would never see it.
  - `update-ref --stdin` transactions: the same compare-and-swap with more code.

## 2026-10-25 — Outbox and history surfaces as built (S3)

- **Context:** S3 needed contract details the design leaves open: how the drain lease ends, how old operations go, how retries are counted, and who may call the new admin and status surfaces.
- **Chosen:**
  - Storage contract additions: `releaseDrainLease`, `pruneOperations(before)`, `nextOutbox` returning the entry with its attempt count, and `tx.supersededBy` so the outbox payload carries the derived field. `HistoryProviderError(message, retryable, details)`; the problem code is `details.reason` when present.
  - The SDK default provider stays `none` until S4 ships Git; `memory` is selectable for tests and embedding. MemoryHistory reports `purgeCoverage` unsupported until S11.
  - `status` needs any read grant; `syncHistory` and `setNamespacePolicy` need admin on `*` and the namespace. `getNamespace` returns the effective policy, `full` when none is set.
  - `close` waits for an in-flight drain. The `operation` CLI command exits 0 whatever the history state; writes and `history-sync` exit 3 while history is pending or blocked.
  - The CLI takes its `openStore` as an injected dependency so tests can drive a provider that lives only in one process.
- **Rejected:** a lease that expires only by TTL, which leaves a closed store's lease blocking the next open for 30 s; counting attempts in the service, which forgets them on restart; letting any principal force a drain.

## 2026-10-25 — Replays re-check write access; stored outcomes keep content (S2)

- **Context:** review of S2 found a replay returned the stored outcome before any grant check, and that `operations.outcome` holds the full record whatever the namespace history policy.
- **Chosen:** a replay re-loads the memory within the caller's current write grants and is NotFound when it is not visible. The stored outcome stays whole; it is local SQLite state under the same protection as the row itself, and S3's retention redaction and later purge clear it with the row.
- **Rejected:** storing a policy-redacted outcome, which would make a replay differ from the first answer; skipping the check on replay, which lets a revoked principal read content.

## 2026-10-25 — `supersedes` links stay plain links until S5 (S2)

- **Context:** create and update accept any link type, so a `supersedes` link changes another record's derived `supersededBy` without a lifecycle transition, including a self-link.
- **Chosen:** keep S2 as is; S5's supersede operation owns the transition, and from S5 a plain write that adds a `supersedes` link is refused.
- **Rejected:** refusing `supersedes` in S2 before the operation that replaces it exists.

## 2026-10-25 — Replays return the stored outcome; schema 2 keeps it (S2)
- **Context:** the design says a replayed operation returns its stored outcome, but schema 1's `operations` table kept only the memory id and revision, so a replay after a later write would have returned the later revision.
- **Chosen:** schema 2 adds `operations.outcome`, the JSON of the memory record and related records as written. A replay returns it, with `supersededBy` derived and history status re-read at replay time. Operations recorded under schema 1 have no outcome and replay from the current row. Purge (S8) must clear `outcome` on the purged memory's operations, since it holds content.
- **Rejected:** rebuilding the outcome from history — history may be `none` or `metadata`; returning the current row — a retry after a later write would report a revision the request never produced.

## 2026-10-25 — What an update may change (S2)
- **Context:** the contract lists the fields of `UpdateInput` but not what an update that names none of them does, nor how the CLI treats a malformed `--expected-revision`.
- **Chosen:** `namespace` and `key` cannot be updated, so an input naming them fails with `ValidationFailed` (the CLI refuses the flags as a usage error). Provenance, like links and metadata, is replaced whole when given. An update that names no field still writes a new revision, which records the actor and time. A non-integer `--expected-revision` is passed through and fails as `ValidationFailed`, exit 1, matching the SDK.
- **Rejected:** a no-op update returning the current revision unchanged — it would hide a client bug and break the revision-plus-one rule; key renames — the key is the natural identity that concurrent creates converge on.

## 2026-10-25 — Input bounds the contract leaves open (S1)
- **Context:** the contract fixes namespaces and the four `Limits`, but not the length or alphabet of keys, kinds and operation ids, nor whether unknown input fields are accepted.
- **Chosen:** `key` at most 512 characters and `kind` at most 128, neither empty nor containing control characters; operation ids match `[A-Za-z0-9._:-]{1,128}`; serialized provenance counts against `maxMetadataBytes`; unknown fields in a create input fail with `ValidationFailed`. Structural checks run before limit checks, so an input that is both malformed and oversize reports `ValidationFailed`.
- **Rejected:** unbounded keys and kinds — they become Git path components and index entries; silently dropping unknown fields — a misspelt field would be lost without an error; a separate provenance limit — one more knob with no use case yet.

## 2026-10-25 — Problem documents use `urn:memorykit:error:<Code>` as their type (S1)
- **Context:** the contract defines the problem JSON fields but not the value of `type`, and the value is public on the CLI and HTTP surfaces.
- **Chosen:** `type` is `urn:memorykit:error:` followed by the error code. A non-MemoryKit error is reported as `Internal` with the fixed title "Internal error", so no content or stack reaches a caller.
- **Rejected:** `about:blank` — loses the code in the type field; an `https://` URL — implies a documentation site that does not exist.

## 2026-10-25 — Memory identity is a core-generated ULID, with an optional application key
- **Context:** the seed's identity-scheme question; concurrent creates must not duplicate an identity.
- **Chosen:** the core generates a ULID for every memory. An application may also give a `key` that is unique per namespace, so concurrent creates for the same natural identity converge (`AlreadyExists` with the existing id). Namespaces are lowercase paths, immutable after create.
- **Rejected:** application-supplied ids as the primary identity — collisions across applications, and no uniform format; UUIDv4 — not time-ordered; mixed-case namespaces — collide on case-insensitive filesystems in Git paths.

## 2026-10-25 — Every mutation of an existing memory requires the expected revision
- **Context:** premise 2 allows unguarded updates; a stale writer must not undo a tombstone.
- **Chosen:** no unguarded updates. Every update, transition and purge names `expectedRevision`. Operation ids make retries idempotent per principal.
- **Rejected:** an optional "force" or last-writer-wins mode — reintroduces silent overwrites.

## 2026-10-25 — Links live on the record; supersede creates the replacement
- **Chosen:** links are part of the source memory and are revised with it. `supersede` creates the replacement and moves the target to `superseded` in one transaction. Revisions number every change, including lifecycle changes.
- **Rejected:** a separate link resource with its own revisions — two concurrency domains for one record; superseding with an existing memory — not needed for v1.

## 2026-10-25 — Git export: bare repository, plumbing commits, compare-and-swap, trailers
- **Context:** the outbox requires idempotent export with no duplicate commits, even if a drain lease expires while its holder is stalled.
- **Chosen:**
  - The repository is bare. Each revision is one commit built with plumbing commands, and the branch moves by an atomic `update-ref` compare-and-swap.
  - Idempotency comes from a `MemoryKit-Operation` trailer, scanned back to the last acknowledged reference.
  - Each memory is stored as `record.json` plus its content file, byte for byte.
  - Global `seq` order applies; a permanently failing entry blocks the queue visibly until an operator retries it.
- **Rejected:** a working-tree repository with `git commit` — hooks, index locks and a working tree users might edit; Markdown with front matter — lossy for JSON content, and Markdown is a later storage provider; per-memory export order that skips blocked entries — harder to reason about for v1; a custom lock file around Git — the custom locking already rejected.

## 2026-10-25 — Ids outside the caller's grants are NotFound; named namespaces are Forbidden
- **Chosen:** storage applies the caller's permitted patterns inside the query, so protected rows never leave the provider. An id outside them is `NotFound`; a request naming an ungranted namespace is `Forbidden`.
- **Rejected:** `Forbidden` for ids — reveals that the id exists; loading and then checking — the provider returns protected data first (S-D).

## 2026-10-25 — Purge, namespace policy and history sync are not MCP tools in v1
- **Chosen:** MCP exposes the memory, search, history and operation tools. Purge and the administrative operations are available through the SDK, the CLI and HTTP only.
- **Rejected:** every operation over MCP — puts destructive and administrative actions in agent tool lists for no v1 need. Revisit when an agent use case needs them.

## 2026-10-25 — Remote grants come from the token scope, capped per issuer
- **Chosen:** a JWT's `scope` claim carries `mk:<permission>:<pattern>` grants, intersected with a ceiling configured for the issuer. Local-service tokens are stored as SHA-256 hashes with their grants.
- **Rejected:** a server-side table of principals to grants — duplicates the identity provider's job; trusting the scope with no ceiling — a misconfigured issuer could grant everything.

## 2026-10-25 — Architecture selection is final for v1
- **Context:** the approaches checkpoint, reviewed by the user with Codex and Sol.
- **Chosen:** TypeScript/Node core; SQLite as the first storage provider; Git as the first history provider; embedded SDK, CLI, HTTP API and MCP over one service; every provider replaceable through MemoryKit contracts.
- **Rejected:** further redesign rounds — no new evidence justifies them.

## 2026-10-25 — TypeScript on Node is the v1 language
- **Context:** D3. AgentKit and GodComplex (including its engine package) are TypeScript, so both can embed MemoryKit directly; other languages use HTTP, MCP or the CLI. All four Tier 1 MCP SDKs support the 2026-07-28 specification; the TypeScript v2 SDK needs an explicit opt-in to speak it.
- **Chosen:** TypeScript on Node, minimum Node 22.18 to match AgentKit's floor. In-process providers are TypeScript in v1.
- **Rejected:** Go — best single-binary distribution, but neither existing consumer could embed it; C#/.NET — strongest built-in authentication, but neither existing consumer could embed it; Python — weakest packaging for a CLI and service, no consumer fit.
- **Revisit when:** a consumer that must embed MemoryKit is not JavaScript or TypeScript, or the out-of-process provider protocol is designed.

## 2026-10-25 — SQLite is the first storage provider
- **Context:** D4. The file-and-journal approach meant building a crash-safe store, write-ahead journal, cross-process locking, stale-lock recovery, revision checks, interrupted-write recovery and search — a database, reimplemented.
- **Chosen:** SQLite in WAL mode: transactions, crash recovery, cross-process write serialisation and FTS5 lexical search. The database lives on a local filesystem; remote users reach it only through the service. Built-in `node:sqlite` is preferred, so there is no native dependency.
- **Rejected:** files plus a custom journal and locking — reinvents SQLite; Markdown files as the store — kept as a possible later provider, not built in v1; one owner per store as a universal restriction — narrows the agreed concurrency premise.
- **Revisit when:** `node:sqlite` lacks FTS5 or WAL behaviour on a supported Node version (fallback: a maintained native SQLite binding), or measurements show SQLite is the bottleneck.

## 2026-10-25 — A transactional outbox carries revisions to history
- **Context:** premise 1. Retrying "on next open" is too weak: pending history must survive crashes, keep the exact revision, and recover without duplicate commits.
- **Chosen:** each write commits the memory change and an outbox entry holding the exact revision snapshot in one SQLite transaction. The history provider drains entries in sequence order, one drainer per store, and each export is idempotent by operation identity. A write reports history persisted only once its entry is exported.
- **Rejected:** writing Git directly inside the request with no outbox — a crash between storage and Git loses the revision; one pending marker per memory — later updates overwrite earlier unexported revisions; distributed transactions — out of proportion.

## 2026-10-25 — Git history is readable revision files
- **Context:** inspectability without making Markdown the store.
- **Chosen:** the Git provider writes one human-readable file per memory into its own repository and commits once per exported revision, with MemoryKit identifiers in commit trailers. It drives the installed `git` executable. No push in v1.
- **Rejected:** a pure-JavaScript Git implementation — narrower feature coverage, and purge work later needs full Git; Git as canonical state — rejected with premise 1.

## 2026-10-25 — Three security profiles, one authorisation model
- **Context:** OIDC everywhere would make local use need an identity provider.
- **Chosen:** embedded trusts the host process and OS; local service binds loopback only and authenticates with locally issued bearer tokens; remote service requires TLS and validates JWTs from a configured OIDC issuer. All three resolve to a principal with namespace grants, and authorisation is identical.
- **Rejected:** OIDC for every mode — forces an identity provider on local users; no authentication for the local service — any local process could act as any principal; a custom identity provider — unnecessary.

## 2026-10-25 — One service process hosts the HTTP API and remote MCP
- **Chosen:** a single listener serves the versioned HTTP API and MCP over Streamable HTTP through the same service and authenticator. MCP over stdio runs embedded.
- **Rejected:** separate API and MCP processes — two deployments enforcing one policy; MCP as the only remote interface — conventional applications would need an MCP client.

## 2026-10-25 — Retention policy per namespace: full, metadata or none
- **Context:** content must not enter permanent Git history when policy forbids it.
- **Chosen:** each namespace has a history policy: `full` exports content, `metadata` exports everything except content and metadata values (recording a content hash), `none` exports nothing and history is not required. Default `full`.
- **Rejected:** a single store-wide policy — namespaces mix sensitive and ordinary memory; deferring retention — the brief requires it before content reaches history.

## 2026-10-25 — `AGENTS.md` is the canonical instruction entry point
- **Context:** `AGENTS.md` and `CLAUDE.md` both held scaffold content, so `ensure-project-files.ts` reported the shared-contract pointer as Ambiguous.
- **Chosen:** add the shared-contract section and a pointer to `design/` to `AGENTS.md`; add an `@AGENTS.md` import to `CLAUDE.md` so Claude Code reads it. Both files otherwise unchanged.
- **Rejected:** putting the pointer in `CLAUDE.md` — other agents would not see it; replacing `CLAUDE.md` with a bare import — destroys content the user asked to keep; duplicating the pointer in both — two copies drift.

## 2026-10-25 — v1 search is lexical and bounded
- **Context:** premise 6, adjudicated.
- **Chosen:** exact ID lookup, lexical matching, scope, lifecycle-state and metadata filters, bounded results, deterministic order, explicit complete/partial indicators. A query that hits a resource limit says its results may be incomplete; permission filtering never leaks content or metadata.
- **Rejected:** embeddings, vector databases, graph engines or LLM ranking as mandatory parts — they need infrastructure the install footprint forbids, and belong to optional future providers.

## 2026-10-25 — Every adapter goes through one application service
- **Context:** premise 5, adjudicated, with the HTTP API added.
- **Chosen:** embedded SDK, CLI, HTTP API, MCP stdio and MCP over HTTP call the same application service; equivalent authorised requests give equivalent records, identities, lifecycle and concurrency behaviour, domain errors and ordering. One shared conformance suite runs against all five.
- **Rejected:** per-adapter business rules — writes would diverge by transport; per-adapter acceptance logic — duplicated tests drift; identical wire formats across HTTP and MCP — unnecessary, only the domain meaning must match.

## 2026-10-25 — In-process providers are a v1 limitation, not an invariant
- **Context:** premise 4, partially agreed.
- **Chosen:** v1 providers run in-process in the core's language. Contracts carry no language-specific types and use a versioned external data representation, so an out-of-process, language-neutral provider protocol can follow.
- **Rejected:** cross-language provider hosting in v1 — no v1 provider needs it; same-language providers as a permanent rule — would close the provider ecosystem to other languages.

## 2026-10-25 — The core interprets lifecycle and `supersedes`, nothing else
- **Context:** premise 3, agreed.
- **Chosen:** the core interprets active, superseded, archived and tombstoned, and the `supersedes` link. Other relations (`derived_from`, `contradicts`, `validated_by`, `depends_on`, application-defined) are typed links stored without interpretation. Application metadata is application-owned; the core validates structure only.
- **Rejected:** core semantics for every relation, or graph processing in ordinary operations — that is a graph engine, which v1 defers.

## 2026-10-25 — Optimistic concurrency by expected revision
- **Context:** premise 2, agreed, with remote clients added.
- **Chosen:** the caller names the expected revision; conflicting guarded updates are rejected; concurrent creates cannot duplicate an identity; the same rules hold across processes sharing a store and for remote clients through the service. Locks are provider-internal and never in the public API.
- **Rejected:** last-writer-wins — silently loses updates (A8, S-E); distributed multi-node locking — v1 has one authoritative instance per store.

## 2026-10-25 — Storage owns live state; history failure is a reported partial outcome
- **Context:** premise 1, agreed with conditions (D5).
- **Chosen:** storage holds live state; the history provider records revisions. Under a history-required policy, a write whose history fails returns a partial outcome and leaves a durable pending-history operation carrying record identity, expected revision and operation identity; recovery at service start or on an authorised request retries it idempotently, without duplicate revisions. Outcomes distinguish storage persisted, history persisted, history pending, failed.
- **Rejected:** Git as the canonical store — makes Git a mandatory dependency, against the history abstraction; reporting success once storage persists — a false success (A7); distributed transactions between storage and history — infrastructure out of proportion to v1.

## 2026-10-25 — Tombstone and purge are separate operations
- **Context:** Git cannot guarantee erasure from history, clones, remotes, backups or caches.
- **Chosen:** ordinary delete tombstones (identity kept, excluded from active retrieval, history inspectable, reversible when authorised, not undone by a stale writer). Purge is separately authorised, removes what providers can, and reports exactly which boundaries were covered and which were not. Retention policy is applied before content enters history. Each provider advertises its deletion and purge capabilities. v1 may report full historical purge as unsupported.
- **Rejected:** delete meaning permanent erasure — undeliverable under Git and dishonest about copies; rewriting shared history or force-pushing as a side effect of delete or purge — breaks clones and commit identities without consent; Git's limits as every provider's contract — ties the contract to one provider.

## 2026-10-25 — Authorisation is enforced at the service boundary
- **Context:** an in-process library cannot stop its host, or any process with the same filesystem access, from reading the store.
- **Chosen:** embedded mode validates logical scope and operation requirements and does not claim to be a security boundary; service mode authenticates every request and authorises the operation before any provider runs, under an OS identity that owns the storage. Permissions separate read, write, delete/tombstone, history, purge and administration; purge and administration are never implied by write. Authentication uses an established mechanism — OAuth/OIDC or a supported gateway for remote MCP — with issuer, audience and permission validation, TLS, and `Origin` checks. The residual bypass for local processes sharing the service's identity is documented.
- **Rejected:** treating the SDK as a security boundary — false; a custom identity provider — unnecessary to ship v1; trusting caller-supplied agent names — not proof of identity.

## 2026-10-25 — Three deployment modes; remote access is v1
- **Context:** the brief assumed a single machine, contradicting a platform that exposes an API and an MCP server.
- **Chosen:** embedded, local-service and remote-service modes on the same core semantics. One authoritative instance per store may serve many remote clients.
- **Rejected:** single-machine only — fails S-B and S-C; multi-node replication, clustering or consensus — remote access is not distributed storage, and v1 does not need it.

## 2026-10-28 - Serve existing desktop hosts over stdio

- Context: Codex desktop 26.1023.6123.0 requests MCP 2025-06-18. Native host logs prove initialization fails with -32022 against the modern-only server, preventing tool discovery. This supersedes the stdio-only revision restriction in the S10 decision above.
- Chosen: use SDK v2's existing `serveStdio` option `legacy: 'serve'`. Its opening exchange pins one instance from the existing factory for either era. Keep HTTP modern-only and its authentication unchanged. No protocol shim, new service, storage or domain logic.
- Validation: an isolated subprocess test sends the host's exact initialize revision, discovers the existing tool catalog and checks create, namespace-filtered search, read, correction, tombstone and domain validation. Existing modern stdio/HTTP and access-control tests remain required. This protocol regression does not alone claim native desktop routing success.
