---
id: seo
kind: reference
scope: project-specific
status: active
last_verified: 2026-12-08
applies_to:
  - seo
  - head
relations:
  - owns: seo
  - depends_on: components/pixel-art-world.md
  - implements: rules/content-and-privacy.md
---

# SEO, Social Cards and Crawler Files

## Use this when

You change the page head, the social preview, structured data, or the files
crawlers and AI engines read (robots, sitemap, llms.txt).

## Summary

All search, social and AI metadata is generated at build time from
`src/data/site.ts`, so it cannot drift from the page. Images are rasterized from
the site's own pixel art by a tiny in-repo PNG encoder; there are no image
dependencies.

## Key facts

- `src/seo/meta.ts` owns the home title (max 60 chars), description
  (70-160 chars), JSON-LD graph (WebSite, ProfilePage, Person,
  SoftwareSourceCode per project) and `llms.txt` text.
- `src/layouts/Base.astro` renders robots, canonical, Open Graph (`profile`),
  Twitter `summary_large_image`, `rel="me"` identity links, manifest and icons.
  The 404 page stays `noindex` with no JSON-LD.
- Endpoints in `src/pages/*.ts` emit `og.png` (1200x630: Lab crop plus the
  portrait name plate), `avatar.png` (Person image), PNG icons, `robots.txt`,
  `sitemap.xml`, `llms.txt` and `site.webmanifest`.
- `og:image` must be absolute (`https://ihorleleka.dev/og.png`), so link
  previews of localhost or an undeployed branch show no image. Check previews
  after deploying.
- The PNG encoder uses `CompressionStream('deflate')`, not `node:zlib`: the
  project has no Node type definitions and `astro check` must stay clean.
- `llms.txt` and the JSON-LD fall under the content and privacy rule too; the
  leak test reads `llms.txt`.

## Evidence

- `src/seo/meta.ts#homeStructuredData`
- `src/seo/images.ts#ogImage`
- `src/seo/raster.ts#Bitmap`
- `src/layouts/Base.astro`
- `tests/site.test.mjs`

## Retrieval hints

seo, open graph, og image, twitter card, json-ld, schema.org, robots.txt, sitemap, llms.txt, social preview, crawler
