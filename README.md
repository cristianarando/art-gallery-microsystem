# White-Label 3D Art Gallery & Collector Storefront

Galería de arte contemporáneo White-Label construida con **Astro 5 SSR**, **Three.js** y **SQLite (`node:sqlite`)**. Combina un recorrido arquitectónico 3D (*Chelsea White-Cube* en modo **Daylight** y **Nocturne**), páginas SSR optimizadas para SEO, checkout concierge en **USD único** vía **Email & WhatsApp**, y un **Curator Admin Studio** completamente responsivo para gestionar obras, exhibiciones por temporada, pedidos, consultas e identidad visual de marca sin tocar código.

![Vista principal 3D Chelsea White-Cube en modo Daylight](docs/screenshots/gallery-daylight-3d.png)

---

## Características principales

### 1. Recorrido 3D Arquitectónico (*Chelsea White-Cube*)
- **Iluminación dual Daylight / Nocturne**: paredes de galería blanca y concreto pulido con iluminación cenital de día, o estuco carbón y piso pizarra oscuro con **1–2 focos dirigidos desde rieles de techo** y baños parabólicos sobre cada obra en modo noche.
- **Navegación física continua**: caminata inercial fluida mediante rueda del mouse, arrastre táctil, flechas, tour guiado automático (*Guided Tour*), dock inferior de miniaturas y plano arquitectónico interactivo (*minimap*).
- **Escala museográfica real y marco focal**: obras proporcionadas según su relación de aspecto real, placa museográfica inferior e inspección frontal limpia con enlace directo (`?exhibition=...&focus=...`).
- **UX móvil nativa**: indicador translúcido animado (`SWIPE UP TO WALK`) en primera visita para dispositivos táctiles que se oculta automáticamente tras el primer gesto.

### 2. E-Commerce para Galería & Asesoría Privada
- **Moneda única USD**: precios directos y transparentes en USD (las tarjetas internacionales convierten automáticamente según la tasa bancaria del coleccionista).
- **Ediciones de archivo y Obras Originales 1/1**: selector de papel (*Art Paper*, *Fine Art Paper*, *Recycled Paper*), tamaño (`A3`–`A0`), firma (*Unsigned* / *Signed and Numbered*) y vista previa de enmarcado (*Unframed*, *Classic Frame*, *Framed Canvas*) para ediciones; inventario `1/1` con dimensiones físicas para originales.
- **Checkout Concierge (Email & WhatsApp)**: bolsa deslizante con cupones de descuento (`LUMEN10`, `VIP15` y códigos configurables en admin), cálculo automático de envío gratis o tarifa plana (enrollado vs. enmarcado/original) y resumen prellenado listo para enviar por **WhatsApp** o **Email** sin pasarelas externas.
- **Exhibiciones por temporada y Obras Coleccionadas (*Sold Out*)**: cambio instantáneo entre exhibiciones actuales, pasadas y próximos estrenos (`Atelier Lumen`, `Terra & Chiaroscuro`, `Nocturne Salon`), además de formulario *Inquire About Similar Work* y *Private Art Advisory*.

### 3. Curator Admin Studio (`/admin`) & White-Label Total
- **Responsive móvil y tablet**: edición táctil en tarjetas, subida directa de imágenes locales (`/api/upload`) y gestión de pedidos/leads desde celular o escritorio.
- **Identidad de marca sin recompilar (`Settings`)**:
  - **Nombre de galería** (`Gallery Brand`), título SEO, descripción global, barra promocional y datos de WhatsApp/Email.
  - **Brand Logo** y **Custom Favicon**: si se dejan vacíos, genera automáticamente un monograma minimalista en obsidiana y latón a partir de la inicial de la marca (incluyendo endpoint SSR dinámico `/favicon.svg`).
  - **Social / OG Share Card (`1200×630`)**: configurable con imagen propia o respaldo automático en la portada de la exhibición activa.
- **Seguridad y sesiones**: contraseñas con `scrypt` + salt único, cookies HMAC-SHA256 `HttpOnly` persistentes (30 días), protección CSRF por origen/Fetch-Metadata y modo **Live Demo Sandbox** opcional que bloquea el cambio de contraseña en vistas previas públicas.

