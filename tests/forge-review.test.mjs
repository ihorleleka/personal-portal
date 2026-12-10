import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseManifest } from '../src/forge/yaml-io.ts';
import { validateBundle } from '../src/forge/validate.ts';
import { reviewBundle } from '../src/forge/review.ts';

const bundleOf = (...texts) => ({
  name: 'b',
  repos: texts.map((t, i) => {
    const r = parseManifest(t);
    assert.deepEqual(r.issues, [], t);
    return { name: `r${i}`, path: `r${i}`, doc: r.doc };
  }),
});
const base = 'name: a\nversion: 1.0.0\n';
const kinds = (text) => reviewBundle(bundleOf(base + text)).flags.map((f) => f.kind);

test('stdio server runs a command', () => {
  const r = reviewBundle(bundleOf(`${base}dependencies:\n  mcp:\n    - name: s\n      registry: false\n      transport: stdio\n      command: npx\n      args: [-y, srv]\n`));
  const f = r.flags.find((x) => x.kind === 'runs-command');
  assert.ok(f && f.label.includes('npx') && f.label.includes('s'), JSON.stringify(r.flags));
  assert.equal(f.repo, 0);
  assert.equal(r.mcp, 1);
});

test('possible secrets', () => {
  const mcp = (extra) => `dependencies:\n  mcp:\n    - name: s\n      registry: false\n      transport: http\n      url: https://x.example\n${extra}`;
  assert.ok(kinds(mcp('      env:\n        A: abc\n')).includes('possible-secret'));
  assert.ok(kinds(mcp('      headers:\n        Authorization: Bearer abc\n')).includes('possible-secret'));
  assert.ok(!kinds(mcp("      env:\n        A: '${A}'\n")).includes('possible-secret'));
  assert.ok(!kinds(mcp("      headers:\n        Authorization: 'Bearer ${T}'\n")).includes('possible-secret'));
});

test('insecure http sources', () => {
  assert.ok(kinds('dependencies:\n  apm:\n    - git: http://h.example/a.git\n      ref: v1\n').includes('insecure-source'));
  assert.ok(kinds('dependencies:\n  mcp:\n    - name: s\n      registry: false\n      transport: http\n      url: http://x.example\n').includes('insecure-source'));
  assert.ok(kinds('dependencies:\n  apm:\n    - http://h.example/a.git#v1\n').includes('insecure-source'));
  assert.ok(!kinds('dependencies:\n  apm:\n    - git: https://h.example/a.git\n      ref: v1\n').includes('insecure-source'));
});

test('unpinned packages', () => {
  assert.ok(kinds('dependencies:\n  apm:\n    - acme/x\n').includes('unpinned'));
  assert.ok(kinds('dependencies:\n  apm:\n    - git: https://h.example/a.git\n').includes('unpinned'));
  assert.ok(!kinds('dependencies:\n  apm:\n    - acme/x#v1\n').includes('unpinned'));
  assert.ok(!kinds('dependencies:\n  apm:\n    - git: https://h.example/a.git\n      ref: v1\n').includes('unpinned'));
  assert.ok(!kinds('dependencies:\n  apm:\n    - path: ./local\n').includes('unpinned'));
});

test('targets union, counts, errors', () => {
  const b = bundleOf(`${base}targets: [gemini, claude]\ndependencies:\n  apm:\n    - acme/x#v1\n`, `${base}targets: [codex, claude]\n`);
  const r = reviewBundle(b);
  assert.deepEqual(r.targets, ['claude', 'codex', 'gemini']);
  assert.equal(r.repos, 2);
  assert.equal(r.packages, 1);
  assert.equal(r.errors, validateBundle(b).length);
});
