// The answerability grid S35.2 fixes before any run, and the choice and gate of S35.3 and S35.4.
// Pure: lists are corpus refs in rank order, similarities are exact cosine, relevance is a
// reranker's sigmoid score, and nothing here loads a model or a store.
//
// A configuration takes one candidate source at depth 50 and keeps the candidates that pass each
// of its gates: the store-relative margin, the contradiction veto and a reranker's threshold.
// With a reranker the survivors rank by relevance; otherwise they keep the source's order.

import {
  DEPTH,
  HELD_NO_ANSWER,
  HELD_RECALL,
  failedConditions,
  fuse,
  hardFailures,
} from './fusion.ts';
import type { Measured, QueryLists } from './fusion.ts';
import { THRESHOLDS as RERANK_THRESHOLDS } from './reranking.ts';

// The models the owner approved, with their sizes (90-decisions 2026-12-11). MiniLM and
// bge-small are reference rows only: they are scored and reported, never chosen.
export const REFERENCE_EMBEDDERS = ['Xenova/all-MiniLM-L6-v2', 'Xenova/bge-small-en-v1.5'];
export const EMBEDDERS = ['Xenova/bge-base-en-v1.5', 'Snowflake/snowflake-arctic-embed-m-v1.5'];
export const RERANKERS = ['mixedbread-ai/mxbai-rerank-xsmall-v1'];
export const MODEL_LIMIT_BYTES = 150 * 1024 * 1024;
export const TOTAL_LIMIT_BYTES = 600 * 1024 * 1024;

export const SOURCES = ['retrieve', 'any-word', 'vector', 'fused', 'fused-any-word'] as const;
export type Source = (typeof SOURCES)[number];
const LEXICAL_SOURCES: Source[] = ['retrieve', 'any-word'];
const VECTOR_SOURCES: Source[] = ['vector', 'fused', 'fused-any-word'];

// The margin grid, in cosine units above the query's background (ranks 11 to 50).
export const MARGINS = [0, 0.02, 0.04, 0.06, 0.08, 0.1, 0.12, 0.15, 0.2, 0.25, 0.3, 0.4];
export const BACKGROUND = { from: 11, to: 50 }; // ranks, counted from 1
export const VETO_SHARES = [0.01, 0.05, 0.1];
export const THRESHOLDS = RERANK_THRESHOLDS; // S21's
export const COST_LIMIT_MS = 50;
export const COST_CONDITION = 'model time p95 per corpus query';

export interface Config {
  embedder: string | null; // null when no gate or source needs vectors
  source: Source;
  margin: number | null;
  veto: number | null; // θ
  reranker: { model: string; threshold: number } | null;
}

// Every configuration S35.2 names, in a fixed order: each source alone, each gate alone and the
// combinations margin + veto, veto + reranker and margin + veto + reranker. A configuration with
// an embedder uses it, through a vector source or the margin; the lexical ones without either
// are listed once, with no embedder.
export function grid(embedders: string[], rerankers: string[]): Config[] {
  const rerankSteps = [
    null,
    ...rerankers.flatMap((model) => THRESHOLDS.map((threshold) => ({ model, threshold }))),
  ];
  const vetoes = [null, ...VETO_SHARES];
  const configs: Config[] = [];
  const add = (embedder: string | null, source: Source, margin: number | null) => {
    for (const veto of vetoes) {
      for (const reranker of rerankSteps) {
        // The design lists the margin with a reranker only together with the veto.
        if (margin !== null && reranker !== null && veto === null) continue;
        configs.push({ embedder, source, margin, veto, reranker });
      }
    }
  };
  for (const source of LEXICAL_SOURCES) add(null, source, null);
  for (const embedder of embedders) {
    for (const source of VECTOR_SOURCES) add(embedder, source, null);
    for (const source of SOURCES) for (const margin of MARGINS) add(embedder, source, margin);
  }
  return configs;
}

const SOURCE_NAMES: Record<Source, string> = {
  retrieve: 'S17 retrieve',
  'any-word': 'S17, any-word share',
  vector: 'vector',
  fused: 'RRF of S17 and vector',
  'fused-any-word': 'RRF of any-word and vector',
};

export const sourceLabel = (source: Source) => SOURCE_NAMES[source];

