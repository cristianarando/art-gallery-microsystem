import * as THREE from 'three';
import { BACKUP_SHEET, getSheetCrop } from '../../data/artworks';
import type { Artwork } from '../../types/gallery';
import {
  drawMuseumLabelCanvas,
  makeArtworkShadowTexture,
  makeWallWashTexture,
  ROOM_PALETTE
} from './materials';
import {
  EYE_Y,
  HALL_HEIGHT,
  HALL_WIDTH,
  SIDE_STEP,
  TRACK_INSET,
  type ArtworkSlot,
  type HallMetrics,
  type RoomTheme,
  type WallSide
} from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function parseArtworkDimensionsM(
  work: Artwork,
  index: number,
  isEndWall: boolean
): { widthM: number; heightM: number } {
  const raw = (work.originalDimensions || '').trim();
  const match = raw.match(/(\d+(?:\.\d+)?)\s*[×xX]\s*(\d+(?:\.\d+)?)\s*(cm|in|m)?/i);
  if (match) {
    let w = Number(match[1]);
    let h = Number(match[2]);
    const unit = (match[3] || 'cm').toLowerCase();
    if (unit === 'cm') {
      w /= 100;
      h /= 100;
    } else if (unit === 'in') {
      w *= 0.0254;
      h *= 0.0254;
    }
    if (Number.isFinite(w) && Number.isFinite(h) && w > 0.1 && h > 0.1) {
      if (Math.max(w, h) < 1.15) {
        w *= 1.28;
        h *= 1.28;
      }
      return {
        widthM: clamp(w, 0.88, isEndWall ? 2.75 : 2.35),
        heightM: clamp(h, 0.98, 2.25)
      };
    }
  }

  let baseHeightM: number;
  if (isEndWall) {
    baseHeightM = 2.02;
  } else if (work.featured || work.artworkType === 'original') {
    baseHeightM = 1.84;
  } else {
    const curatedHeights = [1.3, 1.64, 1.18, 1.72, 1.44];
    baseHeightM = curatedHeights[index % curatedHeights.length];
  }

  return {
    widthM: clamp(baseHeightM * 0.76, 0.88, isEndWall ? 2.75 : 2.25),
    heightM: baseHeightM
  };
}

export function fitDimensionsToAspect(
  baseHeightM: number,
  aspect: number,
  isEndWall: boolean
): { widthM: number; heightM: number } {
  const safeAspect = clamp(aspect, 0.55, 1.85);
  let h = baseHeightM;
  let w = h * safeAspect;
  const maxW = isEndWall ? 2.85 : 2.3;
  const maxH = 2.25;

  if (w > maxW) {
    const k = maxW / w;
    w = maxW;
    h *= k;
  }
  if (h > maxH) {
    const k = maxH / h;
    h = maxH;
    w *= k;
  }
  return {
    widthM: clamp(w, 0.82, maxW),
    heightM: clamp(h, 0.92, maxH)
  };
}

function getSpotRailPositions(
  wall: WallSide,
  anchorZ: number,
  widthM: number,
  metrics: HallMetrics
): THREE.Vector3[] {
  const railY = HALL_HEIGHT - 0.045;
  const halfW = HALL_WIDTH / 2;
  const useTwo = widthM >= 1.38 || wall === 'end';

  if (wall === 'end') {
    const crossZ = metrics.focalWallZ + 1.65;
    return useTwo
      ? [new THREE.Vector3(-0.56, railY, crossZ), new THREE.Vector3(0.56, railY, crossZ)]
      : [new THREE.Vector3(0, railY, crossZ)];
  }

  const railX = wall === 'left' ? -halfW + TRACK_INSET : halfW - TRACK_INSET;
  return useTwo
    ? [
        new THREE.Vector3(railX, railY, anchorZ - 0.46),
        new THREE.Vector3(railX, railY, anchorZ + 0.46)
      ]
    : [new THREE.Vector3(railX, railY, anchorZ)];
}

interface FixtureSharedGeos {
  adapter: THREE.BoxGeometry;
  stem: THREE.CylinderGeometry;
  can: THREE.CylinderGeometry;
  baffle: THREE.CylinderGeometry;
  lens: THREE.CircleGeometry;
}

