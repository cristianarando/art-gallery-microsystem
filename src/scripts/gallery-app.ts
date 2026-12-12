import * as THREE from 'three';
import { BACKUP_SHEET, getSheetCrop } from '../data/artworks';
import {
  FRAME_OPTIONS,
  SIZE_OPTIONS,
  buildSimilarWorkInquiryUrls,
  calculateArtworkPrice,
  calculateOrderTotals,
  escapeHtml,
  formatDelta,
  formatMoney,
  getDefaultPricingOptions,
  normalizeLineOptionsForArtwork
} from '../lib/pricing';
import type {
  AdminSessionInfo,
  Artwork,
  BagItem,
  Exhibition,
  ExhibitionSettings,
  Inquiry,
  Order,
  PromoCode,
  PublicCatalogPayload
} from '../types/gallery';

/* ============================================================================
   Constants & Media Queries
   ============================================================================ */
const R = 18;
const RIN = 12.2;
const H = 6.2;
const PW = 1.38;
const PH = (1.38 * 763) / 567;
const PY = 1.95;

const SMALL_MQ =
  '(max-width: 819px), (orientation: portrait) and (max-width: 1100px), (orientation: landscape) and (max-height: 500px)';
const REDUCED_MQ = '(prefers-reduced-motion: reduce)';

const LS_BAG_KEY = 'aurelia_bag_v2';
const LS_SAVED_KEY = 'aurelia_saved_v2';
const LS_PROMO_KEY = 'aurelia_promo_v2';
const LS_THEME_KEY = 'aurelia_room_theme_v4';

type RoomTheme = 'daylight' | 'nocturne';

interface Pose {
  th: number;
  r: number;
  yaw: number;
  y: number;
  pitch: number;
}

interface PrintSlot {
  index: number;
  wall: 'outer' | 'inner';
  angle: number;
  artworkId: number;
  group: THREE.Group;
  printMesh: THREE.Mesh;
  haloMesh: THREE.Mesh;
}

/* ============================================================================
   Initial SSR State Hydration
   ============================================================================ */
function readInitialCatalog(): PublicCatalogPayload {
  const el = document.getElementById('aurelia-state');
  if (!el?.textContent) {
    throw new Error('Missing #aurelia-state payload.');
  }
  return JSON.parse(el.textContent) as PublicCatalogPayload;
}

const initialPayload = readInitialCatalog();
let artworks: Artwork[] = initialPayload.artworks;
let exhibitions: Exhibition[] = initialPayload.exhibitions;
let activeExhibition: Exhibition = initialPayload.activeExhibition;
let exhibition: ExhibitionSettings = initialPayload.exhibition;
let activePromoCodes: PromoCode[] = initialPayload.promoCodes;
const adminSession: AdminSessionInfo = initialPayload.adminSession ?? {
  authenticated: false,
  email: null
};

function findArtworkById(id: number): Artwork | undefined {
  return artworks.find((a) => a.id === id);
}

function findArtworkBySlug(slug: string): Artwork | undefined {
  return artworks.find((a) => a.slug === slug);
}

function findExhibitionBySlug(slug: string): Exhibition | undefined {
  return exhibitions.find((e) => e.slug === slug);
}

/* ============================================================================
   DOM References
   ============================================================================ */
const promoBarEl = document.getElementById('promo-bar') as HTMLElement | null;
const promoBarTextEl = document.getElementById('promo-bar-text') as HTMLElement | null;
const promoBarCloseBtn = document.getElementById('promo-bar-close') as HTMLButtonElement | null;

const navbar = document.getElementById('navbar') as HTMLElement;
const brandLogoEl = document.getElementById('brand-logo') as HTMLElement;
const mobileMenuBtn = document.getElementById('mobile-menu-btn') as HTMLButtonElement;
const mobileMenuEl = document.getElementById('mobile-menu') as HTMLElement;
const mobileSearchTrigger = document.getElementById('mobile-search-trigger') as HTMLButtonElement;
const curatorMenuBtn = document.getElementById('curator-menu-btn') as HTMLButtonElement | null;
const curatorMenuEl = document.getElementById('curator-menu') as HTMLElement | null;
const storefrontLogoutBtn = document.getElementById(
  'storefront-logout-btn'
) as HTMLButtonElement | null;
const mobileLogoutBtn = document.getElementById('mobile-logout-btn') as HTMLButtonElement | null;

const galleryEl = document.getElementById('gallery') as HTMLElement;
const canvas = document.getElementById('webgl') as HTMLCanvasElement;
const veil = document.getElementById('veil') as HTMLElement;
const guiEl = document.getElementById('gui') as HTMLElement;
const viewToggleEl = document.getElementById('view-toggle') as HTMLElement;
const prevBtn = document.getElementById('prev-btn') as HTMLButtonElement;
const nextBtn = document.getElementById('next-btn') as HTMLButtonElement;
const hintLine1 = document.getElementById('hint-line-1') as HTMLElement;
const hintLine2 = document.getElementById('hint-line-2') as HTMLElement;
const focusBarEl = document.getElementById('focus-bar') as HTMLElement;
const focusBarTitleEl = document.getElementById('focus-bar-title') as HTMLElement;
const focusBarMetaEl = document.getElementById('focus-bar-meta') as HTMLElement;
const focusPrevBtn = document.getElementById('focus-prev-btn') as HTMLButtonElement;
const focusNextBtn = document.getElementById('focus-next-btn') as HTMLButtonElement;
const focusOpenBtn = document.getElementById('focus-open-btn') as HTMLButtonElement;
const focusBackBtn = document.getElementById('focus-back-btn') as HTMLButtonElement;

const exhibitionPillBtn = document.getElementById('exhibition-pill') as HTMLButtonElement;
const exhibitionPillLabel = document.getElementById('exhibition-pill-label') as HTMLElement;
const captionKickerEl = document.getElementById('caption-kicker') as HTMLElement;
const corridorCounterEl = document.getElementById('corridor-counter') as HTMLElement;
const captionTitleEl = document.getElementById('caption-title') as HTMLElement;
const captionCtaEl = document.getElementById('caption-cta') as HTMLElement;
const roomDockEl = document.getElementById('room-dock') as HTMLElement;
const roomMinimapEl = document.getElementById('room-minimap') as HTMLElement;
const tourToggleBtn = document.getElementById('tour-toggle-btn') as HTMLButtonElement;
const tourToggleIconEl = document.getElementById('tour-toggle-icon') as HTMLElement;
const tourToggleLabelEl = document.getElementById('tour-toggle-label') as HTMLElement;
const roomThemeBtn = document.getElementById('room-theme-btn') as HTMLButtonElement;
const roomThemeLabelEl = document.getElementById('room-theme-label') as HTMLElement;

const toggleGalleryBtn = document.getElementById('toggle-gallery') as HTMLButtonElement;
const toggleListBtn = document.getElementById('toggle-list') as HTMLButtonElement;
const enterCollectionLink = document.getElementById('enter-collection') as HTMLAnchorElement;
const pillEl = document.getElementById('pill') as HTMLElement;
const flyerEl = document.getElementById('flyer') as HTMLElement;
const flyerImg = document.getElementById('flyer-img') as HTMLImageElement;

const pageEl = document.getElementById('page') as HTMLElement;
const detailBackGalleryBtn = document.getElementById('detail-back-gallery') as HTMLButtonElement;
const detailBackListBtn = document.getElementById('detail-back-list') as HTMLButtonElement;
const detailExhibitionCrumb = document.getElementById(
  'detail-exhibition-crumb'
) as HTMLButtonElement;
const detailEditAdminLink = document.getElementById('detail-edit-admin') as HTMLAnchorElement;
const detailBadgesEl = document.getElementById('detail-badges') as HTMLElement;
const detailArtBox = document.getElementById('detail-art-box') as HTMLElement;
const detailImg = document.getElementById('detail-img') as HTMLImageElement;
const detailZoomLens = document.getElementById('detail-zoom-lens') as HTMLElement;
const detailZoomBtn = document.getElementById('detail-zoom-btn') as HTMLButtonElement;
const detailEdition = document.getElementById('detail-edition') as HTMLElement;
const viewInRoomBtn = document.getElementById('view-in-room-btn') as HTMLButtonElement;
const bookmarkBtn = document.getElementById('bookmark-btn') as HTMLButtonElement;
const bookmarkLabelEl = document.getElementById('bookmark-label') as HTMLElement;
const detailTitle = document.getElementById('detail-title') as HTMLElement;
const detailArtist = document.getElementById('detail-artist') as HTMLElement;
const detailDesc = document.getElementById('detail-desc') as HTMLElement;
const detailOriginalSpec = document.getElementById('detail-original-spec') as HTMLElement;
const detailOrigMedium = document.getElementById('detail-orig-medium') as HTMLElement;
const detailOrigDims = document.getElementById('detail-orig-dims') as HTMLElement;
const printOnlyOptionsEl = document.getElementById('print-only-options') as HTMLElement;
const detailPrice = document.getElementById('detail-price') as HTMLElement;
const detailComparePrice = document.getElementById('detail-compare-price') as HTMLElement;
const detailDiscountPill = document.getElementById('detail-discount-pill') as HTMLElement;
const detailBreakdown = document.getElementById('detail-breakdown') as HTMLElement;
const detailCraftNote = document.getElementById('detail-craft-note') as HTMLElement;
const detailShipNote = document.getElementById('detail-ship-note') as HTMLElement;
const detailStockNote = document.getElementById('detail-stock-note') as HTMLElement;
const valPaper = document.getElementById('val-paper') as HTMLElement;
const valSize = document.getElementById('val-size') as HTMLElement;
const valSignature = document.getElementById('val-signature') as HTMLElement;
const valFrame = document.getElementById('val-frame') as HTMLElement;
const buyRowEl = document.getElementById('buy-row') as HTMLElement;
const qtyBoxEl = document.getElementById('qty-box') as HTMLElement;
const qtyDecBtn = document.getElementById('qty-dec') as HTMLButtonElement;
const qtyIncBtn = document.getElementById('qty-inc') as HTMLButtonElement;
const qtyValEl = document.getElementById('qty-val') as HTMLElement;
const addToBagBtn = document.getElementById('add-to-bag-btn') as HTMLButtonElement;
const buyNowBtn = document.getElementById('buy-now-btn') as HTMLButtonElement;
const soldOutActionsEl = document.getElementById('sold-out-actions') as HTMLElement;
const soldOutNoteEl = document.getElementById('sold-out-note') as HTMLElement;
const inquireSimilarBtn = document.getElementById('inquire-similar-btn') as HTMLButtonElement;
const accProvenanceBody = document.getElementById('acc-provenance-body') as HTMLElement;
const collectionRow = document.getElementById('collection-row') as HTMLElement;

const listEl = document.getElementById('list') as HTMLElement;
const listTitleEl = document.getElementById('list-title') as HTMLElement;
const listSubEl = document.getElementById('list-sub') as HTMLElement;
const listAvailableOnlyCheck = document.getElementById('list-available-only') as HTMLInputElement;
const listSearchInput = document.getElementById('list-search') as HTMLInputElement;
const listSortSelect = document.getElementById('list-sort') as HTMLSelectElement;
const listCollectionsEl = document.getElementById('list-collections') as HTMLElement;
const listFiltersEl = document.getElementById('list-filters') as HTMLElement;
const listGridEl = document.getElementById('list-grid') as HTMLElement;

const drawerBackdrop = document.getElementById('drawer-backdrop') as HTMLElement;
const drawerEl = document.getElementById('drawer') as HTMLElement;
const drawerCloseBtn = document.getElementById('drawer-close') as HTMLButtonElement;
const drawerShipTextEl = document.getElementById('drawer-ship-text') as HTMLElement;
const drawerShipFillEl = document.getElementById('drawer-ship-fill') as HTMLElement;
const drawerItemsEl = document.getElementById('drawer-items') as HTMLElement;
const bagPromoInput = document.getElementById('bag-promo-input') as HTMLInputElement;
const bagPromoApplyBtn = document.getElementById('bag-promo-apply') as HTMLButtonElement;
const bagPromoMsgEl = document.getElementById('bag-promo-msg') as HTMLElement;
const drawerSubtotalEl = document.getElementById('drawer-subtotal') as HTMLElement;
const drawerDiscountRowEl = document.getElementById('drawer-discount-row') as HTMLElement;
const drawerDiscountLabelEl = document.getElementById('drawer-discount-label') as HTMLElement;
const drawerDiscountValEl = document.getElementById('drawer-discount-val') as HTMLElement;
const drawerShippingEl = document.getElementById('drawer-shipping') as HTMLElement;
const drawerTotalEl = document.getElementById('drawer-total') as HTMLElement;
const checkoutBtn = document.getElementById('checkout-btn') as HTMLButtonElement;
const openBagBtn = document.getElementById('open-bag') as HTMLButtonElement;
const bagBadgeEl = document.getElementById('bag-badge') as HTMLElement;
const savedDotEl = document.getElementById('saved-dot') as HTMLElement;
const openSearchBtn = document.getElementById('open-search') as HTMLButtonElement;

const modalBackdrop = document.getElementById('utility-modal') as HTMLElement;
const modalTitle = document.getElementById('modal-title') as HTMLElement;
const modalBody = document.getElementById('modal-body') as HTMLElement;
const modalCloseBtn = document.getElementById('modal-close') as HTMLButtonElement;

const lightboxEl = document.getElementById('art-lightbox') as HTMLElement;
const lightboxCloseBtn = document.getElementById('lightbox-close') as HTMLButtonElement;
const lightboxImg = document.getElementById('lightbox-img') as HTMLImageElement;
const lightboxCaption = document.getElementById('lightbox-caption') as HTMLElement;

const toastEl = document.getElementById('toast') as HTMLElement;

/* ============================================================================
   Utilities & Persistence
   ============================================================================ */
const smallQuery = window.matchMedia(SMALL_MQ);
const reducedQuery = window.matchMedia(REDUCED_MQ);

const isSmallScreen = (): boolean => smallQuery.matches;
const isPortraitSmall = (): boolean => isSmallScreen() && window.innerHeight > window.innerWidth;
const isReducedMotion = (): boolean => reducedQuery.matches;

let toastTimer: number | null = null;
function showToast(msg: string): void {
  toastEl.textContent = msg;
  toastEl.classList.add('is-visible');
  if (toastTimer !== null) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastEl.classList.remove('is-visible');
    toastTimer = null;
  }, 2400);
}

