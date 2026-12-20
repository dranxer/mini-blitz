export type WeaponId =
  | 'pistol'
  | 'uzi'
  | 'rifle'
  | 'shotgun'
  | 'sniper'
  | 'rpg'
  | 'flamethrower'
  | 'sawgun'
  | 'laser'
  | 'minigun';
export type HatId = 'helmet' | 'beret' | 'nvg' | 'bandana' | 'cyber' | 'skull' | 'crown';
export type JetpackSkinId = 'standard' | 'gold' | 'plasma';
export type MapId = 'outpost' | 'hightower' | 'catacombs' | 'subzero' | 'boneyard';
export type GameMode = 'ffa' | 'tdm' | 'koth';
export type BotDifficulty = 'recruit' | 'veteran' | 'insane';
export type TeamId = 'none' | 'alpha' | 'bravo';

export const QUICK_EMOTES = [
  { key: '1', text: 'NICE SHOT!' },
  { key: '2', text: 'INCOMING!' },
  { key: '3', text: 'HAHAHA!' },
  { key: '4', text: 'GG SQUAD!' },
];

export interface SoldierAvatar {
  suitColor: string;
  vestColor: string;
  skinColor: string;
  hat: HatId;
  jetpack: JetpackSkinId;
}

export interface CosmeticItem {
  id: string;
  category: 'hat' | 'jetpack';
  value: string;
  name: string;
  price: number;
  icon: string;
}

export const COSMETIC_CATALOG: CosmeticItem[] = [
  { id: 'hat_helmet', category: 'hat', value: 'helmet', name: 'Combat Helmet', price: 0, icon: '🪖' },
  { id: 'hat_bandana', category: 'hat', value: 'bandana', name: 'Rambo Bandana', price: 0, icon: '🎀' },
  { id: 'hat_beret', category: 'hat', value: 'beret', name: 'Commando Beret', price: 120, icon: '🎖️' },
  { id: 'hat_nvg', category: 'hat', value: 'nvg', name: 'Night-Vision', price: 160, icon: '🥽' },
  { id: 'hat_skull', category: 'hat', value: 'skull', name: 'Ghost Skull', price: 200, icon: '💀' },
  { id: 'hat_cyber', category: 'hat', value: 'cyber', name: 'Cyber Visor', price: 220, icon: '🕶️' },
  { id: 'hat_crown', category: 'hat', value: 'crown', name: 'Warlord Crown', price: 280, icon: '👑' },

  { id: 'jp_standard', category: 'jetpack', value: 'standard', name: 'Militia Steel', price: 0, icon: '🚀' },
  { id: 'jp_gold', category: 'jetpack', value: 'gold', name: 'Golden Turbo', price: 180, icon: '⚡' },
  { id: 'jp_plasma', category: 'jetpack', value: 'plasma', name: 'Cyan Plasma', price: 220, icon: '💠' },
];

export const SUIT_PALETTES = [
  { name: 'Ranger Olive', suit: '#4f5d38', vest: '#2a331d' },
  { name: 'Spec-Ops Black', suit: '#2e343b', vest: '#171b1f' },
  { name: 'Desert Khaki', suit: '#9a8458', vest: '#54462c' },
  { name: 'Crimson Squad', suit: '#8c2d2d', vest: '#4a1717' },
  { name: 'Arctic Recon', suit: '#aeb8be', vest: '#465058' },
  { name: 'Navy Seal', suit: '#2d4660', vest: '#172636' },
];

export const DEFAULT_AVATAR: SoldierAvatar = {
  suitColor: '#4f5d38',
  vestColor: '#2a331d',
  skinColor: '#dfb186',
  hat: 'helmet',
  jetpack: 'standard',
};

