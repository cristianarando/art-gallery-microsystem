import type { APIRoute } from 'astro';
import { requireAdmin } from '../../lib/auth';
import { isValidBrandAssetUrl } from '../../lib/brand';
import { updateExhibitionSettings } from '../../lib/store';
import type { PromoCode } from '../../types/gallery';

export const PUT: APIRoute = async ({ request, cookies }) => {
  const auth = requireAdmin(cookies);
  if ('errorResponse' in auth) return auth.errorResponse;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON request body.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const logoUrl = body.logoUrl !== undefined ? String(body.logoUrl).trim() : undefined;
  const faviconUrl = body.faviconUrl !== undefined ? String(body.faviconUrl).trim() : undefined;
  const ogImageUrl = body.ogImageUrl !== undefined ? String(body.ogImageUrl).trim() : undefined;

  for (const candidate of [logoUrl, faviconUrl, ogImageUrl]) {
    if (candidate !== undefined && !isValidBrandAssetUrl(candidate)) {
      return new Response(
        JSON.stringify({
          error: 'Brand asset URL must be an uploaded gallery image or valid HTTPS URL.'
        }),
        {
          status: 400,
          headers: { 'Content-Type': 'application/json' }
        }
      );
    }
  }

  const result = updateExhibitionSettings({
    brand: body.brand !== undefined ? String(body.brand) : undefined,
    logoUrl,
    faviconUrl,
    ogImageUrl,
    title: body.title !== undefined ? String(body.title) : undefined,
    pageTitle: body.pageTitle !== undefined ? String(body.pageTitle) : undefined,
    kicker: body.kicker !== undefined ? String(body.kicker) : undefined,
    cta: body.cta !== undefined ? String(body.cta) : undefined,
    description: body.description !== undefined ? String(body.description) : undefined,
    promoBannerEnabled:
      body.promoBannerEnabled !== undefined ? Boolean(body.promoBannerEnabled) : undefined,
    promoBannerText:
      body.promoBannerText !== undefined ? String(body.promoBannerText) : undefined,
    whatsappNumber: body.whatsappNumber !== undefined ? String(body.whatsappNumber) : undefined,
    contactEmail: body.contactEmail !== undefined ? String(body.contactEmail) : undefined,
    freeShippingThresholdUsd:
      body.freeShippingThresholdUsd !== undefined
        ? Number(body.freeShippingThresholdUsd)
        : undefined,
    rolledShippingFeeUsd:
      body.rolledShippingFeeUsd !== undefined ? Number(body.rolledShippingFeeUsd) : undefined,
    framedShippingFeeUsd:
      body.framedShippingFeeUsd !== undefined ? Number(body.framedShippingFeeUsd) : undefined,
    promoCodes: Array.isArray(body.promoCodes) ? (body.promoCodes as PromoCode[]) : undefined
  });

  return new Response(JSON.stringify(result), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  });
};
