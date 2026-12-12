import crypto from 'node:crypto';
import { getDb } from './db';
import { formatBrandDisplayName } from './brand';
import { slugifyText } from './seo';
import {
  buildEmailOrderUrl,
  buildInquiryConciergeUrls,
  buildWhatsAppOrderUrl,
  calculateArtworkPrice,
  calculateOrderTotals,
  normalizeLineOptionsForArtwork
} from './pricing';
import type {
  ArtistProfile,
  Artwork,
  ArtworkStatus,
  ArtworkType,
  CurrencyCode,
  DashboardStats,
  Exhibition,
  ExhibitionSettings,
  ExhibitionStatus,
  Inquiry,
  InquiryStatus,
  InquiryType,
  Order,
  OrderChannel,
  OrderLineItem,
  OrderStatus,
  PromoCode,
  PublicCatalogPayload
} from '../types/gallery';

function mapExhibitionRow(row: Record<string, unknown>): Exhibition {
  return {
    id: Number(row.id),
    slug: String(row.slug),
    title: String(row.title),
    season: String(row.season ?? ''),
    kicker: String(row.kicker ?? 'YOU ARE WALKING PAST'),
    cta: String(row.cta ?? 'ENTER THE COLLECTION →'),
    description: String(row.description ?? ''),
    coverImage: String(row.cover_image ?? ''),
    status: (String(row.status) as ExhibitionStatus) || 'current',
    isPrimary: Number(row.is_primary) === 1,
    displayOrder: Number(row.display_order ?? 0),
    artworkCount: row.artwork_count !== undefined ? Number(row.artwork_count) : undefined,
    availableCount: row.available_count !== undefined ? Number(row.available_count) : undefined,
    soldCount: row.sold_count !== undefined ? Number(row.sold_count) : undefined,
    createdAt: row.created_at ? String(row.created_at) : undefined,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined
  };
}

function mapArtworkRow(row: Record<string, unknown>): Artwork {
  return {
    id: Number(row.id),
    slug: String(row.slug),
    title: String(row.title),
    artist: String(row.artist),
    year: Number(row.year),
    price: Number(row.price),
    medium: String(row.medium),
    imageUrl: String(row.image_url),
    sheetIndex: Number(row.sheet_index ?? 0),
    description: String(row.description),
    artistBio: String(row.artist_bio),
    provenance: String(row.provenance),
    featured: Number(row.featured) === 1,
    discountPercent: Number(row.discount_percent ?? 0),
    promoBadge: String(row.promo_badge ?? ''),
    status: (String(row.status) as ArtworkStatus) || 'available',
    editionStock: Number(row.edition_stock ?? 0),
    displayOrder: Number(row.display_order ?? 0),
    visible: Number(row.visible) === 1,
    exhibitionId: row.exhibition_id === null || row.exhibition_id === undefined ? null : Number(row.exhibition_id),
    exhibitionSlug: row.exhibition_slug ? String(row.exhibition_slug) : undefined,
    exhibitionTitle: row.exhibition_title ? String(row.exhibition_title) : undefined,
    exhibitionStatus: row.exhibition_status
      ? (String(row.exhibition_status) as ExhibitionStatus)
      : undefined,
    artworkType: String(row.artwork_type) === 'original' ? 'original' : 'print',
    originalDimensions: String(row.original_dimensions ?? ''),
    createdAt: row.created_at ? String(row.created_at) : undefined,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined
  };
}

function mapSettingsRow(row: Record<string, unknown>): ExhibitionSettings {
  return {
    brand: String(row.brand),
    logoUrl: String(row.logo_url ?? ''),
    faviconUrl: String(row.favicon_url ?? ''),
    ogImageUrl: String(row.og_image_url ?? ''),
    title: String(row.title),
    pageTitle: String(row.page_title),
    kicker: String(row.kicker),
    cta: String(row.cta),
    description: String(row.description),
    promoBannerEnabled: Number(row.promo_banner_enabled) === 1,
    promoBannerText: String(row.promo_banner_text ?? ''),
    whatsappNumber: String(row.whatsapp_number ?? ''),
    contactEmail: String(row.contact_email ?? ''),
    freeShippingThresholdUsd: Number(row.free_shipping_threshold_usd ?? 150),
    rolledShippingFeeUsd: Number(row.rolled_shipping_fee_usd ?? 12),
    framedShippingFeeUsd: Number(row.framed_shipping_fee_usd ?? 24)
  };
}

function mapPromoRow(row: Record<string, unknown>): PromoCode {
  return {
    id: Number(row.id),
    code: String(row.code),
    discountPercent: Number(row.discount_percent),
    active: Number(row.active) === 1,
    label: String(row.label ?? '')
  };
}

function mapOrderItemRow(row: Record<string, unknown>): OrderLineItem {
  return {
    id: Number(row.id),
    artworkId: row.artwork_id === null ? null : Number(row.artwork_id),
    titleSnapshot: String(row.title_snapshot),
    artistSnapshot: String(row.artist_snapshot),
    imageSnapshot: String(row.image_snapshot),
    paper: String(row.paper),
    size: String(row.size),
    signature: String(row.signature),
    frame: String(row.frame),
    qty: Number(row.qty),
    unitPriceUsd: Number(row.unit_price_usd),
    lineTotalUsd: Number(row.line_total_usd)
  };
}

function ensureUniqueSlug(table: 'artworks' | 'exhibitions', baseSlug: string, excludeId?: number): string {
  const db = getDb();
  let candidate = slugifyText(baseSlug);
  let suffix = 2;
  while (true) {
    const existing = excludeId
      ? db.prepare(`SELECT id FROM ${table} WHERE slug = ? AND id != ?`).get(candidate, excludeId)
      : db.prepare(`SELECT id FROM ${table} WHERE slug = ?`).get(candidate);
    if (!existing) return candidate;
    candidate = `${slugifyText(baseSlug)}-${suffix++}`;
  }
}

