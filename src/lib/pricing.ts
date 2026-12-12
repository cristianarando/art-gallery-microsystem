import { formatBrandDisplayName } from './brand';
import type {
  Artwork,
  CalculatedPrice,
  CurrencyCode,
  ExhibitionSettings,
  Inquiry,
  Order,
  PricingOptions,
  PromoCode
} from '../types/gallery';

export const BASE_CURRENCY: CurrencyCode = 'USD';

export interface OptionMeta {
  label: string;
  priceDeltaUsd: number;
  subtitle?: string;
}

export const PAPER_OPTIONS: readonly OptionMeta[] = [
  { label: 'Art Paper', priceDeltaUsd: 0, subtitle: '200 gsm smooth matte' },
  { label: 'Fine Art Paper', priceDeltaUsd: 15, subtitle: '310 gsm cotton rag' },
  { label: 'Recycled Paper', priceDeltaUsd: 5, subtitle: '100% post-consumer' }
];

export interface SizeOptionMeta extends OptionMeta {
  roomScale: number;
  shortCode: string;
}

export const SIZE_OPTIONS: readonly SizeOptionMeta[] = [
  { label: '11.7 × 16.5" (A3)', shortCode: 'A3', priceDeltaUsd: 0, roomScale: 1.0 },
  { label: '16.5 × 23.4" (A2)', shortCode: 'A2', priceDeltaUsd: 25, roomScale: 1.2 },
  { label: '23.4 × 33.1" (A1)', shortCode: 'A1', priceDeltaUsd: 60, roomScale: 1.42 },
  { label: '33.1 × 46.8" (A0)', shortCode: 'A0', priceDeltaUsd: 110, roomScale: 1.66 }
];

export const SIGNATURE_OPTIONS: readonly OptionMeta[] = [
  { label: 'Unsigned', priceDeltaUsd: 0 },
  { label: 'Signed and Numbered', priceDeltaUsd: 45 }
];

export interface FrameOptionMeta extends OptionMeta {
  id: 'unframed' | 'classic' | 'canvas';
  variant: 'plain' | 'oak' | 'ebony';
}

export const FRAME_OPTIONS: readonly FrameOptionMeta[] = [
  { id: 'unframed', label: 'Unframed', variant: 'plain', priceDeltaUsd: 0 },
  { id: 'classic', label: 'Classic Frame', variant: 'oak', priceDeltaUsd: 55 },
  { id: 'canvas', label: 'Framed Canvas', variant: 'ebony', priceDeltaUsd: 75 }
];

export function getDefaultPricingOptions(): PricingOptions {
  return {
    paper: PAPER_OPTIONS[0].label,
    size: SIZE_OPTIONS[0].label,
    signature: SIGNATURE_OPTIONS[0].label,
    frame: FRAME_OPTIONS[0].label
  };
}

export function normalizePricingOptions(
  input: Partial<PricingOptions> | undefined
): PricingOptions {
  const defaults = getDefaultPricingOptions();
  const paper = PAPER_OPTIONS.find((p) => p.label === input?.paper)?.label ?? defaults.paper;
  const size = SIZE_OPTIONS.find((s) => s.label === input?.size)?.label ?? defaults.size;
  const signature =
    SIGNATURE_OPTIONS.find((s) => s.label === input?.signature)?.label ?? defaults.signature;
  const frame = FRAME_OPTIONS.find((f) => f.label === input?.frame)?.label ?? defaults.frame;
  return { paper, size, signature, frame };
}

export function normalizeLineOptionsForArtwork(
  artwork: Pick<Artwork, 'artworkType' | 'originalDimensions'>,
  input: Partial<PricingOptions> | undefined
): PricingOptions {
  const frame = FRAME_OPTIONS.find((f) => f.label === input?.frame)?.label ?? FRAME_OPTIONS[0].label;
  if (artwork.artworkType === 'original') {
    return {
      paper: 'Original Artwork',
      size: artwork.originalDimensions.trim() || 'Unique 1/1 Work',
      signature: 'Hand-Signed Original',
      frame
    };
  }
  return normalizePricingOptions(input);
}

