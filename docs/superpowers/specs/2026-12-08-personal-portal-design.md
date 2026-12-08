# Personal portal: first prototype design

Status: awaiting approval. Size: a project (small).

## Intent and why

ihorleleka.dev is Ihor Leleka's personal portal. Visitors should leave knowing
who Ihor is, what they do and how broadly they can work. It is not a CV or a
portfolio. Later it will host useful tools (for example an agentic bundler built
on Microsoft APM); that is out of scope now, but the structure must make adding
sections easy.

## Goals

- A single main page that says who Ihor is, what they do and what they work with.
- Make one point clearly: Ihor is a generalist, with no preference among
  technologies, has touched every layer, task and phase of the SDLC, and can
  take work from discovery to production maintenance.
- A distinctive look: 8/16-bit 1990s game aesthetic blended with coding and
  futuristic cues.
- Links to GitHub (github.com/ihorleleka) and LinkedIn (linkedin.com/in/ihorleleka),
  prominent and above the fold.
- Fully static output that deploys to Cloudflare Pages with no server code.
- Fast, accessible, readable on mobile.

## Non-goals

- No CV or portfolio layout, no timeline of employers, no client names.
- No "coming soon" sections or placeholder nav items for future tools.
- No phone number, email, relocation or visa details on the page.
- No contact form, analytics, cookie banner or third-party requests.
- No UI framework (Vue etc.) in this prototype.

## Anti-goals

- A parody that hurts readability: low-contrast neon, unreadable pixel text in
  body copy, motion that cannot be turned off.
- Reading as a job-hunting page.

## Constraints

- Astro with static output (`output: 'static'`), TypeScript, plain Astro
  components and CSS.
- Everything self-hosted, including fonts (via `@fontsource` packages).
- Honours `prefers-reduced-motion`. The design is dark only, with no light
  theme in the prototype.
- Only public repos are shown. Facts come from the CV and the public READMEs.

## Approaches considered

1. **Astro static (chosen by Ihor).** Already on the CV, content-first, and a
   later bundler page can become an interactive island on the same site.
2. Hand-written HTML/CSS: fastest start, but no shared layout for future
   sections.
3. Vue/Vite SPA: suits an interactive tool, but heavy for a landing page and
   weaker for indexing.

## Design (builder decisions marked "my call")

**Visual language**
- Dark palette (Ihor's direction: darker colours, neon, a bit of purple and
  green): near-black violet background (about #0b0814), deep purple panels,
  neon green (about #39ff88) as the primary accent, electric purple (about
  #a855ff) as the secondary accent, and a sparing cyan or magenta highlight.
  Exact values are the builder's call, but text must stay AA-contrast.
- Subtle CRT scanline and glow overlay, off when reduced motion is requested.
- Pixel display font for headings and labels (Press Start 2P); a readable
  monospace for body text (JetBrains Mono). My call.
- Chunky 2px/4px borders, hard drop shadows, no rounded corners or gradients
  except glow. Pixel art made from CSS/inline SVG, no raster images.

**Page structure (one page, anchor nav: About, Skills, Stages, Built, Links)**
1. *Boot hero:* a short terminal-style boot sequence resolves to the name and
   a one-line description; GitHub and LinkedIn buttons beside it.
2. *Player card / About:* who Ihor is and what they do in a few lines, written
   in the first person, including the generalist message ("I don't care what
   I work with").
3. *Inventory (what I work with):* a grid of technology "items" grouped by area
   (backend, cloud/platform, search/AI, frontend, tooling). Chips, no fake
   percentage bars, since there is no real measure behind them. My call.
4. *Stage select (SDLC):* a level map: Discovery, Design, Build, Test, Ship,
   Operate, Maintain, with one line each. It carries the "I've touched every
   phase" message. My call.
5. *Cartridges (things I've built in the open):* cards for IL.UmbracoSearch,
   IL.Search, Local-Rag-Wiki, IL.AttributeBasedDI, IL.VirtualViews,
   IL.RulesBasedOutputCache, IL.InMemoryCacheProvider, IL.Misc, each with a
   one-line description, a link to its public GitHub repo and, for the NuGet
   packages, a link to nuget.org. IL.UmbracoSearch links to its public tracker
   repo (github.com/ihorleleka/IL.UmbracoSearch); the source repo
   (github.com/ihorleleka/IL) is private and is never linked. IL.Search has no
   public repo or package yet, so it is omitted. Checked 2026-12-08: all other
   repos and packages return 200 publicly. My call.
6. *Footer:* GitHub and LinkedIn links, year.

```
 ihorleleka.dev      ABOUT  SKILLS  STAGES  BUILT        [GitHub][LinkedIn]
 ┌──────────────────────────────────────────────────────────────────────┐
 │ > booting ihor.exe ... OK                                           │
 │ IHOR LELEKA                                                         │
 │ I build things end to end: from the first idea to production.       │
 └──────────────────────────────────────────────────────────────────────┘
 [ DISCOVERY ]→[ DESIGN ]→[ BUILD ]→[ TEST ]→[ SHIP ]→[ OPERATE ]→[ MAINTAIN ]
```

**Structure for growth:** a shared `Layout.astro` and a `src/pages/` folder, so a
future page (e.g. `/tools/...`) is just a new file. The nav is data-driven from
one array. No stubs for unbuilt sections.

**Copy:** I draft it from the CV and READMEs; Ihor reviews and edits. First
person, direct, light humour.

**Deployment:** build command `npm run build`, output `dist`, Node version
pinned in `.nvmrc` and `package.json`. The Cloudflare setup itself is Ihor's
release step; the prototype documents the settings in `README.md`.

## Verification

- `npm run build` succeeds with no warnings.
- Pages checked at mobile and desktop widths with real screenshots.
- Text contrast meets WCAG AA; keyboard navigation and focus styles work;
  reduced-motion removes animation.
- No external network requests in the built page.

## Left to the builder

Exact colours, spacing, pixel-art details, animation timing, descriptions of
each repo, and file layout within the above.