export function configLabel(c: Config): string {
  return [
    c.embedder ?? '—',
    sourceLabel(c.source),
    c.margin === null ? '—' : `≥ ${c.margin.toFixed(2)}`,
    c.veto === null ? '—' : `θ ${c.veto.toFixed(2)}`,
    c.reranker === null ? '—' : `${c.reranker.model} ≥ ${c.reranker.threshold}`,
  ].join(' | ');
}

// Its shape: which source and which gates, whatever their values.
export const familyOf = (c: Config) =>
  [
    c.embedder ?? '—',
    sourceLabel(c.source),
    c.margin === null ? '—' : 'margin',
    c.veto === null ? '—' : 'veto',
    c.reranker === null ? '—' : c.reranker.model,
  ].join(' | ');

const sim = (lists: QueryLists, ref: string) => lists.similarity.get(ref) ?? -Infinity;

// Higher similarity first; equal similarities in ref order, so every run ranks alike.
function vectorList(lists: QueryLists): string[] {
  return [...lists.eligible]
    .sort((a, b) => sim(lists, b) - sim(lists, a) || (a < b ? -1 : a > b ? 1 : 0))
    .slice(0, DEPTH);
}

// The candidates a source offers one query, at DEPTH.
export function sourceList(source: Source, lists: QueryLists): string[] {
  if (source === 'retrieve') return lists.strict.slice(0, DEPTH);
  if (source === 'any-word') return lists.relaxed.slice(0, DEPTH);
  const vector = vectorList(lists);
  if (source === 'vector') return vector;
  const lexical = (source === 'fused' ? lists.strict : lists.relaxed).slice(0, DEPTH);
  return fuse([lexical, vector], (ref) => sim(lists, ref)).slice(0, DEPTH);
}

// The query's background: the mean similarity of the memories it may see at ranks 11 to 50.
// A query that may see 10 memories or fewer takes the mean of all of them.
export function background(lists: QueryLists): number {
  const ranked = lists.eligible.map((ref) => sim(lists, ref)).sort((a, b) => b - a);
  const tail = ranked.slice(BACKGROUND.from - 1, BACKGROUND.to);
  const values = tail.length > 0 ? tail : ranked;
  return values.length === 0 ? 0 : values.reduce((a, b) => a + b, 0) / values.length;
}

// The words of one query and the memories it may see, after stopwords and stemming: each query
// word as the stems it becomes, each memory as the set of stems it holds.
export interface VetoTerms {
  words: string[][]; // per query word, its stems
  memories: Map<string, Set<string>>; // per eligible ref
}

// The refs a veto at share θ rejects: those lacking a query word that at least one memory the
// query may see holds and at most a share θ of them do. A word no memory holds never vetoes.
export function vetoed(terms: VetoTerms, theta: number): Set<string> {
  const refs = [...terms.memories.keys()];
  const holds = (ref: string, stems: string[]) => {
    const set = terms.memories.get(ref)!;
    return stems.every((stem) => set.has(stem));
  };
  const rejected = new Set<string>();
  for (const stems of terms.words) {
    if (stems.length === 0) continue;
    const holding = refs.filter((ref) => holds(ref, stems));
    if (holding.length === 0 || holding.length > theta * refs.length) continue;
    for (const ref of refs) if (!holds(ref, stems)) rejected.add(ref);
  }
  return rejected;
}

// What one query offers every configuration, worked out once per embedder: each source's list,
// each ref's similarity, the background, the refs each veto share rejects and each reranker's
// relevance.
export interface Prepared {
  sources: Map<Source, string[]>;
  similarity: Map<string, number>;
  background: number;
  vetoed: Map<number, Set<string>>;
  relevance: Map<string, Map<string, number>>; // per reranker model
}

// Without vectors (no embedder) only the lexical sources exist.
export function prepare(
  lists: QueryLists,
  terms: VetoTerms,
  relevance: Map<string, Map<string, number>>,
  vectors: boolean
): Prepared {
  const sources = (vectors ? SOURCES : LEXICAL_SOURCES).map(
    (source) => [source, sourceList(source, lists)] as const
  );
  return {
    sources: new Map(sources),
    similarity: lists.similarity,
    background: vectors ? background(lists) : 0,
    vetoed: new Map(VETO_SHARES.map((theta) => [theta, vetoed(terms, theta)])),
    relevance,
  };
}

