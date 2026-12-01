// Authoring-time / evaluation-time Microsoft Azure OpenAI client wrapper.
// Never import this module into Playwright runtime spec files (tests run deterministically with zero LLM calls).
import { AzureOpenAI } from 'openai';
import { DefaultAzureCredential, getBearerTokenProvider } from '@azure/identity';
import { loadQaConfig } from '../config/load';

const COGNITIVE_SCOPE = 'https://cognitiveservices.azure.com/.default';

export type DataClass = 'public' | 'internal' | 'confidential';

export function createAuthoringAzureClient(dataClass: DataClass = 'internal'): {
  client: AzureOpenAI;
  deployment: string;
} {
  const qa = loadQaConfig();
  const ai = qa.ai as {
    provider: string;
    authMode: string;
    endpointEnv: string;
    apiVersion?: string;
    chatDeployment?: string;
  };

  if (ai.provider !== 'azure-openai' && ai.provider !== 'azure-ai-foundry') {
    throw new Error(`Microsoft LLM constraint violation: unsupported provider "${ai.provider}"`);
  }

  const endpoint =
    dataClass === 'confidential'
      ? process.env.AZURE_OPENAI_CONFIDENTIAL_ENDPOINT
      : process.env[ai.endpointEnv || 'AZURE_OPENAI_ENDPOINT'];

  if (!endpoint) {
    throw new Error(
      dataClass === 'confidential'
        ? 'AZURE_OPENAI_CONFIDENTIAL_ENDPOINT must be set for confidential data'
        : `${ai.endpointEnv || 'AZURE_OPENAI_ENDPOINT'} must be set`
    );
  }

  const deployment = ai.chatDeployment || process.env.AZURE_OPENAI_CHAT_DEPLOYMENT || '';
  if (!deployment) {
    throw new Error('ai.chatDeployment or AZURE_OPENAI_CHAT_DEPLOYMENT must be configured');
  }

  const apiVersion = ai.apiVersion || process.env.AZURE_OPENAI_API_VERSION || '2024-10-21';

  if (ai.authMode === 'api-key-env') {
    const apiKey = process.env.AZURE_OPENAI_API_KEY;
    if (!apiKey) throw new Error('AZURE_OPENAI_API_KEY must be set when authMode is api-key-env');
    return { client: new AzureOpenAI({ endpoint, apiKey, apiVersion }), deployment };
  }

  const credential = new DefaultAzureCredential();
  const azureADTokenProvider = getBearerTokenProvider(credential, COGNITIVE_SCOPE);
  return { client: new AzureOpenAI({ endpoint, azureADTokenProvider, apiVersion }), deployment };
}
