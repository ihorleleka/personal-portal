import type { APIRoute } from 'astro';
import { llmsTxt } from '../seo/meta';

/** Plain-text summary for AI engines (https://llmstxt.org). */
export const GET: APIRoute = () => new Response(llmsTxt(), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