export function calculateArtworkPrice(
  artwork: Pick<Artwork, 'price' | 'discountPercent' | 'artworkType'>,
  options: Partial<PricingOptions>
): CalculatedPrice {
  const basePriceUsd = Math.max(1, Number(artwork.price) || 0);
  const discountPercent = Math.min(90, Math.max(0, Math.round(artwork.discountPercent || 0)));

  const discountedBaseUsd =
    discountPercent > 0
      ? Number((basePriceUsd * (1 - discountPercent / 100)).toFixed(2))
      : Number(basePriceUsd.toFixed(2));

  const frameLabel =
    FRAME_OPTIONS.find((f) => f.label === options?.frame)?.label ?? FRAME_OPTIONS[0].label;
  const frameDeltaUsd = FRAME_OPTIONS.find((f) => f.label === frameLabel)?.priceDeltaUsd ?? 0;

  let paperDeltaUsd = 0;
  let sizeDeltaUsd = 0;
  let signatureDeltaUsd = 0;

  if (artwork.artworkType !== 'original') {
    const norm = normalizePricingOptions(options);
    paperDeltaUsd = PAPER_OPTIONS.find((p) => p.label === norm.paper)?.priceDeltaUsd ?? 0;
    sizeDeltaUsd = SIZE_OPTIONS.find((s) => s.label === norm.size)?.priceDeltaUsd ?? 0;
    signatureDeltaUsd =
      SIGNATURE_OPTIONS.find((s) => s.label === norm.signature)?.priceDeltaUsd ?? 0;
  }

  const optionsDeltaUsd = paperDeltaUsd + sizeDeltaUsd + signatureDeltaUsd + frameDeltaUsd;
  const compareAtUnitUsd = Number((basePriceUsd + optionsDeltaUsd).toFixed(2));
  const unitPriceUsd = Number((discountedBaseUsd + optionsDeltaUsd).toFixed(2));

  return {
    basePriceUsd,
    discountedBaseUsd,
    paperDeltaUsd,
    sizeDeltaUsd,
    signatureDeltaUsd,
    frameDeltaUsd,
    optionsDeltaUsd,
    compareAtUnitUsd,
    unitPriceUsd,
    discountPercent,
    hasDiscount: discountPercent > 0 && unitPriceUsd < compareAtUnitUsd
  };
}

export function calculateOrderTotals(
  items: Array<{ unitPriceUsd: number; qty: number; frame: string; artworkType?: string }>,
  settings: Pick<
    ExhibitionSettings,
    'freeShippingThresholdUsd' | 'rolledShippingFeeUsd' | 'framedShippingFeeUsd'
  >,
  promo: PromoCode | null
): {
  subtotalUsd: number;
  promoDiscountUsd: number;
  shippingUsd: number;
  totalUsd: number;
  hasFramedItem: boolean;
  freeShippingRemainingUsd: number;
  isFreeShipping: boolean;
} {
  const subtotalUsd = Number(
    items.reduce((sum, item) => sum + item.unitPriceUsd * item.qty, 0).toFixed(2)
  );
  const promoPct = promo && promo.active ? Math.min(90, Math.max(0, promo.discountPercent)) : 0;
  const promoDiscountUsd =
    promoPct > 0 ? Number(((subtotalUsd * promoPct) / 100).toFixed(2)) : 0;
  const afterPromoUsd = Math.max(0, Number((subtotalUsd - promoDiscountUsd).toFixed(2)));

  const hasFramedItem = items.some(
    (item) => item.frame !== 'Unframed' || item.artworkType === 'original'
  );
  const threshold = Math.max(0, Number(settings.freeShippingThresholdUsd) || 0);
  const isFreeShipping = items.length > 0 && threshold > 0 && afterPromoUsd >= threshold;
  const baseShipping = hasFramedItem
    ? settings.framedShippingFeeUsd
    : settings.rolledShippingFeeUsd;
  const shippingUsd = items.length === 0 || isFreeShipping ? 0 : Number(baseShipping.toFixed(2));
  const totalUsd = Number((afterPromoUsd + shippingUsd).toFixed(2));
  const freeShippingRemainingUsd =
    threshold > 0 && !isFreeShipping
      ? Math.max(0, Number((threshold - afterPromoUsd).toFixed(2)))
      : 0;

  return {
    subtotalUsd,
    promoDiscountUsd,
    shippingUsd,
    totalUsd,
    hasFramedItem,
    freeShippingRemainingUsd,
    isFreeShipping
  };
}

