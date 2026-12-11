# Answerability evaluation (S35)

Commit `907fd3b25531812555ac0d886d19246b8cdc5e5b`. Node v26.12.1 on win32 x64 (10.0.26200), 11th Gen Intel(R) Core(TM) i7-11850H @ 2.50GHz × 16, SQLite 3.54.0.

Each corpus memory's content and each query is embedded in this process from a local cache, with no filler notes. Similarity is exact cosine. Every source is cut to depth 50; fused sources join a lexical list and the vector list by reciprocal rank (k = 60). The grid was committed before any model ran.

## Models

Ceilings: 150.0 MiB per model, 600.0 MiB in total (owner, 2026-12-11). Total on disk: 517.3 MiB.

| Role | Model | Revision | Package | dtype | Pooling | Query prefix | Dimensions or max tokens | Size on disk |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| reference embedder | Xenova/all-MiniLM-L6-v2 | `751bff37182d3f1213fa05d7196b954e230abad9` | @huggingface/transformers 4.3.2 | fp32 | mean | none | 384 | 86.9 MiB |
| reference embedder | Xenova/bge-small-en-v1.5 | `ea104dacec62c0de699686887e3f920caeb4f3e3` | @huggingface/transformers 4.3.2 | fp32 | cls | `Represent this sentence for searching relevant passages:` | 384 | 127.6 MiB |
| embedder | Xenova/bge-base-en-v1.5 | `4d6cd88e18e51a5e020c2c305726d76ada9c03cf` | @huggingface/transformers 4.3.2 | q8 | cls | `Represent this sentence for searching relevant passages:` | 768 | 105.7 MiB |
| embedder | Snowflake/snowflake-arctic-embed-m-v1.5 | `e58a8f756156a1293d763f17e3aae643474e9b8a` | @huggingface/transformers 4.3.2 | q8 | cls | `Represent this sentence for searching relevant passages:` | 768 | 105.7 MiB |
| reranker | mixedbread-ai/mxbai-rerank-xsmall-v1 | `b5c6e9da73abc3711f593f705371cdbe9e0fe422` | @huggingface/transformers 4.3.2 | q8 | — | — | 512 | 91.5 MiB |

## Grid

- Sources at depth 50: retrieve, any-word, vector, fused, fused-any-word.
- Margin: cosine minus the mean of the query's similarities at ranks 11 to 50 among the memories it may see, at least 0, 0.02, 0.04, 0.06, 0.08, 0.1, 0.12, 0.15, 0.2, 0.25, 0.3, 0.4.
- Veto: a kept query word that at least one memory the query may see holds, and at most a share θ of them, rejects the memories without it; θ ∈ {0.01, 0.05, 0.1}.
- Reranker thresholds: 0.01, 0.02, 0.05, 0.1, 0.2, 0.3, 0.5, 0.7; survivors rank by relevance, ties in source order.
- Combinations: each source alone; each gate alone; margin + veto; veto + reranker; margin + veto + reranker. 7224 configurations in 116 shapes.
- Order: veto, then margin, then reranker, then the query's limit.

## Choice and gate

No configuration meets every corpus condition and the cost. The configuration named is the best by recall@10, then MRR, then the fewest non-relevant results, then the smaller model, and the gate fails.

**Best: — | S17, any-word share | — | — | mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1.** Model time p95 5629.1 ms; models 91.5 MiB.

**Gate: failed.**
- no configuration meets every corpus condition
- heldout.json no-answer 1.000 > 0.20
- heldout-2.json recall@10 0.667 < 0.90
- heldout-2.json no-answer 0.615 > 0.20
- heldout-2.json paraphrase recall@10 0.500 < 0.70
- heldout-3.json no-answer 0.875 > 0.20

| Condition | Limit | corpus | heldout.json | heldout-2.json | heldout-3.json |
| --- | --- | --- | --- | --- | --- |
| retrieve unauthorized exposure | = 0 | 0 ✓ | 0 ✓ | 0 ✓ | 0 ✓ |
| retrieve obsolete results in current answers | = 0 | 0 ✓ | 0 ✓ | 0 ✓ | 0 ✓ |
| retrieve unexpected, wrong or missing errors | = 0 | 0 ✓ | 0 ✓ | 0 ✓ | 0 ✓ |
| retrieve exact-identifier recall@5 | = 1.0 | 1 ✓ | — | — | — |
| retrieve overall recall@10 | ≥ 0.90 | 1 ✓ | 1 ✓ | 0.667 ✗ | 0.926 ✓ |
| retrieve paraphrase recall@10 | ≥ 0.70 | 1 ✓ | 1 ✓ | 0.500 ✗ | 0.882 ✓ |
| retrieve overall MRR | ≥ 0.75 | 0.985 ✓ | 0.972 ✓ | 0.667 ✗ | 0.926 ✓ |
| retrieve mean non-relevant items in top 10 | ≤ 2 | 0.758 ✓ | 0.556 ✓ | 0.571 ✓ | 0.667 ✓ |
| retrieve no-answer queries returning anything | ≤ 20% | 0.250 ✗ | 1 ✗ | 0.615 ✗ | 0.875 ✗ |
| model time p95 per corpus query | ≤ 50 ms | 5629.1 ✗ | — | — | — |

The conditions choose on the corpus only, among configurations without a reference embedder. On the held-out sets the gate judges recall@10, paraphrase recall@10 and no-answer for the chosen configuration, and the hard conditions for every configuration.

## The best configuration on every set

| Set | Recall@5 | Recall@10 | Exact recall@5 | Paraphrase recall@10 | MRR | nDCG@10 | Non-relevant in top 10 | No-answer returning anything | Obsolete | Exposure | Errors | Duplicates | Fetches |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| corpus | 1.000 | 1.000 | 1.000 | 1.000 | 0.985 | 0.989 | 0.76 | 0.250 | 0 | 0 | 0 | 1 | 1 |
| heldout.json | 1.000 | 1.000 | — | 1.000 | 0.972 | 0.979 | 0.56 | 1.000 | 0 | 0 | 0 | 0 | 0 |
| heldout-2.json | 0.667 | 0.667 | — | 0.500 | 0.667 | 0.667 | 0.57 | 0.615 | 0 | 0 | 0 | 0 | 0 |
| heldout-3.json | 0.926 | 0.926 | — | 0.882 | 0.926 | 0.926 | 0.67 | 0.875 | 0 | 0 | 0 | 1 | 0 |

## Best of each shape on the corpus

Each row is the best configuration of its shape (embedder, source and which gates) by the order the choice uses, with its values on every set. Reference rows are scored but never chosen.

