import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import {
  HELDOUT_2_FILE,
  HELDOUT_3_FILE,
  HELDOUT_FILE,
  expectedModel,
  loadCorpus,
  loadHeldout,
  summarize,
} from '../eval/retrieval/harness.ts';
import { scoreSets, setsReport, type SetScores } from '../eval/retrieval/sets.ts';

describe('third held-out set', () => {
  const corpus = loadCorpus();
  const held = loadHeldout(corpus, HELDOUT_3_FILE);

  it('S34.1 has at least 20 no-answer, 15 paraphrase and 8 distractor questions', () => {
    const count = (category: string) => held.queries.filter((q) => q.category === category).length;
    assert.ok(count('no-answer') >= 20, `${count('no-answer')} no-answer`);
    assert.ok(count('paraphrase') >= 15, `${count('paraphrase')} paraphrase`);
    assert.ok(count('distractor') >= 8, `${count('distractor')} distractor`);
    assert.deepEqual([...new Set(held.queries.map((q) => q.category))].sort(), [
      'distractor',
      'no-answer',
      'paraphrase',
    ]);
  });

  it('S34.1 every expectation names a current revision, and no query repeats another set', () => {
    const model = expectedModel(corpus);
    assert.equal(new Set(held.queries.map((q) => q.id)).size, held.queries.length);
    const earlier = new Set(
      [corpus, loadHeldout(corpus, HELDOUT_FILE), loadHeldout(corpus, HELDOUT_2_FILE)].flatMap(
        (set) => set.queries.map((q) => q.search.text?.toLowerCase())
      )
    );
    for (const query of held.queries) {
      assert.equal(query.principal, undefined, query.id);
      assert.ok(query.search.text, query.id);
      assert.ok(!earlier.has(query.search.text.toLowerCase()), `${query.id} repeats a query`);
      assert.equal(
        query.relevant !== undefined && query.relevant.length > 0,
        query.category !== 'no-answer',
        query.id
      );
      for (const { ref, revision } of query.relevant ?? []) {
        const memory = model.get(ref);
        assert.equal(memory?.revision, revision, `${query.id} expects ${ref}`);
        assert.equal(memory?.state, 'active', `${query.id} expects ${ref}`);
      }
    }
  });

  describe('scored by lexical retrieve', () => {
    let sets: SetScores[];
    before(async () => {
      sets = await scoreSets();
    });

    it('S34.2 runs beside the existing sets and exposes nothing or nothing obsolete', () => {
      assert.deepEqual(
        sets.map((s) => s.name),
        ['corpus', 'heldout.json', 'heldout-2.json', 'heldout-3.json']
      );
      for (const { name, scores } of sets) {
        const overall = summarize(scores);
        assert.equal(overall.exposure, 0, name);
        assert.equal(overall.obsolete, 0, name);
        assert.equal(overall.errors, 0, name);
      }
      const report = setsReport(sets);
      for (const query of held.queries) assert.ok(report.includes(`| ${query.id} |`), query.id);
    });
  });
});
