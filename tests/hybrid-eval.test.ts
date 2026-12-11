import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { before, describe, it } from 'node:test';
import {
  EMBEDDERS,
  MARGINS,
  REFERENCE_EMBEDDERS,
  RERANKERS,
  SOURCES,
  THRESHOLDS,
  VETO_SHARES,
  applyConfig,
  background,
  chooseAnswerable,
  grid,
  vetoed,
  type AnswerCandidate,
  type Config,
  type Prepared,
} from '../eval/retrieval/answerability.ts';
import type { Embedder } from '../eval/retrieval/embed.ts';
import { hardFailures, type Measured, type QueryLists } from '../eval/retrieval/fusion.ts';
import type { Quality, Summary } from '../eval/retrieval/harness.ts';
import {
  checkSizes,
  evaluate,
  hybridReport,
  type HybridEvaluation,
} from '../eval/retrieval/hybrid.ts';
import type { Reranker } from '../eval/retrieval/rerank.ts';

const BASELINE = new URL('../eval/retrieval/baseline.json', import.meta.url);
const MiB = 1024 * 1024;

const words = (text: string) => text.toLowerCase().match(/[a-z0-9]+/g) ?? [];

// Stand-in models, as in the S18 and S21 tests: a 64-dimension hashed-word embedder and a
// reranker whose relevance is the share of the query's words the memory holds. No real model
// loads.
function fakeEmbedder(model: string): Promise<Embedder> {
  const dimensions = 64;
  return Promise.resolve({
    model,
    revision: 'fake',
    dtype: 'q8',
    prefix: '',
    pooling: 'none',
    package: 'none',
    dimensions,
    diskBytes: MiB,
    embed(text: string) {
      const vector = new Float32Array(dimensions);
      for (const word of words(text)) {
        let hash = 0;
        for (const char of word) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
        vector[hash % dimensions]! += 1;
      }
      return Promise.resolve(vector);
    },
  });
}

function fakeReranker(model: string): Promise<Reranker> {
  return Promise.resolve({
    model,
    revision: 'fake',
    dtype: 'q8',
    package: 'none',
    maxTokens: 512,
    diskBytes: 2 * MiB,
    score(query: string, documents: string[]) {
      const asked = words(query);
      return Promise.resolve(
        documents.map((document) => {
          const held = new Set(words(document));
          return asked.length === 0 ? 0 : asked.filter((w) => held.has(w)).length / asked.length;
        })
      );
    },
  });
}

const summary = (recall10: number, mrr: number, noAnswer = 0): Summary =>
  ({
    queries: 1,
    answerable: 1,
    errors: 0,
    recall5: 1,
    recall10,
    mrr,
    ndcg10: 1,
    nonRelevant10: 1,
    noAnswer: 1,
    noAnswerReturned: noAnswer,
    obsolete: 0,
    exposure: 0,
    duplicates: 0,
    fetches: 0,
    pages: 1,
    partialPages: 0,
    latency: { p50: 0, p95: 0 },
    bytes: { p50: 0, p95: 0, max: 0 },
  }) satisfies Summary;

const measured = (overall: Summary, paraphrase = overall.recall10): Measured => ({
  overall,
  categories: new Map([
    ['exact', { ...overall, recall5: 1 }],
    ['paraphrase', { ...overall, recall10: paraphrase }],
  ]),
});

const config = (overrides: Partial<Config> = {}): Config => ({
  embedder: 'e',
  source: 'vector',
  margin: null,
  veto: null,
  reranker: null,
  ...overrides,
});

const candidate = (
  corpus: Measured,
  options: { heldout?: Measured; cost?: number; bytes?: number; reference?: boolean } = {}
): AnswerCandidate => ({
  config: config(),
  reference: options.reference ?? false,
  modelBytes: options.bytes ?? 1,
  costP95: options.cost ?? 10,
  corpus,
  heldout: [1, 2, 3].map(() => options.heldout ?? corpus),
});

const SETS = ['corpus', 'heldout.json', 'heldout-2.json', 'heldout-3.json'];

