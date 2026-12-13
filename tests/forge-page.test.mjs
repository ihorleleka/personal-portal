import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { forge } from '../src/data/forge.ts';

const forgeHtml = () => {
  assert.ok(existsSync('dist/forge/index.html'), 'dist/forge/index.html missing');
  return readFileSync('dist/forge/index.html', 'utf8');
};

test('forge page exists with one h1 "Agent Bundler"', () => {
  const doc = forgeHtml();
  const h1s = doc.match(/<h1[\s>]/g) ?? [];
  assert.equal(h1s.length, 1);
  const text = /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(doc)[1].replace(/<[^>]+>/g, '');
  assert.ok(text.includes('Agent Bundler'), text);
  const title = /<title>([\s\S]*?)<\/title>/.exec(doc)[1];
  assert.ok(title.includes('Agent Bundler'), title);
  for (const id of ['composer', 'get-started', 'how-it-works']) {
    assert.ok(doc.includes(`id="${id}"`), `missing #${id}`);
  }
});

test('forge is in nav, sitemap and llms.txt', () => {
  assert.ok(readFileSync('dist/index.html', 'utf8').includes('href="/forge/"'));
  assert.ok(readFileSync('dist/sitemap.xml', 'utf8').includes('<loc>https://ihorleleka.dev/forge/</loc>'));
  assert.ok(readFileSync('dist/llms.txt', 'utf8').includes('https://ihorleleka.dev/forge/'));
});

test('sitemap URL equals the forge canonical', () => {
  const canonical = /<link rel="canonical" href="([^"]+)"/.exec(forgeHtml())[1];
  assert.equal(canonical, 'https://ihorleleka.dev/forge/');
  assert.ok(readFileSync('dist/sitemap.xml', 'utf8').includes(`<loc>${canonical}</loc>`));
});

test('forge has teleport back and no-JS note', () => {
  const doc = forgeHtml();
  assert.ok(doc.includes('href="/#hero"'));
  const noscript = /<noscript>([\s\S]*?)<\/noscript>/.exec(doc);
  assert.ok(noscript, 'noscript missing');
  assert.match(noscript[1], /needs JavaScript/i);
});

/** Visible text of the element with this id (enough for simple server-rendered markup). */
const textOfId = (doc, id) => {
  const m = new RegExp(`<(\\w+)[^>]*\\sid="${id}"[^>]*>([\\s\\S]*?)</\\1>`).exec(doc);
  return m ? m[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim() : undefined;
};

test('forge composer has a Bundle view, share and download buttons, and a Review region', () => {
  const doc = forgeHtml();
  const segs = [...doc.matchAll(/<label class="seg[^"]*"[^>]*>([\s\S]*?)<\/label>/g)].map((m) => m[1].replace(/<[^>]+>/g, '').trim());
  assert.ok(segs.includes('Bundle'), `view switch: ${segs.join(', ')}`);
  const buttons = [...doc.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)].map(([, attrs, body]) => {
    const label = /aria-label="([^"]*)"/.exec(attrs);
    return (label ? label[1] : body.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
  });
  for (const name of ['Copy share link', 'Download apm.yml', 'Download .zip', 'Download .agentbundle.yaml']) {
    assert.ok(buttons.includes(name), `missing button "${name}" in ${JSON.stringify(buttons)}`);
  }
  const names = [...doc.matchAll(/<\w+\b[^>]*role="region"[^>]*>/g)].map(
    ([tag]) => /aria-label="([^"]*)"/.exec(tag)?.[1] ?? textOfId(doc, /aria-labelledby="([^"]*)"/.exec(tag)?.[1]),
  );
  assert.ok(names.includes('Review'), `regions: ${JSON.stringify(names)}`);
});

test('forge page has the CLI install section with its heading', () => {
  const doc = forgeHtml();
  assert.ok(doc.includes(forge.cli.title), 'cli heading missing');
  assert.ok(doc.includes(forge.cli.note), 'cli note missing');
  assert.ok(doc.includes(forge.cli.button), 'cli copy button missing');
});