function makeLineId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `line-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function loadRoomTheme(): RoomTheme {
  try {
    const saved = localStorage.getItem(LS_THEME_KEY);
    if (saved === 'nocturne') return 'nocturne';
  } catch {
    // ignore
  }
  return 'daylight';
}

function saveRoomTheme(theme: RoomTheme): void {
  try {
    localStorage.setItem(LS_THEME_KEY, theme);
  } catch {
    // ignore
  }
}

function loadSavedIds(): Set<number> {
  try {
    const raw = localStorage.getItem(LS_SAVED_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        return new Set(parsed.map(Number).filter((id) => Number.isFinite(id)));
      }
    }
  } catch {
    // ignore
  }
  return new Set();
}

function loadBag(): BagItem[] {
  try {
    const raw = localStorage.getItem(LS_BAG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is BagItem => Boolean(item && typeof item === 'object'))
      .map((item) => {
        const art = findArtworkById(Number(item.artworkId));
        const artworkType = art?.artworkType ?? (item.artworkType === 'original' ? 'original' : 'print');
        const originalDimensions = art?.originalDimensions ?? String(item.originalDimensions || '');
        const opts = art
          ? normalizeLineOptionsForArtwork(art, {
              paper: item.paper,
              size: item.size,
              signature: item.signature,
              frame: item.frame
            })
          : {
              paper: String(item.paper || 'Art Paper'),
              size: String(item.size || '11.7 × 16.5" (A3)'),
              signature: String(item.signature || 'Unsigned'),
              frame: String(item.frame || 'Unframed')
            };
        const priced = art ? calculateArtworkPrice(art, opts) : null;
        return {
          lineId: String(item.lineId || makeLineId()),
          artworkId: Number(item.artworkId),
          slug: art?.slug ?? String(item.slug || ''),
          title: art?.title ?? String(item.title || 'Artwork'),
          artist: art?.artist ?? String(item.artist || ''),
          imageUrl: art?.imageUrl ?? String(item.imageUrl || ''),
          medium: art?.medium ?? String(item.medium || ''),
          artworkType,
          originalDimensions,
          paper: opts.paper,
          size: opts.size,
          signature: opts.signature,
          frame: opts.frame,
          unitPriceUsd: priced ? priced.unitPriceUsd : Number(item.unitPriceUsd) || 60,
          compareAtUnitUsd: priced ? priced.compareAtUnitUsd : Number(item.compareAtUnitUsd) || 60,
          qty:
            artworkType === 'original'
              ? 1
              : Math.max(1, Math.min(20, Number(item.qty) || 1))
        };
      });
  } catch {
    return [];
  }
}

function loadAppliedPromo(): string {
  try {
    return (localStorage.getItem(LS_PROMO_KEY) || '').trim().toUpperCase();
  } catch {
    return '';
  }
}

/* ============================================================================
   Application State
   ============================================================================ */
let viewMode: 'gallery' | 'list' | 'page' = 'gallery';
let roomTheme: RoomTheme = loadRoomTheme();
let activeArtworkId: number = artworks[0]?.id ?? 1;
let lastArtworkId: number = artworks[0]?.id ?? 1;

const defaultOpts = getDefaultPricingOptions();
let selectedPaper = defaultOpts.paper;
let selectedSize = defaultOpts.size;
let selectedSignature = defaultOpts.signature;
let selectedFrame = defaultOpts.frame;
let qty = 1;

let listCollection = 'all';
let listFilter = 'all';
let listSearch = '';
let listSort = 'curated';
let listAvailableOnly = false;

const savedIds = loadSavedIds();
const bag: BagItem[] = loadBag();
let appliedPromoCode = loadAppliedPromo();

let detailRevealTimer: number | null = null;
let activeFlyerAnim: Animation | null = null;

function persistBag(): void {
  try {
    localStorage.setItem(LS_BAG_KEY, JSON.stringify(bag));
  } catch {
    // ignore
  }
}

function persistSaved(): void {
  try {
    localStorage.setItem(LS_SAVED_KEY, JSON.stringify(Array.from(savedIds)));
  } catch {
    // ignore
  }
  savedDotEl.classList.toggle('is-visible', savedIds.size > 0);
}

function persistPromo(): void {
  try {
    localStorage.setItem(LS_PROMO_KEY, appliedPromoCode);
  } catch {
    // ignore
  }
}

function getActivePromoRecord(): PromoCode | null {
  if (!appliedPromoCode) return null;
  return activePromoCodes.find((p) => p.code.toUpperCase() === appliedPromoCode && p.active) ?? null;
}

/* ============================================================================
   Three.js 3D Viewing Room Engine — Unique Curated Spacing + Daylight/Nocturne
   ============================================================================ */
function getArtStep(count: number): number {
  if (count <= 1) return 0.28;
  return Math.min(0.28, (Math.PI * 1.75) / (count - 1));
}

function getWalkOffset(): number {
  return isPortraitSmall() ? 0.26 : 0.16;
}

function getWalkPose(th: number): Pose {
  if (isPortraitSmall()) {
    return { th, r: 15.2, yaw: -0.34, y: 1.9, pitch: -0.08 };
  }
  return { th, r: 15.5, yaw: -0.26, y: 1.92, pitch: -0.08 };
}

function getFocusPose(wall: 'outer' | 'inner', th: number): Pose {
  const portrait = isPortraitSmall();
  const offset = portrait ? 5.1 : 4.15;
  const y = portrait ? PY - 0.85 : PY - 0.44;
  if (wall === 'outer') {
    return { th, r: R - offset, yaw: Math.PI / 2, y, pitch: 0 };
  }
  return { th, r: RIN + offset, yaw: -Math.PI / 2, y, pitch: 0 };
}

function getShortestAngle(targetAngle: number, referenceAngle: number): number {
  let diff = (targetAngle - referenceAngle + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return referenceAngle + diff - Math.PI;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function makeArchitecturalWallTexture(theme: RoomTheme, isOuter: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  if (theme === 'nocturne') {
    grad.addColorStop(0, '#0E0E0C');
    grad.addColorStop(0.2, '#171614');
    grad.addColorStop(0.75, '#191816');
    grad.addColorStop(0.95, '#131210');
    grad.addColorStop(1, '#0C0C0A');
  } else if (isOuter) {
    grad.addColorStop(0, '#E9E4DA');
    grad.addColorStop(0.18, '#F4F1EB');
    grad.addColorStop(0.74, '#F1ECE4');
    grad.addColorStop(0.94, '#E7E0D3');
    grad.addColorStop(1, '#DAD2C2');
  } else {
    grad.addColorStop(0, '#ECE7DE');
    grad.addColorStop(0.22, '#F7F4EE');
    grad.addColorStop(0.78, '#F3EEE6');
    grad.addColorStop(1, '#DDD5C5');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle architectural stone / plaster grain + travertine seams
  ctx.fillStyle = theme === 'nocturne' ? 'rgba(255,255,255,0.018)' : 'rgba(23,22,21,0.02)';
  for (let i = 0; i < 600; i++) {
    const gx = (i * 73) % 512;
    const gy = (i * 137) % 512;
    ctx.fillRect(gx, gy, (i % 5) + 1, 1);
  }

  ctx.strokeStyle = theme === 'nocturne' ? 'rgba(255,255,255,0.04)' : 'rgba(23,22,21,0.045)';
  ctx.lineWidth = 1;
  for (const rowY of [130, 260, 390]) {
    ctx.beginPath();
    ctx.moveTo(0, rowY);
    ctx.lineTo(512, rowY);
    ctx.stroke();
  }

  // Museum baseboard trim
  ctx.fillStyle = theme === 'nocturne' ? 'rgba(197, 160, 89, 0.14)' : 'rgba(154, 123, 79, 0.16)';
  ctx.fillRect(0, 494, 512, 3);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(isOuter ? 18 : 12, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFloorTexture(theme: RoomTheme): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(512, 512, (512 * RIN) / R, 512, 512, 512);

  if (theme === 'nocturne') {
    grad.addColorStop(0, '#141311');
    grad.addColorStop(0.5, '#1D1C19');
    grad.addColorStop(1, '#151412');
  } else {
    grad.addColorStop(0, '#DFD3BC');
    grad.addColorStop(0.55, '#EAE1CE');
    grad.addColorStop(1, '#E2D6C0');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle concentric & plank stone sheen
  ctx.strokeStyle = theme === 'nocturne' ? 'rgba(255,255,255,0.025)' : 'rgba(23,22,21,0.03)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 42; i++) {
    const radius = 340 + i * 5;
    ctx.beginPath();
    ctx.arc(512, 512, radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeRadialPlaneTexture(
  innerColor: string,
  innerStop: number,
  outerColor: string
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 128 * innerStop, 128, 128, 128);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(1, outerColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawLabelCanvas(labelCanvas: HTMLCanvasElement, work: Artwork, theme: RoomTheme): void {
  const ctx = labelCanvas.getContext('2d')!;
  ctx.clearRect(0, 0, 640, 260);
  const inkMain = theme === 'nocturne' ? '#F4F1EA' : '#171615';
  const inkAccent =
    work.status === 'sold_out' || work.discountPercent > 0
      ? theme === 'nocturne'
        ? '#E69A9F'
        : '#8C2F39'
      : theme === 'nocturne'
        ? '#C5A059'
        : '#9A7B4F';

  ctx.fillStyle = inkMain;
  ctx.textBaseline = 'alphabetic';

  ctx.globalAlpha = 0.88;
  ctx.font = '500 50px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(work.artist, 30, 80);

  ctx.globalAlpha = 1;
  ctx.font = 'italic 500 52px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(work.title, 30, 146);

  const badgeParts: string[] = [String(work.year)];
  if (work.status === 'sold_out' || work.editionStock <= 0) {
    badgeParts.push('COLLECTED');
  } else if (work.artworkType === 'original') {
    badgeParts.push('ORIGINAL 1/1');
  } else if (work.discountPercent > 0) {
    badgeParts.push(`${work.discountPercent}% OFF`);
  } else if (work.featured) {
    badgeParts.push('CURATED');
  } else {
    badgeParts.push('ARCHIVAL PRINT');
  }

  ctx.globalAlpha = 0.92;
  ctx.fillStyle = inkAccent;
  ctx.font = '500 28px "DM Mono", ui-monospace, monospace';
  ctx.fillText(badgeParts.join(' · '), 30, 212);
  ctx.globalAlpha = 1;
}

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#F4F2EE');
scene.fog = new THREE.Fog('#F4F2EE', 10, 44);

scene.add(new THREE.HemisphereLight(0xfffdf6, 0xe0d5be, 1.55));
scene.add(new THREE.AmbientLight(0xfff6e6, 0.55));

const camera = new THREE.PerspectiveCamera(
  window.innerWidth >= window.innerHeight ? 56 : 70,
  window.innerWidth / window.innerHeight,
  0.05,
  100
);

const outerWallMat = new THREE.MeshBasicMaterial({
  map: makeArchitecturalWallTexture(roomTheme, true),
  side: THREE.BackSide
});
const outerWall = new THREE.Mesh(
  new THREE.CylinderGeometry(R, R, H, 160, 1, true),
  outerWallMat
);
outerWall.position.y = H / 2;
scene.add(outerWall);

const innerPillarMat = new THREE.MeshBasicMaterial({
  map: makeArchitecturalWallTexture(roomTheme, false),
  side: THREE.FrontSide
});
const innerPillar = new THREE.Mesh(
  new THREE.CylinderGeometry(RIN, RIN, H, 120, 1, true),
  innerPillarMat
);
innerPillar.position.y = H / 2;
scene.add(innerPillar);

const floorMat = new THREE.MeshBasicMaterial({ map: makeFloorTexture(roomTheme) });
const floorMesh = new THREE.Mesh(new THREE.CircleGeometry(R, 160), floorMat);
floorMesh.rotation.x = -Math.PI / 2;
scene.add(floorMesh);

const ceilingMat = new THREE.MeshBasicMaterial({
  color: roomTheme === 'nocturne' ? '#11110F' : '#ECE8DF',
  side: THREE.BackSide
});
const ceilingMesh = new THREE.Mesh(new THREE.CircleGeometry(R, 160), ceilingMat);
ceilingMesh.rotation.x = -Math.PI / 2;
ceilingMesh.position.y = H;
scene.add(ceilingMesh);

const daylightHaloTex = makeRadialPlaneTexture('rgba(255,255,255,0.92)', 0.35, 'rgba(255,255,255,0)');
const nocturneHaloTex = makeRadialPlaneTexture('rgba(255,228,178,0.42)', 0.25, 'rgba(255,228,178,0)');
const haloMat = new THREE.MeshBasicMaterial({
  map: roomTheme === 'nocturne' ? nocturneHaloTex : daylightHaloTex,
  transparent: true,
  depthWrite: false,
  fog: true
});
const shadowMat = new THREE.MeshBasicMaterial({
  map: makeRadialPlaneTexture('rgba(23,22,21,0.34)', 0.28, 'rgba(23,22,21,0)'),
  transparent: true,
  depthWrite: false,
  fog: true
});
const frameMat = new THREE.MeshBasicMaterial({
  color: roomTheme === 'nocturne' ? '#2A2825' : '#9A7B4F'
});
const featuredFrameMat = new THREE.MeshBasicMaterial({
  color: roomTheme === 'nocturne' ? '#C5A059' : '#171615'
});

const haloGeo = new THREE.PlaneGeometry(2.15 * PW, 1.8 * PH);
const shadowGeo = new THREE.PlaneGeometry(1.25 * PW, 1.18 * PH);
const frameGeo = new THREE.BoxGeometry(PW + 0.065, PH + 0.065, 0.055);
const printGeo = new THREE.PlaneGeometry(PW, PH);
const labelGeo = new THREE.PlaneGeometry(0.95, (0.95 * 260) / 640);

const maxAniso = renderer.capabilities.getMaxAnisotropy();
const textureLoader = new THREE.TextureLoader();
textureLoader.setCrossOrigin('anonymous');

let backupSheetTex: THREE.Texture | null = null;
let backupSheetPromise: Promise<THREE.Texture> | null = null;

function loadBackupSheet(): Promise<THREE.Texture> {
  if (backupSheetTex) return Promise.resolve(backupSheetTex);
  if (!backupSheetPromise) {
    backupSheetPromise = new Promise((resolve, reject) => {
      textureLoader.load(
        BACKUP_SHEET.url,
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = maxAniso;
          backupSheetTex = tex;
          resolve(tex);
        },
        undefined,
        reject
      );
    });
  }
  return backupSheetPromise;
}

const slotsGroup = new THREE.Group();
scene.add(slotsGroup);

let slots: PrintSlot[] = [];
let printMeshes: THREE.Mesh[] = [];
const printMaterialsById = new Map<number, THREE.MeshBasicMaterial>();
const labelRecordsById = new Map<
  number,
  { canvas: HTMLCanvasElement; tex: THREE.CanvasTexture; mat: THREE.MeshBasicMaterial; work: Artwork }
>();

function renderAllLabels(): void {
  for (const rec of labelRecordsById.values()) {
    drawLabelCanvas(rec.canvas, rec.work, roomTheme);
    rec.tex.needsUpdate = true;
  }
}

function disposeDynamicMaterials(): void {
  for (const mat of printMaterialsById.values()) {
    mat.map?.dispose();
    mat.dispose();
  }
  printMaterialsById.clear();

  for (const rec of labelRecordsById.values()) {
    rec.tex.dispose();
    rec.mat.dispose();
  }
  labelRecordsById.clear();
}

function getActiveCorridorWorks(): Artwork[] {
  const byEx = artworks.filter((w) => w.exhibitionId === activeExhibition.id);
  return byEx.length > 0 ? byEx : artworks;
}

function getCorridorBounds(): { minTh: number; maxTh: number } {
  const n = Math.max(1, slots.length);
  const step = getArtStep(n);
  const d = getWalkOffset();
  return {
    minTh: -(n - 1) * step - 0.16,
    maxTh: d + 0.16
  };
}

function syncRoomThemeClasses(): void {
  const activeNocturne = roomTheme === 'nocturne' && viewMode === 'gallery';
  document.body.classList.toggle('room-nocturne', activeNocturne);
  roomThemeBtn.setAttribute('aria-pressed', String(roomTheme === 'nocturne'));
  roomThemeLabelEl.textContent = roomTheme === 'nocturne' ? '☀ Daylight' : '◐ Nocturne';
}

function applyRoomTheme(nextTheme: RoomTheme): void {
  roomTheme = nextTheme;
  saveRoomTheme(nextTheme);
  syncRoomThemeClasses();

  const wallHex = nextTheme === 'nocturne' ? '#131311' : '#F4F2EE';
  scene.background = new THREE.Color(wallHex);
  scene.fog = new THREE.Fog(wallHex, 10, 44);

  outerWallMat.map?.dispose();
  outerWallMat.map = makeArchitecturalWallTexture(nextTheme, true);
  outerWallMat.needsUpdate = true;

  innerPillarMat.map?.dispose();
  innerPillarMat.map = makeArchitecturalWallTexture(nextTheme, false);
  innerPillarMat.needsUpdate = true;

  floorMat.map?.dispose();
  floorMat.map = makeFloorTexture(nextTheme);
  floorMat.needsUpdate = true;

  ceilingMat.color.set(nextTheme === 'nocturne' ? '#11110F' : '#ECE8DF');
  haloMat.map = nextTheme === 'nocturne' ? nocturneHaloTex : daylightHaloTex;
  haloMat.needsUpdate = true;

  frameMat.color.set(nextTheme === 'nocturne' ? '#2A2825' : '#9A7B4F');
  featuredFrameMat.color.set(nextTheme === 'nocturne' ? '#C5A059' : '#171615');

  renderAllLabels();
}

function renderRoomDock(): void {
  roomDockEl.innerHTML = slots
    .map((slot, idx) => {
      const work = findArtworkById(slot.artworkId);
      if (!work) return '';
      const numStr = String(idx + 1).padStart(2, '0');
      return `
        <button
          type="button"
          class="dock-item"
          data-dock-idx="${idx}"
          title="${escapeHtml(work.title)} — ${escapeHtml(work.artist)}"
          aria-label="Go to artwork ${numStr}: ${escapeHtml(work.title)}"
        >
          <img src="${escapeHtml(work.imageUrl)}" alt="" crossorigin="anonymous" />
          <span class="dock-item__num">${numStr}</span>
        </button>
      `;
    })
    .join('');
}

let minimapCamEl: SVGGElement | null = null;
function renderMinimap(): void {
  const n = slots.length;
  if (n === 0) {
    roomMinimapEl.innerHTML = '';
    minimapCamEl = null;
    return;
  }

  const startAng = 0.12;
  const endAng = -(n - 1) * getArtStep(n) - 0.12;
  const scale = 38 / R;

  const arcPath = (rad: number) => {
    const rSvg = rad * scale;
    const x1 = 50 + rSvg * Math.cos(startAng);
    const y1 = 50 + rSvg * Math.sin(startAng);
    const x2 = 50 + rSvg * Math.cos(endAng);
    const y2 = 50 + rSvg * Math.sin(endAng);
    const span = Math.abs(startAng - endAng);
    const largeArc = span > Math.PI ? 1 : 0;
    return `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${rSvg.toFixed(1)} ${rSvg.toFixed(1)} 0 ${largeArc} 0 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  };

  const nodesSvg = slots
    .map((s, idx) => {
      const rWorld = s.wall === 'outer' ? R : RIN;
      const cx = 50 + rWorld * scale * Math.cos(s.angle);
      const cy = 50 + rWorld * scale * Math.sin(s.angle);
      return `<circle class="minimap-node" data-minimap-idx="${idx}" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="3.4" fill="currentColor" opacity="0.55" />`;
    })
    .join('');

  roomMinimapEl.innerHTML = `
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="${(R * scale).toFixed(1)}" fill="none" stroke="currentColor" stroke-width="0.6" opacity="0.16" />
      <circle cx="50" cy="50" r="${(RIN * scale).toFixed(1)}" fill="none" stroke="currentColor" stroke-width="0.6" opacity="0.16" />
      <path d="${arcPath(R)}" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.45" />
      <path d="${arcPath(RIN)}" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.45" />
      ${nodesSvg}
      <g id="minimap-cam" transform="translate(50,50)">
        <path d="M 0 0 L 11 -5 A 12 12 0 0 1 11 5 Z" fill="#9A7B4F" opacity="0.38" />
        <circle cx="0" cy="0" r="2.8" fill="#9A7B4F" />
      </g>
    </svg>
  `;
  minimapCamEl = roomMinimapEl.querySelector<SVGGElement>('#minimap-cam');
}