function createTrackSpotlightFixture(
  railPos: THREE.Vector3,
  targetWorldPos: THREE.Vector3,
  geos: FixtureSharedGeos,
  bodyMat: THREE.MeshStandardMaterial,
  innerMat: THREE.MeshBasicMaterial,
  lensMat: THREE.MeshBasicMaterial
): THREE.Group {
  const fixture = new THREE.Group();
  fixture.position.copy(railPos);

  const adapter = new THREE.Mesh(geos.adapter, bodyMat);
  adapter.position.set(0, -0.025, 0);
  fixture.add(adapter);

  const stem = new THREE.Mesh(geos.stem, bodyMat);
  stem.position.set(0, -0.095, 0);
  fixture.add(stem);

  const pivot = new THREE.Group();
  pivot.position.set(0, -0.16, 0);

  const can = new THREE.Mesh(geos.can, bodyMat);
  can.rotation.x = Math.PI / 2;
  pivot.add(can);

  const baffle = new THREE.Mesh(geos.baffle, innerMat);
  baffle.rotation.x = Math.PI / 2;
  baffle.position.set(0, 0, 0.088);
  pivot.add(baffle);

  const lens = new THREE.Mesh(geos.lens, lensMat);
  lens.position.set(0, 0, 0.095);
  pivot.add(lens);

  fixture.add(pivot);
  fixture.updateMatrixWorld(true);
  pivot.lookAt(targetWorldPos);

  return fixture;
}

export class SpotlightRig {
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly ambientLight: THREE.AmbientLight;
  private readonly hallFillLights: THREE.PointLight[] = [];
  private readonly alcoveLight: THREE.PointLight;
  private readonly spotPool: THREE.SpotLight[] = [];
  private theme: RoomTheme;

  constructor(scene: THREE.Scene, initialTheme: RoomTheme, metrics: HallMetrics) {
    this.theme = initialTheme;

    this.hemiLight = new THREE.HemisphereLight(0xffffff, 0xcac6be, 1.45);
    scene.add(this.hemiLight);

    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.48);
    scene.add(this.ambientLight);

    for (let i = 0; i < 3; i++) {
      const pl = new THREE.PointLight(0xffffff, 8.0, 20, 1.35);
      pl.position.set(0, HALL_HEIGHT - 0.35, 0);
      scene.add(pl);
      this.hallFillLights.push(pl);
    }

    this.alcoveLight = new THREE.PointLight(0xfffaf0, 14.0, 16, 1.3);
    scene.add(this.alcoveLight);

    for (let i = 0; i < 4; i++) {
      const spot = new THREE.SpotLight(0xfff8ea, 12.0, 14, Math.PI / 4.8, 0.72, 1.3);
      scene.add(spot);
      scene.add(spot.target);
      this.spotPool.push(spot);
    }