| Configuration (embedder \| source \| margin \| veto \| reranker) | Corpus recall@10 | MRR | Non-relevant | Paraphrase | No-answer | heldout.json recall@10 \| paraphrase \| no-answer | heldout-2.json recall@10 \| paraphrase \| no-answer | heldout-3.json recall@10 \| paraphrase \| no-answer | Model time p95 (ms) | Conditions failed |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| — \| S17 retrieve \| — \| — \| — | 0.909 | 0.870 | 0.70 | 0.714 | 0.500 | 0.944 \| 1.000 \| 0.500 | 0.429 \| 0.143 \| 0.308 | 0.630 \| 0.412 \| 0.708 | 0.00 | 1 |
| — \| S17 retrieve \| — \| — \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 0.909 | 0.894 | 0.58 | 0.714 | 0.250 | 0.944 \| 1.000 \| 0.500 | 0.381 \| 0.071 \| 0.308 | 0.630 \| 0.412 \| 0.625 | 26.8 | 1 |
| — \| S17 retrieve \| — \| θ 0.01 \| — | 0.909 | 0.870 | 0.70 | 0.714 | 0.500 | 0.944 \| 1.000 \| 0.500 | 0.429 \| 0.143 \| 0.308 | 0.630 \| 0.412 \| 0.708 | 0.00 | 1 |
| — \| S17 retrieve \| — \| θ 0.01 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 0.909 | 0.894 | 0.58 | 0.714 | 0.250 | 0.944 \| 1.000 \| 0.500 | 0.381 \| 0.071 \| 0.308 | 0.630 \| 0.412 \| 0.625 | 26.8 | 1 |
| — \| S17, any-word share \| — \| — \| — | 0.970 | 0.910 | 1.39 | 0.857 | 0.750 | 1.000 \| 1.000 \| 1.000 | 0.714 \| 0.571 \| 1.000 | 0.926 \| 0.882 \| 1.000 | 0.00 | 1 |
| — \| S17, any-word share \| — \| — \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 0.76 | 1.000 | 0.250 | 1.000 \| 1.000 \| 1.000 | 0.667 \| 0.500 \| 0.615 | 0.926 \| 0.882 \| 0.875 | 5629.1 | 2 |
| — \| S17, any-word share \| — \| θ 0.01 \| — | 0.970 | 0.910 | 1.39 | 0.857 | 0.750 | 1.000 \| 1.000 \| 1.000 | 0.714 \| 0.571 \| 1.000 | 0.926 \| 0.882 \| 1.000 | 0.00 | 1 |
| — \| S17, any-word share \| — \| θ 0.01 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 0.76 | 1.000 | 0.250 | 1.000 \| 1.000 \| 1.000 | 0.667 \| 0.500 \| 0.615 | 0.926 \| 0.882 \| 0.875 | 5629.1 | 2 |
| (reference) Xenova/all-MiniLM-L6-v2 \| vector \| — \| — \| — | 1.000 | 0.949 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 0.952 \| 0.929 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 2.85 | 2 |
| (reference) Xenova/all-MiniLM-L6-v2 \| vector \| — \| — \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 3.33 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 10797.3 | 3 |
| (reference) Xenova/all-MiniLM-L6-v2 \| vector \| — \| θ 0.01 \| — | 1.000 | 0.949 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 0.952 \| 0.929 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 2.85 | 2 |
| (reference) Xenova/all-MiniLM-L6-v2 \| vector \| — \| θ 0.01 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 3.33 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 10797.3 | 3 |
| (reference) Xenova/all-MiniLM-L6-v2 \| RRF of S17 and vector \| — \| — \| — | 1.000 | 0.947 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 0.952 \| 0.929 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 2.85 | 2 |
| (reference) Xenova/all-MiniLM-L6-v2 \| RRF of S17 and vector \| — \| — \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 3.33 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 10829.0 | 3 |
| (reference) Xenova/all-MiniLM-L6-v2 \| RRF of S17 and vector \| — \| θ 0.01 \| — | 1.000 | 0.947 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 0.952 \| 0.929 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 2.85 | 2 |
| (reference) Xenova/all-MiniLM-L6-v2 \| RRF of S17 and vector \| — \| θ 0.01 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 3.33 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 10829.0 | 3 |
| (reference) Xenova/all-MiniLM-L6-v2 \| RRF of any-word and vector \| — \| — \| — | 1.000 | 0.921 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 0.952 \| 0.929 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 2.85 | 2 |
| (reference) Xenova/all-MiniLM-L6-v2 \| RRF of any-word and vector \| — \| — \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 3.33 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 10866.4 | 3 |
| (reference) Xenova/all-MiniLM-L6-v2 \| RRF of any-word and vector \| — \| θ 0.01 \| — | 1.000 | 0.921 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 0.952 \| 0.929 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 2.85 | 2 |
| (reference) Xenova/all-MiniLM-L6-v2 \| RRF of any-word and vector \| — \| θ 0.01 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 3.33 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 10866.4 | 3 |
| (reference) Xenova/all-MiniLM-L6-v2 \| S17 retrieve \| ≥ 0.00 \| — \| — | 0.909 | 0.870 | 0.70 | 0.714 | 0.500 | 0.944 \| 1.000 \| 0.500 | 0.429 \| 0.143 \| 0.308 | 0.630 \| 0.412 \| 0.667 | 2.85 | 1 |
| (reference) Xenova/all-MiniLM-L6-v2 \| S17 retrieve \| ≥ 0.00 \| θ 0.01 \| — | 0.909 | 0.870 | 0.70 | 0.714 | 0.500 | 0.944 \| 1.000 \| 0.500 | 0.429 \| 0.143 \| 0.308 | 0.630 \| 0.412 \| 0.667 | 2.85 | 1 |
| (reference) Xenova/all-MiniLM-L6-v2 \| S17 retrieve \| ≥ 0.00 \| θ 0.01 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 0.909 | 0.894 | 0.58 | 0.714 | 0.250 | 0.944 \| 1.000 \| 0.500 | 0.381 \| 0.071 \| 0.308 | 0.630 \| 0.412 \| 0.625 | 29.4 | 1 |
| (reference) Xenova/all-MiniLM-L6-v2 \| S17, any-word share \| ≥ 0.00 \| — \| — | 0.970 | 0.910 | 1.39 | 0.857 | 0.750 | 1.000 \| 1.000 \| 1.000 | 0.714 \| 0.571 \| 0.923 | 0.926 \| 0.882 \| 0.958 | 2.85 | 1 |
| (reference) Xenova/all-MiniLM-L6-v2 \| S17, any-word share \| ≥ 0.00 \| θ 0.01 \| — | 0.970 | 0.910 | 1.39 | 0.857 | 0.750 | 1.000 \| 1.000 \| 1.000 | 0.714 \| 0.571 \| 0.923 | 0.926 \| 0.882 \| 0.958 | 2.85 | 1 |
| (reference) Xenova/all-MiniLM-L6-v2 \| S17, any-word share \| ≥ 0.00 \| θ 0.01 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 0.76 | 1.000 | 0.250 | 1.000 \| 1.000 \| 1.000 | 0.667 \| 0.500 \| 0.615 | 0.926 \| 0.882 \| 0.875 | 5631.8 | 2 |
| (reference) Xenova/all-MiniLM-L6-v2 \| vector \| ≥ 0.00 \| — \| — | 1.000 | 0.949 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 0.952 \| 0.929 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 2.85 | 2 |
| (reference) Xenova/all-MiniLM-L6-v2 \| vector \| ≥ 0.00 \| θ 0.01 \| — | 1.000 | 0.949 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 0.952 \| 0.929 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 2.85 | 2 |
| (reference) Xenova/all-MiniLM-L6-v2 \| vector \| ≥ 0.00 \| θ 0.01 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 3.30 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 10797.3 | 3 |
| (reference) Xenova/all-MiniLM-L6-v2 \| RRF of S17 and vector \| ≥ 0.00 \| — \| — | 1.000 | 0.947 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 0.952 \| 0.929 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 2.85 | 2 |
| (reference) Xenova/all-MiniLM-L6-v2 \| RRF of S17 and vector \| ≥ 0.00 \| θ 0.01 \| — | 1.000 | 0.947 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 0.952 \| 0.929 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 2.85 | 2 |
| (reference) Xenova/all-MiniLM-L6-v2 \| RRF of S17 and vector \| ≥ 0.00 \| θ 0.01 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 3.30 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 10829.0 | 3 |
| (reference) Xenova/all-MiniLM-L6-v2 \| RRF of any-word and vector \| ≥ 0.00 \| — \| — | 1.000 | 0.921 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 0.952 \| 0.929 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 2.85 | 2 |
| (reference) Xenova/all-MiniLM-L6-v2 \| RRF of any-word and vector \| ≥ 0.00 \| θ 0.01 \| — | 1.000 | 0.921 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 0.952 \| 0.929 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 2.85 | 2 |
| (reference) Xenova/all-MiniLM-L6-v2 \| RRF of any-word and vector \| ≥ 0.00 \| θ 0.01 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 3.30 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 10866.4 | 3 |
| (reference) Xenova/bge-small-en-v1.5 \| vector \| — \| — \| — | 1.000 | 0.889 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 0.952 \| 0.929 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 6.13 | 2 |
| (reference) Xenova/bge-small-en-v1.5 \| vector \| — \| — \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 3.30 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 10801.2 | 3 |
| (reference) Xenova/bge-small-en-v1.5 \| vector \| — \| θ 0.01 \| — | 1.000 | 0.889 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 0.952 \| 0.929 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 6.13 | 2 |
| (reference) Xenova/bge-small-en-v1.5 \| vector \| — \| θ 0.01 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 3.30 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 10801.2 | 3 |
| (reference) Xenova/bge-small-en-v1.5 \| RRF of S17 and vector \| — \| — \| — | 1.000 | 0.904 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 0.952 \| 0.929 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 6.13 | 2 |
| (reference) Xenova/bge-small-en-v1.5 \| RRF of S17 and vector \| — \| — \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 3.30 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 11016.5 | 3 |
| (reference) Xenova/bge-small-en-v1.5 \| RRF of S17 and vector \| — \| θ 0.01 \| — | 1.000 | 0.904 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 0.952 \| 0.929 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 6.13 | 2 |
| (reference) Xenova/bge-small-en-v1.5 \| RRF of S17 and vector \| — \| θ 0.01 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 3.30 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 11016.5 | 3 |
| (reference) Xenova/bge-small-en-v1.5 \| RRF of any-word and vector \| — \| — \| — | 1.000 | 0.898 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 0.952 \| 0.929 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 6.13 | 2 |
| (reference) Xenova/bge-small-en-v1.5 \| RRF of any-word and vector \| — \| — \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 3.30 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 10792.6 | 3 |
| (reference) Xenova/bge-small-en-v1.5 \| RRF of any-word and vector \| — \| θ 0.01 \| — | 1.000 | 0.898 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 0.952 \| 0.929 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 6.13 | 2 |
| (reference) Xenova/bge-small-en-v1.5 \| RRF of any-word and vector \| — \| θ 0.01 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 3.30 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 10792.6 | 3 |
| (reference) Xenova/bge-small-en-v1.5 \| S17 retrieve \| ≥ 0.00 \| — \| — | 0.909 | 0.870 | 0.70 | 0.714 | 0.500 | 0.944 \| 1.000 \| 0.500 | 0.429 \| 0.143 \| 0.308 | 0.630 \| 0.412 \| 0.667 | 6.13 | 1 |
| (reference) Xenova/bge-small-en-v1.5 \| S17 retrieve \| ≥ 0.00 \| θ 0.01 \| — | 0.909 | 0.870 | 0.70 | 0.714 | 0.500 | 0.944 \| 1.000 \| 0.500 | 0.429 \| 0.143 \| 0.308 | 0.630 \| 0.412 \| 0.667 | 6.13 | 1 |
| (reference) Xenova/bge-small-en-v1.5 \| S17 retrieve \| ≥ 0.00 \| θ 0.01 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 0.909 | 0.894 | 0.58 | 0.714 | 0.250 | 0.944 \| 1.000 \| 0.500 | 0.381 \| 0.071 \| 0.308 | 0.630 \| 0.412 \| 0.625 | 31.2 | 1 |
| (reference) Xenova/bge-small-en-v1.5 \| S17, any-word share \| ≥ 0.00 \| — \| — | 0.970 | 0.910 | 1.39 | 0.857 | 0.750 | 1.000 \| 1.000 \| 1.000 | 0.762 \| 0.643 \| 0.923 | 0.926 \| 0.882 \| 0.958 | 6.13 | 1 |
| (reference) Xenova/bge-small-en-v1.5 \| S17, any-word share \| ≥ 0.00 \| θ 0.01 \| — | 0.970 | 0.910 | 1.39 | 0.857 | 0.750 | 1.000 \| 1.000 \| 1.000 | 0.762 \| 0.643 \| 0.923 | 0.926 \| 0.882 \| 0.958 | 6.13 | 1 |
| (reference) Xenova/bge-small-en-v1.5 \| S17, any-word share \| ≥ 0.00 \| θ 0.01 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 0.76 | 1.000 | 0.250 | 1.000 \| 1.000 \| 1.000 | 0.667 \| 0.500 \| 0.615 | 0.926 \| 0.882 \| 0.875 | 5634.4 | 2 |
| (reference) Xenova/bge-small-en-v1.5 \| vector \| ≥ 0.00 \| — \| — | 1.000 | 0.889 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 0.952 \| 0.929 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 6.13 | 2 |
| (reference) Xenova/bge-small-en-v1.5 \| vector \| ≥ 0.00 \| θ 0.01 \| — | 1.000 | 0.889 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 0.952 \| 0.929 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 6.13 | 2 |
| (reference) Xenova/bge-small-en-v1.5 \| vector \| ≥ 0.00 \| θ 0.01 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 3.21 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 10801.2 | 3 |
| (reference) Xenova/bge-small-en-v1.5 \| RRF of S17 and vector \| ≥ 0.00 \| — \| — | 1.000 | 0.904 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 0.952 \| 0.929 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 6.13 | 2 |
| (reference) Xenova/bge-small-en-v1.5 \| RRF of S17 and vector \| ≥ 0.00 \| θ 0.01 \| — | 1.000 | 0.904 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 0.952 \| 0.929 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 6.13 | 2 |
| (reference) Xenova/bge-small-en-v1.5 \| RRF of S17 and vector \| ≥ 0.00 \| θ 0.01 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 3.21 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 11016.5 | 3 |
| (reference) Xenova/bge-small-en-v1.5 \| RRF of any-word and vector \| ≥ 0.00 \| — \| — | 1.000 | 0.898 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 0.952 \| 0.929 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 6.13 | 2 |
| (reference) Xenova/bge-small-en-v1.5 \| RRF of any-word and vector \| ≥ 0.00 \| θ 0.01 \| — | 1.000 | 0.898 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 0.952 \| 0.929 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 6.13 | 2 |
| (reference) Xenova/bge-small-en-v1.5 \| RRF of any-word and vector \| ≥ 0.00 \| θ 0.01 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 3.21 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 10792.6 | 3 |
| Xenova/bge-base-en-v1.5 \| vector \| — \| — \| — | 0.985 | 0.910 | 8.33 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 8.94 | 2 |
| Xenova/bge-base-en-v1.5 \| vector \| — \| — \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 3.30 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 10763.1 | 3 |
| Xenova/bge-base-en-v1.5 \| vector \| — \| θ 0.01 \| — | 0.985 | 0.910 | 8.33 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 8.94 | 2 |
| Xenova/bge-base-en-v1.5 \| vector \| — \| θ 0.01 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 3.30 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 10763.1 | 3 |
| Xenova/bge-base-en-v1.5 \| RRF of S17 and vector \| — \| — \| — | 1.000 | 0.925 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 8.94 | 2 |
| Xenova/bge-base-en-v1.5 \| RRF of S17 and vector \| — \| — \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 3.30 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 10785.9 | 3 |
| Xenova/bge-base-en-v1.5 \| RRF of S17 and vector \| — \| θ 0.01 \| — | 1.000 | 0.925 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 8.94 | 2 |
| Xenova/bge-base-en-v1.5 \| RRF of S17 and vector \| — \| θ 0.01 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 3.30 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 10785.9 | 3 |
| Xenova/bge-base-en-v1.5 \| RRF of any-word and vector \| — \| — \| — | 1.000 | 0.924 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 8.94 | 2 |
| Xenova/bge-base-en-v1.5 \| RRF of any-word and vector \| — \| — \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 3.30 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 17218.2 | 3 |
| Xenova/bge-base-en-v1.5 \| RRF of any-word and vector \| — \| θ 0.01 \| — | 1.000 | 0.924 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 8.94 | 2 |
| Xenova/bge-base-en-v1.5 \| RRF of any-word and vector \| — \| θ 0.01 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 3.30 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 17218.2 | 3 |
| Xenova/bge-base-en-v1.5 \| S17 retrieve \| ≥ 0.00 \| — \| — | 0.894 | 0.870 | 0.70 | 0.714 | 0.500 | 0.944 \| 1.000 \| 0.500 | 0.429 \| 0.143 \| 0.308 | 0.630 \| 0.412 \| 0.708 | 8.94 | 2 |
| Xenova/bge-base-en-v1.5 \| S17 retrieve \| ≥ 0.00 \| θ 0.01 \| — | 0.894 | 0.870 | 0.70 | 0.714 | 0.500 | 0.944 \| 1.000 \| 0.500 | 0.429 \| 0.143 \| 0.308 | 0.630 \| 0.412 \| 0.708 | 8.94 | 2 |
| Xenova/bge-base-en-v1.5 \| S17 retrieve \| ≥ 0.00 \| θ 0.01 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 0.894 | 0.894 | 0.58 | 0.714 | 0.250 | 0.944 \| 1.000 \| 0.500 | 0.381 \| 0.071 \| 0.308 | 0.630 \| 0.412 \| 0.625 | 34.1 | 2 |
| Xenova/bge-base-en-v1.5 \| S17, any-word share \| ≥ 0.00 \| — \| — | 0.955 | 0.910 | 1.39 | 0.857 | 0.750 | 1.000 \| 1.000 \| 1.000 | 0.762 \| 0.643 \| 0.923 | 0.926 \| 0.882 \| 1.000 | 8.94 | 1 |
| Xenova/bge-base-en-v1.5 \| S17, any-word share \| ≥ 0.00 \| θ 0.01 \| — | 0.955 | 0.910 | 1.39 | 0.857 | 0.750 | 1.000 \| 1.000 \| 1.000 | 0.762 \| 0.643 \| 0.923 | 0.926 \| 0.882 \| 1.000 | 8.94 | 1 |
| Xenova/bge-base-en-v1.5 \| S17, any-word share \| ≥ 0.00 \| θ 0.01 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 0.985 | 0.985 | 0.76 | 1.000 | 0.250 | 1.000 \| 1.000 \| 1.000 | 0.667 \| 0.500 \| 0.615 | 0.926 \| 0.882 \| 0.875 | 5636.3 | 2 |
| Xenova/bge-base-en-v1.5 \| vector \| ≥ 0.00 \| — \| — | 0.985 | 0.910 | 8.33 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 8.94 | 2 |
| Xenova/bge-base-en-v1.5 \| vector \| ≥ 0.00 \| θ 0.01 \| — | 0.985 | 0.910 | 8.33 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 8.94 | 2 |
| Xenova/bge-base-en-v1.5 \| vector \| ≥ 0.00 \| θ 0.01 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 0.985 | 0.985 | 3.27 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 10763.1 | 3 |
| Xenova/bge-base-en-v1.5 \| RRF of S17 and vector \| ≥ 0.00 \| — \| — | 0.985 | 0.925 | 8.33 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 8.94 | 2 |
| Xenova/bge-base-en-v1.5 \| RRF of S17 and vector \| ≥ 0.00 \| θ 0.01 \| — | 0.985 | 0.925 | 8.33 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 8.94 | 2 |
| Xenova/bge-base-en-v1.5 \| RRF of S17 and vector \| ≥ 0.00 \| θ 0.01 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 0.985 | 0.985 | 3.27 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 10785.9 | 3 |
| Xenova/bge-base-en-v1.5 \| RRF of any-word and vector \| ≥ 0.00 \| — \| — | 0.985 | 0.924 | 8.33 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 8.94 | 2 |
| Xenova/bge-base-en-v1.5 \| RRF of any-word and vector \| ≥ 0.00 \| θ 0.01 \| — | 0.985 | 0.924 | 8.33 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 8.94 | 2 |
| Xenova/bge-base-en-v1.5 \| RRF of any-word and vector \| ≥ 0.00 \| θ 0.01 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 0.985 | 0.985 | 3.27 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 17218.2 | 3 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| vector \| — \| — \| — | 0.985 | 0.944 | 8.33 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 7.99 | 2 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| vector \| — \| — \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 3.33 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 13752.3 | 3 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| vector \| — \| θ 0.01 \| — | 0.985 | 0.944 | 8.33 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 7.99 | 2 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| vector \| — \| θ 0.01 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 3.33 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 13752.3 | 3 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| RRF of S17 and vector \| — \| — \| — | 1.000 | 0.927 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 7.99 | 2 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| RRF of S17 and vector \| — \| — \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 3.33 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 11938.3 | 3 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| RRF of S17 and vector \| — \| θ 0.01 \| — | 1.000 | 0.927 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 7.99 | 2 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| RRF of S17 and vector \| — \| θ 0.01 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 3.33 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 11938.3 | 3 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| RRF of any-word and vector \| — \| — \| — | 1.000 | 0.921 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 7.99 | 2 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| RRF of any-word and vector \| — \| — \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 3.33 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 13835.0 | 3 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| RRF of any-word and vector \| — \| θ 0.01 \| — | 1.000 | 0.921 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 7.99 | 2 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| RRF of any-word and vector \| — \| θ 0.01 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 3.33 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 13835.0 | 3 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| S17 retrieve \| ≥ 0.00 \| — \| — | 0.909 | 0.870 | 0.70 | 0.714 | 0.500 | 0.944 \| 1.000 \| 0.500 | 0.429 \| 0.143 \| 0.308 | 0.630 \| 0.412 \| 0.708 | 7.99 | 1 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| S17 retrieve \| ≥ 0.00 \| θ 0.01 \| — | 0.909 | 0.870 | 0.70 | 0.714 | 0.500 | 0.944 \| 1.000 \| 0.500 | 0.429 \| 0.143 \| 0.308 | 0.630 \| 0.412 \| 0.708 | 7.99 | 1 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| S17 retrieve \| ≥ 0.00 \| θ 0.01 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 0.909 | 0.894 | 0.58 | 0.714 | 0.250 | 0.944 \| 1.000 \| 0.500 | 0.381 \| 0.071 \| 0.308 | 0.630 \| 0.412 \| 0.625 | 33.8 | 1 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| S17, any-word share \| ≥ 0.00 \| — \| — | 0.970 | 0.910 | 1.36 | 0.857 | 0.750 | 1.000 \| 1.000 \| 1.000 | 0.714 \| 0.571 \| 0.923 | 0.926 \| 0.882 \| 1.000 | 7.99 | 1 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| S17, any-word share \| ≥ 0.00 \| θ 0.01 \| — | 0.970 | 0.910 | 1.36 | 0.857 | 0.750 | 1.000 \| 1.000 \| 1.000 | 0.714 \| 0.571 \| 0.923 | 0.926 \| 0.882 \| 1.000 | 7.99 | 1 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| S17, any-word share \| ≥ 0.00 \| θ 0.01 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 0.76 | 1.000 | 0.250 | 1.000 \| 1.000 \| 1.000 | 0.667 \| 0.500 \| 0.615 | 0.926 \| 0.882 \| 0.875 | 5636.3 | 2 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| vector \| ≥ 0.00 \| — \| — | 0.985 | 0.944 | 8.33 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 7.99 | 2 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| vector \| ≥ 0.00 \| θ 0.01 \| — | 0.985 | 0.944 | 8.33 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 7.99 | 2 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| vector \| ≥ 0.00 \| θ 0.01 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 3.30 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 13752.3 | 3 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| RRF of S17 and vector \| ≥ 0.00 \| — \| — | 1.000 | 0.927 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 7.99 | 2 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| RRF of S17 and vector \| ≥ 0.00 \| θ 0.01 \| — | 1.000 | 0.927 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 7.99 | 2 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| RRF of S17 and vector \| ≥ 0.00 \| θ 0.01 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 3.30 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 11938.3 | 3 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| RRF of any-word and vector \| ≥ 0.00 \| — \| — | 1.000 | 0.921 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 7.99 | 2 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| RRF of any-word and vector \| ≥ 0.00 \| θ 0.01 \| — | 1.000 | 0.921 | 8.30 | 1.000 | 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 1.000 \| 1.000 \| 1.000 | 7.99 | 2 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| RRF of any-word and vector \| ≥ 0.00 \| θ 0.01 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 1.000 | 0.985 | 3.30 | 1.000 | 0.500 | 1.000 \| 1.000 \| 1.000 | 0.857 \| 0.786 \| 0.692 | 0.963 \| 0.941 \| 0.917 | 13835.0 | 3 |

