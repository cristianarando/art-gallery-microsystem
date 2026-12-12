import type { APIRoute } from 'astro';
import { requireAdmin } from '../../../lib/auth';
import { createInquiry, getDashboardStats, listInquiries } from '../../../lib/store';
import type { InquiryType, OrderChannel } from '../../../types/gallery';

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

export const GET: APIRoute = async ({ cookies }) => {
  const auth = requireAdmin(cookies);
  if ('errorResponse' in auth) return auth.errorResponse;
  return json({
    inquiries: listInquiries(),
    stats: getDashboardStats()
  });
};

export const POST: APIRoute = async ({ request }) => {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ error: 'Invalid JSON request body.' }, 400);
  }

  const customerName = String(body.customerName || '').trim();
  const customerEmail = String(body.customerEmail || '').trim();
  if (!customerName || !customerEmail) {
    return json({ error: 'Please provide your name and email address.' }, 400);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
    return json({ error: 'Please provide a valid email address.' }, 400);
  }

  const rawType = String(body.type || 'advisory');
  const type: InquiryType = rawType === 'similar_work' ? 'similar_work' : 'advisory';

  const rawChannel = String(body.channel || 'direct');
  const channel: OrderChannel =
    rawChannel === 'whatsapp' || rawChannel === 'email' ? rawChannel : 'direct';

  try {
    const result = createInquiry({
      type,
      artworkId: body.artworkId != null ? Number(body.artworkId) : null,
      artworkTitle: String(body.artworkTitle || ''),
      customerName,
      customerEmail,
      customerPhone: String(body.customerPhone || ''),
      roomContext: String(body.roomContext || ''),
      budgetRange: String(body.budgetRange || ''),
      message: String(body.message || ''),
      channel
    });
    return json(result, 201);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to save curatorial inquiry.';
    return json({ error: msg }, 400);
  }
};
