import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { parseArgs } from '@http-load-testing/core';
import { loadTesting } from '../src/data/forge.ts';
import { pageChunks, pageJsGzipBytes } from './helpers/budget.mjs';

const PAGE = 'dist/forge/http-load-testing/index.html';
const pageHtml = () => {
  assert.ok(existsSync(PAGE), `${PAGE} missing`);
  return readFileSync(PAGE, 'utf8');
};
const plain = (html) => html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const unescape = (s) => s.replace(/&quot;/g, '"').replace(/&#34;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

test('page has one h1 "HTTP Load Testing", a Forge title and the section ids', () => {
  const doc = pageHtml();
  assert.equal((doc.match(/<h1[\s>]/g) ?? []).length, 1);
  assert.equal(/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(doc)[1].replace(/<[^>]+>/g, '').trim(), 'HTTP Load Testing');
  const title = /<title>([\s\S]*?)<\/title>/.exec(doc)[1];
  assert.ok(title.includes('Forge') && title.includes('HTTP Load Testing'), title);
  for (const id of ['wizard', 'requirements', 'scenarios', 'reports', 'safety']) assert.ok(doc.includes(`id="${id}"`), `missing #${id}`);
  assert.equal(/<link rel="canonical" href="([^"]+)"/.exec(doc)[1], 'https://ihorleleka.dev/forge/http-load-testing/');
});

test('header links back to the Forge, and to GitHub and npm in a new tab', () => {
  const header = /<header class="forge-header"[\s\S]*?<\/header>/.exec(pageHtml())?.[0] ?? '';
  const links = [...header.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map(([, attrs, body]) => ({
    href: /href="([^"]*)"/.exec(attrs)?.[1], attrs, text: body.replace(/<[^>]+>/g, '').trim(), name: /aria-label="([^"]*)"/.exec(attrs)?.[1],
  }));
  for (const [href, text] of [['https://github.com/ihorleleka/http-load-testing', 'GitHub'], ['https://www.npmjs.com/package/@ihorleleka/http-load-testing', 'npm']]) {
    const a = links.find((l) => l.href === href);
    assert.ok(a, `missing ${href}`);
    assert.equal(a.text, text);
    assert.match(a.attrs, /target="_blank"/);
    assert.match(a.attrs, /rel="noopener noreferrer"/);
    assert.ok(a.name?.startsWith(text) && /\(opens in new tab\)$/.test(a.name), a.name);
  }
  const back = links.find((l) => l.href === '/forge/');
  assert.ok(back);
  assert.doesNotMatch(back.attrs, /target=/);
});

test('without JavaScript: a noscript note, a disabled fieldset, and the guide stays readable', () => {
  const doc = pageHtml();
  assert.match(doc, /<noscript>[\s\S]*JavaScript[\s\S]*<\/noscript>/);
  assert.match(doc, /<fieldset[^>]*class="[^"]*\bwizard\b[^"]*"[^>]*\bdisabled\b/);
  assert.ok(plain(doc).includes('npx @ihorleleka/http-load-testing@latest'), 'guide commands are in the HTML');
});

test('CSP meta comes before the first executable script; no remote resources', () => {
  const doc = pageHtml();
  const csp = doc.search(/<meta[^>]*http-equiv="content-security-policy"/i);
  assert.ok(csp >= 0, 'no CSP meta');
  const script = doc.search(/<script\b(?![^>]*type="application\/ld\+json")/i);
  assert.ok(script < 0 || csp < script, 'CSP must precede scripts');
  const remote = [...doc.matchAll(/\s(?:src|href)="(https?:\/\/[^"]+)"/g)].map((m) => m[1]);
  const allowed = new Set([
    'https://github.com/ihorleleka/http-load-testing', 'https://www.npmjs.com/package/@ihorleleka/http-load-testing',
    'https://ihorleleka.dev/forge/http-load-testing/', 'https://github.com/ihorleleka', 'https://www.linkedin.com/in/ihorleleka',
  ]);
  for (const url of remote) assert.ok(allowed.has(url) || /^https:\/\/ihorleleka\.dev\//.test(url) || /nodejs\.org/.test(url), `remote ${url}`);
});

test('every guide command parses with the CLI parser', () => {
  const doc = pageHtml();
  const codes = [...doc.matchAll(/<code>([\s\S]*?)<\/code>/g)].map((m) => unescape(m[1]));
  const cli = codes.filter((c) => c.startsWith('npx @ihorleleka/http-load-testing@latest'));
  assert.ok(cli.length >= 4, `only ${cli.length} CLI examples`);
  for (const c of cli) {
    // the examples are single-line and simple enough to split on spaces
    const argv = c.replace('npx @ihorleleka/http-load-testing@latest ', '').split(' ');
    assert.doesNotThrow(() => parseArgs(argv), c);
  }
});

test('the copy says nothing is sent from the page and to test only permitted sites; no private host leaks', () => {
  const text = plain(pageHtml());
  assert.match(text, /[Nn]othing is sent from this page/);
  assert.match(text, /only test (web)?sites you own or have permission to test/i);
  assert.doesNotMatch(pageHtml(), /azurewebsites/i);
});

test('plain-words copy: scenario cards and step titles contain no flag names', () => {
  for (const sc of loadTesting.builder.scenarios) for (const t of [sc.tag, sc.title, sc.text]) assert.ok(!t.includes('--'), t);
  for (const st of loadTesting.builder.steps) assert.ok(!st.title.includes('--'), st.title);
  for (const t of [loadTesting.builder.q1, loadTesting.builder.q2, loadTesting.builder.q3, loadTesting.builder.q4]) assert.ok(!t.includes('--'), t);
  const doc = pageHtml();
  for (const sc of loadTesting.builder.scenarios) assert.ok(doc.includes('role="radio"'), 'scenario radios render on the server');
  void doc;
});

test('the scenario cards are a radio group of six', () => {
  const doc = pageHtml();
  assert.match(doc, /role="radiogroup"/);
  assert.equal((doc.match(/role="radio"/g) ?? []).length, 6);
});

test('JS budget: this page only, and the two Forge pages load different chunks', () => {
  const ab = pageChunks('dist/forge/agent-bundler/index.html');
  const lt = pageChunks(PAGE);
  assert.ok(ab.length > 0 && lt.length > 0, 'each page loads some chunks of its own');
  assert.notDeepEqual(ab, lt);
  assert.ok(!lt.some((f) => f.startsWith('Composer.')), 'the wizard does not load the composer');
  const total = pageJsGzipBytes(PAGE);
  assert.ok(total <= 80 * 1024, `wizard JS ${total} bytes gzip`);
});
