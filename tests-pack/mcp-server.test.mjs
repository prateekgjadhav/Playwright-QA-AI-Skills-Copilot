import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('qa-knowledge MCP server handles initialize, tools/list, and errors over stdio JSON-RPC', async () => {
  const repo = mkdtempSync(join(tmpdir(), 'qa-mcp-'));
  mkdirSync(join(repo, '.agents'), { recursive: true });
  writeFileSync(join(repo, '.agents/qa.config.json'), '{}');
  const p = spawn(process.execPath, [join(root, 'rag/mcp-server.mjs')], {
    env: { ...process.env, QA_REPO_ROOT: repo },
    stdio: ['pipe', 'pipe', 'ignore'],
  });
  let buf = '';
  const out = [];
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      p.kill();
      reject(new Error('MCP server timed out'));
    }, 8000);
    p.stdout.on('data', (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        out.push(JSON.parse(buf.slice(0, i)));
        buf = buf.slice(i + 1);
      }
      if (out.length >= 3) {
        clearTimeout(timer);
        p.kill();
        resolve();
      }
    });
    p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } }) + '\n');
    p.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
    p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }) + '\n');
    p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'unknown_tool', arguments: {} } }) + '\n');
  });
  const byId = Object.fromEntries(out.map((m) => [m.id, m]));
  assert.equal(byId[1].result.serverInfo.name, 'qa-knowledge');
  assert.ok(byId[2].result.tools.some((t) => t.name === 'rag_context'));
  assert.equal(byId[3].error.code, -32602);
});
