import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  DEFAULT_EXHIBITION,
  DEFAULT_PROMO_CODES,
  SEED_ARTWORKS,
  SEED_EXHIBITIONS
} from '../data/artworks';

export const DEFAULT_ADMIN_EMAIL = 'admin@aureliagallery.art';
export const DEFAULT_ADMIN_PASSWORD = 'AureliaAdmin2026!';

export function isVercelRuntime(): boolean {
  return (
    process.env.VERCEL === '1' ||
    process.env.VERCEL === 'true' ||
    Boolean(process.env.VERCEL_ENV)
  );
}

export function isDemoMode(): boolean {
  const raw = process.env.DEMO_MODE?.trim().toLowerCase();
  if (raw === 'true' || raw === '1') return true;
  if (raw === 'false' || raw === '0') return false;
  return isVercelRuntime();
}

export function getRuntimeDataDir(): string {
  return isVercelRuntime()
    ? path.join(os.tmpdir(), 'art-gallery-demo')
    : path.resolve(process.cwd(), 'data');
}

export function getDatabasePath(): string {
  return process.env.DATABASE_PATH
    ? path.resolve(process.env.DATABASE_PATH)
    : path.join(getRuntimeDataDir(), 'gallery.sqlite');
}

export function getSessionSecretPath(): string {
  return path.resolve(path.dirname(getDatabasePath()), '.session_secret');
}

export function getUploadsDir(): string {
  return process.env.UPLOADS_DIR
    ? path.resolve(process.env.UPLOADS_DIR)
    : path.join(getRuntimeDataDir(), 'uploads');
}

export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