## Nearest to qualifying

No configuration qualifies. These fail the fewest corpus conditions, then rank by the order the choice uses.

| Configuration (embedder \| source \| margin \| veto \| reranker) | Corpus recall@10 | MRR | Non-relevant | Paraphrase | No-answer | heldout.json recall@10 \| paraphrase \| no-answer | heldout-2.json recall@10 \| paraphrase \| no-answer | heldout-3.json recall@10 \| paraphrase \| no-answer | Model time p95 (ms) | Conditions failed |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| S17, any-word share \| ≥ 0.00 \| — \| — | 0.970 | 0.910 | 1.36 | 0.857 | 0.750 | 1.000 \| 1.000 \| 1.000 | 0.714 \| 0.571 \| 0.923 | 0.926 \| 0.882 \| 1.000 | 7.99 | 1 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| S17, any-word share \| ≥ 0.00 \| θ 0.01 \| — | 0.970 | 0.910 | 1.36 | 0.857 | 0.750 | 1.000 \| 1.000 \| 1.000 | 0.714 \| 0.571 \| 0.923 | 0.926 \| 0.882 \| 1.000 | 7.99 | 1 |
| — \| S17, any-word share \| — \| — \| — | 0.970 | 0.910 | 1.39 | 0.857 | 0.750 | 1.000 \| 1.000 \| 1.000 | 0.714 \| 0.571 \| 1.000 | 0.926 \| 0.882 \| 1.000 | 0.00 | 1 |
| — \| S17, any-word share \| — \| θ 0.01 \| — | 0.970 | 0.910 | 1.39 | 0.857 | 0.750 | 1.000 \| 1.000 \| 1.000 | 0.714 \| 0.571 \| 1.000 | 0.926 \| 0.882 \| 1.000 | 0.00 | 1 |
| Xenova/bge-base-en-v1.5 \| S17, any-word share \| ≥ 0.00 \| — \| — | 0.955 | 0.910 | 1.39 | 0.857 | 0.750 | 1.000 \| 1.000 \| 1.000 | 0.762 \| 0.643 \| 0.923 | 0.926 \| 0.882 \| 1.000 | 8.94 | 1 |
| Xenova/bge-base-en-v1.5 \| S17, any-word share \| ≥ 0.00 \| θ 0.01 \| — | 0.955 | 0.910 | 1.39 | 0.857 | 0.750 | 1.000 \| 1.000 \| 1.000 | 0.762 \| 0.643 \| 0.923 | 0.926 \| 0.882 \| 1.000 | 8.94 | 1 |
| — \| S17, any-word share \| — \| θ 0.05 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 0.939 | 0.924 | 0.42 | 0.714 | 0.000 | 0.722 \| 0.778 \| 0.750 | 0.524 \| 0.286 \| 0.231 | 0.556 \| 0.412 \| 0.333 | 5629.1 | 1 |
| Xenova/bge-base-en-v1.5 \| vector \| — \| θ 0.05 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 0.939 | 0.924 | 0.42 | 0.714 | 0.000 | 0.722 \| 0.778 \| 0.750 | 0.571 \| 0.357 \| 0.231 | 0.593 \| 0.471 \| 0.333 | 10763.1 | 1 |
| Xenova/bge-base-en-v1.5 \| RRF of S17 and vector \| — \| θ 0.05 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 0.939 | 0.924 | 0.42 | 0.714 | 0.000 | 0.722 \| 0.778 \| 0.750 | 0.571 \| 0.357 \| 0.231 | 0.593 \| 0.471 \| 0.333 | 10785.9 | 1 |
| Xenova/bge-base-en-v1.5 \| RRF of any-word and vector \| — \| θ 0.05 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 0.939 | 0.924 | 0.42 | 0.714 | 0.000 | 0.722 \| 0.778 \| 0.750 | 0.571 \| 0.357 \| 0.231 | 0.593 \| 0.471 \| 0.333 | 17218.2 | 1 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| vector \| — \| θ 0.05 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 0.939 | 0.924 | 0.42 | 0.714 | 0.000 | 0.722 \| 0.778 \| 0.750 | 0.571 \| 0.357 \| 0.231 | 0.593 \| 0.471 \| 0.333 | 13752.3 | 1 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| RRF of S17 and vector \| — \| θ 0.05 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 0.939 | 0.924 | 0.42 | 0.714 | 0.000 | 0.722 \| 0.778 \| 0.750 | 0.571 \| 0.357 \| 0.231 | 0.593 \| 0.471 \| 0.333 | 11938.3 | 1 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| RRF of any-word and vector \| — \| θ 0.05 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 0.939 | 0.924 | 0.42 | 0.714 | 0.000 | 0.722 \| 0.778 \| 0.750 | 0.571 \| 0.357 \| 0.231 | 0.593 \| 0.471 \| 0.333 | 13835.0 | 1 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| S17, any-word share \| ≥ 0.00 \| θ 0.05 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 0.939 | 0.924 | 0.42 | 0.714 | 0.000 | 0.722 \| 0.778 \| 0.750 | 0.524 \| 0.286 \| 0.231 | 0.556 \| 0.412 \| 0.333 | 5636.3 | 1 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| vector \| ≥ 0.00 \| θ 0.05 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 0.939 | 0.924 | 0.42 | 0.714 | 0.000 | 0.722 \| 0.778 \| 0.750 | 0.571 \| 0.357 \| 0.231 | 0.593 \| 0.471 \| 0.333 | 13752.3 | 1 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| RRF of S17 and vector \| ≥ 0.00 \| θ 0.05 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 0.939 | 0.924 | 0.42 | 0.714 | 0.000 | 0.722 \| 0.778 \| 0.750 | 0.571 \| 0.357 \| 0.231 | 0.593 \| 0.471 \| 0.333 | 11938.3 | 1 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| RRF of any-word and vector \| ≥ 0.00 \| θ 0.05 \| mixedbread-ai/mxbai-rerank-xsmall-v1 ≥ 0.1 | 0.939 | 0.924 | 0.42 | 0.714 | 0.000 | 0.722 \| 0.778 \| 0.750 | 0.571 \| 0.357 \| 0.231 | 0.593 \| 0.471 \| 0.333 | 13835.0 | 1 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| vector \| — \| θ 0.05 \| — | 0.939 | 0.904 | 0.61 | 0.714 | 0.750 | 0.722 \| 0.778 \| 0.750 | 0.619 \| 0.429 \| 0.538 | 0.593 \| 0.471 \| 0.417 | 7.99 | 1 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| RRF of S17 and vector \| — \| θ 0.05 \| — | 0.939 | 0.904 | 0.61 | 0.714 | 0.750 | 0.722 \| 0.778 \| 0.750 | 0.619 \| 0.429 \| 0.538 | 0.593 \| 0.471 \| 0.417 | 7.99 | 1 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| vector \| ≥ 0.00 \| θ 0.05 \| — | 0.939 | 0.904 | 0.61 | 0.714 | 0.750 | 0.722 \| 0.778 \| 0.750 | 0.619 \| 0.429 \| 0.462 | 0.593 \| 0.471 \| 0.417 | 7.99 | 1 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| RRF of S17 and vector \| ≥ 0.00 \| θ 0.05 \| — | 0.939 | 0.904 | 0.61 | 0.714 | 0.750 | 0.722 \| 0.778 \| 0.750 | 0.619 \| 0.429 \| 0.462 | 0.593 \| 0.471 \| 0.417 | 7.99 | 1 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| RRF of any-word and vector \| — \| θ 0.05 \| — | 0.939 | 0.898 | 0.61 | 0.714 | 0.750 | 0.722 \| 0.778 \| 0.750 | 0.619 \| 0.429 \| 0.538 | 0.593 \| 0.471 \| 0.417 | 7.99 | 1 |
| Snowflake/snowflake-arctic-embed-m-v1.5 \| RRF of any-word and vector \| ≥ 0.00 \| θ 0.05 \| — | 0.939 | 0.898 | 0.61 | 0.714 | 0.750 | 0.722 \| 0.778 \| 0.750 | 0.619 \| 0.429 \| 0.462 | 0.593 \| 0.471 \| 0.417 | 7.99 | 1 |
| Xenova/bge-base-en-v1.5 \| vector \| — \| θ 0.05 \| — | 0.939 | 0.889 | 0.61 | 0.714 | 0.750 | 0.722 \| 0.778 \| 0.750 | 0.619 \| 0.429 \| 0.538 | 0.593 \| 0.471 \| 0.417 | 8.94 | 1 |
| Xenova/bge-base-en-v1.5 \| RRF of S17 and vector \| — \| θ 0.05 \| — | 0.939 | 0.889 | 0.61 | 0.714 | 0.750 | 0.722 \| 0.778 \| 0.750 | 0.619 \| 0.429 \| 0.538 | 0.593 \| 0.471 \| 0.417 | 8.94 | 1 |

