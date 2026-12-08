import type { APIRoute } from 'astro';
import { avatarPng } from '../seo/images';

/** Square pixel portrait, used as the schema.org Person image. */
export const GET: APIRoute = async () => new Response(await avatarPng(432), { headers: { 'Content-Type': 'image/png' } });