export interface WeaponDef {
  id: WeaponId;
  name: string;
  shortName: string;
  damage: number;
  fireRateMs: number;
  speed: number;
  spread: number;
  pellets: number;
  magSize: number;
  reloadMs: number;
  recoil: number;
  range: number;
  color: string;
  length: number;
  explosive?: boolean;
  flame?: boolean;
  laserSight?: boolean;
  beam?: boolean;
  bounces?: number;
  dualWieldable?: boolean;
  selfKnockback?: number;
  zoomOut?: number;
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  pistol: {
    id: 'pistol', name: 'M9 TACTICAL', shortName: 'M9',
    damage: 18, fireRateMs: 240, speed: 980, spread: 0.04, pellets: 1,
    magSize: 12, reloadMs: 950, recoil: 4, range: 650, color: '#fde047', length: 22,
    dualWieldable: true,
  },
  uzi: {
    id: 'uzi', name: 'MICRO UZI', shortName: 'UZI',
    damage: 11, fireRateMs: 78, speed: 1050, spread: 0.11, pellets: 1,
    magSize: 32, reloadMs: 1300, recoil: 3.5, range: 600, color: '#fbbf24', length: 24,
    dualWieldable: true,
  },
  rifle: {
    id: 'rifle', name: 'M4A1 CARBINE', shortName: 'M4A1',
    damage: 19, fireRateMs: 115, speed: 1220, spread: 0.045, pellets: 1,
    magSize: 28, reloadMs: 1450, recoil: 5, range: 850, color: '#fef08a', length: 34,
  },
  shotgun: {
    id: 'shotgun', name: 'COMBAT PUMP', shortName: 'SHOTGUN',
    damage: 15, fireRateMs: 650, speed: 940, spread: 0.24, pellets: 6,
    magSize: 6, reloadMs: 1600, recoil: 11, range: 430, color: '#fb923c', length: 32,
  },
  sniper: {
    id: 'sniper', name: 'AWP SNIPER', shortName: 'SNIPER',
    damage: 86, fireRateMs: 1050, speed: 1900, spread: 0.004, pellets: 1,
    magSize: 5, reloadMs: 1800, recoil: 14, range: 1450, color: '#f43f5e', length: 44,
    laserSight: true, zoomOut: 0.82,
  },
  rpg: {
    id: 'rpg', name: 'ROCKET LAUNCHER', shortName: 'RPG',
    damage: 92, fireRateMs: 1380, speed: 640, spread: 0.02, pellets: 1,
    magSize: 3, reloadMs: 2050, recoil: 16, range: 1100, color: '#ef4444', length: 40,
    explosive: true,
  },
  flamethrower: {
    id: 'flamethrower', name: 'PYRO FLAMER', shortName: 'FLAMER',
    damage: 11, fireRateMs: 55, speed: 460, spread: 0.2, pellets: 2,
    magSize: 45, reloadMs: 1650, recoil: 1.5, range: 310, color: '#f97316', length: 34,
    flame: true,
  },
  sawgun: {
    id: 'sawgun', name: 'RIPSAW LAUNCHER', shortName: 'SAWGUN',
    damage: 48, fireRateMs: 420, speed: 780, spread: 0.03, pellets: 1,
    magSize: 8, reloadMs: 1700, recoil: 8, range: 1300, color: '#e2e8f0', length: 34,
    bounces: 4,
  },
  laser: {
    id: 'laser', name: 'PHASER LASER', shortName: 'LASER',
    damage: 34, fireRateMs: 270, speed: 2600, spread: 0.01, pellets: 1,
    magSize: 16, reloadMs: 1550, recoil: 4.5, range: 1050, color: '#38bdf8', length: 36,
    beam: true,
  },
  minigun: {
    id: 'minigun', name: 'M134 VULCAN', shortName: 'MINIGUN',
    damage: 12, fireRateMs: 56, speed: 1280, spread: 0.12, pellets: 1,
    magSize: 60, reloadMs: 2300, recoil: 4, range: 860, color: '#fde047', length: 40,
    selfKnockback: 42,
  },
};

export const PICKUP_WEAPONS: WeaponId[] = ['uzi', 'rifle', 'shotgun', 'sniper', 'rpg', 'flamethrower', 'sawgun', 'laser', 'minigun'];

export interface RectBlock {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'rock' | 'steel' | 'bridge' | 'crate';
}

export interface PickupSpawn {
  id: string;
  x: number;
  y: number;
  kind: 'weapon' | 'medkit' | 'grenade' | 'shield';
  fixedWeapon?: WeaponId;
}

export interface BarrelSpawn {
  id: string;
  x: number;
  y: number;
}

export interface BillboardRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface JumpPad {
  x: number;
  y: number;
  w: number;
  vy: number;
}

export interface HazardZone {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'lava' | 'acid';
  dps: number;
}

