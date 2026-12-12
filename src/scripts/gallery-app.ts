import * as THREE from 'three';
import { computeHallMetrics, GalleryArchitecture } from './room/architecture';
import {
  applyHallCameraPose,
  buildWalkPath,
  getFocusPose,
  getProjectedArtworkRect,
  getWalkZForSlot,
  sampleContinuousWalkPose
} from './room/camera';
import { ArtworkHangingManager, SpotlightRig } from './room/hanging';
import { ROOM_PALETTE } from './room/materials';
import {
  EYE_Y,
  HALL_WIDTH,
  TRACK_INSET,
  type ArtworkSlot,
  type HallMetrics,
  type HallPose,
  type RoomTheme,
  type WalkPath
} from './room/types';
import { renderBrandMarkInto, syncDocumentFavicon } from './brand-dom';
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
import { slugifyText } from '../lib/seo';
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
   Media Queries & Storage Keys
   ============================================================================ */
const SMALL_MQ =
  '(max-width: 819px), (orientation: portrait) and (max-width: 1100px), (orientation: landscape) and (max-height: 500px)';
const REDUCED_MQ = '(prefers-reduced-motion: reduce)';

const LS_BAG_KEY = 'aurelia_bag_v2';
const LS_SAVED_KEY = 'aurelia_saved_v2';
const LS_PROMO_KEY = 'aurelia_promo_v2';
const LS_THEME_KEY = 'aurelia_room_theme_v4';
const SS_MOBILE_CUE_KEY = 'gallery_mobile_cue_seen_v1';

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
const brandMarkSlotEl = document.getElementById('brand-mark-slot') as HTMLElement | null;
const brandLogoTextEl = document.getElementById('brand-logo-text') as HTMLElement | null;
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
const mobileScrollCueEl = document.getElementById('mobile-scroll-cue') as HTMLElement | null;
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
   Three.js Chelsea White-Cube 3D Room + Walk-By Glance + Daylight/Nocturne
   ============================================================================ */
function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = roomTheme === 'nocturne' ? 1.12 : 1.04;

const scene = new THREE.Scene();
const initialPalette = ROOM_PALETTE[roomTheme];
scene.background = new THREE.Color(initialPalette.bg);
scene.fog = new THREE.Fog(initialPalette.fog, 14, 48);

const camera = new THREE.PerspectiveCamera(
  window.innerWidth >= window.innerHeight ? 52 : 66,
  window.innerWidth / window.innerHeight,
  0.05,
  100
);

const maxAniso = renderer.capabilities.getMaxAnisotropy();

function getActiveCorridorWorks(): Artwork[] {
  const byEx = artworks.filter((w) => w.exhibitionId === activeExhibition.id);
  return byEx.length > 0 ? byEx : artworks;
}

let hallMetrics: HallMetrics = computeHallMetrics(getActiveCorridorWorks().length);
const architecture = new GalleryArchitecture(scene, maxAniso, roomTheme, hallMetrics);
const spotlightRig = new SpotlightRig(scene, roomTheme, hallMetrics);
const hangings = new ArtworkHangingManager(scene, maxAniso, roomTheme, hallMetrics);

let walkPath: WalkPath = {
  startZ: hallMetrics.entryZ + 0.45,
  endZ: hallMetrics.focalWallZ + 4.4,
  glances: []
};
let targetWalkZ = walkPath.startZ;
let currentWalkZ = walkPath.startZ;
let lastActiveHudIdx = -1;

const currentPose: HallPose = {
  x: 0,
  y: EYE_Y + 0.06,
  z: walkPath.startZ + 1.4,
  yaw: 0,
  pitch: -0.03
};

let focusedSlot: ArtworkSlot | null = null;
let hoverSlot: ArtworkSlot | null = null;
let pointerClientX = 0;
let pointerClientY = 0;
let pointerInside = false;
let parallaxX = 0;
let parallaxY = 0;
let parallaxTargetX = 0;
let parallaxTargetY = 0;

function rebuildWalkPath(): void {
  walkPath = buildWalkPath(hangings.slots, hallMetrics, isPortraitSmall());
  targetWalkZ = clamp(targetWalkZ, walkPath.endZ, walkPath.startZ);
  currentWalkZ = clamp(currentWalkZ, walkPath.endZ, walkPath.startZ);
}