    this.syncLayout(metrics);
    this.applyTheme(initialTheme, metrics);
  }

  syncLayout(metrics: HallMetrics): void {
    const startZ = metrics.backWallZ - 2.2;
    const endZ = metrics.focalWallZ + 1.8;
    this.hallFillLights.forEach((pl, idx) => {
      const frac = (idx + 0.5) / this.hallFillLights.length;
      pl.position.set(0, HALL_HEIGHT - 0.38, startZ + (endZ - startZ) * frac);
    });
    this.alcoveLight.position.set(0, HALL_HEIGHT - 0.48, metrics.focalWallZ - 3.2);
  }

  applyTheme(theme: RoomTheme, metrics: HallMetrics): void {
    this.theme = theme;
    this.syncLayout(metrics);

    if (theme === 'nocturne') {
      this.hemiLight.color.setHex(0x46423c);
      this.hemiLight.groundColor.setHex(0x10100e);
      this.hemiLight.intensity = 0.42;

      this.ambientLight.color.setHex(0x282622);
      this.ambientLight.intensity = 0.25;

      for (const pl of this.hallFillLights) {
        pl.color.setHex(0xffe6bd);
        pl.intensity = 2.1;
        pl.distance = 14;
      }
      this.alcoveLight.color.setHex(0xffe2b2);
      this.alcoveLight.intensity = 12.0;

      for (const spot of this.spotPool) {
        spot.color.setHex(0xffe5b8);
        spot.intensity = 32.0;
        spot.angle = Math.PI / 5.2;
        spot.penumbra = 0.76;
      }
    } else {
      this.hemiLight.color.setHex(0xffffff);
      this.hemiLight.groundColor.setHex(0xcbc7bf);
      this.hemiLight.intensity = 1.48;

      this.ambientLight.color.setHex(0xffffff);
      this.ambientLight.intensity = 0.5;

      for (const pl of this.hallFillLights) {
        pl.color.setHex(0xffffff);
        pl.intensity = 8.5;
        pl.distance = 22;
      }
      this.alcoveLight.color.setHex(0xfffcf4);
      this.alcoveLight.intensity = 15.0;

      for (const spot of this.spotPool) {
        spot.color.setHex(0xfffcf2);
        spot.intensity = 11.5;
        spot.angle = Math.PI / 4.6;
        spot.penumbra = 0.72;
      }
    }
  }

  updateForCamera(cameraZ: number, slots: ArtworkSlot[]): void {
    if (slots.length === 0) {
      for (const spot of this.spotPool) spot.visible = false;
      return;
    }

    const ranked = [...slots].sort((a, b) => {
      const da = Math.abs(a.anchorZ - cameraZ) - (a.isEndWall && Math.abs(a.anchorZ - cameraZ) < 13 ? 1.5 : 0);
      const db = Math.abs(b.anchorZ - cameraZ) - (b.isEndWall && Math.abs(b.anchorZ - cameraZ) < 13 ? 1.5 : 0);
      return da - db;
    });

    const baseIntensity = this.theme === 'nocturne' ? 32.0 : 11.5;
    for (let i = 0; i < this.spotPool.length; i++) {
      const spot = this.spotPool[i];
      const slot = ranked[i];
      if (!slot || slot.spotPositions.length === 0) {
        spot.visible = false;
        continue;
      }
      spot.visible = true;
      spot.intensity = slot.spotPositions.length > 1 ? baseIntensity * 1.16 : baseIntensity;

      const mid = new THREE.Vector3();
      for (const p of slot.spotPositions) mid.add(p);
      mid.divideScalar(slot.spotPositions.length);
      mid.y -= 0.16;

      spot.position.copy(mid);
      spot.target.position.copy(slot.spotTargetWorld);
      spot.target.updateMatrixWorld();
    }
  }
}

export class ArtworkHangingManager {
  readonly slotsGroup = new THREE.Group();
  readonly fixturesGroup = new THREE.Group();

  slots: ArtworkSlot[] = [];
  printMeshes: THREE.Mesh[] = [];

  private readonly maxAniso: number;
  private readonly textureLoader: THREE.TextureLoader;
  private backupSheetTex: THREE.Texture | null = null;
  private backupSheetPromise: Promise<THREE.Texture> | null = null;
  private theme: RoomTheme;
  private metrics: HallMetrics;

  private daylightWashTex: THREE.CanvasTexture;
  private nocturneWashTex: THREE.CanvasTexture;
  private shadowTex: THREE.CanvasTexture;

  private readonly unitPlaneGeo = new THREE.PlaneGeometry(1, 1);
  private readonly unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  private readonly labelGeo = new THREE.PlaneGeometry(0.86, (0.86 * 260) / 640);
  private readonly fixtureGeos: FixtureSharedGeos = {
    adapter: new THREE.BoxGeometry(0.058, 0.046, 0.088),
    stem: new THREE.CylinderGeometry(0.014, 0.014, 0.13, 12),
    can: new THREE.CylinderGeometry(0.052, 0.058, 0.19, 16),
    baffle: new THREE.CylinderGeometry(0.044, 0.044, 0.025, 16),
    lens: new THREE.CircleGeometry(0.042, 16)
  };

  private readonly shadowMat: THREE.MeshBasicMaterial;
  private readonly frameMat: THREE.MeshStandardMaterial;
  private readonly featuredFrameMat: THREE.MeshStandardMaterial;
  private readonly fixtureBodyMat: THREE.MeshStandardMaterial;
  private readonly fixtureInnerMat: THREE.MeshBasicMaterial;
  private readonly fixtureLensMat: THREE.MeshBasicMaterial;

  private readonly printMaterialsById = new Map<number, THREE.MeshStandardMaterial>();
  private readonly labelRecordsById = new Map<
    number,
    { canvas: HTMLCanvasElement; tex: THREE.CanvasTexture; mat: THREE.MeshBasicMaterial; work: Artwork }
  >();

