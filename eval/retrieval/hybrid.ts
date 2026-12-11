// Answerability evaluation (S35). Runs every configuration of the grid in answerability.ts, the
// store-relative margin, the contradiction veto and a reranker over S18's candidate sources at
// depth 50, on the corpus and the three held-out sets; scores them as the S14 harness scores
// retrieve; and reports the choice and gate of S35.3 and S35.4 and each model's cost (S35.5).
//
//   npm run eval -- --hybrid [--allow-download]
//
// The model runtime is installed under eval/embed only and loaded from there at run time, so
// nothing else in the repository imports it. Without filler: the comparison is about ranking.

import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { metadataText } from '../../src/model/retrieve.ts';
import { RETRIEVE_RULE, Stemmer, retrieveTerms } from '../../src/storage-sqlite/index.ts';
import {
  BACKGROUND,
  COST_CONDITION,
  COST_LIMIT_MS,
  EMBEDDERS,
  MARGINS,
  MODEL_LIMIT_BYTES,
  REFERENCE_EMBEDDERS,
  RERANKERS,
  SOURCES,
  THRESHOLDS,
  TOTAL_LIMIT_BYTES,
  VETO_SHARES,
  applyConfig,
  better,
  chooseAnswerable,
  configLabel,
  failedAnswerConditions,
  familyOf,
  grid,
  prepare,
  type AnswerCandidate,
  type AnswerChoice,
  type Config,
  type Prepared,
  type VetoTerms,
} from './answerability.ts';
import {
  METRICS_HEADER,
  METRICS_RULE,
  listsOf,
  loadSets,
  measured,
  megabytes,
  metrics,
  ms,
  ratio,
  similarityFor,
  type CreateEmbedder,
  type Embedder,
  type Gathered,
  type QuerySet,
} from './embed.ts';
import { CONDITIONS, DEPTH, RRF_K, type Measured } from './fusion.ts';
import {
  HELDOUT_2_FILE,
  HELDOUT_3_FILE,
  HELDOUT_FILE,
  TOP,
  percentiles,
  score,
  type Built,
  type Execution,
  type QueryScore,
  type Row,
  type Timing,
} from './harness.ts';
import { coldStart, type CreateReranker, type Reranker } from './rerank.ts';

const EMBEDDER = new URL('../embed/embedder.ts', import.meta.url);
const RERANKER = new URL('../embed/reranker.ts', import.meta.url);
const COLD = fileURLToPath(new URL('../embed/cold.ts', import.meta.url));
export const HELDOUT_FILES = [HELDOUT_FILE, HELDOUT_2_FILE, HELDOUT_3_FILE];

// One query under one embedder (or none): what every configuration ranks from, and the row each
// ref was first read as.
interface Entry {
  gathered: Gathered;
  prepared: Map<string, { prepared: Prepared; rows: Map<string, Row> }>; // per embedder, '' none
}

interface EmbedCosts {
  cold: Timing | null;
  query: Timing;
  document: Timing & { perSecond: number };
}

interface RerankCosts {
  cold: Timing | null;
  pools: Map<string, Timing>; // per pool: source, and the embedder for a vector source
  perSecond: number; // pairs scored per second over every pool
}

export interface HybridEvaluation {
  sets: QuerySet[];
  embedders: Embedder[];
  rerankers: Reranker[];
  configs: Config[];
  candidates: AnswerCandidate[];
  choice: AnswerChoice;
  scoresOf: (config: Config) => QueryScore[][]; // per set, for one configuration
  embedCosts: Map<string, EmbedCosts>;
  rerankCosts: Map<string, RerankCosts>;
}

const key = (embedder: string | null) => embedder ?? '';
const poolKey = (config: Pick<Config, 'embedder' | 'source'>) =>
  config.source === 'retrieve' || config.source === 'any-word'
    ? config.source
    : `${config.embedder}|${config.source}`;
