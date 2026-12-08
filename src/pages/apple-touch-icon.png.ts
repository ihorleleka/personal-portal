import type { APIRoute } from 'astro';
import { iconPng } from '../seo/images';

export const GET: APIRoute = async () => new Response(await iconPng(180), { headers: { 'Content-Type': 'image/png' } });