/* ============================================================================
   Exhibition Settings & Promo Codes
   ============================================================================ */
export function getExhibitionSettings(): ExhibitionSettings {
  const db = getDb();
  const row = db.prepare('SELECT * FROM exhibition_settings WHERE id = 1').get();
  if (!row) {
    throw new Error('Exhibition settings missing from database.');
  }
  return mapSettingsRow(row);
}

export function listPromoCodes(onlyActive = false): PromoCode[] {
  const db = getDb();
  const rows = onlyActive
    ? db.prepare('SELECT * FROM promo_codes WHERE active = 1 ORDER BY id ASC').all()
    : db.prepare('SELECT * FROM promo_codes ORDER BY id ASC').all();
  return rows.map(mapPromoRow);
}

/* ============================================================================
   Exhibitions / Seasonal Collections CRUD
   ============================================================================ */
export function listExhibitions(includeDrafts = false): Exhibition[] {
  const db = getDb();
  const whereClause = includeDrafts ? '' : "WHERE e.status != 'draft'";
  const visibilityCond = includeDrafts ? '1=1' : 'a.visible = 1';

  const rows = db
    .prepare(
      `SELECT
        e.*,
        COUNT(CASE WHEN ${visibilityCond} THEN a.id END) AS artwork_count,
        SUM(CASE WHEN ${visibilityCond} AND a.status != 'sold_out' AND a.edition_stock > 0 THEN 1 ELSE 0 END) AS available_count,
        SUM(CASE WHEN ${visibilityCond} AND (a.status = 'sold_out' OR a.edition_stock <= 0) THEN 1 ELSE 0 END) AS sold_count
      FROM exhibitions e
      LEFT JOIN artworks a ON a.exhibition_id = e.id
      ${whereClause}
      GROUP BY e.id
      ORDER BY e.is_primary DESC, e.display_order ASC, e.id ASC`
    )
    .all();

  return rows.map(mapExhibitionRow);
}

export function getExhibitionById(id: number): Exhibition | null {
  const db = getDb();
  const row = db.prepare('SELECT * FROM exhibitions WHERE id = ?').get(id);
  return row ? mapExhibitionRow(row) : null;
}

export function getExhibitionBySlug(slug: string): Exhibition | null {
  const db = getDb();
  const row = db.prepare('SELECT * FROM exhibitions WHERE slug = ?').get(slug);
  return row ? mapExhibitionRow(row) : null;
}

export interface ExhibitionInput {
  title: string;
  season: string;
  kicker: string;
  cta: string;
  description: string;
  coverImage: string;
  status: ExhibitionStatus;
  isPrimary: boolean;
  displayOrder?: number;
}