  constructor(scene: THREE.Scene, maxAniso: number, initialTheme: RoomTheme, metrics: HallMetrics) {
    this.maxAniso = maxAniso;
    this.theme = initialTheme;
    this.metrics = metrics;

    this.textureLoader = new THREE.TextureLoader();
    this.textureLoader.setCrossOrigin('anonymous');

    this.daylightWashTex = makeWallWashTexture('daylight');
    this.nocturneWashTex = makeWallWashTexture('nocturne');
    this.shadowTex = makeArtworkShadowTexture();

    const p = ROOM_PALETTE[initialTheme];
    this.shadowMat = new THREE.MeshBasicMaterial({
      map: this.shadowTex,
      transparent: true,
      depthWrite: false,
      fog: true
    });
    this.frameMat = new THREE.MeshStandardMaterial({
      color: p.frameStd,
      roughness: 0.48,
      metalness: 0.15
    });
    this.featuredFrameMat = new THREE.MeshStandardMaterial({
      color: p.frameFeat,
      roughness: 0.42,
      metalness: 0.22
    });
    this.fixtureBodyMat = new THREE.MeshStandardMaterial({
      color: p.fixtureBody,
      roughness: 0.45,
      metalness: 0.25
    });
    this.fixtureInnerMat = new THREE.MeshBasicMaterial({ color: p.fixtureInner });
    this.fixtureLensMat = new THREE.MeshBasicMaterial({ color: p.fixtureLens });

    scene.add(this.slotsGroup);
    scene.add(this.fixturesGroup);
  }

  private loadBackupSheet(): Promise<THREE.Texture> {
    if (this.backupSheetTex) return Promise.resolve(this.backupSheetTex);
    if (!this.backupSheetPromise) {
      this.backupSheetPromise = new Promise((resolve, reject) => {
        this.textureLoader.load(
          BACKUP_SHEET.url,
          (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.anisotropy = this.maxAniso;
            this.backupSheetTex = tex;
            resolve(tex);
          },
          undefined,
          reject
        );
      });
    }
    return this.backupSheetPromise;
  }

  private getBaseWashOpacity(): number {
    return this.theme === 'nocturne' ? 0.72 : 0.34;
  }

  private syncSlotScales(slot: ArtworkSlot): void {
    const { widthM, heightM, anchorY } = slot;
    slot.printMesh.scale.set(widthM, heightM, 1);
    slot.frameMesh.scale.set(widthM + 0.06, heightM + 0.06, 0.056);
    slot.shadowMesh.scale.set(widthM * 1.14, heightM * 1.12, 1);
    slot.shadowMesh.position.set(0, anchorY - 0.055, 0.014);

    const washW = widthM * 1.98;
    const washH = Math.min(HALL_HEIGHT - 0.2, heightM * 2.18);
    const washCenterY = clamp(anchorY + heightM * 0.26, washH / 2 + 0.15, HALL_HEIGHT - washH / 2 - 0.06);
    slot.washMesh.scale.set(washW, washH, 1);
    slot.washMesh.position.set(0, washCenterY, 0.008);

    slot.labelMesh.position.set(-widthM / 2 + 0.43, anchorY - heightM / 2 - 0.27, 0.018);

    // Refresh track cans for final fitted width
    slot.fixtureGroup.clear();
    slot.spotPositions = getSpotRailPositions(slot.wall, slot.anchorZ, widthM, this.metrics);
    for (const rp of slot.spotPositions) {
      slot.fixtureGroup.add(
        createTrackSpotlightFixture(
          rp,
          slot.spotTargetWorld,
          this.fixtureGeos,
          this.fixtureBodyMat,
          this.fixtureInnerMat,
          this.fixtureLensMat
        )
      );
    }
  }

  disposeDynamicMaterials(): void {
    for (const mat of this.printMaterialsById.values()) {
      mat.map?.dispose();
      mat.dispose();
    }
    this.printMaterialsById.clear();

    for (const rec of this.labelRecordsById.values()) {
      rec.tex.dispose();
      rec.mat.dispose();
    }
    this.labelRecordsById.clear();

    for (const slot of this.slots) {
      slot.washMat.dispose();
    }
  }

