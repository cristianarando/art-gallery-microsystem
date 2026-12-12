import {
  formatBrandDisplayName,
  isValidBrandAssetUrl,
  resolveBrandOgImage
} from '../lib/brand';
import { calculateArtworkPrice, escapeHtml } from '../lib/pricing';
import { renderBrandMarkInto, syncDocumentFavicon } from './brand-dom';
import type {
  Artwork,
  DashboardStats,
  Exhibition,
  ExhibitionSettings,
  ExhibitionStatus,
  Inquiry,
  InquiryStatus,
  Order,
  OrderStatus,
  PromoCode
} from '../types/gallery';

const toastEl = document.getElementById('admin-toast') as HTMLElement;
let toastTimer: number | null = null;
function showToast(msg: string): void {
  toastEl.textContent = msg;
  toastEl.classList.add('is-visible');
  if (toastTimer !== null) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastEl.classList.remove('is-visible');
    toastTimer = null;
  }, 2600);
}

function broadcastCatalogChange(): void {
  if (typeof BroadcastChannel !== 'undefined') {
    const ch = new BroadcastChannel('aurelia-catalog-sync');
    ch.postMessage({ type: 'catalog-updated', ts: Date.now() });
    ch.close();
  }
}

/* ============================================================================
   Login Form Handler (Unauthenticated View)
   ============================================================================ */
const loginForm = document.getElementById('admin-login-form') as HTMLFormElement | null;
if (loginForm) {
  const errEl = document.getElementById('login-error') as HTMLElement;
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    errEl.hidden = true;
    const fd = new FormData(loginForm);
    const rememberEl = document.getElementById('login-remember') as HTMLInputElement | null;
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: String(fd.get('email') || ''),
          password: String(fd.get('password') || ''),
          rememberMe: rememberEl ? rememberEl.checked : true
        })
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Authentication failed.');
      }
      window.location.reload();
    } catch (err) {
      errEl.textContent = err instanceof Error ? err.message : 'Unable to sign in.';
      errEl.hidden = false;
    }
  });
}

/* ============================================================================
   Authenticated Dashboard Controller
   ============================================================================ */