export function createExhibition(input: ExhibitionInput): Exhibition {
  const db = getDb();
  const maxOrderRow = db
    .prepare('SELECT COALESCE(MAX(display_order), 0) as m FROM exhibitions')
    .get() as { m: number };
  const nextOrder = input.displayOrder ?? Number(maxOrderRow.m) + 1;
  const slug = ensureUniqueSlug('exhibitions', input.title);
  const status: ExhibitionStatus = input.status || 'current';
  const makePrimary = input.isPrimary && status !== 'draft';

  db.exec('BEGIN IMMEDIATE');
  let newId = 0;
  try {
    if (makePrimary) {
      db.prepare('UPDATE exhibitions SET is_primary = 0').run();
    }

    const res = db
      .prepare(
        `INSERT INTO exhibitions (
          slug, title, season, kicker, cta, description, cover_image, status, is_primary, display_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        slug,
        input.title.trim(),
        input.season.trim(),
        input.kicker.trim() || 'YOU ARE WALKING PAST',
        input.cta.trim() || 'ENTER THE COLLECTION →',
        input.description.trim(),
        input.coverImage.trim(),
        status,
        makePrimary ? 1 : 0,
        nextOrder
      );
    newId = Number(res.lastInsertRowid);

    if (makePrimary) {
      db.prepare(
        'UPDATE exhibition_settings SET title = ?, kicker = ?, cta = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 1'
      ).run(
        input.title.trim(),
        input.kicker.trim() || 'YOU ARE WALKING PAST',
        input.cta.trim() || 'ENTER THE COLLECTION →'
      );
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return getExhibitionById(newId)!;
}

export function updateExhibition(id: number, patch: Partial<ExhibitionInput>): Exhibition | null {
  const existing = getExhibitionById(id);
  if (!existing) return null;

  const db = getDb();
  const title = patch.title !== undefined ? patch.title.trim() : existing.title;
  const slug =
    patch.title !== undefined && title !== existing.title
      ? ensureUniqueSlug('exhibitions', title, id)
      : existing.slug;
  const status = patch.status ?? existing.status;
  const isPrimary =
    status === 'draft'
      ? false
      : patch.isPrimary !== undefined
        ? patch.isPrimary
        : existing.isPrimary;

  db.exec('BEGIN IMMEDIATE');
  try {
    if (isPrimary) {
      db.prepare('UPDATE exhibitions SET is_primary = 0 WHERE id != ?').run(id);
    }

    const kicker = patch.kicker !== undefined ? patch.kicker.trim() : existing.kicker;
    const cta = patch.cta !== undefined ? patch.cta.trim() : existing.cta;

    db.prepare(
      `UPDATE exhibitions SET
        slug = ?,
        title = ?,
        season = ?,
        kicker = ?,
        cta = ?,
        description = ?,
        cover_image = ?,
        status = ?,
        is_primary = ?,
        display_order = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?`
    ).run(
      slug,
      title,
      patch.season !== undefined ? patch.season.trim() : existing.season,
      kicker,
      cta,
      patch.description !== undefined ? patch.description.trim() : existing.description,
      patch.coverImage !== undefined ? patch.coverImage.trim() : existing.coverImage,
      status,
      isPrimary ? 1 : 0,
      patch.displayOrder !== undefined ? Math.round(patch.displayOrder) : existing.displayOrder,
      id
    );

    if (isPrimary) {
      db.prepare(
        'UPDATE exhibition_settings SET title = ?, kicker = ?, cta = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 1'
      ).run(title, kicker, cta);
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return getExhibitionById(id);
}

export function deleteExhibition(id: number): { ok: boolean; error?: string } {
  const db = getDb();
  const all = listExhibitions(true);
  if (all.length <= 1) {
    return { ok: false, error: 'At least one exhibition must remain in the gallery.' };
  }
  const target = all.find((e) => e.id === id);
  if (!target) return { ok: false, error: 'Exhibition not found.' };

  const fallback = all.find((e) => e.id !== id)!;

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('UPDATE artworks SET exhibition_id = ? WHERE exhibition_id = ?').run(fallback.id, id);
    db.prepare('DELETE FROM exhibitions WHERE id = ?').run(id);

    if (target.isPrimary) {
      db.prepare('UPDATE exhibitions SET is_primary = 1 WHERE id = ?').run(fallback.id);
      db.prepare(
        'UPDATE exhibition_settings SET title = ?, kicker = ?, cta = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 1'
      ).run(fallback.title, fallback.kicker, fallback.cta);
    }
    db.exec('COMMIT');
    return { ok: true };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

/* ============================================================================
   Public Catalog & Artworks CRUD
   ============================================================================ */
export function getPublicCatalog(exhibitionSlug?: string | null): PublicCatalogPayload {
  const db = getDb();
  const settings = getExhibitionSettings();
  const exhibitions = listExhibitions(false);

  const requested = exhibitionSlug
    ? exhibitions.find((e) => e.slug === exhibitionSlug)
    : undefined;
  const activeExhibition =
    requested ||
    exhibitions.find((e) => e.isPrimary) ||
    exhibitions.find((e) => e.status === 'current') ||
    exhibitions[0] || {
      id: 1,
      slug: 'atelier-lumen',
      title: settings.title,
      season: '',
      kicker: settings.kicker,
      cta: settings.cta,
      description: settings.description,
      coverImage: '',
      status: 'current' as ExhibitionStatus,
      isPrimary: true,
      displayOrder: 1
    };

  const artworkRows = db
    .prepare(
      `SELECT a.*, e.slug AS exhibition_slug, e.title AS exhibition_title, e.status AS exhibition_status
       FROM artworks a
       LEFT JOIN exhibitions e ON a.exhibition_id = e.id
       WHERE a.visible = 1 AND (e.id IS NULL OR e.status != 'draft')
       ORDER BY a.featured DESC, a.display_order ASC, a.id ASC`
    )
    .all();

  return {
    artworks: artworkRows.map(mapArtworkRow),
    exhibitions,
    activeExhibition,
    exhibition: settings,
    promoCodes: listPromoCodes(true)
  };
}

export function getAllArtworks(): Artwork[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT a.*, e.slug AS exhibition_slug, e.title AS exhibition_title, e.status AS exhibition_status
       FROM artworks a
       LEFT JOIN exhibitions e ON a.exhibition_id = e.id
       ORDER BY a.featured DESC, a.display_order ASC, a.id ASC`
    )
    .all();
  return rows.map(mapArtworkRow);
}

export function getArtworkById(id: number): Artwork | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT a.*, e.slug AS exhibition_slug, e.title AS exhibition_title, e.status AS exhibition_status
       FROM artworks a
       LEFT JOIN exhibitions e ON a.exhibition_id = e.id
       WHERE a.id = ?`
    )
    .get(id);
  return row ? mapArtworkRow(row) : null;
}

export interface ArtworkInput {
  title: string;
  artist: string;
  year: number;
  price: number;
  medium: string;
  imageUrl: string;
  sheetIndex?: number;
  description: string;
  artistBio: string;
  provenance: string;
  featured: boolean;
  discountPercent: number;
  promoBadge: string;
  status: ArtworkStatus;
  editionStock: number;
  displayOrder?: number;
  visible: boolean;
  exhibitionId?: number | null;
  artworkType?: ArtworkType;
  originalDimensions?: string;
}

export function createArtwork(input: ArtworkInput): Artwork {
  const db = getDb();
  const maxOrderRow = db.prepare('SELECT COALESCE(MAX(display_order), 0) as m FROM artworks').get() as {
    m: number;
  };
  const nextOrder = input.displayOrder ?? Number(maxOrderRow.m) + 1;
  const slug = ensureUniqueSlug('artworks', input.title);
  const artworkType: ArtworkType = input.artworkType === 'original' ? 'original' : 'print';
  const stock =
    artworkType === 'original'
      ? Math.max(0, Math.min(1, Math.round(input.editionStock)))
      : Math.max(0, Math.round(input.editionStock));
  const status: ArtworkStatus = stock === 0 ? 'sold_out' : input.status;

  let exhibitionId = input.exhibitionId ?? null;
  if (exhibitionId === null) {
    const primaryEx = db
      .prepare('SELECT id FROM exhibitions ORDER BY is_primary DESC, id ASC LIMIT 1')
      .get() as { id?: number } | undefined;
    exhibitionId = primaryEx?.id ?? null;
  }

  const res = db
    .prepare(
      `INSERT INTO artworks (
        slug, title, artist, year, price, medium, image_url, sheet_index,
        description, artist_bio, provenance, featured, discount_percent,
        promo_badge, status, edition_stock, display_order, visible,
        exhibition_id, artwork_type, original_dimensions
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      slug,
      input.title.trim(),
      input.artist.trim(),
      Math.round(input.year),
      Number(input.price),
      input.medium.trim(),
      input.imageUrl.trim(),
      Math.max(0, Math.min(8, Math.round(input.sheetIndex ?? 0))),
      input.description.trim(),
      input.artistBio.trim(),
      input.provenance.trim(),
      input.featured ? 1 : 0,
      Math.min(90, Math.max(0, Math.round(input.discountPercent))),
      input.promoBadge.trim().toUpperCase(),
      status,
      stock,
      nextOrder,
      input.visible ? 1 : 0,
      exhibitionId,
      artworkType,
      (input.originalDimensions || '').trim()
    );

  return getArtworkById(Number(res.lastInsertRowid))!;
}