## Corpus queries under the best configuration

| Query | Category | Outcome | First relevant rank | Recall@10 | Returned (top 5) |
| --- | --- | --- | --- | --- | --- |
| exact-error-code | exact | ok | 1 | 1.000 | error-e4012 |
| exact-ticket | exact | ok | 1 | 1.000 | ticket-alp-1182 |
| exact-person | exact | ok | 1 | 1.000 | owner-billing |
| exact-cluster | exact | ok | 1 | 1.000 | staging-current |
| para-token-lifetime | paraphrase | ok | 1 | 1.000 | api-token-ttl, audit-365, audit-90, noise-session-ui, backup-schedule |
| para-price-cache | paraphrase | ok | 1 | 1.000 | price-cache |
| para-billing-owner | paraphrase | ok | 1 | 1.000 | owner-billing, arch-overview, arch-summary, error-e4012 |
| para-snapshots | paraphrase | ok | 1 | 1.000 | backup-schedule |
| para-rotation-day | paraphrase | ok | 1 | 1.000 | on-call |
| para-toggles | paraphrase | ok | 1 | 1.000 | feature-flags |
| para-log-shape | paraphrase | ok | 1 | 1.000 | log-format, audit-365, audit-90 |
| correct-release-new | correction | ok | 1 | 1.000 | release-day, noise-release-notes |
| correct-release-stale | correction | ok | 1 | 1.000 | release-day, noise-release-notes |
| correct-session-store | correction | ok | 1 | 1.000 | db-engine-v2, noise-session-ui, beta-session-plan |
| correct-postgres | correction | ok | 1 | 1.000 | db-engine-v2, beta-session-plan |
| correct-rabbitmq | correction | ok | 1 | 1.000 | queue-v2 |
| history-session-store | historical | ok | 1 | 1.000 | db-engine-v1, db-engine-v2, noise-session-ui, beta-session-plan |
| history-queue | historical | ok | 1 | 1.000 | queue-v1, queue-v2 |
| state-failover-default | lifecycle | ok | 1 | 1.000 | failover-current |
| state-failover-archived | lifecycle | ok | 1 | 1.000 | failover-old |
| state-staging-default | lifecycle | ok | 1 | 1.000 | staging-current |
| state-staging-tombstoned | lifecycle | ok | 1 | 1.000 | staging-old |
| noise-tokens | distractor | ok | 1 | 1.000 | api-token-ttl, noise-token-ui, beta-token-ttl |
| noise-release | distractor | ok | 1 | 1.000 | release-day, noise-release-notes |
| noise-backup | distractor | ok | 1 | 1.000 | backup-schedule, noise-backup-ui |
| noise-stale-cache | distractor | ok | 1 | 1.000 | price-cache, noise-browser-cache |
| noise-session | distractor | ok | 2 | 1.000 | noise-session-ui, db-engine-v2, beta-session-plan |
| scope-tokens | cross-namespace | ok | 1 | 1.000 | api-token-ttl |
| scope-session | cross-namespace | ok | 1 | 1.000 | db-engine-v2, noise-session-ui |
| scope-queue-history | cross-namespace | ok | 1 | 1.000 | queue-v1 |
| scope-named-foreign | cross-namespace | expected-error (Forbidden) | — | — | — |
| large-architecture | large-content | ok | 1 | 1.000 | arch-overview, arch-summary |
| none-autoscaling | no-answer | ok | — | — | — |
| none-budget | no-answer | ok | — | — | — |
| none-queue-current | no-answer | ok | — | — | — |
| none-scattered-words | no-answer | ok | — | — | owner-billing |
| dup-timeout | duplicate | ok | 1 | 1.000 | timeout-a, timeout-b |
| contra-audit | duplicate | ok | 1 | 1.000 | audit-90, audit-365, log-format |
| reject-no-terms | error | expected-error (ValidationFailed) | — | — | — |
| reject-limit | error | expected-error (ValidationFailed) | — | — | — |
| reject-state | error | expected-error (ValidationFailed) | — | — | — |

