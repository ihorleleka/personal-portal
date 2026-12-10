import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Ajv2020 from 'ajv/dist/2020.js';
import { isSafeRepoPath } from '../src/forge/paths.ts';
import {
  newManifest, parseManifest, manifestView, applyEdit, newBundle, assembleBundle, splitBundle,
} from '../src/forge/yaml-io.ts';
import { validateManifest, validateBundle } from '../src/forge/validate.ts';

const TOP = '# top\nname: a\nversion: 1.0.0\nx-team: core # mine\nscripts:\n  start: run\n';

const parsed = (text) => {
  const r = parseManifest(text);
  assert.deepEqual(r.issues, [], `unexpected issues for ${JSON.stringify(text)}`);
  return r.doc;
};

test('round-trip keeps comments and unknown keys', () => {
  const doc = parsed(TOP);
  assert.equal(doc.toString(), TOP);
  assert.deepEqual(manifestView(doc).extraKeys, ['x-team', 'scripts']);
});

test('form edits keep comments', () => {
  const doc = parsed(TOP);
  applyEdit(doc, { op: 'set', path: ['targets'], value: ['claude', 'codex'] });
  let out = doc.toString();
  assert.ok(out.startsWith('# top\n'), out);
  assert.ok(out.includes('# mine'), out);
  assert.deepEqual(manifestView(doc).targets, ['claude', 'codex']);

  applyEdit(doc, { op: 'append', path: ['dependencies', 'apm'], value: 'acme/agents#v2.1.0' });
  out = doc.toString();
  assert.ok(out.includes('dependencies:\n  apm:\n    - acme/agents#v2.1.0'), out);
  assert.ok(out.startsWith('# top\n'), out);

  applyEdit(doc, { op: 'append', path: ['dependencies', 'apm'], value: 'acme/more' });
  assert.deepEqual(doc.toJS().dependencies.apm, ['acme/agents#v2.1.0', 'acme/more']);

  applyEdit(doc, { op: 'delete', path: ['dependencies', 'apm', 0] });
  assert.deepEqual(doc.toJS().dependencies.apm, ['acme/more']);
  assert.ok(doc.toString().includes('# mine'));
});

test('manifestView classifies entries', () => {
  const doc = parsed(`name: a
version: 1.0.0
description: hello
targets: [claude]
dependencies:
  apm:
    - acme/x#v1
    - git: https://github.com/acme/y
      ref: v2
    - path: ./p
    - id: acme/z
      version: 1.2.3
  mcp:
    - io.github.acme/server
    - name: fs
      registry: false
      transport: stdio
      command: npx
      args: [-y, fs-server]
`);
  const v = manifestView(doc);
  assert.equal(v.name, 'a');
  assert.equal(v.version, '1.0.0');
  assert.equal(v.description, 'hello');
  assert.deepEqual(v.targets, ['claude']);
  assert.deepEqual(v.packages.map((p) => p.kind), ['short', 'git', 'local', 'other']);
  assert.deepEqual(v.packages[0], { kind: 'short', spec: 'acme/x#v1' });
  assert.equal(v.packages[1].git, 'https://github.com/acme/y');
  assert.equal(v.packages[1].ref, 'v2');
  assert.deepEqual(v.packages[2], { kind: 'local', path: './p' });
  assert.deepEqual(v.mcp[0], { kind: 'registry', name: 'io.github.acme/server' });
  assert.equal(v.mcp[1].kind, 'self');
  assert.equal(v.mcp[1].transport, 'stdio');
  assert.equal(v.mcp[1].command, 'npx');
  assert.deepEqual(v.mcp[1].args, ['-y', 'fs-server']);
  assert.deepEqual(v.extraKeys, []);
});

const issuesFor = (text) => validateManifest(parsed(text));
const hasIssue = (issues, re) => issues.some((i) => re.test(i.message));
const BASE = 'name: a\nversion: 1.0.0\n';