export function updateArtwork(id: number, patch: Partial<ArtworkInput>): Artwork | null {
  const existing = getArtworkById(id);
  if (!existing) return null;

  const db = getDb();
  const title = patch.title !== undefined ? patch.title.trim() : existing.title;
  const slug =
    patch.title !== undefined && title !== existing.title
      ? ensureUniqueSlug('artworks', title, id)
      : existing.slug;
  const artworkType: ArtworkType = patch.artworkType ?? existing.artworkType;
  let editionStock =
    patch.editionStock !== undefined
      ? Math.max(0, Math.round(patch.editionStock))
      : existing.editionStock;
  if (artworkType === 'original') {
    editionStock = Math.min(1, editionStock);
  }

  let status: ArtworkStatus = patch.status ?? existing.status;
  if (editionStock === 0) {
    status = 'sold_out';
  } else if (status === 'sold_out' && editionStock > 0 && patch.editionStock !== undefined) {
    status = artworkType === 'original' ? 'limited' : 'available';
  }

  const exhibitionId =
    patch.exhibitionId !== undefined ? patch.exhibitionId : existing.exhibitionId;
  const originalDimensions =
    patch.originalDimensions !== undefined
      ? patch.originalDimensions.trim()
      : existing.originalDimensions;

  db.prepare(
    `UPDATE artworks SET
      slug = ?,
      title = ?,
      artist = ?,
      year = ?,
      price = ?,
      medium = ?,
      image_url = ?,
      sheet_index = ?,
      description = ?,
      artist_bio = ?,
      provenance = ?,
      featured = ?,
      discount_percent = ?,
      promo_badge = ?,
      status = ?,
      edition_stock = ?,
      display_order = ?,
      visible = ?,
      exhibition_id = ?,
      artwork_type = ?,
      original_dimensions = ?,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ?`
  ).run(
    slug,
    title,
    patch.artist !== undefined ? patch.artist.trim() : existing.artist,
    patch.year !== undefined ? Math.round(patch.year) : existing.year,
    patch.price !== undefined ? Number(patch.price) : existing.price,
    patch.medium !== undefined ? patch.medium.trim() : existing.medium,
    patch.imageUrl !== undefined ? patch.imageUrl.trim() : existing.imageUrl,
    patch.sheetIndex !== undefined
      ? Math.max(0, Math.min(8, Math.round(patch.sheetIndex)))
      : existing.sheetIndex,
    patch.description !== undefined ? patch.description.trim() : existing.description,
    patch.artistBio !== undefined ? patch.artistBio.trim() : existing.artistBio,
    patch.provenance !== undefined ? patch.provenance.trim() : existing.provenance,
    (patch.featured !== undefined ? patch.featured : existing.featured) ? 1 : 0,
    patch.discountPercent !== undefined
      ? Math.min(90, Math.max(0, Math.round(patch.discountPercent)))
      : existing.discountPercent,
    patch.promoBadge !== undefined
      ? patch.promoBadge.trim().toUpperCase()
      : existing.promoBadge,
    status,
    editionStock,
    patch.displayOrder !== undefined ? Math.round(patch.displayOrder) : existing.displayOrder,
    (patch.visible !== undefined ? patch.visible : existing.visible) ? 1 : 0,
    exhibitionId,
    artworkType,
    originalDimensions,
    id
  );

  return getArtworkById(id);
}

export function deleteArtwork(id: number): boolean {
  const db = getDb();
  const res = db.prepare('DELETE FROM artworks WHERE id = ?').run(id);
  return Number(res.changes) > 0;
}

