import * as THREE from 'three';
import {
  makePolishedConcreteTexture,
  makeWhiteCubeWallTexture,
  ROOM_PALETTE
} from './materials';
import {
  HALL_HEIGHT,
  HALL_WIDTH,
  SIDE_STEP,
  TRACK_INSET,
  type HallMetrics,
  type RoomTheme
} from './types';

export function computeHallMetrics(artworkCount: number): HallMetrics {
  const sideCount = artworkCount <= 1 ? 0 : artworkCount - 1;
  const lastSideZ = sideCount > 0 ? -(sideCount - 1) * SIDE_STEP : 0;
  const focalWallZ = lastSideZ - 5.2;
  const entryZ = sideCount > 0 ? 4.8 : 2.0;
  const backWallZ = entryZ + 3.6;
  const alcoveBackZ = focalWallZ - 6.8;
  const focalWallWidth = 4.8;
  const totalLength = backWallZ - alcoveBackZ;

  return {
    sideCount,
    entryZ,
    backWallZ,
    focalWallZ,
    focalWallWidth,
    alcoveBackZ,
    totalLength
  };
}

export class GalleryArchitecture {
  readonly group = new THREE.Group();
  private readonly maxAniso: number;
  private theme: RoomTheme;
  private metrics: HallMetrics;

  private readonly wallSideMat: THREE.MeshStandardMaterial;
  private readonly wallFrontMat: THREE.MeshStandardMaterial;
  private readonly ceilingMat: THREE.MeshStandardMaterial;
  private readonly floorMat: THREE.MeshStandardMaterial;
  private readonly shadowGapMat: THREE.MeshBasicMaterial;
  private readonly trackRailMat: THREE.MeshStandardMaterial;
  private readonly plinthMat: THREE.MeshStandardMaterial;
  private readonly vesselMat: THREE.MeshStandardMaterial;
  private readonly alcoveLightBarMat: THREE.MeshBasicMaterial;

  private sideWallRepeat = 6;
  private floorRepeatX = HALL_WIDTH / 4.2;
  private floorRepeatZ = 6;

  constructor(scene: THREE.Scene, maxAniso: number, initialTheme: RoomTheme, metrics: HallMetrics) {
    this.maxAniso = maxAniso;
    this.theme = initialTheme;
    this.metrics = metrics;
    const p = ROOM_PALETTE[initialTheme];

    this.floorRepeatX = HALL_WIDTH / 4.2;
    this.floorRepeatZ = Math.max(2, metrics.totalLength / 4.2);
    this.sideWallRepeat = Math.max(2, Math.round(metrics.totalLength / 5));

    this.wallSideMat = new THREE.MeshStandardMaterial({
      map: makeWhiteCubeWallTexture(initialTheme, this.sideWallRepeat, maxAniso),
      roughness: 0.92,
      metalness: 0.0
    });
    this.wallFrontMat = new THREE.MeshStandardMaterial({
      map: makeWhiteCubeWallTexture(initialTheme, 2, maxAniso),
      roughness: 0.92,
      metalness: 0.0
    });
    this.ceilingMat = new THREE.MeshStandardMaterial({
      color: p.ceiling,
      roughness: 0.95,
      metalness: 0.0
    });
    this.floorMat = new THREE.MeshStandardMaterial({
      map: makePolishedConcreteTexture(
        initialTheme,
        this.floorRepeatX,
        this.floorRepeatZ,
        maxAniso
      ),
      roughness: initialTheme === 'nocturne' ? 0.3 : 0.36,
      metalness: 0.08
    });
    this.shadowGapMat = new THREE.MeshBasicMaterial({ color: p.shadowGap });
    this.trackRailMat = new THREE.MeshStandardMaterial({
      color: p.trackRail,
      roughness: 0.45,
      metalness: 0.35
    });
    this.plinthMat = new THREE.MeshStandardMaterial({
      color: p.plinth,
      roughness: 0.78,
      metalness: 0.02
    });
    this.vesselMat = new THREE.MeshStandardMaterial({
      color: p.vessel,
      roughness: 0.25,
      metalness: 0.12
    });
    this.alcoveLightBarMat = new THREE.MeshBasicMaterial({
      color: initialTheme === 'nocturne' ? '#4C4334' : '#FFFFFF'
    });

    scene.add(this.group);
    this.buildGeometry();
  }

