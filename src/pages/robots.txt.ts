import type { APIRoute } from 'astro';
import { SITE_URL } from '../seo/meta';

/** Everything is public: search engines and AI crawlers are welcome. */
export const GET: APIRoute = () =>
  new Response(['User-agent: *', 'Allow: /', '', `Sitemap: ${new URL('/sitemap.xml', SITE_URL).href}`, ''].join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