export interface PortalGate {
  id: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  color: string;
  label: string;
}

export interface MapDef {
  id: MapId;
  name: string;
  subtitle: string;
  gimmickTag: string;
  icon: string;
  width: number;
  height: number;
  skyTop: string;
  skyBottom: string;
  mountainFar: string;
  mountainNear: string;
  rockFill: string;
  rockTop: string;
  gravityScale?: number;
  frictionScale?: number;
  weather?: 'none' | 'snow' | 'sand' | 'embers';
  jumpPads?: JumpPad[];
  hazards?: HazardZone[];
  portals?: PortalGate[];
  hillZones?: Array<{ x: number; y: number; r: number }>;
  blocks: RectBlock[];
  pickups: PickupSpawn[];
  barrels: BarrelSpawn[];
  billboards: BillboardRect[];
  spawns: Array<{ x: number; y: number }>;
}

// ==========================================
// 5 Handcrafted Mini Militia Maps — Each With Its Own Signature Mechanic!
// ==========================================
export const MAPS: Record<MapId, MapDef> = {
  outpost: {
    id: 'outpost',
    name: 'OUTPOST ALPHA',
    subtitle: 'Classic Bunker & Sniper Tower • Updraft Air-Vents',
    gimmickTag: '💨 AIR-VENTS',
    icon: '🏔️',
    width: 2400,
    height: 1300,
    skyTop: '#2b3438',
    skyBottom: '#7e735c',
    mountainFar: '#3d4542',
    mountainNear: '#2a302d',
    rockFill: '#3d3932',
    rockTop: '#56613b',
    weather: 'none',
    jumpPads: [
      { x: 525, y: 1206, w: 92, vy: -760 },
      { x: 1785, y: 1206, w: 92, vy: -760 },
    ],
    hillZones: [
      { x: 1200, y: 860, r: 105 },
      { x: 1200, y: 585, r: 95 },
      { x: 720, y: 505, r: 90 },
      { x: 1680, y: 505, r: 90 },
    ],
    blocks: [
      // Outer World Borders (thick & impossible to clip!)
      { x: 0, y: 0, w: 2400, h: 60, kind: 'rock' },
      { x: 0, y: 1220, w: 2400, h: 80, kind: 'rock' },
      { x: 0, y: 0, w: 60, h: 1300, kind: 'rock' },
      { x: 2340, y: 0, w: 60, h: 1300, kind: 'rock' },

      // Left Cliff Bunker & Upper Deck
      { x: 60, y: 840, w: 460, h: 42, kind: 'steel' },
      { x: 60, y: 500, w: 340, h: 36, kind: 'steel' },
      { x: 460, y: 650, w: 40, h: 230, kind: 'steel' },

      // Right Cliff Bunker & Upper Deck
      { x: 1880, y: 840, w: 460, h: 42, kind: 'steel' },
      { x: 2000, y: 500, w: 340, h: 36, kind: 'steel' },
      { x: 1900, y: 650, w: 40, h: 230, kind: 'steel' },

      // Central Iconic Mini Militia Sniper Tower & Mid Bridge!
      { x: 880, y: 920, w: 640, h: 40, kind: 'rock' },
      { x: 1030, y: 640, w: 340, h: 34, kind: 'steel' },
      { x: 1120, y: 360, w: 160, h: 30, kind: 'bridge' },

      // Side Floating Catwalks & Cover Crates
      { x: 600, y: 560, w: 240, h: 26, kind: 'bridge' },
      { x: 1560, y: 560, w: 240, h: 26, kind: 'bridge' },
      { x: 640, y: 1090, w: 120, h: 130, kind: 'crate' },
      { x: 1640, y: 1090, w: 120, h: 130, kind: 'crate' },
      { x: 1165, y: 1120, w: 70, h: 100, kind: 'crate' },
      { x: 680, y: 320, w: 220, h: 28, kind: 'bridge' },
      { x: 1500, y: 320, w: 220, h: 28, kind: 'bridge' },
    ],
    pickups: [
      { id: 'op-1', x: 1200, y: 315, kind: 'weapon', fixedWeapon: 'sniper' },
      { id: 'op-2', x: 1200, y: 595, kind: 'weapon', fixedWeapon: 'rpg' },
      { id: 'op-3', x: 1200, y: 875, kind: 'medkit' },
      { id: 'op-4', x: 240, y: 455, kind: 'weapon', fixedWeapon: 'rifle' },
      { id: 'op-5', x: 2160, y: 455, kind: 'weapon', fixedWeapon: 'rifle' },
      { id: 'op-6', x: 260, y: 795, kind: 'grenade' },
      { id: 'op-7', x: 2140, y: 795, kind: 'grenade' },
      { id: 'op-8', x: 720, y: 515, kind: 'weapon', fixedWeapon: 'sawgun' },
      { id: 'op-9', x: 1680, y: 515, kind: 'weapon', fixedWeapon: 'uzi' },
      { id: 'op-10', x: 1020, y: 1175, kind: 'weapon', fixedWeapon: 'minigun' },
      { id: 'op-11', x: 1380, y: 1175, kind: 'medkit' },
      { id: 'op-12', x: 790, y: 275, kind: 'shield' },
      { id: 'op-13', x: 1610, y: 275, kind: 'weapon', fixedWeapon: 'laser' },
    ],
    barrels: [
      { id: 'ob-1', x: 930, y: 885 },
      { id: 'ob-2', x: 1470, y: 885 },
      { id: 'ob-3', x: 420, y: 1185 },
      { id: 'ob-4', x: 1980, y: 1185 },
    ],
    billboards: [
      { x: 1010, y: 725, w: 380, h: 120 },
      { x: 150, y: 615, w: 290, h: 96 },
      { x: 1960, y: 615, w: 290, h: 96 },
    ],
    spawns: [
      { x: 180, y: 1120 }, { x: 2220, y: 1120 },
      { x: 220, y: 740 }, { x: 2180, y: 740 },
      { x: 720, y: 460 }, { x: 1680, y: 460 },
      { x: 1080, y: 820 }, { x: 1320, y: 820 },
    ],
  },

  hightower: {
    id: 'hightower',
    name: 'HIGH TOWER',
    subtitle: 'Sky-Fortress • 0.72× Low-Gravity & Lift Shafts',
    gimmickTag: '🪶 LOW-GRAV',
    icon: '🗼',
    width: 2200,
    height: 1500,
    skyTop: '#1d2630',
    skyBottom: '#5a6b78',
    mountainFar: '#35434f',
    mountainNear: '#242f38',
    rockFill: '#3a4149',
    rockTop: '#6c7a86',
    gravityScale: 0.72,
    weather: 'none',
    jumpPads: [
      { x: 120, y: 1406, w: 96, vy: -840 },
      { x: 1984, y: 1406, w: 96, vy: -840 },
    ],
    hillZones: [
      { x: 1100, y: 765, r: 105 },
      { x: 1100, y: 465, r: 95 },
      { x: 1100, y: 1065, r: 105 },
    ],
    blocks: [
      { x: 0, y: 0, w: 2200, h: 60, kind: 'rock' },
      { x: 0, y: 1420, w: 2200, h: 80, kind: 'rock' },
      { x: 0, y: 0, w: 60, h: 1500, kind: 'rock' },
      { x: 2140, y: 0, w: 60, h: 1500, kind: 'rock' },

      // Towering Multi-Story Central Sky Citadel
      { x: 860, y: 1120, w: 480, h: 36, kind: 'steel' },
      { x: 920, y: 820, w: 360, h: 34, kind: 'steel' },
      { x: 980, y: 520, w: 240, h: 32, kind: 'steel' },
      { x: 1030, y: 260, w: 140, h: 26, kind: 'bridge' },

      // Flanking Floating Pads
      { x: 240, y: 1040, w: 320, h: 32, kind: 'bridge' },
      { x: 1640, y: 1040, w: 320, h: 32, kind: 'bridge' },
      { x: 340, y: 680, w: 280, h: 30, kind: 'bridge' },
      { x: 1580, y: 680, w: 280, h: 30, kind: 'bridge' },
      { x: 260, y: 360, w: 260, h: 28, kind: 'bridge' },
      { x: 1680, y: 360, w: 260, h: 28, kind: 'bridge' },
    ],
    pickups: [
      { id: 'ht-1', x: 1100, y: 215, kind: 'weapon', fixedWeapon: 'sniper' },
      { id: 'ht-2', x: 1100, y: 475, kind: 'weapon', fixedWeapon: 'rpg' },
      { id: 'ht-3', x: 1100, y: 775, kind: 'medkit' },
      { id: 'ht-4', x: 480, y: 635, kind: 'weapon', fixedWeapon: 'rifle' },
      { id: 'ht-5', x: 1720, y: 635, kind: 'weapon', fixedWeapon: 'rifle' },
      { id: 'ht-6', x: 400, y: 995, kind: 'weapon', fixedWeapon: 'laser' },
      { id: 'ht-7', x: 1800, y: 995, kind: 'weapon', fixedWeapon: 'minigun' },
      { id: 'ht-8', x: 1100, y: 1075, kind: 'grenade' },
      { id: 'ht-9', x: 390, y: 315, kind: 'shield' },
      { id: 'ht-10', x: 1810, y: 315, kind: 'grenade' },
    ],
    barrels: [
      { id: 'hb-1', x: 960, y: 1085 },
      { id: 'hb-2', x: 1240, y: 1085 },
      { id: 'hb-3', x: 1100, y: 1385 },
    ],
    billboards: [
      { x: 910, y: 915, w: 380, h: 120 },
    ],
    spawns: [
      { x: 340, y: 950 }, { x: 1860, y: 950 },
      { x: 440, y: 600 }, { x: 1760, y: 600 },
      { x: 400, y: 1320 }, { x: 1800, y: 1320 },
      { x: 1000, y: 1040 }, { x: 1200, y: 1040 },
    ],
  },

  catacombs: {
    id: 'catacombs',
    name: 'CATACOMBS',
    subtitle: 'Volcanic Cavern • Live Molten Lava Trench',
    gimmickTag: '🌋 LAVA PIT',
    icon: '🌋',
    width: 2200,
    height: 1200,
    skyTop: '#151010',
    skyBottom: '#4a2115',
    mountainFar: '#2b1814',
    mountainNear: '#1d1210',
    rockFill: '#2b2422',
    rockTop: '#7a3b22',
    weather: 'embers',
    hazards: [
      { x: 800, y: 1094, w: 600, h: 28, kind: 'lava', dps: 34 },
    ],
    hillZones: [
      { x: 1100, y: 660, r: 110 },
      { x: 1100, y: 300, r: 95 },
      { x: 260, y: 720, r: 90 },
      { x: 1940, y: 720, r: 90 },
    ],
    blocks: [
      { x: 0, y: 0, w: 2200, h: 70, kind: 'rock' },
      { x: 0, y: 1120, w: 2200, h: 80, kind: 'rock' },
      { x: 0, y: 0, w: 70, h: 1200, kind: 'rock' },
      { x: 2130, y: 0, w: 70, h: 1200, kind: 'rock' },

      // Tight Tactical Cavern Chambers
      { x: 70, y: 420, w: 440, h: 46, kind: 'rock' },
      { x: 1690, y: 420, w: 440, h: 46, kind: 'rock' },
      { x: 70, y: 780, w: 380, h: 46, kind: 'rock' },
      { x: 1750, y: 780, w: 380, h: 46, kind: 'rock' },

      { x: 760, y: 360, w: 680, h: 46, kind: 'rock' },
      { x: 640, y: 720, w: 920, h: 46, kind: 'steel' },
      { x: 1080, y: 406, w: 44, h: 180, kind: 'steel' },
      { x: 680, y: 940, w: 120, h: 180, kind: 'crate' },
      { x: 1400, y: 940, w: 120, h: 180, kind: 'crate' },
      { x: 1010, y: 960, w: 180, h: 26, kind: 'bridge' },
    ],
    pickups: [
      { id: 'cc-1', x: 1100, y: 315, kind: 'weapon', fixedWeapon: 'rpg' },
      { id: 'cc-2', x: 1100, y: 675, kind: 'weapon', fixedWeapon: 'flamethrower' },
      { id: 'cc-3', x: 860, y: 675, kind: 'weapon', fixedWeapon: 'sawgun' },
      { id: 'cc-4', x: 1340, y: 675, kind: 'weapon', fixedWeapon: 'shotgun' },
      { id: 'cc-5', x: 260, y: 375, kind: 'weapon', fixedWeapon: 'rifle' },
      { id: 'cc-6', x: 1940, y: 375, kind: 'weapon', fixedWeapon: 'minigun' },
      { id: 'cc-7', x: 260, y: 735, kind: 'medkit' },
      { id: 'cc-8', x: 1940, y: 735, kind: 'shield' },
      { id: 'cc-9', x: 1100, y: 915, kind: 'grenade' },
    ],
    barrels: [
      { id: 'cb-1', x: 520, y: 1085 },
      { id: 'cb-2', x: 1680, y: 1085 },
      { id: 'cb-3', x: 740, y: 685 },
      { id: 'cb-4', x: 1460, y: 685 },
      { id: 'cb-5', x: 1100, y: 925 },
    ],
    billboards: [
      { x: 910, y: 785, w: 380, h: 115 },
    ],
    spawns: [
      { x: 200, y: 1020 }, { x: 2000, y: 1020 },
      { x: 200, y: 680 }, { x: 2000, y: 680 },
      { x: 200, y: 320 }, { x: 2000, y: 320 },
      { x: 900, y: 260 }, { x: 1300, y: 260 },
    ],
  },

  subzero: {
    id: 'subzero',
    name: 'SUBZERO BASE',
    subtitle: 'Arctic Missile Silo • Slick Ice-Slide Decks & Blizzard',
    gimmickTag: '❄️ ICE SLIDE',
    icon: '❄️',
    width: 2300,
    height: 1260,
    skyTop: '#162330',
    skyBottom: '#6a8296',
    mountainFar: '#394f61',
    mountainNear: '#233240',
    rockFill: '#3b4956',
    rockTop: '#a8c6d8',
    frictionScale: 0.16,
    weather: 'snow',
    hillZones: [
      { x: 1150, y: 860, r: 110 },
      { x: 1150, y: 540, r: 100 },
      { x: 1150, y: 255, r: 90 },
    ],
    blocks: [
      { x: 0, y: 0, w: 2300, h: 60, kind: 'rock' },
      { x: 0, y: 1180, w: 2300, h: 80, kind: 'rock' },
      { x: 0, y: 0, w: 60, h: 1260, kind: 'rock' },
      { x: 2240, y: 0, w: 60, h: 1260, kind: 'rock' },

      // Twin Cryo Silo Bunkers
      { x: 60, y: 760, w: 480, h: 40, kind: 'rock' },
      { x: 1760, y: 760, w: 480, h: 40, kind: 'rock' },
      { x: 500, y: 500, w: 40, h: 300, kind: 'steel' },
      { x: 1760, y: 500, w: 40, h: 300, kind: 'steel' },

      // Long Ice Skating Runway & Missile Gantry
      { x: 740, y: 920, w: 820, h: 38, kind: 'rock' },
      { x: 860, y: 600, w: 580, h: 34, kind: 'steel' },
      { x: 990, y: 310, w: 320, h: 28, kind: 'bridge' },

      // Outer High Ice Ledges & Supply Crates
      { x: 120, y: 390, w: 310, h: 28, kind: 'bridge' },
      { x: 1870, y: 390, w: 310, h: 28, kind: 'bridge' },
      { x: 660, y: 1070, w: 90, h: 110, kind: 'crate' },
      { x: 1550, y: 1070, w: 90, h: 110, kind: 'crate' },
    ],
    pickups: [
      { id: 'sz-1', x: 1150, y: 265, kind: 'weapon', fixedWeapon: 'sniper' },
      { id: 'sz-2', x: 1150, y: 555, kind: 'weapon', fixedWeapon: 'flamethrower' },
      { id: 'sz-3', x: 1150, y: 875, kind: 'medkit' },
      { id: 'sz-4', x: 260, y: 345, kind: 'weapon', fixedWeapon: 'rpg' },
      { id: 'sz-5', x: 2040, y: 345, kind: 'weapon', fixedWeapon: 'rpg' },
      { id: 'sz-6', x: 280, y: 715, kind: 'weapon', fixedWeapon: 'laser' },
      { id: 'sz-7', x: 2020, y: 715, kind: 'weapon', fixedWeapon: 'sawgun' },
      { id: 'sz-8', x: 960, y: 1135, kind: 'weapon', fixedWeapon: 'minigun' },
      { id: 'sz-9', x: 1340, y: 1135, kind: 'shield' },
    ],
    barrels: [
      { id: 'sb-1', x: 820, y: 885 },
      { id: 'sb-2', x: 1480, y: 885 },
      { id: 'sb-3', x: 1150, y: 1145 },
    ],
    billboards: [
      { x: 960, y: 690, w: 380, h: 118 },
    ],
    spawns: [
      { x: 220, y: 1080 }, { x: 2080, y: 1080 },
      { x: 260, y: 660 }, { x: 2040, y: 660 },
      { x: 260, y: 300 }, { x: 2040, y: 300 },
      { x: 1000, y: 820 }, { x: 1300, y: 820 },
    ],
  },

  boneyard: {
    id: 'boneyard',
    name: 'DESERT YARD',
    subtitle: 'Scrap Helipad • Paired Tactical Teleporter Gates',
    gimmickTag: '🌀 TELEPORTERS',
    icon: '🏜️',
    width: 2400,
    height: 1280,
    skyTop: '#4a3525',
    skyBottom: '#b08b5c',
    mountainFar: '#6e5238',
    mountainNear: '#473422',
    rockFill: '#5c4732',
    rockTop: '#8f724d',
    weather: 'sand',
    hillZones: [
      { x: 1200, y: 780, r: 110 },
      { x: 1200, y: 485, r: 100 },
      { x: 630, y: 635, r: 90 },
      { x: 1770, y: 635, r: 90 },
    ],
    portals: [
      { id: 'p-a1', x: 220, y: 1145, targetX: 2150, targetY: 365, color: '#38bdf8', label: 'WARP α' },
      { id: 'p-a2', x: 2180, y: 385, targetX: 250, targetY: 1135, color: '#38bdf8', label: 'WARP α' },
      { id: 'p-b1', x: 2180, y: 1145, targetX: 250, targetY: 365, color: '#f59e0b', label: 'WARP β' },
      { id: 'p-b2', x: 220, y: 385, targetX: 2150, targetY: 1135, color: '#f59e0b', label: 'WARP β' },
    ],
    blocks: [
      { x: 0, y: 0, w: 2400, h: 60, kind: 'rock' },
      { x: 0, y: 1200, w: 2400, h: 80, kind: 'rock' },
      { x: 0, y: 0, w: 60, h: 1280, kind: 'rock' },
      { x: 2340, y: 0, w: 60, h: 1280, kind: 'rock' },

      // Upper Helipad Sniper Overpasses (where Warp Gates exit!)
      { x: 60, y: 440, w: 420, h: 34, kind: 'steel' },
      { x: 1920, y: 440, w: 420, h: 34, kind: 'steel' },

      // Central Crashed Cargo Deck & Mid Bunker
      { x: 820, y: 840, w: 760, h: 42, kind: 'steel' },
      { x: 980, y: 540, w: 440, h: 32, kind: 'bridge' },
      { x: 1175, y: 882, w: 50, h: 190, kind: 'steel' },

      // Desert Sandbar & Cargo Crate Barricades
      { x: 520, y: 690, w: 220, h: 28, kind: 'bridge' },
      { x: 1660, y: 690, w: 220, h: 28, kind: 'bridge' },
      { x: 540, y: 1080, w: 120, h: 120, kind: 'crate' },
      { x: 1740, y: 1080, w: 120, h: 120, kind: 'crate' },
      { x: 940, y: 1090, w: 100, h: 110, kind: 'crate' },
      { x: 1360, y: 1090, w: 100, h: 110, kind: 'crate' },
    ],
    pickups: [
      { id: 'by-1', x: 1200, y: 495, kind: 'weapon', fixedWeapon: 'sniper' },
      { id: 'by-2', x: 1200, y: 795, kind: 'weapon', fixedWeapon: 'rpg' },
      { id: 'by-3', x: 630, y: 645, kind: 'weapon', fixedWeapon: 'sawgun' },
      { id: 'by-4', x: 1770, y: 645, kind: 'weapon', fixedWeapon: 'minigun' },
      { id: 'by-5', x: 350, y: 395, kind: 'weapon', fixedWeapon: 'laser' },
      { id: 'by-6', x: 2050, y: 395, kind: 'weapon', fixedWeapon: 'rifle' },
      { id: 'by-7', x: 1060, y: 1155, kind: 'medkit' },
      { id: 'by-8', x: 1340, y: 1155, kind: 'shield' },
      { id: 'by-9', x: 1200, y: 1155, kind: 'grenade' },
    ],
    barrels: [
      { id: 'bb-1', x: 880, y: 805 },
      { id: 'bb-2', x: 1520, y: 805 },
      { id: 'bb-3', x: 740, y: 1165 },
      { id: 'bb-4', x: 1660, y: 1165 },
    ],
    billboards: [
      { x: 1010, y: 640, w: 380, h: 118 },
    ],
    spawns: [
      { x: 420, y: 1110 }, { x: 1980, y: 1110 },
      { x: 360, y: 340 }, { x: 2040, y: 340 },
      { x: 630, y: 600 }, { x: 1770, y: 600 },
      { x: 1020, y: 740 }, { x: 1380, y: 740 },
    ],
  },
};

