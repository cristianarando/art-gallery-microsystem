import type { APIRoute } from 'astro';
import { requireAdmin } from '../../../lib/auth';
import { updateOrderStatus } from '../../../lib/store';
import type { OrderStatus } from '../../../types/gallery';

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
    return json({ error: 'Invalid order ID.' }, 400);
  }

  let body: { status?: string };
  try {
    body = (await request.json()) as { status?: string };
  } catch {
    return json({ error: 'Invalid JSON request body.' }, 400);
  }

  const allowed: OrderStatus[] = ['pending', 'confirmed', 'shipped', 'cancelled'];
  if (!body.status || !allowed.includes(body.status as OrderStatus)) {
    return json({ error: 'Invalid order status.' }, 400);
  }

  try {
    const updated = updateOrderStatus(id, body.status as OrderStatus);
    if (!updated) {
      return json({ error: 'Order not found.' }, 404);
    }
    return json({ order: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to update order.';
    return json({ error: msg }, 400);
  }
};
