// The cross-encoder rerankers S21 and S35 compare, run in process through @huggingface/transformers.
// Each scores a (query, memory content) pair as one input; relevance is the sigmoid of its
// logit. Models come from .cache/ here; a missing file is fetched only when downloads are allowed.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AutoModelForSequenceClassification,
  AutoTokenizer,
  env,
  type Tensor,
} from '@huggingface/transformers';
import { sizeOf } from './embedder.ts';

const CACHE = fileURLToPath(new URL('.cache/', import.meta.url));
const PACKAGE = new URL('node_modules/@huggingface/transformers/package.json', import.meta.url);
// The longest pair any reranker here was trained on; a tokenizer that names no limit of its own
// reports a huge one.
const MAX_TOKENS = 512;

// Each model pinned to a commit, at the dtype its size was measured at: fp32 loads
// onnx/model.onnx, q8 onnx/model_quantized.onnx (S35, 90-decisions 2026-12-11).
const MODELS: Record<string, { revision: string; dtype: 'fp32' | 'q8' }> = {
  'Xenova/ms-marco-MiniLM-L-6-v2': {
    revision: 'a09144355adeed5f58c8ed011d209bf8ee5a1fec',
    dtype: 'fp32',
  },
  'Xenova/ms-marco-TinyBERT-L-2-v2': {
    revision: 'b76bb5e1fefd66aa36cd108622d768e86c015ff1',
    dtype: 'fp32',
  },
  'mixedbread-ai/mxbai-rerank-xsmall-v1': {
    revision: 'b5c6e9da73abc3711f593f705371cdbe9e0fe422',
    dtype: 'q8',
  },
};

const sigmoid = (logit: number) => 1 / (1 + Math.exp(-logit));

export async function createReranker(model: string, allowDownload: boolean) {
  const spec = MODELS[model];
  if (spec === undefined) {
    throw new Error(`Unknown reranker ${model}; known: ${Object.keys(MODELS).join(', ')}`);
  }
  const { revision, dtype } = spec;
  // As in embedder.ts: a download fetches the pinned revision by repository id; offline, the
  // model loads from that revision's directory as a local path.
  const local = join(CACHE, model, revision);
  env.cacheDir = CACHE;
  env.useFSCache = allowDownload;
  env.allowRemoteModels = allowDownload;
  env.allowLocalModels = !allowDownload;
  const id = allowDownload ? model : local.replaceAll('\\', '/');
  const options = allowDownload ? { revision } : {};
  const tokenizer = await AutoTokenizer.from_pretrained(id, options);
  const classifier = await AutoModelForSequenceClassification.from_pretrained(id, {
    ...options,
    dtype,
  });
  const maxTokens = Math.min(Number(tokenizer.model_max_length), MAX_TOKENS);
  return {
    model,
    revision,
    dtype,
    package: `@huggingface/transformers ${JSON.parse(readFileSync(PACKAGE, 'utf8')).version}`,
    maxTokens,
    diskBytes: sizeOf(local),
    // Every document against the one query, in one batch; longer pairs are truncated.
    async score(query: string, documents: string[]): Promise<number[]> {
      if (documents.length === 0) return [];
      const inputs = tokenizer(
        documents.map(() => query),
        { text_pair: documents, padding: true, truncation: true, max_length: maxTokens }
      );
      const { logits } = (await classifier(inputs)) as { logits: Tensor };
      return Array.from(logits.data as Float32Array, sigmoid);
    },
  };
}