export function verifyPassword(password: string, storedHash: string, storedSalt: string): boolean {
  try {
    const derived = crypto.scryptSync(password, storedSalt, 64);
    const expected = Buffer.from(storedHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

let dbInstance: DatabaseSync | null = null;

function ensureDirectories(): void {
  const dbPath = getDatabasePath();
  const uploadsDir = getUploadsDir();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  fs.mkdirSync(uploadsDir, { recursive: true });
}

function ensureArtworkColumns(db: DatabaseSync): void {
  const cols = db.prepare('PRAGMA table_info(artworks)').all() as Array<{ name: string }>;
  const existing = new Set(cols.map((c) => c.name));

  if (!existing.has('exhibition_id')) {
    db.exec(
      'ALTER TABLE artworks ADD COLUMN exhibition_id INTEGER REFERENCES exhibitions(id) ON DELETE SET NULL'
    );
  }
  if (!existing.has('artwork_type')) {
    db.exec(
      "ALTER TABLE artworks ADD COLUMN artwork_type TEXT NOT NULL DEFAULT 'print'"
    );
  }
  if (!existing.has('original_dimensions')) {
    db.exec(
      "ALTER TABLE artworks ADD COLUMN original_dimensions TEXT NOT NULL DEFAULT ''"
    );
  }
}

function ensureExhibitionSettingsColumns(db: DatabaseSync): void {
  const cols = db
    .prepare('PRAGMA table_info(exhibition_settings)')
    .all() as Array<{ name: string }>;
  const existing = new Set(cols.map((c) => c.name));

  if (!existing.has('logo_url')) {
    db.exec("ALTER TABLE exhibition_settings ADD COLUMN logo_url TEXT NOT NULL DEFAULT ''");
  }
  if (!existing.has('favicon_url')) {
    db.exec("ALTER TABLE exhibition_settings ADD COLUMN favicon_url TEXT NOT NULL DEFAULT ''");
  }
  if (!existing.has('og_image_url')) {
    db.exec("ALTER TABLE exhibition_settings ADD COLUMN og_image_url TEXT NOT NULL DEFAULT ''");
  }
}

function initSchemaAndSeed(db: DatabaseSync): void {
  const journalMode = isVercelRuntime() ? 'DELETE' : 'WAL';
  db.exec(`
    PRAGMA journal_mode = ${journalMode};
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;

    CREATE TABLE IF NOT EXISTS system_config (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS exhibition_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      brand TEXT NOT NULL,
      logo_url TEXT NOT NULL DEFAULT '',
      favicon_url TEXT NOT NULL DEFAULT '',
      og_image_url TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      page_title TEXT NOT NULL,
      kicker TEXT NOT NULL,
      cta TEXT NOT NULL,
      description TEXT NOT NULL,
      promo_banner_enabled INTEGER NOT NULL DEFAULT 1,
      promo_banner_text TEXT NOT NULL DEFAULT '',
      whatsapp_number TEXT NOT NULL DEFAULT '',
      contact_email TEXT NOT NULL DEFAULT '',
      free_shipping_threshold_usd REAL NOT NULL DEFAULT 150,
      rolled_shipping_fee_usd REAL NOT NULL DEFAULT 12,
      framed_shipping_fee_usd REAL NOT NULL DEFAULT 24,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS promo_codes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      discount_percent INTEGER NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      label TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS exhibitions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      season TEXT NOT NULL DEFAULT '',
      kicker TEXT NOT NULL DEFAULT 'YOU ARE WALKING PAST',
      cta TEXT NOT NULL DEFAULT 'ENTER THE COLLECTION →',
      description TEXT NOT NULL DEFAULT '',
      cover_image TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'current' CHECK (status IN ('current', 'past', 'upcoming', 'draft')),
      is_primary INTEGER NOT NULL DEFAULT 0,
      display_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS artworks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      artist TEXT NOT NULL,
      year INTEGER NOT NULL,
      price REAL NOT NULL,
      medium TEXT NOT NULL,
      image_url TEXT NOT NULL,
      sheet_index INTEGER NOT NULL DEFAULT 0,
      description TEXT NOT NULL,
      artist_bio TEXT NOT NULL,
      provenance TEXT NOT NULL,
      featured INTEGER NOT NULL DEFAULT 0,
      discount_percent INTEGER NOT NULL DEFAULT 0,
      promo_badge TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'limited', 'sold_out')),
      edition_stock INTEGER NOT NULL DEFAULT 15,
      display_order INTEGER NOT NULL DEFAULT 0,
      visible INTEGER NOT NULL DEFAULT 1,
      exhibition_id INTEGER REFERENCES exhibitions(id) ON DELETE SET NULL,
      artwork_type TEXT NOT NULL DEFAULT 'print' CHECK (artwork_type IN ('print', 'original')),
      original_dimensions TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      customer_phone TEXT NOT NULL DEFAULT '',
      shipping_address TEXT NOT NULL,
      shipping_city TEXT NOT NULL,
      shipping_country TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      channel TEXT NOT NULL DEFAULT 'direct' CHECK (channel IN ('direct', 'whatsapp', 'email')),
      currency TEXT NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD', 'EUR', 'GBP')),
      promo_code TEXT NOT NULL DEFAULT '',
      subtotal_usd REAL NOT NULL,
      discount_usd REAL NOT NULL DEFAULT 0,
      shipping_usd REAL NOT NULL DEFAULT 0,
      total_usd REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'shipped', 'cancelled')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      artwork_id INTEGER REFERENCES artworks(id) ON DELETE SET NULL,
      title_snapshot TEXT NOT NULL,
      artist_snapshot TEXT NOT NULL,
      image_snapshot TEXT NOT NULL,
      paper TEXT NOT NULL,
      size TEXT NOT NULL,
      signature TEXT NOT NULL,
      frame TEXT NOT NULL,
      qty INTEGER NOT NULL,
      unit_price_usd REAL NOT NULL,
      line_total_usd REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      inquiry_number TEXT NOT NULL UNIQUE,
      type TEXT NOT NULL CHECK (type IN ('advisory', 'similar_work')),
      artwork_id INTEGER REFERENCES artworks(id) ON DELETE SET NULL,
      artwork_title TEXT NOT NULL DEFAULT '',
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      customer_phone TEXT NOT NULL DEFAULT '',
      room_context TEXT NOT NULL DEFAULT '',
      budget_range TEXT NOT NULL DEFAULT '',
      message TEXT NOT NULL DEFAULT '',
      channel TEXT NOT NULL DEFAULT 'direct' CHECK (channel IN ('direct', 'whatsapp', 'email')),
      status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'closed')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  ensureArtworkColumns(db);
  ensureExhibitionSettingsColumns(db);

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_exhibitions_order ON exhibitions(is_primary DESC, display_order ASC, id ASC);
    CREATE INDEX IF NOT EXISTS idx_artworks_order ON artworks(featured DESC, display_order ASC, id ASC);
    CREATE INDEX IF NOT EXISTS idx_artworks_exhibition ON artworks(exhibition_id);
    CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at DESC, id DESC);
    CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
    CREATE INDEX IF NOT EXISTS idx_inquiries_created ON inquiries(created_at DESC, id DESC);
  `);

  db.exec('BEGIN IMMEDIATE');
  try {
    const secretRow = db
      .prepare('SELECT value FROM system_config WHERE key = ?')
      .get('session_secret');
    if (!secretRow) {
      db.prepare('INSERT INTO system_config (key, value) VALUES (?, ?)').run(
        'session_secret',
        crypto.randomBytes(32).toString('hex')
      );
    }

    const adminCount = Number(
      (db.prepare('SELECT COUNT(*) as c FROM admin_users').get() as { c: number }).c
    );
    if (adminCount === 0) {
      const email = (process.env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL).trim().toLowerCase();
      const password = process.env.ADMIN_PASSWORD || DEFAULT_ADMIN_PASSWORD;
      const { hash, salt } = hashPassword(password);
      db.prepare('INSERT INTO admin_users (email, password_hash, salt) VALUES (?, ?, ?)').run(
        email,
        hash,
        salt
      );
    }

    const settingsRow = db.prepare('SELECT id FROM exhibition_settings WHERE id = 1').get();
    if (!settingsRow) {
      db.prepare(
        `INSERT INTO exhibition_settings (
          id, brand, logo_url, favicon_url, og_image_url, title, page_title, kicker, cta, description,
          promo_banner_enabled, promo_banner_text, whatsapp_number, contact_email,
          free_shipping_threshold_usd, rolled_shipping_fee_usd, framed_shipping_fee_usd
        ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        DEFAULT_EXHIBITION.brand,
        DEFAULT_EXHIBITION.logoUrl,
        DEFAULT_EXHIBITION.faviconUrl,
        DEFAULT_EXHIBITION.ogImageUrl,
        DEFAULT_EXHIBITION.title,
        DEFAULT_EXHIBITION.pageTitle,
        DEFAULT_EXHIBITION.kicker,
        DEFAULT_EXHIBITION.cta,
        DEFAULT_EXHIBITION.description,
        DEFAULT_EXHIBITION.promoBannerEnabled ? 1 : 0,
        DEFAULT_EXHIBITION.promoBannerText,
        DEFAULT_EXHIBITION.whatsappNumber,
        DEFAULT_EXHIBITION.contactEmail,
        DEFAULT_EXHIBITION.freeShippingThresholdUsd,
        DEFAULT_EXHIBITION.rolledShippingFeeUsd,
        DEFAULT_EXHIBITION.framedShippingFeeUsd
      );
    }

    const promoCount = Number(
      (db.prepare('SELECT COUNT(*) as c FROM promo_codes').get() as { c: number }).c
    );
    if (promoCount === 0) {
      const insertPromo = db.prepare(
        'INSERT INTO promo_codes (code, discount_percent, active, label) VALUES (?, ?, ?, ?)'
      );
      for (const p of DEFAULT_PROMO_CODES) {
        insertPromo.run(p.code, p.discountPercent, p.active ? 1 : 0, p.label);
      }
    }

    const exhibitionCount = Number(
      (db.prepare('SELECT COUNT(*) as c FROM exhibitions').get() as { c: number }).c
    );
    if (exhibitionCount === 0) {
      const insertEx = db.prepare(
        `INSERT INTO exhibitions (
          id, slug, title, season, kicker, cta, description, cover_image, status, is_primary, display_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const ex of SEED_EXHIBITIONS) {
        insertEx.run(
          ex.id,
          ex.slug,
          ex.title,
          ex.season,
          ex.kicker,
          ex.cta,
          ex.description,
          ex.coverImage,
          ex.status,
          ex.isPrimary ? 1 : 0,
          ex.displayOrder
        );
      }
    }

    const artworkCount = Number(
      (db.prepare('SELECT COUNT(*) as c FROM artworks').get() as { c: number }).c
    );
    if (artworkCount === 0) {
      const insertArtwork = db.prepare(
        `INSERT INTO artworks (
          id, slug, title, artist, year, price, medium, image_url, sheet_index,
          description, artist_bio, provenance, featured, discount_percent,
          promo_badge, status, edition_stock, display_order, visible,
          exhibition_id, artwork_type, original_dimensions
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const a of SEED_ARTWORKS) {
        insertArtwork.run(
          a.id,
          a.slug,
          a.title,
          a.artist,
          a.year,
          a.price,
          a.medium,
          a.imageUrl,
          a.sheetIndex,
          a.description,
          a.artistBio,
          a.provenance,
          a.featured ? 1 : 0,
          a.discountPercent,
          a.promoBadge,
          a.status,
          a.editionStock,
          a.displayOrder,
          a.visible ? 1 : 0,
          a.exhibitionId,
          a.artworkType,
          a.originalDimensions
        );
      }
    } else {
      // Backfill any pre-existing artworks missing an exhibition_id
      db.prepare(
        'UPDATE artworks SET exhibition_id = (SELECT id FROM exhibitions ORDER BY is_primary DESC, id ASC LIMIT 1) WHERE exhibition_id IS NULL'
      ).run();
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function getDb(): DatabaseSync {
  if (!dbInstance) {
    ensureDirectories();
    const db = new DatabaseSync(getDatabasePath());
    initSchemaAndSeed(db);
    dbInstance = db;
  }
  return dbInstance;
}