test('forge JS budget', () => {
  const doc = forgeHtml();
  const home = readFileSync('dist/index.html', 'utf8');
  const inline = [...doc.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  let total = inline.reduce((n, s) => n + gzipSync(s).length, 0);
  for (const f of readdirSync('dist/_astro').filter((f) => f.endsWith('.js'))) {
    if (home.includes(f)) continue;
    total += gzipSync(readFileSync(join('dist/_astro', f))).length;
  }
  assert.ok(total <= 250 * 1024, `forge JS ${total} bytes gzip`);
});

test('forge guide has every command, an OS radio group, an example apm.yml and docs link', () => {
  const doc = forgeHtml();
  const text = doc.replace(/<[^>]+>/g, '');
  for (const cmd of [
    'brew install apm',
    'curl -sSL https://aka.ms/apm-unix | sh',
    'winget install --id Microsoft.APM --exact --source winget',
    'irm https://aka.ms/apm-windows | iex',
    'scoop install apm',
    'apm --version',
    'apm install --dry-run',
    'apm install',
    'apm install --frozen',
    'apm install --update',
    'unzip',
    'Expand-Archive',
    'apm approve',
  ]) {
    assert.ok(text.includes(cmd), `missing command: ${cmd}`);
  }
  const group = /<div[^>]*role="radiogroup"[^>]*data-os-switch[^>]*>([\s\S]*?)<\/div>/.exec(doc);
  assert.ok(group, 'OS radio group missing');
  const labels = [...group[1].matchAll(/<label[^>]*>([\s\S]*?)<\/label>/g)].map((m) => m[1].replace(/<[^>]+>/g, '').trim());
  assert.deepEqual(labels, ['macOS', 'Linux', 'Windows']);
  assert.match(doc, /<pre[^>]*>[\s\S]*?dependencies:[\s\S]*?<\/pre>/);
  assert.match(doc, /<a[^>]*href="https:\/\/microsoft\.github\.io\/apm\/"[^>]*rel="noopener noreferrer"/);
  assert.doesNotMatch(text, /agentcompose|coming soon/i);
});

test('forge guide without JS: commands sit under the right OS, copy buttons hidden', () => {
  const doc = forgeHtml();
  const variants = [...doc.matchAll(/<div class="os-variant" data-os="(\w+)">([\s\S]*?)(?=<div class="os-variant"|<div class="cmd-block"|<\/li>)/g)].map((m) => ({
    os: m[1],
    tag: /<p class="os-tag">([^<]*)<\/p>/.exec(m[2])?.[1],
    cmds: [...m[2].matchAll(/<code>([\s\S]*?)<\/code>/g)].map((c) => c[1]),
  }));
  const labels = { mac: 'macOS', linux: 'Linux', windows: 'Windows' };
  for (const v of variants) assert.equal(v.tag, labels[v.os], `variant ${v.os} unlabelled`);
  const by = (os) => variants.filter((v) => v.os === os).flatMap((v) => v.cmds);
  assert.ok(by('mac').includes('brew install apm'));
  assert.ok(!by('linux').includes('brew install apm') && !by('windows').includes('brew install apm'));
  assert.ok(by('windows').includes('winget install --id Microsoft.APM --exact --source winget'));
  assert.ok(!by('mac').some((c) => c.startsWith('winget')) && !by('linux').some((c) => c.startsWith('winget')));
  assert.ok(by('windows').some((c) => c.startsWith('Expand-Archive')) && by('mac').some((c) => c.startsWith('unzip')));
  // whole commands, not substrings
  const all = [...doc.matchAll(/<code>([\s\S]*?)<\/code>/g)].map((m) => m[1]);
  for (const c of ['apm install', 'apm install --dry-run', 'apm install --frozen', 'apm install --update', 'apm --version']) {
    assert.ok(all.includes(c), `no <code> holds exactly: ${c}`);
  }
  for (const c of all.filter((c) => /^(unzip|Expand-Archive)/.test(c))) assert.ok(!c.includes('<bundle-name>') && !c.includes('&lt;'), c);
  const buttons = [...doc.matchAll(/<button\b[^>]*data-copy[^>]*>/g)].map((m) => m[0]);
  assert.ok(buttons.length > 10);
  for (const b of buttons) assert.match(b, /\shidden[\s>=]/);
  assert.equal(new Set(buttons.map((b) => /aria-label="([^"]*)"/.exec(b)?.[1])).size >= 10, true, 'copy buttons need distinct names');
  assert.match(doc, /<ol class="steps" role="list">/);
  assert.ok(doc.includes('microsoft/apm-sample-package#v1.0.0'));
});
