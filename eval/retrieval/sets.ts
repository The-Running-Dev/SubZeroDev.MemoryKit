// The S17 lexical retrieve scored on every query set side by side (S34.2). It builds one store
// from the corpus without filler and runs the corpus queries, heldout.json, heldout-2.json and
// heldout-3.json through retrieve under RETRIEVE_RULE. Nothing else runs on heldout-3.json: no
// embedder, reranker or gate (S34.2), so it stays a clean confirmation set for S35.
//
//   node eval/retrieval/sets.ts [--out sets.md]

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import {
  HELDOUT_2_FILE,
  HELDOUT_3_FILE,
  HELDOUT_FILE,
  buildStore,
  byCategory,
  loadCorpus,
  loadHeldout,
  runQueries,
  summarize,
  type Corpus,
  type QueryScore,
  type Summary,
} from './harness.ts';

export interface SetScores {
  name: string;
  scores: QueryScore[];
}

// The four sets in report order, each scored by lexical retrieve against one store.
export async function scoreSets(): Promise<SetScores[]> {
  const corpus = loadCorpus();
  const sets: Array<[string, Corpus]> = [
    ['corpus', corpus],
    ['heldout.json', loadHeldout(corpus, HELDOUT_FILE)],
    ['heldout-2.json', loadHeldout(corpus, HELDOUT_2_FILE)],
    ['heldout-3.json', loadHeldout(corpus, HELDOUT_3_FILE)],
  ];
  const dir = mkdtempSync(join(tmpdir(), 'memorykit-sets-'));
  try {
    const built = await buildStore(dir, corpus);
    const scored: SetScores[] = [];
    for (const [name, set] of sets) {
      scored.push({ name, scores: await runQueries(dir, set, built, 1, 'retrieve') });
    }
    return scored;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const ratio = (value: number) => value.toFixed(3);
const count = (scores: QueryScore[], category: string) =>
  scores.filter((s) => s.category === category).length;
const of = (categories: Map<string, Summary>, category: string, pick: (s: Summary) => number) => {
  const summary = categories.get(category);
  return summary === undefined ? '—' : ratio(pick(summary));
};

export function setsReport(sets: SetScores[]): string {
  const lines = [
    '# Lexical retrieve on every query set',
    '',
    'S17 `retrieve` under its chosen rule, without filler. The 4C targets (S35) are no-answer returned ≤ 0.20, recall@10 ≥ 0.90 and paraphrase recall@10 ≥ 0.70 on every set.',
    '',
    '| Set | Queries | Recall@10 | MRR | Paraphrase recall@10 | Distractor recall@10 | No-answer returned | Exposure | Obsolete | Errors |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
  ];
  for (const { name, scores } of sets) {
    const overall = summarize(scores);
    const categories = byCategory(scores);
    lines.push(
      `| ${name} | ${scores.length} (${count(scores, 'paraphrase')} paraphrase, ${count(scores, 'distractor')} distractor, ${count(scores, 'no-answer')} no-answer) | ${ratio(overall.recall10)} | ${ratio(overall.mrr)} | ${of(categories, 'paraphrase', (s) => s.recall10)} | ${of(categories, 'distractor', (s) => s.recall10)} | ${ratio(overall.noAnswerReturned)} (${Math.round(overall.noAnswerReturned * overall.noAnswer)} of ${overall.noAnswer}) | ${overall.exposure} | ${overall.obsolete} | ${overall.errors} |`
    );
  }
  const last = sets.at(-1)!;
  lines.push(
    '',
    `## ${last.name} query by query`,
    '',
    '| Query | Category | First relevant rank | Recall@10 | Returned (top 5) |',
    '| --- | --- | --- | --- | --- |',
    ...last.scores.map(
      (s) =>
        `| ${s.id} | ${s.category} | ${s.rank ?? '—'} | ${s.relevant === 0 ? '—' : ratio(s.recall10)} | ${s.returned.slice(0, 5).join(', ') || '—'} |`
    ),
    ''
  );
  return lines.join('\n');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({ options: { out: { type: 'string' } } });
  const text = setsReport(await scoreSets());
  console.log(text);
  if (values.out !== undefined) writeFileSync(values.out, text);
}