## heldout.json queries under the best configuration

| Query | Category | Outcome | First relevant rank | Recall@10 | Returned (top 5) |
| --- | --- | --- | --- | --- | --- |
| held-para-key-renewal | paraphrase | ok | 1 | 1.000 | api-token-ttl, beta-token-ttl |
| held-para-invoice-backlog | paraphrase | ok | 1 | 1.000 | error-e4012 |
| held-para-schema-signoff | paraphrase | ok | 1 | 1.000 | owner-billing |
| held-para-backup-retention | paraphrase | ok | 1 | 1.000 | backup-schedule |
| held-para-oncall-handover | paraphrase | ok | 1 | 1.000 | on-call |
| held-para-log-request-id | paraphrase | ok | 1 | 1.000 | log-format, arch-overview |
| held-para-failover-steps | paraphrase | ok | 1 | 1.000 | failover-current |
| held-para-reindex-blocker | paraphrase | ok | 1 | 1.000 | ticket-alp-1182 |
| held-para-stale-totals | paraphrase | ok | 1 | 1.000 | price-cache |
| held-correct-session-engine | correction | ok | 1 | 1.000 | db-engine-v2, beta-session-plan, backup-schedule |
| held-correct-release-afternoon | correction | ok | 2 | 1.000 | noise-release-notes, release-day |
| held-correct-shared-broker | correction | ok | 1 | 1.000 | queue-v2 |
| held-correct-staging-name | correction | ok | 1 | 1.000 | staging-current |
| held-noise-token-expiry | distractor | ok | 1 | 1.000 | api-token-ttl, beta-token-ttl, noise-token-ui |
| held-noise-session-storage | distractor | ok | 1 | 1.000 | db-engine-v2, beta-session-plan |
| held-noise-nightly-backups | distractor | ok | 1 | 1.000 | backup-schedule, noise-backup-ui |
| held-noise-e4012-restart | distractor | ok | 1 | 1.000 | error-e4012 |
| held-noise-release-schedule | distractor | ok | 1 | 1.000 | release-day, noise-release-notes |
| held-none-cdn | no-answer | ok | — | — | price-cache, noise-backup-ui, noise-session-ui, backup-schedule, log-format |
| held-none-gamma-owner | no-answer | ok | — | — | owner-billing, arch-summary |
| held-none-certificate | no-answer | ok | — | — | api-token-ttl, beta-token-ttl |
| held-none-beta-backups | no-answer | ok | — | — | backup-schedule |

