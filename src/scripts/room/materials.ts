import * as THREE from 'three';
import type { Artwork } from '../../types/gallery';
import type { RoomTheme } from './types';

export interface ThemePalette {
  bg: string;
  fog: string;
  wallTop: string;
  wallMid: string;
  wallBottom: string;
  ceiling: string;
  concreteBase: string;
  concreteDark: string;
  concreteLight: string;
  shadowGap: string;
  trackRail: string;
  fixtureBody: string;
  fixtureInner: string;
  fixtureLens: string;
  frameStd: string;
  frameFeat: string;
  plinth: string;
  vessel: string;
  skylightFill: string;
}

export const ROOM_PALETTE: Record<RoomTheme, ThemePalette> = {
  daylight: {
    bg: '#ECEBE7',
    fog: '#ECEBE7',
    wallTop: '#F0F0EE',
    wallMid: '#F6F6F4',
    wallBottom: '#EAEAE6',
    ceiling: '#F3F3F0',
    concreteBase: '#C7C5BF',
    concreteDark: '#B2AFA8',
    concreteLight: '#D8D6D0',
    shadowGap: '#1E1E1C',
    trackRail: '#2A2A28',
    fixtureBody: '#E9E8E4',
    fixtureInner: '#1B1B19',
    fixtureLens: '#FFF7E4',
    frameStd: '#A38152',
    frameFeat: '#1C1B1A',
    plinth: '#F4F4F1',
    vessel: '#1A3461',
    skylightFill: '#FAFAF7'
  },
  nocturne: {
    bg: '#10100F',
    fog: '#10100F',
    wallTop: '#141412',
    wallMid: '#1C1C1A',
    wallBottom: '#121210',
    ceiling: '#0F0F0E',
    concreteBase: '#1F1F1D',
    concreteDark: '#161614',
    concreteLight: '#282825',
    shadowGap: '#070706',
    trackRail: '#191917',
    fixtureBody: '#2A2A27',
    fixtureInner: '#0C0C0B',
    fixtureLens: '#FFE6B8',
    frameStd: '#403B34',
    frameFeat: '#C5A059',
    plinth: '#232321',
    vessel: '#8E6D3B',
    skylightFill: '#242320'
  }
};

function seededNoise(i: number, mod: number): number {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return Math.floor((x - Math.floor(x)) * mod);
}

