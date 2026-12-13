import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { forge } from '../src/data/forge.ts';

const PAGE = 'dist/forge/agent-bundler/index.html';
const forgeHtml = () => {
  assert.ok(existsSync(PAGE), `${PAGE} missing`);
  return readFileSync(PAGE, 'utf8');
};

test('Agent Bundler page exists with one h1 "Agent Bundler" and an Agent Bundler title', () => {
  const doc = forgeHtml();
  const h1s = doc.match(/<h1[\s>]/g) ?? [];
  assert.equal(h1s.length, 1);
  const text = /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(doc)[1].replace(/<[^>]+>/g, '').trim();
  assert.equal(text, 'Agent Bundler');
  const title = /<title>([\s\S]*?)<\/title>/.exec(doc)[1];
  assert.ok(title.includes('Forge') && title.includes('Agent Bundler'), title);
  for (const id of ['composer', 'get-started', 'how-it-works']) {
    assert.ok(doc.includes(`id="${id}"`), `missing #${id}`);
  }
});

test('Agent Bundler header links back to the Forge and to the CLI on GitHub and npm, opening in a new tab', () => {
  const header = /<header class="forge-header"[\s\S]*?<\/header>/.exec(forgeHtml())?.[0] ?? '';
  const links = [...header.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map(([, attrs, body]) => ({
    href: /href="([^"]*)"/.exec(attrs)?.[1],
    attrs,
    name: /aria-label="([^"]*)"/.exec(attrs)?.[1] ?? body.replace(/<[^>]+>/g, '').trim(),
    text: body.replace(/<[^>]+>/g, '').trim(),
  }));
  for (const [href, text] of [
    ['https://github.com/ihorleleka/agent-bundler', 'GitHub'],
    ['https://www.npmjs.com/package/@ihorleleka/agent-bundler', 'npm'],
  ]) {
    const a = links.find((l) => l.href === href);
    assert.ok(a, `missing header link ${href}`);
    assert.equal(a.text, text);
    assert.match(a.attrs, /target="_blank"/);
    assert.match(a.attrs, /rel="noopener noreferrer"/);
    // the accessible name starts with the visible text and says it opens a new tab
    assert.ok(a.name.startsWith(text) && /opens in new tab/.test(a.name), a.name);
  }
  const back = links.find((l) => l.href === '/forge/');
  assert.ok(back, 'no link back to /forge/');
  assert.doesNotMatch(back.attrs, /target=/);
  assert.ok(!header.includes('Built with Agent Bundler'), 'old product strip line still there');
});

test('forge hub and Agent Bundler page are in nav, sitemap and llms.txt', () => {
  assert.ok(readFileSync('dist/index.html', 'utf8').includes('href="/forge/"'));
  const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
  assert.ok(sitemap.includes('<loc>https://ihorleleka.dev/forge/</loc>'));
  assert.ok(sitemap.includes('<loc>https://ihorleleka.dev/forge/agent-bundler/</loc>'));
  const llms = readFileSync('dist/llms.txt', 'utf8');
  assert.ok(llms.includes('(https://ihorleleka.dev/forge/)'));
  assert.ok(llms.includes('(https://ihorleleka.dev/forge/agent-bundler/)'));
  assert.ok(llms.includes('Agent Bundler'), 'llms.txt should name Agent Bundler');
});

test('sitemap URL equals the Agent Bundler canonical, and the hub canonical', () => {
  const hub = /<link rel="canonical" href="([^"]+)"/.exec(readFileSync('dist/forge/index.html', 'utf8'))[1];
  assert.equal(hub, 'https://ihorleleka.dev/forge/');
  const canonical = /<link rel="canonical" href="([^"]+)"/.exec(forgeHtml())[1];
  assert.equal(canonical, 'https://ihorleleka.dev/forge/agent-bundler/');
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

