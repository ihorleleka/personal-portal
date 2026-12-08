import type { APIRoute } from 'astro';
import { profile } from '../data/site';

export const GET: APIRoute = () =>
  new Response(
    JSON.stringify(
      {
        name: `${profile.name} · Solutions Architect`,
        short_name: profile.name,
        start_url: '/',
        display: 'browser',
        background_color: '#0b0814',
        theme_color: '#0b0814',
        icons: [
          { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' },
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      null,
      2,
    ),
    { headers: { 'Content-Type': 'application/manifest+json' } },
  );
