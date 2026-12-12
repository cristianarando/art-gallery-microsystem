import * as THREE from 'three';
import {
  EYE_Y,
  type ArtworkSlot,
  type HallMetrics,
  type HallPose,
  type WalkWaypoint
} from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function buildWalkWaypoints(
  slots: ArtworkSlot[],
  metrics: HallMetrics,
  portraitSmall: boolean
): WalkWaypoint[] {
  const waypoints: WalkWaypoint[] = [
    {
      s: 0,
      x: 0,
      y: portraitSmall ? 1.68 : EYE_Y,
      z: metrics.entryZ,
      yaw: 0,
      pitch: portraitSmall ? -0.04 : -0.02
    }
  ];

  slots.forEach((slot, idx) => {
    const s = idx + 1;
    if (slot.wall === 'end') {
      const dist = portraitSmall
        ? Math.max(5.4, slot.widthM * 2.3)
        : Math.max(5.8, slot.widthM * 2.35);
      waypoints.push({
        s,
        x: 0,
        y: portraitSmall ? 1.64 : EYE_Y,
        z: slot.anchorZ + dist,
        yaw: 0,
        pitch: portraitSmall ? -0.04 : 0
      });
      return;
    }

    const dirX = slot.wall === 'left' ? 1 : -1;
    const lookSign = slot.wall === 'left' ? -1 : 1;
    waypoints.push({
      s,
      x: dirX * (portraitSmall ? 0.42 : 0.55),
      y: portraitSmall ? 1.66 : EYE_Y,
      z: slot.anchorZ + (portraitSmall ? 3.45 : 3.2),
      yaw: lookSign * (portraitSmall ? 0.92 : 0.78),
      pitch: portraitSmall ? -0.03 : -0.015
    });
  });

  return waypoints;
}

export function sampleWalkPose(waypoints: WalkWaypoint[], s: number): HallPose {
  if (waypoints.length === 0) {
    return { x: 0, y: EYE_Y, z: 4.5, yaw: 0, pitch: 0 };
  }
  const clamped = clamp(s, 0, waypoints.length - 1);
  const i0 = Math.floor(clamped);
  const i1 = Math.min(waypoints.length - 1, i0 + 1);
  if (i0 === i1) {
    const wp = waypoints[i0];
    return { x: wp.x, y: wp.y, z: wp.z, yaw: wp.yaw, pitch: wp.pitch };
  }

  const t = clamped - i0;
  const smooth = t * t * (3 - 2 * t);
  const zBlend = 0.65 * t + 0.35 * smooth;
  const a = waypoints[i0];
  const b = waypoints[i1];

  return {
    x: lerp(a.x, b.x, smooth),
    y: lerp(a.y, b.y, smooth),
    z: lerp(a.z, b.z, zBlend),
    yaw: lerp(a.yaw, b.yaw, smooth),
    pitch: lerp(a.pitch, b.pitch, smooth)
  };
}

export function getFocusPose(slot: ArtworkSlot, portraitSmall: boolean): HallPose {
  const dist = portraitSmall
    ? clamp(Math.max(slot.heightM * 2.12, slot.widthM * 2.2), 3.7, 5.8)
    : clamp(Math.max(slot.heightM * 1.76, slot.widthM * 1.44), 2.95, 4.95);
  const y = portraitSmall ? slot.anchorY - 0.5 : slot.anchorY - 0.24;
  const pitch = portraitSmall ? -0.045 : -0.055;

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

  // printMesh has unit PlaneGeometry(1,1) scaled by (widthM, heightM, 1)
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