function updateSpatialIndicators(pose: Pose, force = false): void {
  if (slots.length === 0) return;

  if (minimapCamEl) {
    const scale = 38 / R;
    const cx = 50 + pose.r * scale * Math.cos(pose.th);
    const cy = 50 + pose.r * scale * Math.sin(pose.th);
    const tx = Math.sin(pose.th);
    const tz = -Math.cos(pose.th);
    const nx = Math.cos(pose.th);
    const nz = Math.sin(pose.th);
    const dx = Math.cos(pose.yaw) * tx + Math.sin(pose.yaw) * nx;
    const dz = Math.cos(pose.yaw) * tz + Math.sin(pose.yaw) * nz;
    const deg = (Math.atan2(dz, dx) * 180) / Math.PI;
    minimapCamEl.setAttribute(
      'transform',
      `translate(${cx.toFixed(1)}, ${cy.toFixed(1)}) rotate(${deg.toFixed(1)})`
    );
  }

  const activeIdx = focusedSlot ? focusedSlot.index : getNearestSlotIndex(pose.th);
  if (!force && activeIdx === lastActiveHudIdx) return;
  lastActiveHudIdx = activeIdx;

  const num = String(activeIdx + 1).padStart(2, '0');
  const tot = String(slots.length).padStart(2, '0');
  corridorCounterEl.textContent = `${num} / ${tot}`;

  roomDockEl.querySelectorAll<HTMLElement>('.dock-item').forEach((btn) => {
    const isMatch = Number(btn.dataset.dockIdx) === activeIdx;
    btn.classList.toggle('is-active', isMatch);
    if (isMatch) {
      btn.scrollIntoView({ behavior: isReducedMotion() ? 'auto' : 'smooth', inline: 'center', block: 'nearest' });
    }
  });

  roomMinimapEl.querySelectorAll<SVGCircleElement>('[data-minimap-idx]').forEach((circle) => {
    const isMatch = Number(circle.dataset.minimapIdx) === activeIdx;
    circle.setAttribute('r', isMatch ? '4.4' : '3.2');
    circle.setAttribute('fill', isMatch ? '#9A7B4F' : 'currentColor');
    circle.setAttribute('opacity', isMatch ? '1' : '0.5');
  });
}

let lastActiveHudIdx = -1;

function getNearestSlotIndex(th: number): number {
  if (slots.length === 0) return 0;
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < slots.length; i++) {
    const shortAng = getShortestAngle(slots[i].angle, th);
    const dist = Math.abs(shortAng - th);
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }
  return bestIdx;
}

function buildGallerySlots(): Promise<void> {
  slotsGroup.clear();
  disposeDynamicMaterials();
  slots = [];
  printMeshes = [];
  lastActiveHudIdx = -1;

  const corridorWorks = getActiveCorridorWorks();
  if (corridorWorks.length === 0) {
    renderRoomDock();
    renderMinimap();
    return Promise.resolve();
  }

  const artStep = getArtStep(corridorWorks.length);

  const loadPromises = corridorWorks.map((work) => {
    const placeholderTex = new THREE.DataTexture(new Uint8Array([238, 233, 224, 255]), 1, 1);
    placeholderTex.colorSpace = THREE.SRGBColorSpace;
    placeholderTex.needsUpdate = true;

    const mat = new THREE.MeshBasicMaterial({ map: placeholderTex });
    printMaterialsById.set(work.id, mat);

    const labelCanvas = document.createElement('canvas');
    labelCanvas.width = 640;
    labelCanvas.height = 260;
    const labelTex = new THREE.CanvasTexture(labelCanvas);
    labelTex.colorSpace = THREE.SRGBColorSpace;
    labelTex.anisotropy = maxAniso;
    const labelMat = new THREE.MeshBasicMaterial({
      map: labelTex,
      transparent: true,
      depthWrite: false
    });
    labelRecordsById.set(work.id, { canvas: labelCanvas, tex: labelTex, mat: labelMat, work });
    drawLabelCanvas(labelCanvas, work, roomTheme);
    labelTex.needsUpdate = true;

    return new Promise<void>((resolve) => {
      textureLoader.load(
        work.imageUrl,
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = maxAniso;
          placeholderTex.dispose();
          mat.map = tex;
          mat.needsUpdate = true;
          resolve();
        },
        undefined,
        async () => {
          try {
            const sheet = await loadBackupSheet();
            const clone = sheet.clone();
            const crop = getSheetCrop(work.sheetIndex);
            clone.repeat.set(crop.w / BACKUP_SHEET.width, crop.h / BACKUP_SHEET.height);
            clone.offset.set(
              crop.x / BACKUP_SHEET.width,
              1 - (crop.y + crop.h) / BACKUP_SHEET.height
            );
            clone.colorSpace = THREE.SRGBColorSpace;
            clone.anisotropy = maxAniso;
            clone.needsUpdate = true;
            placeholderTex.dispose();
            mat.map = clone;
            mat.needsUpdate = true;
          } catch {
            // Keep warm placeholder
          }
          resolve();
        }
      );
    });
  });

  // Hang each unique exhibition artwork once (alternating right outer wall & left inner wall)
  corridorWorks.forEach((work, index) => {
    const wall: 'outer' | 'inner' = index % 2 === 0 ? 'outer' : 'inner';
    const angle = -index * artStep;

    const group = new THREE.Group();
    const radius = wall === 'outer' ? 17.98 : 12.22;
    const gx = radius * Math.cos(angle);
    const gz = radius * Math.sin(angle);
    group.position.set(gx, 0, gz);
    if (wall === 'outer') group.lookAt(0, 0, 0);
    else group.lookAt(2 * gx, 0, 2 * gz);

    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.position.set(0, PY + 0.05, 0.005);
    group.add(halo);

    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.position.set(0.05, PY - 0.06, 0.01);
    group.add(shadow);

    const frame = new THREE.Mesh(
      frameGeo,
      work.featured || work.artworkType === 'original' ? featuredFrameMat : frameMat
    );
    frame.position.set(0, PY, 0.045);
    group.add(frame);

    const printMesh = new THREE.Mesh(printGeo, printMaterialsById.get(work.id)!);
    printMesh.position.set(0, PY, 0.077);
    group.add(printMesh);

    const label = new THREE.Mesh(labelGeo, labelRecordsById.get(work.id)!.mat);
    label.position.set(-PW / 2 + 0.48, PY - PH / 2 - 0.42, 0.02);
    group.add(label);

    slotsGroup.add(group);

    const slot: PrintSlot = {
      index,
      wall,
      angle,
      artworkId: work.id,
      group,
      printMesh,
      haloMesh: halo
    };
    printMesh.userData.slot = slot;
    slots.push(slot);
    printMeshes.push(printMesh);
  });

  renderRoomDock();
  renderMinimap();

  return Promise.all(loadPromises).then(() => {
    renderAllLabels();
    updateSpatialIndicators(currentPose, true);
  });
}

const initialTextureLoad = buildGallerySlots();

/* ============================================================================
   Camera Pose, Focus Action Placard, Guided Tour & Navigation
   ============================================================================ */
const initialD = getWalkOffset();
const initialWalk = getWalkPose(initialD);

let targetTh = initialD;
const currentPose: Pose = {
  th: initialD + 0.16,
  r: initialWalk.r - 0.35,
  yaw: initialWalk.yaw,
  y: initialWalk.y,
  pitch: initialWalk.pitch
};

let focusedSlot: PrintSlot | null = null;
let hoverSlot: PrintSlot | null = null;
let pointerClientX = 0;
let pointerClientY = 0;
let pointerInside = false;

let introActive = false;
let introStart = 0;
let introDone = false;
const introFrom: Pose = { ...currentPose };

const glide = {
  active: false,
  startTime: 0,
  duration: 850,
  from: { ...currentPose },
  to: { ...initialWalk }
};

let tourActive = false;
let tourTimer: number | null = null;

function stopGuidedTour(): void {
  if (!tourActive && tourTimer === null) return;
  tourActive = false;
  if (tourTimer !== null) {
    window.clearTimeout(tourTimer);
    tourTimer = null;
  }
  tourToggleBtn.classList.remove('is-active');
  tourToggleBtn.setAttribute('aria-pressed', 'false');
  tourToggleIconEl.textContent = '▶';
  tourToggleLabelEl.textContent = 'Guided Tour';
}

function scheduleNextTourStop(): void {
  if (!tourActive || slots.length === 0 || viewMode !== 'gallery') return;
  tourTimer = window.setTimeout(() => {
    if (!tourActive || slots.length === 0 || viewMode !== 'gallery') return;
    const curIdx = focusedSlot ? focusedSlot.index : getNearestSlotIndex(currentPose.th);
    const nextIdx = (curIdx + 1) % slots.length;
    focusSlot(slots[nextIdx], false);
    scheduleNextTourStop();
  }, 4500);
}

function toggleGuidedTour(): void {
  if (tourActive) {
    stopGuidedTour();
    return;
  }
  if (slots.length === 0) return;
  tourActive = true;
  tourToggleBtn.classList.add('is-active');
  tourToggleBtn.setAttribute('aria-pressed', 'true');
  tourToggleIconEl.textContent = '❚❚';
  tourToggleLabelEl.textContent = 'Pause Tour';

  const startIdx = focusedSlot ? focusedSlot.index : 0;
  focusSlot(slots[startIdx], false);
  scheduleNextTourStop();
}

tourToggleBtn.addEventListener('click', toggleGuidedTour);
roomThemeBtn.addEventListener('click', () => {
  applyRoomTheme(roomTheme === 'daylight' ? 'nocturne' : 'daylight');
});

function applyCameraPose(pose: Pose): void {
  const px = pose.r * Math.cos(pose.th);
  const py = pose.y;
  const pz = pose.r * Math.sin(pose.th);

  const tx = Math.sin(pose.th);
  const tz = -Math.cos(pose.th);
  const nx = Math.cos(pose.th);
  const nz = Math.sin(pose.th);

  const dx = Math.cos(pose.yaw) * tx + Math.sin(pose.yaw) * nx;
  const dz = Math.cos(pose.yaw) * tz + Math.sin(pose.yaw) * nz;

  camera.position.set(px, py, pz);
  camera.lookAt(px + dx, py + pose.pitch, pz + dz);
}

function setHintMode(focused: boolean): void {
  if (focused) {
    hintLine1.textContent = 'Use View Details below or click work again';
    hintLine2.textContent = 'Esc or Step Back to return to corridor';
  } else {
    hintLine1.textContent = 'Scroll, drag or select below';
    hintLine2.textContent = 'Click any painting to inspect';
  }
}

function updateFocusBar(slot: PrintSlot | null): void {
  if (!slot) {
    focusBarEl.classList.remove('is-visible');
    focusBarEl.setAttribute('aria-hidden', 'true');
    return;
  }
  const work = findArtworkById(slot.artworkId);
  if (!work) return;
  const priced = calculateArtworkPrice(work, {});
  const soldOut = work.status === 'sold_out' || work.editionStock <= 0;
  const tag = soldOut
    ? 'Collected'
    : work.artworkType === 'original'
      ? `Original 1/1 · ${formatMoney(priced.unitPriceUsd)}`
      : formatMoney(priced.unitPriceUsd);

  focusBarTitleEl.textContent = work.title;
  focusBarMetaEl.textContent = `${work.artist}, ${work.year} · ${tag}`;
  focusBarEl.classList.add('is-visible');
  focusBarEl.setAttribute('aria-hidden', 'false');
}

function startGlideTo(toPose: Pose): void {
  const duration = isReducedMotion() ? 0 : 850;
  if (duration === 0) {
    Object.assign(currentPose, toPose);
    targetTh = toPose.th;
    glide.active = false;
    return;
  }
  glide.from = { ...currentPose };
  glide.to = { ...toPose };
  glide.duration = duration;
  glide.startTime = performance.now();
  glide.active = true;
}

function focusSlot(slot: PrintSlot, cancelTour = true): void {
  if (cancelTour) stopGuidedTour();
  introActive = false;
  focusedSlot = slot;
  lastArtworkId = slot.artworkId;
  const shortTh = getShortestAngle(slot.angle, currentPose.th);
  targetTh = shortTh;
  startGlideTo(getFocusPose(slot.wall, shortTh));
  setHintMode(true);
  updateFocusBar(slot);
  updateSpatialIndicators(currentPose, true);
}

function stepBackFromFocus(): void {
  stopGuidedTour();
  if (!focusedSlot) return;
  const d = getWalkOffset();
  const bounds = getCorridorBounds();
  const nextWalkTh = clamp(currentPose.th + d, bounds.minTh, bounds.maxTh);
  focusedSlot = null;
  targetTh = nextWalkTh;
  startGlideTo(getWalkPose(nextWalkTh));
  setHintMode(false);
  updateFocusBar(null);
  updateHoverPill();
}

function stepGallery(direction: 1 | -1): void {
  stopGuidedTour();
  if (slots.length === 0) return;
  const curIdx = focusedSlot ? focusedSlot.index : getNearestSlotIndex(currentPose.th);
  const nextIdx = (curIdx + direction + slots.length) % slots.length;
  focusSlot(slots[nextIdx]);
}

function getProjectedRect(mesh: THREE.Mesh): DOMRect {
  camera.updateMatrixWorld();
  mesh.updateWorldMatrix(true, false);

  const halfW = PW / 2;
  const halfH = PH / 2;
  const corners = [
    new THREE.Vector3(-halfW, -halfH, 0),
    new THREE.Vector3(halfW, -halfH, 0),
    new THREE.Vector3(-halfW, halfH, 0),
    new THREE.Vector3(halfW, halfH, 0)
  ];

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const c of corners) {
    c.applyMatrix4(mesh.matrixWorld).project(camera);
    const sx = (c.x * 0.5 + 0.5) * window.innerWidth;
    const sy = (-c.y * 0.5 + 0.5) * window.innerHeight;
    if (sx < minX) minX = sx;
    if (sy < minY) minY = sy;
    if (sx > maxX) maxX = sx;
    if (sy > maxY) maxY = sy;
  }

  return new DOMRect(minX, minY, Math.max(1, maxX - minX), Math.max(1, maxY - minY));
}

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();

