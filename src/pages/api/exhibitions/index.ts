import type { APIRoute } from 'astro';
import { requireAdmin } from '../../../lib/auth';
import { createExhibition, listExhibitions } from '../../../lib/store';
import type { ExhibitionStatus } from '../../../types/gallery';

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

export const GET: APIRoute = async ({ cookies }) => {
  const auth = requireAdmin(cookies);
  if ('errorResponse' in auth) return auth.errorResponse;
  return json({ exhibitions: listExhibitions(true) });
};

export const POST: APIRoute = async ({ request, cookies }) => {
  const auth = requireAdmin(cookies);
  if ('errorResponse' in auth) return auth.errorResponse;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ error: 'Invalid JSON request body.' }, 400);
  }

  const title = String(body.title || '').trim();
  const season = String(body.season || '').trim();
  const coverImage = String(body.coverImage || '').trim();

  if (!title) {
    return json({ error: 'Exhibition title is required.' }, 400);
  }
  if (
    coverImage &&
    !coverImage.startsWith('https://') &&
    !coverImage.startsWith('/api/uploads/')
  ) {
    return json({ error: 'Cover image URL must use HTTPS or an uploaded gallery image.' }, 400);
  }

  const rawStatus = String(body.status || 'current');
  const status: ExhibitionStatus =
    rawStatus === 'past' || rawStatus === 'upcoming' || rawStatus === 'draft'
      ? rawStatus
      : 'current';

  const exhibition = createExhibition({
    title,
    season,
    kicker: String(body.kicker || '').trim() || `YOU ARE WALKING PAST · ${season || title}`.toUpperCase(),
    cta: String(body.cta || '').trim() || 'ENTER THE COLLECTION →',
    description: String(body.description || '').trim(),
    coverImage:
      coverImage ||
      'https://images.unsplash.com/photo-1578301978693-85fa9c0320b9?auto=format&fit=crop&w=850&h=1144&q=85',
    status,
    isPrimary: Boolean(body.isPrimary)
  });

  return json({ exhibition }, 201);
};
