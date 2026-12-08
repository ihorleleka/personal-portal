# ihorleleka.dev

One-page, fully static personal site for Ihor Leleka, built with [Astro](https://astro.build) in a dark neon 8/16-bit style. No client framework, no third-party requests: fonts are self-hosted via `@fontsource`.

All copy lives in [`src/data/site.ts`](src/data/site.ts). The home page is a 16-bit side-scrolling world: scenes are drawn in code at build time (`src/world/`, inline SVG, no images), `src/components/world/` renders the locations, and `src/scripts/world.ts` turns vertical scroll into a horizontal camera pan on large landscape screens. Phones, reduced motion and no-JS get the same scenes as stacked "postcards" with all text inline. See [the design](docs/superpowers/specs/2026-12-08-side-scroller-world-design.md).

Search, social and AI metadata is generated at build time from the same data (`src/seo/`): Open Graph and Twitter cards with a pixel-art `og.png`, JSON-LD, `robots.txt`, `sitemap.xml`, `llms.txt`, a web manifest and PNG icons.

## Develop

Requires Node 24 (see `.nvmrc`).

```sh
npm install
npm run dev      # http://localhost:4321
npm test         # builds, then runs node:test against dist/index.html
npm run check    # astro check (types)
npm run build    # static output in dist/
```

## Deploy to Cloudflare

The site is static. [`wrangler.jsonc`](wrangler.jsonc) serves `dist/` as Workers static assets (no Worker code), and [`public/_headers`](public/_headers) sets security and cache headers.

1. In the Cloudflare dashboard go to **Workers & Pages → Create → Import a repository** and pick the GitHub repository.
2. Build settings:
   - Build command: `npm run build`
   - Deploy command: `npx wrangler deploy`
   - Root directory: `/`
   - The project name must be `personal-portal` (the `name` in `wrangler.jsonc`), or change one to match the other.
   - Node 24 comes from `.nvmrc`; set `NODE_VERSION=24` only if the build ignores it.
3. Save and deploy. Every push to the production branch redeploys; other branches get preview versions.

To deploy by hand: `npm run build && npx wrangler deploy`.

### Custom domain

`ihorleleka.dev` is registered at Cloudflare Registrar, so DNS is already on Cloudflare and records are created automatically.

1. Open the Worker → **Settings → Domains & Routes → Add → Custom domain**.
2. Enter `ihorleleka.dev` and confirm. Cloudflare adds the DNS record and issues the TLS certificate (usually within a few minutes).
3. Optionally add `www.ihorleleka.dev` the same way and redirect it to the apex domain.
