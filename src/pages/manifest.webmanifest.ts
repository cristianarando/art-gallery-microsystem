import type { APIRoute } from 'astro';
import { getExhibitionSettings } from '../lib/store';

export const GET: APIRoute = () => {
  const settings = getExhibitionSettings();

  const manifest = {
    name: `${settings.brand} Gallery — 3D Viewing Room & Collector Catalog`,
    short_name: settings.brand,
    description: settings.description,
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#F4F2EE',
    theme_color: '#171615',
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any'
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any maskable'
      },
      {
        src: '/favicon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any'
      }
    ]
  };

  return new Response(JSON.stringify(manifest, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/manifest+json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600'
    }
  });
};