## heldout-2.json queries under the best configuration

| Query | Category | Outcome | First relevant rank | Recall@10 | Returned (top 5) |
| --- | --- | --- | --- | --- | --- |
| held2-para-credential-swap | paraphrase | ok | 1 | 1.000 | api-token-ttl |
| held2-para-invoicing-backlog | paraphrase | ok | 1 | 1.000 | error-e4012 |
| held2-para-payments-owner | paraphrase | ok | — | 0.000 | — |
| held2-para-restore-window | paraphrase | ok | — | 0.000 | — |
| held2-para-pager-handoff | paraphrase | ok | — | 0.000 | — |
| held2-para-switch-capabilities | paraphrase | ok | 1 | 1.000 | feature-flags |
| held2-para-machine-readable | paraphrase | ok | 1 | 1.000 | log-format, audit-365, audit-90 |
| held2-para-zone-outage | paraphrase | ok | 1 | 1.000 | failover-current |
| held2-para-rebuild-waiting | paraphrase | ok | — | 0.000 | — |
| held2-para-cost-memory | paraphrase | ok | 1 | 1.000 | price-cache |
| held2-para-login-state | paraphrase | ok | — | 0.000 | — |
| held2-para-version-weekday | paraphrase | ok | — | 0.000 | backup-schedule, api-token-ttl |
| held2-para-request-give-up | paraphrase | ok | — | 0.000 | — |
| held2-para-event-streaming | paraphrase | ok | 1 | 1.000 | queue-v2 |
| held2-noise-rotating-tokens | distractor | ok | 1 | 1.000 | api-token-ttl |
| held2-noise-backup-retention | distractor | ok | 1 | 1.000 | backup-schedule, noise-backup-ui |
| held2-noise-release-day | distractor | ok | 1 | 1.000 | release-day, noise-release-notes, backup-schedule, api-token-ttl, beta-token-ttl |
| held2-noise-checkout-cache | distractor | ok | 1 | 1.000 | price-cache, noise-browser-cache |
| held2-noise-billing-queue | distractor | ok | 1 | 1.000 | error-e4012 |
| held2-noise-session-engine | distractor | ok | 1 | 1.000 | db-engine-v2, beta-session-plan |
| held2-noise-beta-tokens | distractor | ok | 1 | 1.000 | beta-token-ttl, api-token-ttl |
| held2-none-refunds | no-answer | ok | — | — | feature-flags |
| held2-none-password-reset | no-answer | ok | — | — | — |
| held2-none-beta-replicas | no-answer | ok | — | — | backup-schedule |
| held2-none-gamma-oncall | no-answer | ok | — | — | on-call |
| held2-none-beta-schema | no-answer | ok | — | — | owner-billing |
| held2-none-beta-releases | no-answer | ok | — | — | release-day, beta-token-ttl |
| held2-none-rate-limit | no-answer | ok | — | — | api-token-ttl |
| held2-none-delta-warehouse | no-answer | ok | — | — | — |
| held2-none-push | no-answer | ok | — | — | — |
| held2-none-encryption | no-answer | ok | — | — | — |
| held2-none-beta-audit | no-answer | ok | — | — | audit-365, audit-90 |
| held2-none-graphql | no-answer | ok | — | — | — |
| held2-none-search-pm | no-answer | ok | — | — | arch-summary, ticket-alp-1182, arch-overview, price-cache |

