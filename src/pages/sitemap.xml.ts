import type { APIRoute } from 'astro';
import { SITE_URL } from '../seo/meta';

/** The home page, the Forge hub and its product pages; the 404 page is noindex and stays out. */
export const GET: APIRoute = () =>
  new Response(
    [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      `  <url><loc>${SITE_URL}</loc></url>`,
      `  <url><loc>${SITE_URL}forge/</loc></url>`,
      `  <url><loc>${SITE_URL}forge/agent-bundler/</loc></url>`,
      `  <url><loc>${SITE_URL}forge/http-load-testing/</loc></url>`,
      '</urlset>',
      '',
    ].join('\n'),
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
