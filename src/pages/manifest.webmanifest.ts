import type { APIRoute } from 'astro';
import { formatBrandDisplayName, getBrandInitial, guessImageMime } from '../lib/brand';
import { getExhibitionSettings } from '../lib/store';

export const GET: APIRoute = () => {
  const settings = getExhibitionSettings();
  const displayName = formatBrandDisplayName(settings.brand);
  const initial = getBrandInitial(settings.brand);
  const customFavicon = (settings.faviconUrl || '').trim();

  const icons = customFavicon
    ? [
        {
          src: customFavicon,
          sizes: 'any',
          type: guessImageMime(customFavicon) || 'image/png',
          purpose: 'any'
        },
        {
          src: `/favicon.svg?b=${encodeURIComponent(initial)}`,
          sizes: 'any',
          type: 'image/svg+xml',
          purpose: 'any'
        }
      ]
    : initial === 'A'
      ? [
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
      : [
          {
            src: `/favicon.svg?b=${encodeURIComponent(initial)}`,
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any'
          }
        ];

  const manifest = {
    name: `${displayName} — 3D Viewing Room & Collector Catalog`,
    short_name: settings.brand,
    description: settings.description,
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#F4F2EE',
    theme_color: '#171615',
    icons
  };

  return new Response(JSON.stringify(manifest, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/manifest+json; charset=utf-8',
      'Cache-Control': 'public, max-age=60, must-revalidate'
    }
  });
};