const needsVectors = (c: Config) =>
  c.margin !== null || !(c.source === 'retrieve' || c.source === 'any-word');

// The stems of each memory as retrieve indexes it (kind, content and metadata), and of each
// query word retrieve keeps after stopwords and stem de-duplication.
function vetoTerms(sets: QuerySet[], built: Built) {
  const stemmer = new Stemmer(new DatabaseSync(':memory:'));
  try {
    const tokens = (text: string) => stemmer.stems([text])[0]!.split(' ').filter(Boolean);
    const memories = new Map<string, Set<string>>();
    for (const [ref, entry] of built.model) {
      const indexed = `${entry.kind} ${entry.content} ${metadataText(entry.metadata)}`;
      memories.set(ref, new Set(tokens(indexed)));
    }
    const words = new Map<string, string[][]>();
    for (const set of sets) {
      for (const entry of set.gathered) {
        const text = entry.query.search.text ?? '';
        if (words.has(text)) continue;
        const kept = retrieveTerms(text, RETRIEVE_RULE, stemmer);
        words.set(
          text,
          kept.length === 0 ? [] : stemmer.stems(kept).map((s) => s.split(' ').filter(Boolean))
        );
      }
    }
    return (entry: Gathered, eligible: string[]): VetoTerms => ({
      words: words.get(entry.query.search.text ?? '') ?? [],
      memories: new Map(eligible.map((ref) => [ref, memories.get(ref) ?? new Set()])),
    });
  } finally {
    stemmer.close();
  }
}