function hitTestPrint(clientX: number, clientY: number): PrintSlot | null {
  ndc.x = (clientX / window.innerWidth) * 2 - 1;
  ndc.y = -(clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(printMeshes, false);
  if (hits.length === 0) return null;
  return (hits[0].object.userData.slot as PrintSlot) ?? null;
}

function updateHoverHighlight(): void {
  for (const slot of slots) {
    const scale = hoverSlot === slot ? 1.08 : 1.0;
    slot.haloMesh.scale.set(scale, scale, 1);
  }
}

function updateHoverPill(): void {
  updateHoverHighlight();

  if (viewMode !== 'gallery') {
    pillEl.classList.remove('is-visible');
    pillEl.setAttribute('aria-hidden', 'true');
    return;
  }

  if (hoverSlot && pointerInside && !isSmallScreen()) {
    const work = findArtworkById(hoverSlot.artworkId);
    if (work) {
      const priced = calculateArtworkPrice(work, {});
      const soldOut = work.status === 'sold_out' || work.editionStock <= 0;
      const suffix = soldOut ? 'COLLECTED' : formatMoney(priced.unitPriceUsd);
      pillEl.textContent =
        focusedSlot === hoverSlot ? `Inspect ${work.title} →` : `${work.title} · ${suffix}`;
      pillEl.style.left = `${pointerClientX}px`;
      pillEl.style.top = `${pointerClientY - 8}px`;
      pillEl.classList.add('is-visible');
      pillEl.setAttribute('aria-hidden', 'false');
      return;
    }
  }

  pillEl.classList.remove('is-visible');
  pillEl.setAttribute('aria-hidden', 'true');
}

/* ============================================================================
   Pointer, Wheel, Dock & Minimap Navigation
   ============================================================================ */
let isPointerDown = false;
let isDragging = false;
let downX = 0;
let downY = 0;
let downTargetTh = 0;

galleryEl.addEventListener('pointerdown', (e: PointerEvent) => {
  if (viewMode !== 'gallery' || e.button !== 0) return;
  stopGuidedTour();
  isPointerDown = true;
  isDragging = false;
  downX = e.clientX;
  downY = e.clientY;
  downTargetTh = targetTh;
  galleryEl.setPointerCapture(e.pointerId);
});

galleryEl.addEventListener('pointermove', (e: PointerEvent) => {
  pointerClientX = e.clientX;
  pointerClientY = e.clientY;
  pointerInside = true;

  if (viewMode !== 'gallery') return;

  if (isPointerDown) {
    const dx = e.clientX - downX;
    const dy = e.clientY - downY;
    if (!isDragging && Math.hypot(dx, dy) > 6) {
      isDragging = true;
      galleryEl.classList.add('is-dragging');
      if (focusedSlot) {
        stepBackFromFocus();
        downTargetTh = targetTh;
      }
      introActive = false;
      glide.active = false;
    }

    if (isDragging) {
      const rate = isSmallScreen() ? 0.0042 : 0.0022;
      const delta = Math.abs(dx) > Math.abs(dy) ? dx : dy;
      const bounds = getCorridorBounds();
      targetTh = clamp(downTargetTh + delta * rate, bounds.minTh, bounds.maxTh);
      if (isReducedMotion()) currentPose.th = targetTh;
      pillEl.classList.remove('is-visible');
      return;
    }
  }

  hoverSlot = hitTestPrint(e.clientX, e.clientY);
  galleryEl.classList.toggle('is-hovering', hoverSlot !== null);
  updateHoverPill();
});

galleryEl.addEventListener('pointerleave', () => {
  pointerInside = false;
  hoverSlot = null;
  galleryEl.classList.remove('is-hovering');
  updateHoverPill();
});

galleryEl.addEventListener('pointerup', (e: PointerEvent) => {
  if (!isPointerDown) return;
  isPointerDown = false;
  galleryEl.classList.remove('is-dragging');
  if (galleryEl.hasPointerCapture(e.pointerId)) {
    galleryEl.releasePointerCapture(e.pointerId);
  }

  if (isDragging) {
    isDragging = false;
    return;
  }

  if (viewMode !== 'gallery') return;
  const hit = hitTestPrint(e.clientX, e.clientY);
  if (hit) {
    if (focusedSlot === hit) {
      const rect = getProjectedRect(hit.printMesh);
      openArtworkPage(hit.artworkId, rect);
    } else {
      focusSlot(hit);
    }
  } else if (focusedSlot) {
    stepBackFromFocus();
  }
});

galleryEl.addEventListener(
  'wheel',
  (e: WheelEvent) => {
    if (viewMode !== 'gallery') return;
    e.preventDefault();
    stopGuidedTour();
    if (focusedSlot) stepBackFromFocus();
    introActive = false;
    glide.active = false;
    const multiplier = e.deltaMode === 1 ? 33 : 1;
    const bounds = getCorridorBounds();
    targetTh = clamp(targetTh - e.deltaY * multiplier * 0.0016, bounds.minTh, bounds.maxTh);
    if (isReducedMotion()) currentPose.th = targetTh;
  },
  { passive: false }
);

prevBtn.addEventListener('click', () => stepGallery(-1));
nextBtn.addEventListener('click', () => stepGallery(1));

focusPrevBtn.addEventListener('click', () => stepGallery(-1));
focusNextBtn.addEventListener('click', () => stepGallery(1));
focusBackBtn.addEventListener('click', stepBackFromFocus);
focusOpenBtn.addEventListener('click', () => {
  if (!focusedSlot) return;
  const rect = getProjectedRect(focusedSlot.printMesh);
  openArtworkPage(focusedSlot.artworkId, rect);
});

roomDockEl.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-dock-idx]');
  if (!btn) return;
  const idx = Number(btn.dataset.dockIdx);
  const slot = slots[idx];
  if (!slot) return;
  if (focusedSlot === slot) {
    openArtworkPage(slot.artworkId, getProjectedRect(slot.printMesh));
  } else {
    focusSlot(slot);
  }
});

roomMinimapEl.addEventListener('click', (e) => {
  const circle = (e.target as HTMLElement).closest<HTMLElement>('[data-minimap-idx]');
  if (!circle) return;
  const idx = Number(circle.dataset.minimapIdx);
  const slot = slots[idx];
  if (slot) focusSlot(slot);
});

/* ============================================================================
   View State, Exhibition HUD & URL Synchronization
   ============================================================================ */
function updateExhibitionHud(): void {
  const title = activeExhibition.title || exhibition.title;
  const kicker = activeExhibition.season || activeExhibition.kicker || exhibition.kicker;

  brandLogoEl.textContent = exhibition.brand;
  captionKickerEl.textContent = kicker;
  captionTitleEl.textContent = title;
  captionCtaEl.textContent = 'Explore Catalog →';

  const hasMulti = exhibitions.length > 1;
  exhibitionPillBtn.hidden = !hasMulti;
  if (hasMulti) {
    exhibitionPillLabel.textContent = `${exhibitions.length} Exhibitions · Switch Season ▾`;
  }
}

function syncUrlState(replace = false): void {
  const url = new URL(window.location.href);
  url.searchParams.delete('view');
  url.searchParams.delete('work');
  url.searchParams.delete('exhibition');

  if (!activeExhibition.isPrimary) {
    url.searchParams.set('exhibition', activeExhibition.slug);
  }
  if (viewMode === 'list') {
    url.searchParams.set('view', 'list');
  } else if (viewMode === 'page') {
    const work = findArtworkById(activeArtworkId);
    if (work) url.searchParams.set('work', work.slug);
  }

  const nextUrl = `${url.pathname}${url.search}`;
  if (replace) {
    window.history.replaceState(
      { viewMode, artworkId: activeArtworkId, exhibitionSlug: activeExhibition.slug },
      '',
      nextUrl
    );
  } else {
    window.history.pushState(
      { viewMode, artworkId: activeArtworkId, exhibitionSlug: activeExhibition.slug },
      '',
      nextUrl
    );
  }
}

function updateNavChrome(): void {
  const solid = viewMode !== 'gallery';
  navbar.classList.toggle('is-solid', solid);
  guiEl.classList.toggle('is-hidden', solid);
  viewToggleEl.classList.toggle('is-hidden', viewMode === 'page');
  syncRoomThemeClasses();

  const isGallery = viewMode === 'gallery';
  toggleGalleryBtn.classList.toggle('is-active', isGallery);
  toggleGalleryBtn.setAttribute('aria-selected', String(isGallery));
  toggleListBtn.classList.toggle('is-active', !isGallery);
  toggleListBtn.setAttribute('aria-selected', String(!isGallery));

  document.querySelectorAll<HTMLElement>('.nav__link[data-nav]').forEach((link) => {
    const target = link.dataset.nav;
    link.classList.toggle(
      'is-active',
      (target === 'gallery' && viewMode === 'gallery') ||
        (target === 'list' && viewMode !== 'gallery')
    );
  });
}

async function switchExhibition(
  slug: string,
  targetMode: 'gallery' | 'list' = 'gallery'
): Promise<void> {
  const found = findExhibitionBySlug(slug);
  if (!found) return;

  stopGuidedTour();
  activeExhibition = found;
  focusedSlot = null;
  updateFocusBar(null);
  glide.active = false;
  setHintMode(false);
  updateExhibitionHud();

  const corridorWorks = getActiveCorridorWorks();
  if (corridorWorks[0]) {
    lastArtworkId = corridorWorks[0].id;
  }

  await buildGallerySlots();

  if (targetMode === 'list') {
    listCollection = found.slug;
    renderCollectionPills();
    openListView();
    return;
  }

  if (viewMode !== 'gallery') {
    returnToGallery(true);
  } else {
    const d = getWalkOffset();
    targetTh = d;
    const walkDest = getWalkPose(d);
    if (isReducedMotion()) {
      Object.assign(currentPose, walkDest);
    } else {
      startGlideTo(walkDest);
    }
  }
  syncUrlState(false);
  showToast(`Entered "${found.title}"`);
}

/* ============================================================================
   Curator Header Dropdown & Logout
   ============================================================================ */
if (curatorMenuBtn && curatorMenuEl) {
  curatorMenuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const opening = !curatorMenuEl.classList.contains('is-open');
    curatorMenuEl.classList.toggle('is-open', opening);
    curatorMenuEl.setAttribute('aria-hidden', String(!opening));
    curatorMenuBtn.setAttribute('aria-expanded', String(opening));
  });

  document.addEventListener('click', (e) => {
    if (!curatorMenuEl.classList.contains('is-open')) return;
    if ((e.target as HTMLElement).closest('#curator-wrap')) return;
    curatorMenuEl.classList.remove('is-open');
    curatorMenuEl.setAttribute('aria-hidden', 'true');
    curatorMenuBtn.setAttribute('aria-expanded', 'false');
  });
}

async function handleStorefrontLogout(): Promise<void> {
  await fetch('/api/auth/logout', { method: 'POST' });
  window.location.reload();
}

storefrontLogoutBtn?.addEventListener('click', handleStorefrontLogout);
mobileLogoutBtn?.addEventListener('click', handleStorefrontLogout);

/* ============================================================================
   Detail Page: Original 1/1 vs Archival Print, Deep-Zoom & Collection
   ============================================================================ */
function updateDetailPricingUI(): void {
  const work = findArtworkById(activeArtworkId);
  if (!work) return;

  const isOriginal = work.artworkType === 'original';
  const priced = calculateArtworkPrice(work, {
    paper: selectedPaper,
    size: selectedSize,
    signature: selectedSignature,
    frame: selectedFrame
  });

  detailPrice.textContent = formatMoney(priced.unitPriceUsd);
  detailComparePrice.textContent = formatMoney(priced.compareAtUnitUsd);
  detailComparePrice.classList.toggle('is-visible', priced.hasDiscount);
  detailDiscountPill.textContent = `SAVE ${priced.discountPercent}%`;
  detailDiscountPill.classList.toggle('is-visible', priced.hasDiscount);

  const parts: string[] = [
    `${isOriginal ? 'Original' : 'Edition'} ${formatMoney(priced.discountedBaseUsd)}`
  ];
  if (!isOriginal) {
    if (priced.paperDeltaUsd > 0) parts.push(`${selectedPaper} ${formatDelta(priced.paperDeltaUsd)}`);
    if (priced.sizeDeltaUsd > 0) parts.push(`Size ${formatDelta(priced.sizeDeltaUsd)}`);
    if (priced.signatureDeltaUsd > 0) parts.push(`Signed ${formatDelta(priced.signatureDeltaUsd)}`);
  }
  if (priced.frameDeltaUsd > 0) parts.push(`${selectedFrame} ${formatDelta(priced.frameDeltaUsd)}`);
  detailBreakdown.textContent = parts.join(' + ');

  const effectiveQty = isOriginal ? 1 : qty;
  const totalUnitLine = priced.unitPriceUsd * effectiveQty;
  const soldOut = work.status === 'sold_out' || work.editionStock <= 0;

  buyRowEl.hidden = soldOut;
  soldOutActionsEl.hidden = !soldOut;

  if (!soldOut) {
    addToBagBtn.textContent = isOriginal
      ? `ACQUIRE ORIGINAL — ${formatMoney(totalUnitLine)}`
      : `ADD TO BAG — ${formatMoney(totalUnitLine)}`;
  }
}

function updateLiveFramePreview(): void {
  detailArtBox.classList.remove('is-frame-unframed', 'is-frame-oak', 'is-frame-ebony');
  const frameMeta = FRAME_OPTIONS.find((f) => f.label === selectedFrame) ?? FRAME_OPTIONS[0];
  const cls =
    frameMeta.variant === 'oak'
      ? 'is-frame-oak'
      : frameMeta.variant === 'ebony'
        ? 'is-frame-ebony'
        : 'is-frame-unframed';
  detailArtBox.classList.add(cls);
}

function recalculateOpenAccordions(): void {
  document.querySelectorAll<HTMLElement>('.acc-item.is-open .acc-panel').forEach((panel) => {
    panel.style.height = 'auto';
    panel.style.height = `${panel.scrollHeight}px`;
  });
}

function renderCollectionRow(currentId: number): void {
  const sameExhibition = artworks.filter(
    (w) => w.id !== currentId && w.exhibitionId === findArtworkById(currentId)?.exhibitionId
  );
  const others = artworks.filter(
    (w) => w.id !== currentId && w.exhibitionId !== findArtworkById(currentId)?.exhibitionId
  );
  const candidates = [...sameExhibition, ...others]
    .sort((a, b) => Number(b.featured) - Number(a.featured) || a.displayOrder - b.displayOrder)
    .slice(0, 4);

  collectionRow.innerHTML = candidates
    .map((work) => {
      const priced = calculateArtworkPrice(work, {});
      const isSoldOut = work.status === 'sold_out' || work.editionStock <= 0;
      const badgeHtml = isSoldOut
        ? '<div class="art-card__badges"><span class="card-badge card-badge--dark">COLLECTED</span></div>'
        : work.artworkType === 'original' || work.promoBadge || priced.hasDiscount
          ? `<div class="art-card__badges">${
              work.artworkType === 'original' ? '<span class="card-badge card-badge--orig">ORIGINAL 1/1</span>' : ''
            }${
              work.promoBadge && work.promoBadge !== 'ORIGINAL 1/1'
                ? `<span class="card-badge">${escapeHtml(work.promoBadge)}</span>`
                : ''
            }${
              priced.hasDiscount
                ? `<span class="card-badge card-badge--sale">-${priced.discountPercent}%</span>`
                : ''
            }</div>`
          : '';

      return `
        <article class="art-card" data-open-id="${work.id}">
          <div class="art-card__media">
            <img src="${escapeHtml(work.imageUrl)}" alt="${escapeHtml(work.title)} by ${escapeHtml(work.artist)}" crossorigin="anonymous" />
            ${badgeHtml}
          </div>
          <div class="art-card__body">
            <h4 class="art-card__title">${escapeHtml(work.title)}</h4>
            <p class="art-card__artist">${escapeHtml(work.artist)}</p>
            <div class="art-card__footer">
              <p class="art-card__price">
                <span>${formatMoney(priced.unitPriceUsd)}</span>
                ${priced.hasDiscount ? `<span class="art-card__compare">${formatMoney(priced.compareAtUnitUsd)}</span>` : ''}
              </p>
            </div>
          </div>
        </article>
      `;
    })
    .join('');
}

function populateDetailPage(work: Artwork): void {
  activeArtworkId = work.id;
  lastArtworkId = work.id;

  const isOriginal = work.artworkType === 'original';
  const soldOut = work.status === 'sold_out' || work.editionStock <= 0;

  qty = 1;
  qtyValEl.textContent = '1';
  qtyBoxEl.hidden = isOriginal;

  detailImg.src = work.imageUrl;
  detailImg.alt = `${work.title} by ${work.artist}`;
  detailZoomLens.style.backgroundImage = `url("${work.imageUrl.replace(/"/g, '\\"')}")`;

  const posIndex = Math.max(0, artworks.findIndex((w) => w.id === work.id)) + 1;
  detailEdition.textContent = `${isOriginal ? '1/1 Original' : `Work ${posIndex}/${artworks.length}`} · ${work.medium}`;
  detailTitle.textContent = work.title;
  detailArtist.textContent = `${work.artist}, ${work.year}`;
  detailDesc.textContent = work.description;
  accProvenanceBody.textContent = `${work.artistBio} Provenance: ${work.provenance}`;

  detailOriginalSpec.hidden = !isOriginal;
  printOnlyOptionsEl.hidden = isOriginal;
  if (isOriginal) {
    detailOrigMedium.textContent = work.medium;
    detailOrigDims.textContent = work.originalDimensions || 'Unique Studio Canvas Format';
  }

  if (work.exhibitionTitle && work.exhibitionSlug && exhibitions.length > 1) {
    detailExhibitionCrumb.hidden = false;
    detailExhibitionCrumb.textContent = work.exhibitionTitle;
    detailExhibitionCrumb.dataset.exSlug = work.exhibitionSlug;
  } else {
    detailExhibitionCrumb.hidden = true;
  }

  if (adminSession.authenticated) {
    detailEditAdminLink.hidden = false;
    detailEditAdminLink.href = `/admin?edit=${work.id}`;
  } else {
    detailEditAdminLink.hidden = true;
  }

  detailCraftNote.textContent = isOriginal
    ? 'Signed Certificate of Authenticity (1/1)'
    : 'Signed Certificate of Authenticity';
  detailShipNote.textContent = `Complimentary shipping over ${formatMoney(
    exhibition.freeShippingThresholdUsd
  )}`;
  detailStockNote.textContent = soldOut
    ? 'Collected'
    : isOriginal
      ? 'Unique 1/1 available'
      : work.editionStock <= 5
        ? `Only ${work.editionStock} remaining`
        : `${work.editionStock} available`;

  if (soldOut) {
    soldOutNoteEl.textContent = isOriginal
      ? `This unique 1/1 original by ${work.artist} has been collected. Request similar works or a studio commission.`
      : `This archival edition by ${work.artist} is currently sold out. Contact our curatorial desk for upcoming editions.`;
  }

  const badges: string[] = [];
  if (soldOut) {
    badges.push('<span class="detail-badge detail-badge--sold">COLLECTED</span>');
  } else {
    if (isOriginal) badges.push('<span class="detail-badge">ORIGINAL 1/1</span>');
    if (work.promoBadge && work.promoBadge !== 'ORIGINAL 1/1') {
      badges.push(`<span class="detail-badge">${escapeHtml(work.promoBadge)}</span>`);
    }
    if (work.discountPercent > 0) {
      badges.push(`<span class="detail-badge detail-badge--sale">-${work.discountPercent}% PROMO</span>`);
    }
    if (!isOriginal) {
      badges.push(`<span class="detail-badge detail-badge--stock">${work.editionStock} AVAILABLE</span>`);
    }
  }
  detailBadgesEl.innerHTML = badges.join('');

  document.querySelectorAll<HTMLImageElement>('[data-frame-thumb]').forEach((img) => {
    img.src = work.imageUrl;
  });

  const saved = savedIds.has(work.id);
  bookmarkBtn.classList.toggle('is-saved', saved);
  bookmarkLabelEl.textContent = saved ? 'Saved' : 'Save';

  updateLiveFramePreview();
  updateDetailPricingUI();
  recalculateOpenAccordions();
  renderCollectionRow(work.id);
}

