# White-Label 3D Art Gallery & Collector Storefront

A white-label contemporary art gallery and collector storefront built with **Astro 5 SSR**, **Three.js**, and **SQLite (`node:sqlite`)**. It pairs an architectural 3D viewing room (*Chelsea White-Cube* with **Daylight** and **Nocturne** lighting) with crawlable SSR SEO pages, single-currency **USD** concierge checkout via **Email & WhatsApp**, and a fully responsive **Curator Admin Studio** to manage artworks, seasonal exhibitions, orders, inquiries, and complete brand identity without editing code.

> **Live Demo:** [https://art-gallery-microsystem.vercel.app](https://art-gallery-microsystem.vercel.app) · **Curator Admin:** [https://art-gallery-microsystem.vercel.app/admin](https://art-gallery-microsystem.vercel.app/admin)  
> Ephemeral serverless sandbox on Vercel (`DEMO_MODE=true`, `/tmp` SQLite, zero external database required).

![Chelsea White-Cube 3D Viewing Room in Daylight mode](docs/screenshots/gallery-daylight-3d.png)

---

## Key Features

### 1. Architectural 3D Viewing Room (*Chelsea White-Cube*)
- **Dual Daylight / Nocturne Lighting**: Matte white gallery walls with honed concrete flooring and bright overhead ambient light by day, or charcoal plaster walls with dark slate flooring, **1–2 aimed ceiling track spotlights per artwork**, and downward parabolic wall washes at night.
- **Continuous Inertial Navigation**: Smooth two-stage inertial walk driven by mouse wheel, touch drag, directional arrows, automated **Guided Tour**, bottom thumbnail filmstrip dock, and an interactive rectangular architectural floor plan minimap.
- **Real-World Artwork Scale & Focus Mode**: Paintings scale proportionally using their actual aspect ratio, mounted with museum placards and a clean straight-on focus frame accessible via shareable deep links (`?exhibition=...&focus=...`).
- **Mobile Touch Discovery**: Translucent animated first-visit gesture cue (`SWIPE UP TO WALK`) tailored for phones, portrait tablets, and landscape phones — automatically dismissed on the visitor's first real walk or navigation gesture.

### 2. Gallery E-Commerce & Private Art Advisory
- **Single USD Pricing**: Clean, transparent USD pricing across the catalog (international cards convert automatically at the collector's bank exchange rate).
- **Archival Editions & Original 1/1 Works**: Paper stock selector (*Art Paper*, *Fine Art Paper*, *Recycled Paper*), print sizes (`A3`–`A0`), signature options (*Unsigned* / *Signed and Numbered*), and live framing previews (*Unframed*, *Classic Frame*, *Framed Canvas*) for prints; unique `1/1` stock guards and physical dimensions for originals.
- **Email & WhatsApp Concierge Checkout**: Slide-over collector bag with promo codes (`LUMEN10`, `VIP15`, plus admin-managed codes), automatic free-shipping threshold and rolled vs. framed/original flat fees, and pre-formatted order summaries ready to send via **WhatsApp** or **Email** with zero external payment gateway dependencies.
- **Seasonal Exhibitions & Collected Works (*Sold Out*)**: Switch seamlessly between current salons, past archives, and upcoming previews (`Atelier Lumen`, `Terra & Chiaroscuro`, `Nocturne Salon`), plus built-in *Inquire About Similar Work* and *Private Art Advisory* lead capture forms.

### 3. Curator Admin Studio (`/admin`) & Full White-Label Customization
- **Mobile & Tablet Responsive**: Touch-friendly card layouts, direct image uploads (`/api/upload`), and order/inquiry management from phone, tablet, or desktop.
- **Zero-Rebuild Brand Identity (`Store & Settings`)**:
  - **Gallery Name & Copy**: Updates `Gallery Brand`, SEO page title, global description, promo banner, shipping rules, and WhatsApp/Email concierge contacts dynamically.
  - **Brand Logo & Custom Favicon**: Leaving either field empty automatically generates a crisp obsidian-and-brass monogram from the brand's first letter — served across the navbar, SSR pages, and the dynamic `/favicon.svg` SSR endpoint.
  - **Social / OG Share Card (`1200×630`)**: Upload a custom social preview card or automatically fall back to the active exhibition cover image.
- **Authentication & Live Demo Guard**: Password hashing via `scrypt` with per-user salt, 30-day HMAC-SHA256 `HttpOnly` session cookies, Origin/Fetch-Metadata CSRF checks, and automatic **Live Demo Mode** protection that locks password updates (`403`) on public sandboxes.

### 4. Production Technical & Semantic SEO
- **Crawlable SSR Routes**: Dedicated server-rendered pages at `/artwork/[slug]`, `/exhibition/[slug]`, `/exhibitions`, `/artist/[slug]`, `/artists`, and `/404` (real HTTP `404` with `noindex`).
- **Google Rich Results Schema.org `@graph`**: `ArtGallery` + `Organization` (with `logo`), `WebSite` with live `SearchAction`, dual-typed `VisualArtwork` + `Product` (`Offer`, `OfferShippingDetails` with `shippingDestination`, `MerchantReturnPolicy` with `applicableCountry`, `returnMethod`, and `returnFees`), complete `ExhibitionEvent` (`startDate`, `endDate`, `eventStatus`, `VirtualLocation`), `ProfilePage` + `Person`, `BreadcrumbList`, and `FAQPage`.
- **Crawler & AI Discovery**: Dynamic Google Image `/sitemap.xml` (`xmlns:image`, synced live with SQLite), `/robots.txt`, `/llms.txt`, `/manifest.webmanifest`, shortened SERP-ready `<title>` tags, and automatic `X-Robots-Tag: noindex, nofollow` on Vercel preview deployments (`VERCEL_ENV=preview`).

---

## Screenshots

| 3D Viewing Room — Daylight Mode | 3D Viewing Room — Nocturne Spotlights |
| :---: | :---: |
| ![3D Daylight gallery view](docs/screenshots/gallery-daylight-3d.png) | ![3D Nocturne gallery view with track spotlights](docs/screenshots/gallery-nocturne-3d.png) |

| 3D Artwork Focus Framing | Crawlable SSR Artwork & SEO Page |
| :---: | :---: |
| ![Focused artwork in 3D room](docs/screenshots/artwork-focus-3d.png) | ![Artwork SSR product detail page](docs/screenshots/artwork-detail-pdp.png) |

| Seasonal Exhibitions Directory (SSR) | Mobile Swipe-Up Gesture Cue |
| :---: | :---: |
| ![Exhibitions SSR directory](docs/screenshots/exhibitions-directory.png) | ![Mobile swipe-up gesture cue in 3D room](docs/screenshots/mobile-3d-gesture-cue.png) |

| Curator Studio — White-Label Assets (Desktop) | Curator Studio — Responsive Mobile View |
| :---: | :---: |
| ![Curator Admin Studio white-label desktop settings](docs/screenshots/admin-whitelabel-studio.png) | ![Curator Admin Studio responsive mobile view](docs/screenshots/admin-mobile-studio.png) |

---

## Tech Stack & Project Structure

- **Framework**: [Astro 5](https://astro.build/) (`output: 'server'`) with an automatic dual adapter (`@astrojs/node` standalone by default, `@astrojs/vercel` on Vercel or with `ASTRO_ADAPTER=vercel`).
- **3D Engine**: [Three.js](https://threejs.org/) (`three@0.160.0`) with PBR `MeshStandardMaterial` surfaces, real `SpotLight` fixtures, and continuous `C²` inertial camera physics.
- **Database & Storage**: Built-in `node:sqlite` (zero native C++ compilation or external DB binaries required) and local file uploads in `data/uploads/` (or ephemeral `/tmp/art-gallery-demo/` in Vercel Live Demo mode).

```text
├── astro.config.mjs          # Automatic dual adapter (@astrojs/node <-> @astrojs/vercel)
├── vercel.json               # Astro project configuration for Vercel
├── docs/screenshots/         # Verified UI screenshots for documentation
├── public/                   # Base static brand icons (favicon.ico, apple-touch-icon, PWA, og-default)
├── data/                     # Persistent SQLite DB & local uploads (gitignored)
└── src/
    ├── components/           # Navbar, BrandMark, BrandFavicons, ArtworkDetail, BagDrawer, etc.
    ├── data/artworks.ts      # Initial seed data (artworks, exhibitions, promo codes)
    ├── layouts/              # BaseLayout (3D storefront) & SeoPageLayout (SSR directories/PDPs)
    ├── lib/                  # auth.ts, brand.ts, db.ts, pricing.ts, seo.ts, store.ts
    ├── pages/
    │   ├── api/              # REST endpoints (/catalog, /artworks, /exhibitions, /orders, /inquiries, /upload, /auth)
    │   ├── artwork/[slug].astro
    │   ├── exhibition/[slug].astro
    │   ├── artist/[slug].astro
    │   ├── exhibitions/ & artists/
    │   ├── favicon.svg.ts    # Dynamic SSR SVG favicon generated from the active brand initial
    │   ├── sitemap.xml.ts    # Live SQLite sitemap with Google Image extensions
    │   ├── robots.txt.ts / llms.txt.ts / manifest.webmanifest.ts
    │   ├── index.astro       # Main 3D gallery, catalog grid, and bag experience
    │   └── admin.astro       # Curator Admin Studio
    └── scripts/
        ├── room/             # Modular 3D engine (architecture, hanging, lighting, camera, materials)
        ├── gallery-app.ts    # 3D storefront, cart, and modal controller
        ├── admin-app.ts      # Curator Admin Studio client logic
        └── brand-dom.ts      # Live DOM brand mark & favicon synchronizer
```

---

## 1. Local Development

### Prerequisites
- **Node.js `24.x`** (recommended; minimum `22.13+` with native `node:sqlite` support).
- **npm** or **pnpm**.

### Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Copy environment variables (optional for local dev)
cp .env.example .env

# 3. Start the dev server (use --host to test on phones over your local Wi-Fi)
npm run dev
# or:
npx astro dev --host
```

- **3D Gallery Storefront**: `http://localhost:4321/`
- **SEO Directories**: `http://localhost:4321/exhibitions` and `http://localhost:4321/artists`
- **Curator Admin Studio**: `http://localhost:4321/admin`
  - **Default Email**: `admin@aureliagallery.art`
  - **Default Password**: `AureliaAdmin2026!`
- **Default Promo Codes**: `LUMEN10` (10% off) and `VIP15` (15% off)

---

## 2. Deploying to Vercel — Live Demo Mode (Zero External Services)

Ideal for publishing a **public interactive demo** without provisioning any external database or object storage bucket. When running on Vercel (`VERCEL=1`), the app automatically activates:
- The `@astrojs/vercel` serverless adapter.
- Ephemeral SQLite storage and uploads in `/tmp/art-gallery-demo/` (auto-seeded on the first request with `PRAGMA journal_mode = DELETE`).
- **Live Demo Mode** (`DEMO_MODE=true` by default on Vercel): displays a sandbox notice in `/admin` and blocks `POST /api/auth/password` (`403`) so visitors cannot lock you out of the demo.
- **4 MB** upload cap in `/api/upload` to stay safely under Vercel's 4.5 MB serverless request body limit.

### Deployment Steps

1. Push this repository to GitHub (`main`).
2. Visit [vercel.com/new](https://vercel.com/new) and import the repository (*Framework Preset: Astro* is auto-detected via `vercel.json`).
3. Under **Settings → General → Node.js Version**, confirm **`24.x`** (also declared in `package.json` under `"engines": { "node": "24.x" }`).
4. Under **Settings → Environment Variables**, optionally configure:
   - `SESSION_SECRET`: a 32+ character random string for stable session cookies across invocations.
   - `SITE_URL`: your final public origin (if omitted, automatically resolves from `VERCEL_PROJECT_PRODUCTION_URL` / `VERCEL_URL`).
   - `DEMO_MODE`: `true` *(automatically enabled on Vercel)*.
   - `ADMIN_EMAIL` / `ADMIN_PASSWORD`: optional custom credentials *(default demo credentials are displayed on the `/admin` login screen only when defaults are active; custom passwords are never shown in the UI)*.
5. Click **Deploy**.

> **Note on Ephemeral Demo Storage**: Vercel serverless functions use an ephemeral `/tmp` filesystem. Edits and uploads made in `/admin` persist while a function instance stays warm and **automatically reset to the clean seeded catalog** whenever Vercel recycles the container. You can test the Vercel adapter build locally in PowerShell with:
> ```powershell
> $env:ASTRO_ADAPTER='vercel'; npm run build
> ```

---

## 3. Persistent Production Mode (SQLite + Local Uploads)

When deploying a real client gallery where artworks, white-label branding, uploaded images, orders, and inquiries must persist permanently:

### A. Test the Production Build Locally

```bash
# 1. Build the standalone @astrojs/node production bundle
npm run build

# 2. Optional TypeScript check
npx tsc --noEmit

# 3. Start the compiled production server
npm start
```

In PowerShell with explicit production environment variables:

```powershell
$env:HOST="0.0.0.0"
$env:PORT="4321"
$env:DEMO_MODE="false"
$env:SITE_URL="https://yourdomain.com"
$env:SESSION_SECRET="replace-with-a-long-random-secret"
node ./dist/server/entry.mjs
```

### B. Single-Service Persistent Deployment (Railway, Render, Fly.io, or VPS)

Because the app uses built-in `node:sqlite` plus a local uploads directory, you can run the entire platform on a **single Node 24 service with a persistent volume**:

1. **Runtime**: Node.js `24.x`.
2. **Build Command**: `npm install && npm run build`.
3. **Start Command**: `node ./dist/server/entry.mjs`.
4. **Persistent Volume**: mount a volume at `/app/data` (or point `DATABASE_PATH=/data/gallery.sqlite` and `UPLOADS_DIR=/data/uploads`).
5. **Required Production Environment Variables**:
   - `DEMO_MODE=false`
   - `SITE_URL=https://yourdomain.com`
   - `SESSION_SECRET=<32+ random characters>`
   - `ADMIN_EMAIL=admin@yourdomain.com`
   - `ADMIN_PASSWORD=<strong password>`
   - `HOST=0.0.0.0` and `PORT=4321` (or your host's assigned port).

> **Optional Serverless Persistence Upgrade on Vercel**: If you later want permanent storage inside Vercel serverless functions, swap the SQLite driver in `src/lib/db.ts` for **Turso (`@libsql/client`)** and store uploads from `src/pages/api/upload.ts` in **Vercel Blob (`@vercel/blob`)**.

---

## Environment Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `ADMIN_EMAIL` | `admin@aureliagallery.art` | Initial curator admin email seeded into SQLite. |
| `ADMIN_PASSWORD` | `AureliaAdmin2026!` | Initial admin password seeded on first database creation. |
| `SESSION_SECRET` | Auto in `.session_secret` / deterministic in Demo | HMAC-SHA256 secret used to sign `/admin` session cookies. |
| `DEMO_MODE` | `true` on Vercel / `false` on Node | Shows the sandbox banner in `/admin` and blocks password changes (`403`). |
| `DATABASE_PATH` | `./data/gallery.sqlite` (or `/tmp/...` on Vercel) | Relative or absolute path to the SQLite database file. |
| `UPLOADS_DIR` | `./data/uploads` (or `/tmp/...` on Vercel) | Directory for images uploaded through `/admin`. |
| `SITE_URL` | `VERCEL_PROJECT_PRODUCTION_URL` or fallback | Canonical `https://...` origin for SEO, `sitemap.xml`, `robots.txt`, and JSON-LD. |
| `ALLOWED_ORIGIN` | *(empty)* | Extra allowed `Origin` value for CSRF checks (e.g., a custom preview domain). |
| `HOST` / `PORT` | `0.0.0.0` / `4321` | Bind host and port for `@astrojs/node` standalone. |
| `ASTRO_ADAPTER` | `node` (or automatic when `VERCEL=1`) | Forces `vercel` or `node` during `npm run build`. |

---

## White-Label Quick Start

To rebrand the template for a client gallery without touching source code:
1. Sign in at `/admin` and open **Store & Settings**.
2. Change **Gallery Brand** (for example, `"Solis Museum"` or `"Studio Miro"`): the SEO title, description, catalog copy, WhatsApp concierge greeting, SSR routes, and the **monogram + `/favicon.svg`** automatically adapt to the new name and initial.
3. Optionally upload a custom **Brand Logo**, **Custom Favicon**, and **Social / OG Share Card (`1200×630`)** under **Brand Identity & Social Assets**, then save.
