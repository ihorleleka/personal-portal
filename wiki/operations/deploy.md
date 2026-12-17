---
id: deploy
kind: runbook
scope: project-specific
status: active
last_verified: 2026-12-13
applies_to:
  - deployment
relations:
  - owns: deployment
  - depends_on: forge
  - implements: rules/content-and-privacy.md
---

# Deploy to Cloudflare

## Use this when

You set up, change or debug the production deployment of ihorleleka.dev, or the Cloudflare build fails.

## Steps

1. Run `npm test` locally; it builds and checks `dist/`.
2. Cloudflare builds from the GitHub repository with build command
   `npm run build` and deploy command `npx wrangler deploy`, root `/`.
   Workers Builds clones without git submodules, so `prebuild`
   (`scripts/ensure-submodule.mjs`) runs `git submodule update --init --depth 1`
   when `agent-bundler/` is empty; without it the build fails with
   "Could not load agent-bundler/src/core/index.ts". The submodule is public
   (https), so no credentials are needed.
   `wrangler.jsonc` serves `dist/` as static assets (no Worker code) with the
   404 page for unknown paths; its `name` (`personal-portal`) must match the
   project name in the dashboard. `public/_headers` sets security and cache
   headers. Set `NODE_VERSION=24` only if the build ignores `.nvmrc`.
3. Every push to the production branch redeploys; other branches get preview
   versions through `wrangler preview`, which fails ("missing a `previews`
   block") unless `wrangler.jsonc` has a `previews` block (empty is fine).
4. Custom domain: the domain is on Cloudflare Registrar, so add it under the
   Worker's Domains & Routes; DNS and TLS are created automatically.
   Optionally add `www` and redirect it to the apex.

## Content Security Policy

- Astro's `security.csp` (in `astro.config.mjs`) writes a per-page CSP
  `<meta>` with `default-src 'none'` and SHA-256 hashes for the scripts and
  styles it bundles. Inline style attributes are allowed via
  `style-src-attr 'unsafe-inline'` (scenes use `style="--x:…"`).
  `connect-src` stays `'self'`, not `'none'`: Lighthouse fetches
  `/robots.txt` from inside the page and fails its SEO audit when blocked.
- Astro does not hash `is:inline` scripts: render them with
  `inlineScript(Astro, code)` from `src/csp.ts` and `set:html`, or the browser
  blocks them. `define:vars` scripts cannot be hashed this way; avoid them.
- `public/_headers` adds what a `<meta>` policy cannot: `frame-ancestors 'none'`
  (plus `X-Frame-Options: DENY`). Browsers enforce both policies.
- `tests/site.test.mjs` fails if an inline script is not in the policy.
- Keep Cloudflare **JavaScript Detections** (Bot Fight Mode / Bot Management)
  off for this zone. It injects an inline `window.__CF$cv$params=…` script whose
  content changes per request, so no hash can allow it and the CSP blocks it
  (console error "Executing inline script violates … script-src").

## Do not

- Do not add Worker code, a server adapter, server functions, third-party redirects or analytics snippets;
  the site stays fully static.

## Evidence

- `README.md`
- `wrangler.jsonc`
- `public/_headers`
- `src/csp.ts`
- `astro.config.mjs`
- `.nvmrc`
- `scripts/ensure-submodule.mjs`
- `.gitmodules`

## Retrieval hints

deploy, cloudflare, wrangler, workers static assets, cloudflare pages, custom domain, dns, production, preview url, node version, submodule, agent-bundler, build failed
