import { MapId } from '@shared/types';

export interface MapTexturePack {
  rockPattern: CanvasPattern | null;
  steelPattern: CanvasPattern | null;
  bridgePattern: CanvasPattern | null;
  cratePattern: CanvasPattern | null;
  bunkerWallPattern: CanvasPattern | null;
  hazardPattern: CanvasPattern | null;
}

// Deterministic pseudo-random for crisp consistent hand-drawn grit
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function buildRockTile(mapId: MapId): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(128, 128);
  const seedMap: Record<MapId, number> = { outpost: 101, hightower: 202, catacombs: 303, subzero: 404, boneyard: 505 };
  const rand = mulberry32(seedMap[mapId]);

  const palette: Record<MapId, { base: string; dark: string; light: string }> = {
    outpost: { base: '#3d3932', dark: '#26231e', light: '#575146' },
    hightower: { base: '#3a4149', dark: '#252b31', light: '#515a64' },
    catacombs: { base: '#2b2422', dark: '#191413', light: '#443632' },
    subzero: { base: '#3b4956', dark: '#25313b', light: '#6c8599' },
    boneyard: { base: '#5c4732', dark: '#3b2c1e', light: '#7d6245' },
  };
  const { base, dark, light } = palette[mapId];

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 128, 128);

  // Layered rocky strata bands
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = rand() > 0.5 ? dark : light;
    ctx.globalAlpha = 0.25 + rand() * 0.22;
    const x = rand() * 128;
    const y = rand() * 128;
    const w = 18 + rand() * 44;
    const h = 8 + rand() * 20;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y + (rand() - 0.5) * 8);
    ctx.lineTo(x + w * 0.85, y + h);
    ctx.lineTo(x - w * 0.1, y + h * 0.9);
    ctx.closePath();
    ctx.fill();
  }

  // Hand-inked comic fissures & jagged cracks
  ctx.globalAlpha = 0.52;
  ctx.strokeStyle = '#121316';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 14; i++) {
    let x = rand() * 128;
    let y = rand() * 128;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 3; s++) {
      x += (rand() - 0.5) * 26;
      y += (rand() - 0.35) * 18;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Fine gritty pebble stippling & comic cross-hatching
  for (let i = 0; i < 95; i++) {
    ctx.fillStyle = rand() > 0.45 ? '#151618' : light;
    ctx.globalAlpha = 0.18 + rand() * 0.28;
    ctx.fillRect(rand() * 128, rand() * 128, 1.5 + rand() * 2.5, 1.5 + rand() * 2.5);
  }

  // Catacombs subtle magma veins
  if (mapId === 'catacombs') {
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = '#c2410c';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 4; i++) {
      const x = rand() * 128;
      const y = rand() * 128;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 28, y + 14 + rand() * 16);
      ctx.stroke();
    }
  }

  ctx.globalAlpha = 1;
  return c;
}

function buildSteelTile(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(128, 64);
  const rand = mulberry32(404);

  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, '#4d565e');
  grad.addColorStop(0.5, '#3b4249');
  grad.addColorStop(1, '#2b3137');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 64);

  // Panel seams
  ctx.strokeStyle = '#1b2025';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 62, 62);
  ctx.strokeRect(65, 1, 62, 62);

  // Subtle top bevel highlight inside panels
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.14)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(3, 3); ctx.lineTo(61, 3);
  ctx.moveTo(67, 3); ctx.lineTo(125, 3);
  ctx.stroke();

  // Grime & brushed metal scratches
  for (let i = 0; i < 36; i++) {
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(15, 20, 26, 0.28)' : 'rgba(203, 213, 225, 0.12)';
    ctx.lineWidth = 1;
    const x = rand() * 128;
    const y = rand() * 64;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 8 + rand() * 18, y + (rand() - 0.5) * 3);
    ctx.stroke();
  }

  // Corner steel rivets
  const rivets = [
    [9, 9], [55, 9], [9, 55], [55, 55],
    [73, 9], [119, 9], [73, 55], [119, 55],
  ];
  for (const [rx, ry] of rivets) {
    ctx.fillStyle = '#1a1f24';
    ctx.beginPath();
    ctx.arc(rx + 0.8, ry + 0.8, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#75828e';
    ctx.beginPath();
    ctx.arc(rx, ry, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  return c;
}

function buildBridgeTile(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(64, 32);
  ctx.fillStyle = '#2d3339';
  ctx.fillRect(0, 0, 64, 32);

  // Steel diamond-truss cross-bracing inside catwalk
  ctx.strokeStyle = '#181c20';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 28); ctx.lineTo(16, 6); ctx.lineTo(32, 28); ctx.lineTo(48, 6); ctx.lineTo(64, 28);
  ctx.stroke();
  ctx.strokeStyle = '#5a6570';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, 26); ctx.lineTo(16, 4); ctx.lineTo(32, 26); ctx.lineTo(48, 4); ctx.lineTo(64, 26);
  ctx.stroke();

  // Top & bottom I-beam flange
  ctx.fillStyle = '#4f5963';
  ctx.fillRect(0, 0, 64, 6);
  ctx.fillStyle = '#1e2429';
  ctx.fillRect(0, 27, 64, 5);
  return c;
}

