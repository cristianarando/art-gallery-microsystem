import type { APIRoute } from 'astro';
import { getPublicCatalog } from '../../lib/store';

export const GET: APIRoute = async ({ url }) => {
  const exhibitionSlug = url.searchParams.get('exhibition');
  const catalog = getPublicCatalog(exhibitionSlug);
  return new Response(JSON.stringify(catalog), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store'
    }
  });
};
