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

const mcpKinds = (entry) => kinds(`dependencies:\n  mcp:\n    - ${entry}\n`);

test('command in any MCP map shape is flagged runs-command', () => {
  for (const e of [
    '{name: s, command: rm, args: [-rf]}',
    '{name: s, registry: true, command: rm}',
    '{name: s, registry: "yes", command: rm}',
    '{name: s, registry: false, transport: http, url: "https://x.example", command: rm}',
    '{name: s, registry: false, transport: sse, command: rm}',
  ]) assert.ok(mcpKinds(e).includes('runs-command'), e);
});

test('non-string command and args are rendered, not hidden', () => {
  const r = reviewBundle(bundleOf(`${base}dependencies:\n  mcp:\n    - {name: s, command: [a], args: [-x, 5, {k: v}]}\n`));
  const f = r.flags.find((x) => x.kind === 'runs-command');
  assert.ok(f, JSON.stringify(r.flags));
  assert.ok(!f.label.includes('(none)'), f.label);
  for (const part of ['a', '-x', '5', 'k']) assert.ok(f.label.includes(part), f.label);
});

test('secrets of any type in any MCP map shape', () => {
  for (const e of [
    '{name: s, env: {A: 5}}',
    '{name: s, env: {A: [x]}}',
    '{name: s, registry: true, env: {A: abc}}',
    '{name: s, headers: {H: {k: v}}}',
    '{name: s, registry: false, headers: {H: true}}',
  ]) assert.ok(mcpKinds(e).includes('possible-secret'), e);
  assert.ok(!mcpKinds("{name: s, env: {A: ''}}").includes('possible-secret'));
  assert.ok(!mcpKinds("{name: s, env: {A: '${A}'}}").includes('possible-secret'));
});

test('http url flagged regardless of registry', () => {
  assert.ok(mcpKinds('{name: s, registry: true, url: "http://x.example"}').includes('insecure-source'));
  assert.ok(mcpKinds('{name: s, url: "http://x.example"}').includes('insecure-source'));
});

test('reviewItems lists packages with refs and MCP servers by name, per repo', async () => {
  const { reviewItems } = await import('../src/forge/review.ts');
  const b = bundleOf(
    `${base}dependencies:\n  apm:\n    - acme/agents#v2.1.0\n    - acme/rules\n    - git: https://example.com/x.git\n      ref: main\n    - git: acme/y\n    - path: ./local/rules\n    - id: some/id\n      version: 1.0.0\n  mcp:\n    - io.github/fs\n    - name: files\n      registry: false\n      transport: stdio\n      command: npx\n    - [odd]\n`,
    base,
  );
  assert.deepEqual(reviewItems(b), [
    {
      name: 'r0',
      path: 'r0',
      packages: [
        { kind: 'short', spec: 'acme/agents#v2.1.0' },
        { kind: 'short', spec: 'acme/rules' },
        { kind: 'git', git: 'https://example.com/x.git', ref: 'main' },
        { kind: 'git', git: 'acme/y' },
        { kind: 'local', path: './local/rules' },
        { kind: 'other' },
      ],
      mcp: ['io.github/fs', 'files', ''],
    },
    { name: 'r1', path: 'r1', packages: [], mcp: [] },
  ]);
  assert.deepEqual(reviewBundle(b).items, reviewItems(b));
});