export const MAP_LIST: MapId[] = ['outpost', 'hightower', 'catacombs', 'subzero', 'boneyard'];
export const MATCH_DURATION_SEC = 180;
export const RESPAWN_TIME_SEC = 2.8;

export interface UserProfile {
  id: string;
  username: string;
  isGuest: boolean;
  level: number;
  xp: number;
  coins: number;
  wins: number;
  kills: number;
  bestStreak: number;
  unlockedItems: string[];
  avatar: SoldierAvatar;
}

export interface SponsorConfig {
  brandName: string;
  tagline: string;
  accentColor: string;
  url: string;
}

// ==========================================
// Real-Time WebSocket Multiplayer Protocol
// ==========================================
export interface NetSoldierState {
  id: string;
  name: string;
  avatar: SoldierAvatar;
  isBot: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  aimAngle: number;
  facing: number;
  jetpacking: boolean;
  crouching: boolean;
  hp: number;
  maxHp: number;
  alive: boolean;
  weapon: WeaponId;
  kills: number;
  deaths: number;
  streak: number;
}

export type ClientToServerMsg =
  | { type: 'ping'; ts: number }
  | { type: 'create_room'; name: string; avatar: SoldierAvatar; mapId: MapId }
  | { type: 'join_room'; code: string; name: string; avatar: SoldierAvatar }
  | { type: 'leave_room' }
  | { type: 'state'; state: Partial<NetSoldierState> }
  | { type: 'shoot'; weapon: WeaponId; x: number; y: number; angle: number }
  | { type: 'throw_grenade'; x: number; y: number; vx: number; vy: number }
  | { type: 'hit_soldier'; targetId: string; damage: number; kbX: number; kbY: number; source: string }
  | { type: 'emote'; text: string }
  | { type: 'request_rematch' };