function openArtworkPage(
  artworkId: number,
  sourceRect?: DOMRect,
  skipHistory = false
): void {
  const work = findArtworkById(artworkId);
  if (!work) return;

  stopGuidedTour();

  if (detailRevealTimer !== null) {
    window.clearTimeout(detailRevealTimer);
    detailRevealTimer = null;
  }
  if (activeFlyerAnim) {
    activeFlyerAnim.cancel();
    activeFlyerAnim = null;
  }

  viewMode = 'page';
  updateNavChrome();
  pillEl.classList.remove('is-visible');

  listEl.classList.remove('is-open');
  listEl.setAttribute('aria-hidden', 'true');

  pageEl.classList.add('is-open');
  pageEl.setAttribute('aria-hidden', 'false');
  pageEl.scrollTop = 0;

  detailImg.classList.remove('is-ready');
  document.querySelectorAll<HTMLElement>('[data-delayed]').forEach((el) => {
    el.classList.remove('is-visible');
  });

  populateDetailPage(work);
  if (!skipHistory) syncUrlState(false);

  const reduced = isReducedMotion();
  const flyerDuration = reduced ? 0 : 250;
  const detailsDelay = reduced ? 0 : 90;

  if (sourceRect && flyerDuration > 0) {
    flyerImg.src = work.imageUrl;
    flyerEl.style.display = 'block';
    flyerEl.style.left = `${sourceRect.left}px`;
    flyerEl.style.top = `${sourceRect.top}px`;
    flyerEl.style.width = `${sourceRect.width}px`;
    flyerEl.style.height = `${sourceRect.height}px`;

    requestAnimationFrame(() => {
      const destRect = detailArtBox.getBoundingClientRect();
      const dx = destRect.left - sourceRect.left;
      const dy = destRect.top - sourceRect.top;
      const sx = destRect.width / Math.max(1, sourceRect.width);
      const sy = destRect.height / Math.max(1, sourceRect.height);

      activeFlyerAnim = flyerEl.animate(
        [
          { transform: 'translate(0px, 0px) scale(1, 1)' },
          { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` }
        ],
        {
          duration: flyerDuration,
          easing: 'cubic-bezier(0.25, 0.75, 0.25, 1)',
          fill: 'forwards'
        }
      );

      activeFlyerAnim.onfinish = () => {
        detailImg.classList.add('is-ready');
        flyerEl.style.display = 'none';
        activeFlyerAnim = null;
      };
    });
  } else {
    flyerEl.style.display = 'none';
    detailImg.classList.add('is-ready');
  }

  detailRevealTimer = window.setTimeout(() => {
    document.querySelectorAll<HTMLElement>('[data-delayed]').forEach((el) => {
      el.classList.add('is-visible');
    });
    detailRevealTimer = null;
  }, detailsDelay);
}

/* Deep-Zoom Loupe & Fullscreen Lightbox */
detailArtBox.addEventListener('pointermove', (e: PointerEvent) => {
  if (e.pointerType !== 'mouse' || isSmallScreen()) return;
  if ((e.target as HTMLElement).closest('#detail-zoom-btn')) {
    detailArtBox.classList.remove('is-zooming');
    return;
  }
  const rect = detailArtBox.getBoundingClientRect();
  const relX = clamp(e.clientX - rect.left, 0, rect.width);
  const relY = clamp(e.clientY - rect.top, 0, rect.height);
  const zoomScale = 2.3;
  const lensHalf = 70;

  detailArtBox.classList.add('is-zooming');
  detailZoomLens.style.left = `${relX}px`;
  detailZoomLens.style.top = `${relY}px`;
  detailZoomLens.style.backgroundSize = `${rect.width * zoomScale}px ${rect.height * zoomScale}px`;
  detailZoomLens.style.backgroundPosition = `${lensHalf - relX * zoomScale}px ${lensHalf - relY * zoomScale}px`;
});

detailArtBox.addEventListener('pointerleave', () => {
  detailArtBox.classList.remove('is-zooming');
});

function openLightbox(): void {
  const work = findArtworkById(activeArtworkId);
  if (!work) return;
  const priced = calculateArtworkPrice(work, {});
  const soldOut = work.status === 'sold_out' || work.editionStock <= 0;
  lightboxImg.src = work.imageUrl;
  lightboxImg.alt = `${work.title} by ${work.artist}`;
  lightboxCaption.textContent = `${work.title} — ${work.artist} (${work.year}) · ${work.medium} · ${soldOut ? 'Collected' : formatMoney(priced.unitPriceUsd)}`;
  lightboxEl.classList.add('is-open');
  lightboxEl.setAttribute('aria-hidden', 'false');
}

function closeLightbox(): void {
  lightboxEl.classList.remove('is-open');
  lightboxEl.setAttribute('aria-hidden', 'true');
}

detailZoomBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  openLightbox();
});
detailArtBox.addEventListener('click', openLightbox);
lightboxCloseBtn.addEventListener('click', closeLightbox);
lightboxEl.addEventListener('click', (e) => {
  if (e.target === lightboxEl) closeLightbox();
});

function openListView(skipHistory = false): void {
  stopGuidedTour();
  viewMode = 'list';
  updateNavChrome();
  pillEl.classList.remove('is-visible');

  pageEl.classList.remove('is-open');
  pageEl.setAttribute('aria-hidden', 'true');

  listEl.classList.add('is-open');
  listEl.setAttribute('aria-hidden', 'false');
  listEl.scrollTop = 0;

  renderCollectionPills();
  renderFilterPills();
  renderCatalogGrid();
  if (!skipHistory) syncUrlState(false);
}

function returnToGallery(skipHistory = false): void {
  if (viewMode === 'gallery') return;
  viewMode = 'gallery';
  updateNavChrome();

  pageEl.classList.remove('is-open');
  pageEl.setAttribute('aria-hidden', 'true');
  listEl.classList.remove('is-open');
  listEl.setAttribute('aria-hidden', 'true');

  if (!skipHistory) syncUrlState(false);

  const matchSlot = slots.find((s) => s.artworkId === lastArtworkId);
  if (matchSlot) {
    focusSlot(matchSlot);
  }
}

/* ============================================================================
   Catalog Collections, Filters, Sorting & Rendering
   ============================================================================ */
function renderCollectionPills(): void {
  const hasMulti = exhibitions.length > 1;
  listCollectionsEl.hidden = !hasMulti;
  if (!hasMulti) {
    listCollection = 'all';
    return;
  }

  const pills: Array<{ slug: string; label: string }> = [
    { slug: 'all', label: `All Collections (${artworks.length})` },
    ...exhibitions.map((ex) => ({
      slug: ex.slug,
      label: `${ex.title} · ${
        ex.status === 'current' ? 'Current' : ex.status === 'past' ? 'Archive' : 'Upcoming'
      }`
    }))
  ];

  listCollectionsEl.innerHTML = pills
    .map(
      (p) =>
        `<button type="button" class="filter-pill ${listCollection === p.slug ? 'is-active' : ''}" data-collection="${escapeHtml(p.slug)}">${escapeHtml(p.label)}</button>`
    )
    .join('');
}

function renderFilterPills(): void {
  const mediums = Array.from(new Set(artworks.map((a) => a.medium)));
  const pills: Array<{ key: string; label: string }> = [
    { key: 'all', label: 'All Works' },
    { key: 'promo', label: 'Featured & On Sale' },
    { key: 'original', label: 'Original 1/1' },
    ...mediums.map((m) => ({ key: `medium:${m}`, label: m }))
  ];
  listFiltersEl.innerHTML = pills
    .map(
      (p) =>
        `<button type="button" class="filter-pill ${listFilter === p.key ? 'is-active' : ''}" data-filter="${escapeHtml(p.key)}">${escapeHtml(p.label)}</button>`
    )
    .join('');
}

function renderCatalogGrid(): void {
  const activeColObj =
    listCollection === 'all' ? null : findExhibitionBySlug(listCollection) ?? null;

  listTitleEl.textContent = activeColObj
    ? `${activeColObj.title} — Collection`
    : exhibitions.length > 1
      ? 'All Exhibitions — Catalog'
      : `${activeExhibition.title} — All Works`;

  const q = listSearch.trim().toLowerCase();
  let items = artworks.filter((w) => {
    if (activeColObj && w.exhibitionId !== activeColObj.id) return false;
    if (listAvailableOnly && (w.status === 'sold_out' || w.editionStock <= 0)) return false;
    if (listFilter === 'promo' && !w.featured && w.discountPercent <= 0) return false;
    if (listFilter === 'original' && w.artworkType !== 'original') return false;
    if (listFilter.startsWith('medium:')) {
      const targetMedium = listFilter.slice(7);
      if (w.medium !== targetMedium) return false;
    }
    if (q) {
      const hay = `${w.title} ${w.artist} ${w.medium} ${w.exhibitionTitle || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (listSort === 'price-asc') {
    items = [...items].sort(
      (a, b) =>
        calculateArtworkPrice(a, {}).unitPriceUsd - calculateArtworkPrice(b, {}).unitPriceUsd
    );
  } else if (listSort === 'price-desc') {
    items = [...items].sort(
      (a, b) =>
        calculateArtworkPrice(b, {}).unitPriceUsd - calculateArtworkPrice(a, {}).unitPriceUsd
    );
  } else if (listSort === 'newest') {
    items = [...items].sort((a, b) => b.year - a.year || a.displayOrder - b.displayOrder);
  }

  listSubEl.textContent = `${items.length} ${items.length === 1 ? 'Work' : 'Works'} Shown · USD Pricing`;

  if (items.length === 0) {
    listGridEl.innerHTML =
      '<div class="list__empty">No artworks match your current collection or filter. Try selecting "All Collections" or clearing your search.</div>';
    return;
  }

  listGridEl.innerHTML = items
    .map((work) => {
      const priced = calculateArtworkPrice(work, {});
      const isSoldOut = work.status === 'sold_out' || work.editionStock <= 0;
      const badges = isSoldOut
        ? '<span class="card-badge card-badge--dark">COLLECTED</span>'
        : `${work.artworkType === 'original' ? '<span class="card-badge card-badge--orig">ORIGINAL 1/1</span>' : ''}${
            work.promoBadge && work.promoBadge !== 'ORIGINAL 1/1'
              ? `<span class="card-badge">${escapeHtml(work.promoBadge)}</span>`
              : ''
          }${
            priced.hasDiscount
              ? `<span class="card-badge card-badge--sale">-${priced.discountPercent}%</span>`
              : ''
          }`;

      return `
        <article class="art-card" data-open-id="${work.id}">
          <div class="art-card__media">
            <img src="${escapeHtml(work.imageUrl)}" alt="${escapeHtml(work.title)} by ${escapeHtml(work.artist)}" loading="lazy" crossorigin="anonymous" />
            ${badges ? `<div class="art-card__badges">${badges}</div>` : ''}
          </div>
          <div class="art-card__body">
            <h3 class="art-card__title">${escapeHtml(work.title)}</h3>
            <p class="art-card__artist">${escapeHtml(work.artist)}</p>
            <div class="art-card__footer">
              <p class="art-card__price">
                <span>${formatMoney(priced.unitPriceUsd)}</span>
                ${priced.hasDiscount ? `<span class="art-card__compare">${formatMoney(priced.compareAtUnitUsd)}</span>` : ''}
                <span class="art-card__medium">· ${escapeHtml(work.medium)}</span>
              </p>
              ${
                isSoldOut
                  ? `<button type="button" class="quick-add-btn quick-add-btn--inquire" data-inquire-id="${work.id}">Inquire</button>`
                  : `<button type="button" class="quick-add-btn" data-quick-add="${work.id}" aria-label="Quick add ${escapeHtml(work.title)}">+ Quick Add</button>`
              }
            </div>
          </div>
        </article>
      `;
    })
    .join('');
}

listCollectionsEl.addEventListener('click', (e) => {
  const pill = (e.target as HTMLElement).closest<HTMLElement>('[data-collection]');
  if (!pill) return;
  listCollection = pill.dataset.collection || 'all';
  renderCollectionPills();
  renderCatalogGrid();
});

listFiltersEl.addEventListener('click', (e) => {
  const pill = (e.target as HTMLElement).closest<HTMLElement>('[data-filter]');
  if (!pill) return;
  listFilter = pill.dataset.filter || 'all';
  renderFilterPills();
  renderCatalogGrid();
});

listAvailableOnlyCheck.addEventListener('change', () => {
  listAvailableOnly = listAvailableOnlyCheck.checked;
  renderCatalogGrid();
});

listSearchInput.addEventListener('input', () => {
  listSearch = listSearchInput.value;
  renderCatalogGrid();
});

listSortSelect.addEventListener('change', () => {
  listSort = listSortSelect.value;
  renderCatalogGrid();
});

/* ============================================================================
   Navigation Events & Delegated Clicks
   ============================================================================ */
toggleGalleryBtn.addEventListener('click', () => returnToGallery());
toggleListBtn.addEventListener('click', () => openListView());
detailBackGalleryBtn.addEventListener('click', () => returnToGallery());
detailBackListBtn.addEventListener('click', () => openListView());
detailExhibitionCrumb.addEventListener('click', () => {
  const slug = detailExhibitionCrumb.dataset.exSlug;
  if (slug) listCollection = slug;
  openListView();
});
enterCollectionLink.addEventListener('click', (e) => {
  e.preventDefault();
  listCollection = activeExhibition.slug;
  openListView();
});

document.querySelectorAll<HTMLElement>('[data-nav]').forEach((el) => {
  el.addEventListener('click', (e) => {
    e.preventDefault();
    if (el.dataset.nav === 'gallery') returnToGallery();
    else if (el.dataset.nav === 'list') openListView();
  });
});

function setMobileMenu(open: boolean): void {
  mobileMenuEl.classList.toggle('is-open', open);
  mobileMenuEl.setAttribute('aria-hidden', String(!open));
  mobileMenuBtn.setAttribute('aria-expanded', String(open));
}

mobileMenuBtn.addEventListener('click', () => {
  setMobileMenu(!mobileMenuEl.classList.contains('is-open'));
});

mobileMenuEl.addEventListener('click', (e) => {
  const closeEl = (e.target as HTMLElement).closest('[data-close-mobile]');
  if (closeEl) setMobileMenu(false);
});

mobileSearchTrigger.addEventListener('click', () => {
  setMobileMenu(false);
  openSearchModal();
});

if (promoBarCloseBtn && promoBarEl) {
  promoBarCloseBtn.addEventListener('click', () => {
    document.body.classList.remove('has-promo');
    promoBarEl.style.display = 'none';
  });
}

document.addEventListener('click', (e) => {
  const inquireBtn = (e.target as HTMLElement).closest<HTMLElement>('[data-inquire-id]');
  if (inquireBtn) {
    e.stopPropagation();
    const id = Number(inquireBtn.dataset.inquireId);
    const work = findArtworkById(id);
    if (work) openSimilarInquiryModal(work);
    return;
  }

  const quickBtn = (e.target as HTMLElement).closest<HTMLElement>('[data-quick-add]');
  if (quickBtn) {
    e.stopPropagation();
    const id = Number(quickBtn.dataset.quickAdd);
    const work = findArtworkById(id);
    if (work) {
      addArtworkToBag(work, getDefaultPricingOptions(), 1, true);
    }
    return;
  }

  const card = (e.target as HTMLElement).closest<HTMLElement>('.art-card[data-open-id]');
  if (!card) return;
  const id = Number(card.dataset.openId);
  const media = card.querySelector<HTMLElement>('.art-card__media');
  const rect = media ? media.getBoundingClientRect() : card.getBoundingClientRect();
  if (viewMode === 'page') {
    pageEl.scrollTo({ top: 0, behavior: isReducedMotion() ? 'auto' : 'smooth' });
  }
  openArtworkPage(id, rect);
});

/* ============================================================================
   Detail Page Controls
   ============================================================================ */
document.querySelectorAll<HTMLButtonElement>('.chip, .frame-chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    const group = btn.dataset.group;
    const value = btn.dataset.value;
    if (!group || !value) return;

    btn.parentElement
      ?.querySelectorAll('.is-selected')
      .forEach((sib) => sib.classList.remove('is-selected'));
    btn.classList.add('is-selected');

    if (group === 'paper') {
      selectedPaper = value;
      valPaper.textContent = value;
    } else if (group === 'size') {
      selectedSize = value;
      valSize.textContent = value;
    } else if (group === 'signature') {
      selectedSignature = value;
      valSignature.textContent = value;
    } else if (group === 'frame') {
      selectedFrame = value;
      valFrame.textContent = value;
      updateLiveFramePreview();
    }

    updateDetailPricingUI();
  });
});

qtyDecBtn.addEventListener('click', () => {
  qty = clamp(qty - 1, 1, 9);
  qtyValEl.textContent = String(qty);
  updateDetailPricingUI();
});

qtyIncBtn.addEventListener('click', () => {
  const work = findArtworkById(activeArtworkId);
  const maxStock = work ? Math.max(1, Math.min(9, work.editionStock)) : 9;
  qty = clamp(qty + 1, 1, maxStock);
  qtyValEl.textContent = String(qty);
  updateDetailPricingUI();
});

document.querySelectorAll<HTMLElement>('.acc-item').forEach((item) => {
  const trigger = item.querySelector<HTMLButtonElement>('.acc-trigger');
  const panel = item.querySelector<HTMLElement>('.acc-panel');
  if (!trigger || !panel) return;

  trigger.addEventListener('click', () => {
    const opening = !item.classList.contains('is-open');
    item.classList.toggle('is-open', opening);
    trigger.setAttribute('aria-expanded', String(opening));
    panel.style.height = opening ? `${panel.scrollHeight}px` : '0px';
  });
});

bookmarkBtn.addEventListener('click', () => {
  if (savedIds.has(activeArtworkId)) {
    savedIds.delete(activeArtworkId);
    showToast('Removed from saved works');
  } else {
    savedIds.add(activeArtworkId);
    showToast('Saved to your collector shortlist');
  }
  const saved = savedIds.has(activeArtworkId);
  bookmarkBtn.classList.toggle('is-saved', saved);
  bookmarkLabelEl.textContent = saved ? 'Saved' : 'Save';
  persistSaved();
});

inquireSimilarBtn.addEventListener('click', () => {
  const work = findArtworkById(activeArtworkId);
  if (work) openSimilarInquiryModal(work);
});

/* ============================================================================
   Bag State, Promo Code & Express Checkout (USD Single Currency)
   ============================================================================ */
function updateBagBadge(): void {
  const count = bag.reduce((sum, item) => sum + item.qty, 0);
  bagBadgeEl.textContent = String(count);
  bagBadgeEl.classList.toggle('is-visible', count > 0);
}

function addArtworkToBag(
  work: Artwork,
  rawOpts: { paper: string; size: string; signature: string; frame: string },
  addQty: number,
  openBagAfter = true
): boolean {
  if (work.status === 'sold_out' || work.editionStock <= 0) {
    openSimilarInquiryModal(work);
    return false;
  }

  const effectiveQty = work.artworkType === 'original' ? 1 : addQty;
  const opts = normalizeLineOptionsForArtwork(work, rawOpts);
  const existingQtyForWork = bag
    .filter((i) => i.artworkId === work.id)
    .reduce((sum, i) => sum + i.qty, 0);

  if (existingQtyForWork + effectiveQty > work.editionStock) {
    showToast(`Only ${work.editionStock} available for ${work.title}`);
    return false;
  }

  const priced = calculateArtworkPrice(work, opts);
  const existing = bag.find(
    (item) =>
      item.artworkId === work.id &&
      item.paper === opts.paper &&
      item.size === opts.size &&
      item.signature === opts.signature &&
      item.frame === opts.frame
  );

  let targetLineId: string;
  if (existing) {
    existing.qty += effectiveQty;
    existing.unitPriceUsd = priced.unitPriceUsd;
    existing.compareAtUnitUsd = priced.compareAtUnitUsd;
    targetLineId = existing.lineId;
  } else {
    targetLineId = makeLineId();
    bag.push({
      lineId: targetLineId,
      artworkId: work.id,
      slug: work.slug,
      title: work.title,
      artist: work.artist,
      imageUrl: work.imageUrl,
      medium: work.medium,
      artworkType: work.artworkType,
      originalDimensions: work.originalDimensions,
      paper: opts.paper,
      size: opts.size,
      signature: opts.signature,
      frame: opts.frame,
      unitPriceUsd: priced.unitPriceUsd,
      compareAtUnitUsd: priced.compareAtUnitUsd,
      qty: effectiveQty
    });
  }

  persistBag();
  renderBag(targetLineId);
  showToast(`Added "${work.title}" to bag`);
  if (openBagAfter) openDrawer();
  return true;
}

function applyPromoCodeInput(rawCode: string): { ok: boolean; message: string } {
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    appliedPromoCode = '';
    persistPromo();
    renderBag();
    return { ok: true, message: '' };
  }

  const found = activePromoCodes.find((p) => p.code.toUpperCase() === code && p.active);
  if (!found) {
    return { ok: false, message: `Code "${code}" is invalid or expired.` };
  }

  appliedPromoCode = found.code;
  persistPromo();
  renderBag();
  return { ok: true, message: `${found.code} applied (-${found.discountPercent}%)` };
}

function renderBag(animateLineId?: string): void {
  updateBagBadge();

  const promoRec = getActivePromoRecord();
  const totals = calculateOrderTotals(bag, exhibition, promoRec);
  const threshold = Math.max(1, exhibition.freeShippingThresholdUsd || 150);

  if (bag.length === 0) {
    drawerShipTextEl.textContent = `Complimentary shipping on orders over ${formatMoney(threshold)}`;
    drawerShipFillEl.style.width = '0%';
    drawerItemsEl.innerHTML = '<p class="drawer__empty">YOUR BAG IS EMPTY</p>';
  } else {
    if (totals.isFreeShipping) {
      drawerShipTextEl.textContent = 'Complimentary studio shipping unlocked';
      drawerShipFillEl.style.width = '100%';
    } else {
      const pct = Math.min(
        100,
        Math.round(((totals.subtotalUsd - totals.promoDiscountUsd) / threshold) * 100)
      );
      drawerShipTextEl.textContent = `Add ${formatMoney(
        totals.freeShippingRemainingUsd
      )} more for complimentary shipping`;
      drawerShipFillEl.style.width = `${pct}%`;
    }

    drawerItemsEl.innerHTML = bag
      .map((item) => {
        const entering =
          animateLineId && item.lineId === animateLineId && !isReducedMotion()
            ? 'is-entering'
            : '';
        const isOrig = item.artworkType === 'original';
        return `
          <div class="bag-item ${entering}" data-bag-row="${escapeHtml(item.lineId)}">
            <img class="bag-item__thumb" src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(item.title)}" crossorigin="anonymous" />
            <div class="bag-item__info">
              <h3 class="bag-item__title">${escapeHtml(item.title)}</h3>
              <p class="bag-item__artist">${escapeHtml(item.artist)}</p>
              <p class="bag-item__meta">${escapeHtml(item.paper)} · ${escapeHtml(item.size)}</p>
              <p class="bag-item__meta">${escapeHtml(item.signature)} · ${escapeHtml(item.frame)}</p>
              <p class="bag-item__price">${formatMoney(item.unitPriceUsd * item.qty)}</p>
              <div class="bag-item__controls">
                <div class="bag-item__qty">
                  <button type="button" class="bag-item__qty-btn" data-bag-dec="${escapeHtml(item.lineId)}" aria-label="Decrease quantity">−</button>
                  <span>${item.qty}</span>
                  <button type="button" class="bag-item__qty-btn" data-bag-inc="${escapeHtml(item.lineId)}" ${isOrig ? 'disabled' : ''} aria-label="Increase quantity">+</button>
                </div>
                <button type="button" class="bag-item__trash" data-bag-del="${escapeHtml(item.lineId)}" aria-label="Remove item">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M4 7h16M9 7V5h6v2M7 7l1 12h8l1-12" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        `;
      })
      .join('');

    if (animateLineId && !isReducedMotion()) {
      const enteredRow = drawerItemsEl.querySelector<HTMLElement>(
        `[data-bag-row="${animateLineId}"]`
      );
      if (enteredRow) {
        window.setTimeout(() => {
          enteredRow.classList.remove('is-entering');
        }, 80);
      }
    }
  }

  bagPromoInput.value = appliedPromoCode;
  if (!appliedPromoCode) {
    bagPromoMsgEl.className = 'drawer__promo-msg';
    bagPromoMsgEl.textContent = '';
  }

  drawerSubtotalEl.textContent = formatMoney(totals.subtotalUsd);
  if (promoRec && totals.promoDiscountUsd > 0) {
    drawerDiscountRowEl.hidden = false;
    drawerDiscountLabelEl.textContent = `Promo (${promoRec.code} -${promoRec.discountPercent}%)`;
    drawerDiscountValEl.textContent = `- ${formatMoney(totals.promoDiscountUsd)}`;
  } else {
    drawerDiscountRowEl.hidden = true;
  }
  drawerShippingEl.textContent =
    bag.length === 0
      ? formatMoney(0)
      : totals.shippingUsd === 0
        ? 'Complimentary'
        : formatMoney(totals.shippingUsd);
  drawerTotalEl.textContent = formatMoney(totals.totalUsd);
  checkoutBtn.disabled = bag.length === 0;
}

function openDrawer(): void {
  drawerBackdrop.classList.add('is-open');
  drawerEl.classList.add('is-open');
  drawerBackdrop.setAttribute('aria-hidden', 'false');
  drawerEl.setAttribute('aria-hidden', 'false');
}

function closeDrawer(): void {
  drawerBackdrop.classList.remove('is-open');
  drawerEl.classList.remove('is-open');
  drawerBackdrop.setAttribute('aria-hidden', 'true');
  drawerEl.setAttribute('aria-hidden', 'true');
}

addToBagBtn.addEventListener('click', () => {
  const work = findArtworkById(activeArtworkId);
  if (!work) return;
  addArtworkToBag(
    work,
    {
      paper: selectedPaper,
      size: selectedSize,
      signature: selectedSignature,
      frame: selectedFrame
    },
    qty,
    true
  );
});

buyNowBtn.addEventListener('click', () => {
  const work = findArtworkById(activeArtworkId);
  if (!work) return;
  const ok = addArtworkToBag(
    work,
    {
      paper: selectedPaper,
      size: selectedSize,
      signature: selectedSignature,
      frame: selectedFrame
    },
    qty,
    false
  );
  if (ok) openExpressCheckoutModal();
});

drawerItemsEl.addEventListener('click', (e) => {
  const target = e.target as HTMLElement;
  const decBtn = target.closest<HTMLElement>('[data-bag-dec]');
  const incBtn = target.closest<HTMLElement>('[data-bag-inc]');
  const delBtn = target.closest<HTMLElement>('[data-bag-del]');

  if (decBtn) {
    const idx = bag.findIndex((i) => i.lineId === decBtn.dataset.bagDec);
    if (idx !== -1) {
      if (bag[idx].qty > 1) bag[idx].qty -= 1;
      else bag.splice(idx, 1);
      persistBag();
      renderBag();
    }
  } else if (incBtn) {
    const item = bag.find((i) => i.lineId === incBtn.dataset.bagInc);
    if (item) {
      const work = findArtworkById(item.artworkId);
      const totalForWork = bag
        .filter((b) => b.artworkId === item.artworkId)
        .reduce((s, b) => s + b.qty, 0);
      if (work && totalForWork + 1 > work.editionStock) {
        showToast(`Maximum available stock reached (${work.editionStock})`);
        return;
      }
      item.qty += 1;
      persistBag();
      renderBag();
    }
  } else if (delBtn) {
    const idx = bag.findIndex((i) => i.lineId === delBtn.dataset.bagDel);
    if (idx !== -1) {
      bag.splice(idx, 1);
      persistBag();
      renderBag();
    }
  }
});

bagPromoApplyBtn.addEventListener('click', () => {
  const res = applyPromoCodeInput(bagPromoInput.value);
  bagPromoMsgEl.className = `drawer__promo-msg ${res.message ? (res.ok ? 'is-ok' : 'is-err') : ''}`;
  bagPromoMsgEl.textContent = res.message;
});

openBagBtn.addEventListener('click', () => {
  renderBag();
  openDrawer();
});
drawerCloseBtn.addEventListener('click', closeDrawer);
drawerBackdrop.addEventListener('click', closeDrawer);

/* ============================================================================
   Express Checkout Modal
   ============================================================================ */
function buildCheckoutSummaryHtml(): string {
  const promoRec = getActivePromoRecord();
  const totals = calculateOrderTotals(bag, exhibition, promoRec);
  return `
    <div><strong>${bag.reduce((s, i) => s + i.qty, 0)} Work(s) Selected</strong></div>
    ${bag
      .map(
        (item) =>
          `<div>${item.qty}× ${escapeHtml(item.title)} (${escapeHtml(item.size)} · ${escapeHtml(item.frame)}) — ${formatMoney(item.unitPriceUsd * item.qty)}</div>`
      )
      .join('')}
    <div style="border-top:1px solid var(--ink-15);padding-top:6px;margin-top:4px;display:flex;justify-content:space-between">
      <span>Subtotal</span><span>${formatMoney(totals.subtotalUsd)}</span>
    </div>
    ${
      totals.promoDiscountUsd > 0 && promoRec
        ? `<div style="display:flex;justify-content:space-between;color:var(--sale)"><span>Promo (${escapeHtml(promoRec.code)} -${promoRec.discountPercent}%)</span><span>- ${formatMoney(totals.promoDiscountUsd)}</span></div>`
        : ''
    }
    <div style="display:flex;justify-content:space-between">
      <span>Shipping</span><span>${totals.shippingUsd === 0 ? 'Complimentary' : formatMoney(totals.shippingUsd)}</span>
    </div>
    <div style="display:flex;justify-content:space-between;font-weight:600;font-size:13px">
      <span>Total (USD)</span><span>${formatMoney(totals.totalUsd)}</span>
    </div>
  `;
}

function openExpressCheckoutModal(): void {
  if (bag.length === 0) return;
  closeDrawer();

  const activePromo = getActivePromoRecord();

  openModal(
    'EXPRESS CHECKOUT',
    `
      <form id="express-checkout-form" class="checkout-form">
        <div class="checkout-summary" id="co-summary-box">
          ${buildCheckoutSummaryHtml()}
        </div>

        <p class="modal-copy" style="margin:0;font-size:12px">
          All prices listed in USD. International cards convert automatically at your bank's exchange rate.
        </p>

        <div class="checkout-promo">
          <input
            type="text"
            id="co-promo-input"
            value="${escapeHtml(appliedPromoCode)}"
            placeholder="Promo code (e.g. LUMEN10)"
            aria-label="Checkout promo code"
          />
          <button type="button" id="co-promo-apply">APPLY</button>
        </div>
        <p class="drawer__promo-msg ${activePromo ? 'is-ok' : ''}" id="co-promo-msg" style="margin:-6px 0 0">
          ${activePromo ? `${escapeHtml(activePromo.code)} applied (-${activePromo.discountPercent}%)` : ''}
        </p>

        <div class="checkout-grid">
          <div class="field">
            <label for="co-name">Full Name *</label>
            <input id="co-name" name="customerName" type="text" required placeholder="Elena Rostova" />
          </div>
          <div class="field">
            <label for="co-email">Email Address *</label>
            <input id="co-email" name="customerEmail" type="email" required placeholder="elena@example.com" />
          </div>
        </div>

        <div class="checkout-grid">
          <div class="field">
            <label for="co-phone">Phone / WhatsApp</label>
            <input id="co-phone" name="customerPhone" type="tel" placeholder="+1 555 014 2200" />
          </div>
          <div class="field">
            <label for="co-country">Country *</label>
            <input id="co-country" name="shippingCountry" type="text" required placeholder="United States" />
          </div>
        </div>

        <div class="checkout-grid">
          <div class="field">
            <label for="co-address">Street Address *</label>
            <input id="co-address" name="shippingAddress" type="text" required placeholder="412 Mercer St, Apt 4B" />
          </div>
          <div class="field">
            <label for="co-city">City &amp; Postal Code *</label>
            <input id="co-city" name="shippingCity" type="text" required placeholder="New York, 10013" />
          </div>
        </div>

        <div class="field">
          <label for="co-notes">Collector Notes (Optional)</label>
          <textarea id="co-notes" name="notes" rows="2" placeholder="Framing preferences or gift message…"></textarea>
        </div>

        <p class="checkout-error" id="co-error" hidden></p>

        <div class="checkout-actions">
          <button type="submit" class="checkout-btn checkout-btn--primary" data-channel="direct">
            Place Direct Order
          </button>
          <button type="submit" class="checkout-btn checkout-btn--wa" data-channel="whatsapp">
            Order &amp; WhatsApp
          </button>
          <button type="submit" class="checkout-btn checkout-btn--email" data-channel="email">
            Order &amp; Email
          </button>
        </div>
      </form>
    `
  );

  const form = document.getElementById('express-checkout-form') as HTMLFormElement;
  const coSummary = document.getElementById('co-summary-box') as HTMLElement;
  const coPromoInput = document.getElementById('co-promo-input') as HTMLInputElement;
  const coPromoApply = document.getElementById('co-promo-apply') as HTMLButtonElement;
  const coPromoMsg = document.getElementById('co-promo-msg') as HTMLElement;
  const errEl = document.getElementById('co-error') as HTMLElement;
  let chosenChannel: 'direct' | 'whatsapp' | 'email' = 'direct';

  coPromoApply.addEventListener('click', () => {
    const res = applyPromoCodeInput(coPromoInput.value);
    coPromoMsg.className = `drawer__promo-msg ${res.message ? (res.ok ? 'is-ok' : 'is-err') : ''}`;
    coPromoMsg.textContent = res.message;
    coSummary.innerHTML = buildCheckoutSummaryHtml();
  });

  form.querySelectorAll<HTMLButtonElement>('button[data-channel]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ch = btn.dataset.channel;
      chosenChannel = ch === 'whatsapp' || ch === 'email' ? ch : 'direct';
    });
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errEl.hidden = true;
    const submitBtns = Array.from(form.querySelectorAll<HTMLButtonElement>('button[type="submit"]'));
    submitBtns.forEach((b) => (b.disabled = true));

    const fd = new FormData(form);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: String(fd.get('customerName') || ''),
          customerEmail: String(fd.get('customerEmail') || ''),
          customerPhone: String(fd.get('customerPhone') || ''),
          shippingAddress: String(fd.get('shippingAddress') || ''),
          shippingCity: String(fd.get('shippingCity') || ''),
          shippingCountry: String(fd.get('shippingCountry') || ''),
          notes: String(fd.get('notes') || ''),
          channel: chosenChannel,
          currency: 'USD',
          promoCode: appliedPromoCode,
          items: bag.map((i) => ({
            artworkId: i.artworkId,
            paper: i.paper,
            size: i.size,
            signature: i.signature,
            frame: i.frame,
            qty: i.qty
          }))
        })
      });

      const payload = (await res.json()) as {
        error?: string;
        order?: Order;
        whatsappUrl?: string;
        mailtoUrl?: string;
      };

      if (!res.ok || !payload.order) {
        throw new Error(payload.error || 'Could not place order.');
      }

      const confirmedOrder = payload.order;
      const waUrl = payload.whatsappUrl || '#';
      const mailUrl = payload.mailtoUrl || '#';

      bag.length = 0;
      appliedPromoCode = '';
      persistBag();
      persistPromo();
      renderBag();
      await refreshCatalogFromServer(false);

      if (chosenChannel === 'whatsapp' && waUrl !== '#') {
        window.open(waUrl, '_blank', 'noopener,noreferrer');
      } else if (chosenChannel === 'email' && mailUrl !== '#') {
        window.location.href = mailUrl;
      }

      openModal(
        `ORDER CONFIRMED — #${escapeHtml(confirmedOrder.orderNumber)}`,
        `
          <p class="modal-copy">Thank you, <strong>${escapeHtml(confirmedOrder.customerName)}</strong>. Your acquisition reservation has been logged in our gallery studio.</p>
          <div class="checkout-summary" style="margin-bottom:16px">
            <div><strong>Order Ref:</strong> #${escapeHtml(confirmedOrder.orderNumber)}</div>
            <div><strong>Items:</strong> ${confirmedOrder.items.map((i) => `${i.qty}× ${escapeHtml(i.titleSnapshot)}`).join(', ')}</div>
            <div><strong>Total (USD):</strong> ${formatMoney(confirmedOrder.totalUsd)}</div>
            <div><strong>Shipping to:</strong> ${escapeHtml(confirmedOrder.shippingAddress)}, ${escapeHtml(confirmedOrder.shippingCity)}</div>
          </div>
          <p class="modal-copy">You can share this itemized dossier directly with our curatorial desk:</p>
          <div class="checkout-actions" style="grid-template-columns: repeat(2, minmax(0, 1fr))">
            <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="checkout-btn checkout-btn--wa">
              Finalize via WhatsApp ↗
            </a>
            <a href="${escapeHtml(mailUrl)}" class="checkout-btn checkout-btn--email">
              Finalize via Email ↗
            </a>
          </div>
        `
      );
    } catch (err) {
      errEl.textContent = err instanceof Error ? err.message : 'Unable to complete checkout.';
      errEl.hidden = false;
      submitBtns.forEach((b) => (b.disabled = false));
    }
  });
}