  private disposeGroupChildren(): void {
    const disposableGeos = new Set<THREE.BufferGeometry>();
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        disposableGeos.add(obj.geometry);
      }
    });
    for (const geo of disposableGeos) {
      geo.dispose();
    }
    this.group.clear();
  }

  private buildGeometry(): void {
    this.disposeGroupChildren();
    const { backWallZ, focalWallZ, focalWallWidth, alcoveBackZ, totalLength } = this.metrics;
    const midZ = (backWallZ + alcoveBackZ) / 2;
    const halfW = HALL_WIDTH / 2;

    // 1. Honed Architectural Concrete Floor
    const floorGeo = new THREE.PlaneGeometry(HALL_WIDTH, totalLength);
    const floor = new THREE.Mesh(floorGeo, this.floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, midZ);
    this.group.add(floor);

    // 2. Matte Gallery Ceiling
    const ceilingGeo = new THREE.PlaneGeometry(HALL_WIDTH, totalLength);
    const ceiling = new THREE.Mesh(ceilingGeo, this.ceilingMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, HALL_HEIGHT, midZ);
    this.group.add(ceiling);

    // Subtle recessed architectural light cove slot near the focal wall
    const alcoveLightGeo = new THREE.PlaneGeometry(3.8, 0.16);
    const alcoveLightBar = new THREE.Mesh(alcoveLightGeo, this.alcoveLightBarMat);
    alcoveLightBar.rotation.x = Math.PI / 2;
    alcoveLightBar.position.set(0, HALL_HEIGHT - 0.008, focalWallZ - 2.3);
    this.group.add(alcoveLightBar);

    const midHallLightGeo = new THREE.PlaneGeometry(0.11, totalLength * 0.56);
    const leftLightCove = new THREE.Mesh(midHallLightGeo, this.alcoveLightBarMat);
    leftLightCove.rotation.x = Math.PI / 2;
    leftLightCove.position.set(-halfW + 0.14, HALL_HEIGHT - 0.008, (backWallZ + focalWallZ) / 2);
    this.group.add(leftLightCove);

    // 3. Left & Right Long White-Cube Walls
    const sideWallGeo = new THREE.PlaneGeometry(totalLength, HALL_HEIGHT);
    const leftWall = new THREE.Mesh(sideWallGeo, this.wallSideMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-halfW, HALL_HEIGHT / 2, midZ);
    this.group.add(leftWall);

    const rightWall = new THREE.Mesh(sideWallGeo, this.wallSideMat);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(halfW, HALL_HEIGHT / 2, midZ);
    this.group.add(rightWall);

    // 4. Entry Back Wall & Rear Alcove Back Wall
    const endWallGeo = new THREE.PlaneGeometry(HALL_WIDTH, HALL_HEIGHT);
    const entryBackWall = new THREE.Mesh(endWallGeo, this.wallFrontMat);
    entryBackWall.rotation.y = Math.PI;
    entryBackWall.position.set(0, HALL_HEIGHT / 2, backWallZ);
    this.group.add(entryBackWall);

    const alcoveBackWall = new THREE.Mesh(endWallGeo, this.wallFrontMat);
    alcoveBackWall.position.set(0, HALL_HEIGHT / 2, alcoveBackZ);
    this.group.add(alcoveBackWall);

    // 5. Freestanding Hero End Focal Wall (flanked by 2.1m side passageways!)
    const focalDepth = 0.34;
    const focalGeo = new THREE.BoxGeometry(focalWallWidth, HALL_HEIGHT, focalDepth);
    const focalWall = new THREE.Mesh(focalGeo, this.wallFrontMat);
    focalWall.position.set(0, HALL_HEIGHT / 2, focalWallZ - focalDepth / 2);
    this.group.add(focalWall);

    // 6. Recessed Black Shadow-Gap Reveals (ceiling + floor perimeter channels)
    const ceilGapSideGeo = new THREE.BoxGeometry(0.025, 0.048, totalLength);
    const leftCeilGap = new THREE.Mesh(ceilGapSideGeo, this.shadowGapMat);
    leftCeilGap.position.set(-halfW + 0.004, HALL_HEIGHT - 0.024, midZ);
    this.group.add(leftCeilGap);

    const rightCeilGap = new THREE.Mesh(ceilGapSideGeo, this.shadowGapMat);
    rightCeilGap.position.set(halfW - 0.004, HALL_HEIGHT - 0.024, midZ);
    this.group.add(rightCeilGap);

    const floorGapSideGeo = new THREE.BoxGeometry(0.025, 0.032, totalLength);
    const leftFloorGap = new THREE.Mesh(floorGapSideGeo, this.shadowGapMat);
    leftFloorGap.position.set(-halfW + 0.004, 0.016, midZ);
    this.group.add(leftFloorGap);

    const rightFloorGap = new THREE.Mesh(floorGapSideGeo, this.shadowGapMat);
    rightFloorGap.position.set(halfW - 0.004, 0.016, midZ);
    this.group.add(rightFloorGap);

    const focalCeilGapGeo = new THREE.BoxGeometry(focalWallWidth + 0.01, 0.048, focalDepth + 0.01);
    const focalCeilGap = new THREE.Mesh(focalCeilGapGeo, this.shadowGapMat);
    focalCeilGap.position.set(0, HALL_HEIGHT - 0.024, focalWallZ - focalDepth / 2);
    this.group.add(focalCeilGap);

    const focalFloorGapGeo = new THREE.BoxGeometry(focalWallWidth + 0.01, 0.032, focalDepth + 0.01);
    const focalFloorGap = new THREE.Mesh(focalFloorGapGeo, this.shadowGapMat);
    focalFloorGap.position.set(0, 0.016, focalWallZ - focalDepth / 2);
    this.group.add(focalFloorGap);

    const alcoveFloorGapGeo = new THREE.BoxGeometry(HALL_WIDTH, 0.032, 0.025);
    const alcoveFloorGap = new THREE.Mesh(alcoveFloorGapGeo, this.shadowGapMat);
    alcoveFloorGap.position.set(0, 0.016, alcoveBackZ + 0.005);
    this.group.add(alcoveFloorGap);

    // 7. Rear Alcove Depth Props visible through left & right passageways
    const columnGeo = new THREE.CylinderGeometry(0.35, 0.35, HALL_HEIGHT, 32);
    const columnMesh = new THREE.Mesh(columnGeo, this.wallFrontMat);
    columnMesh.position.set(2.95, HALL_HEIGHT / 2, focalWallZ - 3.1);
    this.group.add(columnMesh);

    const colFloorGapGeo = new THREE.CylinderGeometry(0.355, 0.355, 0.03, 32);
    const colFloorGap = new THREE.Mesh(colFloorGapGeo, this.shadowGapMat);
    colFloorGap.position.set(2.95, 0.015, focalWallZ - 3.1);
    this.group.add(colFloorGap);

    const plinthH = 1.06;
    const plinthGeo = new THREE.BoxGeometry(0.66, plinthH, 0.66);
    const plinthMesh = new THREE.Mesh(plinthGeo, this.plinthMat);
    plinthMesh.position.set(-3.1, plinthH / 2, focalWallZ - 2.35);
    this.group.add(plinthMesh);

    const plinthShadowGeo = new THREE.BoxGeometry(0.67, 0.024, 0.67);
    const plinthShadow = new THREE.Mesh(plinthShadowGeo, this.shadowGapMat);
    plinthShadow.position.set(-3.1, 0.012, focalWallZ - 2.35);
    this.group.add(plinthShadow);

    // Sculptural ceramic/bronze vessel perched on rear plinth
    const vesselBodyGeo = new THREE.CylinderGeometry(0.11, 0.085, 0.32, 24);
    const vesselNeckGeo = new THREE.CylinderGeometry(0.055, 0.08, 0.12, 24);
    const vesselBody = new THREE.Mesh(vesselBodyGeo, this.vesselMat);
    vesselBody.position.set(-3.1, plinthH + 0.16, focalWallZ - 2.35);
    this.group.add(vesselBody);

    const vesselNeck = new THREE.Mesh(vesselNeckGeo, this.vesselMat);
    vesselNeck.position.set(-3.1, plinthH + 0.38, focalWallZ - 2.35);
    this.group.add(vesselNeck);

    // 8. Continuous Overhead Ceiling Track Rails
    const railStartZ = backWallZ - 1.4;
    const railEndZ = focalWallZ + 1.4;
    const railLen = railStartZ - railEndZ;
    const railMidZ = (railStartZ + railEndZ) / 2;
    const railX = halfW - TRACK_INSET;
    const railY = HALL_HEIGHT - 0.045;

    const sideRailGeo = new THREE.BoxGeometry(0.045, 0.04, railLen);
    const leftRail = new THREE.Mesh(sideRailGeo, this.trackRailMat);
    leftRail.position.set(-railX, railY, railMidZ);
    this.group.add(leftRail);

    const rightRail = new THREE.Mesh(sideRailGeo, this.trackRailMat);
    rightRail.position.set(railX, railY, railMidZ);
    this.group.add(rightRail);

    // Cross track bar connecting left & right rails in front of Focal Wall
    const crossRailGeo = new THREE.BoxGeometry(railX * 2 + 0.045, 0.04, 0.045);
    const crossRail = new THREE.Mesh(crossRailGeo, this.trackRailMat);
    crossRail.position.set(0, railY, focalWallZ + 1.65);
    this.group.add(crossRail);
  }

  rebuild(metrics: HallMetrics, theme: RoomTheme): void {
    this.metrics = metrics;
    this.floorRepeatX = HALL_WIDTH / 4.2;
    this.floorRepeatZ = Math.max(2, metrics.totalLength / 4.2);
    this.sideWallRepeat = Math.max(2, Math.round(metrics.totalLength / 5));

    this.applyTheme(theme);
    this.buildGeometry();
  }

  applyTheme(theme: RoomTheme): void {
    this.theme = theme;
    const p = ROOM_PALETTE[theme];

    this.wallSideMat.map?.dispose();
    this.wallSideMat.map = makeWhiteCubeWallTexture(theme, this.sideWallRepeat, this.maxAniso);
    this.wallSideMat.needsUpdate = true;

    this.wallFrontMat.map?.dispose();
    this.wallFrontMat.map = makeWhiteCubeWallTexture(theme, 2, this.maxAniso);
    this.wallFrontMat.needsUpdate = true;

    this.floorMat.map?.dispose();
    this.floorMat.map = makePolishedConcreteTexture(
      theme,
      this.floorRepeatX,
      this.floorRepeatZ,
      this.maxAniso
    );
    this.floorMat.roughness = theme === 'nocturne' ? 0.3 : 0.36;
    this.floorMat.needsUpdate = true;

    this.ceilingMat.color.set(p.ceiling);
    this.shadowGapMat.color.set(p.shadowGap);
    this.trackRailMat.color.set(p.trackRail);
    this.plinthMat.color.set(p.plinth);
    this.vesselMat.color.set(p.vessel);
    this.alcoveLightBarMat.color.set(theme === 'nocturne' ? '#4C4334' : '#FFFFFF');
  }
}
