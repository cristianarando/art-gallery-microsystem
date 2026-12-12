import * as THREE from 'three';
import {
  EYE_Y,
  type ArtworkSlot,
  type HallMetrics,
  type HallPose,
  type WalkPath
} from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return 1;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function getGlanceLead(portraitSmall: boolean): number {
  return portraitSmall ? 3.55 : 3.35;
}

export function buildWalkPath(
  slots: ArtworkSlot[],
  metrics: HallMetrics,
  portraitSmall: boolean
): WalkPath {
  const startZ = Math.min(metrics.backWallZ - 2.0, metrics.entryZ + 0.45);
  const endSlot = slots.find((s) => s.wall === 'end');
  const endZ = endSlot
    ? endSlot.anchorZ + (portraitSmall ? 4.35 : 4.55)
    : slots.length > 0
      ? slots[slots.length - 1].anchorZ + 2.4
      : startZ - 2.0;

  const lead = getGlanceLead(portraitSmall);
  const glances = slots.map((slot) => ({
    slotIndex: slot.index,
    wall: slot.wall,
    anchorZ: slot.anchorZ,
    peakZ: slot.wall === 'end' ? endZ : slot.anchorZ + lead
  }));

  return {
    startZ,
    endZ: Math.min(startZ, endZ),
    glances
  };
}

export function getWalkZForSlot(
  slot: ArtworkSlot,
  path: WalkPath,
  portraitSmall: boolean
): number {
  const lead = getGlanceLead(portraitSmall);
  const desired = slot.wall === 'end' ? path.endZ : slot.anchorZ + lead;
  return clamp(desired, path.endZ, path.startZ);
}

export function sampleContinuousWalkPose(
  path: WalkPath,
  walkZ: number,
  portraitSmall: boolean
): HallPose {
  const z = clamp(walkZ, path.endZ, path.startZ);
  const sigma = portraitSmall ? 1.18 : 1.28;

  let yawSum = 0;
  let weightSum = 0;
  for (const g of path.glances) {
    if (g.wall === 'end') continue;
    const d = (z - g.peakZ) / sigma;
    const w = Math.exp(-d * d);
    const sign = g.wall === 'left' ? -1 : 1;
    yawSum += sign * w;
    weightSum += w;
  }

  // Smooth C² entrance and end-wall settle envelopes
  const entryEnv = smoothstep(path.startZ + 0.05, path.startZ - 0.85, z);
  const endEnv = smoothstep(path.endZ - 0.05, path.endZ + 2.0, z);
  const normalized = weightSum > 1 ? yawSum / weightSum : yawSum;
  const effectiveBias = normalized * entryEnv * endEnv;

  const maxYaw = portraitSmall ? 0.88 : 0.7;
  const maxLatX = portraitSmall ? 0.2 : 0.26;

  return {
    x: -effectiveBias * maxLatX,
    y: portraitSmall ? EYE_Y - 0.04 : EYE_Y,
    z,
    yaw: effectiveBias * maxYaw,
    pitch: portraitSmall ? -0.025 : -0.015
  };
}

export function getFocusPose(slot: ArtworkSlot, portraitSmall: boolean): HallPose {
  const dist = portraitSmall
    ? clamp(Math.max(slot.heightM * 2.15, slot.widthM * 2.25), 3.2, 4.85)
    : clamp(Math.max(slot.heightM * 1.92, slot.widthM * 1.58), 2.95, 4.45);
  const y = portraitSmall ? slot.anchorY - 0.44 : slot.anchorY - 0.16;
  const pitch = portraitSmall ? -0.045 : -0.025;

  if (slot.wall === 'left') {
    return { x: slot.anchorX + dist, y, z: slot.anchorZ, yaw: -Math.PI / 2, pitch };
  }
  if (slot.wall === 'right') {
    return { x: slot.anchorX - dist, y, z: slot.anchorZ, yaw: Math.PI / 2, pitch };
  }
  return { x: slot.anchorX, y, z: slot.anchorZ + dist, yaw: 0, pitch };
}

export function applyHallCameraPose(camera: THREE.PerspectiveCamera, pose: HallPose): void {
  camera.position.set(pose.x, pose.y, pose.z);
  camera.lookAt(
    pose.x + Math.sin(pose.yaw),
    pose.y + pose.pitch,
    pose.z - Math.cos(pose.yaw)
  );
}

export function getProjectedArtworkRect(
  camera: THREE.PerspectiveCamera,
  slot: ArtworkSlot
): DOMRect {
  camera.updateMatrixWorld();
  slot.printMesh.updateWorldMatrix(true, false);

  const corners = [
    new THREE.Vector3(-0.5, -0.5, 0),
    new THREE.Vector3(0.5, -0.5, 0),
    new THREE.Vector3(-0.5, 0.5, 0),
    new THREE.Vector3(0.5, 0.5, 0)
  ];

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const c of corners) {
    c.applyMatrix4(slot.printMesh.matrixWorld).project(camera);
    const sx = (c.x * 0.5 + 0.5) * window.innerWidth;
    const sy = (-c.y * 0.5 + 0.5) * window.innerHeight;
    if (sx < minX) minX = sx;
    if (sy < minY) minY = sy;
    if (sx > maxX) maxX = sx;
    if (sy > maxY) maxY = sy;
  }

  return new DOMRect(minX, minY, Math.max(1, maxX - minX), Math.max(1, maxY - minY));
}