export function updateExhibitionSettings(
  patch: Partial<ExhibitionSettings> & { promoCodes?: PromoCode[] }
): { exhibition: ExhibitionSettings; promoCodes: PromoCode[] } {
  const current = getExhibitionSettings();
  const db = getDb();

  const nextBrand = patch.brand !== undefined ? patch.brand.trim() || current.brand : current.brand;
  let nextPageTitle =
    patch.pageTitle !== undefined ? patch.pageTitle.trim() : current.pageTitle;
  let nextDescription =
    patch.description !== undefined ? patch.description.trim() : current.description;

  if (nextBrand !== current.brand) {
    const oldDisplay = formatBrandDisplayName(current.brand);
    const newDisplay = formatBrandDisplayName(nextBrand);
    if (oldDisplay && (patch.pageTitle === undefined || nextPageTitle === current.pageTitle)) {
      nextPageTitle = nextPageTitle.replaceAll(oldDisplay, newDisplay);
    }
    if (oldDisplay && (patch.description === undefined || nextDescription === current.description)) {
      nextDescription = nextDescription.replaceAll(oldDisplay, newDisplay);
    }
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(
      `UPDATE exhibition_settings SET
        brand = ?,
        logo_url = ?,
        favicon_url = ?,
        og_image_url = ?,
        title = ?,
        page_title = ?,
        kicker = ?,
        cta = ?,
        description = ?,
        promo_banner_enabled = ?,
        promo_banner_text = ?,
        whatsapp_number = ?,
        contact_email = ?,
        free_shipping_threshold_usd = ?,
        rolled_shipping_fee_usd = ?,
        framed_shipping_fee_usd = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = 1`
    ).run(
      nextBrand,
      patch.logoUrl !== undefined ? patch.logoUrl.trim() : current.logoUrl,
      patch.faviconUrl !== undefined ? patch.faviconUrl.trim() : current.faviconUrl,
      patch.ogImageUrl !== undefined ? patch.ogImageUrl.trim() : current.ogImageUrl,
      patch.title !== undefined ? patch.title.trim() : current.title,
      nextPageTitle,
      patch.kicker !== undefined ? patch.kicker.trim() : current.kicker,
      patch.cta !== undefined ? patch.cta.trim() : current.cta,
      nextDescription,
      (patch.promoBannerEnabled !== undefined
        ? patch.promoBannerEnabled
        : current.promoBannerEnabled)
        ? 1
        : 0,
      patch.promoBannerText !== undefined
        ? patch.promoBannerText.trim()
        : current.promoBannerText,
      patch.whatsappNumber !== undefined
        ? patch.whatsappNumber.trim()
        : current.whatsappNumber,
      patch.contactEmail !== undefined ? patch.contactEmail.trim() : current.contactEmail,
      patch.freeShippingThresholdUsd !== undefined
        ? Math.max(0, Number(patch.freeShippingThresholdUsd))
        : current.freeShippingThresholdUsd,
      patch.rolledShippingFeeUsd !== undefined
        ? Math.max(0, Number(patch.rolledShippingFeeUsd))
        : current.rolledShippingFeeUsd,
      patch.framedShippingFeeUsd !== undefined
        ? Math.max(0, Number(patch.framedShippingFeeUsd))
        : current.framedShippingFeeUsd
    );

    if (Array.isArray(patch.promoCodes)) {
      db.prepare('DELETE FROM promo_codes').run();
      const insertPromo = db.prepare(
        'INSERT INTO promo_codes (code, discount_percent, active, label) VALUES (?, ?, ?, ?)'
      );
      const seen = new Set<string>();
      for (const p of patch.promoCodes) {
        const cleanCode = String(p.code || '')
          .trim()
          .toUpperCase()
          .replace(/[^A-Z0-9_-]/g, '');
        if (!cleanCode || seen.has(cleanCode)) continue;
        seen.add(cleanCode);
        const pct = Math.min(90, Math.max(1, Math.round(Number(p.discountPercent) || 0)));
        insertPromo.run(cleanCode, pct, p.active ? 1 : 0, String(p.label || '').trim());
      }
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return {
    exhibition: getExhibitionSettings(),
    promoCodes: listPromoCodes(false)
  };
}

/* ============================================================================
   Orders & Inventory Transactions
   ============================================================================ */
export interface CreateOrderItemInput {
  artworkId: number;
  paper: string;
  size: string;
  signature: string;
  frame: string;
  qty: number;
}

export interface CreateOrderInput {
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  shippingAddress: string;
  shippingCity: string;
  shippingCountry: string;
  notes?: string;
  channel: OrderChannel;
  currency: CurrencyCode;
  promoCode?: string;
  items: CreateOrderItemInput[];
}

export function createOrder(input: CreateOrderInput): {
  order: Order;
  whatsappUrl: string;
  mailtoUrl: string;
} {
  if (!input.items || input.items.length === 0) {
    throw new Error('Your bag is empty.');
  }

  const db = getDb();
  const settings = getExhibitionSettings();

  db.exec('BEGIN IMMEDIATE');
  try {
    const requestedQtyByArtwork = new Map<number, number>();
    for (const item of input.items) {
      const qty = Math.max(1, Math.min(20, Math.round(Number(item.qty) || 1)));
      requestedQtyByArtwork.set(
        item.artworkId,
        (requestedQtyByArtwork.get(item.artworkId) ?? 0) + qty
      );
    }

    const artworkCache = new Map<number, Artwork>();
    for (const [artId, totalQty] of requestedQtyByArtwork.entries()) {
      const row = db
        .prepare(
          `SELECT a.*, e.status AS exhibition_status
           FROM artworks a
           LEFT JOIN exhibitions e ON a.exhibition_id = e.id
           WHERE a.id = ?`
        )
        .get(artId);
      if (!row) {
        throw new Error(`Artwork #${artId} could not be found.`);
      }
      const art = mapArtworkRow(row);
      if (!art.visible || art.exhibitionStatus === 'draft') {
        throw new Error(`"${art.title}" is not currently available for acquisition.`);
      }
      if (art.status === 'sold_out' || art.editionStock <= 0) {
        throw new Error(`"${art.title}" has already been collected / sold out.`);
      }
      if (totalQty > art.editionStock) {
        throw new Error(
          `Only ${art.editionStock} edition${art.editionStock === 1 ? '' : 's'} remaining for "${art.title}".`
        );
      }
      artworkCache.set(artId, art);
    }

    const resolvedItems: Array<Omit<OrderLineItem, 'id'> & { artworkType: ArtworkType }> = [];
    for (const rawItem of input.items) {
      const art = artworkCache.get(rawItem.artworkId)!;
      const qty =
        art.artworkType === 'original'
          ? 1
          : Math.max(1, Math.min(20, Math.round(Number(rawItem.qty) || 1)));
      const opts = normalizeLineOptionsForArtwork(art, {
        paper: rawItem.paper,
        size: rawItem.size,
        signature: rawItem.signature,
        frame: rawItem.frame
      });
      const priced = calculateArtworkPrice(art, opts);
      const lineTotalUsd = Number((priced.unitPriceUsd * qty).toFixed(2));

      resolvedItems.push({
        artworkId: art.id,
        artworkType: art.artworkType,
        titleSnapshot: art.title,
        artistSnapshot: art.artist,
        imageSnapshot: art.imageUrl,
        paper: opts.paper,
        size: opts.size,
        signature: opts.signature,
        frame: opts.frame,
        qty,
        unitPriceUsd: priced.unitPriceUsd,
        lineTotalUsd
      });
    }

    const cleanPromo = (input.promoCode || '').trim().toUpperCase();
    let matchedPromo: PromoCode | null = null;
    if (cleanPromo) {
      const promoRow = db
        .prepare('SELECT * FROM promo_codes WHERE code = ? AND active = 1')
        .get(cleanPromo);
      if (promoRow) {
        matchedPromo = mapPromoRow(promoRow);
      } else {
        throw new Error(`Promo code "${cleanPromo}" is invalid or expired.`);
      }
    }

    const totals = calculateOrderTotals(resolvedItems, settings, matchedPromo);
    const year = new Date().getFullYear();
    const randomSuffix = crypto.randomBytes(2).toString('hex').toUpperCase();
    const orderNumber = `AUR-${year}-${randomSuffix}`;

    const orderRes = db
      .prepare(
        `INSERT INTO orders (
          order_number, customer_name, customer_email, customer_phone,
          shipping_address, shipping_city, shipping_country, notes,
          channel, currency, promo_code, subtotal_usd, discount_usd, shipping_usd, total_usd, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`
      )
      .run(
        orderNumber,
        input.customerName.trim(),
        input.customerEmail.trim(),
        (input.customerPhone || '').trim(),
        input.shippingAddress.trim(),
        input.shippingCity.trim(),
        input.shippingCountry.trim(),
        (input.notes || '').trim(),
        input.channel,
        input.currency,
        matchedPromo ? matchedPromo.code : '',
        totals.subtotalUsd,
        totals.promoDiscountUsd,
        totals.shippingUsd,
        totals.totalUsd
      );

    const orderId = Number(orderRes.lastInsertRowid);
    const insertItem = db.prepare(
      `INSERT INTO order_items (
        order_id, artwork_id, title_snapshot, artist_snapshot, image_snapshot,
        paper, size, signature, frame, qty, unit_price_usd, line_total_usd
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (const item of resolvedItems) {
      insertItem.run(
        orderId,
        item.artworkId,
        item.titleSnapshot,
        item.artistSnapshot,
        item.imageSnapshot,
        item.paper,
        item.size,
        item.signature,
        item.frame,
        item.qty,
        item.unitPriceUsd,
        item.lineTotalUsd
      );
    }

    for (const [artId, decQty] of requestedQtyByArtwork.entries()) {
      const art = artworkCache.get(artId)!;
      const newStock = Math.max(0, art.editionStock - decQty);
      const nextStatus: ArtworkStatus =
        newStock === 0 ? 'sold_out' : newStock <= 5 ? 'limited' : art.status;
      db.prepare(
        'UPDATE artworks SET edition_stock = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
      ).run(newStock, nextStatus, artId);
    }

    db.exec('COMMIT');

    const created = getOrderById(orderId)!;
    return {
      order: created,
      whatsappUrl: buildWhatsAppOrderUrl(created, settings),
      mailtoUrl: buildEmailOrderUrl(created, settings)
    };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function getOrderById(orderId: number): Order | null {
  const db = getDb();
  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  if (!row) return null;

  const itemRows = db
    .prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC')
    .all(orderId);

  return {
    id: Number(row.id),
    orderNumber: String(row.order_number),
    customerName: String(row.customer_name),
    customerEmail: String(row.customer_email),
    customerPhone: String(row.customer_phone ?? ''),
    shippingAddress: String(row.shipping_address),
    shippingCity: String(row.shipping_city),
    shippingCountry: String(row.shipping_country),
    notes: String(row.notes ?? ''),
    channel: String(row.channel) as OrderChannel,
    currency: String(row.currency) as CurrencyCode,
    promoCode: String(row.promo_code ?? ''),
    subtotalUsd: Number(row.subtotal_usd),
    discountUsd: Number(row.discount_usd),
    shippingUsd: Number(row.shipping_usd),
    totalUsd: Number(row.total_usd),
    status: String(row.status) as OrderStatus,
    createdAt: String(row.created_at),
    items: itemRows.map(mapOrderItemRow)
  };
}

export function listOrders(): Order[] {
  const db = getDb();
  const orderRows = db.prepare('SELECT * FROM orders ORDER BY id DESC').all();
  if (orderRows.length === 0) return [];

  const allItems = db.prepare('SELECT * FROM order_items ORDER BY id ASC').all();
  const itemsByOrder = new Map<number, OrderLineItem[]>();
  for (const row of allItems) {
    const oid = Number(row.order_id);
    const list = itemsByOrder.get(oid) ?? [];
    list.push(mapOrderItemRow(row));
    itemsByOrder.set(oid, list);
  }

  return orderRows.map((row) => {
    const id = Number(row.id);
    return {
      id,
      orderNumber: String(row.order_number),
      customerName: String(row.customer_name),
      customerEmail: String(row.customer_email),
      customerPhone: String(row.customer_phone ?? ''),
      shippingAddress: String(row.shipping_address),
      shippingCity: String(row.shipping_city),
      shippingCountry: String(row.shipping_country),
      notes: String(row.notes ?? ''),
      channel: String(row.channel) as OrderChannel,
      currency: String(row.currency) as CurrencyCode,
      promoCode: String(row.promo_code ?? ''),
      subtotalUsd: Number(row.subtotal_usd),
      discountUsd: Number(row.discount_usd),
      shippingUsd: Number(row.shipping_usd),
      totalUsd: Number(row.total_usd),
      status: String(row.status) as OrderStatus,
      createdAt: String(row.created_at),
      items: itemsByOrder.get(id) ?? []
    };
  });
}

export function updateOrderStatus(orderId: number, nextStatus: OrderStatus): Order | null {
  const existing = getOrderById(orderId);
  if (!existing) return null;
  if (existing.status === nextStatus) return existing;

  const db = getDb();
  db.exec('BEGIN IMMEDIATE');
  try {
    const deltaSign =
      existing.status !== 'cancelled' && nextStatus === 'cancelled'
        ? 1
        : existing.status === 'cancelled' && nextStatus !== 'cancelled'
          ? -1
          : 0;

    if (deltaSign !== 0) {
      for (const item of existing.items) {
        if (item.artworkId === null) continue;
        const artRow = db.prepare('SELECT * FROM artworks WHERE id = ?').get(item.artworkId);
        if (!artRow) continue;
        const art = mapArtworkRow(artRow);
        if (deltaSign < 0 && art.editionStock < item.qty) {
          throw new Error(`Insufficient stock to reactivate "${art.title}".`);
        }
        const rawNext = art.editionStock + deltaSign * item.qty;
        const newStock =
          art.artworkType === 'original' ? Math.max(0, Math.min(1, rawNext)) : Math.max(0, rawNext);
        const newArtStatus: ArtworkStatus =
          newStock === 0
            ? 'sold_out'
            : art.artworkType === 'original' || newStock <= 5
              ? 'limited'
              : 'available';
        db.prepare(
          'UPDATE artworks SET edition_stock = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
        ).run(newStock, newArtStatus, art.id);
      }
    }

    db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(nextStatus, orderId);
    db.exec('COMMIT');
    return getOrderById(orderId);
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function getDashboardStats(): DashboardStats {
  const db = getDb();
  const artStats = db
    .prepare(
      `SELECT
        COUNT(*) as totalArtworks,
        SUM(CASE WHEN visible = 1 THEN 1 ELSE 0 END) as visibleArtworks,
        SUM(CASE WHEN featured = 1 THEN 1 ELSE 0 END) as featuredArtworks,
        SUM(CASE WHEN discount_percent > 0 THEN 1 ELSE 0 END) as onSaleArtworks,
        SUM(CASE WHEN edition_stock <= 5 THEN 1 ELSE 0 END) as lowStockArtworks
      FROM artworks`
    )
    .get() as Record<string, unknown>;

  const exStats = db
    .prepare('SELECT COUNT(*) as totalExhibitions FROM exhibitions')
    .get() as Record<string, unknown>;

  const orderStats = db
    .prepare(
      `SELECT
        COUNT(*) as totalOrders,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pendingOrders,
        COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total_usd ELSE 0 END), 0) as grossRevenueUsd
      FROM orders`
    )
    .get() as Record<string, unknown>;

  const inqStats = db
    .prepare(
      `SELECT
        COUNT(*) as totalInquiries,
        SUM(CASE WHEN status = 'new' THEN 1 ELSE 0 END) as openInquiries
      FROM inquiries`
    )
    .get() as Record<string, unknown>;

  return {
    totalArtworks: Number(artStats.totalArtworks ?? 0),
    visibleArtworks: Number(artStats.visibleArtworks ?? 0),
    featuredArtworks: Number(artStats.featuredArtworks ?? 0),
    onSaleArtworks: Number(artStats.onSaleArtworks ?? 0),
    lowStockArtworks: Number(artStats.lowStockArtworks ?? 0),
    totalExhibitions: Number(exStats.totalExhibitions ?? 0),
    totalOrders: Number(orderStats.totalOrders ?? 0),
    pendingOrders: Number(orderStats.pendingOrders ?? 0),
    grossRevenueUsd: Number(orderStats.grossRevenueUsd ?? 0),
    totalInquiries: Number(inqStats.totalInquiries ?? 0),
    openInquiries: Number(inqStats.openInquiries ?? 0)
  };
}

/* ============================================================================
   Collector Inquiries & Private Art Advisory
   ============================================================================ */
function mapInquiryRow(row: Record<string, unknown>): Inquiry {
  return {
    id: Number(row.id),
    inquiryNumber: String(row.inquiry_number),
    type: String(row.type) as InquiryType,
    artworkId: row.artwork_id != null ? Number(row.artwork_id) : null,
    artworkTitle: String(row.artwork_title ?? ''),
    customerName: String(row.customer_name),
    customerEmail: String(row.customer_email),
    customerPhone: String(row.customer_phone ?? ''),
    roomContext: String(row.room_context ?? ''),
    budgetRange: String(row.budget_range ?? ''),
    message: String(row.message ?? ''),
    channel: String(row.channel) as OrderChannel,
    status: String(row.status) as InquiryStatus,
    createdAt: String(row.created_at)
  };
}

export function listInquiries(): Inquiry[] {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM inquiries ORDER BY id DESC').all();
  return rows.map((row) => mapInquiryRow(row as Record<string, unknown>));
}

export function getInquiryById(id: number): Inquiry | null {
  const db = getDb();
  const row = db.prepare('SELECT * FROM inquiries WHERE id = ?').get(id);
  return row ? mapInquiryRow(row as Record<string, unknown>) : null;
}

export interface CreateInquiryInput {
  type: InquiryType;
  artworkId?: number | null;
  artworkTitle?: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  roomContext?: string;
  budgetRange?: string;
  message?: string;
  channel: OrderChannel;
}

export function createInquiry(input: CreateInquiryInput): {
  inquiry: Inquiry;
  whatsappUrl: string;
  mailtoUrl: string;
} {
  const db = getDb();
  const settings = getExhibitionSettings();
  const year = new Date().getFullYear();
  const randomSuffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  const inquiryNumber = `INQ-${year}-${randomSuffix}`;

  const cleanArtId =
    input.artworkId && Number.isInteger(Number(input.artworkId)) && Number(input.artworkId) > 0
      ? Number(input.artworkId)
      : null;
  let artworkTitle = (input.artworkTitle || '').trim();
  let resolvedArtId: number | null = null;
  if (cleanArtId) {
    const art = getArtworkById(cleanArtId);
    if (art) {
      resolvedArtId = art.id;
      if (!artworkTitle) artworkTitle = art.title;
    }
  }

  const res = db
    .prepare(
      `INSERT INTO inquiries (
        inquiry_number, type, artwork_id, artwork_title,
        customer_name, customer_email, customer_phone,
        room_context, budget_range, message, channel, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new')`
    )
    .run(
      inquiryNumber,
      input.type,
      resolvedArtId,
      artworkTitle,
      input.customerName.trim(),
      input.customerEmail.trim(),
      (input.customerPhone || '').trim(),
      (input.roomContext || '').trim(),
      (input.budgetRange || '').trim(),
      (input.message || '').trim(),
      input.channel
    );

  const created = getInquiryById(Number(res.lastInsertRowid))!;
  const urls = buildInquiryConciergeUrls(created, settings);
  return {
    inquiry: created,
    whatsappUrl: urls.whatsappUrl,
    mailtoUrl: urls.mailtoUrl
  };
}

export function updateInquiryStatus(id: number, status: InquiryStatus): Inquiry | null {
  const existing = getInquiryById(id);
  if (!existing) return null;
  const db = getDb();
  db.prepare('UPDATE inquiries SET status = ? WHERE id = ?').run(status, id);
  return getInquiryById(id);
}

/* ============================================================================
   Public SEO SSR Queries (Artworks, Exhibitions, Artists, Sitemap)
   ============================================================================ */
export interface PublicArtworkDetail {
  artwork: Artwork;
  exhibition: Exhibition | null;
  artistSlug: string;
  relatedInExhibition: Artwork[];
  relatedByArtist: Artwork[];
}

export interface PublicExhibitionDetail {
  exhibition: Exhibition;
  artworks: Artwork[];
  otherExhibitions: Exhibition[];
}

export interface SeoSitemapSnapshot {
  settings: ExhibitionSettings;
  artworks: Artwork[];
  exhibitions: Exhibition[];
  artists: ArtistProfile[];
}

function getAllPublicArtworks(): Artwork[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT a.*, e.slug AS exhibition_slug, e.title AS exhibition_title, e.status AS exhibition_status
       FROM artworks a
       LEFT JOIN exhibitions e ON a.exhibition_id = e.id
       WHERE a.visible = 1 AND (e.id IS NULL OR e.status != 'draft')
       ORDER BY a.featured DESC, a.display_order ASC, a.id ASC`
    )
    .all();
  return rows.map(mapArtworkRow);
}

export function getPublicArtworkDetailBySlug(slug: string): PublicArtworkDetail | null {
  const clean = slug.trim();
  if (!clean) return null;
  const publicArtworks = getAllPublicArtworks();
  const artwork = publicArtworks.find((a) => a.slug === clean);
  if (!artwork) return null;

  const exhibitions = listExhibitions(false);
  const exhibition =
    (artwork.exhibitionId ? exhibitions.find((e) => e.id === artwork.exhibitionId) : null) ||
    exhibitions.find((e) => e.isPrimary) ||
    exhibitions[0] ||
    null;

  const relatedInExhibition = publicArtworks
    .filter((a) => a.id !== artwork.id && (artwork.exhibitionId ? a.exhibitionId === artwork.exhibitionId : true))
    .slice(0, 4);

  const artistSlug = slugifyText(artwork.artist);
  const relatedByArtist = publicArtworks.filter(
    (a) => a.id !== artwork.id && slugifyText(a.artist) === artistSlug
  );

  return {
    artwork,
    exhibition,
    artistSlug,
    relatedInExhibition,
    relatedByArtist
  };
}

export function getPublicExhibitionDetailBySlug(slug: string): PublicExhibitionDetail | null {
  const clean = slug.trim();
  if (!clean) return null;
  const exhibitions = listExhibitions(false);
  const exhibition = exhibitions.find((e) => e.slug === clean);
  if (!exhibition) return null;

  const publicArtworks = getAllPublicArtworks();
  const artworks = publicArtworks.filter((a) => a.exhibitionId === exhibition.id);
  const otherExhibitions = exhibitions.filter((e) => e.id !== exhibition.id);

  return {
    exhibition,
    artworks,
    otherExhibitions
  };
}

export function listPublicArtists(): ArtistProfile[] {
  const brandName = formatBrandDisplayName(getExhibitionSettings().brand);
  const publicArtworks = getAllPublicArtworks();
  const exhibitions = listExhibitions(false);
  const exById = new Map<number, Exhibition>(exhibitions.map((e) => [e.id, e]));
  const grouped = new Map<string, Artwork[]>();

  for (const work of publicArtworks) {
    const key = slugifyText(work.artist);
    const list = grouped.get(key) || [];
    list.push(work);
    grouped.set(key, list);
  }

  const profiles: ArtistProfile[] = [];
  for (const [slug, works] of grouped.entries()) {
    const first = works[0];
    const exIds = new Set<number>();
    const artistExhibitions: Exhibition[] = [];
    for (const w of works) {
      if (w.exhibitionId && exById.has(w.exhibitionId) && !exIds.has(w.exhibitionId)) {
        exIds.add(w.exhibitionId);
        artistExhibitions.push(exById.get(w.exhibitionId)!);
      }
    }

    const availableCount = works.filter((w) => w.status !== 'sold_out' && w.editionStock > 0).length;
    const latestUpdatedAt = works
      .map((w) => w.updatedAt || w.createdAt || '')
      .filter(Boolean)
      .sort()
      .pop();

    const bio =
      works.map((w) => w.artistBio.trim()).find((b) => b.length > 0) ||
      `${first.artist} is a visual artist represented by ${brandName}.`;

    profiles.push({
      slug,
      name: first.artist,
      bio,
      coverImage: first.imageUrl,
      artworkCount: works.length,
      availableCount,
      exhibitions: artistExhibitions,
      artworks: works,
      latestUpdatedAt
    });
  }

  return profiles.sort((a, b) => a.name.localeCompare(b.name));
}

export function getPublicArtistBySlug(slug: string): ArtistProfile | null {
  const clean = slugifyText(slug);
  return listPublicArtists().find((a) => a.slug === clean) ?? null;
}

export function getSeoSitemapSnapshot(): SeoSitemapSnapshot {
  return {
    settings: getExhibitionSettings(),
    artworks: getAllPublicArtworks(),
    exhibitions: listExhibitions(false),
    artists: listPublicArtists()
  };
}
