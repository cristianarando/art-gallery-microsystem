import type * as THREE from 'three';

export const HALL_WIDTH = 9.0;
export const HALL_HEIGHT = 4.5;
export const SIDE_STEP = 3.8;
export const EYE_Y = 1.72;
export const TRACK_INSET = 1.55;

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