test('forge composer: install command first and primary, then share link, bundle file, plain APM files, and a Review region', () => {
  const doc = forgeHtml();
  const segs = [...doc.matchAll(/<label class="seg[^"]*"[^>]*>([\s\S]*?)<\/label>/g)].map((m) => m[1].replace(/<[^>]+>/g, '').trim());
  assert.ok(segs.includes('Bundle'), `view switch: ${segs.join(', ')}`);
  const buttons = [...doc.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)].map(([, attrs, body]) => {
    const label = /aria-label="([^"]*)"/.exec(attrs);
    return (label ? label[1] : body.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
  });
  for (const name of ['Copy install command', 'Copy share link', 'Download .agentbundle.yaml', 'Download apm.yml', 'Download .zip']) {
    assert.ok(buttons.includes(name), `missing button "${name}" in ${JSON.stringify(buttons)}`);
  }
  const at = (n) => buttons.indexOf(n);
  assert.ok(at('Copy install command') < at('Copy share link'), 'install command must come before the share link');
  assert.ok(at('Copy share link') < at('Download .agentbundle.yaml'));
  assert.ok(at('Download .agentbundle.yaml') < at('Download apm.yml') && at('Download apm.yml') < at('Download .zip'));
  const primary = [...doc.matchAll(/<button\b[^>]*class="[^"]*act--primary[^"]*"[^>]*>([\s\S]*?)<\/button>/g)].map((m) => m[1].replace(/<[^>]+>/g, '').trim());
  assert.ok(primary.includes('Copy install command'), `primary: ${JSON.stringify(primary)}`);
  assert.ok(!primary.includes('Copy share link'));
  // apm.yml and .zip are the quieter, secondary "plain APM files"
  const plain = [...doc.matchAll(/<button\b[^>]*class="[^"]*act--plain[^"]*"[^>]*>([\s\S]*?)<\/button>/g)].map((m) => m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim());
  assert.deepEqual(plain, ['Download apm.yml', 'Download .zip']);
  assert.ok(doc.includes(forge.actions.plainTitle) && doc.includes(forge.actions.plainHint), 'plain APM files label missing');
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

test('the install command has a trust-all checkbox, unchecked, with an accessible label and hint', () => {
  const doc = forgeHtml();
  const input = /<input\b[^>]*type="checkbox"[^>]*data-trust-all[^>]*>/.exec(doc)?.[0];
  assert.ok(input, 'trust checkbox missing');
  assert.doesNotMatch(input, /\schecked/);
  const id = /\sid="([^"]+)"/.exec(input)?.[1];
  assert.ok(id, 'checkbox needs an id');
  const label = new RegExp(`<label[^>]*for="${id}"[^>]*>([\\s\\S]*?)</label>`).exec(doc)?.[1];
  assert.ok(label, 'checkbox has no label');
  assert.equal(label.replace(/<[^>]+>/g, '').trim(), forge.cli.trustAll);
  assert.equal(forge.cli.trustAll, 'Trust everything (adds --trust-all)');
  const hintId = /aria-describedby="([^"]+)"/.exec(input)?.[1];
  assert.ok(hintId && textOfId(doc, hintId) === forge.cli.trustAllHint, 'hint not linked');
  assert.match(forge.cli.trustAllHint, /lifecycle/);
  // the checkbox sits with the install command, before the share-link fallback and downloads
  // (positions of rendered markup: the island props earlier in the page hold the same copy)
  const at = doc.indexOf(input);
  assert.ok(doc.indexOf(`>${forge.cli.button}</button>`) < at && at < doc.indexOf(`>${forge.actions.downloadBundle}</button>`));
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