  renderAllLabels(): void {
    for (const rec of this.labelRecordsById.values()) {
      drawMuseumLabelCanvas(rec.canvas, rec.work, this.theme);
      rec.tex.needsUpdate = true;
    }
  }

  applyTheme(theme: RoomTheme): void {
    this.theme = theme;
    const p = ROOM_PALETTE[theme];

    this.frameMat.color.set(p.frameStd);
    this.featuredFrameMat.color.set(p.frameFeat);
    this.fixtureBodyMat.color.set(p.fixtureBody);
    this.fixtureInnerMat.color.set(p.fixtureInner);
    this.fixtureLensMat.color.set(p.fixtureLens);

    const emissiveInt = theme === 'nocturne' ? 0.16 : 0.24;
    for (const mat of this.printMaterialsById.values()) {
      mat.emissiveIntensity = emissiveInt;
    }

    const washTex = theme === 'nocturne' ? this.nocturneWashTex : this.daylightWashTex;
    const washBlend = theme === 'nocturne' ? THREE.AdditiveBlending : THREE.NormalBlending;
    const baseOpacity = this.getBaseWashOpacity();
    for (const slot of this.slots) {
      slot.washMat.map = washTex;
      slot.washMat.blending = washBlend;
      slot.washMat.opacity = baseOpacity;
      slot.washMat.needsUpdate = true;
    }

    this.renderAllLabels();
  }

  setHoveredSlot(hovered: ArtworkSlot | null): void {
    const baseOpacity = this.getBaseWashOpacity();
    for (const slot of this.slots) {
      slot.washMat.opacity = slot === hovered ? Math.min(0.95, baseOpacity + 0.14) : baseOpacity;
    }
  }

