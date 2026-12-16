import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { products, samples } from '../src/data/forge.ts';
import { LEGACY_REDIRECT } from '../src/scripts/forge/redirect.ts';
import { loadSamples } from '../src/scripts/forge/samples.ts';
import { assembleBundle, decodeLink } from '../agent-bundler/src/core/index.ts';

const hubHtml = () => {
  assert.ok(existsSync('dist/forge/index.html'), 'dist/forge/index.html missing');
  return readFileSync('dist/forge/index.html', 'utf8');
};

/** The sample files keyed like samples.ts's import.meta.glob (node has no Vite). */
const sampleFiles = () => {
  const dir = 'src/data/forge-samples';
  return Object.fromEntries(
    readdirSync(dir)
      .filter((f) => f.endsWith('.agentbundle.yaml'))
      .map((f) => [`../../data/forge-samples/${f}`, readFileSync(`${dir}/${f}`, 'utf8')]),
  );
};

const text = (html) => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const unescape = (s) => s.replace(/&quot;/g, '"').replace(/&#34;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

test('hub has one h1 "Forge", teleport back and the header art', () => {
  const doc = hubHtml();
  const h1s = doc.match(/<h1[\s>]/g) ?? [];
  assert.equal(h1s.length, 1);
  assert.equal(text(/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(doc)[1]), 'Forge');
  assert.ok(doc.includes('href="/#hero"'), 'teleport back missing');
  assert.match(doc, /<svg\b[^>]*class="forge-art"/);
});

test('hub lists one card per product with its links; external links open in a new tab', () => {
  const doc = hubHtml();
  const list = /<ul class="products"[^>]*>([\s\S]*?)<\/ul>\s*<\/section>/.exec(doc);
  assert.ok(list, 'product list missing');
  const cards = [...doc.matchAll(/<article class="product"[^>]*>([\s\S]*?)<\/article>/g)].map((m) => m[1]);
  assert.equal(cards.length, products.length);
  products.forEach((p, i) => {
    const card = cards[i];
    assert.match(card, /<h3[^>]*>/, `${p.name}: heading`);
    assert.equal(text(/<h3[^>]*>([\s\S]*?)<\/h3>/.exec(card)[1]), p.name);
    const links = [...card.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map(([, attrs, body]) => ({ href: /href="([^"]*)"/.exec(attrs)?.[1], attrs, body: text(body) }));
    for (const href of [p.links.github, p.links.npm].filter(Boolean)) {
      const a = links.find((l) => l.href === href);
      assert.ok(a, `${p.name}: missing ${href}`);
      assert.match(a.attrs, /target="_blank"/);
      assert.match(a.attrs, /rel="noopener noreferrer"/);
      assert.match(/aria-label="([^"]*)"/.exec(a.attrs)?.[1] ?? '', /opens in new tab/);
      assert.match(a.attrs, /class="btn/);
    }
    if (p.links.open) {
      const a = links.find((l) => l.href === p.links.open);
      assert.ok(a, `${p.name}: missing open link`);
      assert.doesNotMatch(a.attrs, /target=/);
    }
  });
  const ab = products.find((p) => p.id === 'agent-bundler');
  assert.equal(ab.links.open, '/forge/agent-bundler/');
  assert.equal(ab.links.github, 'https://github.com/ihorleleka/agent-bundler');
  assert.equal(ab.links.npm, 'https://www.npmjs.com/package/@ihorleleka/agent-bundler');
  const lt = products.find((p) => p.id === 'http-load-testing');
  assert.equal(products.indexOf(lt), 2, 'HTTP Load Testing comes after Agent Bundler and Local RAG Wiki');
  assert.equal(lt.links.open, '/forge/http-load-testing/');
  assert.ok(hubHtml().includes('href="/forge/http-load-testing/"'), 'hub card links to the page');
  const wiki = products.find((p) => p.name === 'Local RAG Wiki');
  assert.equal(wiki.links.github, 'https://github.com/ihorleleka/Local-Rag-Wiki');
  assert.equal(wiki.links.npm, 'https://www.npmjs.com/package/@ihorleleka/wiki-kit');
});

test('hub ships no composer island; its only inline script is the hashed redirect', () => {
  const doc = hubHtml();
  assert.doesNotMatch(doc, /astro-island/);
  assert.ok(doc.includes(LEGACY_REDIRECT), 'redirect script missing');
  const csp = /<meta http-equiv="content-security-policy" content="([^"]+)"/.exec(doc)[1];
  const hash = `'sha256-${createHash('sha256').update(LEGACY_REDIRECT).digest('base64')}'`;
  assert.ok(csp.includes(hash), 'redirect script not hashed in the CSP');
  // the redirect runs before the page content, and after the CSP <meta> so the policy governs it
  assert.ok(doc.indexOf(LEGACY_REDIRECT) < doc.indexOf('<header class="forge-header"'), 'redirect must come before the content');
  const meta = doc.indexOf('<meta http-equiv="content-security-policy"');
  const firstScript = doc.search(/<script(?![^>]*type="application\/ld\+json")[\s>]/i);
  assert.ok(meta >= 0 && meta < firstScript, `CSP meta at ${meta}, first script at ${firstScript}`);
  assert.ok(meta < doc.indexOf(LEGACY_REDIRECT));
  assert.match(/<noscript>([\s\S]*?)<\/noscript>/.exec(doc)?.[1] ?? '', /\/forge\/agent-bundler\//);
});

test('hub redirect script only forwards #b= fragments', () => {
  const run = (hash) => {
    const calls = [];
    const location = { hash, replace: (u) => calls.push(u) };
    new Function('location', LEGACY_REDIRECT)(location);
    return calls;
  };
  assert.deepEqual(run('#b=1.abc'), ['/forge/agent-bundler/#b=1.abc']);
  assert.deepEqual(run('#products'), []);
  assert.deepEqual(run(''), []);
});

test('loadSamples throws at build time on a sample with issues, naming it', async () => {
  const files = sampleFiles();
  const key = Object.keys(files).find((k) => k.endsWith('/wiki-superpowers.agentbundle.yaml'));
  const broken = { ...files, [key]: files[key].replace('timeoutSec: 600', 'timeoutSec: -1') };
  await assert.rejects(loadSamples(broken), /sample wiki-superpowers: /);
});

test('every sample validates', async () => {
  const loaded = await loadSamples(sampleFiles());
  assert.equal(loaded.length, samples.length);
  assert.ok(samples.length > 0);
  for (const s of loaded) assert.deepEqual(s.issues, [], `${s.sample.id}: ${s.issues.map((i) => i.message).join('; ')}`);
  const first = loaded[0];
  assert.equal(first.sample.id, 'wiki-superpowers');
  assert.deepEqual(first.summary.packages, ['ihorleleka/Local-Rag-Wiki', 'obra/superpowers']);
  assert.deepEqual(first.summary.mcp, ['wiki-manager']);
  assert.equal(first.summary.lifecycle.length, 1);
  assert.equal(first.summary.lifecycle[0], 'post-install: runs npx -y @ihorleleka/wiki-kit@latest pull . — Pull the wiki search image');
  assert.match(first.fragment, /^b=1\./);
});

test('sample card sits under the Agent Bundler card, with an open link and the install command', async () => {
  const doc = hubHtml();
  const loaded = await loadSamples(sampleFiles());
  const abCard = doc.indexOf('<article class="product" id="product-agent-bundler"');
  const section = doc.indexOf('id="quick-samples"');
  const next = doc.indexOf('<article class="product"', abCard + 1);
  assert.ok(abCard >= 0 && section > abCard, 'Quick samples must follow the Agent Bundler card');
  assert.ok(next === -1 || section < next, 'Quick samples must precede the next product card');
  assert.match(doc, /<h[34][^>]*id="quick-samples-title"[^>]*>Quick samples<\/h[34]>/);
  for (const s of loaded) {
    const card = new RegExp(`<article class="sample" id="sample-${s.sample.id}"[^>]*>([\\s\\S]*?)</article>`).exec(doc)?.[1];
    assert.ok(card, `${s.sample.id}: card missing`);
    assert.ok(text(card).includes(s.sample.title));
    assert.ok(text(card).includes(s.sample.description));
    const open = [...card.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].find(([, , body]) => text(body).startsWith('Open in Agent Bundler'));
    assert.ok(open, 'open link missing');
    assert.equal(unescape(/href="([^"]*)"/.exec(open[1])[1]), `/forge/agent-bundler/#${s.fragment}`);
    const code = unescape(/<pre[^>]*><code[^>]*>([\s\S]*?)<\/code><\/pre>/.exec(card)?.[1] ?? '');
    assert.ok(code.startsWith('npx @ihorleleka/agent-bundler@latest apply "https://ihorleleka.dev/forge/agent-bundler/#b=1.'), code);
    assert.ok(code.endsWith(`#${s.fragment}"`), code);
    for (const p of s.summary.packages) assert.ok(text(card).includes(p), `${p} not listed`);
    for (const m of s.summary.mcp) assert.ok(text(card).includes(m), `${m} not listed`);
    assert.ok(s.summary.lifecycle.length > 0);
    for (const l of s.summary.lifecycle) assert.ok(text(card).includes(l), `${l} not listed`);
    // round trip
    const d = await decodeLink(`#${s.fragment}`);
    assert.ok(d.ok);
    assert.equal(d.text, assembleBundle(s.bundle));
  }
});