test('forge guide teaches the CLI: every command, an OS radio group, the Actions example and docs links', () => {
  const doc = forgeHtml();
  const codes = [...doc.matchAll(/<code>([\s\S]*?)<\/code>/g)].map((m) => m[1]);
  const cli = 'npx @ihorleleka/agent-bundler@latest';
  for (const cmd of [
    'node --version',
    'git --version',
    'brew install node',
    'winget install --id OpenJS.NodeJS.LTS --exact --source winget',
    `${cli} apply &quot;&lt;link&gt;&quot;`,
    `${cli} apply ./my-setup.agentbundle.yaml`,
    `${cli} check ./my-setup.agentbundle.yaml`,
    `${cli} diff ./my-setup.agentbundle.yaml`,
    'npx -y @ihorleleka/agent-bundler@latest apply ./my-setup.agentbundle.yaml --yes --trust-all',
    `${cli} update`,
    `${cli} status`,
    `${cli} share --pin`,
  ]) {
    assert.ok(codes.includes(cmd), `no <code> holds exactly: ${cmd}`);
  }
  const group = /<div[^>]*role="radiogroup"[^>]*data-os-switch[^>]*>([\s\S]*?)<\/div>/.exec(doc);
  assert.ok(group, 'OS radio group missing');
  const labels = [...group[1].matchAll(/<label[^>]*>([\s\S]*?)<\/label>/g)].map((m) => m[1].replace(/<[^>]+>/g, '').trim());
  assert.deepEqual(labels, ['macOS', 'Linux', 'Windows']);
  assert.match(doc, /<pre[^>]*>[\s\S]*?actions\/setup-node@v4[\s\S]*?--yes --trust-all[\s\S]*?<\/pre>/);
  assert.match(doc, /<a[^>]*href="https:\/\/github\.com\/ihorleleka\/agent-bundler#readme"[^>]*rel="noopener noreferrer"/);
  assert.match(doc, /<a[^>]*href="https:\/\/microsoft\.github\.io\/apm\/"[^>]*rel="noopener noreferrer"/);
  assert.doesNotMatch(doc.replace(/<[^>]+>/g, ''), /agentcompose|coming soon/i);
});

test('forge page no longer teaches a manual APM install', () => {
  const text = forgeHtml().replace(/<[^>]+>/g, '');
  for (const old of ['brew install apm', 'aka.ms/apm', 'Microsoft.APM', 'scoop install apm', 'apm install --frozen', 'apm install --dry-run', 'Expand-Archive', 'unzip ']) {
    assert.ok(!text.includes(old), `still teaches: ${old}`);
  }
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
  assert.deepEqual(by('mac'), ['brew install node']);
  assert.deepEqual(by('windows'), ['winget install --id OpenJS.NodeJS.LTS --exact --source winget']);
  assert.deepEqual(by('linux'), []);
  const buttons = [...doc.matchAll(/<button\b[^>]*data-copy[^>]*>/g)].map((m) => m[0]);
  assert.ok(buttons.length > 10);
  for (const b of buttons) assert.match(b, /\shidden[\s>=]/);
  assert.equal(new Set(buttons.map((b) => /aria-label="([^"]*)"/.exec(b)?.[1])).size, buttons.length, 'copy buttons need distinct names');
  assert.match(doc, /<ol class="steps" role="list">/);
});

test('the composer form has a Lifecycle steps group with an Add step button, after MCP servers', () => {
  const doc = forgeHtml();
  assert.equal(forge.composer.lifecycle, 'Lifecycle steps');
  assert.equal(forge.composer.addStep, 'Add step');
  const legend = doc.indexOf(`<legend>${forge.composer.lifecycle}</legend>`);
  assert.ok(legend > 0, 'lifecycle legend missing');
  assert.ok(doc.indexOf(`<legend>${forge.composer.mcp}</legend>`) < legend, 'lifecycle group comes after MCP servers');
  const add = /<button\b[^>]*>(?:(?!<\/button>)[\s\S])*?Add step<\/button>/.exec(doc.slice(legend))?.[0];
  assert.ok(add, 'Add step button missing');
  assert.match(add, /type="button"/);
});

test('forge composer: the library selector and its actions are on the page, and no preview banner at rest', () => {
  const doc = forgeHtml();
  const c = forge.composer;
  assert.match(doc, new RegExp(`<label[^>]*>${c.libraryLabel}</label>`), 'library label');
  assert.match(doc, /<select[^>]*id="[^"]*-library"/, 'library selector');
  const buttons = [...doc.matchAll(/<button\b[^>]*>([\s\S]*?)<\/button>/g)].map((m) => m[1].replace(/<[^>]+>/g, '').trim());
  for (const name of [c.libraryNew, c.libraryRename, c.libraryDuplicate, c.libraryDelete]) {
    assert.ok(buttons.includes(name), `missing library button "${name}"`);
  }
  assert.ok(!/<div[^>]*class="[^"]*banner--preview/.test(doc), 'the preview banner only shows while previewing');
});