test('validation rules', () => {
  assert.deepEqual(issuesFor(BASE + 'targets: [claude, codex]\n'), []);
  assert.ok(hasIssue(issuesFor('version: 1.0.0\n'), /name/));
  assert.ok(hasIssue(issuesFor('name: a\n'), /version/));
  assert.ok(hasIssue(issuesFor('name: a\nversion: 1.0\n'), /semver/));
  assert.ok(hasIssue(issuesFor(BASE + 'targets: [claude, vscode2]\n'), /unknown target.*vscode2/));
  assert.ok(hasIssue(issuesFor(BASE + 'target: claude\ntargets: [claude]\n'), /target.*targets/));
  assert.deepEqual(
    issuesFor(BASE + 'dependencies:\n  apm:\n    - git: https://github.com/acme/x\n      path: sub/dir\n'),
    [],
    'git + path is a subfolder of a git dependency',
  );
  assert.ok(hasIssue(
    issuesFor(BASE + 'dependencies:\n  apm:\n    - path: ./p\n      id: acme/x\n'),
    /exactly one of git \/ id\+version \/ path/,
  ));
  const mcp = (body) => issuesFor(BASE + 'dependencies:\n  mcp:\n    - name: s\n      registry: false\n' + body);
  assert.ok(hasIssue(mcp('      command: npx\n'), /transport/));
  assert.ok(hasIssue(mcp('      transport: stdio\n'), /command/));
  assert.ok(hasIssue(mcp('      transport: http\n'), /url/));
  assert.deepEqual(mcp('      transport: http\n      url: https://example.com/mcp\n'), []);

  const all = [
    ...issuesFor('version: 1.0.0\n'),
    ...issuesFor('name: a\nversion: 1.0\n'),
    ...issuesFor(BASE + 'targets: [vscode2]\n'),
    ...issuesFor(BASE + 'target: claude\ntargets: [claude]\n'),
    ...issuesFor(BASE + 'dependencies:\n  apm:\n    - path: ./p\n      id: acme/x\n'),
    ...mcp('      command: npx\n'),
    ...mcp('      transport: stdio\n'),
    ...mcp('      transport: http\n'),
  ];
  assert.ok(all.length >= 8);
  for (const issue of all) {
    assert.ok(Array.isArray(issue.range) && issue.range.length === 2, `no range: ${issue.message}`);
    assert.ok(issue.range[0] <= issue.range[1], `bad range: ${issue.message}`);
  }
});

test('not a mapping', () => {
  for (const text of ['- a\n- b', 'just text', 'a: 1\n---\nb: 2', 'name: a\ndependencies:\n\tapm: []']) {
    const r = parseManifest(text);
    assert.ok(r.issues.length >= 1, `no issue for ${JSON.stringify(text)}`);
    assert.ok(!r.doc || r.issues.length === 1, JSON.stringify(text));
    assert.ok(
      r.issues.some((i) => /mapping|one document|parse error/i.test(i.message)),
      `${JSON.stringify(text)}: ${r.issues.map((i) => i.message).join('; ')}`,
    );
  }
});

test('bundle round-trip', () => {
  const b = newBundle();
  assert.equal(b.name, 'my-setup');
  assert.deepEqual(b.repos.map((r) => [r.name, r.path]), [['my-repo', '.']]);
  b.name = 'enterprise';
  b.repos = [
    { name: 'backend', path: 'backend', doc: parsed(TOP) },
    {
      name: 'web',
      path: 'apps/web',
      doc: parsed('name: web # the site\nversion: 2.0.0\n# deps below\ndependencies:\n  apm:\n    - acme/x#v1 # pinned\ntargets: [claude, codex]\n'),
    },
    {
      name: 'tools',
      path: 'tools',
      doc: parsed('# header\n\nname: tools\nversion: 1.0.0\nscripts:\n  build: "make all"\n# trailing\n'),
    },
  ];
  const text = assembleBundle(b);
  assert.ok(text.includes('schemaVersion: 1'), text);
  const r = splitBundle(text);
  assert.deepEqual(r.issues, []);
  assert.equal(r.bundle.name, 'enterprise');
  assert.deepEqual(r.bundle.repos.map((x) => [x.name, x.path]), [['backend', 'backend'], ['web', 'apps/web'], ['tools', 'tools']]);
  r.bundle.repos.forEach((repo, i) => assert.equal(repo.doc.toString(), b.repos[i].doc.toString()));
  // split docs carry ranges into their own apm.yml text, so lint markers land correctly
  const tools = r.bundle.repos[2].doc;
  const nameNode = tools.get('name', true);
  assert.equal(tools.toString().slice(nameNode.range[0], nameNode.range[1]), 'tools');
  assert.deepEqual(validateBundle(r.bundle), []);
  // assembling must not move nodes out of the source documents
  assert.equal(b.repos[0].doc.toString(), TOP);
});