checkoutBtn.addEventListener('click', openExpressCheckoutModal);

/* ============================================================================
   Search, Multi-Room Preview, Full-Card Exhibitions, Artists & Inquiries
   ============================================================================ */
function closeModal(): void {
  modalBackdrop.classList.remove('is-open');
  modalBackdrop.setAttribute('aria-hidden', 'true');
}

function openModal(title: string, html: string): void {
  stopGuidedTour();
  modalTitle.textContent = title;
  modalBody.innerHTML = html;
  modalBackdrop.classList.add('is-open');
  modalBackdrop.setAttribute('aria-hidden', 'false');
}

function wireInquiryForm(
  formId: string,
  errorId: string,
  payloadBuilder: (fd: FormData, channel: 'direct' | 'whatsapp' | 'email') => Record<string, unknown>
): void {
  const form = document.getElementById(formId) as HTMLFormElement | null;
  const errEl = document.getElementById(errorId) as HTMLElement | null;
  if (!form || !errEl) return;

  let chosenChannel: 'direct' | 'whatsapp' | 'email' = 'direct';
  form.querySelectorAll<HTMLButtonElement>('button[data-channel]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ch = btn.dataset.channel;
      chosenChannel = ch === 'whatsapp' || ch === 'email' ? ch : 'direct';
    });
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errEl.hidden = true;
    const btns = Array.from(form.querySelectorAll<HTMLButtonElement>('button[type="submit"]'));
    btns.forEach((b) => (b.disabled = true));

    try {
      const fd = new FormData(form);
      const res = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payloadBuilder(fd, chosenChannel))
      });
      const data = (await res.json()) as {
        error?: string;
        inquiry?: Inquiry;
        whatsappUrl?: string;
        mailtoUrl?: string;
      };
      if (!res.ok || !data.inquiry) {
        throw new Error(data.error || 'Could not submit curatorial inquiry.');
      }

      const inq = data.inquiry;
      const waUrl = data.whatsappUrl || '#';
      const mailUrl = data.mailtoUrl || '#';

      if (chosenChannel === 'whatsapp' && waUrl !== '#') {
        window.open(waUrl, '_blank', 'noopener,noreferrer');
      } else if (chosenChannel === 'email' && mailUrl !== '#') {
        window.location.href = mailUrl;
      }

      openModal(
        `INQUIRY RECEIVED — #${escapeHtml(inq.inquiryNumber)}`,
        `
          <p class="modal-copy">
            Thank you, <strong>${escapeHtml(inq.customerName)}</strong>. Our curatorial advisor has logged your request and will respond shortly.
          </p>
          <div class="checkout-summary" style="margin-bottom:16px">
            <div><strong>Reference:</strong> #${escapeHtml(inq.inquiryNumber)}</div>
            ${inq.artworkTitle ? `<div><strong>Work:</strong> ${escapeHtml(inq.artworkTitle)}</div>` : ''}
            ${inq.roomContext ? `<div><strong>Space:</strong> ${escapeHtml(inq.roomContext)}</div>` : ''}
            ${inq.budgetRange ? `<div><strong>Budget:</strong> ${escapeHtml(inq.budgetRange)}</div>` : ''}
          </div>
          <div class="checkout-actions" style="grid-template-columns: repeat(2, minmax(0, 1fr))">
            <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="checkout-btn checkout-btn--wa">
              Continue on WhatsApp ↗
            </a>
            <a href="${escapeHtml(mailUrl)}" class="checkout-btn checkout-btn--email">
              Send via Email ↗
            </a>
          </div>
        `
      );
    } catch (err) {
      errEl.textContent = err instanceof Error ? err.message : 'Unable to send inquiry.';
      errEl.hidden = false;
      btns.forEach((b) => (b.disabled = false));
    }
  });
}