// The refs a configuration returns for one query, cut to the query's limit.
export function applyConfig(config: Config, prepared: Prepared, limit: number): string[] {
  let pool = prepared.sources.get(config.source);
  if (pool === undefined) throw new Error(`No ${config.source} list without vectors`);
  if (config.veto !== null) {
    const rejected = prepared.vetoed.get(config.veto) ?? new Set();
    pool = pool.filter((ref) => !rejected.has(ref));
  }
  if (config.margin !== null) {
    const floor = prepared.background + config.margin;
    const similarity = (ref: string) => prepared.similarity.get(ref) ?? -Infinity;
    pool = pool.filter((ref) => similarity(ref) >= floor);
  }
  if (config.reranker !== null) {
    const { model, threshold } = config.reranker;
    const relevance = prepared.relevance.get(model);
    if (relevance === undefined) throw new Error(`No relevance from ${model}`);
    const score = (ref: string) => relevance.get(ref) ?? -Infinity;
    const rank = new Map(pool.map((ref, i) => [ref, i]));
    pool = pool
      .filter((ref) => score(ref) >= threshold)
      .sort((a, b) => score(b) - score(a) || rank.get(a)! - rank.get(b)!);
  }
  return pool.slice(0, limit);
}

export interface AnswerCandidate {
  config: Config;
  reference: boolean; // scored and reported, never chosen
  modelBytes: number; // its embedder and reranker on disk
  costP95: number; // model time per corpus query: embedding the query and reranking
  corpus: Measured;
  heldout: Measured[]; // one per held-out set
}

// The S18.4 corpus conditions and S21's cost condition (S35.3).
export function failedAnswerConditions(c: AnswerCandidate): string[] {
  const failed = failedConditions(c.corpus);
  return c.costP95 <= COST_LIMIT_MS ? failed : [...failed, COST_CONDITION];
}

const PARAPHRASE = 0.7;
const paraphrase = (m: Measured) => m.categories.get('paraphrase')?.recall10;

// Highest recall@10, then MRR, then the fewest non-relevant, then the smaller model; then the
// order of the grid.
export function better(a: AnswerCandidate, b: AnswerCandidate): number {
  const x = a.corpus.overall;
  const y = b.corpus.overall;
  return (
    y.recall10 - x.recall10 ||
    y.mrr - x.mrr ||
    x.nonRelevant10 - y.nonRelevant10 ||
    a.modelBytes - b.modelBytes
  );
}

export interface AnswerChoice {
  chosen: AnswerCandidate;
  qualified: boolean;
  qualifying: number;
  gate: { passed: boolean; reasons: string[] };
  hard: Map<string, number>; // per hard failure and set, how many configurations break it
}

export function chooseAnswerable(candidates: AnswerCandidate[], sets: string[]): AnswerChoice {
  const eligible = candidates.filter((c) => !c.reference);
  const qualifying = eligible.filter((c) => failedAnswerConditions(c).length === 0);
  const pool = qualifying.length > 0 ? qualifying : eligible;
  const chosen = [...pool].sort(better)[0];
  if (chosen === undefined) throw new Error('No candidates to choose from');
  const reasons: string[] = [];
  if (qualifying.length === 0) reasons.push('no configuration meets every corpus condition');
  chosen.heldout.forEach((set, i) => {
    const name = sets[i + 1] ?? `held-out set ${i + 1}`;
    if (!HELD_RECALL.met(set.overall.recall10)) {
      reasons.push(`${name} recall@10 ${set.overall.recall10.toFixed(3)} < 0.90`);
    }
    if (!HELD_NO_ANSWER.met(set.overall.noAnswerReturned)) {
      reasons.push(`${name} no-answer ${set.overall.noAnswerReturned.toFixed(3)} > 0.20`);
    }
    const value = paraphrase(set);
    if (value !== undefined && value < PARAPHRASE) {
      reasons.push(`${name} paraphrase recall@10 ${value.toFixed(3)} < 0.70`);
    }
  });
  const hard = new Map<string, number>();
  for (const c of candidates) {
    [c.corpus, ...c.heldout].forEach((measured, i) => {
      for (const failed of hardFailures(measured)) {
        const key = `${failed} on ${sets[i] ?? `set ${i}`}`;
        hard.set(key, (hard.get(key) ?? 0) + 1);
      }
    });
  }
  for (const [key, count] of hard) reasons.push(`${count} configurations break ${key}`);
  return {
    chosen,
    qualified: qualifying.length > 0,
    qualifying: qualifying.length,
    gate: { passed: reasons.length === 0, reasons },
    hard,
  };
}
