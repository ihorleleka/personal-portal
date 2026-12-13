import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { parseManifest } from '../agent-bundler/src/core/yaml-io.ts';
import { reviewBundle } from '../agent-bundler/src/core/review.ts';
import { forge } from '../src/data/forge.ts';

const json = (p) => JSON.parse(readFileSync(p, 'utf8'));

test('submodule present', () => {
  assert.ok(existsSync('agent-bundler/src/core/index.ts'));
});

test('yaml ranges match', () => {
  assert.equal(json('package.json').dependencies.yaml, json('agent-bundler/package.json').dependencies.yaml);
});

test('portal wording wins', () => {
  const r = parseManifest('name: a\nversion: 1.0.0\ndependencies:\n  apm:\n    - path: ./packages/my-rules\n');
  assert.deepEqual(r.issues, []);
  const b = { name: 'b', repos: [{ name: 'r0', path: 'r0', doc: r.doc }] };
  const wording = { ...forge.review, localPath: 'is a folder, PORTAL WORDING' };
  const flag = reviewBundle(b, wording).flags.find((f) => f.kind === 'local-path');
  assert.ok(flag.label.endsWith(wording.localPath), flag.label);
  const real = reviewBundle(b, forge.review).flags.find((f) => f.kind === 'local-path');
  assert.ok(real.label.endsWith(forge.review.localPath), real.label);
});

test('every flag kind the core can emit has portal copy', () => {
  // Keep in step with FlagKind in agent-bundler/src/core/review.ts.
  const kinds = ['unreadable', 'runs-command', 'possible-secret', 'insecure-source', 'local-path', 'unpinned', 'pre-approved'];
  const src = readFileSync('agent-bundler/src/core/review.ts', 'utf8');
  for (const k of kinds) assert.ok(src.includes(`'${k}'`), `${k} no longer in core review.ts`);
  for (const k of kinds) {
    assert.ok(forge.flags[k]?.title && forge.flags[k]?.text, `forge.flags[${k}] missing`);
  }
});

test('an approved executable yields a pre-approved flag in portal wording', () => {
  const r = parseManifest(readFileSync('agent-bundler/tests/fixtures/apm/approved.apm.yml', 'utf8'));
  assert.deepEqual(r.issues, []);
  const b = { name: 'b', repos: [{ name: 'r0', path: 'r0', doc: r.doc }] };
  const flag = reviewBundle(b, forge.review).flags.find((f) => f.kind === 'pre-approved');
  assert.ok(flag, 'no pre-approved flag');
  assert.ok(flag.label.endsWith(forge.review.preApproved), flag.label);
});
