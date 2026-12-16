import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseArgs, totalDurationMs, buildPlan } from '@http-load-testing/core';
import {
  SCENARIOS, initialState, defaultsFor, build, checkStep, recognisedPages, encodeState, decodeState, advancedSpecs,
} from '../src/scripts/forge/loadtest.ts';
import { bashSplit } from './helpers/shell-split.ts';

const PKG = '@ihorleleka/http-load-testing@latest';

function stateFor(scenario, over = {}) {
  const s = initialState();
  s.scenario = scenario;
  s.answers = { ...defaultsFor(scenario) };
  s.pages = 'https://example.com/';
  return Object.assign(s, over);
}

const must = (b) => {
  assert.equal(b.ok, true, JSON.stringify(b));
  return b;
};

test('every scenario builds from its defaults; only the last three are heavy', () => {
  const heavy = [];
  for (const scenario of Object.keys(SCENARIOS)) {
    const b = must(build(stateFor(scenario)));
    assert.ok(b.command.startsWith(`npx ${PKG} ${SCENARIOS[scenario].profile}`), b.command);
    assert.equal(b.options.profile, SCENARIOS[scenario].profile);
    assert.ok(b.sentence.length > 10);
    assert.ok(b.timeline.length >= 10 && b.timeline.every((n) => n >= 0 && n <= 1), scenario);
    if (b.heavy) heavy.push(scenario);
  }
  assert.deepEqual(heavy.sort(), ['breaking-point', 'endurance', 'surge']);
});

test('busy day 30 to 50 maps to the start/users/ramp/hold flags and about 10 minutes', () => {
  const b = must(build(stateFor('busy-day')));
  const argv = b.argv;
  for (const [flag, value] of [['--start-users', '30'], ['--users', '50'], ['--start-duration', '2m'], ['--ramp', '3m'], ['--duration', '5m']]) {
    assert.equal(argv[argv.indexOf(flag) + 1], value, flag);
  }
  const ms = totalDurationMs(buildPlan(b.options));
  assert.equal(ms, 615_000, 'about 10 min 15 s');
  assert.match(b.sentence, /30 → 50/);
  assert.match(b.sentence, /10 minutes/);
});

test('the milliseconds target: 3000 is 3s, 500 is 500ms, 0.3 and abc are refused in plain words', () => {
  const at = (sloMs) => build(stateFor('busy-day', { answers: { ...defaultsFor('busy-day'), sloMs } }));
  assert.equal(must(at('3000')).options.sloP95Ms, 3000);
  assert.ok(!must(at('3000')).argv.includes('--slo-p95'), 'default omitted');
  const fast = must(at('500'));
  assert.equal(fast.argv[fast.argv.indexOf('--slo-p95') + 1], '500ms');
  const two = must(at('2000'));
  assert.equal(two.argv[two.argv.indexOf('--slo-p95') + 1], '2s');
  for (const bad of ['0.3', 'abc', '0', '-5', '']) {
    const r = at(bad);
    assert.equal(r.ok, false, bad);
    assert.equal(r.step, 3);
    assert.equal(r.field, 'sloMs');
    assert.match(r.message, /milliseconds, for example 3000/);
  }
});

test('defaults are omitted from the command', () => {
  const b = must(build(stateFor('busy-day')));
  assert.ok(!b.argv.includes('--timeout'));
  assert.ok(!b.argv.includes('--report'));
  assert.ok(!b.argv.includes('--yes'));
});

test('recognisedPages splits like the CLI and names what it does not understand', () => {
  const r = recognisedPages('a;https://b/ ,https://c/\nftp://d');
  assert.deepEqual(r.good, ['https://b/', 'https://c/']);
  assert.deepEqual(r.bad, ['a', 'ftp://d']);
  assert.deepEqual(recognisedPages('  \n '), { good: [], bad: [] });
});

const FIXTURES = {
  'homepage only': stateFor('health'),
  'ten URLs with ? & ; #': stateFor('busy-day', {
    pages: Array.from({ length: 10 }, (_, i) => `https://example.com/p${i}?a=1&b=2;x=${i}#frag`).join('\n'),
  }),
  'two sitemaps': stateFor('every-page', { pagesMode: 'sitemap', pages: 'https://a.example/sitemap.xml\nhttps://b.example/sitemap.xml' }),
  'custom stages': stateFor('busy-day', { stages: '30@2m\n30-50@3m\n50@5m' }),
  'stress with quotes in headers': stateFor('breaking-point', {
    headers: 'X-Test: say "hi"\nX-Other: it\'s fine',
    skipYes: true,
  }),
  'random 10 of a sitemap': stateFor('busy-day', { pagesMode: 'sitemap', pages: 'https://example.com/sitemap.xml', sample: 'random', sampleCount: '10' }),
};