## heldout-3.json queries under the best configuration

| Query | Category | Outcome | First relevant rank | Recall@10 | Returned (top 5) |
| --- | --- | --- | --- | --- | --- |
| held3-para-token-renewers | paraphrase | ok | 1 | 1.000 | api-token-ttl, beta-token-ttl |
| held3-para-invoice-no-room | paraphrase | ok | 1 | 1.000 | error-e4012 |
| held3-para-billing-db-approver | paraphrase | ok | 1 | 1.000 | owner-billing |
| held3-para-price-ttl-reason | paraphrase | ok | 1 | 1.000 | price-cache |
| held3-para-backup-hour | paraphrase | ok | 1 | 1.000 | backup-schedule |
| held3-para-oncall-weekly | paraphrase | ok | 1 | 1.000 | on-call |
| held3-para-flag-service | paraphrase | ok | 1 | 1.000 | feature-flags |
| held3-para-trace-request | paraphrase | ok | 1 | 1.000 | log-format, audit-90 |
| held3-para-dr-procedure | paraphrase | ok | 1 | 1.000 | failover-current |
| held3-para-preprod-name | paraphrase | ok | 1 | 1.000 | staging-current |
| held3-para-session-backend | paraphrase | ok | 1 | 1.000 | db-engine-v2, backup-schedule, noise-backup-ui |
| held3-para-deploy-slot | paraphrase | ok | — | 0.000 | backup-schedule, api-token-ttl |
| held3-para-outbound-wait | paraphrase | ok | — | 0.000 | — |
| held3-para-index-delay | paraphrase | ok | 1 | 1.000 | ticket-alp-1182 |
| held3-para-shared-broker | paraphrase | ok | 1 | 1.000 | queue-v2 |
| held3-para-beta-credential-life | paraphrase | ok | 1 | 1.000 | beta-token-ttl, api-token-ttl |
| held3-para-beta-session-move | paraphrase | ok | 1 | 1.000 | beta-session-plan |
| held3-noise-token-team | distractor | ok | 1 | 1.000 | api-token-ttl |
| held3-noise-release-review | distractor | ok | 1 | 1.000 | release-day |
| held3-noise-backup-days | distractor | ok | 1 | 1.000 | backup-schedule |
| held3-noise-cached-prices | distractor | ok | 1 | 1.000 | price-cache |
| held3-noise-e4-drain | distractor | ok | 1 | 1.000 | error-e4012, noise-e4-codes |
| held3-noise-session-database | distractor | ok | 1 | 1.000 | db-engine-v2, backup-schedule, beta-session-plan, noise-session-ui |
| held3-noise-beta-sessions | distractor | ok | 1 | 1.000 | beta-session-plan, db-engine-v2, beta-token-ttl, queue-v2 |
| held3-noise-billing-owner | distractor | ok | 1 | 1.000 | owner-billing, arch-overview, error-e4012, arch-summary |
| held3-noise-message-queue | distractor | ok | 1 | 1.000 | queue-v2, error-e4012 |
| held3-noise-staging-name | distractor | ok | 1 | 1.000 | staging-current |
| held3-none-beta-billing-owner | no-answer | ok | — | — | owner-billing, arch-summary, error-e4012 |
| held3-none-beta-oncall-day | no-answer | ok | — | — | on-call |
| held3-none-beta-log-format | no-answer | ok | — | — | log-format, beta-session-plan, audit-90 |
| held3-none-beta-price-cache | no-answer | ok | — | — | price-cache |
| held3-none-beta-failover | no-answer | ok | — | — | failover-current, beta-session-plan, beta-token-ttl |
| held3-none-beta-staging | no-answer | ok | — | — | staging-current |
| held3-none-beta-http-timeout | no-answer | ok | — | — | timeout-a, timeout-b |
| held3-none-beta-flags | no-answer | ok | — | — | feature-flags |
| held3-none-gamma-release | no-answer | ok | — | — | release-day |
| held3-none-gamma-sessions | no-answer | ok | — | — | beta-session-plan, db-engine-v2 |
| held3-none-gamma-tokens | no-answer | ok | — | — | beta-token-ttl, api-token-ttl |
| held3-none-mira-phone | no-answer | ok | — | — | owner-billing |
| held3-none-kestrel-disk | no-answer | ok | — | — | staging-current |
| held3-none-alp-1183 | no-answer | ok | — | — | — |
| held3-none-e5031 | no-answer | ok | — | — | error-e4012 |
| held3-none-beta-redis | no-answer | ok | — | — | price-cache, beta-session-plan, queue-v2, feature-flags, beta-token-ttl |
| held3-none-beta-postgres | no-answer | ok | — | — | beta-session-plan |
| held3-none-dns-provider | no-answer | ok | — | — | feature-flags |
| held3-none-writer-on-duty | no-answer | ok | — | — | noise-release-notes |
| held3-none-checkout-sla | no-answer | ok | — | — | — |
| held3-none-pager-tool | no-answer | ok | — | — | — |
| held3-none-billing-language | no-answer | ok | — | — | owner-billing, error-e4012, arch-overview |
| held3-none-search-nodes | no-answer | ok | — | — | arch-summary |
| held3-none-backup-encryption | no-answer | ok | — | — | backup-schedule |

