import type { APIRoute } from 'astro';
import { requireAdmin } from '../../../lib/auth';
import { deleteArtwork, getArtworkById, updateArtwork } from '../../../lib/store';
import type { ArtworkStatus, ArtworkType } from '../../../types/gallery';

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
    return json({ error: 'Invalid artwork ID.' }, 400);
  }

  const existing = getArtworkById(id);
  if (!existing) {
    return json({ error: 'Artwork not found.' }, 404);
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ error: 'Invalid JSON request body.' }, 400);
  }

  if (body.price !== undefined && (!Number.isFinite(Number(body.price)) || Number(body.price) <= 0)) {
    return json({ error: 'Price must be greater than zero.' }, 400);
  }

  if (body.imageUrl !== undefined) {
    const url = String(body.imageUrl).trim();
    if (!url.startsWith('https://') && !url.startsWith('/api/uploads/')) {
      return json({ error: 'Image URL must use HTTPS or an uploaded gallery image.' }, 400);
    }
  }

  let status: ArtworkStatus | undefined;
  if (body.status !== undefined) {
    const s = String(body.status);
    status = s === 'limited' || s === 'sold_out' ? s : 'available';
  }

  let artworkType: ArtworkType | undefined;
  if (body.artworkType !== undefined) {
    artworkType = body.artworkType === 'original' ? 'original' : 'print';
  }

  const exhibitionId =
    body.exhibitionId !== undefined
      ? body.exhibitionId === null || body.exhibitionId === ''
        ? null
        : Number(body.exhibitionId)
      : undefined;

  const updated = updateArtwork(id, {
    title: body.title !== undefined ? String(body.title) : undefined,
    artist: body.artist !== undefined ? String(body.artist) : undefined,
    year: body.year !== undefined ? Number(body.year) : undefined,
    price: body.price !== undefined ? Number(body.price) : undefined,
    medium: body.medium !== undefined ? String(body.medium) : undefined,
    imageUrl: body.imageUrl !== undefined ? String(body.imageUrl) : undefined,
    sheetIndex: body.sheetIndex !== undefined ? Number(body.sheetIndex) : undefined,
    description: body.description !== undefined ? String(body.description) : undefined,
    artistBio: body.artistBio !== undefined ? String(body.artistBio) : undefined,
    provenance: body.provenance !== undefined ? String(body.provenance) : undefined,
    featured: body.featured !== undefined ? Boolean(body.featured) : undefined,
    discountPercent: body.discountPercent !== undefined ? Number(body.discountPercent) : undefined,
    promoBadge: body.promoBadge !== undefined ? String(body.promoBadge) : undefined,
    status,
    editionStock: body.editionStock !== undefined ? Number(body.editionStock) : undefined,
    displayOrder: body.displayOrder !== undefined ? Number(body.displayOrder) : undefined,
    visible: body.visible !== undefined ? Boolean(body.visible) : undefined,
    exhibitionId:
      exhibitionId === undefined
        ? undefined
        : exhibitionId === null || !Number.isFinite(exhibitionId)
          ? null
          : exhibitionId,
    artworkType,
    originalDimensions:
      body.originalDimensions !== undefined ? String(body.originalDimensions) : undefined
  });

  return json({ artwork: updated });
};

export const DELETE: APIRoute = async ({ params, cookies }) => {
  const auth = requireAdmin(cookies);
  if ('errorResponse' in auth) return auth.errorResponse;

  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return json({ error: 'Invalid artwork ID.' }, 400);
  }

  const deleted = deleteArtwork(id);
  if (!deleted) {
    return json({ error: 'Artwork not found.' }, 404);
  }

  return json({ ok: true });
};