export async function evaluate(
  embedderModels: string[],
  rerankerModels: string[],
  allowDownload: boolean,
  repeat: number,
  create: { embedder?: CreateEmbedder; reranker?: CreateReranker } = {},
  measureCold = true
): Promise<HybridEvaluation> {
  const createEmbedder =
    create.embedder ??
    ((await import(EMBEDDER.href)) as { createEmbedder: CreateEmbedder }).createEmbedder;
  const createReranker =
    create.reranker ??
    ((await import(RERANKER.href)) as { createReranker: CreateReranker }).createReranker;
  const dir = mkdtempSync(join(tmpdir(), 'memorykit-hybrid-'));
  try {
    const { built, sets } = await loadSets(dir, HELDOUT_FILES);
    const embedders: Embedder[] = [];
    const rerankers: Reranker[] = [];
    for (const model of embedderModels) embedders.push(await createEmbedder(model, allowDownload));
    for (const model of rerankerModels) rerankers.push(await createReranker(model, allowDownload));
    checkSizes([...embedders, ...rerankers]);

    const content = (ref: string) => built.model.get(ref)!.content;
    const termsOf = vetoTerms(sets, built);
    const similarities = new Map<string, (entry: Gathered) => Map<string, number>>();
    for (const embedder of embedders) {
      console.error(`Embedding with ${embedder.model}...`);
      similarities.set(embedder.model, await similarityFor(embedder, built, sets));
    }
    const similarityOf = (embedder: string | null) =>
      embedder === null ? () => new Map<string, number>() : similarities.get(embedder)!;

    // Each query's lists and signals under each embedder; relevance is filled in below.
    const relevance = new Map<string, Map<string, Map<string, number>>>(); // text → model → ref
    const entries: Entry[][] = sets.map((set) =>
      set.gathered.map((gathered) => {
        const prepared = new Map<string, { prepared: Prepared; rows: Map<string, Row> }>();
        if (gathered.base.error !== null) return { gathered, prepared };
        const text = gathered.query.search.text ?? '';
        const known = relevance.get(text) ?? new Map<string, Map<string, number>>();
        relevance.set(text, known);
        for (const embedder of [null, ...embedderModels]) {
          const { lists, rows } = listsOf(gathered, built, similarityOf(embedder));
          const terms = termsOf(gathered, lists.eligible);
          prepared.set(key(embedder), {
            prepared: prepare(lists, terms, known, embedder !== null),
            rows,
          });
        }
        return { gathered, prepared };
      })
    );

    // Every pair any source offers at depth 50, scored once per query text and reranker.
    for (const reranker of rerankers) {
      console.error(`Reranking with ${reranker.model}...`);
      for (const entry of entries.flat()) {
        if (entry.gathered.base.error !== null) continue;
        const known = relevance.get(entry.gathered.query.search.text ?? '')!;
        const scores = known.get(reranker.model) ?? new Map<string, number>();
        known.set(reranker.model, scores);
        const pool = [
          ...new Set(
            [...entry.prepared.values()].flatMap(({ prepared }) =>
              [...prepared.sources.values()].flat()
            )
          ),
        ].filter((ref) => !scores.has(ref));
        if (pool.length === 0) continue;
        const scored = await reranker.score(
          entry.gathered.query.search.text ?? '',
          pool.map(content)
        );
        pool.forEach((ref, i) => scores.set(ref, scored[i]!));
      }
    }

    const scoresOf = (config: Config): QueryScore[][] =>
      entries.map((set) =>
        set.map(({ gathered, prepared }) => {
          const { query, base, expectedError, grants } = gathered;
          const plain =
            config.source === 'retrieve' &&
            config.margin === null &&
            config.veto === null &&
            config.reranker === null;
          if (base.error !== null || plain) {
            return score(query, expectedError, base, [], built, grants);
          }
          const prep = prepared.get(key(config.embedder))!;
          const limit = query.search.limit ?? TOP;
          const items = applyConfig(config, prep.prepared, limit).map((ref) => prep.rows.get(ref)!);
          const run: Execution = { ...base, items, bytes: [] };
          return score(query, expectedError, run, [], built, grants);
        })
      );

    console.error('Measuring model time...');
    const corpusEntries = entries[0]!.filter((e) => e.gathered.base.error === null);
    const embedCosts = new Map<string, EmbedCosts>();
    const embedSamples = new Map<string, number[]>();
    for (const embedder of embedders) {
      const samples: number[] = [];
      for (let i = 0; i < repeat; i++) {
        for (const { gathered } of corpusEntries) {
          const start = performance.now();
          await embedder.embed(gathered.query.search.text ?? '', 'query');
          samples.push(performance.now() - start);
        }
      }
      embedSamples.set(embedder.model, samples);
      const document: number[] = [];
      const started = performance.now();
      for (const ref of built.model.keys()) {
        const start = performance.now();
        await embedder.embed(content(ref), 'document');
        document.push(performance.now() - start);
      }
      const seconds = (performance.now() - started) / 1000;
      embedCosts.set(embedder.model, {
        cold: measureCold ? embedColdStart(embedder.model, repeat) : null,
        query: percentiles(samples),
        document: { ...percentiles(document), perSecond: built.model.size / seconds },
      });
    }

    // Reranking time for each source's whole pool at depth 50: an upper bound, since a veto or
    // margin in front of the reranker only shortens it. Samples pair with the embedding samples
    // by repeat and query.
    const rerankCosts = new Map<string, RerankCosts>();
    const rerankSamples = new Map<string, number[]>(); // model|pool
    const pools = [
      { embedder: null, source: 'retrieve' as const },
      { embedder: null, source: 'any-word' as const },
      ...embedderModels.flatMap((embedder) =>
        (['vector', 'fused', 'fused-any-word'] as const).map((source) => ({ embedder, source }))
      ),
    ];
    for (const reranker of rerankers) {
      const timings = new Map<string, Timing>();
      let pairs = 0;
      let elapsed = 0;
      for (const pool of pools) {
        const samples: number[] = [];
        for (let i = 0; i < repeat; i++) {
          for (const { gathered, prepared } of corpusEntries) {
            const list = prepared.get(key(pool.embedder))!.prepared.sources.get(pool.source)!;
            const start = performance.now();
            await reranker.score(gathered.query.search.text ?? '', list.map(content));
            const took = performance.now() - start;
            samples.push(took);
            pairs += list.length;
            elapsed += took;
          }
        }
        rerankSamples.set(`${reranker.model}|${poolKey(pool)}`, samples);
        timings.set(poolKey(pool), percentiles(samples));
      }
      rerankCosts.set(reranker.model, {
        cold: measureCold ? coldStart(reranker.model, repeat) : null,
        pools: timings,
        perSecond: elapsed === 0 ? 0 : pairs / (elapsed / 1000),
      });
    }
    const costP95 = (config: Config): number => {
      const embed = config.embedder === null ? null : embedSamples.get(config.embedder)!;
      const rerank =
        config.reranker === null
          ? null
          : rerankSamples.get(`${config.reranker.model}|${poolKey(config)}`)!;
      const length = embed?.length ?? rerank?.length ?? 0;
      const paired = Array.from({ length }, (_, i) => (embed?.[i] ?? 0) + (rerank?.[i] ?? 0));
      return percentiles(paired).p95;
    };

    const configs = grid(embedderModels, rerankerModels);
    console.error(`Scoring ${configs.length} configurations...`);
    const bytes = new Map([...embedders, ...rerankers].map((m) => [m.model, m.diskBytes]));
    const candidates = configs.map((config): AnswerCandidate => {
      if (config.embedder === null && needsVectors(config)) {
        throw new Error(`${configLabel(config)} needs an embedder`);
      }
      const [corpus, ...heldout] = scoresOf(config).map(measured);
      return {
        config,
        reference: config.embedder !== null && REFERENCE_EMBEDDERS.includes(config.embedder),
        modelBytes:
          (config.embedder === null ? 0 : bytes.get(config.embedder)!) +
          (config.reranker === null ? 0 : bytes.get(config.reranker.model)!),
        costP95: costP95(config),
        corpus: corpus!,
        heldout,
      };
    });
    const choice = chooseAnswerable(
      candidates,
      sets.map((s) => s.name)
    );
    return {
      sets,
      embedders,
      rerankers,
      configs,
      candidates,
      choice,
      scoresOf,
      embedCosts,
      rerankCosts,
    };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// S35.1 and the owner's revisit rule: a model over its ceiling stops the run before any score.
export function checkSizes(models: Array<{ model: string; diskBytes: number }>): void {
  const over = models.filter((m) => m.diskBytes > MODEL_LIMIT_BYTES);
  const total = models.reduce((sum, m) => sum + m.diskBytes, 0);
  const problems = [
    ...over.map(
      (m) => `${m.model} is ${megabytes(m.diskBytes)}, over ${megabytes(MODEL_LIMIT_BYTES)}`
    ),
    ...(total > TOTAL_LIMIT_BYTES
      ? [`the models total ${megabytes(total)}, over ${megabytes(TOTAL_LIMIT_BYTES)}`]
      : []),
  ];
  if (problems.length > 0) {
    throw new Error(`Model sizes break the approved ceilings: ${problems.join('; ')}`);
  }
}

function embedColdStart(model: string, repeat: number): Timing {
  const cold: number[] = [];
  for (let i = 0; i < repeat; i++) {
    const child = spawnSync(process.execPath, ['--no-warnings', COLD, model], { encoding: 'utf8' });
    if (child.status !== 0) throw new Error(`Cold start failed: ${child.stderr}`);
    cold.push((JSON.parse(child.stdout.trim().split('\n').at(-1)!) as { ms: number }).ms);
  }
  return percentiles(cold);
}

const paraphrase = (m: Measured) => {
  const found = m.categories.get('paraphrase');
  return found === undefined ? '—' : ratio(found.recall10);
};

const short = (m: Measured) =>
  `${ratio(m.overall.recall10)} | ${paraphrase(m)} | ${ratio(m.overall.noAnswerReturned)}`;

function summaryTable(candidates: AnswerCandidate[], sets: QuerySet[]): string[] {
  const held = sets.slice(1);
  return [
    `| Configuration (embedder \\| source \\| margin \\| veto \\| reranker) | Corpus recall@10 | MRR | Non-relevant | Paraphrase | No-answer | ${held.map((s) => `${s.name} recall@10 \\| paraphrase \\| no-answer`).join(' | ')} | Model time p95 (ms) | Conditions failed |`,
    `| --- | --- | --- | --- | --- | --- | ${held.map(() => '---').join(' | ')} | --- | --- |`,
    ...candidates.map((c) => {
      const o = c.corpus.overall;
      const failed = failedAnswerConditions(c).length || '—';
      const label = configLabel(c.config).replaceAll('|', '\\|');
      return `| ${c.reference ? '(reference) ' : ''}${label} | ${ratio(o.recall10)} | ${ratio(o.mrr)} | ${o.nonRelevant10.toFixed(2)} | ${paraphrase(c.corpus)} | ${ratio(o.noAnswerReturned)} | ${c.heldout.map((m) => short(m).replaceAll(' | ', ' \\| ')).join(' | ')} | ${ms(c.costP95)} | ${failed} |`;
    }),
  ];
}

// The best configuration of each shape on the corpus, by the order the choice uses.
function bestOfFamilies(candidates: AnswerCandidate[]): AnswerCandidate[] {
  const best = new Map<string, AnswerCandidate>();
  for (const c of candidates) {
    const family = familyOf(c.config);
    const held = best.get(family);
    if (held === undefined || better(c, held) < 0) best.set(family, c);
  }
  return [...best.values()];
}

export async function hybridReport(
  allowDownload: boolean,
  repeat: number,
  environment: string,
  models: { embedders: string[]; rerankers: string[] } = {
    embedders: [...REFERENCE_EMBEDDERS, ...EMBEDDERS],
    rerankers: RERANKERS,
  },
  create: { embedder?: CreateEmbedder; reranker?: CreateReranker } = {},
  measureCold = true
): Promise<{ text: string; passed: boolean }> {
  const evaluation = await evaluate(
    models.embedders,
    models.rerankers,
    allowDownload,
    repeat,
    create,
    measureCold
  );
  const { sets, embedders, rerankers, candidates, choice } = evaluation;
  const chosen = choice.chosen;
  const label = choice.qualified ? 'chosen' : 'best';
  const total = [...embedders, ...rerankers].reduce((sum, m) => sum + m.diskBytes, 0);
  const role = (model: string) =>
    REFERENCE_EMBEDDERS.includes(model) ? 'reference embedder' : 'embedder';
  const families = new Map<string, number>();
  for (const c of candidates) {
    const family = familyOf(c.config);
    families.set(family, (families.get(family) ?? 0) + 1);
  }
  const lines = [
    '# Answerability evaluation (S35)',
    '',
    environment,
    '',
    `Each corpus memory's content and each query is embedded in this process from a local cache, with no filler notes. Similarity is exact cosine. Every source is cut to depth ${DEPTH}; fused sources join a lexical list and the vector list by reciprocal rank (k = ${RRF_K}). The grid was committed before any model ran.`,
    '',
    '## Models',
    '',
    `Ceilings: ${megabytes(MODEL_LIMIT_BYTES)} per model, ${megabytes(TOTAL_LIMIT_BYTES)} in total (owner, 2026-12-11). Total on disk: ${megabytes(total)}.`,
    '',
    '| Role | Model | Revision | Package | dtype | Pooling | Query prefix | Dimensions or max tokens | Size on disk |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    ...embedders.map(
      (e) =>
        `| ${role(e.model)} | ${e.model} | \`${e.revision}\` | ${e.package} | ${e.dtype} | ${e.pooling} | ${e.prefix === '' ? 'none' : `\`${e.prefix.trim()}\``} | ${e.dimensions} | ${megabytes(e.diskBytes)} |`
    ),
    ...rerankers.map(
      (r) =>
        `| reranker | ${r.model} | \`${r.revision}\` | ${r.package} | ${r.dtype} | — | — | ${r.maxTokens} | ${megabytes(r.diskBytes)} |`
    ),
    '',
    '## Grid',
    '',
    `- Sources at depth ${DEPTH}: ${SOURCES.join(', ')}.`,
    `- Margin: cosine minus the mean of the query's similarities at ranks ${BACKGROUND.from} to ${BACKGROUND.to} among the memories it may see, at least ${MARGINS.join(', ')}.`,
    `- Veto: a kept query word that at least one memory the query may see holds, and at most a share θ of them, rejects the memories without it; θ ∈ {${VETO_SHARES.join(', ')}}.`,
    `- Reranker thresholds: ${THRESHOLDS.join(', ')}; survivors rank by relevance, ties in source order.`,
    `- Combinations: each source alone; each gate alone; margin + veto; veto + reranker; margin + veto + reranker. ${candidates.length} configurations in ${families.size} shapes.`,
    `- Order: veto, then margin, then reranker, then the query's limit.`,
    '',
    '## Choice and gate',
    '',
    choice.qualified
      ? `${choice.qualifying} configurations meet every corpus condition and the cost; the chosen one is the first by recall@10, then MRR, then the fewest non-relevant results, then the smaller model.`
      : 'No configuration meets every corpus condition and the cost. The configuration named is the best by recall@10, then MRR, then the fewest non-relevant results, then the smaller model, and the gate fails.',
    '',
    `**${choice.qualified ? 'Chosen' : 'Best'}: ${configLabel(chosen.config)}.** Model time p95 ${ms(chosen.costP95)} ms; models ${megabytes(chosen.modelBytes)}.`,
    '',
    `**Gate: ${choice.gate.passed ? 'passed' : 'failed'}.**`,
    ...choice.gate.reasons.map((reason) => `- ${reason}`),
    '',
    `| Condition | Limit | ${sets.map((s) => s.name).join(' | ')} |`,
    `| --- | --- | ${sets.map(() => '---').join(' | ')} |`,
    ...CONDITIONS.map((t) => {
      const cells = [chosen.corpus, ...chosen.heldout].map((m) => {
        try {
          const value = t.value(m.overall, m.categories, { p50: 0, p95: 0 });
          return `${Number.isInteger(value) ? value : value.toFixed(3)} ${t.met(value) ? '✓' : '✗'}`;
        } catch {
          return '—';
        }
      });
      return `| ${t.name} | ${t.limit} | ${cells.join(' | ')} |`;
    }),
    `| ${COST_CONDITION} | ≤ ${COST_LIMIT_MS} ms | ${ms(chosen.costP95)} ${chosen.costP95 <= COST_LIMIT_MS ? '✓' : '✗'} | ${sets
      .slice(1)
      .map(() => '—')
      .join(' | ')} |`,
    '',
    'The conditions choose on the corpus only, among configurations without a reference embedder. On the held-out sets the gate judges recall@10, paraphrase recall@10 and no-answer for the chosen configuration, and the hard conditions for every configuration.',
    '',
    `## The ${label} configuration on every set`,
    '',
    `| Set | ${METRICS_HEADER} |`,
    `| --- | ${METRICS_RULE} |`,
    ...[chosen.corpus, ...chosen.heldout].map((m, i) => `| ${sets[i]!.name} | ${metrics(m)} |`),
    '',
    '## Best of each shape on the corpus',
    '',
    'Each row is the best configuration of its shape (embedder, source and which gates) by the order the choice uses, with its values on every set. Reference rows are scored but never chosen.',
    '',
    ...summaryTable(bestOfFamilies(candidates), sets),
    '',
  ];
  const qualifying = candidates
    .filter((c) => !c.reference && failedAnswerConditions(c).length === 0)
    .sort(better);
  if (qualifying.length > 0) {
    lines.push('## Every qualifying configuration', '', ...summaryTable(qualifying, sets), '');
  } else {
    const nearest = candidates
      .filter((c) => !c.reference)
      .sort(
        (a, b) =>
          failedAnswerConditions(a).length - failedAnswerConditions(b).length || better(a, b)
      )
      .slice(0, 25);
    lines.push(
      '## Nearest to qualifying',
      '',
      'No configuration qualifies. These fail the fewest corpus conditions, then rank by the order the choice uses.',
      '',
      ...summaryTable(nearest, sets),
      ''
    );
  }
  const scores = evaluation.scoresOf(chosen.config);
  sets.forEach((set, i) => {
    lines.push(
      `## ${set.name === 'corpus' ? 'Corpus' : set.name} queries under the ${label} configuration`,
      '',
      '| Query | Category | Outcome | First relevant rank | Recall@10 | Returned (top 5) |',
      '| --- | --- | --- | --- | --- | --- |',
      ...scores[i]!.map(
        (s) =>
          `| ${s.id} | ${s.category} | ${s.outcome}${s.errorCode === null ? '' : ` (${s.errorCode})`} | ${s.rank ?? '—'} | ${s.relevant === 0 ? '—' : ratio(s.recall10)} | ${s.returned.slice(0, 5).join(', ') || '—'} |`
      ),
      ''
    );
  });
  const pair = (t: Timing | null) => (t === null ? '—' : `${ms(t.p50)} / ${ms(t.p95)}`);
  lines.push(
    '## Costs per model',
    '',
    `Cold start is a new process loading the model from the cache and embedding or scoring one query, ${repeat} times. Query time is every corpus query, ${repeat} times, warm. Documents are every corpus memory once. Reranking is one batch per query of a source's whole pool at depth ${DEPTH}; a configuration's model time pairs its query embedding with that, per query, and takes the p95.`,
    '',
    '| Model | Size on disk | Cold start p50 / p95 (ms) | Query p50 / p95 (ms) | Document p50 / p95 (ms) | Documents or pairs per second |',
    '| --- | --- | --- | --- | --- | --- |',
    ...embedders.map((e) => {
      const c = evaluation.embedCosts.get(e.model)!;
      return `| ${e.model} | ${megabytes(e.diskBytes)} | ${pair(c.cold)} | ${pair(c.query)} | ${pair(c.document)} | ${c.document.perSecond.toFixed(1)} |`;
    }),
    ...rerankers.map((r) => {
      const c = evaluation.rerankCosts.get(r.model)!;
      const worst = [...c.pools.values()].reduce((a, b) => (b.p95 > a.p95 ? b : a));
      return `| ${r.model} | ${megabytes(r.diskBytes)} | ${pair(c.cold)} | ${pair(worst)} (largest pool) | — | ${c.perSecond.toFixed(1)} pairs |`;
    }),
    ''
  );
  for (const r of rerankers) {
    const c = evaluation.rerankCosts.get(r.model)!;
    lines.push(
      `### ${r.model} per pool`,
      '',
      '| Pool (source, embedder) | Rerank p50 / p95 (ms) |',
      '| --- | --- |',
      ...[...c.pools].map(([pool, t]) => `| ${pool} | ${pair(t)} |`),
      ''
    );
  }
  lines.push(
    '## Notes',
    '',
    "- Configurations are ranked here, outside retrieve, so their response bytes and latency are not measured; the plain S17 row is retrieve's own run.",
    "- A query's vector candidates, its background and the veto's share are every memory its filters, states and grants admit, read through search without text as the query's principal.",
    '- The veto reads each memory as retrieve indexes it (kind, content and metadata) and each query word as retrieve keeps it, after stopwords and stem de-duplication; a word that stems to several tokens counts as held only when all are present.',
    "- Each embedder's tokenizer truncates text at 512 tokens; MiniLM was trained on at most 256. The reranker reads pairs up to its maximum tokens.",
    ''
  );
  return { text: lines.join('\n'), passed: choice.gate.passed };
}
