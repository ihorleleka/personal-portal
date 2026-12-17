---
id: overview
kind: reference
scope: project-specific
status: active
last_verified: 2026-12-10
applies_to:
  - site
relations:
  - owns: site
---

# Overview

## Use this when

You need the portal's purpose, stack or entrypoints before changing it.

## Summary

A one-page, fully static personal site for Ihor Leleka in a dark neon 16-bit
style. The home page is a side-scrolling world drawn in code; it should read as
a playful developer home, not a job-hunting page.

## Key facts

- Astro with static output, TypeScript, plain Astro components and CSS. No UI
  framework on the home page; Svelte 5 is used only for the Forge composer on
  `/forge/agent-bundler/`. No server code, no third-party requests; fonts are self-hosted via
  `@fontsource`.
- All copy lives in `src/data/` (`site.ts`, and `forge.ts` for the Forge); edit
  copy there, not in components.
- `/forge/` (`src/pages/forge/`, `src/components/forge/`, `agent-bundler/` submodule) is
  a hub of open-source tools; `/forge/agent-bundler/` is an in-browser APM `apm.yml`
  composer that hands off to the Agent Bundler CLI;
  see [Forge](components/forge.md).
- `src/world/` draws the scenery and sprites at build time as inline SVG.
- `src/components/world/` renders the five locations; `src/scripts/world.ts`
  picks the mode and wires `camera.ts` (world mode), `stroll.ts` (postcard
  mode) and `party.ts` (the walking sprite both share).
- `npm test` builds and runs `node:test` checks against `dist/index.html`
  (content rules, accessibility, layout regressions, a 120 KB gzip budget).
- Node 24 (`.nvmrc`). Working design specs and plans stay local in
  `docs/superpowers/` (git-ignored); durable decisions belong in this wiki.

## Evidence

- `src/data/site.ts`
- `src/pages/index.astro`
- `tests/site.test.mjs`
- `README.md`

## Retrieval hints

stack, astro, entrypoint, where is the copy, how to run tests, purpose of site
