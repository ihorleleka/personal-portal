import { defineConfig } from 'astro/config';
import svelte from '@astrojs/svelte';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  site: 'https://ihorleleka.dev',
  output: 'static',
  // The Forge composer (/forge/ only) is a Svelte 5 island.
  integrations: [svelte()],
  // No code blocks on the site; Shiki's inline styles would break the CSP.
  markdown: { syntaxHighlight: false },
  // The CSS is small; inlining it removes a render-blocking request. Astro's
  // CSP hashes inlined <style> blocks.
  build: { inlineStylesheets: 'always' },
  vite: {
    // The framework-free cores live in the agent-bundler and http-load-testing git submodules.
    resolve: {
      alias: {
        '@agent-bundler/core': fileURLToPath(new URL('./agent-bundler/src/core/index.ts', import.meta.url)),
        '@http-load-testing/core': fileURLToPath(new URL('./http-load-testing/src/core/index.ts', import.meta.url)),
      },
    },
    build: {
      // Inline the page scripts (a few KB) to save a request; Astro's CSP
      // hashes them. Never inline fonts: they are preloaded, and font-src
      // stays 'self' without data:.
      assetsInlineLimit: (file) => (file.endsWith('.js') ? true : /\.woff2?$/.test(file) ? false : undefined),
    },
  },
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
        // 'self', not 'none': Lighthouse fetches /robots.txt from the page and
        // fails its SEO audit when blocked. Nothing in the site fetches.
        "connect-src 'self'",
        "img-src 'self'",
        "font-src 'self'",
        "manifest-src 'self'",
        'upgrade-insecure-requests',
      ],
      styleDirective: {
        // Scenes are positioned with inline style="--x:…" custom properties.
        resources: [{ resource: "'unsafe-inline'", kind: 'attribute' }],
      },
    },
  },
});
