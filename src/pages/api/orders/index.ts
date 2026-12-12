import type { APIRoute } from 'astro';
import { requireAdmin } from '../../../lib/auth';
import { createOrder, getDashboardStats, listOrders } from '../../../lib/store';
import type { CurrencyCode, OrderChannel } from '../../../types/gallery';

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
    orders: listOrders(),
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
  const shippingAddress = String(body.shippingAddress || '').trim();
  const shippingCity = String(body.shippingCity || '').trim();
  const shippingCountry = String(body.shippingCountry || '').trim();

  if (!customerName || !customerEmail || !shippingAddress || !shippingCity || !shippingCountry) {
    return json(
      { error: 'Please complete your name, email, and delivery address details.' },
      400
    );
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
    return json({ error: 'Please provide a valid email address.' }, 400);
  }

  if (!Array.isArray(body.items) || body.items.length === 0) {
    return json({ error: 'Your bag is empty.' }, 400);
  }

  const rawChannel = String(body.channel || 'direct');
  const channel: OrderChannel =
    rawChannel === 'whatsapp' || rawChannel === 'email' ? rawChannel : 'direct';

  const currency: CurrencyCode = 'USD';

  try {
    const items = body.items.map((item) => {
      const rec = item as Record<string, unknown>;
      return {
        artworkId: Number(rec.artworkId),
        paper: String(rec.paper || ''),
        size: String(rec.size || ''),
        signature: String(rec.signature || ''),
        frame: String(rec.frame || ''),
        qty: Math.max(1, Math.min(20, Math.round(Number(rec.qty) || 1)))
      };
    });

    const result = createOrder({
      customerName,
      customerEmail,
      customerPhone: String(body.customerPhone || ''),
      shippingAddress,
      shippingCity,
      shippingCountry,
      notes: String(body.notes || ''),
      channel,
      currency,
      promoCode: String(body.promoCode || ''),
      items
    });

    return json(result, 201);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to process order.';
    return json({ error: message }, 400);
  }
};
