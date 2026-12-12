import type { APIRoute } from 'astro';
import { requireAdmin } from '../../../lib/auth';
import { deleteExhibition, getExhibitionById, updateExhibition } from '../../../lib/store';
import type { ExhibitionStatus } from '../../../types/gallery';

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

export const PUT: APIRoute = async ({ params, request, cookies }) => {
  const auth = requireAdmin(cookies);
  if ('errorResponse' in auth) return auth.errorResponse;

  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return json({ error: 'Invalid exhibition ID.' }, 400);
  }

  const existing = getExhibitionById(id);
  if (!existing) {
    return json({ error: 'Exhibition not found.' }, 404);
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ error: 'Invalid JSON request body.' }, 400);
  }

  if (body.coverImage !== undefined) {
    const url = String(body.coverImage).trim();
    if (url && !url.startsWith('https://') && !url.startsWith('/api/uploads/')) {
      return json({ error: 'Cover image URL must use HTTPS or an uploaded gallery image.' }, 400);
    }
  }

  let status: ExhibitionStatus | undefined;
  if (body.status !== undefined) {
    const s = String(body.status);
    status = s === 'past' || s === 'upcoming' || s === 'draft' ? s : 'current';
  }

  const updated = updateExhibition(id, {
    title: body.title !== undefined ? String(body.title) : undefined,
    season: body.season !== undefined ? String(body.season) : undefined,
    kicker: body.kicker !== undefined ? String(body.kicker) : undefined,
    cta: body.cta !== undefined ? String(body.cta) : undefined,
    description: body.description !== undefined ? String(body.description) : undefined,
    coverImage: body.coverImage !== undefined ? String(body.coverImage) : undefined,
    status,
    isPrimary: body.isPrimary !== undefined ? Boolean(body.isPrimary) : undefined,
    displayOrder: body.displayOrder !== undefined ? Number(body.displayOrder) : undefined
  });

  return json({ exhibition: updated });
};

export const DELETE: APIRoute = async ({ params, cookies }) => {
  const auth = requireAdmin(cookies);
  if ('errorResponse' in auth) return auth.errorResponse;

  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return json({ error: 'Invalid exhibition ID.' }, 400);
  }

  const res = deleteExhibition(id);
  if (!res.ok) {
    return json({ error: res.error || 'Could not delete exhibition.' }, 400);
  }

  return json({ ok: true });
};
