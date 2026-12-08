# Personal Portal Prototype Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven-development (recommended) or executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a one-page, fully static Astro site for ihorleleka.dev that introduces Ihor as an end-to-end generalist, in a dark neon 8/16-bit retro-futuristic style, ready to deploy on Cloudflare Pages.

**Architecture:** Astro static output. All content lives in one typed data module (`src/data/site.ts`); section components render it; one shared layout owns `<head>`, nav, footer and global styles. Tests run with `node:test` against the built `dist/index.html` and the CSS token file, so they check what visitors actually get.

**Tech Stack:** Astro 7.4.x, TypeScript, plain CSS, `@fontsource/press-start-2p` 5.3.x, `@fontsource/jetbrains-mono` 5.3.x, Node 24 (`node:test`).

**Spec:** `docs/superpowers/specs/2026-12-08-personal-portal-design.md`

## Global Constraints

- `output: 'static'`; no adapters, no server code, no UI framework integrations.
- No third-party requests in the built page: fonts self-hosted via `@fontsource`, no CDNs, analytics, embeds or remote images. Outbound `<a href>` links are fine.
- No "coming soon" content, no placeholder nav items or stubs for future tools.
- No phone number, email, relocation, visa or employer/client names on the page.
- Never link `https://github.com/ihorleleka/IL` (private). IL.UmbracoSearch links to `https://github.com/ihorleleka/IL.UmbracoSearch`. IL.Search is not shown.
- Social links: `https://github.com/ihorleleka`, `https://www.linkedin.com/in/ihorleleka`.
- Dark only. Palette approx: bg `#0b0814`, panel `#160f26`, primary neon green `#39ff88`, secondary purple `#a855ff`, sparing cyan `#22e1ff` / magenta `#ff3dcb`. Body text and its background must meet WCAG AA (4.5:1).
- Headings/labels in Press Start 2P; body in JetBrains Mono. No pixel font for paragraphs.
- All animation disabled under `prefers-reduced-motion: reduce`.
- Node pinned to 24 (`.nvmrc` and `engines`); Cloudflare build: `npm run build`, output `dist`.

## Review Focus

1. **Reduced motion:** a visitor with reduced motion sees the boot text final state immediately and no scanline flicker. Test: built CSS contains a `prefers-reduced-motion: reduce` block (Task 2), and the hero renders final text in HTML rather than only via JS (Task 3).
2. **JavaScript disabled:** all content, including the hero name and tagline, is present in static HTML. Test: assertions on `dist/index.html` text (Task 3).
3. **Narrow phones (320px):** the pixel heading and nav must not overflow horizontally. Checked by screenshot at 320px and `scrollWidth <= innerWidth` (Task 4).
4. **Keyboard users:** a skip link exists and every link has a visible focus style. Test: skip link in HTML and `:focus-visible` rule in CSS (Task 2).
5. **Accidental leaks:** private repo URL, email or phone sneaking in through copy. Test: negative assertions on the built HTML (Task 1, extended in Task 3).

---

### Task 1: Scaffold, data module and test harness

**Files:**
- Create: `package.json`, `astro.config.mjs`, `tsconfig.json`, `.nvmrc`, `.gitignore`, `src/env.d.ts` (if Astro needs it)
- Create: `src/data/site.ts`
- Create: `src/pages/index.astro` (minimal: renders `profile.name` and social links)
- Create: `tests/site.test.mjs`

