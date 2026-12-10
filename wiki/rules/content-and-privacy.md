---
id: content-and-privacy
kind: rule
scope: project-specific
status: active
last_verified: 2026-12-10
applies_to:
  - content
---

# Content and Privacy

## Use this when

You add or change any copy, link, image or resource on the site.

## Rule

The site is a personal developer home, not a CV. It links only public work and
never exposes contact or employment details.

## Do

- Keep all copy in `src/data/` (`site.ts` for the home page, `forge.ts` for the
  Forge); facts come from the CV and public READMEs.
- The Forge keeps all data in the browser; it never fetches or sends anything.
- Link GitHub and LinkedIn prominently; link every public project's repo.
- Keep motion skippable (`prefers-reduced-motion`) and text AA-contrast.
- Self-host everything, including fonts.

## Do not

- No email, phone, `mailto:`/`tel:` links, relocation or visa details.
- No employer or client names, no timeline of employers.
- No private repositories (the `IL` search repo stays unlinked).
- No contact form, analytics, cookie banner or third-party requests.
- Copy must read as professional to enterprise clients: no jokes at the
  expense of stakeholders, clients or users, and no "don't care" phrasing.
- No "coming soon" sections, placeholder nav items or invented branding.

## Evidence

- `tests/site.test.mjs`
- `docs/superpowers/specs/2026-12-08-personal-portal-design.md`

## Retrieval hints

privacy, leaks, contact details, email, employer names, private repo, third-party, analytics, allowed content