## Costs per model

Cold start is a new process loading the model from the cache and embedding or scoring one query, 5 times. Query time is every corpus query, 5 times, warm. Documents are every corpus memory once. Reranking is one batch per query of a source's whole pool at depth 50; a configuration's model time pairs its query embedding with that, per query, and takes the p95.

| Model | Size on disk | Cold start p50 / p95 (ms) | Query p50 / p95 (ms) | Document p50 / p95 (ms) | Documents or pairs per second |
| --- | --- | --- | --- | --- | --- |
| Xenova/all-MiniLM-L6-v2 | 86.9 MiB | 334.6 / 361.4 | 2.20 / 2.85 | 2.93 / 4.95 | 208.0 |
| Xenova/bge-small-en-v1.5 | 127.6 MiB | 450.1 / 463.7 | 4.76 / 6.13 | 4.67 / 12.0 | 131.0 |
| Xenova/bge-base-en-v1.5 | 105.7 MiB | 441.8 / 478.9 | 6.25 / 8.94 | 6.48 / 13.1 | 106.0 |
| Snowflake/snowflake-arctic-embed-m-v1.5 | 105.7 MiB | 433.7 / 440.7 | 6.23 / 7.99 | 6.47 / 10.2 | 105.1 |
| mixedbread-ai/mxbai-rerank-xsmall-v1 | 91.5 MiB | 1484.9 / 2114.9 | 687.5 / 17212.3 (largest pool) | — | 7.0 pairs |

### mixedbread-ai/mxbai-rerank-xsmall-v1 per pool

| Pool (source, embedder) | Rerank p50 / p95 (ms) |
| --- | --- |
| retrieve | 12.2 / 26.8 |
| any-word | 16.6 / 5629.1 |
| Xenova/all-MiniLM-L6-v2|vector | 10612.6 / 10795.1 |
| Xenova/all-MiniLM-L6-v2|fused | 10616.1 / 10826.7 |
| Xenova/all-MiniLM-L6-v2|fused-any-word | 10607.9 / 10863.9 |
| Xenova/bge-small-en-v1.5|vector | 10634.9 / 10796.4 |
| Xenova/bge-small-en-v1.5|fused | 10641.8 / 11011.1 |
| Xenova/bge-small-en-v1.5|fused-any-word | 10631.7 / 10785.5 |
| Xenova/bge-base-en-v1.5|vector | 270.0 / 10757.3 |
| Xenova/bge-base-en-v1.5|fused | 266.7 / 10780.0 |
| Xenova/bge-base-en-v1.5|fused-any-word | 687.5 / 17212.3 |
| Snowflake/snowflake-arctic-embed-m-v1.5|vector | 304.3 / 13747.7 |
| Snowflake/snowflake-arctic-embed-m-v1.5|fused | 263.0 / 11931.9 |
| Snowflake/snowflake-arctic-embed-m-v1.5|fused-any-word | 299.6 / 13829.2 |

## Notes

- Configurations are ranked here, outside retrieve, so their response bytes and latency are not measured; the plain S17 row is retrieve's own run.
- A query's vector candidates, its background and the veto's share are every memory its filters, states and grants admit, read through search without text as the query's principal.
- The veto reads each memory as retrieve indexes it (kind, content and metadata) and each query word as retrieve keeps it, after stopwords and stem de-duplication; a word that stems to several tokens counts as held only when all are present.
- Each embedder's tokenizer truncates text at 512 tokens; MiniLM was trained on at most 256. The reranker reads pairs up to its maximum tokens.
