import type { APIRoute } from 'astro';
import { ogImage } from '../seo/images';

/** Social preview card (Open Graph / Twitter), 1200x630. */
export const GET: APIRoute = async () => new Response(await ogImage(), { headers: { 'Content-Type': 'image/png' } });