### 4. SEO Técnico & Semántico de Producción
- **Rutas SSR indexables dedicadas**: `/artwork/[slug]`, `/exhibition/[slug]`, `/exhibitions`, `/artist/[slug]`, `/artists` y `/404` con HTTP 404 real y `noindex`.
- **Schema.org `@graph`**: `ArtGallery` + `Organization` (con `logo`), `WebSite` con `SearchAction`, doble tipado `VisualArtwork` + `Product` (`Offer`, `OfferShippingDetails`, `MerchantReturnPolicy`), `ExhibitionEvent`, `ProfilePage` + `Person`, `BreadcrumbList` y `FAQPage`.
- **Rastreo automático**: `/sitemap.xml` con etiquetas `xmlns:image` sincronizado en vivo con SQLite, `/robots.txt`, `/llms.txt` y `/manifest.webmanifest`.

---

## Galería de capturas

| Recorrido 3D — Modo Daylight | Recorrido 3D — Modo Nocturne con focos |
| :---: | :---: |
| ![Sala 3D Daylight](docs/screenshots/gallery-daylight-3d.png) | ![Sala 3D Nocturne](docs/screenshots/gallery-nocturne-3d.png) |

| Enfoque de obra en Sala 3D | Ficha SSR & Datos Estructurados SEO |
| :---: | :---: |
| ![Enfoque de cuadro en 3D](docs/screenshots/artwork-focus-3d.png) | ![Página SSR de obra](docs/screenshots/artwork-detail-pdp.png) |

| Directorio de Exhibiciones SSR | Gesto táctil móvil (*Swipe Up to Walk*) |
| :---: | :---: |
| ![Directorio de exhibiciones](docs/screenshots/exhibitions-directory.png) | ![Indicador táctil en móvil](docs/screenshots/mobile-3d-gesture-cue.png) |

| Curator Studio — White-Label Desktop | Curator Studio — Móvil Responsivo |
| :---: | :---: |
| ![Panel Admin White-Label](docs/screenshots/admin-whitelabel-studio.png) | ![Panel Admin Móvil](docs/screenshots/admin-mobile-studio.png) |

---

## Stack técnico y arquitectura

