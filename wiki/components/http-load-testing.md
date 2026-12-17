---
id: http-load-testing
kind: reference
scope: project-specific
status: active
last_verified: 2026-12-16
applies_to:
  - forge
  - http-load-testing
relations:
  - owns: http-load-testing
  - depends_on: components/forge.md
---

# HTTP Load Testing page (/forge/http-load-testing/)

## Use this when

You change the HTTP Load Testing page, its wizard, its copy, its share links,
or how the portal loads the `http-load-testing/` submodule.

## Summary

A static command builder: a four-step wizard (What, Pages, Traffic, Run) in
plain words that ends in a live `npx @ihorleleka/http-load-testing@latest ...`
command with copy buttons. The page never sends a request to any target; the
user runs the command on their own machine. Fully static, no Worker code.

## Key facts

- The page and the CLI cannot drift: the form builds an argv, which the CLI's
  own `parseArgs` validates and its `toArgv`/`quoteArgv`/`buildCommand`
  render. To add or change an option, change `OPTION_SPECS` in the CLI repo
  only; the wizard lists every spec it does not handle itself under
  "Advanced options" (`advancedSpecs`).
- Wiring: core is imported as `@http-load-testing/core`
  (`http-load-testing/src/core/index.ts`) through a Vite alias in
  `astro.config.mjs` and a Node hook in `tests/register-alias.mjs`, the same
  way as `@agent-bundler/core`. `scripts/ensure-submodule.mjs` fetches both
  submodules before a build.
- Layers: pure logic in `src/scripts/forge/loadtest.ts` (no DOM, tested by
  `tests/loadtest-state.test.mjs`), one Svelte 5 island
  `LoadTestWizard.svelte` (controls disabled until it mounts, with a noscript
  note and a readable guide), copy in `loadTesting` in `src/data/forge.ts`.
- Plain-words errors: `UsageError` messages from the core are mapped to
  friendly text per field; the milliseconds target rejects `0.3` on purpose.
  Include/exclude patterns are checked by the wizard because the CLI parser
  accepts any text there.
- Heavy scenarios (breaking point, surge, endurance) show a stronger warning;
  `--yes` is added only when the "skip the YES confirmation" box is ticked
  (default off).
- Share link: `#t=1.<base64url(deflate-raw(state JSON))>`, mirrored with
  `history.replaceState`. Decoding is strict (known keys and types only,
  forbidden keys refused, inflated size capped at 100 KB) and a bad link shows
  a banner and keeps the form usable.
- Budget: JavaScript of this page only (`tests/helpers/budget.mjs` follows the
  page's own chunks) stays at or under 80 KB gzip. The wizard must not import
  `actions.ts`, which pulls the Agent Bundler core. The Agent Bundler budget
  (250 KB) is measured the same way, per page.
- Until the CLI package is published to npm, the command on the page does not
  run for visitors.

## Evidence

- `src/scripts/forge/loadtest.ts`
- `src/components/forge/LoadTestWizard.svelte`
- `tests/loadtest-state.test.mjs`
- `tests/loadtest-page.test.mjs`
- `tests/helpers/budget.mjs`

## Retrieval hints

load testing page, command builder, wizard, share link `#t=`, advanced options,
`@http-load-testing/core`, submodule, JS budget per page.
