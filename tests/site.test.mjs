import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

const html = readFileSync('dist/index.html', 'utf8');

const repos = [
  'IL.UmbracoSearch',
  'IL.AttributeBasedDI',
  'IL.VirtualViews',
  'IL.RulesBasedOutputCache',
].map((name) => `https://github.com/ihorleleka/${name}`);

function allCss() {
  const inline = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]);
  return [...cssFiles('dist').map((f) => readFileSync(f, 'utf8')), ...inline].join('\n');
}

function cssFiles(dir) {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return cssFiles(path);
    return path.endsWith('.css') ? [path] : [];
  });
}

test('has social links', () => {
  assert.ok(html.includes('href="https://github.com/ihorleleka"'));
  assert.ok(html.includes('href="https://www.linkedin.com/in/ihorleleka"'));
});

test('links every public project', () => {
  for (const repo of repos) {
    assert.ok(html.includes(`href="${repo}"`), `missing ${repo}`);
  }
});

test('never links private repo', () => {
  assert.doesNotMatch(html, /github\.com\/ihorleleka\/IL(?![\w.-])/);
});

// Built pages that must pass the leak / third-party checks.
function pages() {
  assert.ok(existsSync('dist/404.html'), 'dist/404.html missing');
  return [
    ['index.html', html],
    ['404.html', readFileSync('dist/404.html', 'utf8')],
    ['forge/index.html', readFileSync('dist/forge/index.html', 'utf8')],
    ['forge/agent-bundler/index.html', readFileSync('dist/forge/agent-bundler/index.html', 'utf8')],
    ['forge/http-load-testing/index.html', readFileSync('dist/forge/http-load-testing/index.html', 'utf8')],
  ];
}

function eachPage(fn) {
  for (const [name, doc] of pages()) {
    try {
      fn(doc);
    } catch (err) {
      err.message = `[${name}] ${err.message}`;
      throw err;
    }
  }
}

test('no leaks', () => [...pages().map(([, doc]) => doc), readFileSync('dist/llms.txt', 'utf8')].forEach((doc) => {
  assert.doesNotMatch(doc, /@gmail/i);
  assert.doesNotMatch(doc, /mailto:/i);
  assert.doesNotMatch(doc, /tel:/i);
  assert.doesNotMatch(doc, /\+44/);
  assert.doesNotMatch(doc, /visa|relocat/i);
  assert.doesNotMatch(doc, /coming soon/i);
  assert.doesNotMatch(doc, /IL\.Search</);
  assert.doesNotMatch(doc, /Novicell|KMD|EPAM|ASOS/);
}));

