---
id: deploy
kind: runbook
scope: project-specific
status: active
last_verified: 2026-12-08
applies_to:
  - deployment
---

# Deploy to Cloudflare

## Use this when

You set up, change or debug the production deployment of ihorleleka.dev, or the Cloudflare build fails.

## Steps

1. Run `npm test` locally; it builds and checks `dist/`.
2. Cloudflare builds from the GitHub repository with build command
   `npm run build` and deploy command `npx wrangler deploy`, root `/`.
   `wrangler.jsonc` serves `dist/` as static assets (no Worker code) with the
   404 page for unknown paths; its `name` (`personal-portal`) must match the
   project name in the dashboard. `public/_headers` sets security and cache
   headers. Set `NODE_VERSION=24` only if the build ignores `.nvmrc`.
3. Every push to the production branch redeploys; other branches get preview
   versions.
4. Custom domain: the domain is on Cloudflare Registrar, so add it under the
   Worker's Domains & Routes; DNS and TLS are created automatically.
   Optionally add `www` and redirect it to the apex.

## Do not

- Do not add Worker code, a server adapter, server functions, third-party redirects or analytics snippets;
  the site stays fully static.

## Evidence

- `README.md`
- `wrangler.jsonc`
- `public/_headers`
- `astro.config.mjs`
- `.nvmrc`

## Retrieval hints

deploy, cloudflare, wrangler, workers static assets, cloudflare pages, custom domain, dns, production, preview url, node version
