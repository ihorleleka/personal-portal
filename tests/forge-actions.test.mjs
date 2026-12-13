import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openLink, replaceNeedsConfirm, safeFileName, apmFile, zipFile, bundleFile, shareFragment, cliCommand, commandLongChars } from '../src/scripts/forge/actions.ts';
import { encodeLink, LINK_WARN_CHARS } from '../agent-bundler/src/core/index.ts';
import { forge } from '../src/data/forge.ts';
import { assembleBundle, newBundle, newManifest, parseManifest } from '../agent-bundler/src/core/index.ts';

const dec = new TextDecoder();
const two = () => ({
  name: 'Team setup',
  repos: [
    { name: 'api', path: 'api', doc: newManifest('api') },
    { name: 'web', path: 'apps/web', doc: newManifest('web') },
  ],
});

test('openLink: no hash, newer version, damaged payload', async () => {
  assert.deepEqual(await openLink(''), { kind: 'none' });
  assert.deepEqual(await openLink('#section'), { kind: 'none' });
  assert.deepEqual(await openLink('#b=9.abc'), { kind: 'error', error: 'version' });
  const good = await encodeLink(assembleBundle(two()));
  assert.deepEqual(await openLink(`#${good.slice(0, -6)}`), { kind: 'error', error: 'damaged' });
  assert.deepEqual(await openLink('#b=1.!!!'), { kind: 'error', error: 'damaged' });
  // starts like a share link but has no payload at all
  assert.deepEqual(await openLink('#b=1'), { kind: 'error', error: 'damaged' });
  assert.deepEqual(await openLink('#b='), { kind: 'error', error: 'damaged' });
});

test('openLink: a decodable link that is not a bundle is an error, with the reason as text', async () => {
  const bad = await encodeLink('schemaVersion: 2\nname: x\nrepositories: []\n');
  const r = await openLink(`#${bad}`);
  assert.equal(r.kind, 'error');
  assert.equal(r.error, 'invalid');
  assert.match(r.detail, /schemaVersion/);
  const empty = await openLink(`#${await encodeLink('schemaVersion: 1\nname: x\nrepositories: []\n')}`);
  assert.equal(empty.kind, 'error');
  assert.equal(empty.error, 'invalid');
  assert.equal(empty.detail, forge.actions.noRepos);
});

test('openLink: ok returns the split bundle', async () => {
  const r = await openLink(`#${await encodeLink(assembleBundle(two()))}`);
  assert.equal(r.kind, 'ok');
  assert.equal(r.bundle.name, 'Team setup');
  assert.deepEqual(r.bundle.repos.map((x) => x.path), ['api', 'apps/web']);
});