function getNearestSlotIndex(pose: HallPose): number {
  const slots = hangings.slots;
  if (slots.length === 0) return 0;
  const lx = Math.sin(pose.yaw);
  const lz = -Math.cos(pose.yaw);

  let bestIdx = 0;
  let bestScore = Infinity;
  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    const dx = s.anchorX - pose.x;
    const dz = s.anchorZ - pose.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    const dot = (dx * lx + dz * lz) / dist;
    const score = dist - 3.6 * dot;
    if (score < bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestIdx;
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

  const pal = ROOM_PALETTE[nextTheme];
  scene.background = new THREE.Color(pal.bg);
  scene.fog = new THREE.Fog(pal.fog, 14, 48);
  renderer.toneMappingExposure = nextTheme === 'nocturne' ? 1.12 : 1.04;

  architecture.applyTheme(nextTheme);
  spotlightRig.applyTheme(nextTheme, hallMetrics);
  hangings.applyTheme(nextTheme);
}

function renderRoomDock(): void {
  roomDockEl.innerHTML = hangings.slots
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

function mapWorldXToSvg(worldX: number): number {
  return 16 + ((worldX + HALL_WIDTH / 2) / HALL_WIDTH) * 52;
}

function mapWorldZToSvg(worldZ: number): number {
  const span = Math.max(1, hallMetrics.backWallZ - hallMetrics.alcoveBackZ);
  return 10 + ((worldZ - hallMetrics.alcoveBackZ) / span) * 106;
}

let minimapCamEl: SVGGElement | null = null;
function renderMinimap(): void {
  const slots = hangings.slots;
  if (slots.length === 0) {
    roomMinimapEl.innerHTML = '';
    minimapCamEl = null;
    return;
  }

  const xLeft = mapWorldXToSvg(-HALL_WIDTH / 2);
  const xRight = mapWorldXToSvg(HALL_WIDTH / 2);
  const yAlcove = mapWorldZToSvg(hallMetrics.alcoveBackZ);
  const yFocal = mapWorldZToSvg(hallMetrics.focalWallZ);
  const yBack = mapWorldZToSvg(hallMetrics.backWallZ);
  const xFocalLeft = mapWorldXToSvg(-hallMetrics.focalWallWidth / 2);
  const xFocalRight = mapWorldXToSvg(hallMetrics.focalWallWidth / 2);
  const xTrackL = mapWorldXToSvg(-HALL_WIDTH / 2 + TRACK_INSET);
  const xTrackR = mapWorldXToSvg(HALL_WIDTH / 2 - TRACK_INSET);
  const yTrackTop = mapWorldZToSvg(hallMetrics.focalWallZ + 1.4);
  const yTrackBot = mapWorldZToSvg(hallMetrics.backWallZ - 1.4);

  const nodesSvg = slots
    .map((s, idx) => {
      let cx = mapWorldXToSvg(0);
      let cy = mapWorldZToSvg(s.anchorZ);
      if (s.wall === 'left') {
        cx = xLeft + 2.8;
      } else if (s.wall === 'right') {
        cx = xRight - 2.8;
      } else {
        cx = mapWorldXToSvg(0);
        cy = yFocal + 2.6;
      }
      return `<circle class="minimap-node" data-minimap-idx="${idx}" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="3.2" fill="currentColor" opacity="0.52" />`;
    })
    .join('');

  roomMinimapEl.innerHTML = `
    <svg viewBox="0 0 84 126" aria-hidden="true">
      <!-- Rear alcove envelope -->
      <path d="M ${xLeft} ${yFocal} L ${xLeft} ${yAlcove} L ${xRight} ${yAlcove} L ${xRight} ${yFocal}" fill="none" stroke="currentColor" stroke-width="0.85" opacity="0.24" />
      <!-- Main rectangular gallery hall -->
      <path d="M ${xLeft} ${yFocal} L ${xLeft} ${yBack} L ${xRight} ${yBack} L ${xRight} ${yFocal}" fill="none" stroke="currentColor" stroke-width="1.35" opacity="0.55" />
      <!-- Ceiling track guidelines -->
      <line x1="${xTrackL.toFixed(1)}" y1="${yTrackTop.toFixed(1)}" x2="${xTrackL.toFixed(1)}" y2="${yTrackBot.toFixed(1)}" stroke="currentColor" stroke-width="0.6" stroke-dasharray="2 2.5" opacity="0.22" />
      <line x1="${xTrackR.toFixed(1)}" y1="${yTrackTop.toFixed(1)}" x2="${xTrackR.toFixed(1)}" y2="${yTrackBot.toFixed(1)}" stroke="currentColor" stroke-width="0.6" stroke-dasharray="2 2.5" opacity="0.22" />
      <!-- Freestanding Hero End Focal Wall with side passages -->
      <line x1="${xFocalLeft.toFixed(1)}" y1="${yFocal.toFixed(1)}" x2="${xFocalRight.toFixed(1)}" y2="${yFocal.toFixed(1)}" stroke="currentColor" stroke-width="2.6" stroke-linecap="square" opacity="0.82" />
      ${nodesSvg}
      <g id="minimap-cam" transform="translate(42,96)">
        <path d="M 0 0 L -5.5 -12 A 13 13 0 0 1 5.5 -12 Z" fill="#9A7B4F" opacity="0.4" />
        <circle cx="0" cy="0" r="2.8" fill="#9A7B4F" />
      </g>
    </svg>
  `;
  minimapCamEl = roomMinimapEl.querySelector<SVGGElement>('#minimap-cam');
}

function updateSpatialIndicators(pose: HallPose, force = false): void {
  const slots = hangings.slots;
  if (slots.length === 0) return;

  if (minimapCamEl) {
    const cx = mapWorldXToSvg(pose.x);
    const cy = mapWorldZToSvg(pose.z);
    const deg = (pose.yaw * 180) / Math.PI;
    minimapCamEl.setAttribute(
      'transform',
      `translate(${cx.toFixed(1)}, ${cy.toFixed(1)}) rotate(${deg.toFixed(1)})`
    );
  }

  const activeIdx = focusedSlot ? focusedSlot.index : getNearestSlotIndex(pose);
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
    circle.setAttribute('r', isMatch ? '4.2' : '3.0');
    circle.setAttribute('fill', isMatch ? '#9A7B4F' : 'currentColor');
    circle.setAttribute('opacity', isMatch ? '1' : '0.5');
  });
}