const stateScript = document.getElementById('admin-state');
if (stateScript?.textContent) {
  interface AdminStatePayload {
    email: string;
    isDefaultCredentials: boolean;
    artworks: Artwork[];
    exhibitions: Exhibition[];
    orders: Order[];
    inquiries: Inquiry[];
    exhibition: ExhibitionSettings;
    promoCodes: PromoCode[];
    stats: DashboardStats;
  }

  const state = JSON.parse(stateScript.textContent) as AdminStatePayload;

  const kpiTotal = document.getElementById('kpi-total') as HTMLElement;
  const kpiExhibitions = document.getElementById('kpi-exhibitions') as HTMLElement;
  const kpiFeatured = document.getElementById('kpi-featured') as HTMLElement;
  const kpiSale = document.getElementById('kpi-sale') as HTMLElement;
  const kpiLow = document.getElementById('kpi-low') as HTMLElement;
  const kpiOrders = document.getElementById('kpi-orders') as HTMLElement;
  const kpiInquiries = document.getElementById('kpi-inquiries') as HTMLElement;
  const tabInquiriesBadge = document.getElementById('tab-inquiries-badge') as HTMLElement;
  const kpiRev = document.getElementById('kpi-rev') as HTMLElement;

  const logoutBtn = document.getElementById('admin-logout-btn') as HTMLButtonElement;
  const artSearchInput = document.getElementById('admin-art-search') as HTMLInputElement;
  const artExFilterSelect = document.getElementById(
    'admin-art-exhibition-filter'
  ) as HTMLSelectElement;
  const artFilterSelect = document.getElementById('admin-art-filter') as HTMLSelectElement;
  const artworksTbody = document.getElementById('admin-artworks-tbody') as HTMLElement;
  const addArtworkBtn = document.getElementById('add-artwork-btn') as HTMLButtonElement;

  const exhibitionsTbody = document.getElementById('admin-exhibitions-tbody') as HTMLElement;
  const addExhibitionBtn = document.getElementById('add-exhibition-btn') as HTMLButtonElement;

  const ordersListEl = document.getElementById('admin-orders-list') as HTMLElement;
  const refreshOrdersBtn = document.getElementById('refresh-orders-btn') as HTMLButtonElement;
  const inquiriesListEl = document.getElementById('admin-inquiries-list') as HTMLElement;
  const refreshInquiriesBtn = document.getElementById('refresh-inquiries-btn') as HTMLButtonElement;

  const settingsForm = document.getElementById('settings-form') as HTMLFormElement;
  const adminBrandMarkSlot = document.getElementById('admin-brand-mark-slot') as HTMLElement | null;
  const adminBrandLogoText = document.getElementById('admin-brand-logo-text') as HTMLElement | null;
  const setBrandInput = document.getElementById('set-brand') as HTMLInputElement;
  const setLogoUrlInput = document.getElementById('set-logo-url') as HTMLInputElement;
  const setFaviconUrlInput = document.getElementById('set-favicon-url') as HTMLInputElement;
  const setOgUrlInput = document.getElementById('set-og-url') as HTMLInputElement;
  const previewBrandLogo = document.getElementById('preview-brand-logo') as HTMLElement;
  const previewBrandFavicon = document.getElementById('preview-brand-favicon') as HTMLElement;
  const previewBrandOg = document.getElementById('preview-brand-og') as HTMLElement;
  const promoCodesEditor = document.getElementById('promo-codes-editor') as HTMLElement;
  const addPromoCodeBtn = document.getElementById('add-promo-code-btn') as HTMLButtonElement;
  const passwordForm = document.getElementById('password-form') as HTMLFormElement;
  const pwError = document.getElementById('pw-error') as HTMLElement;

  // Artwork editor DOM
  const artworkModal = document.getElementById('artwork-modal') as HTMLElement;
  const artworkModalTitle = document.getElementById('artwork-modal-title') as HTMLElement;
  const artworkModalClose = document.getElementById('artwork-modal-close') as HTMLButtonElement;
  const edCancelBtn = document.getElementById('ed-cancel-btn') as HTMLButtonElement;
  const edForm = document.getElementById('artwork-editor-form') as HTMLFormElement;
  const edId = document.getElementById('ed-id') as HTMLInputElement;
  const edExhibition = document.getElementById('ed-exhibition') as HTMLSelectElement;
  const edType = document.getElementById('ed-type') as HTMLSelectElement;
  const edOrigDimsWrap = document.getElementById('ed-orig-dims-wrap') as HTMLElement;
  const edOrigDims = document.getElementById('ed-orig-dims') as HTMLInputElement;
  const edPreview = document.getElementById('ed-preview') as HTMLImageElement;
  const edImageUrl = document.getElementById('ed-image-url') as HTMLInputElement;
  const edFileInput = document.getElementById('ed-file-input') as HTMLInputElement;
  const uploadZone = document.getElementById('upload-zone') as HTMLElement;
  const edTitle = document.getElementById('ed-title') as HTMLInputElement;
  const edArtist = document.getElementById('ed-artist') as HTMLInputElement;
  const edYear = document.getElementById('ed-year') as HTMLInputElement;
  const edMedium = document.getElementById('ed-medium') as HTMLInputElement;
  const edPrice = document.getElementById('ed-price') as HTMLInputElement;
  const edDiscount = document.getElementById('ed-discount') as HTMLInputElement;
  const edBadge = document.getElementById('ed-badge') as HTMLInputElement;
  const edStock = document.getElementById('ed-stock') as HTMLInputElement;
  const edStatus = document.getElementById('ed-status') as HTMLSelectElement;
  const edFeatured = document.getElementById('ed-featured') as HTMLInputElement;
  const edVisible = document.getElementById('ed-visible') as HTMLInputElement;
  const edDesc = document.getElementById('ed-desc') as HTMLTextAreaElement;
  const edBio = document.getElementById('ed-bio') as HTMLTextAreaElement;
  const edProv = document.getElementById('ed-prov') as HTMLTextAreaElement;
  const edError = document.getElementById('ed-error') as HTMLElement;

  // Exhibition editor DOM
  const exModal = document.getElementById('exhibition-modal') as HTMLElement;
  const exModalTitle = document.getElementById('ex-modal-title') as HTMLElement;
  const exModalClose = document.getElementById('ex-modal-close') as HTMLButtonElement;
  const exCancelBtn = document.getElementById('ex-cancel-btn') as HTMLButtonElement;
  const exForm = document.getElementById('exhibition-editor-form') as HTMLFormElement;
  const exId = document.getElementById('ex-id') as HTMLInputElement;
  const exPreview = document.getElementById('ex-preview') as HTMLImageElement;
  const exFileInput = document.getElementById('ex-file-input') as HTMLInputElement;
  const exUploadZone = document.getElementById('ex-upload-zone') as HTMLElement;
  const exCoverUrl = document.getElementById('ex-cover-url') as HTMLInputElement;
  const exTitle = document.getElementById('ex-title') as HTMLInputElement;
  const exSeason = document.getElementById('ex-season') as HTMLInputElement;
  const exStatus = document.getElementById('ex-status') as HTMLSelectElement;
  const exPrimary = document.getElementById('ex-primary') as HTMLInputElement;
  const exKicker = document.getElementById('ex-kicker') as HTMLInputElement;
  const exCta = document.getElementById('ex-cta') as HTMLInputElement;
  const exDesc = document.getElementById('ex-desc') as HTMLTextAreaElement;
  const exError = document.getElementById('ex-error') as HTMLElement;

  function updateKPIs(): void {
    kpiTotal.textContent = String(state.artworks.length);
    kpiExhibitions.textContent = String(state.exhibitions.length);
    kpiFeatured.textContent = String(state.artworks.filter((a) => a.featured).length);
    kpiSale.textContent = String(state.artworks.filter((a) => a.discountPercent > 0).length);
    kpiLow.textContent = String(state.artworks.filter((a) => a.editionStock <= 5).length);
    kpiOrders.textContent = String(state.orders.length);
    const openInqCount = state.inquiries.filter((i) => i.status === 'new').length;
    kpiInquiries.textContent = String(openInqCount);
    tabInquiriesBadge.textContent = String(openInqCount);
    const rev = state.orders
      .filter((o) => o.status !== 'cancelled')
      .reduce((s, o) => s + o.totalUsd, 0);
    kpiRev.textContent = `$${rev.toFixed(2)}`;
  }

  function syncExhibitionSelectOptions(): void {
    const currentFilterVal = artExFilterSelect.value;
    artExFilterSelect.innerHTML = [
      '<option value="all">All Exhibitions</option>',
      ...state.exhibitions.map(
        (ex) =>
          `<option value="${ex.id}">${escapeHtml(ex.title)} (${escapeHtml(ex.status)})</option>`
      )
    ].join('');
    if (
      currentFilterVal === 'all' ||
      state.exhibitions.some((e) => String(e.id) === currentFilterVal)
    ) {
      artExFilterSelect.value = currentFilterVal;
    }

    edExhibition.innerHTML = state.exhibitions
      .map(
        (ex) =>
          `<option value="${ex.id}">${escapeHtml(ex.title)} — ${escapeHtml(ex.status)}</option>`
      )
      .join('');
  }

  /* Tabs */
  function activateTab(target: string): void {
    document.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach((b) => {
      const active = b.dataset.tab === target;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('.tab-panel').forEach((p) => {
      p.classList.toggle('is-active', p.id === `tab-${target}`);
    });
  }

  document.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab || 'artworks';
      activateTab(target);
    });
  });

  logoutBtn.addEventListener('click', async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.reload();
  });

  /* Shared Image Upload Helper */
  async function uploadImageFile(file: File): Promise<string> {
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch('/api/upload', { method: 'POST', body: fd });
    const data = (await res.json()) as { url?: string; error?: string };
    if (!res.ok || !data.url) {
      throw new Error(data.error || 'Upload failed.');
    }
    return data.url;
  }

  /* Artworks Table */
  function renderArtworksTable(): void {
    const q = artSearchInput.value.trim().toLowerCase();
    const exFilter = artExFilterSelect.value;
    const filter = artFilterSelect.value;

    const filtered = state.artworks.filter((w) => {
      if (exFilter !== 'all' && String(w.exhibitionId ?? '') !== exFilter) return false;
      if (filter === 'featured' && !w.featured) return false;
      if (filter === 'original' && w.artworkType !== 'original') return false;
      if (filter === 'sale' && w.discountPercent <= 0) return false;
      if (filter === 'low' && w.editionStock > 5) return false;
      if (filter === 'hidden' && w.visible) return false;
      if (q) {
        const hay = `${w.title} ${w.artist} ${w.medium} ${w.exhibitionTitle || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      artworksTbody.innerHTML =
        '<tr><td colspan="8" class="mono" style="text-align:center;padding:28px;color:var(--ink-60)">No artworks match your filter.</td></tr>';
      return;
    }

    artworksTbody.innerHTML = filtered
      .map((w, idx) => {
        const priced = calculateArtworkPrice(w, {});
        const typeLabel = w.artworkType === 'original' ? 'Original 1/1' : 'Archival Print';
        return `
          <tr>
            <td class="cell-order" data-label="Order">
              <div style="display:flex;align-items:center;gap:6px">
                <button type="button" class="btn btn--sm" data-move-up="${w.id}" ${idx === 0 ? 'disabled' : ''} aria-label="Move up">↑</button>
                <button type="button" class="btn btn--sm" data-move-down="${w.id}" ${idx === filtered.length - 1 ? 'disabled' : ''} aria-label="Move down">↓</button>
              </div>
            </td>
            <td class="cell-artwork" data-label="Artwork">
              <div style="display:flex;align-items:center;gap:12px">
                <img class="art-thumb" src="${escapeHtml(w.imageUrl)}" alt="${escapeHtml(w.title)}" />
                <div style="min-width:0">
                  <div class="art-cell-title">${escapeHtml(w.title)}</div>
                  <div class="art-cell-sub">${escapeHtml(w.artist)} · ${w.year} · ${escapeHtml(w.medium)}</div>
                </div>
              </div>
            </td>
            <td class="cell-collection mono" data-label="Collection">
              <div>${escapeHtml(w.exhibitionTitle || 'Unassigned')}</div>
              <div style="margin-top:4px">
                <span class="pill ${w.artworkType === 'original' ? 'pill--featured' : ''}">${typeLabel}</span>
              </div>
            </td>
            <td class="cell-price mono" data-label="Price & Promo">
              <div>$${priced.unitPriceUsd.toFixed(2)} ${
                priced.hasDiscount
                  ? `<span class="pill pill--sale">-${w.discountPercent}%</span>`
                  : ''
              }</div>
              ${w.promoBadge ? `<div style="margin-top:4px"><span class="pill">${escapeHtml(w.promoBadge)}</span></div>` : ''}
            </td>
            <td class="cell-stock mono" data-label="Stock">
              <span class="pill ${w.editionStock <= 5 ? 'pill--warn' : 'pill--ok'}">
                ${w.editionStock} left (${escapeHtml(w.status)})
              </span>
            </td>
            <td class="cell-promote" data-label="Promotion">
              <button
                type="button"
                class="btn btn--sm ${w.featured ? 'btn--chip-on' : ''}"
                data-toggle-featured="${w.id}"
              >
                ${w.featured ? '★ Promoted' : 'Promote'}
              </button>
            </td>
            <td class="cell-visible" data-label="Visibility">
              <button
                type="button"
                class="btn btn--sm ${w.visible ? 'btn--chip-on' : ''}"
                data-toggle-visible="${w.id}"
              >
                ${w.visible ? 'Visible' : 'Hidden'}
              </button>
            </td>
            <td class="cell-actions" data-label="Actions">
              <div class="actions-cell">
                <button type="button" class="btn btn--sm" data-edit-art="${w.id}">Edit</button>
                <button type="button" class="btn btn--sm btn--danger" data-del-art="${w.id}">Delete</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  artSearchInput.addEventListener('input', renderArtworksTable);
  artExFilterSelect.addEventListener('change', renderArtworksTable);
  artFilterSelect.addEventListener('change', renderArtworksTable);

  async function refreshAllCatalogData(): Promise<void> {
    const [artRes, exRes] = await Promise.all([fetch('/api/artworks'), fetch('/api/exhibitions')]);
    if (artRes.ok) {
      const d = (await artRes.json()) as { artworks: Artwork[] };
      state.artworks = d.artworks;
    }
    if (exRes.ok) {
      const d = (await exRes.json()) as { exhibitions: Exhibition[] };
      state.exhibitions = d.exhibitions;
    }
    syncExhibitionSelectOptions();
    renderArtworksTable();
    renderExhibitionsTable();
    updateKPIs();
    broadcastCatalogChange();
  }

  artworksTbody.addEventListener('click', async (e) => {
    const t = e.target as HTMLElement;
    const featBtn = t.closest<HTMLElement>('[data-toggle-featured]');
    const visBtn = t.closest<HTMLElement>('[data-toggle-visible]');
    const editBtn = t.closest<HTMLElement>('[data-edit-art]');
    const delBtn = t.closest<HTMLElement>('[data-del-art]');
    const upBtn = t.closest<HTMLElement>('[data-move-up]');
    const downBtn = t.closest<HTMLElement>('[data-move-down]');

    if (featBtn) {
      const id = Number(featBtn.dataset.toggleFeatured);
      const art = state.artworks.find((a) => a.id === id);
      if (!art) return;
      await fetch(`/api/artworks/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          featured: !art.featured,
          promoBadge: !art.featured && !art.promoBadge ? 'FEATURED' : art.promoBadge
        })
      });
      await refreshAllCatalogData();
      showToast(!art.featured ? `Promoted "${art.title}"` : `Unpromoted "${art.title}"`);
    } else if (visBtn) {
      const id = Number(visBtn.dataset.toggleVisible);
      const art = state.artworks.find((a) => a.id === id);
      if (!art) return;
      await fetch(`/api/artworks/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visible: !art.visible })
      });
      await refreshAllCatalogData();
      showToast(!art.visible ? `"${art.title}" is now visible` : `"${art.title}" hidden`);
    } else if (editBtn) {
      const id = Number(editBtn.dataset.editArt);
      const art = state.artworks.find((a) => a.id === id);
      if (art) openArtworkEditor(art);
    } else if (delBtn) {
      const id = Number(delBtn.dataset.delArt);
      const art = state.artworks.find((a) => a.id === id);
      if (!art) return;
      if (!window.confirm(`Delete "${art.title}" permanently from SQLite?`)) return;
      const res = await fetch(`/api/artworks/${id}`, { method: 'DELETE' });
      if (res.ok) {
        await refreshAllCatalogData();
        showToast(`Deleted "${art.title}"`);
      }
    } else if (upBtn || downBtn) {
      const id = Number(upBtn ? upBtn.dataset.moveUp : downBtn?.dataset.moveDown);
      const idx = state.artworks.findIndex((a) => a.id === id);
      const swapIdx = upBtn ? idx - 1 : idx + 1;
      if (idx === -1 || swapIdx < 0 || swapIdx >= state.artworks.length) return;
      const current = state.artworks[idx];
      const target = state.artworks[swapIdx];
      await Promise.all([
        fetch(`/api/artworks/${current.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ displayOrder: target.displayOrder })
        }),
        fetch(`/api/artworks/${target.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ displayOrder: current.displayOrder })
        })
      ]);
      await refreshAllCatalogData();
      showToast('Gallery display order updated');
    }
  });

  /* Artwork Editor Modal */
  function syncArtworkTypeFields(isNew = false): void {
    const isOrig = edType.value === 'original';
    edOrigDimsWrap.hidden = !isOrig;
    if (isOrig && isNew) {
      edStock.value = '1';
      edStatus.value = 'limited';
      if (!edBadge.value) edBadge.value = 'ORIGINAL 1/1';
    }
  }

  edType.addEventListener('change', () => syncArtworkTypeFields(!edId.value));

  function openArtworkEditor(art?: Artwork): void {
    edError.hidden = true;
    artworkModalTitle.textContent = art ? `EDIT: ${art.title}` : 'ADD NEW ARTWORK';
    edId.value = art ? String(art.id) : '';
    const primaryEx = state.exhibitions.find((e) => e.isPrimary) || state.exhibitions[0];
    edExhibition.value = String(art?.exhibitionId ?? primaryEx?.id ?? '');
    edType.value = art?.artworkType ?? 'print';
    edOrigDims.value = art?.originalDimensions ?? '';
    edTitle.value = art?.title ?? '';
    edArtist.value = art?.artist ?? '';
    edYear.value = String(art?.year ?? new Date().getFullYear());
    edMedium.value = art?.medium ?? 'Oil on Canvas';
    edPrice.value = String(art?.price ?? 60);
    edDiscount.value = String(art?.discountPercent ?? 0);
    edBadge.value = art?.promoBadge ?? '';
    edStock.value = String(art?.editionStock ?? 15);
    edStatus.value = art?.status ?? 'available';
    edFeatured.checked = art?.featured ?? false;
    edVisible.checked = art ? art.visible : true;
    edDesc.value = art?.description ?? '';
    edBio.value = art?.artistBio ?? '';
    edProv.value = art?.provenance ?? '';
    edImageUrl.value = art?.imageUrl ?? '';
    edPreview.src =
      art?.imageUrl ||
      'https://images.unsplash.com/photo-1578301978693-85fa9c0320b9?auto=format&fit=crop&w=400&q=70';

    syncArtworkTypeFields(false);
    const bodyEl = artworkModal.querySelector<HTMLElement>('.modal-body');
    if (bodyEl) bodyEl.scrollTop = 0;
    artworkModal.classList.add('is-open');
    artworkModal.setAttribute('aria-hidden', 'false');
  }

  function closeArtworkEditor(): void {
    artworkModal.classList.remove('is-open');
    artworkModal.setAttribute('aria-hidden', 'true');
  }

  addArtworkBtn.addEventListener('click', () => openArtworkEditor());
  artworkModalClose.addEventListener('click', closeArtworkEditor);
  edCancelBtn.addEventListener('click', closeArtworkEditor);
  artworkModal.addEventListener('click', (e) => {
    if (e.target === artworkModal) closeArtworkEditor();
  });

  edImageUrl.addEventListener('input', () => {
    if (edImageUrl.value.trim()) edPreview.src = edImageUrl.value.trim();
  });

  async function handleArtworkUpload(file: File): Promise<void> {
    edError.hidden = true;
    try {
      const url = await uploadImageFile(file);
      edImageUrl.value = url;
      edPreview.src = url;
      showToast('Artwork image uploaded to local storage');
    } catch (err) {
      edError.textContent = err instanceof Error ? err.message : 'Upload failed.';
      edError.hidden = false;
    }
  }

  uploadZone.addEventListener('click', () => edFileInput.click());
  edFileInput.addEventListener('change', () => {
    if (edFileInput.files?.[0]) void handleArtworkUpload(edFileInput.files[0]);
  });
  uploadZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadZone.classList.add('is-dragover');
  });
  uploadZone.addEventListener('dragleave', () => uploadZone.classList.remove('is-dragover'));
  uploadZone.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadZone.classList.remove('is-dragover');
    if (e.dataTransfer?.files?.[0]) void handleArtworkUpload(e.dataTransfer.files[0]);
  });

  edForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    edError.hidden = true;

    const payload = {
      exhibitionId: edExhibition.value ? Number(edExhibition.value) : null,
      artworkType: edType.value,
      originalDimensions: edOrigDims.value.trim(),
      title: edTitle.value.trim(),
      artist: edArtist.value.trim(),
      year: Number(edYear.value),
      medium: edMedium.value.trim(),
      price: Number(edPrice.value),
      discountPercent: Number(edDiscount.value),
      promoBadge: edBadge.value.trim(),
      editionStock: Number(edStock.value),
      status: edStatus.value,
      featured: edFeatured.checked,
      visible: edVisible.checked,
      imageUrl: edImageUrl.value.trim(),
      description: edDesc.value.trim(),
      artistBio: edBio.value.trim(),
      provenance: edProv.value.trim()
    };

    const existingId = Number(edId.value);
    const url = existingId ? `/api/artworks/${existingId}` : '/api/artworks';
    const method = existingId ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = (await res.json()) as { artwork?: Artwork; error?: string };
      if (!res.ok || !data.artwork) {
        throw new Error(data.error || 'Could not save artwork.');
      }
      closeArtworkEditor();
      await refreshAllCatalogData();
      showToast(existingId ? `Updated "${data.artwork.title}"` : `Added "${data.artwork.title}"`);
    } catch (err) {
      edError.textContent = err instanceof Error ? err.message : 'Save failed.';
      edError.hidden = false;
    }
  });

  /* Exhibitions & Seasons Tab */
  function renderExhibitionsTable(): void {
    exhibitionsTbody.innerHTML = state.exhibitions
      .map((ex) => {
        const cover =
          ex.coverImage ||
          'https://images.unsplash.com/photo-1578301978693-85fa9c0320b9?auto=format&fit=crop&w=400&q=70';
        const statusCls =
          ex.status === 'current'
            ? 'pill--ok'
            : ex.status === 'past'
              ? ''
              : ex.status === 'upcoming'
                ? 'pill--featured'
                : 'pill--warn';
        return `
          <tr>
            <td class="cell-cover" data-label="Cover">
              <img class="art-thumb" src="${escapeHtml(cover)}" alt="${escapeHtml(ex.title)}" />
            </td>
            <td class="cell-ex-info" data-label="Exhibition">
              <div class="art-cell-title">${escapeHtml(ex.title)}</div>
              <div class="art-cell-sub">${escapeHtml(ex.season || ex.slug)}</div>
            </td>
            <td class="cell-ex-status mono" data-label="Status">
              <span class="pill ${statusCls}">${escapeHtml(ex.status.toUpperCase())}</span>
            </td>
            <td class="cell-ex-works mono" data-label="Works">
              ${ex.artworkCount ?? 0} total (${ex.availableCount ?? 0} avail · ${ex.soldCount ?? 0} sold)
            </td>
            <td class="cell-ex-primary" data-label="Default 3D Hall">
              <button
                type="button"
                class="btn btn--sm ${ex.isPrimary ? 'btn--chip-on' : ''}"
                data-set-primary-ex="${ex.id}"
                ${ex.status === 'draft' ? 'disabled' : ''}
              >
                ${ex.isPrimary ? '★ Primary 3D' : 'Set Primary'}
              </button>
            </td>
            <td class="cell-actions" data-label="Actions">
              <div class="actions-cell">
                <button type="button" class="btn btn--sm" data-edit-ex="${ex.id}">Edit</button>
                <button
                  type="button"
                  class="btn btn--sm btn--danger"
                  data-del-ex="${ex.id}"
                  ${state.exhibitions.length <= 1 ? 'disabled' : ''}
                >
                  Delete
                </button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function openExhibitionEditor(ex?: Exhibition): void {
    exError.hidden = true;
    exModalTitle.textContent = ex ? `EDIT: ${ex.title}` : 'ADD EXHIBITION / SEASON';
    exId.value = ex ? String(ex.id) : '';
    exTitle.value = ex?.title ?? '';
    exSeason.value = ex?.season ?? '';
    exStatus.value = ex?.status ?? 'current';
    exPrimary.checked = ex?.isPrimary ?? false;
    exKicker.value = ex?.kicker ?? 'YOU ARE WALKING PAST';
    exCta.value = ex?.cta ?? 'ENTER THE COLLECTION →';
    exDesc.value = ex?.description ?? '';
    exCoverUrl.value = ex?.coverImage ?? '';
    exPreview.src =
      ex?.coverImage ||
      'https://images.unsplash.com/photo-1578301978693-85fa9c0320b9?auto=format&fit=crop&w=400&q=70';

    const bodyEl = exModal.querySelector<HTMLElement>('.modal-body');
    if (bodyEl) bodyEl.scrollTop = 0;
    exModal.classList.add('is-open');
    exModal.setAttribute('aria-hidden', 'false');
  }

  function closeExhibitionEditor(): void {
    exModal.classList.remove('is-open');
    exModal.setAttribute('aria-hidden', 'true');
  }

  addExhibitionBtn.addEventListener('click', () => openExhibitionEditor());
  exModalClose.addEventListener('click', closeExhibitionEditor);
  exCancelBtn.addEventListener('click', closeExhibitionEditor);
  exModal.addEventListener('click', (e) => {
    if (e.target === exModal) closeExhibitionEditor();
  });

  exCoverUrl.addEventListener('input', () => {
    if (exCoverUrl.value.trim()) exPreview.src = exCoverUrl.value.trim();
  });

  async function handleExUpload(file: File): Promise<void> {
    exError.hidden = true;
    try {
      const url = await uploadImageFile(file);
      exCoverUrl.value = url;
      exPreview.src = url;
      showToast('Exhibition cover uploaded');
    } catch (err) {
      exError.textContent = err instanceof Error ? err.message : 'Upload failed.';
      exError.hidden = false;
    }
  }

  exUploadZone.addEventListener('click', () => exFileInput.click());
  exFileInput.addEventListener('change', () => {
    if (exFileInput.files?.[0]) void handleExUpload(exFileInput.files[0]);
  });
  exUploadZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    exUploadZone.classList.add('is-dragover');
  });
  exUploadZone.addEventListener('dragleave', () => exUploadZone.classList.remove('is-dragover'));
  exUploadZone.addEventListener('drop', (e) => {
    e.preventDefault();
    exUploadZone.classList.remove('is-dragover');
    if (e.dataTransfer?.files?.[0]) void handleExUpload(e.dataTransfer.files[0]);
  });

  exhibitionsTbody.addEventListener('click', async (e) => {
    const t = e.target as HTMLElement;
    const primBtn = t.closest<HTMLElement>('[data-set-primary-ex]');
    const editBtn = t.closest<HTMLElement>('[data-edit-ex]');
    const delBtn = t.closest<HTMLElement>('[data-del-ex]');

    if (primBtn) {
      const id = Number(primBtn.dataset.setPrimaryEx);
      const ex = state.exhibitions.find((x) => x.id === id);
      if (!ex) return;
      await fetch(`/api/exhibitions/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPrimary: true, status: ex.status === 'draft' ? 'current' : ex.status })
      });
      await refreshAllCatalogData();
      showToast(`"${ex.title}" is now the Primary 3D Exhibition`);
    } else if (editBtn) {
      const id = Number(editBtn.dataset.editEx);
      const ex = state.exhibitions.find((x) => x.id === id);
      if (ex) openExhibitionEditor(ex);
    } else if (delBtn) {
      const id = Number(delBtn.dataset.delEx);
      const ex = state.exhibitions.find((x) => x.id === id);
      if (!ex) return;
      if (
        !window.confirm(
          `Delete "${ex.title}"? Its artworks will automatically reassign to another exhibition.`
        )
      ) {
        return;
      }
      const res = await fetch(`/api/exhibitions/${id}`, { method: 'DELETE' });
      if (res.ok) {
        await refreshAllCatalogData();
        showToast(`Deleted "${ex.title}"`);
      } else {
        const d = (await res.json()) as { error?: string };
        showToast(d.error || 'Could not delete exhibition');
      }
    }
  });

  exForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    exError.hidden = true;
    const existingId = Number(exId.value);
    const url = existingId ? `/api/exhibitions/${existingId}` : '/api/exhibitions';
    const method = existingId ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: exTitle.value.trim(),
          season: exSeason.value.trim(),
          status: exStatus.value as ExhibitionStatus,
          isPrimary: exPrimary.checked,
          kicker: exKicker.value.trim(),
          cta: exCta.value.trim(),
          description: exDesc.value.trim(),
          coverImage: exCoverUrl.value.trim()
        })
      });
      const data = (await res.json()) as { exhibition?: Exhibition; error?: string };
      if (!res.ok || !data.exhibition) {
        throw new Error(data.error || 'Could not save exhibition.');
      }
      closeExhibitionEditor();
      await refreshAllCatalogData();
      showToast(
        existingId ? `Updated "${data.exhibition.title}"` : `Created "${data.exhibition.title}"`
      );
    } catch (err) {
      exError.textContent = err instanceof Error ? err.message : 'Save failed.';
      exError.hidden = false;
    }
  });

  /* Orders Tab */
  function renderOrdersList(): void {
    if (state.orders.length === 0) {
      ordersListEl.innerHTML =
        '<div class="order-card mono" style="text-align:center;color:var(--ink-60)">No collector orders recorded yet.</div>';
      return;
    }

    ordersListEl.innerHTML = state.orders
      .map((order) => {
        const brandDisplay = formatBrandDisplayName(state.exhibition.brand);
        const phoneDigits = (order.customerPhone || '').replace(/\D/g, '');
        const waReply = phoneDigits
          ? `https://wa.me/${phoneDigits}?text=${encodeURIComponent(
              `Hello ${order.customerName}, regarding your ${brandDisplay} order #${order.orderNumber}...`
            )}`
          : '';
        return `
          <article class="order-card">
            <div class="order-card__head">
              <div>
                <strong class="mono" style="font-size:14px">#${escapeHtml(order.orderNumber)}</strong>
                <span class="pill" style="margin-left:8px">${escapeHtml(order.channel.toUpperCase())}</span>
                <span class="mono" style="margin-left:8px;color:var(--ink-60)">${escapeHtml(order.createdAt)}</span>
              </div>
              <div style="display:flex;align-items:center;gap:10px">
                <strong class="mono">$${order.totalUsd.toFixed(2)} USD</strong>
                <select class="select input--mono" data-order-status="${order.id}" aria-label="Order status">
                  ${(['pending', 'confirmed', 'shipped', 'cancelled'] as OrderStatus[])
                    .map(
                      (st) =>
                        `<option value="${st}" ${order.status === st ? 'selected' : ''}>${st.toUpperCase()}</option>`
                    )
                    .join('')}
                </select>
                ${
                  waReply
                    ? `<a href="${escapeHtml(waReply)}" target="_blank" rel="noopener" class="btn btn--sm">WhatsApp Client ↗</a>`
                    : ''
                }
              </div>
            </div>
            <div class="order-card__body">
              <div class="mono" style="font-size:12px;line-height:1.55">
                <div><strong>${escapeHtml(order.customerName)}</strong> · ${escapeHtml(order.customerEmail)}</div>
                ${order.customerPhone ? `<div>Tel: ${escapeHtml(order.customerPhone)}</div>` : ''}
                <div>${escapeHtml(order.shippingAddress)}, ${escapeHtml(order.shippingCity)}, ${escapeHtml(order.shippingCountry)}</div>
                ${order.promoCode ? `<div>Promo: <strong>${escapeHtml(order.promoCode)}</strong> (-$${order.discountUsd.toFixed(2)})</div>` : ''}
                ${order.notes ? `<div>Note: ${escapeHtml(order.notes)}</div>` : ''}
              </div>
              <div class="order-items">
                ${order.items
                  .map(
                    (it) =>
                      `<div>${it.qty}× <strong>${escapeHtml(it.titleSnapshot)}</strong> (${escapeHtml(it.paper)} · ${escapeHtml(it.size)} · ${escapeHtml(it.signature)} · ${escapeHtml(it.frame)}) — $${it.lineTotalUsd.toFixed(2)}</div>`
                  )
                  .join('')}
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  async function refreshOrders(): Promise<void> {
    const res = await fetch('/api/orders');
    if (res.ok) {
      const data = (await res.json()) as { orders: Order[] };
      state.orders = data.orders;
      renderOrdersList();
      updateKPIs();
    }
  }

  refreshOrdersBtn.addEventListener('click', () => void refreshOrders());

  ordersListEl.addEventListener('change', async (e) => {
    const sel = (e.target as HTMLElement).closest<HTMLSelectElement>('[data-order-status]');
    if (!sel) return;
    const orderId = Number(sel.dataset.orderStatus);
    const status = sel.value as OrderStatus;
    const res = await fetch(`/api/orders/${orderId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    });
    if (res.ok) {
      await Promise.all([refreshOrders(), refreshAllCatalogData()]);
      showToast(`Order status updated to ${status.toUpperCase()}`);
    } else {
      const err = (await res.json()) as { error?: string };
      showToast(err.error || 'Could not update order');
      await refreshOrders();
    }
  });

  /* Inquiries & Collector Leads Tab */
  function renderInquiriesList(): void {
    if (state.inquiries.length === 0) {
      inquiriesListEl.innerHTML =
        '<div class="order-card mono" style="text-align:center;color:var(--ink-60)">No Private Advisory or Collected Work inquiries logged yet.</div>';
      return;
    }

    inquiriesListEl.innerHTML = state.inquiries
      .map((inq) => {
        const brandDisplay = formatBrandDisplayName(state.exhibition.brand);
        const typeLabel =
          inq.type === 'similar_work' ? 'COLLECTED WORK LEAD' : 'PRIVATE ART ADVISORY';
        const statusCls =
          inq.status === 'new' ? 'pill--featured' : inq.status === 'contacted' ? 'pill--ok' : '';
        const phoneDigits = (inq.customerPhone || '').replace(/\D/g, '');
        const waReply = phoneDigits
          ? `https://wa.me/${phoneDigits}?text=${encodeURIComponent(
              `Hello ${inq.customerName}, thank you for contacting ${brandDisplay} Curatorial Desk (#${inq.inquiryNumber}).`
            )}`
          : '';
        return `
          <article class="order-card">
            <div class="order-card__head">
              <div>
                <strong class="mono" style="font-size:14px">#${escapeHtml(inq.inquiryNumber)}</strong>
                <span class="pill ${statusCls}" style="margin-left:8px">${typeLabel}</span>
                <span class="pill" style="margin-left:6px">${escapeHtml(inq.channel.toUpperCase())}</span>
                <span class="mono" style="margin-left:8px;color:var(--ink-60)">${escapeHtml(inq.createdAt)}</span>
              </div>
              <div style="display:flex;align-items:center;gap:10px">
                <select class="select input--mono" data-inquiry-status="${inq.id}" aria-label="Inquiry status">
                  ${(['new', 'contacted', 'closed'] as InquiryStatus[])
                    .map(
                      (st) =>
                        `<option value="${st}" ${inq.status === st ? 'selected' : ''}>${st.toUpperCase()}</option>`
                    )
                    .join('')}
                </select>
                ${
                  waReply
                    ? `<a href="${escapeHtml(waReply)}" target="_blank" rel="noopener" class="btn btn--sm">WhatsApp ↗</a>`
                    : ''
                }
                <a href="mailto:${escapeHtml(inq.customerEmail)}?subject=${encodeURIComponent(`Re: ${state.exhibition.brand} Inquiry #${inq.inquiryNumber}`)}" class="btn btn--sm">Email ↗</a>
              </div>
            </div>
            <div class="order-card__body">
              <div class="mono" style="font-size:12px;line-height:1.55">
                <div><strong>${escapeHtml(inq.customerName)}</strong> · ${escapeHtml(inq.customerEmail)}</div>
                ${inq.customerPhone ? `<div>Tel: ${escapeHtml(inq.customerPhone)}</div>` : ''}
                ${inq.artworkTitle ? `<div>Referenced Work: <strong>${escapeHtml(inq.artworkTitle)}</strong></div>` : ''}
                ${inq.roomContext ? `<div>Space / Context: ${escapeHtml(inq.roomContext)}</div>` : ''}
                ${inq.budgetRange ? `<div>Target Budget: ${escapeHtml(inq.budgetRange)}</div>` : ''}
              </div>
              <div style="font-size:13.5px;line-height:1.5;color:var(--ink-60)">
                ${inq.message ? escapeHtml(inq.message) : '<em>No additional notes provided.</em>'}
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  async function refreshInquiries(): Promise<void> {
    const res = await fetch('/api/inquiries');
    if (res.ok) {
      const data = (await res.json()) as { inquiries: Inquiry[] };
      state.inquiries = data.inquiries;
      renderInquiriesList();
      updateKPIs();
    }
  }

  refreshInquiriesBtn.addEventListener('click', () => void refreshInquiries());

  inquiriesListEl.addEventListener('change', async (e) => {
    const sel = (e.target as HTMLElement).closest<HTMLSelectElement>('[data-inquiry-status]');
    if (!sel) return;
    const inquiryId = Number(sel.dataset.inquiryStatus);
    const status = sel.value as InquiryStatus;
    const res = await fetch(`/api/inquiries/${inquiryId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    });
    if (res.ok) {
      await refreshInquiries();
      showToast(`Inquiry marked ${status.toUpperCase()}`);
    } else {
      showToast('Could not update inquiry');
      await refreshInquiries();
    }
  });

  /* Settings & Promo Codes */
  function renderPromoCodesEditor(): void {
    promoCodesEditor.innerHTML = state.promoCodes
      .map(
        (p, idx) => `
      <div class="promo-code-row" data-promo-idx="${idx}">
        <input class="input input--mono" data-promo-code value="${escapeHtml(p.code)}" placeholder="CODE" />
        <input class="input input--mono" data-promo-pct type="number" min="1" max="90" value="${p.discountPercent}" />
        <input class="input input--mono" data-promo-label value="${escapeHtml(p.label)}" placeholder="Label" />
        <label class="check-row"><input type="checkbox" data-promo-active ${p.active ? 'checked' : ''} /> Active</label>
        <button type="button" class="btn btn--sm btn--danger" data-promo-del="${idx}">×</button>
      </div>
    `
      )
      .join('');
  }

  function renderBrandAssetsPreview(): void {
    const brandVal = setBrandInput.value.trim() || state.exhibition.brand;
    renderBrandMarkInto(previewBrandLogo, brandVal, setLogoUrlInput.value);
    renderBrandMarkInto(previewBrandFavicon, brandVal, setFaviconUrlInput.value);

    const primaryCover =
      state.exhibitions.find((e) => e.isPrimary)?.coverImage || state.artworks[0]?.imageUrl || '';
    const rawOg = setOgUrlInput.value.trim();
    const safeOg = isValidBrandAssetUrl(rawOg) ? rawOg : '';
    const resolvedOg = resolveBrandOgImage({ brand: brandVal, ogImageUrl: safeOg }, primaryCover);
    const ogImg = document.createElement('img');
    ogImg.src = resolvedOg.url;
    ogImg.alt = 'Social OG card preview';
    ogImg.decoding = 'async';
    previewBrandOg.replaceChildren(ogImg);
  }

  function hydrateSettingsForm(): void {
    const ex = state.exhibition;
    setBrandInput.value = ex.brand;
    setLogoUrlInput.value = ex.logoUrl || '';
    setFaviconUrlInput.value = ex.faviconUrl || '';
    setOgUrlInput.value = ex.ogImageUrl || '';
    (document.getElementById('set-title') as HTMLInputElement).value = ex.title;
    (document.getElementById('set-page-title') as HTMLInputElement).value = ex.pageTitle;
    (document.getElementById('set-kicker') as HTMLInputElement).value = ex.kicker;
    (document.getElementById('set-cta') as HTMLInputElement).value = ex.cta;
    (document.getElementById('set-desc') as HTMLTextAreaElement).value = ex.description;
    (document.getElementById('set-banner-on') as HTMLInputElement).checked = ex.promoBannerEnabled;
    (document.getElementById('set-banner-text') as HTMLInputElement).value = ex.promoBannerText;
    (document.getElementById('set-wa') as HTMLInputElement).value = ex.whatsappNumber;
    (document.getElementById('set-email') as HTMLInputElement).value = ex.contactEmail;
    (document.getElementById('set-free-ship') as HTMLInputElement).value = String(
      ex.freeShippingThresholdUsd
    );
    (document.getElementById('set-rolled-ship') as HTMLInputElement).value = String(
      ex.rolledShippingFeeUsd
    );
    (document.getElementById('set-framed-ship') as HTMLInputElement).value = String(
      ex.framedShippingFeeUsd
    );
    renderBrandAssetsPreview();
    renderPromoCodesEditor();
  }

  const brandAssetSlots = [
    {
      label: 'Brand logo',
      input: setLogoUrlInput,
      fileInput: document.getElementById('file-brand-logo') as HTMLInputElement,
      uploadBtn: document.getElementById('btn-upload-logo') as HTMLButtonElement,
      resetBtn: document.getElementById('btn-reset-logo') as HTMLButtonElement
    },
    {
      label: 'Custom favicon',
      input: setFaviconUrlInput,
      fileInput: document.getElementById('file-brand-favicon') as HTMLInputElement,
      uploadBtn: document.getElementById('btn-upload-favicon') as HTMLButtonElement,
      resetBtn: document.getElementById('btn-reset-favicon') as HTMLButtonElement
    },
    {
      label: 'Social OG card',
      input: setOgUrlInput,
      fileInput: document.getElementById('file-brand-og') as HTMLInputElement,
      uploadBtn: document.getElementById('btn-upload-og') as HTMLButtonElement,
      resetBtn: document.getElementById('btn-reset-og') as HTMLButtonElement
    }
  ];

  setBrandInput.addEventListener('input', renderBrandAssetsPreview);

  for (const slot of brandAssetSlots) {
    slot.uploadBtn.addEventListener('click', () => slot.fileInput.click());
    slot.fileInput.addEventListener('change', async () => {
      const file = slot.fileInput.files?.[0];
      if (!file) return;
      try {
        const url = await uploadImageFile(file);
        slot.input.value = url;
        renderBrandAssetsPreview();
        showToast(`${slot.label} uploaded to local storage`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : `${slot.label} upload failed.`);
      } finally {
        slot.fileInput.value = '';
      }
    });
    slot.resetBtn.addEventListener('click', () => {
      slot.input.value = '';
      renderBrandAssetsPreview();
    });
    slot.input.addEventListener('input', renderBrandAssetsPreview);
  }

  function collectPromoCodesFromDOM(): PromoCode[] {
    const rows = Array.from(promoCodesEditor.querySelectorAll<HTMLElement>('.promo-code-row'));
    return rows.map((row) => ({
      code: (row.querySelector('[data-promo-code]') as HTMLInputElement).value
        .trim()
        .toUpperCase(),
      discountPercent: Number(
        (row.querySelector('[data-promo-pct]') as HTMLInputElement).value
      ),
      label: (row.querySelector('[data-promo-label]') as HTMLInputElement).value.trim(),
      active: (row.querySelector('[data-promo-active]') as HTMLInputElement).checked
    }));
  }

  addPromoCodeBtn.addEventListener('click', () => {
    state.promoCodes = collectPromoCodesFromDOM();
    state.promoCodes.push({ code: 'NEW10', discountPercent: 10, active: true, label: '10% Promo' });
    renderPromoCodesEditor();
  });

  promoCodesEditor.addEventListener('click', (e) => {
    const delBtn = (e.target as HTMLElement).closest<HTMLElement>('[data-promo-del]');
    if (!delBtn) return;
    const idx = Number(delBtn.dataset.promoDel);
    state.promoCodes = collectPromoCodesFromDOM();
    state.promoCodes.splice(idx, 1);
    renderPromoCodesEditor();
  });

  settingsForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(settingsForm);
    const promoCodes = collectPromoCodesFromDOM();
    const res = await fetch('/api/exhibition', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        brand: String(fd.get('brand') || ''),
        logoUrl: String(fd.get('logoUrl') || '').trim(),
        faviconUrl: String(fd.get('faviconUrl') || '').trim(),
        ogImageUrl: String(fd.get('ogImageUrl') || '').trim(),
        title: String(fd.get('title') || ''),
        pageTitle: String(fd.get('pageTitle') || ''),
        kicker: String(fd.get('kicker') || ''),
        cta: String(fd.get('cta') || ''),
        description: String(fd.get('description') || ''),
        promoBannerEnabled: (document.getElementById('set-banner-on') as HTMLInputElement).checked,
        promoBannerText: String(fd.get('promoBannerText') || ''),
        whatsappNumber: String(fd.get('whatsappNumber') || ''),
        contactEmail: String(fd.get('contactEmail') || ''),
        freeShippingThresholdUsd: Number(fd.get('freeShippingThresholdUsd')),
        rolledShippingFeeUsd: Number(fd.get('rolledShippingFeeUsd')),
        framedShippingFeeUsd: Number(fd.get('framedShippingFeeUsd')),
        promoCodes
      })
    });
    if (res.ok) {
      const updated = (await res.json()) as {
        exhibition: ExhibitionSettings;
        promoCodes: PromoCode[];
      };
      state.exhibition = updated.exhibition;
      state.promoCodes = updated.promoCodes;
      hydrateSettingsForm();
      renderBrandMarkInto(
        adminBrandMarkSlot,
        updated.exhibition.brand,
        updated.exhibition.logoUrl
      );
      if (adminBrandLogoText) {
        adminBrandLogoText.textContent = updated.exhibition.brand;
      }
      document.title = `${formatBrandDisplayName(updated.exhibition.brand)} — Curator Admin Portal`;
      syncDocumentFavicon(updated.exhibition.brand, updated.exhibition.faviconUrl);
      renderOrdersList();
      renderInquiriesList();
      broadcastCatalogChange();
      showToast('Store & brand settings saved');
    } else {
      let msg = 'Failed to save settings';
      try {
        const errData = (await res.json()) as { error?: string };
        if (errData.error) msg = errData.error;
      } catch {
        // ignore JSON parse error
      }
      showToast(msg);
    }
  });

  passwordForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    pwError.hidden = true;
    const fd = new FormData(passwordForm);
    const currentPassword = String(fd.get('currentPassword') || '');
    const newPassword = String(fd.get('newPassword') || '');
    const confirmPassword = String(fd.get('confirmPassword') || '');

    if (newPassword !== confirmPassword) {
      pwError.textContent = 'New passwords do not match.';
      pwError.hidden = false;
      return;
    }

    const res = await fetch('/api/auth/password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword, newPassword })
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !data.ok) {
      pwError.textContent = data.error || 'Could not update password.';
      pwError.hidden = false;
      return;
    }

    passwordForm.reset();
    document.getElementById('default-creds-banner')?.remove();
    showToast('Admin password updated in SQLite');
  });

  // Boot Dashboard UI
  syncExhibitionSelectOptions();
  renderArtworksTable();
  renderExhibitionsTable();
  renderOrdersList();
  renderInquiriesList();
  hydrateSettingsForm();
  updateKPIs();

  const hashTab = window.location.hash.replace('#', '');
  if (['artworks', 'exhibitions', 'orders', 'inquiries', 'settings'].includes(hashTab)) {
    activateTab(hashTab);
  }

  const editIdParam = Number(new URLSearchParams(window.location.search).get('edit'));
  if (Number.isInteger(editIdParam) && editIdParam > 0) {
    const matchWork = state.artworks.find((w) => w.id === editIdParam);
    if (matchWork) openArtworkEditor(matchWork);
  }
}