function buildCrateTile(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(64, 64);
  const rand = mulberry32(505);
  ctx.fillStyle = '#6c5334';
  ctx.fillRect(0, 0, 64, 64);

  // Horizontal wooden planks
  for (let y = 0; y < 64; y += 16) {
    ctx.fillStyle = y % 32 === 0 ? '#765b39' : '#634b2e';
    ctx.fillRect(0, y, 64, 15);
    ctx.fillStyle = '#2c2012';
    ctx.fillRect(0, y + 15, 64, 1.5);
  }
  // Wood grain streaks
  ctx.strokeStyle = 'rgba(35, 24, 12, 0.25)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 24; i++) {
    const y = rand() * 64;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(64, y + (rand() - 0.5) * 3);
    ctx.stroke();
  }
  return c;
}

function buildBunkerWallTile(mapId: MapId): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(128, 128);
  const rand = mulberry32(mapId === 'catacombs' ? 707 : mapId === 'subzero' ? 808 : 606);

  ctx.fillStyle =
    mapId === 'catacombs' ? '#1c1716' :
    mapId === 'subzero' ? '#1f2b36' :
    mapId === 'boneyard' ? '#2d231a' : '#252a2e';
  ctx.fillRect(0, 0, 128, 128);

  // Concrete bunker wall blocks / corrugated panels
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 1.5;
  for (let y = 0; y < 128; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y); ctx.lineTo(128, y);
    ctx.stroke();
    const off = (y / 32) % 2 === 0 ? 0 : 32;
    for (let x = off; x < 128; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(x, y + 32);
      ctx.stroke();
    }
  }

  // Subtle damp/grime patches
  for (let i = 0; i < 20; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.03)';
    ctx.fillRect(rand() * 128, rand() * 128, 12 + rand() * 24, 10 + rand() * 18);
  }
  return c;
}

function buildHazardTile(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(24, 12);
  ctx.fillStyle = '#c59224';
  ctx.fillRect(0, 0, 24, 12);
  ctx.fillStyle = '#1b1d20';
  ctx.beginPath();
  ctx.moveTo(0, 12); ctx.lineTo(10, 0); ctx.lineTo(20, 0); ctx.lineTo(10, 12);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(20, 12); ctx.lineTo(24, 7); ctx.lineTo(24, 12);
  ctx.closePath();
  ctx.fill();
  return c;
}

const cache = new Map<MapId, MapTexturePack>();

export function getMapTextures(ctx: CanvasRenderingContext2D, mapId: MapId): MapTexturePack {
  const existing = cache.get(mapId);
  if (existing) return existing;

  const pack: MapTexturePack = {
    rockPattern: ctx.createPattern(buildRockTile(mapId), 'repeat'),
    steelPattern: ctx.createPattern(buildSteelTile(), 'repeat'),
    bridgePattern: ctx.createPattern(buildBridgeTile(), 'repeat'),
    cratePattern: ctx.createPattern(buildCrateTile(), 'repeat'),
    bunkerWallPattern: ctx.createPattern(buildBunkerWallTile(mapId), 'repeat'),
    hazardPattern: ctx.createPattern(buildHazardTile(), 'repeat'),
  };
  cache.set(mapId, pack);
  return pack;
}