async function buildGallerySlots(): Promise<void> {
  const corridorWorks = getActiveCorridorWorks();
  hallMetrics = computeHallMetrics(corridorWorks.length);
  architecture.rebuild(hallMetrics, roomTheme);
  spotlightRig.syncLayout(hallMetrics);
  lastActiveHudIdx = -1;

  const loadPromise = hangings.build(corridorWorks, hallMetrics, roomTheme);
  rebuildWalkPath();
  targetWalkZ = walkPath.startZ;
  currentWalkZ = walkPath.startZ;
  renderRoomDock();
  renderMinimap();
  updateSpatialIndicators(currentPose, true);

  await loadPromise;
  rebuildWalkPath();
  targetWalkZ = clamp(targetWalkZ, walkPath.endZ, walkPath.startZ);
  currentWalkZ = clamp(currentWalkZ, walkPath.endZ, walkPath.startZ);
  updateSpatialIndicators(currentPose, true);
}

const initialTextureLoad = buildGallerySlots();

/* ============================================================================
   Camera Pose, Focus Action Placard, Guided Tour & Navigation
   ============================================================================ */
let introActive = false;
let introStart = 0;
let introDone = false;
const introFrom: HallPose = { ...currentPose };

const glide = {
  active: false,
  startTime: 0,
  duration: 850,
  from: { ...currentPose },
  to: { ...currentPose }
};

let tourActive = false;
let tourTimer: number | null = null;
let mobileCueDismissed = false;
let mobileCueTimer: number | null = null;

try {
  mobileCueDismissed = sessionStorage.getItem(SS_MOBILE_CUE_KEY) === '1';
} catch {
  mobileCueDismissed = false;
}

if (mobileCueDismissed && mobileScrollCueEl) {
  mobileScrollCueEl.classList.add('is-dismissed');
}