export function formatMoney(usdAmount: number, _currencyCode: CurrencyCode = 'USD'): string {
  const safe = Number.isFinite(usdAmount) ? usdAmount : 0;
  return `$${safe.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatDelta(usdDelta: number, _currencyCode: CurrencyCode = 'USD'): string {
  if (usdDelta <= 0) return '';
  return `+$${Math.round(usdDelta).toLocaleString('en-US')}`;
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildOrderSummaryText(order: Order, brand?: string): string {
  const galleryName = brand ? formatBrandDisplayName(brand) : 'Gallery';
  const lines = [
    `Hello ${galleryName}, I would like to finalize my gallery order:`,
    `Order Ref: #${order.orderNumber}`,
    `Collector: ${order.customerName} (${order.customerEmail})`,
    order.customerPhone ? `Phone: ${order.customerPhone}` : '',
    `Delivery: ${order.shippingAddress}, ${order.shippingCity}, ${order.shippingCountry}`,
    '',
    'Selected Works:',
    ...order.items.map(
      (item, idx) =>
        `${idx + 1}. ${item.titleSnapshot} by ${item.artistSnapshot} — ${item.qty}x [${item.paper} | ${item.size} | ${item.signature} | ${item.frame}] (${formatMoney(item.lineTotalUsd, order.currency)})`
    ),
    '',
    `Subtotal: ${formatMoney(order.subtotalUsd, order.currency)}`,
    order.discountUsd > 0
      ? `Promo (${order.promoCode}): -${formatMoney(order.discountUsd, order.currency)}`
      : '',
    `Shipping: ${order.shippingUsd === 0 ? 'Complimentary' : formatMoney(order.shippingUsd, order.currency)}`,
    `Total: ${formatMoney(order.totalUsd, order.currency)}`,
    order.notes ? `Notes: ${order.notes}` : ''
  ].filter(Boolean);

  return lines.join('\n');
}

export function buildWhatsAppOrderUrl(
  order: Order,
  settings: Pick<ExhibitionSettings, 'whatsappNumber' | 'brand'>
): string {
  const digits = (settings.whatsappNumber || '').replace(/\D/g, '') || '15550192834';
  return `https://wa.me/${digits}?text=${encodeURIComponent(buildOrderSummaryText(order, settings.brand))}`;
}

export function buildEmailOrderUrl(
  order: Order,
  settings: Pick<ExhibitionSettings, 'contactEmail' | 'brand'>
): string {
  const email = settings.contactEmail || 'concierge@gallery.art';
  const subject = `${formatBrandDisplayName(settings.brand)} Order #${order.orderNumber} — ${order.customerName}`;
  return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(buildOrderSummaryText(order, settings.brand))}`;
}

export function buildSimilarWorkInquiryUrls(
  artwork: Pick<Artwork, 'title' | 'artist' | 'year' | 'medium' | 'exhibitionTitle'>,
  settings: Pick<ExhibitionSettings, 'whatsappNumber' | 'contactEmail' | 'brand'>
): { whatsappUrl: string; mailtoUrl: string } {
  const text = [
    `Hello ${settings.brand} Curatorial Desk,`,
    '',
    `I saw "${artwork.title}" (${artwork.year}, ${artwork.medium}) by ${artwork.artist}${artwork.exhibitionTitle ? ` from "${artwork.exhibitionTitle}"` : ''}, which is currently collected / sold out.`,
    'Could you share available original works, upcoming releases, or commission availability by this artist?'
  ].join('\n');

  const digits = (settings.whatsappNumber || '').replace(/\D/g, '') || '15550192834';
  const email = settings.contactEmail || 'concierge@gallery.art';
  const subject = `Curatorial Inquiry: Similar work to "${artwork.title}" by ${artwork.artist}`;

  return {
    whatsappUrl: `https://wa.me/${digits}?text=${encodeURIComponent(text)}`,
    mailtoUrl: `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`
  };
}

export function buildInquiryConciergeUrls(
  inquiry: Pick<
    Inquiry,
    | 'inquiryNumber'
    | 'type'
    | 'artworkTitle'
    | 'customerName'
    | 'customerEmail'
    | 'customerPhone'
    | 'roomContext'
    | 'budgetRange'
    | 'message'
  >,
  settings: Pick<ExhibitionSettings, 'whatsappNumber' | 'contactEmail' | 'brand'>
): { whatsappUrl: string; mailtoUrl: string } {
  const heading =
    inquiry.type === 'similar_work'
      ? `Similar Work Request: ${inquiry.artworkTitle || 'Gallery Piece'}`
      : 'Private Art Advisory Consultation';

  const lines = [
    `Hello ${settings.brand} Curatorial Desk,`,
    `Inquiry Ref: #${inquiry.inquiryNumber} (${heading})`,
    `Collector: ${inquiry.customerName} (${inquiry.customerEmail})`,
    inquiry.customerPhone ? `Phone: ${inquiry.customerPhone}` : '',
    inquiry.roomContext ? `Space / Room: ${inquiry.roomContext}` : '',
    inquiry.budgetRange ? `Target Budget: ${inquiry.budgetRange}` : '',
    inquiry.message ? `Notes: ${inquiry.message}` : ''
  ].filter(Boolean);

  const text = lines.join('\n');
  const digits = (settings.whatsappNumber || '').replace(/\D/g, '') || '15550192834';
  const email = settings.contactEmail || 'concierge@gallery.art';
  const subject = `${settings.brand} Inquiry #${inquiry.inquiryNumber} — ${inquiry.customerName}`;

  return {
    whatsappUrl: `https://wa.me/${digits}?text=${encodeURIComponent(text)}`,
    mailtoUrl: `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`
  };
}
