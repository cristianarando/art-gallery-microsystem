import type * as THREE from 'three';

export const HALL_WIDTH = 7.2;
export const HALL_HEIGHT = 4.1;
export const SIDE_STEP = 2.75;
export const EYE_Y = 1.68;
export const TRACK_INSET = 1.25;

export type RoomTheme = 'daylight' | 'nocturne';
export type WallSide = 'left' | 'right' | 'end';

export interface HallPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
}

export interface HallMetrics {
  sideCount: number;
  entryZ: number;
  backWallZ: number;
  focalWallZ: number;
  focalWallWidth: number;
  alcoveBackZ: number;
  totalLength: number;
}

export interface WalkWaypoint {
  s: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
}

export interface GlanceNode {
  slotIndex: number;
  wall: WallSide;
  peakZ: number;
  anchorZ: number;
}

export interface WalkPath {
  startZ: number;
  endZ: number;
  glances: GlanceNode[];
}

export interface ArtworkSlot {
  index: number;
  wall: WallSide;
  artworkId: number;
  anchorX: number;
  anchorY: number;
  anchorZ: number;
  widthM: number;
  heightM: number;
  baseHeightM: number;
  isEndWall: boolean;
  group: THREE.Group;
  printMesh: THREE.Mesh;
  frameMesh: THREE.Mesh;
  shadowMesh: THREE.Mesh;
  washMesh: THREE.Mesh;
  washMat: THREE.MeshBasicMaterial;
  labelMesh: THREE.Mesh;
  fixtureGroup: THREE.Group;
  spotPositions: THREE.Vector3[];
  spotTargetWorld: THREE.Vector3;
}