- **Framework**: [Astro 5](https://astro.build/) (`output: 'server'`) con adaptador dual automático (`@astrojs/node` por defecto y `@astrojs/vercel` cuando despliega en Vercel o con `ASTRO_ADAPTER=vercel`).
- **Motor 3D**: [Three.js](https://threejs.org/) (`three@0.160.0`) con materiales PBR (`MeshStandardMaterial`), `SpotLight` reales sobre cuadros y física de cámara inercial `C²`.
- **Base de datos y almacenamiento**: módulo nativo `node:sqlite` integrado en Node.js (sin binarios C++ externos ni compilación nativa) y carga de archivos local en `data/uploads/` (o `/tmp/art-gallery-demo/` en Vercel Demo).

```text
├── astro.config.mjs          # Adaptador dual automático (@astrojs/node <-> @astrojs/vercel)
├── vercel.json               # Configuración base de proyecto Astro para Vercel
├── docs/screenshots/         # Capturas verificadas del sistema para documentación
├── public/                   # Iconos base (favicon.ico, apple-touch-icon, PWA, og-default)
├── data/                     # SQLite persistente (.sqlite) y uploads locales (ignorado en Git)
└── src/
    ├── components/           # Navbar, BrandMark, BrandFavicons, ArtworkDetail, BagDrawer, etc.
    ├── data/artworks.ts      # Datos semilla iniciales (obras, exhibiciones, cupones)
    ├── layouts/              # BaseLayout (3D + SPA híbrido) y SeoPageLayout (páginas SSR)
    ├── lib/                  # auth.ts, brand.ts, db.ts, pricing.ts, seo.ts, store.ts
    ├── pages/
    │   ├── api/              # Endpoints REST (/catalog, /artworks, /exhibitions, /orders, /inquiries, /upload, /auth)
    │   ├── artwork/[slug].astro
    │   ├── exhibition/[slug].astro
    │   ├── artist/[slug].astro
    │   ├── exhibitions/ & artists/
    │   ├── favicon.svg.ts    # Favicon SVG dinámico según la inicial de la marca
    │   ├── sitemap.xml.ts    # Sitemap dinámico + Google Image extensions
    │   ├── robots.txt.ts / llms.txt.ts / manifest.webmanifest.ts
    │   ├── index.astro       # Experiencia principal 3D + catálogo + bolsa
    │   └── admin.astro       # Curator Admin Studio
    └── scripts/
        ├── room/             # Motor modular 3D (architecture, hanging, lighting, camera, materials)
        ├── gallery-app.ts    # Orquestador del storefront 3D y bolsa
        ├── admin-app.ts      # Lógica de Curator Studio
        └── brand-dom.ts      # Sincronización en vivo de monograma y favicon
```

---

## 1. Desarrollo local

### Requisitos previos
- **Node.js `24.x`** (recomendado; mínimo `22.13+` con soporte nativo `node:sqlite`).
- **npm** o **pnpm**.

### Pasos para ejecutar en local

```bash
# 1. Instalar dependencias
npm install

# 2. Copiar variables de entorno (opcional en desarrollo)
cp .env.example .env

# 3. Iniciar servidor de desarrollo (accesible también desde móvil en red local con --host)
npm run dev
# o para probar desde teléfono en la misma Wi-Fi:
npx astro dev --host
```

- **Tienda / Sala 3D**: `http://localhost:4321/`
- **Directorios SEO**: `http://localhost:4321/exhibitions` y `http://localhost:4321/artists`
- **Panel Admin (`/admin`)**: `http://localhost:4321/admin`
  - **Email por defecto**: `admin@aureliagallery.art`
  - **Password por defecto**: `AureliaAdmin2026!`
- **Cupones iniciales de prueba**: `LUMEN10` (10% OFF) y `VIP15` (15% OFF)

---

## 2. Deploy en Vercel — Modo Demo (0 servicios externos)

Ideal para publicar una **demo pública interactiva** sin contratar base de datos ni bucket externo. Cuando detecta el entorno Vercel (`VERCEL=1`), el proyecto cambia automáticamente a:
- Adaptador serverless `@astrojs/vercel`.
- Base de datos SQLite e imágenes subidas en almacenamiento efímero `/tmp/art-gallery-demo/` (auto-sembrado en el primer request).
- **Live Demo Mode** activo por defecto (`DEMO_MODE=true`): muestra un aviso de sandbox en `/admin` y bloquea el endpoint `POST /api/auth/password` (`403`) para que ningún visitante cambie tu contraseña del demo.
- Límite de subida en `/api/upload` ajustado a **4 MB** para respetar el límite de cuerpo serverless de Vercel (4.5 MB).

### Pasos para desplegar en Vercel

1. **Sube este repositorio a GitHub** (`main`).
2. Entra en [vercel.com/new](https://vercel.com/new) e importa tu repositorio de GitHub (*Framework Preset: Astro* se detecta automáticamente vía `vercel.json`).
3. En **Settings → General → Node.js Version**, confirma **`24.x`** (declarado también en `package.json` → `"engines": { "node": "24.x" }`).
4. En **Settings → Environment Variables**, agrega (opcional pero recomendado):
   - `SESSION_SECRET`: cadena aleatoria larga (32+ caracteres) para mantener sesiones estables entre invocaciones.
   - `SITE_URL`: tu URL pública final si usas dominio propio (si se omite, usa automáticamente `VERCEL_PROJECT_PRODUCTION_URL` / `VERCEL_URL`).
   - `DEMO_MODE`: `true` *(ya se activa por defecto dentro de Vercel)*.
   - `ADMIN_EMAIL` / `ADMIN_PASSWORD`: opcional si deseas credenciales distintas en el demo. *(Nota: si mantienes las credenciales por defecto, el login del demo las mostrará en pantalla para facilitar pruebas; si colocas una contraseña custom en Vercel, nunca se expondrá en la UI).*
5. Haz clic en **Deploy**.

> **Nota sobre persistencia del Modo Demo en Vercel**: las funciones serverless en Vercel utilizan un sistema de archivos efímero (`/tmp`). Los cambios que hagas en el panel `/admin` permanecerán activos mientras esa instancia siga caliente y **volverán al catálogo semilla limpio automáticamente** cuando Vercel recicle el contenedor. Si necesitas probar el build de Vercel localmente antes de subirlo:
> ```powershell
> # PowerShell
> $env:ASTRO_ADAPTER='vercel'; npm run build
> ```

---

## 3. Modo Producción Persistente (SQLite + Uploads reales)

Cuando quieras ejecutar la galería en **producción real y permanente** (conservando todas las obras, imágenes subidas, marca White-Label, pedidos e historial de forma duradera):

### A. Probar la versión de producción localmente

```bash
# 1. Compilar la build de producción (@astrojs/node standalone)
npm run build

# 2. (Opcional) Verificar tipos TypeScript
npx tsc --noEmit

# 3. Levantar el servidor productivo compilado
npm start
```

En PowerShell con variables explícitas de producción:

```powershell
$env:HOST="0.0.0.0"
$env:PORT="4321"
$env:DEMO_MODE="false"
$env:SITE_URL="https://tudominio.com"
$env:SESSION_SECRET="cambia-este-secreto-por-uno-largo-y-aleatorio"
node ./dist/server/entry.mjs
```

### B. Desplegar con persistencia real en un solo servidor (Railway, Render, Fly.io o VPS)

Al usar SQLite nativo + carpeta de uploads locales, puedes hospedar toda la plataforma en un **único servicio Node 24 con disco persistente**:

1. **Runtime**: Node.js `24.x`.
2. **Build Command**: `npm install && npm run build`.
3. **Start Command**: `node ./dist/server/entry.mjs`.
4. **Volumen persistente**: monta un volumen en `/app/data` (o define `DATABASE_PATH=/data/gallery.sqlite` y `UPLOADS_DIR=/data/uploads`).
5. **Variables de entorno obligatorias en producción**:
   - `DEMO_MODE=false`
   - `SITE_URL=https://tudominio.com`
   - `SESSION_SECRET=<32+ caracteres aleatorios>`
   - `ADMIN_EMAIL=admin@tudominio.com`
   - `ADMIN_PASSWORD=<contraseña segura>`
   - `HOST=0.0.0.0` y `PORT=4321` (o el puerto asignado por tu plataforma).

> **Escalado futuro en Vercel con persistencia**: si más adelante deseas correr producción persistente específicamente dentro de Vercel serverless, basta reemplazar el driver local de `src/lib/db.ts` por **Turso (`@libsql/client`)** y guardar las subidas de `src/pages/api/upload.ts` en **Vercel Blob (`@vercel/blob`)**.

---

## Variables de entorno

| Variable | Por defecto | Descripción |
| :--- | :--- | :--- |
| `ADMIN_EMAIL` | `admin@aureliagallery.art` | Email inicial del administrador curador al sembrar SQLite. |
| `ADMIN_PASSWORD` | `AureliaAdmin2026!` | Contraseña inicial al sembrar la base por primera vez. |
| `SESSION_SECRET` | Auto en `.session_secret` / determinístico en Demo | Secreto HMAC-SHA256 para firmar las cookies de `/admin`. |
| `DEMO_MODE` | `true` en Vercel / `false` en Node | Activa banner Sandbox en `/admin` y bloquea cambio de contraseña (`403`). |
| `DATABASE_PATH` | `./data/gallery.sqlite` (o `/tmp/...` en Vercel) | Ruta absoluta o relativa al archivo SQLite. |
| `UPLOADS_DIR` | `./data/uploads` (o `/tmp/...` en Vercel) | Carpeta de destino para imágenes subidas desde `/admin`. |
| `SITE_URL` | `VERCEL_PROJECT_PRODUCTION_URL` o fallback | Origen canónico `https://...` para SEO, `sitemap.xml`, `robots.txt` y JSON-LD. |
| `ALLOWED_ORIGIN` | *(vacío)* | Origen adicional permitido en cabeceras `Origin` para CSRF. |
| `HOST` / `PORT` | `0.0.0.0` / `4321` | Host y puerto de escucha del servidor `@astrojs/node`. |
| `ASTRO_ADAPTER` | `node` (o automático con `VERCEL=1`) | Fuerza `vercel` o `node` al ejecutar `npm run build`. |

---

## Guía rápida White-Label

Para convertir el template en la galería de un cliente sin editar código fuente:
1. Inicia sesión en `/admin` y abre la pestaña **Store & Settings**.
2. Cambia **Gallery Brand** (por ejemplo `"Museo Solís"` o `"Miró"`): el título SEO, la descripción, los textos del catálogo, el WhatsApp concierge, las vistas SSR y el **monograma + `/favicon.svg`** se adaptarán automáticamente a la nueva inicial y nombre.
3. Sube opcionalmente en **Brand Identity & Social Assets** tu **Brand Logo**, **Custom Favicon** y **Social / OG Share Card (`1200×630`)**, y guarda los cambios.