function openSimilarInquiryModal(work: Artwork): void {
  const urls = buildSimilarWorkInquiryUrls(work, exhibition);
  openModal(
    `CURATORIAL INQUIRY — ${work.title.toUpperCase()}`,
    `
      <div class="exhibition-card" style="cursor:default;transform:none;margin-bottom:14px">
        <div class="exhibition-card__cover-wrap">
          <img class="exhibition-card__cover" src="${escapeHtml(work.imageUrl)}" alt="${escapeHtml(work.title)}" crossorigin="anonymous" />
        </div>
        <div>
          <div class="exhibition-card__meta">
            <span class="card-badge card-badge--dark">COLLECTED</span>
            ${work.exhibitionTitle ? `<span class="card-badge">${escapeHtml(work.exhibitionTitle)}</span>` : ''}
          </div>
          <h3 class="exhibition-card__title">${escapeHtml(work.title)}</h3>
          <p class="modal-copy" style="margin:4px 0 0">${escapeHtml(work.artist)}, ${work.year} · ${escapeHtml(work.medium)}</p>
          <p class="exhibition-card__desc" style="margin-top:6px">
            Request studio consignment pieces, private releases, or custom commissions by ${escapeHtml(work.artist)}.
          </p>
        </div>
      </div>

      <form id="similar-inquiry-form" class="checkout-form">
        <div class="checkout-grid">
          <div class="field">
            <label for="sim-name">Full Name *</label>
            <input id="sim-name" name="customerName" type="text" required placeholder="Elena Rostova" />
          </div>
          <div class="field">
            <label for="sim-email">Email Address *</label>
            <input id="sim-email" name="customerEmail" type="email" required placeholder="elena@example.com" />
          </div>
        </div>
        <div class="checkout-grid">
          <div class="field">
            <label for="sim-phone">Phone / WhatsApp</label>
            <input id="sim-phone" name="customerPhone" type="tel" placeholder="+1 555 014 2200" />
          </div>
          <div class="field">
            <label for="sim-budget">Target Budget (USD)</label>
            <select id="sim-budget" name="budgetRange">
              <option value="$500 – $1,500">$500 – $1,500</option>
              <option value="$1,500 – $5,000" selected>$1,500 – $5,000</option>
              <option value="$5,000+">$5,000+</option>
            </select>
          </div>
        </div>
        <div class="field">
          <label for="sim-msg">Notes / Wall Dimensions</label>
          <textarea id="sim-msg" name="message" rows="2" placeholder="Interested in comparable palette or dimensions for my space…"></textarea>
        </div>
        <p class="checkout-error" id="sim-error" hidden></p>
        <div class="checkout-actions">
          <button type="submit" class="checkout-btn checkout-btn--primary" data-channel="direct">
            Submit Inquiry
          </button>
          <button type="submit" class="checkout-btn checkout-btn--wa" data-channel="whatsapp">
            Send &amp; WhatsApp
          </button>
          <a href="${escapeHtml(urls.mailtoUrl)}" class="checkout-btn checkout-btn--email">
            Direct Email ↗
          </a>
        </div>
      </form>
    `
  );

  wireInquiryForm('similar-inquiry-form', 'sim-error', (fd, channel) => ({
    type: 'similar_work',
    artworkId: work.id,
    artworkTitle: work.title,
    customerName: String(fd.get('customerName') || ''),
    customerEmail: String(fd.get('customerEmail') || ''),
    customerPhone: String(fd.get('customerPhone') || ''),
    budgetRange: String(fd.get('budgetRange') || ''),
    message: String(fd.get('message') || ''),
    channel
  }));
}

function openAdvisoryModal(): void {
  openModal(
    'PRIVATE ART ADVISORY',
    `
      <p class="modal-copy">
        Receive complimentary curatorial pairings scaled to your room, custom framing advice, or private access to upcoming 1/1 originals.
      </p>
      <form id="advisory-form" class="checkout-form">
        <div class="checkout-grid">
          <div class="field">
            <label for="adv-name">Full Name *</label>
            <input id="adv-name" name="customerName" type="text" required placeholder="Elena Rostova" />
          </div>
          <div class="field">
            <label for="adv-email">Email Address *</label>
            <input id="adv-email" name="customerEmail" type="email" required placeholder="elena@example.com" />
          </div>
        </div>
        <div class="checkout-grid">
          <div class="field">
            <label for="adv-room">Interior / Project Type</label>
            <select id="adv-room" name="roomContext">
              <option value="Residence / Living Room">Residence / Living Room</option>
              <option value="Private Study / Office">Private Study / Office</option>
              <option value="Architecture & Hospitality">Architecture &amp; Hospitality</option>
              <option value="Private Collection Acquisition">Private Collection Acquisition</option>
            </select>
          </div>
          <div class="field">
            <label for="adv-budget">Indicative Budget (USD)</label>
            <select id="adv-budget" name="budgetRange">
              <option value="Under $500">Under $500 (Editions)</option>
              <option value="$500 – $1,500">$500 – $1,500</option>
              <option value="$1,500 – $5,000" selected>$1,500 – $5,000</option>
              <option value="$5,000+">$5,000+ (Large Originals)</option>
            </select>
          </div>
        </div>
        <div class="field">
          <label for="adv-phone">Phone / WhatsApp (Optional)</label>
          <input id="adv-phone" name="customerPhone" type="tel" placeholder="+1 555 014 2200" />
        </div>
        <div class="field">
          <label for="adv-msg">Aesthetic Preferences &amp; Wall Dimensions</label>
          <textarea id="adv-msg" name="message" rows="3" placeholder="Tell us about your space, preferred mediums, or artists you admired in the 3D corridor…"></textarea>
        </div>
        <p class="checkout-error" id="adv-error" hidden></p>
        <div class="checkout-actions">
          <button type="submit" class="checkout-btn checkout-btn--primary" data-channel="direct">
            Request Consultation
          </button>
          <button type="submit" class="checkout-btn checkout-btn--wa" data-channel="whatsapp">
            Send &amp; WhatsApp
          </button>
          <button type="submit" class="checkout-btn checkout-btn--email" data-channel="email">
            Send &amp; Email
          </button>
        </div>
      </form>
    `
  );

  wireInquiryForm('advisory-form', 'adv-error', (fd, channel) => ({
    type: 'advisory',
    customerName: String(fd.get('customerName') || ''),
    customerEmail: String(fd.get('customerEmail') || ''),
    customerPhone: String(fd.get('customerPhone') || ''),
    roomContext: String(fd.get('roomContext') || ''),
    budgetRange: String(fd.get('budgetRange') || ''),
    message: String(fd.get('message') || ''),
    channel
  }));
}

function openExhibitionsArchiveModal(): void {
  const statusLabel = (s: string) =>
    s === 'current' ? 'CURRENT SALON' : s === 'past' ? 'PAST ARCHIVE' : 'UPCOMING PREVIEW';

  openModal(
    'EXHIBITIONS & SEASONAL ARCHIVE',
    `
      <p class="modal-copy">
        Click any exhibition card to enter its 3D viewing room directly, or choose Browse Works for the catalog view.
      </p>
      <div class="exhibitions-grid">
        ${exhibitions
          .map((ex) => {
            const exWorks = artworks.filter((w) => w.exhibitionId === ex.id);
            const avail = exWorks.filter((w) => w.status !== 'sold_out' && w.editionStock > 0).length;
            const collected = exWorks.length - avail;
            const isActive3D = ex.id === activeExhibition.id;
            const cover =
              ex.coverImage ||
              exWorks[0]?.imageUrl ||
              'https://images.unsplash.com/photo-1578301978693-85fa9c0320b9?auto=format&fit=crop&w=850&h=1144&q=85';

            return `
              <article
                class="exhibition-card ${isActive3D ? 'is-active-ex' : ''}"
                data-ex-walk="${escapeHtml(ex.slug)}"
                role="button"
                tabindex="0"
                aria-label="Enter 3D Viewing Room: ${escapeHtml(ex.title)}"
              >
                <div class="exhibition-card__cover-wrap">
                  <img class="exhibition-card__cover" src="${escapeHtml(cover)}" alt="${escapeHtml(ex.title)}" crossorigin="anonymous" />
                </div>
                <div>
                  <div class="exhibition-card__meta">
                    <span class="card-badge">${escapeHtml(statusLabel(ex.status))}</span>
                    ${ex.season ? `<span>${escapeHtml(ex.season)}</span>` : ''}
                    ${isActive3D ? '<span class="card-badge card-badge--dark">ACTIVE IN 3D</span>' : ''}
                  </div>
                  <h3 class="exhibition-card__title">${escapeHtml(ex.title)}</h3>
                  <p class="exhibition-card__desc">${escapeHtml(ex.description)}</p>
                  <div style="font-family:var(--font-mono);font-size:11px;color:var(--ink-60);margin-bottom:10px">
                    ${exWorks.length} Works · ${avail} Available${collected > 0 ? ` · ${collected} Collected` : ''}
                  </div>
                  <div class="exhibition-card__actions">
                    <button type="button" class="crumb-btn ex-walk-btn" data-ex-walk="${escapeHtml(ex.slug)}">
                      Walk in 3D →
                    </button>
                    <button type="button" class="crumb-btn crumb-btn--muted" data-ex-list="${escapeHtml(ex.slug)}">
                      Browse Works
                    </button>
                  </div>
                </div>
              </article>
            `;
          })
          .join('')}
      </div>
    `
  );
}