export function makeWhiteCubeWallTexture(
  theme: RoomTheme,
  repeatX: number,
  maxAniso = 4
): THREE.CanvasTexture {
  const p = ROOM_PALETTE[theme];
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, p.wallTop);
  grad.addColorStop(0.18, p.wallMid);
  grad.addColorStop(0.84, p.wallMid);
  grad.addColorStop(1, p.wallBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle matte museum drywall/plaster micro-texture (very restrained)
  ctx.fillStyle = theme === 'nocturne' ? 'rgba(255,255,255,0.015)' : 'rgba(25,24,22,0.012)';
  for (let i = 0; i < 900; i++) {
    const gx = seededNoise(i * 3 + 1, 512);
    const gy = seededNoise(i * 3 + 2, 512);
    ctx.fillRect(gx, gy, 2, 1);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(Math.max(1, repeatX), 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makePolishedConcreteTexture(
  theme: RoomTheme,
  repeatX: number,
  repeatZ: number,
  maxAniso = 8
): THREE.CanvasTexture {
  const p = ROOM_PALETTE[theme];
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = p.concreteBase;
  ctx.fillRect(0, 0, 1024, 1024);

  // Seamless troweled mineral mottling using mirrored tileable radial patches
  const patchCount = 48;
  for (let i = 0; i < patchCount; i++) {
    const cx = seededNoise(i * 5 + 11, 1024);
    const cy = seededNoise(i * 5 + 17, 1024);
    const r = 90 + seededNoise(i * 5 + 23, 180);
    const isLight = i % 2 === 0;
    const tone = isLight ? p.concreteLight : p.concreteDark;

    for (const ox of [-1024, 0, 1024]) {
      for (const oy of [-1024, 0, 1024]) {
        const px = cx + ox;
        const py = cy + oy;
        if (px + r < 0 || px - r > 1024 || py + r < 0 || py - r > 1024) continue;
        const g = ctx.createRadialGradient(px, py, 0, px, py, r);
        g.addColorStop(0, isLight ? `${tone}48` : `${tone}42`);
        g.addColorStop(1, `${tone}00`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Fine honed mineral speckle
  ctx.fillStyle =
    theme === 'nocturne' ? 'rgba(255,255,255,0.022)' : 'rgba(42,40,38,0.032)';
  for (let i = 0; i < 2400; i++) {
    const gx = seededNoise(i * 7 + 3, 1024);
    const gy = seededNoise(i * 7 + 5, 1024);
    ctx.fillRect(gx, gy, 1.5, 1.5);
  }

  // Subtle architectural concrete expansion joints (2x2 slab grid)
  ctx.strokeStyle =
    theme === 'nocturne' ? 'rgba(0,0,0,0.34)' : 'rgba(56,54,50,0.16)';
  ctx.lineWidth = 2;
  for (const pos of [0, 512]) {
    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, 1024);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, pos);
    ctx.lineTo(1024, pos);
    ctx.stroke();
  }

  // Crisp subtle highlight beside expansion joints
  ctx.strokeStyle =
    theme === 'nocturne' ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1;
  for (const pos of [2, 514]) {
    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, 1024);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, pos);
    ctx.lineTo(1024, pos);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatZ);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeWallWashTexture(theme: RoomTheme): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 512);

  // Parabolic downward light beam clipped into a soft conical wall-wash scallop
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(116, 10);
  ctx.quadraticCurveTo(22, 160, 10, 495);
  ctx.lineTo(246, 495);
  ctx.quadraticCurveTo(234, 160, 140, 10);
  ctx.closePath();

  const vGrad = ctx.createLinearGradient(0, 8, 0, 500);
  if (theme === 'nocturne') {
    vGrad.addColorStop(0, 'rgba(255, 232, 184, 0.72)');
    vGrad.addColorStop(0.18, 'rgba(255, 228, 178, 0.56)');
    vGrad.addColorStop(0.55, 'rgba(255, 222, 168, 0.28)');
    vGrad.addColorStop(0.85, 'rgba(255, 214, 152, 0.08)');
    vGrad.addColorStop(1, 'rgba(255, 214, 152, 0)');
  } else {
    vGrad.addColorStop(0, 'rgba(255, 253, 246, 0.62)');
    vGrad.addColorStop(0.24, 'rgba(255, 252, 242, 0.44)');
    vGrad.addColorStop(0.62, 'rgba(255, 250, 238, 0.20)');
    vGrad.addColorStop(1, 'rgba(255, 250, 238, 0)');
  }

  ctx.filter = 'blur(14px)';
  ctx.fillStyle = vGrad;
  ctx.fill();
  ctx.restore();

  // Horizontal feathering mask so edges dissolve completely into plaster
  ctx.globalCompositeOperation = 'destination-in';
  const hMask = ctx.createLinearGradient(0, 0, 256, 0);
  hMask.addColorStop(0, 'rgba(255,255,255,0)');
  hMask.addColorStop(0.18, 'rgba(255,255,255,0.65)');
  hMask.addColorStop(0.5, 'rgba(255,255,255,1)');
  hMask.addColorStop(0.82, 'rgba(255,255,255,0.65)');
  hMask.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hMask;
  ctx.fillRect(0, 0, 256, 512);

  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeArtworkShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  ctx.filter = 'blur(14px)';
  ctx.fillStyle = 'rgba(18, 17, 15, 0.34)';
  ctx.fillRect(28, 28, 200, 200);
  ctx.filter = 'none';

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function drawMuseumLabelCanvas(
  labelCanvas: HTMLCanvasElement,
  work: Artwork,
  theme: RoomTheme
): void {
  const ctx = labelCanvas.getContext('2d')!;
  ctx.clearRect(0, 0, 640, 260);
  const inkMain = theme === 'nocturne' ? '#F4F1EA' : '#171615';
  const inkAccent =
    work.status === 'sold_out' || work.discountPercent > 0
      ? theme === 'nocturne'
        ? '#E69A9F'
        : '#8C2F39'
      : theme === 'nocturne'
        ? '#C5A059'
        : '#9A7B4F';

  ctx.fillStyle = inkMain;
  ctx.textBaseline = 'alphabetic';

  ctx.globalAlpha = 0.88;
  ctx.font = '500 50px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(work.artist, 28, 80);

  ctx.globalAlpha = 1;
  ctx.font = 'italic 500 52px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(work.title, 28, 146);

  const badgeParts: string[] = [String(work.year)];
  if (work.status === 'sold_out' || work.editionStock <= 0) {
    badgeParts.push('COLLECTED');
  } else if (work.artworkType === 'original') {
    badgeParts.push('ORIGINAL 1/1');
  } else if (work.discountPercent > 0) {
    badgeParts.push(`${work.discountPercent}% OFF`);
  } else if (work.featured) {
    badgeParts.push('CURATED');
  } else {
    badgeParts.push('ARCHIVAL PRINT');
  }

  ctx.globalAlpha = 0.92;
  ctx.fillStyle = inkAccent;
  ctx.font = '500 28px "DM Mono", ui-monospace, monospace';
  ctx.fillText(badgeParts.join(' · '), 28, 212);
  ctx.globalAlpha = 1;
}
