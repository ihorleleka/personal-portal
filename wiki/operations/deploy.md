---
id: deploy
kind: runbook
scope: project-specific
status: active
last_verified: 2026-12-08
applies_to:
  - deployment
---

# Deploy to Cloudflare Pages

## Use this when

You set up, change or debug the production deployment of ihorleleka.dev.

## Steps

1. Run `npm test` locally; it builds and checks `dist/`.
2. The Cloudflare Pages project is connected to the GitHub repository: preset
   Astro, build command `npm run build`, output directory `dist`. Set
   `NODE_VERSION=24` only if Pages ignores `.nvmrc`.
3. Every push to the production branch redeploys; other branches get preview
   URLs.
4. Custom domain: the domain is on Cloudflare Registrar, so add it under the
   Pages project's Custom domains; DNS and TLS are created automatically.
   Optionally add `www` and redirect it to the apex.

## Do not

- Do not add server functions, third-party redirects or analytics snippets;
  the site stays fully static.

## Evidence

- `README.md`
- `astro.config.mjs`
- `.nvmrc`

## Retrieval hints

deploy, cloudflare pages, custom domain, dns, production, preview url, node version