test('shareFragment encodes the assembled bundle and flags long links', async () => {
  const s = await shareFragment(two());
  assert.match(s.hash, /^#b=1\./);
  assert.equal(s.long, false);
  const r = await openLink(s.hash);
  assert.equal(r.kind, 'ok');
  // a bundle that does not compress well goes over the limit
  const big = two();
  const noise = Array.from({ length: 900 }, (_, i) => `  k${i}: ${Math.random().toString(36).slice(2)}${i}`).join('\n');
  big.repos[0].doc = parseManifest(`name: api\nversion: 1.0.0\nx-noise:\n${noise}\n`).doc;
  const l = await shareFragment(big);
  assert.ok(l.hash.length > LINK_WARN_CHARS, String(l.hash.length));
  assert.equal(l.long, true);
});

test('replaceNeedsConfirm: only a non-empty draft that differs', () => {
  const incoming = two();
  assert.equal(replaceNeedsConfirm(newBundle(), incoming), false, 'untouched starter draft');
  assert.equal(replaceNeedsConfirm(two(), incoming), false, 'same content');
  const edited = newBundle();
  edited.name = 'mine';
  assert.equal(replaceNeedsConfirm(edited, incoming), true);
});

test('safeFileName', () => {
  assert.equal(safeFileName('Team setup', 'bundle'), 'Team-setup');
  assert.equal(safeFileName('../../etc/passwd', 'bundle'), 'etc-passwd');
  assert.equal(safeFileName('a:b*c?"<>|\\d', 'bundle'), 'a-b-c-d');
  assert.equal(safeFileName('...', 'bundle'), 'bundle');
  assert.equal(safeFileName('', 'bundle'), 'bundle');
  assert.equal(safeFileName('CON', 'bundle'), 'bundle');
  assert.equal(safeFileName('com1', 'bundle'), 'bundle');
  // Windows reserves the name before the first dot too
  assert.equal(safeFileName('CON.txt', 'bundle'), 'bundle');
  assert.equal(safeFileName('nul.x', 'bundle'), 'bundle');
  assert.equal(safeFileName('console.app', 'bundle'), 'console.app');
  assert.equal(safeFileName('x'.repeat(200), 'bundle').length, 80);
  assert.equal(safeFileName('ünï-côde_1.2', 'bundle'), 'ünï-côde_1.2');
});

test('download files: apm.yml per repo, <name>.zip, .agentbundle.yaml', () => {
  const b = two();
  const a = apmFile(b, 1);
  assert.equal(a.name, 'apm.yml');
  assert.equal(a.text, b.repos[1].doc.toString());
  const z = zipFile(b);
  assert.equal(z.name, 'Team-setup.zip');
  assert.equal(z.type, 'application/zip');
  const names = dec.decode(z.data);
  for (const p of ['api/apm.yml', 'apps/web/apm.yml', '.agentbundle.yaml']) assert.ok(names.includes(p), p);
  const f = bundleFile(b);
  assert.equal(f.name, 'Team-setup.agentbundle.yaml');
  assert.equal(f.text, assembleBundle(b));
});

test('openLink: a link that inflates past 1 MB is too-large, with its own copy', async () => {
  const { encodeLink } = await import('../agent-bundler/src/core/index.ts');
  const { forge } = await import('../src/data/forge.ts');
  const hash = `#${await encodeLink('name: x\n'.repeat(200_000))}`;
  assert.deepEqual(await openLink(hash), { kind: 'error', error: 'too-large' });
  assert.match(forge.actions.linkTooLarge, /too large/i);
});

test('commandLongChars: the command length when the link is long or the command passes the warning size, else 0', () => {
  const short = cliCommand('b=1.abc');
  assert.equal(commandLongChars(short, false), 0);
  assert.equal(commandLongChars(short, true), short.length);
  const long = cliCommand(`b=1.${'a'.repeat(LINK_WARN_CHARS - 20)}`);
  assert.ok(long.length > LINK_WARN_CHARS);
  assert.equal(commandLongChars(long, false), long.length, 'the command is longer than its link');
  assert.match(forge.cli.commandLong, /\{n\}/);
  assert.match(forge.cli.commandLong, /cmd\.exe/);
  assert.match(forge.cli.commandLong, /apply <file>/);
});

test('cliCommand quotes the share link and defaults to the production base', () => {
  assert.equal(cliCommand('b=1.abc'), 'npx @ihorleleka/agent-bundler@latest apply "https://ihorleleka.dev/forge/agent-bundler/#b=1.abc"');
  assert.equal(cliCommand('#b=1.x'), 'npx @ihorleleka/agent-bundler@latest apply "https://ihorleleka.dev/forge/agent-bundler/#b=1.x"');
  assert.equal(cliCommand('b=1.abc', 'http://localhost:4321/forge/'), 'npx @ihorleleka/agent-bundler@latest apply "http://localhost:4321/forge/#b=1.abc"');
  assert.equal(cliCommand('#b=1.abc'), cliCommand('b=1.abc'));
});

test('cliCommand appends --trust-all after the quoted link only when asked', () => {
  const trusted = cliCommand('b=1.x', undefined, { trustAll: true });
  assert.ok(trusted.endsWith('" --trust-all'), trusted);
  assert.equal(trusted, `${cliCommand('b=1.x')} --trust-all`);
  assert.equal(cliCommand('b=1.x', undefined, { trustAll: false }), cliCommand('b=1.x'));
  assert.equal(cliCommand('b=1.x', undefined, {}), cliCommand('b=1.x'));
});
