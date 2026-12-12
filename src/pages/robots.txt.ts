import type { APIRoute } from 'astro';
import { getSiteOrigin } from '../lib/seo';

export const GET: APIRoute = ({ site }) => {
  const origin = getSiteOrigin(site);
  const body = [
    'User-agent: *',
    'Allow: /',
    'Allow: /api/uploads/',
    'Disallow: /admin',
    'Disallow: /api/',
    '',
    `Sitemap: ${origin}/sitemap.xml`
  ].join('\n');

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600'
    }
  });
};