export type ServerToClientMsg =
  | { type: 'pong'; ts: number }
  | { type: 'welcome'; playerId: string; onlineCount: number; sponsor: SponsorConfig }
  | { type: 'sponsor_updated'; sponsor: SponsorConfig }
  | { type: 'room_joined'; code: string; mapId: MapId; playerId: string; timeRemaining: number; players: NetSoldierState[] }
  | { type: 'room_error'; message: string }
  | { type: 'player_joined'; player: NetSoldierState }
  | { type: 'player_left'; playerId: string }
  | { type: 'player_state'; playerId: string; state: Partial<NetSoldierState> }
  | { type: 'shot_fired'; shooterId: string; weapon: WeaponId; x: number; y: number; angle: number }
  | { type: 'grenade_thrown'; throwerId: string; x: number; y: number; vx: number; vy: number }
  | { type: 'soldier_damaged'; targetId: string; attackerId: string; damage: number; newHp: number; kbX: number; kbY: number; source: string }
  | { type: 'soldier_killed'; victimId: string; killerId: string; source: string; killerKills: number; killerStreak: number; victimDeaths: number }
  | { type: 'soldier_respawned'; playerId: string; x: number; y: number; hp: number }
  | { type: 'timer_sync'; timeRemaining: number }
  | { type: 'match_over'; standings: Array<{ id: string; name: string; suitColor: string; kills: number; deaths: number }> }
  | { type: 'player_emote'; playerId: string; text: string }
  | { type: 'match_restarted'; timeRemaining: number };
