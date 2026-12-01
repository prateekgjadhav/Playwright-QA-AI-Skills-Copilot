// Embedding providers:
//   - "local-hash" (offline, zero-dependency feature hashing + QA domain synonyms)
//   - "azure-openai" / "azure-ai-foundry" (Microsoft Azure OpenAI Embeddings via DefaultAzureCredential + openai SDK)
import { createHash } from 'node:crypto';
import { tokenize } from './util.mjs';
import { createAzureClient } from '../scripts/lib/azure-llm.mjs';

const SYNONYMS = [
  ['login', 'log', 'signin', 'sign', 'authenticat', 'credential', 'session'],
  ['checkout', 'payment', 'purchas', 'order', 'pay'],
  ['cart', 'basket', 'bag'],
  ['coupon', 'discount', 'promo', 'voucher', 'code'],
  ['defect', 'bug', 'failur', 'fail', 'error', 'regression', 'incident'],
  ['flaky', 'intermittent', 'unstable', 'nondeterministic', 'retry', 'timing', 'race'],
  ['permission', 'role', 'authoriz', 'authoris', 'access', 'forbidden', 'idor', 'admin'],
  ['invalid', 'reject', 'negativ', 'wrong', 'malformed', 'expired'],
  ['boundary', 'limit', 'maximum', 'minimum', 'edge', 'threshold'],
  ['slow', 'latency', 'performanc', 'timeout', 'speed'],
  ['locator', 'selector', 'element', 'getbyrole', 'xpath'],
  ['root', 'cause', 'rca', 'diagnos', 'resolution', 'fix'],
];
const SYN = new Map();
SYNONYMS.forEach((group, i) => group.forEach((w) => SYN.set(w, `syn${i}`)));
const SYN_KEYS = [...SYN.keys()].filter((k) => k.length >= 4);

export function synonymOf(t) {
  if (SYN.has(t)) return SYN.get(t);
  const k = SYN_KEYS.find((x) => t.startsWith(x));
  return k ? SYN.get(k) : null;
}

function hashIndex(token, dim) {
  const h = createHash('md5').update(token).digest();
  return { i: h.readUInt32LE(0) % dim, sign: h[4] & 1 ? 1 : -1 };
}

export function localHashEmbed(text, dim = 384) {
  const v = new Float64Array(dim);
  const add = (tok, w) => {
    const { i, sign } = hashIndex(tok, dim);
    v[i] += sign * w;
  };
  for (const t of tokenize(text)) {
    add('w:' + t, 1.0);
    const syn = synonymOf(t);
    if (syn) add('s:' + syn, 0.8);
    if (t.length > 4 && !/\d/.test(t)) {
      for (let i = 0; i + 3 <= t.length; i++) add('c:' + t.slice(i, i + 3), 0.25);
    }
  }
  let n = 0;
  for (const x of v) n += x * x;
  n = Math.sqrt(n) || 1;
  return Array.from(v, (x) => Math.round((x / n) * 1e5) / 1e5);
}

export function createEmbedder(cfg) {
  const e = cfg.rag.embeddings;
  const id = `${e.provider}:${e.model}`;
  if (e.provider === 'local-hash') {
    return { id, dim: e.dim, embed: async (texts) => texts.map((t) => localHashEmbed(t, e.dim)) };
  }
  if (e.provider === 'azure-openai' || e.provider === 'azure-ai-foundry') {
    const deployment = cfg.qa?.ai?.embeddingDeployment || process.env.AZURE_OPENAI_EMBEDDING_DEPLOYMENT || e.model;
    if (!deployment || deployment === 'local-hash') {
      throw new Error('azure-openai embeddings require ai.embeddingDeployment or AZURE_OPENAI_EMBEDDING_DEPLOYMENT');
    }
    return {
      id: `${e.provider}:${deployment}`,
      dim: e.dim,
      embed: async (texts) => {
        const client = await createAzureClient({ qaConfig: cfg.qa, dataClass: 'internal', root: cfg.root });
        const res = await client.embeddings.create({ model: deployment, input: texts });
        return res.data.sort((a, b) => a.index - b.index).map((d) => d.embedding);
      },
    };
  }
  throw new Error(`unsupported embeddings provider "${e.provider}": use local-hash, azure-openai, or azure-ai-foundry`);
}

export async function embedAll(embedder, texts, cache = {}, batchSize = 64) {
  const key = (t) => embedder.id + ':' + createHash('sha256').update(t).digest('hex').slice(0, 32);
  const out = new Array(texts.length);
  const todo = [];
  texts.forEach((t, i) => {
    const c = cache[key(t)];
    if (c) out[i] = c;
    else todo.push(i);
  });
  for (let s = 0; s < todo.length; s += batchSize) {
    const idx = todo.slice(s, s + batchSize);
    const vecs = await embedder.embed(idx.map((i) => texts[i]));
    idx.forEach((i, j) => {
      out[i] = vecs[j];
      cache[key(texts[i])] = vecs[j];
    });
  }
  return { vectors: out, cache, reused: texts.length - todo.length };
}