describe('answerability evaluation (S35)', () => {
  it('S35.1 the approved models, and their ceilings stop a run', () => {
    assert.deepEqual(REFERENCE_EMBEDDERS, ['Xenova/all-MiniLM-L6-v2', 'Xenova/bge-small-en-v1.5']);
    assert.deepEqual(EMBEDDERS, [
      'Xenova/bge-base-en-v1.5',
      'Snowflake/snowflake-arctic-embed-m-v1.5',
    ]);
    assert.deepEqual(RERANKERS, ['mixedbread-ai/mxbai-rerank-xsmall-v1']);
    assert.doesNotThrow(() =>
      checkSizes([
        { model: 'a', diskBytes: 150 * MiB },
        { model: 'b', diskBytes: 150 * MiB },
      ])
    );
    assert.throws(() => checkSizes([{ model: 'a', diskBytes: 150 * MiB + 1 }]), /a is/);
    assert.throws(
      () => checkSizes([1, 2, 3, 4, 5].map((i) => ({ model: `m${i}`, diskBytes: 121 * MiB }))),
      /total/
    );
  });

  it('S35.2 the grid holds each source and gate alone and the combinations the design names', () => {
    const configs = grid(['e1', 'e2', 'e3', 'e4'], ['r']);
    const vetoes = 1 + VETO_SHARES.length;
    const reranks = 1 + THRESHOLDS.length;
    const lexical = 2 * vetoes * reranks;
    const vector = 3 * vetoes * reranks;
    const margin = SOURCES.length * MARGINS.length * (1 + VETO_SHARES.length * reranks);
    assert.equal(configs.length, lexical + 4 * (vector + margin));
    assert.equal(configs.length, 7224);
    assert.deepEqual(VETO_SHARES, [0.01, 0.05, 0.1]);
    assert.equal(MARGINS.length, 12);
    for (const c of configs) {
      if (c.embedder === null) {
        assert.ok(c.source === 'retrieve' || c.source === 'any-word');
        assert.equal(c.margin, null);
      }
      assert.ok(
        !(c.margin !== null && c.reranker !== null && c.veto === null),
        'margin + reranker'
      );
    }
    const labels = configs.map((c) => JSON.stringify(c));
    assert.equal(new Set(labels).size, labels.length);
    assert.equal(grid([], []).length, 2 * vetoes);
  });

  it('S35.2 the background is the mean similarity at ranks 11 to 50', () => {
    const eligible = Array.from({ length: 60 }, (_, i) => `m${String(i).padStart(2, '0')}`);
    const similarity = new Map(eligible.map((ref, i) => [ref, 1 - i / 100]));
    const lists: QueryLists = { lexical: [], strict: [], relaxed: [], eligible, similarity };
    // Ranks 11 to 50 hold 1 - 0.10 down to 1 - 0.49: mean 1 - 0.295.
    assert.ok(Math.abs(background(lists) - 0.705) < 1e-9);
    const few: QueryLists = { ...lists, eligible: eligible.slice(0, 4) };
    assert.ok(Math.abs(background(few) - (1 - 0.015)) < 1e-9);
  });

  it('S35.2 a rare word the store knows vetoes memories without it; an unknown one never does', () => {
    const memories = new Map(
      Array.from({ length: 20 }, (_, i) => [
        `m${i}`,
        new Set(i === 0 ? ['rare', 'multi', 'part'] : i < 3 ? ['common', 'multi'] : ['common']),
      ])
    );
    const rejectedBy = (stems: string[][], theta: number) =>
      [...vetoed({ words: stems, memories }, theta)].sort();
    // One memory in twenty is a share of 0.05.
    assert.equal(rejectedBy([['rare']], 0.05).length, 19);
    assert.deepEqual(rejectedBy([['rare']], 0.01), []);
    assert.deepEqual(rejectedBy([['unknown']], 0.1), []);
    assert.deepEqual(rejectedBy([['common']], 0.1), []);
    // Every stem of a word must be present for a memory to hold it.
    assert.equal(rejectedBy([['multi', 'part']], 0.05).length, 19);
    assert.deepEqual(rejectedBy([['multi']], 0.1), []);
    assert.equal(rejectedBy([['multi']], 0.15).length, 17);
    assert.deepEqual(rejectedBy([], 0.1), []);
  });

  it('S35.2 a configuration applies the veto, the margin, then the reranker, then the limit', () => {
    const prepared: Prepared = {
      sources: new Map([['vector', ['a', 'b', 'c', 'd', 'e']]]),
      similarity: new Map([
        ['a', 0.9],
        ['b', 0.8],
        ['c', 0.7],
        ['d', 0.6],
        ['e', 0.5],
      ]),
      background: 0.5,
      vetoed: new Map([
        [0.01, new Set<string>()],
        [0.05, new Set(['b'])],
        [0.1, new Set(['b', 'c'])],
      ]),
      relevance: new Map([
        [
          'r',
          new Map([
            ['a', 0.2],
            ['b', 0.9],
            ['c', 0.5],
            ['d', 0.5],
            ['e', 0.05],
          ]),
        ],
      ]),
    };
    assert.deepEqual(applyConfig(config(), prepared, 10), ['a', 'b', 'c', 'd', 'e']);
    assert.deepEqual(applyConfig(config(), prepared, 2), ['a', 'b']);
    assert.deepEqual(applyConfig(config({ veto: 0.1 }), prepared, 10), ['a', 'd', 'e']);
    assert.deepEqual(applyConfig(config({ margin: 0.15 }), prepared, 10), ['a', 'b', 'c']);
    assert.deepEqual(applyConfig(config({ margin: 0.15, veto: 0.05 }), prepared, 10), ['a', 'c']);
    // Survivors rank by relevance, ties in source order.
    const reranker = { model: 'r', threshold: 0.1 };
    assert.deepEqual(applyConfig(config({ reranker }), prepared, 10), ['b', 'c', 'd', 'a']);
    assert.deepEqual(applyConfig(config({ margin: 0.15, veto: 0.05, reranker }), prepared, 10), [
      'c',
      'a',
    ]);
    assert.throws(() => applyConfig(config({ source: 'fused' }), prepared, 10), /No fused/);
  });

  it('S35.3 the choice skips reference rows, applies the cost, and ranks by recall@10, then MRR, then size', () => {
    const strong = measured(summary(0.95, 0.9));
    const choice = chooseAnswerable(
      [
        candidate(measured(summary(1, 1)), { reference: true }),
        candidate(measured(summary(1, 1)), { cost: 51 }),
        candidate(strong, { bytes: 3 }),
        candidate(strong, { bytes: 2 }),
        candidate(measured(summary(0.92, 0.95))),
      ],
      SETS
    );
    assert.equal(choice.qualified, true);
    assert.equal(choice.qualifying, 3);
    assert.equal(choice.chosen.modelBytes, 2);
    assert.equal(choice.gate.passed, true);
    assert.deepEqual(choice.gate.reasons, []);
  });

  it('S35.4 the gate fails on any held-out set and when nothing qualifies, with its values', () => {
    const held = measured(summary(0.8, 0.8, 0.25), 0.6);
    const choice = chooseAnswerable(
      [candidate(measured(summary(0.95, 0.9)), { heldout: held })],
      SETS
    );
    assert.equal(choice.qualified, true);
    assert.equal(choice.gate.passed, false);
    assert.ok(choice.gate.reasons.includes('heldout-3.json recall@10 0.800 < 0.90'));
    assert.ok(choice.gate.reasons.includes('heldout.json no-answer 0.250 > 0.20'));
    assert.ok(choice.gate.reasons.includes('heldout-2.json paraphrase recall@10 0.600 < 0.70'));
    const none = chooseAnswerable([candidate(measured(summary(0.5, 0.5)))], SETS);
    assert.equal(none.qualified, false);
    assert.ok(none.gate.reasons.includes('no configuration meets every corpus condition'));
    const exposed = measured({ ...summary(0.95, 0.9), exposure: 1 });
    const hard = chooseAnswerable(
      [candidate(measured(summary(0.95, 0.9))), candidate(exposed, { reference: true })],
      SETS
    );
    assert.equal(hard.gate.passed, false);
    assert.ok(hard.hard.size > 0);
  });

  describe('with stand-in models', () => {
    let evaluation: HybridEvaluation;
    const embedders = ['fake-small', 'fake-larger'];
    before(async () => {
      evaluation = await evaluate(
        embedders,
        ['fake-reranker'],
        false,
        1,
        { embedder: fakeEmbedder, reranker: fakeReranker },
        false
      );
    });

    it('S35.3 every configuration is scored on the corpus and the three held-out sets', () => {
      assert.deepEqual(
        evaluation.sets.map((s) => s.name),
        SETS
      );
      assert.equal(evaluation.candidates.length, grid(embedders, ['fake-reranker']).length);
      for (const c of evaluation.candidates) {
        assert.equal(c.heldout.length, 3);
        assert.ok(Number.isFinite(c.costP95));
        for (const set of [c.corpus, ...c.heldout]) assert.deepEqual(hardFailures(set), []);
        if (c.config.embedder === null && c.config.reranker === null) assert.equal(c.costP95, 0);
        assert.equal(
          c.modelBytes,
          (c.config.embedder === null ? 0 : MiB) + (c.config.reranker === null ? 0 : 2 * MiB)
        );
      }
    });

    it('S35.3 the plain S17 configuration scores as the S17 baseline records', () => {
      const recorded = JSON.parse(readFileSync(BASELINE, 'utf8')) as {
        runs: Array<{ filler: number; retrieve: Quality; heldout: Quality }>;
      };
      const base = recorded.runs.find((run) => run.filler === 0)!;
      const plain = evaluation.candidates.find(
        (c) =>
          c.config.source === 'retrieve' &&
          c.config.veto === null &&
          c.config.margin === null &&
          c.config.reranker === null
      )!;
      const round = (value: number) => Math.round(value * 10_000) / 10_000;
      assert.equal(round(plain.corpus.overall.recall10), base.retrieve.overall.recall10);
      assert.equal(round(plain.corpus.overall.mrr), base.retrieve.overall.mrr);
      assert.equal(round(plain.heldout[0]!.overall.recall10), base.heldout.overall.recall10);
    });

    it('S35.2 a stricter gate never returns more', () => {
      const returned = (c: Config) =>
        evaluation
          .scoresOf(c)
          .flat()
          .reduce((total, s) => total + s.returned.length, 0);
      for (const embedder of embedders) {
        for (const source of SOURCES) {
          const margins = [null, ...MARGINS].map((margin) =>
            returned(config({ embedder, source, margin }))
          );
          assert.deepEqual(
            margins,
            [...margins].sort((a, b) => b - a),
            `${source} margin`
          );
        }
        const vetoes = [null, ...VETO_SHARES].map((veto) =>
          returned(config({ embedder, source: 'vector', veto }))
        );
        assert.deepEqual(
          vetoes,
          [...vetoes].sort((a, b) => b - a),
          'veto'
        );
        const thresholds = THRESHOLDS.map((threshold) =>
          returned(
            config({ embedder, source: 'fused', reranker: { model: 'fake-reranker', threshold } })
          )
        );
        assert.deepEqual(
          thresholds,
          [...thresholds].sort((a, b) => b - a),
          'threshold'
        );
      }
    });

    it('S35.5 model time is measured for every embedder and every reranker pool', () => {
      for (const embedder of evaluation.embedders) {
        const costs = evaluation.embedCosts.get(embedder.model)!;
        assert.equal(costs.cold, null);
        assert.ok(costs.query.p95 >= costs.query.p50);
        assert.ok(costs.document.perSecond > 0);
      }
      const costs = evaluation.rerankCosts.get('fake-reranker')!;
      assert.equal(costs.pools.size, 2 + 3 * embedders.length);
      assert.equal(costs.cold, null);
    });
  });

  it('S35.4 the report states the gate, its values and each model', async () => {
    const { text, passed } = await hybridReport(
      false,
      1,
      'Environment line.',
      { embedders: ['fake-one'], rerankers: ['fake-reranker'] },
      { embedder: fakeEmbedder, reranker: fakeReranker },
      false
    );
    assert.equal(typeof passed, 'boolean');
    assert.match(text, /^# Answerability evaluation \(S35\)/);
    assert.match(text, new RegExp(`\\*\\*Gate: ${passed ? 'passed' : 'failed'}\\.\\*\\*`));
    for (const heading of ['## Models', '## Grid', '## Choice and gate', '## Costs per model']) {
      assert.ok(text.includes(heading), heading);
    }
    assert.ok(text.includes('| fake-one |'));
    assert.ok(text.includes('heldout-3.json queries under the'));
  });
});
