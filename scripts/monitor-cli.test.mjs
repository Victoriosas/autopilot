import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const commands = [
  ['infrastructure-health', /FALLO \(http_503\)/],
  ['agent-health-queue', /Ejecución fallida o no verificable/],
  ['agent-daily-report', /endpoint no configurado/],
];

for (const [name, expectedOutput] of commands) {
  test(`${name} executes from a path containing URL delimiters`, async () => {
    const directory = await mkdtemp(join(tmpdir(), 'victoriosas-#-'));
    try {
      const script = join(directory, `${name}.mjs`);
      await copyFile(new URL(`./${name}.mjs`, import.meta.url), script);
      const mockFetch = 'globalThis.fetch = async () => new Response(null, { status: 503 });';
      const result = spawnSync(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(mockFetch)}`, script], {
        env: { SystemRoot: process.env.SystemRoot },
        encoding: 'utf8',
        timeout: 5000,
      });
      assert.ifError(result.error);
      assert.equal(result.status, 1);
      assert.match(result.stdout + result.stderr, expectedOutput);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });
}
