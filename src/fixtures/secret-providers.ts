// Microsoft-aligned secret providers: Azure Key Vault (via Azure CLI / OIDC) and CI-injected env vars.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
export interface SecretProvider {
  get(ref: string): Promise<string>;
}
type Adapter = (ref: string) => Promise<string>;

const cli = (cmd: string, args: (ref: string) => string[]): Adapter => async (ref) => {
  const { stdout } = await run(cmd, args(ref), { timeout: 15000, maxBuffer: 1 << 20 });
  return stdout.replace(/\r?\n$/, '');
};

export const ADAPTERS: Record<string, Adapter> = {
  'ci-env': async (ref) => process.env[ref] ?? '',
  'azure-kv': cli('az', (ref) => {
    const [vault, name] = ref.split('/');
    return ['keyvault', 'secret', 'show', '--vault-name', vault, '--name', name, '--query', 'value', '-o', 'tsv'];
  }),
};

export function createSecretProvider(kind: string, refs: Record<string, string>): SecretProvider {
  const adapter = ADAPTERS[kind];
  if (!adapter) throw new Error(`unknown secrets.provider "${kind}" (supported: azure-kv, ci-env)`);
  return {
    async get(name) {
      const ref = refs[name];
      if (!ref) throw new Error(`secrets.refs.${name} is not configured`);
      return adapter(ref);
    },
  };
}
