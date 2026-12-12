import type { APIRoute } from 'astro';
import { requireAdmin } from '../../../lib/auth';
import { formatBrandDisplayName } from '../../../lib/brand';
import { createArtwork, getAllArtworks, getExhibitionSettings } from '../../../lib/store';
import type { ArtworkStatus, ArtworkType } from '../../../types/gallery';

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

export const GET: APIRoute = async ({ cookies }) => {
  const auth = requireAdmin(cookies);
  if ('errorResponse' in auth) return auth.errorResponse;
  return json({ artworks: getAllArtworks() });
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
  const artist = String(body.artist || '').trim();
  const medium = String(body.medium || '').trim();
  const imageUrl = String(body.imageUrl || '').trim();
  const price = Number(body.price);
  const year = Number(body.year) || new Date().getFullYear();

  if (!title || !artist || !medium || !imageUrl) {
    return json({ error: 'Title, artist, medium, and artwork image are required.' }, 400);
  }
  if (!Number.isFinite(price) || price <= 0) {
    return json({ error: 'Price must be greater than zero.' }, 400);
  }
  if (!imageUrl.startsWith('https://') && !imageUrl.startsWith('/api/uploads/')) {
    return json({ error: 'Image URL must use HTTPS or an uploaded gallery image.' }, 400);
  }

  const rawStatus = String(body.status || 'available');
  const status: ArtworkStatus =
    rawStatus === 'limited' || rawStatus === 'sold_out' ? rawStatus : 'available';
  const artworkType: ArtworkType = body.artworkType === 'original' ? 'original' : 'print';
  const exhibitionId =
    body.exhibitionId !== undefined && body.exhibitionId !== null && body.exhibitionId !== ''
      ? Number(body.exhibitionId)
      : undefined;

  const brandDisplay = formatBrandDisplayName(getExhibitionSettings().brand);
  const artwork = createArtwork({
    title,
    artist,
    year,
    price,
    medium,
    imageUrl,
    sheetIndex: Number(body.sheetIndex ?? 0),
    description:
      String(body.description || '').trim() ||
      `${title} by ${artist}, presented on museum archival stock.`,
    artistBio: String(body.artistBio || '').trim() || `${artist} — contemporary studio artist.`,
    provenance: String(body.provenance || '').trim() || `${brandDisplay} Curated Archive.`,
    featured: Boolean(body.featured),
    discountPercent: Number(body.discountPercent ?? 0),
    promoBadge: String(body.promoBadge || ''),
    status,
    editionStock: Number(body.editionStock ?? (artworkType === 'original' ? 1 : 15)),
    visible: body.visible !== false,
    exhibitionId: exhibitionId && Number.isFinite(exhibitionId) ? exhibitionId : undefined,
    artworkType,
    originalDimensions: String(body.originalDimensions || '')
  });

  return json({ artwork }, 201);
};