function dismissMobileScrollCue(persist = true): void {
  mobileCueDismissed = true;
  if (mobileCueTimer !== null) {
    window.clearTimeout(mobileCueTimer);
    mobileCueTimer = null;
  }
  if (mobileScrollCueEl) {
    mobileScrollCueEl.classList.remove('is-visible');
    mobileScrollCueEl.classList.add('is-dismissed');
  }
  if (persist) {
    try {
      sessionStorage.setItem(SS_MOBILE_CUE_KEY, '1');
    } catch {
      // ignore storage errors
    }
  }
}

function scheduleMobileScrollCue(): void {
  if (
    mobileCueDismissed ||
    !mobileScrollCueEl ||
    viewMode !== 'gallery' ||
    focusedSlot ||
    tourActive
  ) {
    return;
  }
  if (mobileCueTimer !== null) {
    window.clearTimeout(mobileCueTimer);
  }
  const delay = isReducedMotion() ? 100 : 900;
  mobileCueTimer = window.setTimeout(() => {
    mobileCueTimer = null;
    if (!mobileCueDismissed && viewMode === 'gallery' && !focusedSlot && !tourActive) {
      mobileScrollCueEl.classList.remove('is-dismissed');
      mobileScrollCueEl.classList.add('is-visible');
    }
  }, delay);
}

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
  const slots = hangings.slots;
  if (!tourActive || slots.length === 0 || viewMode !== 'gallery') return;
  tourTimer = window.setTimeout(() => {
    const liveSlots = hangings.slots;
    if (!tourActive || liveSlots.length === 0 || viewMode !== 'gallery') return;
    const curIdx = focusedSlot ? focusedSlot.index : getNearestSlotIndex(currentPose);
    const nextIdx = (curIdx + 1) % liveSlots.length;
    focusSlot(liveSlots[nextIdx], false);
    scheduleNextTourStop();
  }, 4500);
}

