import type { APIRoute } from 'astro';
import { getExhibitionSettings } from '../lib/store';

export const GET: APIRoute = () => {
  const settings = getExhibitionSettings();
  const svgIcon =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 192 192'%3E%3Crect width='192' height='192' rx='36' fill='%23F4F2EE'/%3E%3Ccircle cx='96' cy='96' r='48' fill='none' stroke='%23171615' stroke-width='12'/%3E%3C/svg%3E";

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
        src: svgIcon,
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
