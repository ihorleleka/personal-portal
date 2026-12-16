// JS a page loads: its inline scripts plus the chunks it references, followed through their own imports,
// minus the chunks the home page already loads. Scoped per page so one island cannot inflate another's budget.
import { readFileSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';

const REF = /(?:\/_astro\/|\.\/)([A-Za-z0-9._-]+\.js)/g;

export function pageChunks(htmlPath) {
  const html = readFileSync(htmlPath, 'utf8');
  const home = readFileSync('dist/index.html', 'utf8');
  const seen = new Set();
  const queue = [...html.matchAll(/\/_astro\/([A-Za-z0-9._-]+\.js)/g)].map((m) => m[1]);
  while (queue.length) {
    const f = queue.pop();
    if (seen.has(f) || !existsSync(join('dist/_astro', f))) continue;
    seen.add(f);
    for (const m of readFileSync(join('dist/_astro', f), 'utf8').matchAll(REF)) queue.push(m[1]);
  }
  return [...seen].filter((f) => !home.includes(f)).sort();
}

export function pageJsGzipBytes(htmlPath) {
  const html = readFileSync(htmlPath, 'utf8');
  const inline = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  let total = inline.reduce((n, s) => n + gzipSync(s).length, 0);
  for (const f of pageChunks(htmlPath)) total += gzipSync(readFileSync(join('dist/_astro', f))).length;
  return total;
}