function toggleGuidedTour(): void {
  if (tourActive) {
    stopGuidedTour();
    return;
  }
  const slots = hangings.slots;
  if (slots.length === 0) return;
  dismissMobileScrollCue(true);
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

function setHintMode(focused: boolean): void {
  if (focused) {
    hintLine1.textContent = 'Use View Details below or click work again';
    hintLine2.textContent = 'Esc or Step Back to return to hall';
  } else {
    hintLine1.textContent = 'Scroll, drag or select below';
    hintLine2.textContent = 'Click any painting to inspect';
  }
}

function updateFocusBar(slot: ArtworkSlot | null): void {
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

function startGlideTo(toPose: HallPose): void {
  const duration = isReducedMotion() ? 0 : 850;
  if (duration === 0) {
    Object.assign(currentPose, toPose);
    glide.active = false;
    return;
  }
  glide.from = { ...currentPose };
  glide.to = { ...toPose };
  glide.duration = duration;
  glide.startTime = performance.now();
  glide.active = true;
}

function focusSlot(slot: ArtworkSlot, cancelTour = true): void {
  if (cancelTour) stopGuidedTour();
  dismissMobileScrollCue(true);
  introActive = false;
  focusedSlot = slot;
  lastArtworkId = slot.artworkId;
  targetWalkZ = getWalkZForSlot(slot, walkPath, isPortraitSmall());
  currentWalkZ = targetWalkZ;
  startGlideTo(getFocusPose(slot, isPortraitSmall()));
  setHintMode(true);
  updateFocusBar(slot);
  updateSpatialIndicators(currentPose, true);
}

function stepBackFromFocus(): void {
  stopGuidedTour();
  if (!focusedSlot) return;
  const returnZ = getWalkZForSlot(focusedSlot, walkPath, isPortraitSmall());
  focusedSlot = null;
  targetWalkZ = returnZ;
  currentWalkZ = returnZ;
  startGlideTo(sampleContinuousWalkPose(walkPath, returnZ, isPortraitSmall()));
  setHintMode(false);
  updateFocusBar(null);
  updateHoverPill();
}

function stepGallery(direction: 1 | -1): void {
  stopGuidedTour();
  dismissMobileScrollCue(true);
  const slots = hangings.slots;
  if (slots.length === 0) return;
  const curIdx = focusedSlot ? focusedSlot.index : getNearestSlotIndex(currentPose);
  const nextIdx = (curIdx + direction + slots.length) % slots.length;
  focusSlot(slots[nextIdx]);
}

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();

function hitTestPrint(clientX: number, clientY: number): ArtworkSlot | null {
  ndc.x = (clientX / window.innerWidth) * 2 - 1;
  ndc.y = -(clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(hangings.printMeshes, false);
  if (hits.length === 0) return null;
  return (hits[0].object.userData.slot as ArtworkSlot) ?? null;
}

function updateHoverPill(): void {
  hangings.setHoveredSlot(hoverSlot);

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
let downWalkZ = 0;
let lastDragTime = 0;
let lastDragTargetZ = 0;
let dragVelocityZ = 0;

galleryEl.addEventListener('pointerdown', (e: PointerEvent) => {
  if (viewMode !== 'gallery' || e.button !== 0) return;
  stopGuidedTour();
  isPointerDown = true;
  isDragging = false;
  downX = e.clientX;
  downY = e.clientY;
  downWalkZ = targetWalkZ;
  lastDragTime = performance.now();
  lastDragTargetZ = targetWalkZ;
  dragVelocityZ = 0;
  galleryEl.setPointerCapture(e.pointerId);
});

galleryEl.addEventListener('pointermove', (e: PointerEvent) => {
  pointerClientX = e.clientX;
  pointerClientY = e.clientY;
  pointerInside = true;
  parallaxTargetX = clamp((e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2, -1, 1);
  parallaxTargetY = clamp((e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2, -1, 1);

  if (viewMode !== 'gallery') return;

  if (isPointerDown) {
    const dx = e.clientX - downX;
    const dy = e.clientY - downY;
    if (!isDragging && Math.hypot(dx, dy) > 6) {
      isDragging = true;
      dismissMobileScrollCue(true);
      galleryEl.classList.add('is-dragging');
      if (focusedSlot) {
        stepBackFromFocus();
      } else {
        currentWalkZ = clamp(currentPose.z, walkPath.endZ, walkPath.startZ);
      }
      downWalkZ = targetWalkZ;
      lastDragTargetZ = targetWalkZ;
      lastDragTime = performance.now();
      introActive = false;
      glide.active = false;
    }

    if (isDragging) {
      const rate = isSmallScreen() ? 0.017 : 0.0105;
      const delta = Math.abs(dx) > Math.abs(dy) ? -dx : -dy;
      const nextZ = clamp(downWalkZ - delta * rate, walkPath.endZ, walkPath.startZ);
      const nowMs = performance.now();
      const dtSec = Math.max(0.008, (nowMs - lastDragTime) / 1000);
      dragVelocityZ = clamp((nextZ - lastDragTargetZ) / dtSec, -5.5, 5.5);
      lastDragTime = nowMs;
      lastDragTargetZ = nextZ;

      targetWalkZ = nextZ;
      if (isReducedMotion()) {
        currentWalkZ = targetWalkZ;
        Object.assign(
          currentPose,
          sampleContinuousWalkPose(walkPath, currentWalkZ, isPortraitSmall())
        );
      }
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
  parallaxTargetX = 0;
  parallaxTargetY = 0;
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
    if (!isReducedMotion() && Math.abs(dragVelocityZ) > 0.25) {
      targetWalkZ = clamp(targetWalkZ + dragVelocityZ * 0.18, walkPath.endZ, walkPath.startZ);
    }
    dragVelocityZ = 0;
    return;
  }

  if (viewMode !== 'gallery') return;
  const hit = hitTestPrint(e.clientX, e.clientY);
  if (hit) {
    if (focusedSlot === hit) {
      const rect = getProjectedArtworkRect(camera, hit);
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
    dismissMobileScrollCue(true);
    stopGuidedTour();
    if (focusedSlot) {
      stepBackFromFocus();
    } else if (introActive || glide.active) {
      currentWalkZ = clamp(currentPose.z, walkPath.endZ, walkPath.startZ);
    }
    introActive = false;
    glide.active = false;
    const multiplier = e.deltaMode === 1 ? 33 : 1;
    const step = clamp(e.deltaY * multiplier, -140, 140) * 0.0042;
    targetWalkZ = clamp(targetWalkZ - step, walkPath.endZ, walkPath.startZ);
    if (isReducedMotion()) {
      currentWalkZ = targetWalkZ;
      Object.assign(
        currentPose,
        sampleContinuousWalkPose(walkPath, currentWalkZ, isPortraitSmall())
      );
    }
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
  const rect = getProjectedArtworkRect(camera, focusedSlot);
  openArtworkPage(focusedSlot.artworkId, rect);
});

roomDockEl.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-dock-idx]');
  if (!btn) return;
  const idx = Number(btn.dataset.dockIdx);
  const slot = hangings.slots[idx];
  if (!slot) return;
  if (focusedSlot === slot) {
    openArtworkPage(slot.artworkId, getProjectedArtworkRect(camera, slot));
  } else {
    focusSlot(slot);
  }
});

roomMinimapEl.addEventListener('click', (e) => {
  const circle = (e.target as HTMLElement).closest<HTMLElement>('[data-minimap-idx]');
  if (!circle) return;
  const idx = Number(circle.dataset.minimapIdx);
  const slot = hangings.slots[idx];
  if (slot) focusSlot(slot);
});

/* ============================================================================
   View State, Exhibition HUD & URL Synchronization
   ============================================================================ */
function updateExhibitionHud(): void {
  const title = activeExhibition.title || exhibition.title;
  const kicker = activeExhibition.season || activeExhibition.kicker || exhibition.kicker;

  renderBrandMarkInto(brandMarkSlotEl, exhibition.brand, exhibition.logoUrl);
  (brandLogoTextEl || brandLogoEl).textContent = exhibition.brand;
  syncDocumentFavicon(exhibition.brand, exhibition.faviconUrl);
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
    targetWalkZ = walkPath.startZ;
    currentWalkZ = walkPath.startZ;
    const walkDest = sampleContinuousWalkPose(walkPath, walkPath.startZ, isPortraitSmall());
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
  dismissMobileScrollCue(true);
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
  dismissMobileScrollCue(true);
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

  const matchSlot = hangings.slots.find((s) => s.artworkId === lastArtworkId);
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
            <h3 class="art-card__title">
              <a href="/artwork/${escapeHtml(work.slug)}" class="art-card__link">${escapeHtml(work.title)}</a>
            </h3>
            <p class="art-card__artist">
              <a href="/artist/${escapeHtml(slugifyText(work.artist))}" class="art-card__artist-link">${escapeHtml(work.artist)}</a>
            </p>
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

  const artistAnchor = (e.target as HTMLElement).closest<HTMLAnchorElement>('.art-card__artist-link');
  if (artistAnchor) {
    return;
  }

  const workAnchor = (e.target as HTMLElement).closest<HTMLAnchorElement>('.art-card__link');
  if (workAnchor) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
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
          <p class="modal-copy"><strong>3D Viewing Room:</strong> Scroll or drag smoothly along the hall as the camera naturally glances toward each passing work, click a painting to inspect it straight-on, jump via the bottom filmstrip dock or architectural floor plan, or launch the Automated Guided Tour.</p>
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
  camera.fov = w >= h ? 52 : 66;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h);
  updateHoverPill();
}

window.addEventListener('resize', handleResize);
smallQuery.addEventListener('change', () => {
  rebuildWalkPath();
  if (focusedSlot && viewMode === 'gallery') {
    const pose = getFocusPose(focusedSlot, isPortraitSmall());
    Object.assign(currentPose, pose);
  }
  updateHoverPill();
});

function startIntro(): void {
  if (introDone) return;
  introDone = true;

  hangings.renderAllLabels();
  veil.classList.add('is-hidden');
  document.body.classList.add('is-entered');
  scheduleMobileScrollCue();

  targetWalkZ = walkPath.startZ;
  currentWalkZ = walkPath.startZ;
  const dest = sampleContinuousWalkPose(walkPath, walkPath.startZ, isPortraitSmall());

  if (isReducedMotion()) {
    Object.assign(currentPose, dest);
    introActive = false;
    return;
  }

  introFrom.x = 0;
  introFrom.y = dest.y + 0.06;
  introFrom.z = walkPath.startZ + 1.4;
  introFrom.yaw = 0;
  introFrom.pitch = dest.pitch - 0.015;
  Object.assign(currentPose, introFrom);

  introStart = performance.now();
  introActive = true;
}

const initialParams = new URLSearchParams(window.location.search);
const initialWorkSlug = initialParams.get('work');
const initialFocusSlug = initialParams.get('focus');
const initialQuery = initialParams.get('q');

if (initialWorkSlug || initialFocusSlug || initialQuery || initialParams.get('view') === 'list') {
  dismissMobileScrollCue(false);
}

const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
Promise.all([fontsReady, initialTextureLoad]).then(() => {
  startIntro();
  if (
    initialFocusSlug &&
    !initialWorkSlug &&
    !initialQuery &&
    initialParams.get('view') !== 'list'
  ) {
    const focusWork = findArtworkBySlug(initialFocusSlug);
    const focusTargetSlot = focusWork
      ? hangings.slots.find((s) => s.artworkId === focusWork.id)
      : undefined;
    if (focusTargetSlot) {
      introActive = false;
      focusSlot(focusTargetSlot);
    }
  }
});
window.setTimeout(startIntro, 3500);

syncRoomThemeClasses();
updateExhibitionHud();
renderBag();
persistSaved();
renderCollectionPills();
renderFilterPills();

if (initialWorkSlug) {
  const found = findArtworkBySlug(initialWorkSlug);
  if (found) openArtworkPage(found.id, undefined, true);
} else if (initialParams.get('view') === 'list' || initialQuery) {
  if (initialQuery) {
    listSearch = initialQuery;
    listSearchInput.value = initialQuery;
  }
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

  const portrait = isPortraitSmall();

  if (introActive) {
    const t = clamp((now - introStart) / 1100, 0, 1);
    const ease = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
    const dest = sampleContinuousWalkPose(walkPath, targetWalkZ, portrait);
    currentPose.x = introFrom.x + (dest.x - introFrom.x) * ease;
    currentPose.y = introFrom.y + (dest.y - introFrom.y) * ease;
    currentPose.z = introFrom.z + (dest.z - introFrom.z) * ease;
    currentPose.yaw = introFrom.yaw + (dest.yaw - introFrom.yaw) * ease;
    currentPose.pitch = introFrom.pitch + (dest.pitch - introFrom.pitch) * ease;
    if (t >= 1) introActive = false;
  } else if (glide.active) {
    const t = clamp((now - glide.startTime) / glide.duration, 0, 1);
    const inv = 1 - t;
    const easeQuart = 1 - inv * inv * inv * inv;
    const easeQuad = 1 - inv * inv;
    const easeCubic = 1 - inv * inv * inv;

    currentPose.x = glide.from.x + (glide.to.x - glide.from.x) * easeQuart;
    currentPose.z = glide.from.z + (glide.to.z - glide.from.z) * easeQuart;
    currentPose.yaw = glide.from.yaw + (glide.to.yaw - glide.from.yaw) * easeQuad;
    currentPose.y = glide.from.y + (glide.to.y - glide.from.y) * easeCubic;
    currentPose.pitch = glide.from.pitch + (glide.to.pitch - glide.from.pitch) * easeCubic;

    if (t >= 1) glide.active = false;
  } else if (!focusedSlot) {
    const reduced = isReducedMotion();
    const followZ = reduced ? 1 : 1 - Math.exp(-dt / 0.46);
    currentWalkZ += (targetWalkZ - currentWalkZ) * followZ;

    const desired = sampleContinuousWalkPose(walkPath, currentWalkZ, portrait);

    const pFollow = reduced ? 1 : 1 - Math.exp(-dt / 0.25);
    parallaxX += (parallaxTargetX - parallaxX) * pFollow;
    parallaxY += (parallaxTargetY - parallaxY) * pFollow;
    const extraYaw = !isSmallScreen() && pointerInside && !reduced ? -parallaxX * 0.028 : 0;
    const extraPitch = !isSmallScreen() && pointerInside && !reduced ? -parallaxY * 0.014 : 0;

    const posFollow = reduced ? 1 : 1 - Math.exp(-dt / 0.16);
    const rotFollow = reduced ? 1 : 1 - Math.exp(-dt / 0.28);

    currentPose.x += (desired.x - currentPose.x) * posFollow;
    currentPose.y += (desired.y - currentPose.y) * posFollow;
    currentPose.z += (desired.z - currentPose.z) * posFollow;
    currentPose.yaw += (desired.yaw + extraYaw - currentPose.yaw) * rotFollow;
    currentPose.pitch += (desired.pitch + extraPitch - currentPose.pitch) * rotFollow;
  }

  applyHallCameraPose(camera, currentPose);
  spotlightRig.updateForCamera(currentPose.z, hangings.slots);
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