  build(works: Artwork[], metrics: HallMetrics, theme: RoomTheme): Promise<void> {
    this.theme = theme;
    this.metrics = metrics;
    this.slotsGroup.clear();
    this.fixturesGroup.clear();
    this.disposeDynamicMaterials();
    this.slots = [];
    this.printMeshes = [];

    if (works.length === 0) return Promise.resolve();

    const halfW = HALL_WIDTH / 2;
    const slotByWorkId = new Map<number, ArtworkSlot>();

    works.forEach((work, index) => {
      const isEndWall = index === works.length - 1;
      const wall: WallSide = isEndWall ? 'end' : index % 2 === 0 ? 'left' : 'right';
      const anchorZ = isEndWall ? metrics.focalWallZ + 0.01 : -index * SIDE_STEP;
      const anchorX = isEndWall ? 0 : wall === 'left' ? -halfW + 0.01 : halfW - 0.01;
      const anchorY = isEndWall ? EYE_Y + 0.14 : EYE_Y;

      const dims = parseArtworkDimensionsM(work, index, isEndWall);
      const group = new THREE.Group();
      group.position.set(anchorX, 0, anchorZ);
      if (wall === 'left') group.rotation.y = Math.PI / 2;
      else if (wall === 'right') group.rotation.y = -Math.PI / 2;

      const placeholderTex = new THREE.DataTexture(new Uint8Array([238, 236, 232, 255]), 1, 1);
      placeholderTex.colorSpace = THREE.SRGBColorSpace;
      placeholderTex.needsUpdate = true;

      const printMat = new THREE.MeshStandardMaterial({
        map: placeholderTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveMap: placeholderTex,
        emissiveIntensity: theme === 'nocturne' ? 0.16 : 0.24,
        roughness: 0.72,
        metalness: 0.02
      });
      this.printMaterialsById.set(work.id, printMat);

      const washMat = new THREE.MeshBasicMaterial({
        map: theme === 'nocturne' ? this.nocturneWashTex : this.daylightWashTex,
        transparent: true,
        depthWrite: false,
        blending: theme === 'nocturne' ? THREE.AdditiveBlending : THREE.NormalBlending,
        opacity: this.getBaseWashOpacity(),
        fog: true
      });
      const washMesh = new THREE.Mesh(this.unitPlaneGeo, washMat);
      group.add(washMesh);

      const shadowMesh = new THREE.Mesh(this.unitPlaneGeo, this.shadowMat);
      group.add(shadowMesh);

      const frameMesh = new THREE.Mesh(
        this.unitBoxGeo,
        work.featured || work.artworkType === 'original' ? this.featuredFrameMat : this.frameMat
      );
      frameMesh.position.set(0, anchorY, 0.032);
      group.add(frameMesh);

      const printMesh = new THREE.Mesh(this.unitPlaneGeo, printMat);
      printMesh.position.set(0, anchorY, 0.063);
      group.add(printMesh);

      const labelCanvas = document.createElement('canvas');
      labelCanvas.width = 640;
      labelCanvas.height = 260;
      const labelTex = new THREE.CanvasTexture(labelCanvas);
      labelTex.colorSpace = THREE.SRGBColorSpace;
      labelTex.anisotropy = this.maxAniso;
      const labelMat = new THREE.MeshBasicMaterial({
        map: labelTex,
        transparent: true,
        depthWrite: false
      });
      this.labelRecordsById.set(work.id, { canvas: labelCanvas, tex: labelTex, mat: labelMat, work });
      drawMuseumLabelCanvas(labelCanvas, work, theme);
      labelTex.needsUpdate = true;

      const labelMesh = new THREE.Mesh(this.labelGeo, labelMat);
      group.add(labelMesh);

      const fixtureGroup = new THREE.Group();
      this.fixturesGroup.add(fixtureGroup);
      this.slotsGroup.add(group);

      const spotTargetWorld = new THREE.Vector3(anchorX, anchorY, anchorZ);
      const slot: ArtworkSlot = {
        index,
        wall,
        artworkId: work.id,
        anchorX,
        anchorY,
        anchorZ,
        widthM: dims.widthM,
        heightM: dims.heightM,
        baseHeightM: dims.heightM,
        isEndWall,
        group,
        printMesh,
        frameMesh,
        shadowMesh,
        washMesh,
        washMat,
        labelMesh,
        fixtureGroup,
        spotPositions: [],
        spotTargetWorld
      };

      this.syncSlotScales(slot);
      printMesh.userData.slot = slot;
      this.slots.push(slot);
      this.printMeshes.push(printMesh);
      slotByWorkId.set(work.id, slot);
    });

    const loadPromises = works.map((work) => {
      const slot = slotByWorkId.get(work.id);
      const mat = this.printMaterialsById.get(work.id);
      if (!slot || !mat) return Promise.resolve();

      return new Promise<void>((resolve) => {
        this.textureLoader.load(
          work.imageUrl,
          (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.anisotropy = this.maxAniso;
            if (mat.map && mat.map !== this.backupSheetTex) {
              mat.map.dispose();
            }
            mat.map = tex;
            mat.emissiveMap = tex;
            mat.needsUpdate = true;

            const img = tex.image as { width?: number; height?: number } | undefined;
            if (img && img.width && img.height) {
              const fitted = fitDimensionsToAspect(
                slot.baseHeightM,
                img.width / img.height,
                slot.isEndWall
              );
              slot.widthM = fitted.widthM;
              slot.heightM = fitted.heightM;
              this.syncSlotScales(slot);
            }
            resolve();
          },
          undefined,
          async () => {
            try {
              const sheet = await this.loadBackupSheet();
              const clone = sheet.clone();
              const crop = getSheetCrop(work.sheetIndex);
              clone.repeat.set(crop.w / BACKUP_SHEET.width, crop.h / BACKUP_SHEET.height);
              clone.offset.set(
                crop.x / BACKUP_SHEET.width,
                1 - (crop.y + crop.h) / BACKUP_SHEET.height
              );
              clone.colorSpace = THREE.SRGBColorSpace;
              clone.anisotropy = this.maxAniso;
              clone.needsUpdate = true;
              if (mat.map && mat.map !== this.backupSheetTex) {
                mat.map.dispose();
              }
              mat.map = clone;
              mat.emissiveMap = clone;
              mat.needsUpdate = true;

              const fitted = fitDimensionsToAspect(
                slot.baseHeightM,
                crop.w / crop.h,
                slot.isEndWall
              );
              slot.widthM = fitted.widthM;
              slot.heightM = fitted.heightM;
              this.syncSlotScales(slot);
            } catch {
              // Keep warm placeholder
            }
            resolve();
          }
        );
      });
    });

    return Promise.all(loadPromises).then(() => {
      this.renderAllLabels();
    });
  }
}
