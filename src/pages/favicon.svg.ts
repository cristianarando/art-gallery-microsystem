import type { APIRoute } from 'astro';
import { buildDynamicFaviconSvg } from '../lib/brand';
import { getExhibitionSettings } from '../lib/store';

export const GET: APIRoute = () => {
  const settings = getExhibitionSettings();
  const svg = buildDynamicFaviconSvg(settings.brand);

  return new Response(svg, {
    status: 200,
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=60, must-revalidate'
    }
  });
};
