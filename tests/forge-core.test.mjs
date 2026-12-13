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

test('every flag kind the core can emit has portal copy and a Review group', () => {
  const quoted = (text) => [...text.matchAll(/'([^']+)'/g)].map((m) => m[1]);
  const union = /export type FlagKind =([^;]+);/.exec(readFileSync('agent-bundler/src/core/review.ts', 'utf8'));
  assert.ok(union, 'FlagKind union not found in agent-bundler/src/core/review.ts');
  const kinds = quoted(union[1]);
  assert.ok(kinds.length > 0, 'no kinds parsed from FlagKind');
  for (const k of kinds) {
    assert.ok(forge.flags[k]?.title && forge.flags[k]?.text, `forge.flags[${k}] missing`);
  }
  const list = /const KINDS: FlagKind\[\] = \[([^\]]+)\]/.exec(readFileSync('src/components/forge/Review.svelte', 'utf8'));
  assert.ok(list, 'KINDS list not found in Review.svelte');
  assert.deepEqual([...quoted(list[1])].sort(), [...kinds].sort(), 'Review.svelte KINDS differs from FlagKind');
});

test('an approved executable yields a pre-approved flag in portal wording', () => {
  const r = parseManifest(readFileSync('agent-bundler/tests/fixtures/apm/approved.apm.yml', 'utf8'));
  assert.deepEqual(r.issues, []);
  const b = { name: 'b', repos: [{ name: 'r0', path: 'r0', doc: r.doc }] };
  const flag = reviewBundle(b, forge.review).flags.find((f) => f.kind === 'pre-approved');
  assert.ok(flag, 'no pre-approved flag');
  assert.ok(flag.label.endsWith(forge.review.preApproved), flag.label);
});

test('a lifecycle step reads the same in portal wording as in the CLI', () => {
  const r = parseManifest('name: a\nversion: 1.0.0\nlifecycle:\n  post-install:\n    - command: npx -y tool pull .\n');
  assert.deepEqual(r.issues, []);
  const b = { name: 'b', repos: [{ name: 'r0', path: 'r0', doc: r.doc }] };
  const portal = reviewBundle(b, forge.review).flags.find((f) => f.kind === 'lifecycle');
  assert.equal(portal.label, 'r0: post-install runs npx -y tool pull . (runs once trusted)');
  assert.equal(portal.label, reviewBundle(b).flags.find((f) => f.kind === 'lifecycle').label);
});