for (const [name, state] of Object.entries(FIXTURES)) {
  test(`round trip: the bash command re-parses to the same options (${name})`, () => {
    const b = must(build({ ...state, shell: 'bash' }));
    const words = bashSplit(b.command);
    assert.deepEqual(words.slice(0, 2), ['npx', PKG]);
    assert.deepEqual(parseArgs(words.slice(2)), b.options);
  });
}

test('PowerShell and cmd quote ; and & in URLs', () => {
  const pages = 'https://example.com/a?x=1&y=2;z=3\nhttps://example.com/b';
  const ps = must(build(stateFor('health', { pages, shell: 'powershell' }))).command;
  assert.match(ps, /'https:\/\/example\.com\/a\?x=1&y=2;z=3;https:\/\/example\.com\/b'/);
  const cmd = must(build(stateFor('health', { pages, shell: 'cmd' }))).command;
  assert.match(cmd, /"https:\/\/example\.com\/a\?x=1&y=2;z=3;https:\/\/example\.com\/b"/);
});

test('invalid input is refused with the right step, field and a plain message', () => {
  const cases = [
    ['empty pages', { pages: '' }, 2, 'pages', /Add at least one page/],
    ['ftp address', { pages: 'ftp://x' }, 2, 'pages', /doesn't look like a web address/],
    ['word instead of address', { pages: 'pricing' }, 2, 'pages', /“pricing” doesn't look like a web address\. Start with https:\/\//],
    ['no sitemap address', { pagesMode: 'sitemap', pages: 'nope' }, 2, 'pages', /doesn't look like a sitemap address/],
    ['bad regex', { include: '(' }, 2, 'include', /can't be used as a filter/],
    ['random without a count', { sample: 'random', sampleCount: '' }, 2, 'sampleCount', /whole number/],
    ['negative users', { answers: { ...defaultsFor('busy-day'), users: '-5' } }, 3, 'users', /whole number, for example 50/],
    ['users text', { answers: { ...defaultsFor('busy-day'), users: 'many' } }, 3, 'users', /whole number, for example 50/],
    ['bad ramp', { answers: { ...defaultsFor('busy-day'), ramp: 'soon' } }, 3, 'ramp', /time such as 30s, 5m or 1h/],
    ['bad stage', { stages: '30@' }, 3, 'stages', /30@2m/],
  ];
  for (const [name, over, step, field, message] of cases) {
    const r = build(stateFor('busy-day', over));
    assert.equal(r.ok, false, name);
    assert.equal(r.step, step, name);
    assert.equal(r.field, field, name);
    assert.match(r.message, message, name);
    assert.doesNotMatch(r.message, /\bat .*\.ts|UsageError/, name);
  }
});

test('checkStep gates Next on the fields of its own step', () => {
  assert.deepEqual(checkStep(stateFor('busy-day'), 1), { ok: true });
  assert.equal(checkStep(stateFor('busy-day', { pages: 'x' }), 2).ok, false);
  assert.deepEqual(checkStep(stateFor('busy-day'), 2), { ok: true });
  const bad = stateFor('busy-day', { answers: { ...defaultsFor('busy-day'), users: '-5' } });
  assert.deepEqual(checkStep(bad, 2), { ok: true }, 'a step-3 problem does not block step 2');
  const blocked = checkStep(bad, 3);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.field, 'users');
  assert.equal(checkStep(stateFor('busy-day', { pages: '' }), 3).ok, false, 'step 3 also needs valid pages');
});

test('"install without asking" adds -y to npx and nothing else; off by default', () => {
  const off = must(build(stateFor('busy-day')));
  assert.ok(off.command.startsWith(`npx ${PKG} load`), off.command);
  assert.equal(initialState().autoInstall, false);
  for (const shell of ['bash', 'powershell', 'cmd']) {
    const on = must(build(stateFor('busy-day', { autoInstall: true, shell })));
    assert.ok(on.command.startsWith('npx -y '), on.command);
    assert.equal(on.command.replace('npx -y ', 'npx '), must(build(stateFor('busy-day', { shell }))).command, shell);
  }
  const words = bashSplit(must(build(stateFor('busy-day', { autoInstall: true, shell: 'bash' }))).command);
  assert.deepEqual(words.slice(0, 3), ['npx', '-y', PKG]);
  assert.deepEqual(on(words), off.options, 'the options are unchanged');
  function on(w) { return parseArgs(w.slice(3)); }
});

test('heavy scenarios add --yes only when the box is ticked', () => {
  for (const scenario of ['breaking-point', 'surge', 'endurance']) {
    assert.ok(!must(build(stateFor(scenario, { skipYes: false }))).argv.includes('--yes'), scenario);
    assert.ok(must(build(stateFor(scenario, { skipYes: true }))).argv.includes('--yes'), scenario);
  }
  assert.ok(!must(build(stateFor('busy-day', { skipYes: true }))).argv.includes('--yes'), 'light scenarios never need it');
});

test('ticked report formats become one --report in canonical order', () => {
  const b = must(build(stateFor('busy-day', { reports: { html: true, md: true, json: false } })));
  assert.equal(b.argv[b.argv.indexOf('--report') + 1], 'html,md');
  const all = must(build(stateFor('busy-day', { reports: { html: true, md: true, json: true } })));
  assert.equal(all.argv[all.argv.indexOf('--report') + 1], 'html,json,md');
});

test('advanced fields, flags and list options reach the command', () => {
  const b = must(build(stateFor('busy-day', {
    advanced: { think: '500', timeout: '10s', 'expect-text': 'Add to basket\nFooter' },
    advancedFlags: { http2: true },
  })));
  assert.equal(b.options.thinkMinMs, 500);
  assert.equal(b.options.timeoutMs, 10_000);
  assert.equal(b.options.http2, true);
  assert.deepEqual(b.options.expectTexts, ['Add to basket', 'Footer']);
  const keys = advancedSpecs().map((s) => s.key);
  assert.ok(keys.includes('think') && keys.includes('http2') && keys.includes('expect-text') && keys.includes('workers'));
  for (const handled of ['urls', 'sitemap', 'users', 'report', 'yes', 'config', 'help', 'quiet', 'slo-p95']) {
    assert.ok(!keys.includes(handled), `${handled} is handled by the wizard`);
  }
});

test('state links round-trip; garbage is classified', async () => {
  const s = stateFor('busy-day', { pages: 'https://example.com/a?x=1&y=2', headers: 'X-A: b', reports: { html: true, md: false, json: true }, step: 3 });
  const hash = await encodeState(s);
  assert.match(hash, /^t=1\.[A-Za-z0-9_-]+$/);
  assert.deepEqual(await decodeState(`#${hash}`), { ok: true, state: s });
  assert.deepEqual(await decodeState(hash), { ok: true, state: s });
  assert.deepEqual(await decodeState(''), { ok: false, error: 'none' });
  assert.deepEqual(await decodeState('#other=1'), { ok: false, error: 'none' });
  assert.deepEqual(await decodeState('#t=2.abc'), { ok: false, error: 'version' });
  assert.deepEqual(await decodeState('#t=1.@@@@'), { ok: false, error: 'damaged' });
  assert.deepEqual(await decodeState('#t=1.AAAA'), { ok: false, error: 'damaged' });
});

async function craft(json) {
  const cs = new CompressionStream('deflate-raw');
  const w = cs.writable.getWriter();
  w.write(new TextEncoder().encode(json));
  w.close();
  const bytes = new Uint8Array(await new Response(cs.readable).arrayBuffer());
  return `t=1.${Buffer.from(bytes).toString('base64url')}`;
}

test('tampered links are refused, never trusted', async () => {
  const base = JSON.parse(JSON.stringify(stateFor('busy-day')));
  assert.deepEqual(await decodeState(await craft(JSON.stringify({ ...base, pages: 'a'.repeat(150_000) }))), { ok: false, error: 'too-large' });
  assert.deepEqual(await decodeState(await craft(JSON.stringify({ ...base, pages: 5 }))), { ok: false, error: 'damaged' });
  assert.deepEqual(await decodeState(await craft(JSON.stringify({ ...base, answers: { users: 5 } }))), { ok: false, error: 'damaged' });
  assert.deepEqual(await decodeState(await craft(JSON.stringify({ ...base, scenario: 'nope' }))), { ok: false, error: 'damaged' });
  assert.deepEqual(await decodeState(await craft(JSON.stringify({ ...base, step: 9 }))), { ok: false, error: 'damaged' });
  assert.deepEqual(await decodeState(await craft(JSON.stringify({ ...base, shell: 'zsh' }))), { ok: false, error: 'damaged' });
  assert.deepEqual(await decodeState(await craft(JSON.stringify({ ...base, autoInstall: 'yes' }))), { ok: false, error: 'damaged' });
  const { autoInstall: _omitted, ...older } = base;
  const old = await decodeState(await craft(JSON.stringify(older)));
  assert.equal(old.ok && old.state.autoInstall, false, 'links made before the option existed still open');
  const proto = JSON.stringify(base).replace('"answers":{', '"answers":{"__proto__":"x",');
  assert.deepEqual(await decodeState(await craft(proto)), { ok: false, error: 'damaged' });
  assert.deepEqual(await decodeState(await craft('[1,2]')), { ok: false, error: 'damaged' });
  assert.deepEqual(await decodeState(await craft('not json')), { ok: false, error: 'damaged' });
});