**Interfaces:**
- Produces in `src/data/site.ts` (all `export const`, typed):
  - `profile: { name: string; handle: string; role: string; location: string; tagline: string; about: string[] }`
  - `socials: { label: 'GitHub' | 'LinkedIn'; href: string }[]`
  - `nav: { label: string; href: `#${string}` }[]` — About, Skills, Stages, Built
  - `skillGroups: { title: string; items: string[] }[]` — in this order: Agentic Systems (agents, MCP, skills/specs, RAG, repo knowledge, evals via real hosts), Distributed Platforms (microservices, service boundaries, event-driven messaging, CQRS, sagas, resilience, distributed tracing), Cloud & DevOps (Azure, Docker, Aspire, OpenTelemetry, CI/CD), Backend (C#, .NET, ASP.NET Core, SQL, caching, concurrency), Frontend (TypeScript, Vue, Astro), Search (Azure AI Search, Lucene, Elasticsearch, vector/hybrid), Developer Tooling (Roslyn analyzers, source generators, Playwright, Python)
  - `stages: { name: string; blurb: string }[]` — exactly, in order: Discovery, Design, Build, Test, Ship, Operate, Maintain
  - `projects: { name: string; blurb: string; repo: string; nuget?: string }[]` — IL.UmbracoSearch, Local-Rag-Wiki, IL.AttributeBasedDI, IL.VirtualViews, IL.RulesBasedOutputCache, IL.InMemoryCacheProvider, IL.Misc. `nuget` = `https://www.nuget.org/packages/<Name>` for all except Local-Rag-Wiki.
- Copy is drafted from the CV and READMEs: first person, direct, light humour; the about text must say he is a generalist who doesn't care which stack he works with, has touched every layer and every SDLC phase, and delivers from discovery to production maintenance. Role line: "Solutions Architect · agentic systems, distributed platforms & .NET"; location "Valencia, Spain". Agentic systems lead the about text and the inventory; search is one specialty among many, not the headline.

- [ ] **Step 1:** `npm create astro@latest . -- --template minimal --typescript strict --no-install --no-git --skip-houston` (or hand-write the equivalent files), then `npm i -D` nothing extra; `npm i @fontsource/press-start-2p @fontsource/jetbrains-mono`. Set `astro.config.mjs` to `{ site: 'https://ihorleleka.dev', output: 'static' }`. Add `"engines": { "node": ">=24" }`, `.nvmrc` = `24`, scripts `build: astro build`, `test: astro build && node --test tests/`, `check: astro check`.
- [ ] **Step 2: Write failing tests** in `tests/site.test.mjs` reading `dist/index.html`:
  - `has social links`: contains `href="https://github.com/ihorleleka"` and `href="https://www.linkedin.com/in/ihorleleka"`.
  - `links every public project`: for each of the 7 repo URLs, `href="<repo>"` present.
  - `never links private repo`: no match for `/github\.com\/ihorleleka\/IL["\/]/`.
  - `no leaks`: no `@gmail`, no `mailto:`, no `tel:`, no `/\+44/`, no `/visa|relocat/i`, no `/coming soon/i`, no `IL.Search<` and no `Novicell|KMD|EPAM|ASOS`.
  - `no third-party resources`: no `<script src="http`, `<link ... href="http` with rel stylesheet/preload, `<img src="http`, `url(http` in any `dist/**/*.css`.
- [ ] **Step 3:** Run `npm test`. Expected: FAIL (projects not rendered yet).
- [ ] **Step 4:** Write `src/data/site.ts` and a minimal `index.astro` that renders socials and a plain list of project links.
- [ ] **Step 5:** Run `npm test`. Expected: PASS. Run `npm run check`: 0 errors.
- [ ] **Step 6:** Commit `feat: scaffold astro site with content data and tests`.

### Task 2: Layout, theme and global styles

**Files:**
- Create: `src/layouts/Base.astro`, `src/styles/tokens.css`, `src/styles/global.css`, `src/components/Nav.astro`, `src/components/Footer.astro`, `public/favicon.svg` (pixel-art "IL" glyph)
- Modify: `src/pages/index.astro` to use `Base`
- Modify: `tests/site.test.mjs`

**Interfaces:**
- Consumes: `profile`, `socials`, `nav` from `src/data/site.ts`.
- Produces: `Base.astro` with props `{ title: string; description: string }` and a default `<slot />`; CSS custom properties in `tokens.css`: `--bg`, `--panel`, `--text`, `--muted`, `--green`, `--purple`, `--cyan`, `--magenta`, `--font-pixel`, `--font-mono`, `--border` (px width), `--shadow` (hard offset). Utility class `.panel` (chunky border + hard shadow) and `.pixel` (pixel font, uppercase, letter-spacing).

- [ ] **Step 1: Write failing tests:**
  - `head is complete`: `<html lang="en">`, `<title>` contains "Ihor Leleka", `<meta name="description"`, `<meta name="color-scheme" content="dark">`, `<link rel="canonical" href="https://ihorleleka.dev/"`, favicon link.
  - `skip link and landmarks`: `href="#main"` skip link, `<main id="main"`, `<nav`, `<footer`.
  - `nav targets exist`: for each `nav.href`, an element with that `id` exists.
  - `contrast AA`: parse `src/styles/tokens.css` for `--bg`, `--panel`, `--text`, `--muted`, `--green`; compute WCAG contrast; assert `text/bg`, `text/panel`, `muted/bg`, `muted/panel`, `green/bg` all ≥ 4.5. (Implement the WCAG relative-luminance formula inline in the test.)
  - `reduced motion and focus`: concatenated `dist/**/*.css` contains `prefers-reduced-motion` and `:focus-visible`.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement layout and styles. CRT effect = fixed, `pointer-events:none` overlay with repeating-linear-gradient scanlines at low opacity plus a slow flicker animation; under reduced motion the animation is `none`. Nav: pixel-font links + GitHub/LinkedIn buttons; wraps on narrow screens. Footer: socials + `© {year} Ihor Leleka`. Pixel font only for headings, nav, labels, buttons.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: retro neon layout, theme tokens and nav`.

### Task 3: Page sections

**Files:**
- Create: `src/components/Hero.astro`, `About.astro`, `Inventory.astro`, `Stages.astro`, `Cartridges.astro`
- Modify: `src/pages/index.astro` (compose sections in order: Hero, About, Inventory, Stages, Cartridges)
- Modify: `tests/site.test.mjs`

**Interfaces:**
- Consumes: everything in `src/data/site.ts`; `.panel`, `.pixel` and tokens from Task 2.
- Section ids: `about`, `skills`, `stages`, `built` (match `nav`).

- [ ] **Step 1: Write failing tests:**
  - `hero works without JS`: HTML contains `profile.name` text and `profile.tagline` text inside the first `<h1>` region (import values from `src/data/site.ts` is not possible in plain `.mjs`; assert the literal strings "Ihor Leleka" in `<h1` and the tagline copied from the data file).
  - `generalist message`: About section text matches `/every (layer|phase)/i` and `/discovery/i` and `/production/i`.
  - `all stages in order`: indices of Discovery, Design, Build, Test, Ship, Operate, Maintain in the `#stages` section increase.
  - `skills rendered`: contains "C#", ".NET", "Azure", "Astro", "MCP"; "Agentic Systems" appears before "Search" in `#skills`.
  - `exactly one h1` and every `<section` has an `aria-labelledby` or heading.
  - `external links are safe`: every `target="_blank"` anchor has `rel` containing `noopener`.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement sections:
  - *Hero:* terminal panel; static HTML holds boot lines (`> booting ihor.exe ... OK`, etc.) and final name/tagline. A small inline script may add a typing effect by progressively revealing already-present text only when `matchMedia('(prefers-reduced-motion: reduce)')` is false; content stays readable if the script never runs. Blinking cursor via CSS. GitHub/LinkedIn buttons.
  - *About:* "player card" panel: pixel-art avatar built in CSS/inline SVG, `CLASS: GENERALIST`-style stat labels (text only, no numbers), the `profile.about` paragraphs.
  - *Inventory:* grid of item slots per `skillGroups`; chips, no percentage bars.
  - *Stages:* horizontal level map on desktop, vertical on mobile; each node is a numbered "level" with name + blurb; all stages styled as cleared.
  - *Cartridges:* card per project shaped like a game cartridge; name, blurb, `GitHub` link and optional `NuGet` link, both `target="_blank" rel="noopener noreferrer"`.
- [ ] **Step 4:** Run `npm test`. Expected: PASS. `npm run check`: 0 errors.
- [ ] **Step 5:** Commit `feat: hero, about, inventory, stages and cartridge sections`.

### Task 4: Visual verification, README and deploy notes

**Files:**
- Create: `README.md` (what it is, `npm install`, `npm run dev`, `npm test`, Cloudflare Pages settings: framework preset Astro, build `npm run build`, output `dist`, `NODE_VERSION=24` if `.nvmrc` is not picked up; custom domain steps for ihorleleka.dev)
- Create: `scripts/screenshot.mjs` only if Playwright is already available globally; otherwise use `npx -y playwright` ad hoc and do not add it as a dependency.

- [ ] **Step 1:** `npm run build && npx astro preview` (background job). Capture screenshots at 320, 768 and 1440 px widths, plus one with `reducedMotion: 'reduce'`. Check `document.documentElement.scrollWidth <= innerWidth` at 320px. Expected: no horizontal overflow, text readable, pixel font only on headings/labels.
- [ ] **Step 2:** Keyboard pass: Tab from page start reaches the skip link first and every link shows a visible focus ring (screenshot one focused state).
- [ ] **Step 3:** Fix any issue found, re-run `npm test`.
- [ ] **Step 4:** Write `README.md`.
- [ ] **Step 5:** Commit `docs: readme with cloudflare pages deployment`.