test('no third-party resources', () => eachPage((doc) => {
  assert.doesNotMatch(doc, /<script[^>]*\ssrc="http/i);
  assert.doesNotMatch(doc, /<link(?=[^>]*rel="(?:stylesheet|preload)")[^>]*href="http/i);
  assert.doesNotMatch(doc, /<link(?=[^>]*href="http)[^>]*rel="(?:stylesheet|preload)"/i);
  assert.doesNotMatch(doc, /<img[^>]*\ssrc="http/i);
  assert.doesNotMatch(doc, /<iframe/i);
  // Any non-<a> element loading/pointing at an absolute or protocol-relative URL.
  // Allowed: the canonical link to our own origin and rel="me" identity links
  // (metadata only, never fetched).
  for (const [tag] of doc.matchAll(/<(?!a[\s>])[a-z][^>]*>/gi)) {
    if (!/\s(?:src|href|srcset)=["']?\s*(?:https?:)?\/\//i.test(tag)) continue;
    const ownCanonical = /^<link\s[^>]*rel="canonical"[^>]*href="https:\/\/ihorleleka\.dev\//.test(tag);
    const identity = /^<link\s[^>]*rel="me"[^>]*href="https:\/\/(?:github\.com|www\.linkedin\.com\/in)\/ihorleleka"/.test(tag);
    assert.ok(ownCanonical || identity, `third-party reference on non-anchor element: ${tag}`);
  }
  for (const [, css] of doc.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)) {
    assert.doesNotMatch(css, /@import/i, 'inline <style> must not @import');
    assert.doesNotMatch(css, /url\(\s*["']?(?:https?:)?\/\//i, 'inline <style> must not load remote url()');
  }
  for (const file of cssFiles('dist')) {
    assert.doesNotMatch(readFileSync(file, 'utf8'), /url\(\s*["']?(?:https?:)?\/\//i, file);
    assert.doesNotMatch(readFileSync(file, 'utf8'), /@import/i, file);
  }
}));

test('head is complete', () => {
  assert.match(html, /<html lang="en"/);
  assert.match(html, /<title>[^<]*Ihor Leleka[^<]*<\/title>/);
  assert.match(html, /<meta name="description"/);
  assert.match(html, /<meta name="color-scheme" content="dark"/);
  assert.match(html, /<link rel="canonical" href="https:\/\/ihorleleka\.dev\/"/);
  assert.match(html, /<link rel="icon"/);
});

const meta = (attr, key) =>
  new RegExp(`<meta ${attr}="${key.replace(/[.:]/g, '\\$&')}" content="([^"]*)"`).exec(html)?.[1];

test('social cards: Open Graph and Twitter', () => {
  for (const key of ['og:title', 'og:description', 'og:url', 'og:site_name', 'og:image', 'og:image:alt']) {
    assert.ok(meta('property', key), `missing ${key}`);
  }
  assert.equal(meta('property', 'og:type'), 'profile');
  assert.equal(meta('property', 'og:image'), 'https://ihorleleka.dev/og.png', 'og:image must be absolute');
  assert.equal(meta('property', 'og:image:width'), '1200');
  assert.equal(meta('property', 'og:image:height'), '630');
  assert.equal(meta('name', 'twitter:card'), 'summary_large_image');
  assert.equal(meta('name', 'twitter:image'), meta('property', 'og:image'));
  assert.match(meta('name', 'robots') ?? '', /^index, follow/);
  const title = /<title>([^<]*)<\/title>/.exec(html)[1];
  assert.ok(title.length <= 60, `title too long for search results (${title.length})`);
  const description = meta('name', 'description');
  assert.ok(description.length >= 70 && description.length <= 160, `description length ${description.length}`);
});

test('og.png is a 1200x630 PNG', () => {
  const png = readFileSync('dist/og.png');
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 630);
});

test('structured data describes the person and the projects', () => {
  const m = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html);
  assert.ok(m, 'JSON-LD missing');
  const graph = JSON.parse(m[1])['@graph'];
  const person = graph.find((n) => n['@type'] === 'Person');
  assert.equal(person.name, 'Ihor Leleka');
  assert.equal(person.jobTitle, 'Solutions Architect');
  assert.equal(person.image.url, 'https://ihorleleka.dev/avatar.png');
  assert.ok(existsSync('dist/avatar.png'), 'avatar.png missing');
  assert.deepEqual(person.sameAs, ['https://github.com/ihorleleka', 'https://www.linkedin.com/in/ihorleleka']);
  assert.ok(graph.some((n) => n['@type'] === 'ProfilePage' && n.mainEntity['@id'] === person['@id']));
  const code = graph.filter((n) => n['@type'] === 'SoftwareSourceCode').map((n) => n.codeRepository);
  assert.deepEqual(code.sort(), [...repos].sort());
});

test('crawler files: robots, sitemap, llms.txt, manifest, icons', () => {
  const robots = readFileSync('dist/robots.txt', 'utf8');
  assert.match(robots, /^User-agent: \*\nAllow: \//);
  assert.match(robots, /^Sitemap: https:\/\/ihorleleka\.dev\/sitemap\.xml$/m);
  const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
  assert.match(sitemap, /<loc>https:\/\/ihorleleka\.dev\/<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/ihorleleka\.dev\/forge\/<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/ihorleleka\.dev\/forge\/agent-bundler\/<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/ihorleleka\.dev\/forge\/http-load-testing\/<\/loc>/);
  assert.doesNotMatch(sitemap, /404/);
  const llms = readFileSync('dist/llms.txt', 'utf8');
  assert.match(llms, /^# Ihor Leleka\n\n> /);
  for (const repo of repos) assert.ok(llms.includes(repo), `llms.txt missing ${repo}`);
  for (const url of ['https://ihorleleka.dev/forge/)', 'https://ihorleleka.dev/forge/agent-bundler/)', 'https://ihorleleka.dev/forge/http-load-testing/)']) assert.ok(llms.includes(url), `llms.txt missing ${url}`);
  const manifest = JSON.parse(readFileSync('dist/site.webmanifest', 'utf8'));
  for (const icon of manifest.icons) assert.ok(existsSync(join('dist', icon.src)), `missing ${icon.src}`);
  assert.ok(existsSync('dist/apple-touch-icon.png'));
  for (const href of ['/site.webmanifest', '/apple-touch-icon.png', '/llms.txt', '/sitemap.xml']) {
    assert.ok(html.includes(`href="${href}"`), `head does not link ${href}`);
  }
});

test('404 stays out of the index and the social graph of the home page', () => {
  const nf = readFileSync('dist/404.html', 'utf8');
  assert.match(nf, /<meta name="robots" content="noindex"/);
  assert.doesNotMatch(nf, /application\/ld\+json/);
});

test('skip link and landmarks', () => {
  assert.match(html, /<a[^>]*href="#main"/);
  assert.match(html, /<main[^>]*id="main"/);
  assert.match(html, /<nav/);
  assert.match(html, /<footer/);
});

test('nav targets exist', () => {
  const hrefs = [...html.matchAll(/<nav[\s\S]*?<\/nav>/g)]
    .flatMap((m) => [...m[0].matchAll(/href="(\/#[^"]+)"/g)].map((x) => x[1]));
  assert.ok(hrefs.length >= 3, 'nav should link to sections with root-relative /#anchors');
  for (const href of hrefs) {
    assert.ok(html.includes(`id="${href.slice(2)}"`), `missing target ${href}`);
  }
});

function channel(c) {
  const v = c / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}
function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel(n >> 16) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test('contrast AA', () => {
  const css = readFileSync('src/styles/tokens.css', 'utf8');
  const token = (name) => {
    const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})\\b`));
    assert.ok(m, `token --${name} missing or not a 6-digit hex`);
    return m[1];
  };
  const c = Object.fromEntries(['bg', 'panel', 'text', 'muted', 'green'].map((n) => [n, token(n)]));
  const pairs = [['text', 'bg'], ['text', 'panel'], ['muted', 'bg'], ['muted', 'panel'], ['green', 'bg']];
  for (const [fg, bg] of pairs) {
    const ratio = contrast(c[fg], c[bg]);
    assert.ok(ratio >= 4.5, `${fg}/${bg} contrast ${ratio.toFixed(2)} < 4.5`);
  }
});

test('reduced motion and focus', () => {
  const css = allCss();
  const reduce = allMediaBodies(css, 'prefers-reduced-motion:\\s*reduce');
  assert.ok(reduce, 'missing @media (prefers-reduced-motion: reduce) block');
  assert.match(reduce, /animation:\s*none/, 'reduce block must disable animation');
  assert.match(reduce, /\*[^{}]*\{[^}]*animation:\s*none/, 'reduce block must disable animation on every element');
  assert.match(css, /:focus-visible\s*\{[^}]*outline:/, ':focus-visible rule must set an outline');
});

function section(id) {
  const m = new RegExp(`<section[^>]*\\sid="${id}"[^>]*>[\\s\\S]*?</section>`).exec(html);
  assert.ok(m, `missing <section id="${id}">`);
  return m[0];
}

test('hero works without JS', () => {
  const start = html.indexOf('<h1');
  assert.ok(start >= 0, 'missing <h1>');
  const end = html.indexOf('</section>', start);
  const hero = html.slice(start, end);
  assert.match(hero, /Ihor Leleka/);
  assert.ok(
    hero.includes('I build agentic systems and distributed platforms hands-on, and I stay with every one until it runs reliably in production.'),
    'tagline missing from static hero HTML',
  );
  assert.match(html, /&gt; booting ihor\.exe \.\.\. OK/, 'boot lines must be in static HTML');
});

test('typing effect is gated on reduced motion', () => {
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].map(([, attrs, body]) => {
    const src = /\ssrc="([^"]+)"/.exec(attrs);
    return src ? readFileSync(join('dist', src[1]), 'utf8') : body;
  });
  assert.ok(
    scripts.some((s) => /prefers-reduced-motion:\s*reduce/.test(s)),
    'typing script must check prefers-reduced-motion',
  );
});

test('generalist message', () => {
  const about = section('about');
  assert.match(about, /every (layer|phase)/i);
  assert.match(about, /discovery/i);
  assert.match(about, /production/i);
});

test('the UK work base leads and Valencia reads as temporary', () => {
  const about = section('about');
  assert.match(about, /<dt[^>]*>Works for<\/dt>\s*<dd[^>]*>UK-based teams<\/dd>/);
  assert.match(about, /<dt[^>]*>Working from<\/dt>\s*<dd[^>]*>Valencia, Spain \(for now\)<\/dd>/);
  assert.doesNotMatch(about, /Home base/);
  assert.doesNotMatch(html, /homeLocation/);
  assert.match(readFileSync(join('dist', 'llms.txt'), 'utf8'), /Works for UK-based teams, currently from Valencia, Spain\./);
});

test('player card shows the four working traits and the hands-on message', () => {
  const about = section('about');
  for (const t of ['Pragmatic', 'Hard-working', 'Curious', 'Fast-moving']) {
    assert.match(about, new RegExp(`<dt[^>]*>${t}</dt>`), `trait ${t} missing`);
  }
  assert.match(about, /hands-off/i);
  assert.match(readFileSync(join('dist', 'llms.txt'), 'utf8'), /## How I work\n\n- Pragmatic:/);
});

test('SDLC coverage is a skill, not a separate location', () => {
  const skills = section('skills');
  const names = ['Discovery', 'Architecture &amp; design', 'Build', 'Testing', 'Release', 'Operations'];
  const idx = names.map((n) => {
    const i = skills.indexOf(`>${n}<`);
    assert.ok(i >= 0, `delivery skill ${n} missing`);
    return i;
  });
  for (let i = 1; i < idx.length; i++) assert.ok(idx[i] > idx[i - 1], `${names[i]} out of order`);
  assert.doesNotMatch(html, /id="stages"/, 'stages is no longer its own location');
});

test('professional tone', () => {
  assert.doesNotMatch(html, /would rather be doing something else|don.t much care|boring bits/i);
});

test('skills rendered', () => {
  const skills = section('skills');
  for (const s of ['C#', '.NET', 'Azure', 'Astro', 'MCP']) assert.ok(skills.includes(s), `missing ${s}`);
  assert.ok(skills.indexOf('Agentic Systems') >= 0);
  assert.ok(skills.indexOf('Agentic Systems') < skills.indexOf('Delivery'), 'Agentic Systems must come before Delivery');
  assert.doesNotMatch(skills, />Search</, 'search is a skill inside other groups, not its own shop');
  assert.doesNotMatch(skills, /<progress|role="progressbar"|\d+\s*%/, 'no percentage bars');
});

test('exactly one h1 and labelled sections', () => {
  assert.equal((html.match(/<h1[\s>]/g) ?? []).length, 1);
  const sections = [...html.matchAll(/<section\b[^>]*>[\s\S]*?<\/section>/g)].map((m) => m[0]);
  assert.ok(sections.length >= 5, 'expected hero, about, skills, built, links');
  for (const s of sections) {
    const labelled = /^<section[^>]*\saria-labelledby="([^"]+)"/.exec(s);
    if (labelled) {
      assert.ok(html.includes(`id="${labelled[1]}"`), `aria-labelledby target ${labelled[1]} missing`);
    } else {
      assert.match(s, /<h[1-6][\s>]/, 'section needs aria-labelledby or a heading');
    }
  }
});

test('section order', () => {
  const ids = ['about', 'skills', 'built'].map((id) => html.indexOf(`id="${id}"`));
  assert.ok(html.indexOf('<h1') < ids[0]);
  for (let i = 1; i < ids.length; i++) assert.ok(ids[i] > ids[i - 1]);
});

test('external links are safe', () => {
  const anchors = [...html.matchAll(/<a\b[^>]*>/g)].map((m) => m[0]);
  const blank = anchors.filter((a) => /\starget="_blank"/.test(a));
  assert.ok(blank.length >= 2 + repos.length, 'expected hero + project links to open in new tab');
  for (const a of blank) assert.match(a, /\srel="[^"]*\bnoopener\b[^"]*"/, a);
});

test('cartridges show repo and NuGet links', () => {
  const built = section('built');
  assert.equal((built.match(/https:\/\/www\.nuget\.org\/packages\/IL\./g) ?? []).length, 4);
  assert.ok(built.includes('href="https://github.com/ihorleleka/IL.UmbracoSearch"'));
});
test('brand link accessible name starts with its visible text', () => {
  const m = /<a[^>]*class="brand"[^>]*>/.exec(html);
  assert.ok(m, 'brand link missing');
  assert.match(m[0], /aria-label="IL\b/, 'aria-label must begin with visible text "IL"');
});

test('no invented branding', () => {
  assert.doesNotMatch(html, /IL Soft/i);
});

// --- Visual regression guards (CSS facts that screenshots verified) ---

function stripMedia(css) {
  let out = '';
  let i = 0;
  while (i < css.length) {
    const at = css.indexOf('@media', i);
    if (at < 0) {
      out += css.slice(i);
      break;
    }
    out += css.slice(i, at);
    let j = css.indexOf('{', at);
    let depth = 1;
    for (j += 1; j < css.length && depth > 0; j++) {
      if (css[j] === '{') depth++;
      else if (css[j] === '}') depth--;
    }
    i = j;
  }
  return out;
}

// Every @media block whose query matches `query`, bodies concatenated (bundlers emit several).
function allMediaBodies(css, query) {
  const re = new RegExp('@media[^{]*(?:' + query + ')[^{]*\\{', 'g');
  let out = '';
  for (let m; (m = re.exec(css)); ) {
    let depth = 1;
    let i = m.index + m[0].length;
    const start = i;
    for (; i < css.length && depth > 0; i++) {
      if (css[i] === '{') depth++;
      else if (css[i] === '}') depth--;
    }
    out += css.slice(start, i - 1);
  }
  return out;
}

function rules(css) {
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({
    selectors: selector.split(',').map((s) => s.trim()),
    body,
  }));
}

test('no font-size below 0.6rem (9.6px)', () => {
  const css = allCss();
  const sizes = [...css.matchAll(/font-size\s*:\s*([^;}]+)/g)];
  assert.ok(sizes.length > 10, 'expected to find font-size declarations');
  for (const [, value] of sizes) {
    for (const [, num, unit] of value.matchAll(/(\d*\.?\d+)(rem|px)\b/g)) {
      const px = unit === 'rem' ? parseFloat(num) * 16 : parseFloat(num);
      assert.ok(px >= 9.6, `font-size: ${value.trim()} contains ${num}${unit}, below 0.6rem`);
    }
  }
});

test('body does not hide horizontal overflow', () => {
  for (const { selectors, body } of rules(allCss())) {
    if (!selectors.some((s) => /^body$/.test(s))) continue;
    assert.doesNotMatch(body, /overflow(?:-x)?\s*:\s*(?:hidden|clip)/, 'body must not set overflow-x: hidden (it masks real overflow)');
  }
});

test('header is sticky only from 48rem up', () => {
  const css = allCss();
  const isHeader = (s) => /(^|[\s>])\.site-header$/.test(s) || s === 'header';
  const sticky = (rs) => rs.filter((r) => r.selectors.some(isHeader) && /position\s*:\s*sticky/.test(r.body));
  assert.equal(sticky(rules(stripMedia(css))).length, 0, '.site-header must not be sticky at top level (narrow phones)');
  const wide = allMediaBodies(css, 'min-width:\\s*48rem|width\\s*>=\\s*48rem');
  assert.ok(wide, 'missing @media (min-width: 48rem) block');
  assert.equal(sticky(rules(wide)).length, 1, '.site-header must be sticky inside the 48rem media block');
});

test('nav links work from any page (root-relative, brand goes home)', () => {
  for (const [name, doc] of pages()) {
    const nav = /<nav[\s\S]*?<\/nav>/.exec(doc)?.[0] ?? '';
    assert.match(nav, /<a[^>]*class="brand"[^>]*href="\/"|<a[^>]*href="\/"[^>]*class="brand"/, `${name}: brand must link to /`);
    assert.doesNotMatch(nav, /href="#/, `${name}: nav hrefs must not be bare #anchors`);
    for (const id of ['about', 'skills', 'built']) {
      assert.ok(nav.includes(`href="/#${id}"`), `${name}: nav missing /#${id}`);
    }
  }
});

test('404 page exists and is a proper not-found page', () => {
  const nf = pages()[1][1];
  assert.equal((nf.match(/<h1[\s>]/g) ?? []).length, 1, 'exactly one h1');
  assert.match(nf, /<main[^>]*id="main"/);
  assert.match(nf, /<main[\s\S]*<a[^>]*href="\/"[\s\S]*<\/main>/, 'link back home inside main');
  assert.match(nf, /<meta name="robots" content="noindex"/);
  assert.match(nf, /<title>[^<]*404[^<]*Ihor Leleka[^<]*<\/title>/);
  assert.match(nf, /<meta name="description"/);
  assert.doesNotMatch(nf, /rel="canonical"/, 'noindex page must not declare a canonical');
  assert.doesNotMatch(html, /name="robots" content="[^"]*noindex/, 'home page must stay indexable');
});
// --- Side-scrolling world ---

test('world locations exist in journey order', () => {
  const ids = ['hero', 'about', 'skills', 'built', 'links'];
  const at = ids.map((id) => {
    const i = html.search(new RegExp(`<section[^>]*\\sid="${id}"[^>]*class="[^"]*\\bloc\\b`));
    assert.ok(i >= 0, `missing location section #${id}`);
    return i;
  });
  for (let i = 1; i < at.length; i++) assert.ok(at[i] > at[i - 1], `${ids[i]} out of order`);
});

test('every hotspot opens an existing detail popover', () => {
  const targets = [...html.matchAll(/popovertarget="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(targets.length >= 2 * 12, 'expected a hotspot and a close button per detail');
  for (const id of new Set(targets)) {
    assert.match(html, new RegExp(`<[a-z]+[^>]*\\sid="${id}"[^>]*\\spopover(?=[\\s>=])`), `no popover #${id}`);
  }
});

test('every project detail carries its repo link', () => {
  for (const repo of repos) {
    const escaped = repo.replace(/[.]/g, '[.]');
    const m = new RegExp(`<div[^>]*\\sid="d-project-\\d+"[^>]*popover[\\s\\S]*?href="${escaped}"`).exec(section('built'));
    assert.ok(m, `repo ${repo} not inside a project detail`);
  }
});

test('scenery is hidden from assistive tech', () => {
  for (const [tag] of html.matchAll(/<div[^>]*class="(?:loc-scene|world-bg)"[^>]*>/g)) {
    assert.match(tag, /aria-hidden="true"/, tag);
  }
  assert.match(html, /<svg[^>]*class="sprite"[^>]*aria-hidden="true"|<svg[^>]*aria-hidden="true"[^>]*class="sprite"/);
});

// --- Accessibility (WCAG 2.2 AA) ---

test('ambient animation can be paused (2.2.2)', () => {
  const toggle = /<button[^>]*data-motion-toggle[^>]*>([^<]*)<\/button>/.exec(html);
  assert.ok(toggle, 'pause motion toggle missing');
  assert.match(toggle[0], /type="button"/);
  assert.match(toggle[0], /aria-pressed="false"/);
  assert.match(toggle[0], /\shidden[\s>]/, 'toggle stays hidden until its script runs (no-JS)');
  assert.match(toggle[1], /pause motion/i);
  assert.match(html, /localStorage\.getItem\('motion'\)/, 'paused choice must be restored before first paint');
  assert.match(allCss(), /html\.motion-off \*[^{]*\{[^}]*animation-play-state:\s*paused/);
});

test('detail panels are named groups', () => {
  const details = [...html.matchAll(/<div[^>]*class="detail"[^>]*>/g)].map((m) => m[0]);
  assert.ok(details.length >= 12);
  for (const d of details) {
    assert.match(d, /role="group"/, d);
    const id = /aria-labelledby="([^"]+)"/.exec(d)?.[1];
    assert.ok(id && html.includes(`id="${id}"`), `detail must be labelled by its heading: ${d}`);
  }
});

test('links that open a new tab say so', () => {
  for (const m of html.matchAll(/<a\b[^>]*target="_blank"[^>]*>([\s\S]*?)<\/a>/g)) {
    const announced = /aria-label="[^"]*opens in new tab[^"]*"/.test(m[0]) || /class="visually-hidden">\s*\(opens in new tab\)/.test(m[1]);
    assert.ok(announced, `new-tab link not announced: ${m[0].slice(0, 120)}`);
  }
});

test('brand link meets the 24px target size (2.5.8)', () => {
  assert.match(allCss(), /\.site-nav \.brand\s*\{[^}]*min-height:\s*1\.5rem/);
});

test('sticky header does not obscure focus in postcard mode (2.4.11)', () => {
  assert.match(allCss(), /html:not\(\.world-on\)\s*\{[^}]*scroll-padding-top/);
});

test('world mode needs a large landscape screen and no reduced-motion preference', () => {
  const src = readFileSync('src/world/mode.ts', 'utf8');
  assert.match(src, /prefers-reduced-motion:\s*no-preference/);
  assert.match(src, /orientation:\s*landscape/);
  assert.match(html, /'popover' in HTMLElement\.prototype/, 'early mode script must check popover support');
});

test('postcard mode shows detail text inline', () => {
  const css = allCss();
  assert.match(css, /html:not\(\.world-on\)\s+\.detail\s*\{[^}]*display:\s*block/, 'details must render inline outside world mode');
});

test('world-mode detail panels take clicks', () => {
  // .loc-items sets pointer-events: none so the scene stays clickable; the
  // popovers inside it inherit that unless they opt back in.
  const css = allCss();
  const optIn = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].some(
    ([, sel, body]) =>
      sel.split(',').some((s) => /^\s*html\.world-on\s+\.detail\s*$/.test(s)) && /pointer-events:\s*auto/.test(body),
  );
  assert.ok(optIn, 'html.world-on .detail must set pointer-events: auto (links and close button)');
});

test('page weight budget', async () => {
  const { gzipSync } = await import('node:zlib');
  const gz = gzipSync(readFileSync('dist/index.html')).length;
  assert.ok(gz <= 120 * 1024, `index.html is ${Math.round(gz / 1024)} KB gzipped (budget 120 KB)`);
});

test('content security policy: hashed inline scripts, no unsafe-inline scripts', () => eachPage((doc) => {
  const m = doc.match(/<meta http-equiv="content-security-policy" content="([^"]+)"/);
  assert.ok(m, 'CSP meta missing');
  const policy = Object.fromEntries(
    m[1].split(';').map((d) => d.trim()).filter(Boolean).map((d) => {
      const [name, ...values] = d.split(/\s+/);
      return [name, values];
    }),
  );
  assert.deepEqual(policy['default-src'], ["'none'"]);
  // Lighthouse fetches /robots.txt from the page; 'none' fails its SEO audit.
  assert.deepEqual(policy['connect-src'], ["'self'"]);
  assert.ok(!policy['script-src'].includes("'unsafe-inline'"), 'script-src allows unsafe-inline');
  // a script before the CSP <meta> is not governed by it (JSON-LD is data, not run)
  const firstScript = doc.search(/<script(?![^>]*type="application\/ld\+json")[\s>]/i);
  assert.ok(firstScript === -1 || doc.indexOf('<meta http-equiv="content-security-policy"') < firstScript, `a script precedes the CSP meta (at ${firstScript})`);
  assert.ok(!policy['script-src'].includes("'unsafe-eval'"), 'script-src allows unsafe-eval');
  // every inline script must be covered by a hash (JSON-LD is data, not run)
  const inline = [...doc.matchAll(/<script(?![^>]*\b(?:src=|type="application\/ld\+json"))[^>]*>([\s\S]*?)<\/script>/gi)].map((s) => s[1]);
  for (const body of inline) {
    const hash = `'sha256-${createHash('sha256').update(body).digest('base64')}'`;
    assert.ok(policy['script-src'].includes(hash), `inline script not hashed: ${body.slice(0, 40)}`);
  }
  // inlined stylesheets too
  for (const [, body] of doc.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)) {
    const hash = `'sha256-${createHash('sha256').update(body).digest('base64')}'`;
    assert.ok(policy['style-src'].includes(hash), `inline style not hashed: ${body.slice(0, 40)}`);
  }
}));

test('_headers forbids framing', () => {
  const headers = readFileSync('dist/_headers', 'utf8');
  assert.match(headers, /Content-Security-Policy:[^\n]*frame-ancestors 'none'/);
  assert.match(headers, /X-Frame-Options: DENY/);
  // FLoC is gone; Chrome logs "Unrecognized feature" for it
  assert.doesNotMatch(headers, /interest-cohort/);
});

test('postcard stroll: one party, gated on reduced motion', () => {
  const css = allCss();
  assert.match(css, /html\.stroll-on \.pc-only\s*\{[^}]*display:\s*none/, 'the still Lab party must hide while the party strolls');
  assert.match(css, /html\.stroll-on \.sprite\s*\{[^}]*left:\s*var\(--sx/, 'strolling sprite must be placed by the script');
  const world = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .map(([, attrs, body]) => {
      const src = /\ssrc="([^"]+)"/.exec(attrs);
      return src ? readFileSync(join('dist', src[1]), 'utf8') : body;
    })
    .find((s) => s.includes('stroll-on'));
  assert.ok(world, 'world script must toggle stroll-on');
  assert.match(world, /prefers-reduced-motion:\s*no-preference/, 'stroll must respect reduced motion');
});

test('fonts: latin subset only, preloaded for first paint', () => eachPage((doc) => {
  const preloads = [...doc.matchAll(/<link rel="preload" href="([^"]+)" as="font" type="font\/woff2" crossorigin>/g)].map((m) => m[1]);
  assert.equal(preloads.length, 3, 'expected Press Start 2P and JetBrains Mono 400/700 preloads');
  for (const href of preloads) {
    assert.match(href, /-latin-\d+-normal\.[\w-]+\.woff2$/);
    assert.ok(existsSync(join('dist', href)), `${href} missing from dist`);
    assert.ok(doc.includes(`url(${href})`), `${href} is not the file the CSS uses`);
  }
  assert.doesNotMatch(doc, /cyrillic|greek|vietnamese|latin-ext/, 'unused font subsets shipped');
}));

test('off-screen locations stop animating', () => {
  assert.match(allCss(), /\.loc\.offscreen \*[^{]*\{[^}]*animation-play-state:\s*paused/);
});

// --- Teleport pad (the way to the Forge) ---

test('the Lab has a teleport pad link to the Forge', () => {
  const hero = section('hero');
  const links = [...hero.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].filter(([, attrs]) => /\shref="\/forge\/"/.test(attrs));
  assert.equal(links.length, 1, 'expected one /forge/ link inside #hero');
  const [, attrs, body] = links[0];
  const label = /aria-label="([^"]*)"/.exec(attrs)?.[1] ?? body.replace(/<[^>]+>/g, '');
  assert.match(label, /Forge/, 'pad link must name the Forge');
  assert.match(body.replace(/<[^>]+>/g, ''), /Forge/, 'pad label must be visible text');
  assert.match(attrs, /\sstyle="--bx:\d+;--by:\d+;--bw:\d+;--bh:\d+"/, 'pad link is placed over the pad in world mode');
  assert.doesNotMatch(attrs, /target="_blank"/);
});

test('teleport pad art is its own layer, hidden from assistive tech', () => {
  const scene = /<div class="loc-scene" aria-hidden="true">([\s\S]*?)<\/div>/.exec(section('hero'));
  assert.ok(scene, 'Lab scene missing or not aria-hidden');
  assert.match(scene[1], /<g class="pad"[^>]*>\s*<path/, 'pad art must sit on its own <g class="pad"> layer');
  // layer order: the pad paints over the door (#18203a) and the floor (#0d1226)
  const pad = scene[1].indexOf('<g class="pad"');
  for (const fill of ['#18203a', '#0d1226']) {
    const last = scene[1].lastIndexOf(`fill="${fill}"`);
    assert.ok(last >= 0 && last < pad, `pad layer must come after the ${fill} paths`);
  }
});

test('teleport pad is in view at camera 0, clear of the party and the door', () => {
  const m = /<a\b[^>]*class="pad-link"[^>]*style="--bx:(\d+);--by:(\d+);--bw:(\d+);--bh:(\d+)"/.exec(section('hero'));
  assert.ok(m, 'pad link placement missing');
  const [x, y, w, h] = m.slice(1).map(Number);
  // ~310 logical px are visible at camera 0 (1440x900, 1280x800); "Teleport
  // back" pans up to ~25 px right; phones crop the scene to x 36-324.
  assert.ok(x >= 40 && x + w <= 255, `pad x ${x}-${x + w} must sit inside 40-255`);
  // the party stands at x ~117-182 (camera 0 to the /#hero pan); the HUD ends near y 95
  assert.ok(x + w < 117 || x > 182, `pad x ${x}-${x + w} overlaps the party's stand`);
  assert.ok(y >= 98 && y + h === 150, `pad box y ${y}-${y + h} must sit below the HUD and on the floor`);
});

test('the exit has a second teleport pad under the green down-arrow sign', () => {
  const links = section('links');
  const pads = [...links.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].filter(([, attrs]) => /\shref="\/forge\/"/.test(attrs));
  assert.equal(pads.length, 1, 'expected one /forge/ link inside #links');
  const [, attrs, body] = pads[0];
  assert.match(attrs, /\sdata-teleport/, 'exit pad must play the beam too');
  assert.match(body.replace(/<[^>]+>/g, ''), /Forge/, 'exit pad label must be visible text');
  const m = /style="--bx:(\d+);--by:(\d+);--bw:(\d+);--bh:(\d+)"/.exec(attrs);
  assert.ok(m, 'exit pad link is placed over the pad in world mode');
  const [x, y, w, h] = m.slice(1).map(Number);
  // the green sign with the down arrow spans x 48-76 and ends at y 88; the
  // party stands right of x ~150 at the end of the world
  assert.ok(x <= 48 && x + w >= 76, `exit pad x ${x}-${x + w} must sit under the green sign (x 48-76)`);
  assert.ok(x + w < 150, `exit pad x ${x}-${x + w} overlaps the party's stand`);
  assert.ok(y >= 88 && y + h === 150, `exit pad box y ${y}-${y + h} must sit under the sign and on the ground`);
  const scene = /<div class="loc-scene" aria-hidden="true">([\s\S]*?)<\/div>/.exec(links);
  assert.ok(scene && /<g class="pad"[^>]*>\s*<path/.test(scene[1]), 'exit pad art must sit on its own <g class="pad"> layer');
});

// --- Links and pads on the art itself (phones keep them tappable on the scene) ---

const overlayOf = (id) => {
  const m = /<div class="loc-overlay">([\s\S]*?)<\/div>\s*<\/div>\s*<div class="loc-title"/.exec(section(id));
  assert.ok(m, `#${id} needs a .loc-overlay beside its scene`);
  return m[1];
};

test('the exit building carries the social links and a Forge pad as real links over the art', () => {
  const overlay = overlayOf('links');
  for (const href of ['https://github.com/ihorleleka', 'https://www.linkedin.com/in/ihorleleka', '/forge/']) {
    assert.ok(overlay.includes(`href="${href}"`), `${href} must be in the exit overlay`);
  }
  assert.doesNotMatch(section('links'), /<div class="loc-items">[\s\S]*href="https:\/\/github/, 'social links must not also sit in the item list');
  // the overlay is not inside the aria-hidden scene: the links stay available to assistive tech
  assert.doesNotMatch(section('links'), /aria-hidden="true">(?:(?!<\/div>)[\s\S])*<a\b/);
});

test('the Lab pad is a real link over the art too', () => {
  assert.ok(overlayOf('hero').includes('href="/forge/"'), 'Lab pad must be in the Lab overlay');
});

test('postcard overlay maps scene coordinates through the phone crop', () => {
  const css = allCss();
  // phones show 288 of the scene's logical px, centred (aspect 16:10)
  assert.match(css, /\.loc-overlay\s*\{[^}]*--vis:\s*var\(--w\)/, 'wide postcards show the whole scene');
  const phone = allMediaBodies(css, 'max-width:\\s*48rem|width\\s*<=\\s*48rem');
  assert.match(phone, /\.loc-overlay\s*\{[^}]*--vis:\s*288/, 'phones show 288 logical px');
  assert.match(phone, /--off:\s*calc\(\(var\(--w\)\s*-\s*288\)\s*\/\s*2\)/, 'phones skip half of the cropped width');
  const placed = /html:not\(\.world-on\)\s+\.loc-overlay\s*>\s*a\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
  assert.match(placed, /position:\s*absolute/, 'overlay links are placed over the art');
  assert.match(placed, /pointer-events:\s*auto/, 'overlay links take taps');
  assert.match(placed, /left:\s*calc\(\(var\(--bx\)\s*-\s*var\(--off\)\)/, 'left accounts for the crop');
});

test('teleport beam runs only with motion allowed', () => {
  const css = allCss();
  const motion = allMediaBodies(css, 'prefers-reduced-motion:\\s*no-preference');
  const beam = rules(motion).filter((r) => r.selectors.some((s) => s.includes('.beaming')) && /animation\s*:/.test(r.body));
  assert.ok(beam.length > 0, 'beam animation must sit inside @media (prefers-reduced-motion: no-preference)');
  for (const r of beam) for (const s of r.selectors) assert.match(s, /:not\(\.motion-off\)/,`beam must stop under .motion-off: ${s}`);
  for (const r of rules(stripMedia(css))) {
    if (r.selectors.some((s) => s.includes('.beaming'))) assert.doesNotMatch(r.body, /animation\s*:/, 'beam animation outside the motion media block');
  }
});

test('teleport script skips the beam under reduced or paused motion', () => {
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].map(([, attrs, body]) => {
    const src = /\ssrc="([^"]+)"/.exec(attrs);
    return src ? readFileSync(join('dist', src[1]), 'utf8') : body;
  });
  const world = scripts.find((s) => s.includes('beaming'));
  assert.ok(world, 'world script must toggle .beaming');
  assert.match(world, /motion-off/);
  assert.match(world, /prefers-reduced-motion/);
  assert.match(world, /pageshow/, 'a page restored from bfcache must reset the pad');
  assert.match(world, /clearTimeout/, 'aborting the beam must cancel the pending navigation');
});

test('forge header art is decorative pixel art', () => {
  const forgeDoc = readFileSync('dist/forge/index.html', 'utf8');
  const header = /<header class="forge-header"[\s\S]*?<\/header>/.exec(forgeDoc)?.[0] ?? '';
  const art = /<svg\b[^>]*class="forge-art"[^>]*>[\s\S]*?<\/svg>/.exec(header)?.[0];
  assert.ok(art, 'forge header art missing');
  assert.match(art, /aria-hidden="true"/);
  assert.match(art, /shape-rendering="crispEdges"/);
  assert.ok((art.match(/<path /g) ?? []).length >= 8, 'expected a drawn scene');
  assert.ok(art.length < 30 * 1024, `header art is ${art.length} bytes`);
});

test('each rabbit has its own idle poses', () => {
  const css = allCss();
  for (const who of ['charlie', 'flo']) {
    for (const pose of ['sit', 'rest', 'beg', 'scratch']) {
      assert.ok(html.includes(`class="f f-${who}-${pose}"`), `missing ${who} ${pose} frame`);
      assert.ok(css.includes(`[data-${who}='${pose}'] .f-${who}-${pose}`) || css.includes(`[data-${who}=${pose}] .f-${who}-${pose}`), `no CSS for ${who} ${pose}`);
    }
  }
});
