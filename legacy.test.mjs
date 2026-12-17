// Runs the pre-existing code-intelligence scripts in .build as part of the suite.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const dir = fileURLToPath(new URL('../.build/', import.meta.url));
for (const f of ['test-behavior.mjs', 'test-pipeline.mjs', 'test-final.mjs', 'check-mod.mjs']) {
  test('legacy ' + f, () => {
    const r = spawnSync(process.execPath, [dir + f], { encoding: 'utf8', timeout: 60000 });
    assert.equal(r.status, 0, r.stderr.slice(-800));
  });
}
