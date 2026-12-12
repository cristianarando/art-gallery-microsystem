import type { APIRoute } from 'astro';
import { requireAdmin } from '../../../lib/auth';
import { getDashboardStats, updateInquiryStatus } from '../../../lib/store';
import type { InquiryStatus } from '../../../types/gallery';

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

export const PATCH: APIRoute = async ({ params, request, cookies }) => {
  const auth = requireAdmin(cookies);
  if ('errorResponse' in auth) return auth.errorResponse;

  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return json({ error: 'Invalid inquiry ID.' }, 400);
  }

  let body: { status?: string };
  try {
    body = (await request.json()) as { status?: string };
  } catch {
    return json({ error: 'Invalid JSON request body.' }, 400);
  }

  const allowed: InquiryStatus[] = ['new', 'contacted', 'closed'];
  if (!body.status || !allowed.includes(body.status as InquiryStatus)) {
    return json({ error: 'Invalid inquiry status.' }, 400);
  }

  const updated = updateInquiryStatus(id, body.status as InquiryStatus);
  if (!updated) {
    return json({ error: 'Inquiry not found.' }, 404);
  }

  return json({
    inquiry: updated,
    stats: getDashboardStats()
  });
};
