import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { products, loadTesting, httpLoadTestingMeta } from '../src/data/forge.ts';

test('the hub lists HTTP Load Testing after Agent Bundler and Local RAG Wiki, with its three links', () => {
  const ids = products.map((p) => p.id);
  assert.deepEqual(ids, ['agent-bundler', 'local-rag-wiki', 'http-load-testing']);
  const p = products.find((x) => x.id === 'http-load-testing');
  assert.equal(p.name, 'HTTP Load Testing');
  assert.equal(p.links.open, '/forge/http-load-testing/');
  assert.equal(p.links.github, 'https://github.com/ihorleleka/http-load-testing');
  assert.equal(p.links.npm, 'https://www.npmjs.com/package/@ihorleleka/http-load-testing');
});

test('page copy says nothing is sent from the page and to test only permitted sites', () => {
  assert.equal(loadTesting.title, 'HTTP Load Testing');
  assert.match(loadTesting.lead, /nothing is sent from this page/i);
  assert.match(loadTesting.lead, /only test (web)?sites you own or have permission to test/i);
  assert.match(loadTesting.product.github.href, /github\.com\/ihorleleka\/http-load-testing$/);
  assert.match(loadTesting.product.npm.aria, /\(opens in new tab\)$/);
  assert.match(loadTesting.product.github.aria, /\(opens in new tab\)$/);
});

test('meta: title names the Forge and the tool; description fits a search snippet', () => {
  assert.match(httpLoadTestingMeta.title, /HTTP Load Testing/);
  assert.match(httpLoadTestingMeta.title, /Forge/);
  assert.ok(httpLoadTestingMeta.description.length <= 160, `${httpLoadTestingMeta.description.length} chars`);
});

test('llms.txt and the sitemap source list the page', () => {
  // meta.ts imports '../data/forge' extensionlessly (Vite resolves it, node cannot), so check its source; the built llms.txt is covered in site.test.mjs.
  assert.match(readFileSync('src/seo/meta.ts', 'utf8'), /\$\{httpLoadTestingMeta\.title\}\]\(\$\{SITE_URL\}forge\/http-load-testing\/\)/);
  assert.match(readFileSync('src/pages/sitemap.xml.ts', 'utf8'), /forge\/http-load-testing\//);
});

test('no private host name leaks into the copy', () => {
  assert.doesNotMatch(readFileSync('src/data/forge.ts', 'utf8'), /azurewebsites/i);
});
