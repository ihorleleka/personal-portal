import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://ihorleleka.dev',
  output: 'static',
  // No code blocks on the site; Shiki's inline styles would break the CSP.
  markdown: { syntaxHighlight: false },
  security: {
    // Astro hashes every inline <script> and <style> into a CSP <meta> per
    // page. Directives a <meta> policy cannot carry (frame-ancestors) live in
    // public/_headers.
    csp: {
      algorithm: 'SHA-256',
      directives: [
        "default-src 'none'",
        "base-uri 'none'",
        "form-action 'none'",
        "object-src 'none'",
        "connect-src 'self'",
        "img-src 'self' data:",
        // fontsource ships some small woff files inlined as data: URIs
        "font-src 'self' data:",
        "manifest-src 'self'",
        'upgrade-insecure-requests',
      ],
      styleDirective: {
        // Scenes are positioned with inline style="--x:…" custom properties.
        resources: ["'self'", { resource: "'unsafe-inline'", kind: 'attribute' }],
      },
    },
  },
});