test('splitBundle reports bad input', () => {
  assert.ok(splitBundle('- a').issues.length >= 1);
  assert.ok(splitBundle('name: x\nrepositories: nope\n').issues.length >= 1);
  assert.ok(splitBundle('name: x\nrepositories:\n  - name: a\n    path: .\n').issues.some((i) => /apm/.test(i.message)));
});

test('duplicate repos', () => {
  const repo = (name, path) => ({ name, path, doc: newManifest(name) });
  const names = validateBundle({ name: 'b', repos: [repo('api', 'a'), repo('api', 'b')] });
  assert.ok(hasIssue(names, /duplicate repo name/), JSON.stringify(names));
  const paths = validateBundle({ name: 'b', repos: [repo('one', 'svc'), repo('two', 'svc')] });
  assert.ok(hasIssue(paths, /duplicate path/), JSON.stringify(paths));
  const unsafe = validateBundle({ name: 'b', repos: [repo('one', '../x')] });
  assert.ok(unsafe.some((i) => i.repo === 0), JSON.stringify(unsafe));
  const perRepo = validateBundle({ name: 'b', repos: [repo('one', '.'), { name: 'two', path: 'two', doc: parsed('version: 1.0.0\n') }] });
  assert.ok(perRepo.some((i) => i.repo === 1 && /name/.test(i.message)), JSON.stringify(perRepo));
});

test('paths', () => {
  for (const p of ['.', 'backend', 'apps/web']) assert.equal(isSafeRepoPath(p), true, p);
  for (const p of ['', '/abs', 'C:/x', '../x', 'a/../b', 'a//b', 'a\\b', './a']) assert.equal(isSafeRepoPath(p), false, p);
});

test('schema conformance', () => {
  const schema = JSON.parse(readFileSync('tests/fixtures/apm-manifest-v0.1.48.schema.json', 'utf8'));
  const ajv = new Ajv2020({ allErrors: true });
  const check = ajv.compile(schema);

  const a = newManifest('alpha');
  applyEdit(a, { op: 'set', path: ['targets'], value: ['claude', 'codex', 'copilot'] });

  const b = newManifest('beta');
  applyEdit(b, { op: 'append', path: ['dependencies', 'apm'], value: 'acme/agents#v2.1.0' });

  const c = newManifest('gamma');
  applyEdit(c, { op: 'append', path: ['dependencies', 'apm'], value: { git: 'https://github.com/acme/skills', path: 'pack', ref: 'v1.0.0', skills: ['review', 'test'] } });
  applyEdit(c, { op: 'append', path: ['dependencies', 'mcp'], value: { name: 'fs', registry: false, transport: 'stdio', command: 'npx', args: ['-y', '@acme/fs'] } });

  const d = newManifest('delta');
  applyEdit(d, { op: 'set', path: ['description'], value: 'remote tools' });
  applyEdit(d, { op: 'append', path: ['dependencies', 'mcp'], value: { name: 'api', registry: false, transport: 'http', url: 'https://mcp.example.com', headers: { Authorization: 'Bearer ${TOKEN}' } } });

  for (const [label, doc] of Object.entries({ a, b, c, d })) {
    const reparsed = parsed(doc.toString());
    assert.deepEqual(validateManifest(reparsed), [], label);
    assert.ok(check(reparsed.toJS()), `${label}: ${JSON.stringify(check.errors)}`);
  }
  // our rules and the schema agree on a broken manifest
  const bad = parsed('name: a\nversion: 1.0.0\ndependencies:\n  mcp:\n    - name: s\n      registry: false\n      transport: stdio\n');
  assert.equal(check(bad.toJS()), false);
  assert.ok(validateManifest(bad).length >= 1);
});
