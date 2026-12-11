# Hybrid retrieval (4C): reopened for the no-answer target

Plan only. It changes no code, no contract and no earlier decision, downloads no model and adds
no dependency. Owner decision, 2026-12-11: [issue #32](https://github.com/The-Running-Dev/SubZeroDev.MemoryKit/issues/32),
option (b), and the five recommended choices at the end of this file. Slices S34 to S38 are in [30-slices.md](30-slices.md); the decision is the
2026-12-11 entry in [90-decisions.md](90-decisions.md).

Outcome (2026-12-11): S35's gate failed (`eval/retrieval/hybrid.md`). #32 closed with option (a),
lexical `retrieve` stays, and S36 to S38 were retired unbuilt (90-decisions, "S35 gate failed").

## The problem, from the recorded runs

S17's lexical `retrieve` meets every S14 target except one. It returns something for half the
no-answer questions, on the corpus and on `heldout.json`, against a target of at most 20%
(`eval/retrieval/baseline.md`). The held-out misses show the pattern:

| Question                                   | Returned          | Why it matches                               |
| ------------------------------------------ | ----------------- | -------------------------------------------- |
| when does the Alpha TLS certificate expire | `api-token-ttl`   | shares Alpha and expiry words, not the thing |
| how long are Beta database backups kept    | `backup-schedule` | the backup memory is Alpha's, not Beta's     |

A lexical rule cannot tell these from real answers: share ≥ 0.67 empties every no-answer
question and drops paraphrase recall to 0 (#32).

## This has been tried once

4C was reopened on 2026-10-28 for the same target and failed twice:

| Round | What ran                                                                         | Best corpus no-answer | Why it failed                                                                                                                                             |
| ----- | -------------------------------------------------------------------------------- | --------------------: | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S18   | MiniLM and bge-small vectors; floors, RRF, gated fusion; 55 rules                |                 0.750 | No absolute cosine floor separates near-miss no-answer questions from paraphrases. Vector-only reaches 0 at floor 0.45 only with paraphrase recall 0.571. |
| S21   | Two cross-encoders (≤ 100 MiB fp32) over S17, relaxed and RRF lists; 144 configs |                 0.250 | `none-scattered-words` ("Mira Okafor Kafka") keeps `owner-billing` at every threshold up to 0.7; held-out no-answer 0.750.                                |

S18 did show what vectors buy: on `heldout-2.json`, recall@10 rose from 0.429 to 0.857 and
paraphrase recall@10 from 0.143 to 0.786. The failure is answerability, not recall. Stage 5 closed
with S17's `retrieve`; S19 and S20 (vectors and hybrid retrieve) were retired unbuilt, and their
text is in `git show 7366e48:design/30-slices.md`.

So this plan does not rebuild S19 and S20 or re-run their grids. It measures only what was not
tried, against a gate fixed here, and builds only if that gate passes.

## Premises

1. Lexical `retrieve` stays the default and the only path with no embedder configured, byte for
   byte (brief premise 6, the install-footprint and offline lines).
2. Vectors are needed for recall. The bars below require recall@10 ≥ 0.90 on each held-out set,
   and lexical candidates alone reach 0.429 on `heldout-2.json`. So vectors must add candidates,
   not only re-rank lexical ones.
3. Answerability needs a signal neither S18 nor S21 had. The candidates below are a
   store-relative similarity margin, a lexical contradiction veto and larger rerankers.
4. The existing held-out sets are no longer clean. They were reported in S18 and S21, and this
   plan's candidates were shaped by their failures. A new held-out set (S34), written before any
   candidate runs, is the confirmation that counts.

## Eval bars (the S35 gate)

Every bar holds on each of four sets: the corpus (fitted, it chooses), `heldout.json`,
`heldout-2.json` and the new `heldout-3.json` (all three confirm and choose nothing).

| Bar                                    |  Corpus | Each held-out set | Note                                                                         |
| -------------------------------------- | ------: | ----------------: | ---------------------------------------------------------------------------- |
| no-answer questions returning anything |   ≤ 20% |             ≤ 20% | Corpus and `heldout.json` have 4 each, so 0 of 4; `heldout-2.json` ≤ 2 of 13 |
| recall@10                              |  ≥ 0.90 |            ≥ 0.90 | S18's best reached 0.857 on `heldout-2.json`                                 |
| paraphrase recall@10                   |  ≥ 0.70 |            ≥ 0.70 |                                                                              |
| exact recall@5                         |     1.0 |                 — | S14 corpus conditions (S18.4)                                                |
| MRR                                    |  ≥ 0.75 |                 — |                                                                              |
| non-relevant in the top 10             |     ≤ 2 |                 — |                                                                              |
| hard thresholds                        |    hold |              hold | no exposure, no obsolete result, no unexpected error, every config           |
| model time per query, warm, p95        | ≤ 50 ms |                 — | query embedding plus any reranking (S21's cost condition)                    |

Selection follows S18.4: among configurations meeting every corpus bar, the highest recall@10,
then MRR, then the fewest non-relevant, then the smaller model. The gate passes when the chosen
configuration meets every held-out bar. A failed gate is reported as failed, with its values.

## Candidates for S35

Each is measured alone and in the combinations listed; the grid is fixed before any run, and no
configuration is added after `heldout-3.json` is scored.

- **Candidate sources** (as S18 and S21): S17's list; S17 with the share relaxed to any word;
  the vector list; RRF (k = 60) of a lexical list and the vector list, each cut to depth 50.
- **Embedders.** MiniLM and bge-small again only as reference rows. Up to four larger English
  models available as ONNX for `@huggingface/transformers`, for example `bge-base-en-v1.5`,
  `gte-base`, `snowflake-arctic-embed-m` or `nomic-embed-text-v1.5`. Each is pinned by
  revision, and its size is measured, not assumed. Only models within 150 MiB on disk each and
  600 MiB in total are downloaded, and the list with sizes goes to the owner before any download.
- **Store-relative margin.** S18 used an absolute cosine floor. This scores a memory by how far
  its similarity stands above the query's own background: the cosine minus the mean of that
  query's similarities at ranks 11 to 50 in the store, on a fixed grid. A question nothing
  answers has a flat top; an answered one has a peak.
- **Contradiction veto.** Lexical and model-free. After stopwords and stemming, a query word
  that the store knows (it occurs in at least one readable memory) and that is rare there (in at
  most a share θ of memories, θ ∈ {0.01, 0.05, 0.10}) vetoes a memory that lacks it. "Beta" in
  the Beta-backups question vetoes Alpha's backup memory; "Kafka" vetoes `owner-billing`. A
  word the store does not know never vetoes, so paraphrases that use new words are not hurt.
- **Rerankers beyond S21's limit.** S21 excluded models over 100 MiB fp32 and quantized models.
  `bge-reranker-base` (1,061 MiB fp32) quantized, and `mxbai-rerank-xsmall-v1` (271 MiB fp32)
  quantized, at S21's thresholds, each only if its measured size is within the 150 MiB ceiling.
- **Combinations:** margin + veto; veto + reranker; margin + veto + reranker.

A hosted embedding API is not measured: the owner chose in-process ONNX (decision 1).

## Embedding source

| Option                          | What it is                                                                                                                            | Install and runtime                                                                                                                                                                                                                                | Offline                       | Privacy                              |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- | ------------------------------------ |
| **A. In-process ONNX (chosen)** | `@huggingface/transformers` behind an `Embedder` port, on its own package export, as an optional peer dependency                      | The eval lock pins 4.3.2 with 69 packages, including `onnxruntime-node` and `sharp` with per-platform native binaries. Model weights are separate: MiniLM 86.9 MiB, bge-small 127.6 MiB fp32. Cold start 537 to 716 ms; query 4 to 9 ms p50 (S18). | Yes, from a local model cache | Content never leaves the process     |
| A2. ONNX Runtime directly       | `onnxruntime-node` and `@huggingface/tokenizers` without the transformers package                                                     | Fewer packages and no `sharp`; MemoryKit owns pooling and normalisation code                                                                                                                                                                       | Yes                           | Same as A                            |
| B. Local runtime                | The existing `providers-command` port (`CommandEmbeddings`), or an HTTP adapter, to a model server the owner runs (Ollama, llama.cpp) | No npm dependency; a separate process the owner installs and keeps running; per-call spawn cost for the command form                                                                                                                               | Yes                           | Content stays on the machine         |
| C. Hosted API                   | An embeddings endpoint of a hosted provider                                                                                           | No local weights; an account, a key, cost per call, network on every query and every write                                                                                                                                                         | No                            | Memory content goes to a third party |

Chosen (2026-12-11): A for S35, because S18 and S21 already run there. S36 chooses between A and
A2 from the installed size it measures; both are in-process ONNX. B works through the same
`Embedder` port at little extra cost. C is not built.

## Vector storage

**SQLite.** Schema 5 adds `memory_vectors(memory_id, model, revision, dims,
vector BLOB)` to the store's own database: float32 little-endian, primary key
`(memory_id, model)`, deleted with the memory in the same transaction as a purge. Similarity is
exact cosine in TypeScript over a resident `Float32Array` of current vectors, loaded lazily when
the first hybrid query runs and kept in step on write. S18 measured exact top-10 over 384
dimensions at about 12 to 17 ms for 10,000 vectors and 136 ms p50 for 100,000. So 10,000 meets
the 50 ms target and 100,000 does not; 100,000 is reported and recorded as a limitation, with
approximate search deferred behind a trigger.

Rejected for SQLite: `sqlite-vec` (a native binary per platform, and `node:sqlite` extension
loading); vectors as JSON text (S22's `SqliteEmbeddingIndex` format: larger and slower to parse);
a separate vector file (a purge would span two databases); an approximate index now (a new
dependency for a size the targets do not require).

**PostgreSQL.** Its `retrieve` is already not S17's rule: it ranks in TypeScript with plural
folding and score 0 (limitation `lexical-plural-ranking`). So SQLite's results do not transfer.

| Option          | Storage                                                       | Search                                        | Needs                                                                          |
| --------------- | ------------------------------------------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------ |
| **P1 (chosen)** | `bytea` table in the store's database, same columns as SQLite | Exact cosine in TypeScript, as SQLite         | Nothing new                                                                    |
| P2              | `pgvector` `vector(n)` column, HNSW index                     | In the database, approximate                  | The extension installed, with the privileges for it; not on every managed host |
| P3              | none                                                          | lexical only; no `retrieve.hybrid` capability | Nothing; hybrid is SQLite-only                                                 |

P1 declares `retrieve.hybrid` only if the S35 rule, run against PostgreSQL, meets the same bars
on all four sets. Otherwise PostgreSQL stays P3 and the limitation is recorded.

## Freshness

Embedding never runs inside the write transaction: a model call must not hold the store's write
lock. A record is lexically retrievable at once. Its vector is written after commit by a
background indexer in the service, or by an explicit `syncVectors()` in embedded use. A vector
whose revision is not the record's is ignored, and the memory is still a lexical candidate.
`StoreStatus.vectors` reports the model, the count indexed and the count pending.

## Hybrid scoring

Hybrid is the default whenever an embedder is configured: configuring one is the opt-in
(decision 4). With an embedder configured and loaded, `retrieve`:

1. applies the same scope, state, kind, metadata and permission filters as today;
2. builds the lexical list under S35's chosen lexical rule, and the vector list from current
   vectors, each to depth 50;
3. fuses them by RRF (k = 60), ties broken by id;
4. keeps only memories that pass S35's answerability gate (margin, veto, reranker or a
   combination) and returns nothing when none pass;
5. pages through the kept list with a cursor that names the method, model and position.

The S17 rule is untouched for the lexical-only path.

## The `retrieve` contract

The signature and every current field stay. S37 adds, and only then (the 2026-10-28 closure
removed signatures nothing implemented, and this plan does not put them back early):

- `RetrieveResult.ranking`: `{ method: 'lexical' | 'hybrid'; reason?: ... }`, where the reason
  is `no_embedder`, `embedder_unavailable` or `query_timeout` and says why the store answered
  lexically.
- `match.score`: the fused RRF score in hybrid results, the BM25 rank in lexical ones; still
  comparable within one result only.
- `match.terms`: the query words the memory matched lexically. It can be empty when the vector
  list alone found the memory. The excerpt then starts at the beginning of the content.
- `match.similarity?: number`: the cosine, present when the memory has a current vector.
- A hybrid cursor used when the embedder is unavailable fails with `ValidationFailed`,
  `details.reason = "cursor_needs_embedder"`.
- Capability `retrieve.hybrid`; `StoreStatus.vectors`.

`search` does not change.

## Offline and failure

- The model loads from the local cache only. A download happens only through an explicit fetch
  command or `allowDownload: true`; never inside `retrieve`.
- A missing, corrupt or unloadable model answers lexically with `embedder_unavailable`. A query
  embedding over 1,000 ms answers lexically with `query_timeout`.
- A one-shot CLI call pays the model's cold start, about 0.5 s for MiniLM-sized models (S18).
  The service and MCP server keep the model loaded. Opening a store does not load the model.

## Install size and dependencies

The root package gains no required dependency. The embedder ships on its own export with an
optional peer dependency, imported lazily; a test checks that importing the root package does
not load it. `npm ci`, `npm test` and CI never install a model; tests use a deterministic hash
embedder. S36 reports, per OS, the installed size of the optional dependency tree and of each
model.

## Stop rules

- No product code before S35 passes. No download before the owner sees the model list with its
  measured sizes (S35.1). The optional dependency is approved in principle (decision 1); S36
  reports its installed size before it ships.
- No change to the bars, the held-out sets or the grid after any held-out score is seen.
- A failed S35 gate closes #32 with option (a): a 90-decisions entry records the miss as
  accepted, and S36 to S38 are retired unbuilt. A third round needs a new owner decision.

## Owner decisions (2026-12-11)

The owner took every recommendation:

1. **Embedding source:** in-process ONNX, option A (or A2 if S36 measures it smaller), as an
   optional peer dependency on its own export. No local-runtime adapter and no hosted API now.
2. **Model size ceiling for S35:** 150 MiB per model on disk and 600 MiB in total. Quantized
   `mxbai-rerank-xsmall-v1` and the larger embedders are measured if they fit;
   `bge-reranker-base` only if its quantized size does. The exact list with measured sizes still
   goes to the owner before any download.
3. **PostgreSQL:** P1, `bytea` vectors scored exactly in TypeScript, no extension.
4. **Default:** hybrid whenever an embedder is configured.
5. **`heldout-3.json`:** written in S34 and reviewed by the owner in its PR before any candidate
   runs.
