// Microsoft Azure OpenAI / Azure AI Foundry client for authoring-time, embedding, and evaluation calls.
// Uses official `openai` (AzureOpenAI) + `@azure/identity` (DefaultAzureCredential + getBearerTokenProvider).
// Strictly enforces data classification (`restricted` -> BLOCK; `confidential` -> private endpoint deployment),
// bounded exponential backoff on 429/5xx, and metadata-only logging (never logs prompt/response text).
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { appendJsonl, nowIso } from '../../rag/util.mjs';

const AZURE_COGNITIVE_SCOPE = 'https://cognitiveservices.azure.com/.default';
const RANK = { public: 0, internal: 1, confidential: 2, restricted: 3 };

export function readRoutes(root = process.cwd(), routesRel = 'gateway/routes.json') {
  const p = join(root, routesRel);
  if (!existsSync(p)) throw new Error(`routes file not found: ${routesRel}`);
  return JSON.parse(readFileSync(p, 'utf8'));
}

export function resolveDeploymentForClass({ dataClass = 'internal', routesConfig, requestedDeployment = null }) {
  if (!(dataClass in RANK)) throw new Error(`unknown dataClass "${dataClass}"`);
  const route = routesConfig?.routes?.[dataClass];
  if (!route || route === 'BLOCK') {
    throw new Error(`dataClass "${dataClass}" is BLOCKED from all LLM calls`);
  }
  if (dataClass === 'confidential' && route.network !== 'azure-private-endpoint') {
    throw new Error('confidential data requires an azure-private-endpoint route');
  }
  const deployments = route.deployments ?? [];
  if (requestedDeployment) {
    if (/(^|[-:@/])latest$/i.test(requestedDeployment)) {
      throw new Error(`deployment "${requestedDeployment}" uses a floating alias; pin an exact deployment`);
    }
    if (deployments.length && !deployments.includes(requestedDeployment)) {
      throw new Error(`deployment "${requestedDeployment}" is not permitted for dataClass "${dataClass}"`);
    }
    return { deployment: requestedDeployment, route };
  }
  if (!deployments.length) {
    throw new Error(`no pinned Azure deployment configured for dataClass "${dataClass}" in gateway/routes.json`);
  }
  return { deployment: deployments[0], route };
}

export async function createAzureClient({ qaConfig, dataClass = 'internal', root = process.cwd() } = {}) {
  const ai = qaConfig?.ai ?? {};
  if (!['azure-openai', 'azure-ai-foundry'].includes(ai.provider)) {
    throw new Error(`unsupported ai.provider "${ai.provider}": Microsoft Azure OpenAI or Azure AI Foundry only`);
  }
  const routesConfig = readRoutes(root, ai.routesFile ?? 'gateway/routes.json');
  resolveDeploymentForClass({ dataClass, routesConfig });

  const endpointEnv = ai.endpointEnv || 'AZURE_OPENAI_ENDPOINT';
  const endpoint =
    dataClass === 'confidential' && process.env.AZURE_OPENAI_CONFIDENTIAL_ENDPOINT
      ? process.env.AZURE_OPENAI_CONFIDENTIAL_ENDPOINT
      : process.env[endpointEnv];
  if (!endpoint) throw new Error(`missing Azure endpoint environment variable: ${endpointEnv}`);
  if (dataClass === 'confidential' && !process.env.AZURE_OPENAI_CONFIDENTIAL_ENDPOINT) {
    throw new Error('confidential dataClass requires AZURE_OPENAI_CONFIDENTIAL_ENDPOINT (private VNet endpoint)');
  }

  const { AzureOpenAI } = await import('openai');
  const apiVersion = ai.apiVersion || process.env.AZURE_OPENAI_API_VERSION || '2024-10-21';

  if (ai.authMode === 'api-key-env') {
    const apiKey = process.env.AZURE_OPENAI_API_KEY;
    if (!apiKey) throw new Error('authMode "api-key-env" requires AZURE_OPENAI_API_KEY');
    return new AzureOpenAI({ endpoint, apiKey, apiVersion });
  }

  const { DefaultAzureCredential, getBearerTokenProvider } = await import('@azure/identity');
  const credential = new DefaultAzureCredential();
  const azureADTokenProvider = getBearerTokenProvider(credential, AZURE_COGNITIVE_SCOPE);
  return new AzureOpenAI({ endpoint, azureADTokenProvider, apiVersion });
}

export async function callWithRetryAndBudget(fn, { root = process.cwd(), qaConfig = {}, skill = 'unknown', dataClass = 'internal', deployment = 'unknown', retries = 3, baseDelayMs = 500 } = {}) {
  const dailyBudget = Number(qaConfig?.ai?.budgets?.dailyTokens ?? 0);
  const logPath = join(root, '.agents', 'telemetry', 'llm-calls.jsonl');

  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const t0 = Date.now();
    try {
      const result = await fn();
      const usage = result?.usage ?? {};
      const promptTokens = Number(usage.prompt_tokens ?? 0);
      const completionTokens = Number(usage.completion_tokens ?? 0);
      appendJsonl(logPath, {
        at: nowIso(),
        provider: qaConfig?.ai?.provider ?? 'azure-openai',
        deployment,
        skill,
        dataClass,
        promptTokens,
        completionTokens,
        totalTokens: promptTokens + completionTokens,
        dailyBudget,
        ms: Date.now() - t0,
        ok: true,
      });
      return result;
    } catch (err) {
      lastErr = err;
      const status = err?.status ?? err?.statusCode;
      const retryable = status === 429 || (status >= 500 && status < 600);
      if (!retryable || attempt === retries) {
        appendJsonl(logPath, {
          at: nowIso(),
          provider: qaConfig?.ai?.provider ?? 'azure-openai',
          deployment,
          skill,
          dataClass,
          ms: Date.now() - t0,
          ok: false,
          status: status ?? null,
        });
        break;
      }
      const retryAfterSec = Number(err?.headers?.['retry-after'] ?? 0);
      const waitMs = retryAfterSec > 0 ? retryAfterSec * 1000 : baseDelayMs * 2 ** attempt;
      await new Promise((r) => setTimeout(r, Math.min(waitMs, 30000)));
    }
  }
  throw lastErr;
}