function openSearchModal(): void {
  openModal(
    'SEARCH EXHIBITION',
    `
      <input type="search" id="modal-search-input" class="search-input" placeholder="Search by painting title, artist, medium, or exhibition…" />
      <div class="search-results" id="modal-search-results"></div>
    `
  );
  const input = document.getElementById('modal-search-input') as HTMLInputElement;
  const results = document.getElementById('modal-search-results') as HTMLElement;

  const updateResults = (query: string) => {
    const q = query.trim().toLowerCase();
    const filtered = artworks.filter(
      (w) =>
        w.title.toLowerCase().includes(q) ||
        w.artist.toLowerCase().includes(q) ||
        w.medium.toLowerCase().includes(q) ||
        (w.exhibitionTitle || '').toLowerCase().includes(q)
    );
    results.innerHTML = filtered
      .map((w) => {
        const priced = calculateArtworkPrice(w, {});
        const statusTag =
          w.status === 'sold_out' || w.editionStock <= 0
            ? 'Collected'
            : formatMoney(priced.unitPriceUsd);
        return `
          <button type="button" class="search-hit" data-modal-open-work="${w.id}">
            <img src="${escapeHtml(w.imageUrl)}" alt="${escapeHtml(w.title)}" crossorigin="anonymous" />
            <div>
              <div style="font-family:var(--font-serif);font-weight:600;font-size:17px">${escapeHtml(w.title)}</div>
              <div style="font-size:12.5px;color:var(--ink-60)">${escapeHtml(w.artist)} · ${escapeHtml(w.exhibitionTitle || '')} · ${statusTag}</div>
            </div>
          </button>
        `;
      })
      .join('');
  };

  updateResults('');
  input.focus();
  input.addEventListener('input', () => updateResults(input.value));
}

openSearchBtn.addEventListener('click', openSearchModal);

viewInRoomBtn.addEventListener('click', () => {
  const work = findArtworkById(activeArtworkId);
  if (!work) return;
  const frameMeta = FRAME_OPTIONS.find((f) => f.label === selectedFrame) ?? FRAME_OPTIONS[0];
  const sizeMeta = SIZE_OPTIONS.find((s) => s.label === selectedSize) ?? SIZE_OPTIONS[0];
  const roomW = work.artworkType === 'original' ? 210 : Math.round(138 * sizeMeta.roomScale);

  const frameClass =
    frameMeta.variant === 'oak'
      ? 'room-frame--oak'
      : frameMeta.variant === 'ebony'
        ? 'room-frame--ebony'
        : 'room-frame--unframed';

  const sizeLabel =
    work.artworkType === 'original' ? work.originalDimensions || 'Original 1/1' : selectedSize;

  openModal(
    'VIEW IN ROOM — SCALE PREVIEW',
    `
      <div class="room-tabs" id="room-preset-tabs" role="group" aria-label="Select room atmosphere">
        <button type="button" class="filter-pill is-active" data-room-preset="living">Living Room</button>
        <button type="button" class="filter-pill" data-room-preset="gallery">White Cube Wall</button>
        <button type="button" class="filter-pill" data-room-preset="studio">Nocturne Study</button>
      </div>
      <div class="room-stage" id="room-preview-stage">
        <div class="room-frame ${frameClass}" style="--room-w: ${roomW}px">
          <img src="${escapeHtml(work.imageUrl)}" alt="${escapeHtml(work.title)}" crossorigin="anonymous" />
        </div>
        <div class="room-console" aria-hidden="true"></div>
        <div class="room-caption">${escapeHtml(work.title)} · ${escapeHtml(sizeLabel)} · ${escapeHtml(selectedFrame)}</div>
      </div>
    `
  );

  const stage = document.getElementById('room-preview-stage') as HTMLElement;
  const tabs = document.getElementById('room-preset-tabs') as HTMLElement;
  tabs.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-room-preset]');
    if (!btn) return;
    tabs.querySelectorAll('.filter-pill').forEach((p) => p.classList.remove('is-active'));
    btn.classList.add('is-active');
    stage.classList.remove('room-stage--gallery', 'room-stage--studio');
    if (btn.dataset.roomPreset === 'gallery') stage.classList.add('room-stage--gallery');
    if (btn.dataset.roomPreset === 'studio') stage.classList.add('room-stage--studio');
  });
});

document.querySelectorAll<HTMLElement>('[data-modal]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const kind = btn.dataset.modal;
    if (kind === 'artists') {
      const byArtist = new Map<string, { lead: Artwork; count: number }>();
      for (const w of artworks) {
        const entry = byArtist.get(w.artist);
        if (!entry) byArtist.set(w.artist, { lead: w, count: 1 });
        else entry.count += 1;
      }

      openModal(
        'EXHIBITING ARTISTS',
        `<div class="artist-directory">${Array.from(byArtist.values())
          .map(
            ({ lead, count }) => `
          <button type="button" class="artist-entry" data-modal-filter-artist="${escapeHtml(lead.artist)}">
            <img class="artist-entry__thumb" src="${escapeHtml(lead.imageUrl)}" alt="${escapeHtml(lead.artist)}" crossorigin="anonymous" />
            <div>
              <h3 class="artist-entry__name">${escapeHtml(lead.artist)}</h3>
              <p class="artist-entry__work">${count} ${count === 1 ? 'Work' : 'Works'} · ${escapeHtml(lead.medium)}</p>
              <p class="artist-entry__bio">${escapeHtml(lead.artistBio)}</p>
            </div>
          </button>
        `
          )
          .join('')}</div>`
      );
    } else if (kind === 'exhibitions') {
      openExhibitionsArchiveModal();
    } else if (kind === 'advisory') {
      openAdvisoryModal();
    } else if (kind === 'help') {
      openModal(
        'COLLECTOR GUIDE & SHIPPING',
        `
          <p class="modal-copy"><strong>3D Viewing Room:</strong> Walk freely with your mouse/trackpad, click paintings to focus, use the bottom filmstrip dock to jump between works, click nodes on the circular floor plan, or launch the Automated Guided Tour.</p>
          <p class="modal-copy"><strong>Originals &amp; Archival Editions:</strong> Unique 1/1 canvases and numbered museum prints include a signed Certificate of Authenticity and live Oak or Ebony frame previews.</p>
          <p class="modal-copy"><strong>USD Pricing &amp; Global Shipping:</strong> All works are priced in USD; international cards convert automatically via your bank. Complimentary insured shipping on orders over ${formatMoney(exhibition.freeShippingThresholdUsd)}.</p>
        `
      );
    } else if (kind === 'saved') {
      const savedList = artworks.filter((w) => savedIds.has(w.id));
      openModal(
        'SAVED WORKS',
        savedList.length === 0
          ? `<p class="modal-copy">You haven't bookmarked any artworks yet. Open any piece and click Save to keep a shortlist here.</p>`
          : `<div class="search-results">${savedList
              .map((w) => {
                const priced = calculateArtworkPrice(w, {});
                return `
                  <button type="button" class="search-hit" data-modal-open-work="${w.id}">
                    <img src="${escapeHtml(w.imageUrl)}" alt="${escapeHtml(w.title)}" crossorigin="anonymous" />
                    <div>
                      <div style="font-family:var(--font-serif);font-weight:600;font-size:17px">${escapeHtml(w.title)}</div>
                      <div style="font-size:12.5px;color:var(--ink-60)">${escapeHtml(w.artist)} · ${formatMoney(priced.unitPriceUsd)}</div>
                    </div>
                  </button>
                `;
              })
              .join('')}</div>`
      );
    }
  });
});

modalBody.addEventListener('click', (e) => {
  // Check Browse Works FIRST and stop bubbling before checking outer full-card [data-ex-walk]
  const listBtn = (e.target as HTMLElement).closest<HTMLElement>('[data-ex-list]');
  if (listBtn) {
    e.stopPropagation();
    const slug = listBtn.dataset.exList;
    closeModal();
    if (slug) void switchExhibition(slug, 'list');
    return;
  }

  const walkCardOrBtn = (e.target as HTMLElement).closest<HTMLElement>('[data-ex-walk]');
  if (walkCardOrBtn) {
    const slug = walkCardOrBtn.dataset.exWalk;
    closeModal();
    if (slug) void switchExhibition(slug, 'gallery');
    return;
  }

  const artistBtn = (e.target as HTMLElement).closest<HTMLElement>('[data-modal-filter-artist]');
  if (artistBtn) {
    const artist = artistBtn.dataset.modalFilterArtist || '';
    closeModal();
    listCollection = 'all';
    listFilter = 'all';
    listSearch = artist;
    listSearchInput.value = artist;
    openListView();
    return;
  }

  const hit = (e.target as HTMLElement).closest<HTMLElement>('[data-modal-open-work]');
  if (!hit) return;
  const id = Number(hit.dataset.modalOpenWork);
  closeModal();
  openArtworkPage(id);
});

modalBody.addEventListener('keydown', (e: KeyboardEvent) => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const card = (e.target as HTMLElement).closest<HTMLElement>('.exhibition-card[data-ex-walk]');
  if (!card) return;
  if ((e.target as HTMLElement).closest('[data-ex-list]')) return;
  e.preventDefault();
  const slug = card.dataset.exWalk;
  closeModal();
  if (slug) void switchExhibition(slug, 'gallery');
});

modalCloseBtn.addEventListener('click', closeModal);
modalBackdrop.addEventListener('click', (e) => {
  if (e.target === modalBackdrop) closeModal();
});

/* ============================================================================
   Live Catalog Refresh & BroadcastChannel Sync with /admin
   ============================================================================ */
async function refreshCatalogFromServer(rebuild3D = true): Promise<void> {
  try {
    const q = activeExhibition?.slug
      ? `?exhibition=${encodeURIComponent(activeExhibition.slug)}`
      : '';
    const res = await fetch(`/api/catalog${q}`, { cache: 'no-store' });
    if (!res.ok) return;
    const payload = (await res.json()) as PublicCatalogPayload;
    artworks = payload.artworks;
    exhibitions = payload.exhibitions;
    activeExhibition = payload.activeExhibition;
    exhibition = payload.exhibition;
    activePromoCodes = payload.promoCodes;

    updateExhibitionHud();

    if (promoBarEl && promoBarTextEl) {
      const showPromo = Boolean(exhibition.promoBannerEnabled && exhibition.promoBannerText);
      document.body.classList.toggle('has-promo', showPromo);
      promoBarEl.style.display = showPromo ? 'flex' : 'none';
      promoBarTextEl.textContent = exhibition.promoBannerText;
    }

    renderCollectionPills();
    renderFilterPills();
    renderCatalogGrid();
    if (viewMode === 'page') {
      const current = findArtworkById(activeArtworkId) || artworks[0];
      if (current) populateDetailPage(current);
    }
    renderBag();
    if (rebuild3D) {
      await buildGallerySlots();
    }
  } catch {
    // ignore transient error
  }
}

if (typeof BroadcastChannel !== 'undefined') {
  const syncChannel = new BroadcastChannel('aurelia-catalog-sync');
  syncChannel.addEventListener('message', () => {
    void refreshCatalogFromServer(true);
  });
}

/* ============================================================================
   Keyboard Shortcuts & Browser Back/Forward Sync
   ============================================================================ */
window.addEventListener('keydown', (e: KeyboardEvent) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    openSearchModal();
    return;
  }

  if (e.key === 'Escape') {
    if (lightboxEl.classList.contains('is-open')) {
      closeLightbox();
      return;
    }
    if (mobileMenuEl.classList.contains('is-open')) {
      setMobileMenu(false);
      return;
    }
    if (modalBackdrop.classList.contains('is-open')) {
      closeModal();
      return;
    }
    if (drawerEl.classList.contains('is-open')) {
      closeDrawer();
      return;
    }
    if (viewMode === 'page' || viewMode === 'list') {
      returnToGallery();
      return;
    }
    if (viewMode === 'gallery') {
      stopGuidedTour();
      if (focusedSlot) stepBackFromFocus();
    }
    return;
  }

  if (
    viewMode === 'gallery' &&
    !modalBackdrop.classList.contains('is-open') &&
    !lightboxEl.classList.contains('is-open')
  ) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      stepGallery(1);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      stepGallery(-1);
    }
  }
});

window.addEventListener('popstate', () => {
  const url = new URL(window.location.href);
  const exSlug = url.searchParams.get('exhibition');
  const workSlug = url.searchParams.get('work');
  const view = url.searchParams.get('view');

  if (exSlug && exSlug !== activeExhibition.slug) {
    const foundEx = findExhibitionBySlug(exSlug);
    if (foundEx) {
      activeExhibition = foundEx;
      updateExhibitionHud();
      void buildGallerySlots();
    }
  } else if (!exSlug && !activeExhibition.isPrimary) {
    const primary = exhibitions.find((e) => e.isPrimary) || exhibitions[0];
    if (primary) {
      activeExhibition = primary;
      updateExhibitionHud();
      void buildGallerySlots();
    }
  }

  if (workSlug) {
    const found = findArtworkBySlug(workSlug);
    if (found) {
      openArtworkPage(found.id, undefined, true);
      return;
    }
  }
  if (view === 'list') {
    openListView(true);
    return;
  }
  returnToGallery(true);
});

/* ============================================================================
   Resize & Startup Hydration
   ============================================================================ */
function handleResize(): void {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.fov = w >= h ? 56 : 70;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h);
  updateHoverPill();
}

window.addEventListener('resize', handleResize);
smallQuery.addEventListener('change', () => {
  if (focusedSlot && viewMode === 'gallery') {
    const pose = getFocusPose(focusedSlot.wall, targetTh);
    Object.assign(currentPose, pose);
  }
  updateHoverPill();
});

function startIntro(): void {
  if (introDone) return;
  introDone = true;

  renderAllLabels();
  veil.classList.add('is-hidden');
  document.body.classList.add('is-entered');

  const d = getWalkOffset();
  const dest = getWalkPose(d);
  targetTh = d;

  if (isReducedMotion()) {
    Object.assign(currentPose, dest);
    introActive = false;
    return;
  }

  introFrom.th = d + 0.16;
  introFrom.r = dest.r - 0.35;
  introFrom.yaw = dest.yaw;
  introFrom.y = dest.y;
  introFrom.pitch = dest.pitch;
  Object.assign(currentPose, introFrom);

  introStart = performance.now();
  introActive = true;
}

const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
Promise.all([fontsReady, initialTextureLoad]).then(startIntro);
window.setTimeout(startIntro, 3500);

syncRoomThemeClasses();
updateExhibitionHud();
renderBag();
persistSaved();
renderCollectionPills();
renderFilterPills();

const initialParams = new URLSearchParams(window.location.search);
const initialWorkSlug = initialParams.get('work');
if (initialWorkSlug) {
  const found = findArtworkBySlug(initialWorkSlug);
  if (found) openArtworkPage(found.id, undefined, true);
} else if (initialParams.get('view') === 'list') {
  openListView(true);
}

/* ============================================================================
   GPU-Friendly Render Loop
   ============================================================================ */
let lastFrameTime = performance.now();

function animate(now: number): void {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastFrameTime) / 1000, 0.1);
  lastFrameTime = now;

  if (document.hidden || viewMode !== 'gallery') {
    return;
  }

  if (introActive) {
    const t = clamp((now - introStart) / 1200, 0, 1);
    const ease = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
    const dest = getWalkPose(targetTh);
    currentPose.th = introFrom.th + (dest.th - introFrom.th) * ease;
    currentPose.r = introFrom.r + (dest.r - introFrom.r) * ease;
    currentPose.yaw = dest.yaw;
    currentPose.y = dest.y;
    currentPose.pitch = dest.pitch;
    if (t >= 1) introActive = false;
  } else if (glide.active) {
    const t = clamp((now - glide.startTime) / glide.duration, 0, 1);
    const inv = 1 - t;
    const easeQuart = 1 - inv * inv * inv * inv;
    const easeQuad = 1 - inv * inv;
    const easeCubic = 1 - inv * inv * inv;

    currentPose.th = glide.from.th + (glide.to.th - glide.from.th) * easeQuart;
    currentPose.yaw = glide.from.yaw + (glide.to.yaw - glide.from.yaw) * easeQuad;
    currentPose.r = glide.from.r + (glide.to.r - glide.from.r) * easeCubic;
    currentPose.y = glide.from.y + (glide.to.y - glide.from.y) * easeCubic;
    currentPose.pitch = glide.from.pitch + (glide.to.pitch - glide.from.pitch) * easeCubic;

    if (t >= 1) glide.active = false;
  } else if (!focusedSlot) {
    const walkTarget = getWalkPose(targetTh);
    const follow = isReducedMotion() ? 1 : 1 - Math.exp(-dt / 0.36);
    currentPose.th += (walkTarget.th - currentPose.th) * follow;
    currentPose.r += (walkTarget.r - currentPose.r) * follow;
    currentPose.yaw += (walkTarget.yaw - currentPose.yaw) * follow;
    currentPose.y += (walkTarget.y - currentPose.y) * follow;
    currentPose.pitch += (walkTarget.pitch - currentPose.pitch) * follow;
  }

  applyCameraPose(currentPose);
  updateSpatialIndicators(currentPose);
  renderer.render(scene, camera);

  if (pointerInside && !isSmallScreen()) {
    const nextHover = hitTestPrint(pointerClientX, pointerClientY);
    if (nextHover !== hoverSlot) {
      hoverSlot = nextHover;
      updateHoverPill();
    }
  }
}

requestAnimationFrame(animate);
