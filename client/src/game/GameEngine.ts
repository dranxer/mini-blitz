import {
  BotDifficulty,
  DEFAULT_AVATAR,
  GameMode,
  HatId,
  MAPS,
  MATCH_DURATION_SEC,
  MapDef,
  MapId,
  NetSoldierState,
  PICKUP_WEAPONS,
  QUICK_EMOTES,
  RESPAWN_TIME_SEC,
  RectBlock,
  ServerToClientMsg,
  SoldierAvatar,
  SponsorConfig,
  TeamId,
  WEAPONS,
  WeaponId,
} from '@shared/types';
import { AudioEngine } from './AudioEngine';
import { NetworkClient } from './NetworkClient';
import { drawFlyingHelmet, drawSoldier, drawWeaponSilhouette } from './SoldierRenderer';
import { getMapTextures } from './WorldTextures';

interface SoldierEntity {
  id: string;
  name: string;
  avatar: SoldierAvatar;
  isBot: boolean;
  isLocal: boolean;
  isRemoteHuman: boolean;

  x: number;
  y: number;
  vx: number;
  vy: number;
  aimAngle: number;
  facing: number;
  grounded: boolean;
  jetpacking: boolean;
  crouching: boolean;
  jetFuel: number;

  hp: number;
  maxHp: number;
  shield: number;
  sinceDamaged: number;
  team: TeamId;
  alive: boolean;
  respawnTimer: number;
  invulnTimer: number;

  // Dual weapon inventory + AKIMBO dual-wielding!
  weapons: [WeaponId, WeaponId];
  dualWield: [boolean, boolean];
  activeSlot: 0 | 1;
  ammo: [number, number];
  reloadTimer: number;
  reloadMax: number;
  fireCooldown: number;
  grenades: number;
  grenadeCooldown: number;
  meleeCooldown: number;

  recoil: number;
  muzzleFlash: number;

  kills: number;
  deaths: number;
  headshots: number;
  hillScore: number;
  streak: number;
  bestStreak: number;
  lastAttackerId: string | null;

  // Quick-chat speech bubble
  emoteText?: string;
  emoteTimer?: number;

  // Bot AI timers
  botMoveDir: number;
  botDecisionTimer: number;
  botJetTimer: number;

  // Map-gimmick cooldowns
  portalCooldown?: number;
  hazardAccum?: number;

  // Remote net interpolation
  netX?: number;
  netY?: number;
  netAim?: number;
}

interface Bullet {
  ownerId: string;
  weapon: WeaponId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  distLeft: number;
  damage: number;
  color: string;
  explosive: boolean;
  flame: boolean;
  beam?: boolean;
  bouncesLeft?: number;
  bouncedCount?: number;
  rot?: number;
  isLocalAuth: boolean;
}

interface Grenade {
  ownerId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fuse: number;
  isLocalAuth: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
  isShell?: boolean;
  rot?: number;
  vrot?: number;
}

interface FloatingNum {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface LivePickup {
  id: string;
  x: number;
  y: number;
  kind: 'weapon' | 'medkit' | 'grenade' | 'shield';
  weapon?: WeaponId;
  active: boolean;
  respawnTimer: number;
  oneShot?: boolean;
}

interface LiveCrate {
  blockIdx: number;
  hp: number;
  maxHp: number;
  destroyed: boolean;
  respawnTimer: number;
}

interface ScorchMark {
  x: number;
  y: number;
  r: number;
  life: number;
  maxLife: number;
}

interface Shockwave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
  color: string;
}

interface FlyingHelmet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  hat: HatId;
  suitColor: string;
  vestColor: string;
  life: number;
  maxLife: number;
}

interface SupplyAirdrop {
  x: number;
  y: number;
  vy: number;
  landed: boolean;
  weapon: WeaponId;
  life: number;
}

interface LiveBarrel {
  id: string;
  x: number;
  y: number;
  hp: number;
  active: boolean;
  respawnTimer: number;
}

export interface EngineCallbacks {
  onKillFeed: (killer: string, victim: string, source: string, highlight: boolean) => void;
  onBanner: (text: string, color?: string) => void;
  onMatchOver: (standings: Array<{ id: string; name: string; suitColor: string; kills: number; deaths: number }>, localKills: number, localWon: boolean, bestStreak: number) => void;
  onRoomJoined: (code: string, mapId: MapId) => void;
  onRoomError: (msg: string) => void;
  onServerStatus: (connected: boolean, onlineCount: number) => void;
  onSponsorUpdated: (sponsor: SponsorConfig) => void;
}

const BOT_SQUAD: Array<{ name: string; avatar: SoldierAvatar }> = [
  { name: 'SGT_VIPER', avatar: { suitColor: '#8c2d2d', vestColor: '#4a1717', skinColor: '#dfb186', hat: 'beret', jetpack: 'gold' } },
  { name: 'GHOST_SIX', avatar: { suitColor: '#2e343b', vestColor: '#171b1f', skinColor: '#cfa078', hat: 'skull', jetpack: 'plasma' } },
  { name: 'RAMBO_KAI', avatar: { suitColor: '#9a8458', vestColor: '#54462c', skinColor: '#c48d60', hat: 'bandana', jetpack: 'standard' } },
  { name: 'SPEC_NOVA', avatar: { suitColor: '#2d4660', vestColor: '#172636', skinColor: '#dfb186', hat: 'nvg', jetpack: 'plasma' } },
  { name: 'BLITZ_REX', avatar: { suitColor: '#aeb8be', vestColor: '#465058', skinColor: '#dfb186', hat: 'cyber', jetpack: 'gold' } },
];

const GRAVITY = 960;
const HALF_W = 14;
const HALF_H = 24;

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  public audio: AudioEngine;
  public net: NetworkClient;
  private callbacks: EngineCallbacks;

  private soldiers = new Map<string, SoldierEntity>();
  private bullets: Bullet[] = [];
  private grenades: Grenade[] = [];
  private particles: Particle[] = [];
  private floaters: FloatingNum[] = [];
  private pickups: LivePickup[] = [];
  private barrels: LiveBarrel[] = [];
  private crates: LiveCrate[] = [];
  private scorchMarks: ScorchMark[] = [];
  private shockwaves: Shockwave[] = [];
  private flyingHelmets: FlyingHelmet[] = [];
  private airdrops: SupplyAirdrop[] = [];
  private airdropTimer = 24;
  private hitStopTimer = 0;

  public currentMapId: MapId = 'outpost';
  public gameMode: GameMode = 'ffa';
  public botDifficulty: BotDifficulty = 'veteran';
  private firstBloodClaimed = false;
  private hillIndex = 0;
  private hillSwitchTimer = 35;
  private hillTickAccum = 0;
  private hillHolderName = '';
  private hillContested = false;
  private teamAlphaScore = 0;
  private teamBravoScore = 0;
  private localShotsFired = 0;
  private localShotsHit = 0;
  private showScoreboard = false;
  private showHelpOverlay = false;
  public currentSponsor: SponsorConfig = {
    brandName: 'SPONSOR THIS OUTPOST',
    tagline: 'YOUR BRAND IN-GAME • CLICK SPONSOR ME',
    accentColor: '#f59e0b',
    url: 'https://github.com/sponsors',
  };
  public mode: 'lobby' | 'solo' | 'multiplayer' = 'lobby';
  public localPlayerId = 'local';
  public timeRemaining = MATCH_DURATION_SEC;
  private matchEnded = false;
  private leaderId: string | null = null;

  // Showcase soldier avatar in Lobby
  private showcaseAvatar: SoldierAvatar = { ...DEFAULT_AVATAR };

  // Camera
  private camX = 1200;
  private camY = 720;
  private camZoom = 1.0;
  private shakeMag = 0;
  private hitMarkerTimer = 0;
  private hitMarkerKill = false;
  private damageFlash = 0;
  private elapsed = 0;
  private lastFrameTime = performance.now();
  private netSyncAccum = 0;
  private hudSyncAccum = 0;

  // FPS
  private fpsFrames = 0;
  private fpsAccum = 0;
  private currentFps = 60;

  // Inputs
  private keys = new Set<string>();
  private mouseX = window.innerWidth / 2;
  private mouseY = window.innerHeight / 2;
  private mouseLeft = false;
  private grenadeQueued = false;
  private meleeQueued = false;
  private interactQueued = false;

  // Cached HUD refs
  private elTimer = document.getElementById('hud-timer');
  private elPerf = document.getElementById('hud-perf');
  private elLeaderboard = document.getElementById('hud-leaderboard');
  private elHpFill = document.getElementById('hud-hp-fill') as HTMLElement | null;
  private elHpVal = document.getElementById('hud-hp-val');
  private elJetFill = document.getElementById('hud-jet-fill') as HTMLElement | null;
  private elWeaponName = document.getElementById('hud-weapon-name');
  private elAmmoVal = document.getElementById('hud-ammo-val');
  private elAltWeapon = document.getElementById('hud-alt-weapon');
  private elGrenadeCount = document.getElementById('hud-grenade-count');
  private elRespawn = document.getElementById('respawn-overlay');
  private elRespawnSub = document.getElementById('respawn-sub');
  private elRespawnSec = document.getElementById('respawn-sec');

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.callbacks = callbacks;

    this.audio = new AudioEngine();
    this.net = new NetworkClient(
      (msg) => this.handleServerMessage(msg),
      (connected, count) => this.callbacks.onServerStatus(connected, count)
    );
    this.net.connect();

    this.resize();
    this.bindInputs();
    this.setupLobbyDemo();
    window.addEventListener('resize', () => this.resize());
    requestAnimationFrame((t) => this.loop(t));
  }

  private resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(window.innerWidth * dpr);
    this.canvas.height = Math.floor(window.innerHeight * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public setSponsor(sponsor: SponsorConfig): void {
    this.currentSponsor = sponsor;
  }

  public setShowcaseAvatar(avatar: SoldierAvatar): void {
    this.showcaseAvatar = { ...avatar };
    const demoLocal = this.soldiers.get('showcase');
    if (demoLocal) demoLocal.avatar = { ...avatar };
  }

  public setMap(mapId: MapId): void {
    if (this.currentMapId === mapId) return;
    this.currentMapId = mapId;
    if (this.mode === 'lobby') this.setupLobbyDemo();
  }

  private bindInputs(): void {
    window.addEventListener('keydown', (e) => {
      if (document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement) return;
      if (!this.keys.has(e.code)) {
        if (e.code === 'KeyG') this.grenadeQueued = true;
        if (e.code === 'KeyF') this.meleeQueued = true;
        if (e.code === 'KeyE') this.interactQueued = true;
        if (e.code === 'KeyQ') this.swapLocalWeapon();
        if (e.code === 'KeyR') this.startReloadLocal();
        if (e.code === 'KeyH') this.showHelpOverlay = !this.showHelpOverlay;
        if (e.code === 'Tab') { e.preventDefault(); this.showScoreboard = true; }
        if (e.code === 'Digit1') this.triggerLocalEmote(QUICK_EMOTES[0].text);
        if (e.code === 'Digit2') this.triggerLocalEmote(QUICK_EMOTES[1].text);
        if (e.code === 'Digit3') this.triggerLocalEmote(QUICK_EMOTES[2].text);
        if (e.code === 'Digit4') this.triggerLocalEmote(QUICK_EMOTES[3].text);
      }
      this.keys.add(e.code);
      if (this.mode !== 'lobby' && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) {
        e.preventDefault();
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === 'Tab') this.showScoreboard = false;
    });

    this.canvas.addEventListener('mousemove', (e) => {
      this.mouseX = e.clientX;
      this.mouseY = e.clientY;
    });
    this.canvas.addEventListener('mousedown', (e) => {
      if (this.mode === 'lobby') return;
      this.audio.unlock();
      if (e.button === 0) this.mouseLeft = true;
      if (e.button === 2) this.grenadeQueued = true;
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseLeft = false;
    });
    window.addEventListener('wheel', () => {
      if (this.mode !== 'lobby') this.swapLocalWeapon();
    });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private triggerLocalEmote(text: string): void {
    const me = this.soldiers.get(this.localPlayerId);
    if (!me || !me.alive) return;
    me.emoteText = text;
    me.emoteTimer = 2.6;
    if (this.mode === 'multiplayer') this.net.send({ type: 'emote', text });
  }

  public setGameMode(mode: GameMode): void {
    this.gameMode = mode;
  }

  public setBotDifficulty(diff: BotDifficulty): void {
    this.botDifficulty = diff;
  }

  public getMatchStats(): { kills: number; deaths: number; headshots: number; accuracy: number; bestStreak: number } {
    const me = this.soldiers.get(this.localPlayerId);
    const acc = this.localShotsFired > 0 ? Math.round((this.localShotsHit / this.localShotsFired) * 100) : 0;
    return {
      kills: me?.kills ?? 0,
      deaths: me?.deaths ?? 0,
      headshots: me?.headshots ?? 0,
      accuracy: acc,
      bestStreak: me?.bestStreak ?? 0,
    };
  }

  private getEffectiveMag(s: SoldierEntity, slot: 0 | 1): number {
    const base = WEAPONS[s.weapons[slot]].magSize;
    return s.dualWield[slot] ? Math.round(base * 1.75) : base;
  }

  private getActiveBlocks(m: MapDef): RectBlock[] {
    if (this.crates.length === 0) return m.blocks;
    const destroyedSet = new Set<number>();
    for (const c of this.crates) if (c.destroyed) destroyedSet.add(c.blockIdx);
    if (destroyedSet.size === 0) return m.blocks;
    return m.blocks.filter((_, idx) => !destroyedSet.has(idx));
  }

  private damageCrate(blockIdx: number, dmg: number, m: MapDef): void {
    const c = this.crates.find((cr) => cr.blockIdx === blockIdx);
    if (!c || c.destroyed) return;
    c.hp -= dmg;
    const blk = m.blocks[blockIdx];
    if (c.hp <= 0) {
      c.destroyed = true;
      c.respawnTimer = 24;
      this.audio.playCrateBreak();
      const cx = blk.x + blk.w / 2;
      const cy = blk.y + blk.h / 2;
      // Flying timber splinters!
      for (let k = 0; k < 16; k++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 80 + Math.random() * 220;
        this.particles.push({
          x: cx + (Math.random() - 0.5) * blk.w * 0.6,
          y: cy + (Math.random() - 0.5) * blk.h * 0.6,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 90,
          size: 5 + Math.random() * 4,
          color: k % 2 === 0 ? '#765b39' : '#4a351d',
          life: 0,
          maxLife: 0.65 + Math.random() * 0.35,
          gravity: 600,
          isShell: true,
          rot: Math.random() * 6,
          vrot: (Math.random() - 0.5) * 16,
        });
      }
      // Drop a surprise bonus Shield / Medkit / Power Weapon right where the crate shattered!
      const roll = Math.random();
      const dropKind: LivePickup['kind'] = roll < 0.35 ? 'shield' : roll < 0.62 ? 'medkit' : 'weapon';
      const powerWeps: WeaponId[] = ['sawgun', 'laser', 'minigun', 'rpg', 'sniper', 'shotgun'];
      this.pickups.push({
        id: `crate_drop_${blockIdx}_${Date.now()}`,
        x: cx,
        y: blk.y + blk.h - 28,
        kind: dropKind,
        weapon: dropKind === 'weapon' ? powerWeps[Math.floor(Math.random() * powerWeps.length)] : undefined,
        active: true,
        respawnTimer: 0,
        oneShot: true,
      });
    }
  }

  private swapLocalWeapon(): void {
    const me = this.soldiers.get(this.localPlayerId);
    if (!me || !me.alive) return;
    me.activeSlot = me.activeSlot === 0 ? 1 : 0;
    me.reloadTimer = 0;
    this.audio.playReload();
  }

  private startReloadLocal(): void {
    const me = this.soldiers.get(this.localPlayerId);
    if (!me || !me.alive || me.reloadTimer > 0) return;
    const wId = me.weapons[me.activeSlot];
    if (me.ammo[me.activeSlot] >= this.getEffectiveMag(me, me.activeSlot)) return;
    me.reloadMax = WEAPONS[wId].reloadMs / 1000;
    me.reloadTimer = me.reloadMax;
    this.audio.playReload();
  }

  private resetWorldObjects(): void {
    const m = MAPS[this.currentMapId];
    this.bullets = [];
    this.grenades = [];
    this.particles = [];
    this.floaters = [];
    this.scorchMarks = [];
    this.shockwaves = [];
    this.flyingHelmets = [];
    this.airdrops = [];
    this.airdropTimer = 22;
    this.hitStopTimer = 0;
    this.firstBloodClaimed = false;
    this.hillIndex = 0;
    this.hillSwitchTimer = 35;
    this.hillTickAccum = 0;
    this.hillHolderName = '';
    this.hillContested = false;
    this.teamAlphaScore = 0;
    this.teamBravoScore = 0;
    this.localShotsFired = 0;
    this.localShotsHit = 0;
    this.showScoreboard = false;
    this.pickups = m.pickups.map((p) => ({
      id: p.id,
      x: p.x,
      y: p.y,
      kind: p.kind,
      weapon: p.fixedWeapon || PICKUP_WEAPONS[Math.floor(Math.random() * PICKUP_WEAPONS.length)],
      active: true,
      respawnTimer: 0,
    }));
    this.barrels = m.barrels.map((b) => ({ id: b.id, x: b.x, y: b.y, hp: 35, active: true, respawnTimer: 0 }));
    this.crates = [];
    m.blocks.forEach((blk, idx) => {
      if (blk.kind === 'crate') {
        this.crates.push({ blockIdx: idx, hp: 75, maxHp: 75, destroyed: false, respawnTimer: 0 });
      }
    });
  }

  private spawnSoldier(params: {
    id: string;
    name: string;
    avatar: SoldierAvatar;
    isBot: boolean;
    isLocal: boolean;
    isRemoteHuman: boolean;
    x: number;
    y: number;
    primary?: WeaponId;
    team?: TeamId;
  }): SoldierEntity {
    const primary: WeaponId = params.primary || 'rifle';
    const s: SoldierEntity = {
      ...params,
      vx: 0,
      vy: 0,
      aimAngle: 0,
      facing: 1,
      grounded: false,
      jetpacking: false,
      crouching: false,
      jetFuel: 100,
      hp: 100,
      maxHp: 100,
      shield: 0,
      sinceDamaged: 10,
      team: params.team || 'none',
      alive: true,
      respawnTimer: 0,
      invulnTimer: 1.6,
      weapons: [primary, 'pistol'],
      dualWield: [false, false],
      activeSlot: 0,
      ammo: [WEAPONS[primary].magSize, WEAPONS.pistol.magSize],
      reloadTimer: 0,
      reloadMax: 1,
      fireCooldown: 0,
      grenades: 3,
      grenadeCooldown: 0,
      meleeCooldown: 0,
      recoil: 0,
      muzzleFlash: 0,
      kills: 0,
      deaths: 0,
      headshots: 0,
      hillScore: 0,
      streak: 0,
      bestStreak: 0,
      lastAttackerId: null,
      botMoveDir: Math.random() < 0.5 ? -1 : 1,
      botDecisionTimer: 1 + Math.random(),
      botJetTimer: 0,
    };
    this.soldiers.set(s.id, s);
    return s;
  }

  private setupLobbyDemo(): void {
    this.soldiers.clear();
    this.resetWorldObjects();
    const m = MAPS[this.currentMapId];
    // Hero soldier perched right on the main center deck in front of the Sponsor Billboard!
    const center = m.billboards[0] || { x: m.width / 2 - 190, y: m.height / 2, w: 380, h: 120 };
    this.spawnSoldier({
      id: 'showcase',
      name: 'YOU',
      avatar: { ...this.showcaseAvatar },
      isBot: false,
      isLocal: true,
      isRemoteHuman: false,
      x: center.x + center.w * 0.62,
      y: center.y + center.h + 10,
      primary: 'rifle',
    });

    // Live background bots jetpacking & battling across the outpost!
    for (let i = 0; i < 4; i++) {
      const bp = BOT_SQUAD[i];
      const sp = m.spawns[i % m.spawns.length];
      this.spawnSoldier({ id: `demo_${i}`, name: bp.name, avatar: bp.avatar, isBot: true, isLocal: false, isRemoteHuman: false, x: sp.x, y: sp.y, primary: PICKUP_WEAPONS[i % PICKUP_WEAPONS.length] });
    }
    this.camX = center.x + center.w * 0.42;
    this.camY = center.y + center.h * 0.55;
    this.camZoom = 1.15;
  }

  public startSoloMatch(name: string, avatar: SoldierAvatar, mapId: MapId): void {
    this.audio.unlock();
    this.currentMapId = mapId;
    this.soldiers.clear();
    this.resetWorldObjects();
    this.mode = 'solo';
    this.matchEnded = false;
    this.timeRemaining = MATCH_DURATION_SEC;
    this.localPlayerId = 'local';

    const m = MAPS[mapId];
    const sp0 = m.spawns[0];
    const isTdm = this.gameMode === 'tdm';
    this.spawnSoldier({
      id: this.localPlayerId,
      name: (name || 'SOLDIER').toUpperCase(),
      avatar: { ...avatar },
      isBot: false,
      isLocal: true,
      isRemoteHuman: false,
      x: sp0.x,
      y: sp0.y,
      primary: 'rifle',
      team: isTdm ? 'alpha' : 'none',
    });

    for (let i = 0; i < 5; i++) {
      const bp = BOT_SQUAD[i % BOT_SQUAD.length];
      const sp = m.spawns[(i + 1) % m.spawns.length];
      this.spawnSoldier({
        id: `bot_${i + 1}`,
        name: bp.name,
        avatar: bp.avatar,
        isBot: true,
        isLocal: false,
        isRemoteHuman: false,
        x: sp.x,
        y: sp.y,
        primary: PICKUP_WEAPONS[i % PICKUP_WEAPONS.length],
        team: isTdm ? (i < 2 ? 'alpha' : 'bravo') : 'none',
      });
    }

    this.camX = sp0.x;
    this.camY = sp0.y;
    const modeLabel = this.gameMode === 'tdm' ? 'TEAM DEATHMATCH' : this.gameMode === 'koth' ? 'KING OF THE HILL' : 'FREE-FOR-ALL';
    this.callbacks.onBanner(`${m.icon} ${m.name} · ${modeLabel}!`, '#fbbf24');
  }

  public returnToLobby(): void {
    if (this.mode === 'multiplayer') this.net.leaveRoom();
    this.mode = 'lobby';
    this.matchEnded = false;
    this.elRespawn?.classList.add('hidden');
    this.setupLobbyDemo();
  }

  public requestRematch(name: string, avatar: SoldierAvatar): void {
    if (this.mode === 'solo') this.startSoloMatch(name, avatar, this.currentMapId);
    else if (this.mode === 'multiplayer') this.net.send({ type: 'request_rematch' });
  }

  // ==========================================
  // WebSocket Multiplayer Sync
  // ==========================================
  private handleServerMessage(msg: ServerToClientMsg): void {
    if (msg.type === 'welcome') {
      this.setSponsor(msg.sponsor);
      this.callbacks.onSponsorUpdated(msg.sponsor);
      return;
    }
    if (msg.type === 'sponsor_updated') {
      this.setSponsor(msg.sponsor);
      this.callbacks.onSponsorUpdated(msg.sponsor);
      return;
    }
    if (msg.type === 'room_error') return this.callbacks.onRoomError(msg.message);

    if (msg.type === 'room_joined') {
      this.audio.unlock();
      this.currentMapId = msg.mapId;
      this.soldiers.clear();
      this.resetWorldObjects();
      this.mode = 'multiplayer';
      this.matchEnded = false;
      this.localPlayerId = msg.playerId;
      this.timeRemaining = msg.timeRemaining;

      for (const p of msg.players) this.addNetSoldier(p, p.id === msg.playerId);
      const me = this.soldiers.get(this.localPlayerId);
      if (me) { this.camX = me.x; this.camY = me.y; }
      if (msg.players.length === 1) {
        const spList = MAPS[msg.mapId].spawns;
        for (let i = 0; i < 3; i++) {
          const bp = BOT_SQUAD[i];
          const sp = spList[(i + 2) % spList.length];
          this.spawnSoldier({ id: `mpbot_${i}`, name: `[BOT] ${bp.name}`, avatar: bp.avatar, isBot: true, isLocal: false, isRemoteHuman: false, x: sp.x, y: sp.y, primary: PICKUP_WEAPONS[i] });
        }
      }
      this.callbacks.onRoomJoined(msg.code, msg.mapId);
      this.callbacks.onBanner(
        msg.players.length === 1
          ? `ROOM ${msg.code} — SHARE CODE (WARMUP BOTS ACTIVE)`
          : `ROOM ${msg.code} — LIVE PVP (${msg.players.length} PLAYERS)!`,
        '#fbbf24'
      );
      return;
    }

    if (this.mode !== 'multiplayer') return;

    if (msg.type === 'player_joined') {
      // Remove any local-only warmup bots as soon as a real opponent joins so zero ghost/invisible bots exist!
      for (const sid of Array.from(this.soldiers.keys())) {
        if (sid.startsWith('mpbot_')) this.soldiers.delete(sid);
      }
      this.addNetSoldier(msg.player, false);
      this.callbacks.onBanner(`${msg.player.name} DROPPED IN — LIVE PVP!`, '#22c55e');
    } else if (msg.type === 'player_left') {
      this.soldiers.delete(msg.playerId);
    } else if (msg.type === 'player_state') {
      const s = this.soldiers.get(msg.playerId);
      if (!s || s.isLocal) return;
      const st = msg.state;
      if (st.x !== undefined) s.netX = st.x;
      if (st.y !== undefined) s.netY = st.y;
      if (st.aimAngle !== undefined) s.netAim = st.aimAngle;
      if (st.facing !== undefined) s.facing = st.facing;
      if (st.jetpacking !== undefined) s.jetpacking = st.jetpacking;
      if (st.crouching !== undefined) s.crouching = st.crouching;
      if (st.weapon !== undefined) s.weapons[s.activeSlot] = st.weapon;
    } else if (msg.type === 'shot_fired') {
      const sh = this.soldiers.get(msg.shooterId);
      if (sh) {
        sh.recoil = 1;
        sh.muzzleFlash = 0.06;
        this.spawnBullets(sh, msg.weapon, msg.x, msg.y, msg.angle, false);
      }
    } else if (msg.type === 'grenade_thrown') {
      this.grenades.push({ ownerId: msg.throwerId, x: msg.x, y: msg.y, vx: msg.vx, vy: msg.vy, fuse: 1.9, isLocalAuth: false });
    } else if (msg.type === 'soldier_damaged') {
      const t = this.soldiers.get(msg.targetId);
      if (!t) return;
      t.hp = msg.newHp;
      if (t.isLocal) {
        t.vx += msg.kbX;
        t.vy += msg.kbY;
        this.shakeMag = Math.max(this.shakeMag, 8);
        this.audio.playHit();
      }
      this.spawnSparks(t.x, t.y - 8, '#ef4444', 7);
      this.addFloater(t.x, t.y - 36, `-${Math.round(msg.damage)}`, '#f87171');
    } else if (msg.type === 'soldier_killed') {
      const v = this.soldiers.get(msg.victimId);
      const k = msg.killerId ? this.soldiers.get(msg.killerId) : undefined;
      if (v) {
        v.alive = false;
        v.hp = 0;
        v.deaths = msg.victimDeaths;
        v.respawnTimer = RESPAWN_TIME_SEC;
        this.spawnExplosionVisual(v.x, v.y, 45, v.avatar.suitColor);
      }
      if (k) { k.kills = msg.killerKills; k.streak = msg.killerStreak; k.bestStreak = Math.max(k.bestStreak, k.streak); }
      this.announceKO(k, v, msg.source);
    } else if (msg.type === 'soldier_respawned') {
      const s = this.soldiers.get(msg.playerId);
      if (!s) return;
      s.alive = true; s.hp = msg.hp; s.shield = 0; s.x = msg.x; s.y = msg.y; s.netX = msg.x; s.netY = msg.y; s.vx = 0; s.vy = 0; s.invulnTimer = 1.8;
      if (s.isLocal) this.elRespawn?.classList.add('hidden');
    } else if (msg.type === 'timer_sync') {
      this.timeRemaining = msg.timeRemaining;
    } else if (msg.type === 'match_over') {
      this.matchEnded = true;
      const me = this.soldiers.get(this.localPlayerId);
      this.callbacks.onMatchOver(msg.standings, me?.kills ?? 0, msg.standings[0]?.id === this.localPlayerId, me?.bestStreak ?? 0);
    } else if (msg.type === 'player_emote') {
      const s = this.soldiers.get(msg.playerId);
      if (s) { s.emoteText = msg.text; s.emoteTimer = 2.6; }
    } else if (msg.type === 'match_restarted') {
      this.matchEnded = false;
      this.timeRemaining = msg.timeRemaining;
      for (const s of this.soldiers.values()) { s.kills = 0; s.deaths = 0; s.streak = 0; s.hp = s.maxHp; }
      this.callbacks.onBanner('REMATCH LIVE!', '#22c55e');
    }
  }

  private addNetSoldier(p: NetSoldierState, isLocal: boolean): void {
    const s = this.spawnSoldier({ id: p.id, name: p.name, avatar: p.avatar, isBot: p.isBot, isLocal, isRemoteHuman: !isLocal && !p.isBot, x: p.x, y: p.y, primary: p.weapon });
    s.hp = p.hp; s.kills = p.kills; s.deaths = p.deaths; s.alive = p.alive;
    s.netX = p.x; s.netY = p.y; s.netAim = p.aimAngle;
  }

  // ==========================================
  // Weapons, Grenades & Swept Collisions
  // ==========================================
  private fireSoldierWeapon(s: SoldierEntity): void {
    if (s.fireCooldown > 0 || s.reloadTimer > 0 || !s.alive) return;
    const wId = s.weapons[s.activeSlot];
    const w = WEAPONS[wId];
    const isDual = s.dualWield[s.activeSlot];

    if (s.ammo[s.activeSlot] <= 0) {
      s.reloadMax = w.reloadMs / 1000;
      s.reloadTimer = s.reloadMax;
      if (s.isLocal) this.audio.playReload();
      return;
    }

    s.ammo[s.activeSlot] -= 1;
    s.fireCooldown = (w.fireRateMs / 1000) * (isDual ? 0.6 : 1);
    s.recoil = 1.0;
    s.muzzleFlash = 0.055;
    if (s.isLocal) this.localShotsFired += 1;

    const altOff = isDual ? (s.ammo[s.activeSlot] % 2 === 0 ? -5 : 4) : 0;
    const muzX = s.x + Math.cos(s.aimAngle) * (w.length + 6);
    const muzY = s.y - 6 + altOff + Math.sin(s.aimAngle) * (w.length + 6);
    this.spawnBullets(s, wId, muzX, muzY, s.aimAngle, true);

    // Eject spinning brass shell casing!
    if (!w.flame && !w.explosive && !w.beam && !w.bounces) {
      this.particles.push({
        x: s.x,
        y: s.y - 8 + altOff,
        vx: -s.facing * (70 + Math.random() * 60),
        vy: -(110 + Math.random() * 70),
        size: 4,
        color: '#fbbf24',
        life: 0,
        maxLife: 1.1,
        gravity: 650,
        isShell: true,
        rot: Math.random() * 6,
        vrot: (Math.random() - 0.5) * 18,
      });
    }

    // Recoil kickback (+ iconic Minigun mid-air jet thrust recoil!)
    const kbMul = w.selfKnockback ? w.selfKnockback : w.recoil * 6;
    s.vx -= Math.cos(s.aimAngle) * kbMul;
    s.vy -= Math.sin(s.aimAngle) * (w.selfKnockback ? w.selfKnockback * 0.55 : w.recoil * 3);
    if (s.isLocal) {
      this.audio.playShot(wId);
      this.shakeMag = Math.max(this.shakeMag, w.recoil * 0.72);
      if (this.mode === 'multiplayer') this.net.send({ type: 'shoot', weapon: wId, x: muzX, y: muzY, angle: s.aimAngle });
    }

    if (s.ammo[s.activeSlot] <= 0) {
      s.reloadMax = w.reloadMs / 1000;
      s.reloadTimer = s.reloadMax;
    }
  }

  private spawnBullets(owner: SoldierEntity, wId: WeaponId, x: number, y: number, angle: number, isAuth: boolean): void {
    const w = WEAPONS[wId];
    const spreadMult = owner.crouching ? 0.52 : owner.dualWield[owner.activeSlot] ? 1.25 : 1.0;
    for (let i = 0; i < w.pellets; i++) {
      const a = angle + (Math.random() - 0.5) * w.spread * spreadMult;
      this.bullets.push({
        ownerId: owner.id,
        weapon: wId,
        x,
        y,
        vx: Math.cos(a) * w.speed,
        vy: Math.sin(a) * w.speed,
        distLeft: w.range,
        damage: w.damage,
        color: w.color,
        explosive: !!w.explosive,
        flame: !!w.flame,
        beam: !!w.beam,
        bouncesLeft: w.bounces || 0,
        bouncedCount: 0,
        rot: 0,
        isLocalAuth: isAuth || owner.isBot,
      });
    }
  }

  private throwGrenade(s: SoldierEntity): void {
    if (s.grenades <= 0 || s.grenadeCooldown > 0 || !s.alive) return;
    s.grenades -= 1;
    s.grenadeCooldown = 0.75;
    const vx = Math.cos(s.aimAngle) * 580 + s.vx * 0.35;
    const vy = Math.sin(s.aimAngle) * 580 - 120;
    this.grenades.push({ ownerId: s.id, x: s.x, y: s.y - 10, vx, vy, fuse: 1.9, isLocalAuth: true });
    if (s.isLocal && this.mode === 'multiplayer') {
      this.net.send({ type: 'throw_grenade', x: s.x, y: s.y - 10, vx, vy });
    }
  }

  private detonateExplosion(cx: number, cy: number, radius: number, maxDmg: number, ownerId: string, source: string, isAuth: boolean): void {
    this.spawnExplosionVisual(cx, cy, radius, '#f97316');
    this.scorchMarks.push({ x: cx, y: cy, r: radius * 0.42, life: 0, maxLife: 18 });
    if (this.scorchMarks.length > 24) this.scorchMarks.shift();
    this.shockwaves.push({ x: cx, y: cy, r: 10, maxR: radius * 1.15, life: 0, maxLife: 0.28, color: '#fbbf24' });
    this.audio.playExplosion(radius > 100);
    const local = this.soldiers.get(this.localPlayerId);
    if (local && Math.hypot(local.x - cx, local.y - cy) < 520) {
      this.shakeMag = Math.max(this.shakeMag, 14);
    }
    if (!isAuth) return;

    const m = MAPS[this.currentMapId];
    // Shatter nearby destructible supply crates!
    for (const c of this.crates) {
      if (c.destroyed) continue;
      const blk = m.blocks[c.blockIdx];
      if (Math.hypot(blk.x + blk.w / 2 - cx, blk.y + blk.h / 2 - cy) < radius + 45) {
        this.damageCrate(c.blockIdx, maxDmg, m);
      }
    }

    const owner = this.soldiers.get(ownerId) || null;
    for (const s of this.soldiers.values()) {
      if (!s.alive) continue;
      if (this.gameMode === 'tdm' && owner && owner.id !== s.id && owner.team !== 'none' && owner.team === s.team) continue;
      const dx = s.x - cx;
      const dy = s.y - cy;
      const d = Math.hypot(dx, dy);
      if (d < radius) {
        const falloff = 1 - (d / radius) * 0.55;
        const dmg = Math.round(maxDmg * falloff);
        const kb = 440 * falloff;
        this.applyDamage(s, owner, dmg, (dx / (d || 1)) * kb, (dy / (d || 1)) * kb - 180, source);
      }
    }

    // Chain-detonate nearby explosive TNT barrels!
    for (const b of this.barrels) {
      if (b.active && Math.hypot(b.x - cx, b.y - cy) < radius) {
        b.active = false;
        b.respawnTimer = 14;
        this.detonateExplosion(b.x, b.y, 155, 95, ownerId, 'TNT BARREL', true);
      }
    }
  }

  private applyDamage(
    victim: SoldierEntity,
    attacker: SoldierEntity | null,
    damage: number,
    kbX: number,
    kbY: number,
    source: string,
    isHeadshot = false
  ): void {
    if (!victim.alive || victim.invulnTimer > 0) return;
    if (this.gameMode === 'tdm' && attacker && attacker.id !== victim.id && attacker.team !== 'none' && attacker.team === victim.team) {
      return; // Zero friendly fire in Team Deathmatch!
    }
    if (this.mode === 'multiplayer' && victim.isRemoteHuman) {
      // ONLY our real local player can report damage to remote human opponents (never local warmup bots!)
      if (!attacker?.isLocal) return;
      this.net.send({ type: 'hit_soldier', targetId: victim.id, damage, kbX, kbY, source });
      if (isHeadshot) this.audio.playHeadshot(); else this.audio.playHit();
      this.hitMarkerTimer = 0.18;
      this.hitMarkerKill = false;
      return;
    }

    victim.sinceDamaged = 0;
    let remaining = damage;
    let absorbedByShield = false;
    if (victim.shield > 0) {
      const absorb = Math.min(victim.shield, remaining);
      victim.shield -= absorb;
      remaining -= absorb;
      absorbedByShield = absorb > 0;
    }
    if (remaining > 0) victim.hp = Math.max(0, victim.hp - remaining);
    victim.vx += kbX;
    victim.vy += kbY;
    if (attacker && attacker.id !== victim.id) victim.lastAttackerId = attacker.id;

    this.spawnSparks(victim.x, victim.y - (isHeadshot ? 20 : 8), absorbedByShield ? '#38bdf8' : isHeadshot ? '#fbbf24' : '#ef4444', isHeadshot ? 10 : 6);
    this.addFloater(
      victim.x,
      victim.y - 38,
      isHeadshot ? `HEADSHOT -${Math.round(damage)}` : `-${Math.round(damage)}`,
      absorbedByShield ? '#38bdf8' : isHeadshot || damage >= 70 ? '#fbbf24' : '#f87171'
    );
    if (attacker?.isLocal || victim.isLocal) {
      if (isHeadshot && attacker?.isLocal) this.audio.playHeadshot();
      else this.audio.playHit();
      if (attacker?.isLocal && !victim.isLocal) {
        this.localShotsHit += 1;
        this.hitMarkerTimer = 0.18;
        this.hitMarkerKill = victim.hp <= 0;
      }
      if (victim.isLocal) {
        this.shakeMag = Math.max(this.shakeMag, 7);
        this.damageFlash = 0.42;
      }
    }

    if (victim.hp <= 0) {
      victim.alive = false;
      victim.shield = 0;
      victim.deaths += 1;
      victim.streak = 0;
      victim.respawnTimer = RESPAWN_TIME_SEC;
      this.spawnExplosionVisual(victim.x, victim.y, 50, victim.avatar.suitColor);
      // Pop soldier's helmet/headgear spinning into the air!
      this.flyingHelmets.push({
        x: victim.x,
        y: victim.y - 22,
        vx: kbX * 0.45 + (Math.random() - 0.5) * 140,
        vy: -240 - Math.random() * 140,
        rot: 0,
        vrot: (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 9),
        hat: victim.avatar.hat,
        suitColor: victim.avatar.suitColor,
        vestColor: victim.avatar.vestColor,
        life: 0,
        maxLife: 4.5,
      });
      if (attacker?.isLocal && (isHeadshot || damage >= 75)) {
        this.hitStopTimer = 0.032; // tactile KO impact freeze-frame!
      }
      if (attacker && attacker.id !== victim.id) {
        attacker.kills += 1;
        if (isHeadshot) attacker.headshots += 1;
        attacker.streak += 1;
        attacker.bestStreak = Math.max(attacker.bestStreak, attacker.streak);
        if (this.gameMode === 'tdm') {
          if (attacker.team === 'alpha') this.teamAlphaScore += 1;
          else if (attacker.team === 'bravo') this.teamBravoScore += 1;
        }
        if (attacker.isBot && Math.random() < 0.28) {
          attacker.emoteText = attacker.streak >= 3 ? 'UNSTOPPABLE!' : QUICK_EMOTES[Math.floor(Math.random() * QUICK_EMOTES.length)].text;
          attacker.emoteTimer = 2.2;
        }
      }
      this.announceKO(attacker ?? undefined, victim, isHeadshot ? `${source} HS` : source);
    }
  }

  private announceKO(killer: SoldierEntity | undefined, victim: SoldierEntity | undefined, source: string): void {
    if (!victim || this.mode === 'lobby') return;
    const isLocalKill = killer?.id === this.localPlayerId;
    const isLocalVictim = victim.id === this.localPlayerId;
    this.callbacks.onKillFeed(killer ? killer.name : 'HAZARD', victim.name, source, isLocalKill || isLocalVictim);

    if (!this.firstBloodClaimed && killer && killer.id !== victim.id) {
      this.firstBloodClaimed = true;
      if (isLocalKill) {
        this.audio.playStreak(3);
        this.callbacks.onBanner(`FIRST BLOOD // ${victim.name}`, '#d43f3a');
        return;
      }
    }

    if (isLocalKill) {
      const st = killer!.streak;
      if (st >= 2) this.audio.playStreak(st);
      else this.audio.playKO(true);
      const streak =
        st >= 7 ? `GODLIKE // ${st}x STREAK` :
        st >= 5 ? `UNSTOPPABLE // ${st}x` :
        st === 4 ? 'MEGA KILL (4x)' :
        st === 3 ? 'TRIPLE KILL' :
        st === 2 ? 'DOUBLE KILL' :
        source.endsWith(' HS') ? `HEADSHOT KO // ${victim.name}` :
        source.includes('RICOCHET') ? `RICOCHET KILL // ${victim.name}` :
        `KIA // ${victim.name}`;
      this.callbacks.onBanner(streak, st >= 3 ? '#f97316' : '#d49b28');
    } else if (isLocalVictim) {
      this.audio.playKO(false);
      if (this.elRespawn && this.elRespawnSub) {
        this.elRespawn.classList.remove('hidden');
        this.elRespawnSub.textContent = killer ? `Eliminated by ${killer.name} (${source})` : `Eliminated (${source})`;
      }
    }
  }

  // Swept Zero-Clipping AABB Axis-Separated Movement!
  private moveSoldierWithCollisions(s: SoldierEntity, blocks: RectBlock[], dt: number): void {
    // 1. Horizontal X pass
    s.x += s.vx * dt;
    for (const b of blocks) {
      if (s.x + HALF_W > b.x && s.x - HALF_W < b.x + b.w && s.y + HALF_H > b.y + 2 && s.y - HALF_H < b.y + b.h - 2) {
        if (s.vx > 0) s.x = b.x - HALF_W;
        else if (s.vx < 0) s.x = b.x + b.w + HALF_W;
        s.vx = 0;
      }
    }

    // 2. Vertical Y pass
    s.y += s.vy * dt;
    s.grounded = false;
    for (const b of blocks) {
      if (s.x + HALF_W > b.x + 2 && s.x - HALF_W < b.x + b.w - 2 && s.y + HALF_H > b.y && s.y - HALF_H < b.y + b.h) {
        if (s.vy > 0) {
          s.y = b.y - HALF_H;
          s.vy = 0;
          s.grounded = true;
        } else if (s.vy < 0) {
          s.y = b.y + b.h + HALF_H;
          s.vy = 0;
        }
      }
    }
  }

  // ==========================================
  // Main Loop (Update + Render)
  // ==========================================
  private loop(now: number): void {
    requestAnimationFrame((t) => this.loop(t));
    const rawDt = (now - this.lastFrameTime) / 1000;
    const dt = Math.min(0.04, Math.max(0.001, rawDt));
    this.lastFrameTime = now;
    this.elapsed += dt;

    this.fpsFrames += 1;
    this.fpsAccum += rawDt;
    if (this.fpsAccum >= 0.45) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsFrames = 0;
      this.fpsAccum = 0;
    }

    if (!this.matchEnded) {
      if (this.hitStopTimer > 0) {
        this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      } else {
        this.stepSimulation(dt);
      }
    }
    const meJet = this.mode !== 'lobby' ? this.soldiers.get(this.localPlayerId) : undefined;
    this.audio.setJetpackSound(Boolean(meJet && meJet.alive && meJet.jetpacking && !this.matchEnded));
    this.render();

    this.hudSyncAccum += dt;
    if (this.mode !== 'lobby' && this.hudSyncAccum >= 0.06) {
      this.hudSyncAccum = 0;
      this.updateHud();
    }
  }

  private stepSimulation(dt: number): void {
    const m = MAPS[this.currentMapId];
    const activeBlocks = this.getActiveBlocks(m);

    if (this.mode === 'solo') {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      if (this.timeRemaining <= 0) {
        this.matchEnded = true;
        const scoreOf = (s: SoldierEntity) => (this.gameMode === 'koth' ? s.hillScore : s.kills);
        const standings = Array.from(this.soldiers.values())
          .sort((a, b) => scoreOf(b) - scoreOf(a) || b.kills - a.kills || a.deaths - b.deaths)
          .map((s) => ({ id: s.id, name: s.name, suitColor: s.avatar.suitColor, kills: s.kills, deaths: s.deaths }));
        const me = this.soldiers.get(this.localPlayerId);
        const localWon =
          this.gameMode === 'tdm'
            ? this.teamAlphaScore >= this.teamBravoScore
            : standings[0]?.id === this.localPlayerId;
        this.callbacks.onMatchOver(standings, me?.kills ?? 0, localWon, me?.bestStreak ?? 0);
        return;
      }
    }

    // Crate respawn timers + scorch decal fading
    for (const c of this.crates) {
      if (c.destroyed) {
        c.respawnTimer -= dt;
        if (c.respawnTimer <= 0) { c.destroyed = false; c.hp = c.maxHp; }
      }
    }
    for (let i = this.scorchMarks.length - 1; i >= 0; i--) {
      this.scorchMarks[i].life += dt;
      if (this.scorchMarks[i].life >= this.scorchMarks[i].maxLife) this.scorchMarks.splice(i, 1);
    }
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life += dt;
      sw.r = sw.maxR * Math.min(1, sw.life / sw.maxLife);
      if (sw.life >= sw.maxLife) this.shockwaves.splice(i, 1);
    }
    for (let i = this.flyingHelmets.length - 1; i >= 0; i--) {
      const fh = this.flyingHelmets[i];
      fh.life += dt;
      if (fh.life >= fh.maxLife) { this.flyingHelmets.splice(i, 1); continue; }
      fh.vy += GRAVITY * 0.9 * dt;
      fh.x += fh.vx * dt;
      fh.y += fh.vy * dt;
      fh.rot += fh.vrot * dt;
      for (const blk of activeBlocks) {
        if (fh.x > blk.x && fh.x < blk.x + blk.w && fh.y + 8 > blk.y && fh.y - 8 < blk.y + blk.h) {
          fh.vy *= -0.45;
          fh.vx *= 0.72;
          fh.vrot *= 0.65;
          fh.y = blk.y - 8;
        }
      }
    }

    // Tactical Parachute Supply Airdrops (every 30s in active battle!)
    if (this.mode !== 'lobby') {
      this.airdropTimer -= dt;
      if (this.airdropTimer <= 0 && this.airdrops.length < 2) {
        this.airdropTimer = 30;
        const dropX = 280 + Math.random() * (m.width - 560);
        const powerWeps: WeaponId[] = ['minigun', 'sawgun', 'laser', 'rpg', 'sniper'];
        this.airdrops.push({
          x: dropX,
          y: 95,
          vy: 74,
          landed: false,
          weapon: powerWeps[Math.floor(Math.random() * powerWeps.length)],
          life: 0,
        });
        this.audio.playAirdropAlert();
        this.callbacks.onBanner('SUPPLY AIRDROP INBOUND!', '#d49b28');
      }
      for (let ai = this.airdrops.length - 1; ai >= 0; ai--) {
        const ad = this.airdrops[ai];
        ad.life += dt;
        if (ad.life > 38) { this.airdrops.splice(ai, 1); continue; }
        if (!ad.landed) {
          ad.y += ad.vy * dt;
          if (Math.random() < 0.4) {
            this.particles.push({
              x: ad.x + (Math.random() - 0.5) * 10,
              y: ad.y - 12,
              vx: (Math.random() - 0.5) * 18,
              vy: -35 - Math.random() * 25,
              size: 5 + Math.random() * 4,
              color: '#dc2626',
              life: 0,
              maxLife: 0.65,
              gravity: -35,
            });
          }
          for (const blk of activeBlocks) {
            if (ad.x + 18 > blk.x && ad.x - 18 < blk.x + blk.w && ad.y + 18 > blk.y && ad.y - 18 < blk.y + blk.h) {
              ad.y = blk.y - 18;
              ad.landed = true;
              this.spawnSparks(ad.x, blk.y, '#d49b28', 10);
              break;
            }
          }
        }
        // Claim airdrop crate!
        for (const s of this.soldiers.values()) {
          if (!s.alive || s.id === 'showcase') continue;
          if (Math.hypot(s.x - ad.x, s.y - ad.y) < 38) {
            s.hp = Math.min(s.maxHp, s.hp + 50);
            s.shield = 50;
            s.weapons[s.activeSlot] = ad.weapon;
            s.dualWield[s.activeSlot] = false;
            s.ammo[s.activeSlot] = WEAPONS[ad.weapon].magSize;
            s.reloadTimer = 0;
            this.spawnSparks(ad.x, ad.y, '#fbbf24', 16);
            if (s.isLocal) {
              this.audio.playPickup();
              this.addFloater(s.x, s.y - 44, `AIRDROP: ${WEAPONS[ad.weapon].shortName} + SHIELD!`, '#fbbf24');
            }
            this.airdrops.splice(ai, 1);
            break;
          }
        }
      }
    }

    // King of the Hill Capture Logic!
    if (this.mode !== 'lobby' && this.gameMode === 'koth' && m.hillZones && m.hillZones.length > 0) {
      this.hillSwitchTimer -= dt;
      if (this.hillSwitchTimer <= 0) {
        this.hillSwitchTimer = 35;
        this.hillIndex = (this.hillIndex + 1) % m.hillZones.length;
        this.callbacks.onBanner('HILL RELOCATED // CAPTURE NEW ZONE', '#d49b28');
      }
      const hz = m.hillZones[this.hillIndex % m.hillZones.length];
      const inHill: SoldierEntity[] = [];
      for (const s of this.soldiers.values()) {
        if (s.alive && s.id !== 'showcase' && Math.hypot(s.x - hz.x, s.y - hz.y) <= hz.r) inHill.push(s);
      }
      this.hillContested = inHill.length > 1;
      if (inHill.length === 1) {
        this.hillHolderName = inHill[0].name;
        this.hillTickAccum += dt;
        if (this.hillTickAccum >= 1.0) {
          this.hillTickAccum -= 1.0;
          inHill[0].hillScore += 1;
          if (inHill[0].isLocal) this.addFloater(inHill[0].x, inHill[0].y - 44, '+1 HILL', '#fbbf24');
        }
      } else {
        this.hillHolderName = inHill.length > 1 ? 'CONTESTED' : '';
      }
    }

    // Pickups & Barrels respawn
    for (const p of this.pickups) {
      if (!p.active) {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) p.active = true;
      }
    }
    for (const b of this.barrels) {
      if (!b.active) {
        b.respawnTimer -= dt;
        if (b.respawnTimer <= 0) { b.active = true; b.hp = 35; }
      }
    }

    let top: SoldierEntity | null = null;
    for (const s of this.soldiers.values()) {
      if (s.kills > 0 && (!top || s.kills > top.kills)) top = s;
    }
    this.leaderId = top ? top.id : null;

    const allSoldiers = Array.from(this.soldiers.values());

    for (const s of allSoldiers) {
      if (s.recoil > 0) s.recoil = Math.max(0, s.recoil - dt * 8);
      if (s.muzzleFlash > 0) s.muzzleFlash = Math.max(0, s.muzzleFlash - dt);
      if (s.invulnTimer > 0) s.invulnTimer = Math.max(0, s.invulnTimer - dt);
      if (s.fireCooldown > 0) s.fireCooldown = Math.max(0, s.fireCooldown - dt);
      if (s.grenadeCooldown > 0) s.grenadeCooldown = Math.max(0, s.grenadeCooldown - dt);
      if (s.meleeCooldown > 0) s.meleeCooldown = Math.max(0, s.meleeCooldown - dt);

      if (s.reloadTimer > 0) {
        s.reloadTimer -= dt;
        if (s.reloadTimer <= 0) {
          s.reloadTimer = 0;
          s.ammo[s.activeSlot] = this.getEffectiveMag(s, s.activeSlot);
        }
      }
      if (s.emoteTimer && s.emoteTimer > 0) {
        s.emoteTimer -= dt;
        if (s.emoteTimer <= 0) s.emoteText = undefined;
      }
      // Classic Mini Militia Out-of-Combat Slow Health Regeneration (starts 5s after last hit!)
      if (s.alive && s.id !== 'showcase') {
        s.sinceDamaged += dt;
        if (s.sinceDamaged >= 5.0 && s.hp < s.maxHp) {
          s.hp = Math.min(s.maxHp, s.hp + 9 * dt);
        }
      }

      if (!s.alive) {
        if (!s.isRemoteHuman && (this.mode !== 'multiplayer' || s.isBot)) {
          s.respawnTimer -= dt;
          if (s.respawnTimer <= 0) {
            const sp = m.spawns[Math.floor(Math.random() * m.spawns.length)];
            s.alive = true; s.hp = s.maxHp; s.x = sp.x; s.y = sp.y; s.vx = 0; s.vy = 0;
            s.jetFuel = 100; s.invulnTimer = 1.6; s.grenades = 3;
            s.ammo[0] = WEAPONS[s.weapons[0]].magSize;
            if (s.isLocal) this.elRespawn?.classList.add('hidden');
          }
        } else if (s.isLocal) {
          s.respawnTimer = Math.max(0, s.respawnTimer - dt);
        }
        continue;
      }

      if (s.id === 'showcase') {
        // Gentle floating hero showcase pose in Lobby!
        s.aimAngle = Math.sin(this.elapsed * 0.9) * 0.25;
        s.facing = 1;
        s.jetpacking = Math.sin(this.elapsed * 2.5) > 0.3;
        continue;
      }

      if (s.isRemoteHuman) {
        if (s.netX !== undefined) s.x += (s.netX - s.x) * Math.min(1, dt * 15);
        if (s.netY !== undefined) s.y += (s.netY - s.y) * Math.min(1, dt * 15);
        if (s.netAim !== undefined) s.aimAngle = s.netAim;
        continue;
      }

      if (s.isLocal) {
        const moveX = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
        const wantJet = this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.keys.has('Space');
        s.crouching = (this.keys.has('KeyS') || this.keys.has('ArrowDown')) && s.grounded;

        // Convert screen mouse cursor -> exact world coordinates for 360° aiming!
        const worldMouseX = this.camX + (this.mouseX - window.innerWidth / 2) / this.camZoom;
        const worldMouseY = this.camY + (this.mouseY - window.innerHeight / 2) / this.camZoom;
        s.aimAngle = Math.atan2(worldMouseY - (s.y - 6), worldMouseX - s.x);
        s.facing = Math.cos(s.aimAngle) >= 0 ? 1 : -1;

        this.applySoldierMotion(s, moveX, wantJet, activeBlocks, dt);

        if (this.mouseLeft) this.fireSoldierWeapon(s);
        if (this.grenadeQueued) { this.throwGrenade(s); this.grenadeQueued = false; }
        if (this.meleeQueued) {
          this.meleeQueued = false;
          if (s.meleeCooldown <= 0) {
            s.meleeCooldown = 0.5;
            s.recoil = -0.9;
            for (const o of allSoldiers) {
              if (o.id === s.id || !o.alive) continue;
              if (Math.hypot(o.x - s.x, o.y - s.y) < 58) {
                this.applyDamage(o, s, 50, s.facing * 420, -220, 'MELEE BASH');
              }
            }
          }
        }
      } else {
        this.stepBot(s, allSoldiers, m, activeBlocks, dt);
      }

      // Jetpack smoke particles
      if (s.jetpacking && Math.random() < 0.6) {
        this.particles.push({
          x: s.x - s.facing * 14,
          y: s.y + 12,
          vx: (Math.random() - 0.5) * 40,
          vy: 90 + Math.random() * 60,
          size: 5 + Math.random() * 4,
          color: s.avatar.jetpack === 'plasma' ? '#38bdf8' : '#cbd5e1',
          life: 0,
          maxLife: 0.35,
          gravity: -40,
        });
      }

      // Map-Specific Interactive Mechanics (Air-Vents, Lava Trench, Teleporter Warp Gates!)
      if (s.portalCooldown && s.portalCooldown > 0) s.portalCooldown = Math.max(0, s.portalCooldown - dt);

      // 1. Updraft Air-Vents (Outpost Alpha & High Tower)
      if (m.jumpPads) {
        for (const pad of m.jumpPads) {
          if (s.x > pad.x && s.x < pad.x + pad.w && Math.abs(s.y + HALF_H - pad.y) < 28 && s.vy > pad.vy * 0.45) {
            s.vy = pad.vy;
            s.grounded = false;
            s.jetFuel = Math.min(100, s.jetFuel + 28);
            this.spawnSparks(s.x, pad.y, '#cbd5e1', 8);
            if (s.isLocal) {
              this.audio.playPickup();
              this.addFloater(s.x, s.y - 36, 'UPDRAFT BOOST!', '#38bdf8');
            }
          }
        }
      }

      // 2. Molten Lava Hazard Pit (Catacombs)
      if (m.hazards && s.id !== 'showcase') {
        for (const hz of m.hazards) {
          if (s.x + HALF_W > hz.x && s.x - HALF_W < hz.x + hz.w && s.y + HALF_H > hz.y && s.y - HALF_H < hz.y + hz.h) {
            s.vy = Math.min(s.vy, -360); // thermal bounce out of lava
            s.hazardAccum = (s.hazardAccum || 0) + dt;
            if (Math.random() < 0.5) this.spawnSparks(s.x, hz.y, '#f97316', 3);
            if (s.hazardAccum >= 0.35) {
              s.hazardAccum = 0;
              const dmg = Math.round(hz.dps * 0.35);
              if (s.isLocal || (!s.isRemoteHuman && this.mode === 'solo')) {
                this.applyDamage(s, null, dmg, 0, -180, 'MOLTEN LAVA');
              }
            }
          }
        }
      }

      // 3. Paired Tactical Teleporter Warp Gates (Desert Yard)
      if (m.portals && s.id !== 'showcase' && (!s.portalCooldown || s.portalCooldown <= 0)) {
        for (const pt of m.portals) {
          if (Math.hypot(s.x - pt.x, s.y - pt.y) < 30) {
            this.spawnSparks(pt.x, pt.y, pt.color, 12);
            s.x = pt.targetX;
            s.y = pt.targetY;
            s.vy = -120;
            s.portalCooldown = 1.6;
            this.spawnSparks(s.x, s.y, pt.color, 14);
            if (s.isLocal) {
              this.audio.playPickup();
              this.addFloater(s.x, s.y - 38, `${pt.label} TELEPORT!`, pt.color);
            }
            break;
          }
        }
      }

      // Check Pickups (Weapons + AKIMBO Dual-Wield, Medkits, Shields & Grenades!)
      for (let pi = this.pickups.length - 1; pi >= 0; pi--) {
        const pk = this.pickups[pi];
        if (!pk.active) continue;
        if (Math.hypot(s.x - pk.x, s.y - pk.y) < 36) {
          const consume = (respawnSec: number) => {
            if (pk.oneShot) this.pickups.splice(pi, 1);
            else { pk.active = false; pk.respawnTimer = respawnSec; }
          };
          if (pk.kind === 'medkit' && s.hp < s.maxHp) {
            consume(11);
            s.hp = Math.min(s.maxHp, s.hp + 45);
            if (s.isLocal) { this.audio.playPickup(); this.addFloater(s.x, s.y - 36, '+45 HP', '#22c55e'); }
          } else if (pk.kind === 'shield' && s.shield < 50) {
            consume(14);
            s.shield = 50;
            if (s.isLocal) { this.audio.playPickup(); this.addFloater(s.x, s.y - 38, '+50 SHIELD!', '#38bdf8'); }
          } else if (pk.kind === 'grenade' && s.grenades < 5) {
            consume(10);
            s.grenades = Math.min(5, s.grenades + 2);
            if (s.isLocal) { this.audio.playPickup(); this.addFloater(s.x, s.y - 36, '+2 FRAGS', '#fbbf24'); }
          } else if (pk.kind === 'weapon' && pk.weapon) {
            const curW = s.weapons[s.activeSlot];
            const canAkimbo = curW === pk.weapon && !!WEAPONS[pk.weapon].dualWieldable && !s.dualWield[s.activeSlot];
            const wantPickup = !s.isLocal || this.interactQueued || curW === 'pistol' || canAkimbo;
            if (wantPickup) {
              consume(9);
              if (canAkimbo) {
                s.dualWield[s.activeSlot] = true;
                s.ammo[s.activeSlot] = this.getEffectiveMag(s, s.activeSlot);
                s.reloadTimer = 0;
                if (s.isLocal) {
                  this.interactQueued = false;
                  this.audio.playPickup();
                  this.addFloater(s.x, s.y - 42, `AKIMBO DUAL ${WEAPONS[pk.weapon].shortName}!`, '#fbbf24');
                }
              } else {
                s.weapons[s.activeSlot] = pk.weapon;
                s.dualWield[s.activeSlot] = false;
                s.ammo[s.activeSlot] = WEAPONS[pk.weapon].magSize;
                s.reloadTimer = 0;
                if (s.isLocal) {
                  this.interactQueued = false;
                  this.audio.playPickup();
                  this.addFloater(s.x, s.y - 40, `EQUIPPED ${WEAPONS[pk.weapon].shortName}!`, '#fbbf24');
                }
              }
            }
          }
        }
      }
    }
    this.interactQueued = false;

    this.stepBullets(dt, m, allSoldiers);
    this.stepGrenades(dt, activeBlocks);
    this.stepParticles(dt, activeBlocks);

    // Camera follow
    if (this.mode !== 'lobby') {
      const me = this.soldiers.get(this.localPlayerId);
      if (me) {
        const w = WEAPONS[me.weapons[me.activeSlot]];
        const targetZoom = w.zoomOut || 1.0;
        this.camZoom += (targetZoom - this.camZoom) * Math.min(1, dt * 6);
        // Look slightly ahead toward mouse aim just like Mini Militia!
        const leadX = Math.cos(me.aimAngle) * (w.zoomOut ? 140 : 65);
        const leadY = Math.sin(me.aimAngle) * (w.zoomOut ? 90 : 42);
        this.camX += (me.x + leadX - this.camX) * Math.min(1, dt * 8);
        this.camY += (me.y + leadY - this.camY) * Math.min(1, dt * 8);

        if (this.mode === 'multiplayer') {
          this.netSyncAccum += dt;
          if (this.netSyncAccum >= 0.05) {
            this.netSyncAccum = 0;
            this.net.send({
              type: 'state',
              state: { x: me.x, y: me.y, aimAngle: me.aimAngle, facing: me.facing, jetpacking: me.jetpacking, crouching: me.crouching, weapon: me.weapons[me.activeSlot] },
            });
          }
        }
      }
    }

    if (this.shakeMag > 0.2) this.shakeMag *= Math.pow(0.01, dt);
    else this.shakeMag = 0;
    if (this.hitMarkerTimer > 0) this.hitMarkerTimer = Math.max(0, this.hitMarkerTimer - dt);
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt);
  }

  private applySoldierMotion(s: SoldierEntity, moveX: number, wantJet: boolean, blocks: RectBlock[], dt: number): void {
    const m = MAPS[this.currentMapId];
    const gravScale = m.gravityScale ?? 1.0;
    const fricScale = m.frictionScale ?? 1.0;

    const maxVx = s.crouching ? 150 : fricScale < 0.5 ? 390 : 320;
    const accel = s.grounded ? (fricScale < 0.5 ? 1150 : 2200) : 1200;
    if (moveX !== 0) {
      s.vx += moveX * accel * dt;
      if (Math.abs(s.vx) > maxVx) s.vx = Math.sign(s.vx) * maxVx;
    } else {
      const groundDrag = fricScale < 0.5 ? 0.56 : 0.002;
      s.vx *= Math.pow(s.grounded ? groundDrag : 0.25, dt);
    }

    if (wantJet && s.jetFuel > 2) {
      s.jetpacking = true;
      s.vy = Math.max(-460, s.vy - 1720 * dt);
      s.jetFuel = Math.max(0, s.jetFuel - 42 * dt);
      if (Math.random() < 0.42) {
        this.particles.push({
          x: s.x - s.facing * 14 + (Math.random() - 0.5) * 4,
          y: s.y + 14,
          vx: -s.facing * (15 + Math.random() * 25) + (Math.random() - 0.5) * 20,
          vy: 55 + Math.random() * 45,
          size: 4.5 + Math.random() * 4,
          color: Math.random() < 0.28 ? '#f97316' : '#525860',
          life: 0,
          maxLife: 0.32 + Math.random() * 0.2,
          gravity: -40,
        });
      }
    } else {
      s.jetpacking = false;
      s.jetFuel = Math.min(100, s.jetFuel + (s.grounded ? 62 : 18) * dt);
    }

    s.vy = Math.min(720, s.vy + GRAVITY * gravScale * dt);
    this.moveSoldierWithCollisions(s, blocks, dt);
  }

  private stepBot(bot: SoldierEntity, all: SoldierEntity[], m: MapDef, blocks: RectBlock[], dt: number): void {
    bot.botDecisionTimer -= dt;
    if (bot.botDecisionTimer <= 0) {
      bot.botDecisionTimer = 0.75 + Math.random() * 0.95;
      bot.botMoveDir = Math.random() < 0.5 ? -1 : 1;
      if (Math.random() < 0.48) bot.botJetTimer = 0.45 + Math.random() * 0.65;
    }
    if (bot.botJetTimer > 0) bot.botJetTimer -= dt;

    // Difficulty profile (RECRUIT / VETERAN / INSANE)
    const aimJitter = this.botDifficulty === 'recruit' ? 0.2 : this.botDifficulty === 'insane' ? 0.025 : 0.075;
    const fireProb = this.botDifficulty === 'recruit' ? 4.2 : this.botDifficulty === 'insane' ? 11.5 : 7.5;
    const leadFactor = this.botDifficulty === 'recruit' ? 0.0 : this.botDifficulty === 'insane' ? 0.24 : 0.12;

    // Find nearest hostile rival (respects TDM teams!)
    let target: SoldierEntity | null = null;
    let bestD = Infinity;
    for (const o of all) {
      if (o.id === bot.id || !o.alive || o.id === 'showcase') continue;
      if (this.gameMode === 'tdm' && bot.team !== 'none' && bot.team === o.team) continue;
      const d = Math.hypot(o.x - bot.x, o.y - bot.y);
      if (d < bestD) { bestD = d; target = o; }
    }

    let moveX = bot.botMoveDir;
    let wantJet = bot.botJetTimer > 0;
    if (bot.x < 160) moveX = 1;
    if (bot.x > m.width - 160) moveX = -1;
    if (bot.y > m.height - 190) wantJet = true;

    // Avoid hovering over Catacombs lava pit!
    if (m.hazards) {
      for (const hz of m.hazards) {
        if (bot.x > hz.x - 20 && bot.x < hz.x + hz.w + 20 && bot.y > hz.y - 110) wantJet = true;
      }
    }

    // Tactical Objective Priority: Medkit when low HP > Active KOTH Hill > Nearby Power Weapon/Shield
    let objective: { x: number; y: number } | null = null;
    if (bot.hp < 58) {
      for (const pk of this.pickups) {
        if (pk.active && (pk.kind === 'medkit' || pk.kind === 'shield') && Math.hypot(pk.x - bot.x, pk.y - bot.y) < 420) {
          objective = pk; break;
        }
      }
    }
    if (!objective && this.gameMode === 'koth' && m.hillZones && m.hillZones.length > 0) {
      objective = m.hillZones[this.hillIndex % m.hillZones.length];
    }
    if (!objective && (bot.weapons[bot.activeSlot] === 'pistol' || bot.shield === 0)) {
      for (const pk of this.pickups) {
        if (pk.active && (pk.kind === 'shield' || pk.kind === 'weapon') && Math.hypot(pk.x - bot.x, pk.y - bot.y) < 280) {
          objective = pk; break;
        }
      }
    }

    if (objective) {
      if (Math.abs(objective.x - bot.x) > 36) moveX = objective.x > bot.x ? 1 : -1;
      if (objective.y < bot.y - 50 && bot.jetFuel > 20) wantJet = true;
    }

    if (target) {
      if (!objective && bestD > 350) moveX = target.x > bot.x ? 1 : -1;
      if (!objective && target.y < bot.y - 80 && bot.jetFuel > 25) wantJet = true;
      const leadX = target.x + target.vx * leadFactor;
      const leadY = target.y - 6 + target.vy * leadFactor * 0.7;
      bot.aimAngle = Math.atan2(leadY - (bot.y - 6), leadX - bot.x) + (Math.random() - 0.5) * aimJitter;
      bot.facing = Math.cos(bot.aimAngle) >= 0 ? 1 : -1;
      if (bestD < 680 && Math.random() < dt * fireProb) this.fireSoldierWeapon(bot);
      if (bestD < 420 && bestD > 150 && bot.grenades > 0 && Math.random() < dt * (this.botDifficulty === 'insane' ? 0.45 : 0.25)) {
        this.throwGrenade(bot);
      }
    }

    this.applySoldierMotion(bot, moveX, wantJet, blocks, dt);
  }

  private stepBullets(dt: number, m: MapDef, allSoldiers: SoldierEntity[]): void {
    const destroyedSet = new Set<number>();
    for (const c of this.crates) if (c.destroyed) destroyedSet.add(c.blockIdx);

    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      const prevX = b.x;
      const prevY = b.y;
      const stepX = b.vx * dt;
      const stepY = b.vy * dt;
      b.x += stepX;
      b.y += stepY;
      b.distLeft -= Math.hypot(stepX, stepY);
      if (b.rot !== undefined) b.rot += dt * 28;

      if (b.explosive) {
        this.particles.push({ x: b.x, y: b.y, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, size: 6, color: '#cbd5e1', life: 0, maxLife: 0.35, gravity: -20 });
      }

      let hitWall = b.distLeft <= 0;
      let hitBlockIdx = -1;
      if (!hitWall) {
        for (let bi = 0; bi < m.blocks.length; bi++) {
          if (destroyedSet.has(bi)) continue;
          const blk = m.blocks[bi];
          if (b.x > blk.x && b.x < blk.x + blk.w && b.y > blk.y && b.y < blk.y + blk.h) {
            hitWall = true;
            hitBlockIdx = bi;
            break;
          }
        }
      }

      if (hitWall) {
        // Damage destructible wooden AMMO crates!
        if (hitBlockIdx >= 0 && m.blocks[hitBlockIdx].kind === 'crate' && b.isLocalAuth) {
          this.damageCrate(hitBlockIdx, b.damage, m);
        }
        // Ripsaw Sawblade Ricochet Bounce Physics (up to 4 bounces!)
        if (hitBlockIdx >= 0 && b.bouncesLeft && b.bouncesLeft > 0 && b.distLeft > 0) {
          const blk = m.blocks[hitBlockIdx];
          b.bouncesLeft -= 1;
          b.bouncedCount = (b.bouncedCount || 0) + 1;
          if (prevX <= blk.x || prevX >= blk.x + blk.w) {
            b.vx = -b.vx;
            b.x = prevX;
          } else {
            b.vy = -b.vy;
            b.y = prevY;
          }
          this.spawnSparks(b.x, b.y, '#fef08a', 6);
          if (b.ownerId === this.localPlayerId) this.audio.playRicochet();
          continue;
        }
        if (b.explosive) this.detonateExplosion(b.x, b.y, 155, b.damage, b.ownerId, 'RPG', b.isLocalAuth);
        else this.spawnSparks(b.x, b.y, b.color, b.flame ? 2 : b.beam ? 8 : 4);
        this.bullets.splice(i, 1);
        continue;
      }

      // Check explosive barrels!
      let hitSomething = false;
      for (const bar of this.barrels) {
        if (!bar.active) continue;
        if (Math.hypot(b.x - bar.x, b.y - bar.y) < 22) {
          bar.hp -= b.damage;
          hitSomething = true;
          if (bar.hp <= 0) {
            bar.active = false;
            bar.respawnTimer = 14;
            this.detonateExplosion(bar.x, bar.y, 160, 95, b.ownerId, 'TNT BARREL', b.isLocalAuth);
          }
          break;
        }
      }
      if (hitSomething) { this.bullets.splice(i, 1); continue; }

      // Check soldier hits (+ Headshot 1.65× Critical Detection!)
      for (const s of allSoldiers) {
        if (!s.alive || s.id === b.ownerId || s.id === 'showcase') continue;
        if (Math.abs(b.x - s.x) < HALF_W + 6 && Math.abs(b.y - (s.y - 4)) < HALF_H + 6) {
          if (b.explosive) {
            this.detonateExplosion(b.x, b.y, 155, b.damage, b.ownerId, 'RPG', b.isLocalAuth);
          } else if (b.isLocalAuth) {
            const owner = this.soldiers.get(b.ownerId) || null;
            const isHeadshot = !b.flame && b.y < s.y - 11;
            const finalDmg = isHeadshot ? Math.round(b.damage * 1.65) : b.damage;
            const spd = Math.hypot(b.vx, b.vy) || 1;
            const srcTag = b.bouncedCount && b.bouncedCount > 0 ? `RICOCHET ${WEAPONS[b.weapon].shortName}` : WEAPONS[b.weapon].shortName;
            this.applyDamage(s, owner, finalDmg, (b.vx / spd) * 140, (b.vy / spd) * 80 - 60, srcTag, isHeadshot);
          }
          this.bullets.splice(i, 1);
          break;
        }
      }
    }
  }

  private stepGrenades(dt: number, blocks: RectBlock[]): void {
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.fuse -= dt;
      g.vy += GRAVITY * 0.85 * dt;

      g.x += g.vx * dt;
      for (const blk of blocks) {
        if (g.x + 7 > blk.x && g.x - 7 < blk.x + blk.w && g.y + 7 > blk.y && g.y - 7 < blk.y + blk.h) {
          g.vx *= -0.58;
          g.x += Math.sign(g.vx) * 6;
          this.audio.playGrenadeBounce();
        }
      }
      g.y += g.vy * dt;
      for (const blk of blocks) {
        if (g.x + 7 > blk.x && g.x - 7 < blk.x + blk.w && g.y + 7 > blk.y && g.y - 7 < blk.y + blk.h) {
          g.vy *= -0.52;
          g.vx *= 0.82;
          g.y += Math.sign(g.vy) * 6;
          if (Math.abs(g.vy) > 60) this.audio.playGrenadeBounce();
        }
      }

      if (g.fuse <= 0) {
        this.detonateExplosion(g.x, g.y, 165, 92, g.ownerId, 'FRAG GRENADE', g.isLocalAuth);
        this.grenades.splice(i, 1);
      }
    }
  }

  private stepParticles(dt: number, blocks: RectBlock[]): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) { this.particles.splice(i, 1); continue; }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.isShell && p.rot !== undefined && p.vrot !== undefined) {
        p.rot += p.vrot * dt;
        for (const blk of blocks) {
          if (p.x > blk.x && p.x < blk.x + blk.w && p.y > blk.y && p.y < blk.y + blk.h) {
            p.vy *= -0.4;
            p.vx *= 0.65;
            p.y = blk.y - 2;
          }
        }
      }
    }
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.life += dt;
      f.y -= 48 * dt;
      if (f.life >= f.maxLife) this.floaters.splice(i, 1);
    }
  }

  private spawnSparks(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 190;
      this.particles.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, size: 3 + Math.random() * 3, color, life: 0, maxLife: 0.25 + Math.random() * 0.2, gravity: 420 });
    }
  }

  private spawnExplosionVisual(x: number, y: number, radius: number, color: string): void {
    // Rising dark smoke plumes (classic Mini Militia blast cloud!)
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 25 + Math.random() * radius * 1.1;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 20,
        y: y + (Math.random() - 0.5) * 20,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 45,
        size: 13 + Math.random() * 14,
        color: i % 2 === 0 ? '#1f2328' : '#3a3f46',
        life: 0,
        maxLife: 0.55 + Math.random() * 0.45,
        gravity: -75,
      });
    }
    // Fiery shrapnel & sparks
    for (let i = 0; i < 22; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 85 + Math.random() * radius * 2.8;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 50,
        size: 4 + Math.random() * 7,
        color: i % 3 === 0 ? '#fef08a' : i % 2 === 0 ? color : '#ea580c',
        life: 0,
        maxLife: 0.25 + Math.random() * 0.3,
        gravity: 340,
      });
    }
  }

  private addFloater(x: number, y: number, text: string, color: string): void {
    this.floaters.push({ x, y, text, color, life: 0, maxLife: 0.85 });
  }

  // ==========================================
  // Authentic Mini Militia Gritty 2D Comic Renderer
  // ==========================================
  private render(): void {
    const ctx = this.ctx;
    const W = window.innerWidth;
    const H = window.innerHeight;
    const m = MAPS[this.currentMapId];
    const tex = getMapTextures(ctx, this.currentMapId);

    // 1. Overcast Gritty Tactical Sky, Atmospheric Haze & Military Horizon
    const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
    skyGrad.addColorStop(0, m.skyTop);
    skyGrad.addColorStop(0.72, m.skyBottom);
    skyGrad.addColorStop(1, m.mountainNear);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, H);

    // Soft Diffused Atmospheric Sun / Overcast Glow (no cartoon solid circle!)
    const sunX = W * 0.72 - this.camX * 0.03;
    const sunY = H * 0.24;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 170);
    sunGlow.addColorStop(0, m.id === 'catacombs' ? 'rgba(234, 88, 12, 0.22)' : 'rgba(244, 232, 198, 0.36)');
    sunGlow.addColorStop(0.35, m.id === 'catacombs' ? 'rgba(154, 52, 18, 0.12)' : 'rgba(214, 196, 152, 0.14)');
    sunGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(sunX - 180, sunY - 180, 360, 360);

    // Organic Multi-Lobe Layered Atmospheric Cloud Banks (no geometric flat ovals!)
    const cloudCol = m.id === 'catacombs' ? 'rgba(18, 11, 9, 0.34)' : 'rgba(218, 222, 212, 0.065)';
    ctx.fillStyle = cloudCol;
    for (let i = 0; i < 5; i++) {
      const cx = ((i * 380 - this.camX * 0.06 + this.elapsed * (5 + i * 1.5)) % (W + 520)) - 240;
      const cy = 62 + (i % 3) * 68;
      ctx.beginPath();
      ctx.arc(cx - 58, cy + 6, 36 + (i % 2) * 10, 0, Math.PI * 2);
      ctx.arc(cx - 12, cy - 8, 48 + (i % 3) * 9, 0, Math.PI * 2);
      ctx.arc(cx + 42, cy - 2, 42 + (i % 2) * 8, 0, Math.PI * 2);
      ctx.arc(cx + 88, cy + 9, 30 + (i % 3) * 7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Jagged Far & Near Mountain Ridges + Distant Military Outpost Silhouettes
    const drawJaggedRidge = (color: string, parallax: number, baseH: number, amp: number, freq: number, withOutpostProps: boolean) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= W + 28; x += 28) {
        const wx = x + this.camX * parallax;
        const ridge =
          Math.abs(Math.sin(wx * freq)) * amp +
          Math.abs(Math.cos(wx * freq * 2.3 + 1.1)) * (amp * 0.38) +
          Math.sin(wx * freq * 5.7) * 8;
        ctx.lineTo(x, H - baseH - ridge);
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();

      // Silhouetted pine trees, radar towers & radio masts along the ridge!
      if (withOutpostProps && m.id !== 'catacombs') {
        ctx.fillStyle = color;
        for (let i = 0; i < 8; i++) {
          const sx = ((i * 290 - this.camX * parallax) % (W + 300) + W + 300) % (W + 300) - 100;
          const wx = sx + this.camX * parallax;
          const sy = H - baseH - Math.abs(Math.sin(wx * freq)) * amp - 10;
          if (i % 3 === 0) {
            // Military watchtower / radio mast silhouette
            ctx.fillRect(sx - 10, sy - 46, 20, 48);
            ctx.fillRect(sx - 14, sy - 54, 28, 10);
            ctx.fillRect(sx - 1.5, sy - 86, 3, 34);
            ctx.fillStyle = 'rgba(239, 68, 68, 0.65)';
            ctx.fillRect(sx - 2, sy - 88, 4, 4);
            ctx.fillStyle = color;
          } else {
            // Pine silhouettes
            for (let t = -1; t <= 1; t++) {
              const tx = sx + t * 14;
              const th = 22 + ((i + t) % 2) * 10;
              ctx.beginPath();
              ctx.moveTo(tx, sy - th);
              ctx.lineTo(tx - 9, sy + 4);
              ctx.lineTo(tx + 9, sy + 4);
              ctx.closePath();
              ctx.fill();
            }
          }
        }
      }
    };
    drawJaggedRidge(m.mountainFar, 0.12, 165, 130, 0.0026, false);

    // Ambient Distant Military Transport Chopper crossing the horizon!
    if (m.id !== 'catacombs') {
      const chX = ((this.elapsed * 32) % (W + 320)) - 160;
      const chY = H * 0.28 + Math.sin(this.elapsed * 1.4) * 8;
      ctx.save();
      ctx.translate(chX, chY);
      ctx.fillStyle = 'rgba(20, 26, 30, 0.45)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 22, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-38, -3, 20, 4); // tail boom
      ctx.fillRect(-40, -10, 4, 10); // tail fin
      const rotW = 28 + Math.sin(this.elapsed * 45) * 14;
      ctx.fillRect(-rotW, -12, rotW * 2, 2); // spinning main rotor
      ctx.fillRect(-2, -12, 4, 5);
      ctx.restore();
    }

    drawJaggedRidge(m.mountainNear, 0.24, 85, 90, 0.0038, true);

    // Subtle Valley Haze Blending Horizon
    const hazeGrad = ctx.createLinearGradient(0, H * 0.55, 0, H);
    hazeGrad.addColorStop(0, 'rgba(0,0,0,0)');
    hazeGrad.addColorStop(1, m.id === 'catacombs' ? 'rgba(124, 45, 18, 0.28)' : 'rgba(20, 24, 28, 0.42)');
    ctx.fillStyle = hazeGrad;
    ctx.fillRect(0, H * 0.55, W, H * 0.45);

    // 2. World Camera Transform
    ctx.save();
    const sx = (Math.random() - 0.5) * this.shakeMag;
    const sy = (Math.random() - 0.5) * this.shakeMag;
    ctx.translate(W / 2 + sx, H / 2 + sy);
    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(-this.camX, -this.camY);

    // 2.5 Interior Bunker Back-Walls, Structural Steel Girders & Volumetric Lamps!
    this.renderMapBackdropArchitecture(ctx, m, tex);

    // 3. Weathered Industrial Steel-Truss "SPONSOR ME" Outpost Billboards!
    for (const bb of m.billboards) {
      // Steel truss mounting legs
      ctx.fillStyle = '#252b31';
      ctx.strokeStyle = '#121519';
      ctx.lineWidth = 2;
      ctx.fillRect(bb.x + 22, bb.y + bb.h, 12, 56);
      ctx.strokeRect(bb.x + 22, bb.y + bb.h, 12, 56);
      ctx.fillRect(bb.x + bb.w - 34, bb.y + bb.h, 12, 56);
      ctx.strokeRect(bb.x + bb.w - 34, bb.y + bb.h, 12, 56);

      // Diagonal steel bracing between legs
      ctx.strokeStyle = '#384049';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(bb.x + 34, bb.y + bb.h + 4); ctx.lineTo(bb.x + bb.w - 34, bb.y + bb.h + 42);
      ctx.moveTo(bb.x + bb.w - 34, bb.y + bb.h + 4); ctx.lineTo(bb.x + 34, bb.y + bb.h + 42);
      ctx.stroke();

      // Heavy Industrial Billboard Casing
      ctx.fillStyle = '#181d22';
      ctx.strokeStyle = '#101317';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(bb.x - 4, bb.y - 4, bb.w + 8, bb.h + 8, 6);
      ctx.fill();
      ctx.stroke();

      // Inner Lit Display Panel with subtle metallic accent border
      ctx.fillStyle = '#13171c';
      ctx.strokeStyle = this.currentSponsor.accentColor;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(bb.x, bb.y, bb.w, bb.h, 4);
      ctx.fill();
      ctx.stroke();

      // Overhead floodlight fixtures along top rim
      for (let lx = bb.x + 48; lx < bb.x + bb.w - 30; lx += (bb.w - 96) / 2) {
        ctx.fillStyle = '#384049';
        ctx.fillRect(lx - 10, bb.y - 10, 20, 6);
        const cone = ctx.createLinearGradient(lx, bb.y, lx, bb.y + bb.h);
        cone.addColorStop(0, 'rgba(255, 244, 214, 0.14)');
        cone.addColorStop(1, 'rgba(255, 244, 214, 0)');
        ctx.fillStyle = cone;
        ctx.beginPath();
        ctx.moveTo(lx - 8, bb.y);
        ctx.lineTo(lx + 8, bb.y);
        ctx.lineTo(lx + 42, bb.y + bb.h);
        ctx.lineTo(lx - 42, bb.y + bb.h);
        ctx.closePath();
        ctx.fill();
      }

      ctx.fillStyle = this.currentSponsor.accentColor;
      ctx.font = '800 10px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('★ OFFICIAL OUTPOST SPONSOR ★', bb.x + bb.w / 2, bb.y + 24, bb.w - 28);

      ctx.fillStyle = '#f1f5f9';
      ctx.font = '900 22px Syne, sans-serif';
      ctx.fillText(this.currentSponsor.brandName, bb.x + bb.w / 2, bb.y + 62, bb.w - 28);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 12px Plus Jakarta Sans, sans-serif';
      ctx.fillText(this.currentSponsor.tagline, bb.x + bb.w / 2, bb.y + 92, bb.w - 28);
    }

    // 4. Hand-Inked Gritty Military Terrain (Rock Strata, Riveted Steel, Truss Catwalks & Destructible Stenciled Crates!)
    for (let bi = 0; bi < m.blocks.length; bi++) {
      const blk = m.blocks[bi];
      const crateState = blk.kind === 'crate' ? this.crates.find((c) => c.blockIdx === bi) : undefined;
      if (crateState?.destroyed) continue;
      if (blk.kind === 'rock') {
        ctx.fillStyle = tex.rockPattern || m.rockFill;
        ctx.fillRect(blk.x, blk.y, blk.w, blk.h);

        // Underside shadow depth inside rock
        ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
        ctx.fillRect(blk.x, blk.y + blk.h - Math.min(14, blk.h * 0.35), blk.w, Math.min(14, blk.h * 0.35));

        // Gritty weathered turf / concrete / volcanic top crust (only on interior/floor surfaces, not ceiling)
        if (blk.y > 0) {
          const lipH = Math.min(11, blk.h);
          ctx.fillStyle = m.rockTop;
          ctx.fillRect(blk.x, blk.y, blk.w, lipH);
          ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
          ctx.fillRect(blk.x, blk.y + lipH - 3, blk.w, 3);
          // Hand-drawn rough grass/gravel tufts along Outpost soil
          if (m.id === 'outpost' && blk.w > 120) {
            ctx.fillStyle = '#475230';
            for (let gx = blk.x + 18; gx < blk.x + blk.w - 18; gx += 46) {
              ctx.beginPath();
              ctx.moveTo(gx, blk.y);
              ctx.lineTo(gx + 3, blk.y - 5);
              ctx.lineTo(gx + 6, blk.y);
              ctx.lineTo(gx + 9, blk.y - 4);
              ctx.lineTo(gx + 12, blk.y);
              ctx.fill();
            }
          }
        }
        ctx.strokeStyle = '#121519';
        ctx.lineWidth = 3;
        ctx.strokeRect(blk.x, blk.y, blk.w, blk.h);
      } else if (blk.kind === 'steel') {
        ctx.fillStyle = tex.steelPattern || '#3b4249';
        ctx.fillRect(blk.x, blk.y, blk.w, blk.h);

        // Worn diagonal hazard caution strip on top of horizontal steel bunker decks
        if (blk.w > blk.h) {
          ctx.save();
          ctx.translate(blk.x, blk.y);
          ctx.fillStyle = tex.hazardPattern || '#c59224';
          ctx.fillRect(0, 0, blk.w, 8);
          ctx.restore();
          ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
          ctx.fillRect(blk.x, blk.y + blk.h - 6, blk.w, 6);
        } else {
          // Vertical armored steel bulkhead highlight & seam
          ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
          ctx.fillRect(blk.x + 3, blk.y, 6, blk.h);
          ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
          ctx.fillRect(blk.x + blk.w - 7, blk.y, 7, blk.h);
        }
        ctx.strokeStyle = '#121519';
        ctx.lineWidth = 3;
        ctx.strokeRect(blk.x, blk.y, blk.w, blk.h);
      } else if (blk.kind === 'bridge') {
        // Steel diamond-truss industrial catwalk
        ctx.save();
        ctx.translate(blk.x, blk.y);
        ctx.fillStyle = tex.bridgePattern || '#333b44';
        ctx.fillRect(0, 0, blk.w, blk.h);
        ctx.restore();
        ctx.fillStyle = '#6c7782';
        ctx.fillRect(blk.x, blk.y, blk.w, 4);
        ctx.strokeStyle = '#121519';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(blk.x, blk.y, blk.w, blk.h);
      } else {
        // Weathered Military Supply Crate with Planks, Corner Brackets & AMMO Stencil!
        ctx.fillStyle = tex.cratePattern || '#6c5334';
        ctx.fillRect(blk.x, blk.y, blk.w, blk.h);

        // Recessed inner frame + diagonal timber brace
        ctx.strokeStyle = '#332414';
        ctx.lineWidth = 5;
        ctx.strokeRect(blk.x + 6, blk.y + 6, blk.w - 12, blk.h - 12);
        ctx.beginPath();
        ctx.moveTo(blk.x + 8, blk.y + 8);
        ctx.lineTo(blk.x + blk.w - 8, blk.y + blk.h - 8);
        ctx.stroke();

        // Dark iron corner reinforcement plates
        ctx.fillStyle = '#252a30';
        const cSz = 12;
        ctx.fillRect(blk.x, blk.y, cSz, cSz);
        ctx.fillRect(blk.x + blk.w - cSz, blk.y, cSz, cSz);
        ctx.fillRect(blk.x, blk.y + blk.h - cSz, cSz, cSz);
        ctx.fillRect(blk.x + blk.w - cSz, blk.y + blk.h - cSz, cSz, cSz);

        // Military stencil marking
        if (blk.w >= 65) {
          ctx.fillStyle = 'rgba(226, 214, 174, 0.55)';
          ctx.font = '800 11px JetBrains Mono, monospace';
          ctx.textAlign = 'center';
          ctx.fillText('AMMO', blk.x + blk.w / 2, blk.y + blk.h / 2 + 4);
        }
        // Visible splinter cracks when crate takes damage!
        if (crateState && crateState.hp < crateState.maxHp) {
          ctx.strokeStyle = '#121519';
          ctx.lineWidth = 2.4;
          const cx = blk.x + blk.w / 2;
          const cy = blk.y + blk.h / 2;
          ctx.beginPath();
          ctx.moveTo(cx - 18, cy - 22); ctx.lineTo(cx, cy - 4); ctx.lineTo(cx + 20, cy + 16);
          if (crateState.hp < crateState.maxHp * 0.55) {
            ctx.moveTo(cx + 16, cy - 20); ctx.lineTo(cx - 4, cy + 4); ctx.lineTo(cx - 22, cy + 18);
          }
          ctx.stroke();
        }
        ctx.strokeStyle = '#121519';
        ctx.lineWidth = 3;
        ctx.strokeRect(blk.x, blk.y, blk.w, blk.h);
      }
    }

    // 4.3 Persistent Blast Scorch Decals
    for (const sc of this.scorchMarks) {
      const a = Math.max(0, 1 - sc.life / sc.maxLife) * 0.38;
      ctx.fillStyle = `rgba(10, 12, 14, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sc.x, sc.y, sc.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4.4 King of the Hill Glowing Tactical Capture Zone!
    if (this.mode !== 'lobby' && this.gameMode === 'koth' && m.hillZones && m.hillZones.length > 0) {
      const hz = m.hillZones[this.hillIndex % m.hillZones.length];
      const zoneCol = this.hillContested ? '#ef4444' : this.hillHolderName ? '#22c55e' : '#fbbf24';
      const pulse = 0.92 + Math.sin(this.elapsed * 5) * 0.08;
      ctx.save();
      ctx.fillStyle = zoneCol;
      ctx.globalAlpha = 0.12;
      ctx.beginPath();
      ctx.arc(hz.x, hz.y, hz.r * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.78;
      ctx.strokeStyle = zoneCol;
      ctx.lineWidth = 3;
      ctx.setLineDash([14, 10]);
      ctx.beginPath();
      ctx.arc(hz.x, hz.y, hz.r, this.elapsed * 0.8, this.elapsed * 0.8 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      ctx.font = '800 10.5px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      const lbl = this.hillContested ? 'HILL CONTESTED' : this.hillHolderName ? `HELD BY ${this.hillHolderName}` : `CAPTURE HILL (${Math.ceil(this.hillSwitchTimer)}s)`;
      const lw = ctx.measureText(lbl).width + 16;
      const ly = hz.y + hz.r + 14;
      ctx.fillStyle = 'rgba(10, 14, 20, 0.88)';
      ctx.beginPath();
      ctx.roundRect(hz.x - lw / 2, ly - 12, lw, 18, 6);
      ctx.fill();
      ctx.fillStyle = zoneCol;
      ctx.fillText(lbl, hz.x, ly);
      ctx.restore();
    }

    // 4.5 Unique Map Features: Updraft Air-Vents, Molten Lava Pit & Paired Teleporter Gates!
    if (m.jumpPads) {
      for (const pad of m.jumpPads) {
        // Industrial Steel Exhaust Grate
        ctx.fillStyle = '#262d34';
        ctx.strokeStyle = '#121519';
        ctx.lineWidth = 2.4;
        ctx.fillRect(pad.x, pad.y, pad.w, 16);
        ctx.strokeRect(pad.x, pad.y, pad.w, 16);
        ctx.fillStyle = '#38bdf8';
        for (let gx = pad.x + 8; gx < pad.x + pad.w - 8; gx += 14) {
          ctx.fillRect(gx, pad.y + 4, 8, 5);
        }
        // Animated rising translucent airflow chevrons
        ctx.strokeStyle = 'rgba(148, 214, 245, 0.45)';
        ctx.lineWidth = 2.2;
        for (let c = 0; c < 3; c++) {
          const prog = (this.elapsed * 1.9 + c * 0.33) % 1;
          const cy = pad.y - 12 - prog * 150;
          ctx.globalAlpha = (1 - prog) * 0.65;
          ctx.beginPath();
          ctx.moveTo(pad.x + 16, cy + 12);
          ctx.lineTo(pad.x + pad.w / 2, cy);
          ctx.lineTo(pad.x + pad.w - 16, cy + 12);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    }

    if (m.hazards) {
      for (const hz of m.hazards) {
        // Bubbling Molten Lava Pit
        const lGrad = ctx.createLinearGradient(0, hz.y, 0, hz.y + hz.h);
        lGrad.addColorStop(0, '#fb923c');
        lGrad.addColorStop(0.35, '#ea580c');
        lGrad.addColorStop(1, '#7c2d12');
        ctx.fillStyle = lGrad;
        ctx.fillRect(hz.x, hz.y, hz.w, hz.h);

        // Animated incandescent wave crust
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let lx = hz.x; lx <= hz.x + hz.w; lx += 16) {
          const wy = hz.y + Math.sin(this.elapsed * 5 + lx * 0.05) * 3.2;
          if (lx === hz.x) ctx.moveTo(lx, wy); else ctx.lineTo(lx, wy);
        }
        ctx.stroke();

        // Ambient lava heat glow rising upward
        const glow = ctx.createLinearGradient(0, hz.y - 80, 0, hz.y);
        glow.addColorStop(0, 'rgba(234, 88, 12, 0)');
        glow.addColorStop(1, 'rgba(234, 88, 12, 0.35)');
        ctx.fillStyle = glow;
        ctx.fillRect(hz.x, hz.y - 80, hz.w, 80);
      }
    }

    if (m.portals) {
      for (const pt of m.portals) {
        ctx.save();
        ctx.translate(pt.x, pt.y);
        // Heavy Military Warp Archway Frame
        ctx.fillStyle = '#252b31';
        ctx.strokeStyle = '#121519';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(-24, -36, 48, 70, 22);
        ctx.fill(); ctx.stroke();

        // Swirling Inner Energy Vortex
        const pulse = 0.78 + Math.sin(this.elapsed * 7) * 0.16;
        ctx.fillStyle = pt.color;
        ctx.globalAlpha = 0.25;
        ctx.beginPath();
        ctx.ellipse(0, -1, 18 * pulse, 28 * pulse, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(0, -1, 13, 22, 0, this.elapsed * 4, this.elapsed * 4 + Math.PI * 1.4);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(0, -1, 7, 13, 0, -this.elapsed * 5, -this.elapsed * 5 + Math.PI * 1.3);
        ctx.stroke();

        ctx.globalAlpha = 1;
        ctx.font = '800 9px JetBrains Mono, monospace';
        ctx.fillStyle = pt.color;
        ctx.textAlign = 'center';
        ctx.fillText(pt.label, 0, -42);
        ctx.restore();
      }
    }

    // 5. Gritty Weathered Explosive Fuel Drums (Mini Militia Red Barrels!)
    for (const bar of this.barrels) {
      if (!bar.active) continue;
      // Contact shadow
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath();
      ctx.ellipse(bar.x, bar.y + 21, 16, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cylindrical shaded barrel body
      const bGrad = ctx.createLinearGradient(bar.x - 14, 0, bar.x + 14, 0);
      bGrad.addColorStop(0, '#5f1515');
      bGrad.addColorStop(0.32, '#b91c1c');
      bGrad.addColorStop(0.65, '#991b1b');
      bGrad.addColorStop(1, '#450a0a');
      ctx.fillStyle = bGrad;
      ctx.strokeStyle = '#121519';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(bar.x - 14, bar.y - 22, 28, 42, 3.5);
      ctx.fill(); ctx.stroke();

      // Steel barrel ribs
      ctx.fillStyle = '#291010';
      ctx.fillRect(bar.x - 14, bar.y - 11, 28, 3);
      ctx.fillRect(bar.x - 14, bar.y + 8, 28, 3);

      // Weathered yellow caution label + TNT stencil
      ctx.fillStyle = '#ca9a24';
      ctx.fillRect(bar.x - 13, bar.y - 7, 26, 13);
      ctx.fillStyle = '#121519';
      ctx.font = '900 9.5px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('TNT', bar.x, bar.y + 2.5);
    }

    // 5.5 Parachute Tactical Supply Airdrops (Canopy + Shroud Cords + Military Drop Chest!)
    for (const ad of this.airdrops) {
      ctx.save();
      ctx.translate(ad.x, ad.y);
      if (!ad.landed) {
        const sway = Math.sin(this.elapsed * 3.5 + ad.x) * 0.08;
        ctx.rotate(sway);
        // Parachute shroud cords
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-14, -14); ctx.lineTo(-28, -50);
        ctx.moveTo(14, -14); ctx.lineTo(28, -50);
        ctx.moveTo(0, -14); ctx.lineTo(0, -56);
        ctx.stroke();
        // Olive/khaki parachute canopy dome
        ctx.fillStyle = '#5c6b43';
        ctx.strokeStyle = '#121519';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, -48, 30, Math.PI, Math.PI * 2);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#d49b28';
        ctx.beginPath();
        ctx.arc(0, -48, 30, Math.PI * 1.35, Math.PI * 1.65);
        ctx.lineTo(0, -48);
        ctx.closePath();
        ctx.fill();
      }
      // Heavy Steel-Bound Gold Supply Drop Chest
      ctx.fillStyle = '#3c4a2b';
      ctx.strokeStyle = '#121519';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-18, -16, 36, 32, 3);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#d49b28';
      ctx.fillRect(-18, -5, 36, 10);
      ctx.fillStyle = '#121519';
      ctx.font = '800 8.5px Share Tech Mono, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('DROP', 0, 3);
      // Flashing beacon LED
      if (Math.floor(this.elapsed * 6) % 2 === 0) {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(0, -19, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 6. Tactical Military Weapon Racks, Field Medkits & Pineapple Frag Pickups!
    for (const pk of this.pickups) {
      if (!pk.active) continue;
      const bob = Math.sin(this.elapsed * 3.6 + pk.x) * 3.5;
      ctx.save();
      ctx.translate(pk.x, pk.y + bob);

      // Subtle military tactical glow ring
      const glowCol =
        pk.kind === 'medkit' ? 'rgba(101, 163, 13, 0.24)' :
        pk.kind === 'shield' ? 'rgba(56, 189, 248, 0.3)' :
        pk.kind === 'grenade' ? 'rgba(202, 154, 36, 0.24)' :
        'rgba(148, 163, 184, 0.22)';
      const rad = ctx.createRadialGradient(0, 0, 4, 0, 0, 26);
      rad.addColorStop(0, glowCol);
      rad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rad;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();

      if (pk.kind === 'medkit') {
        // Olive/Off-White Military Field First-Aid Kit
        ctx.fillStyle = '#d6d3c9';
        ctx.strokeStyle = '#121519';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(-14, -10, 28, 20, 3);
        ctx.fill(); ctx.stroke();
        // Top handle + metal clasps
        ctx.strokeRect(-5, -14, 10, 4);
        ctx.fillStyle = '#991b1b';
        ctx.fillRect(-3, -6.5, 6, 13);
        ctx.fillRect(-6.5, -3, 13, 6);
      } else if (pk.kind === 'shield') {
        // Tactical Kevlar Armor Shield Emblem
        ctx.fillStyle = '#0284c7';
        ctx.strokeStyle = '#121519';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(0, -13); ctx.lineTo(12, -8); ctx.lineTo(10, 5); ctx.lineTo(0, 14); ctx.lineTo(-10, 5); ctx.lineTo(-12, -8);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#7dd3fc';
        ctx.beginPath();
        ctx.moveTo(0, -8); ctx.lineTo(6, -5); ctx.lineTo(5, 3); ctx.lineTo(0, 8); ctx.lineTo(-5, 3); ctx.lineTo(-6, -5);
        ctx.closePath();
        ctx.fill();
      } else if (pk.kind === 'grenade') {
        // Classic Olive Mk2/M67 Frag Grenade with Spoon Lever & Pin Ring
        ctx.fillStyle = '#475534';
        ctx.strokeStyle = '#121519';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 3, 9, 10.5, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        // Pineapple grid grooves
        ctx.strokeStyle = 'rgba(0,0,0,0.4)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-7, 3); ctx.lineTo(7, 3);
        ctx.moveTo(0, -6); ctx.lineTo(0, 12);
        ctx.stroke();
        // Fuse cap, lever spoon & pull ring
        ctx.fillStyle = '#6c7782';
        ctx.strokeStyle = '#121519';
        ctx.lineWidth = 1.6;
        ctx.fillRect(-3.5, -11, 7, 4);
        ctx.strokeRect(-3.5, -11, 7, 4);
        ctx.strokeStyle = '#d4af37';
        ctx.beginPath();
        ctx.arc(6, -9, 3.2, 0, Math.PI * 2);
        ctx.stroke();
      } else if (pk.weapon) {
        ctx.translate(-12, 0);
        drawWeaponSilhouette(ctx, pk.weapon, 0.96);
        ctx.font = '800 9px JetBrains Mono, monospace';
        ctx.fillStyle = 'rgba(12, 15, 18, 0.85)';
        ctx.textAlign = 'center';
        ctx.fillText(WEAPONS[pk.weapon].shortName, 13, 21);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillText(WEAPONS[pk.weapon].shortName, 12, 20);

        // Floating [E] Pickup / Akimbo prompt when local soldier is nearby!
        const me = this.mode !== 'lobby' ? this.soldiers.get(this.localPlayerId) : null;
        if (me && me.alive && Math.hypot(me.x - pk.x, me.y - pk.y) < 75) {
          const curW = me.weapons[me.activeSlot];
          const isAkimbo = curW === pk.weapon && !!WEAPONS[pk.weapon].dualWieldable && !me.dualWield[me.activeSlot];
          const prompt = isAkimbo ? `[E] DUAL ${WEAPONS[pk.weapon].shortName}!` : `[E] ${WEAPONS[pk.weapon].shortName}`;
          ctx.fillStyle = 'rgba(12, 16, 22, 0.9)';
          ctx.beginPath();
          ctx.roundRect(-36, -34, 96, 17, 5);
          ctx.fill();
          ctx.fillStyle = '#fbbf24';
          ctx.fillText(prompt, 12, -22);
        }
      }
      ctx.restore();
    }

    // 7. Soldiers
    for (const s of this.soldiers.values()) {
      if (!s.alive) continue;
      drawSoldier(ctx, {
        x: s.x,
        y: s.y,
        vx: s.vx,
        vy: s.vy,
        aimAngle: s.aimAngle,
        facing: s.facing,
        grounded: s.grounded,
        jetpacking: s.jetpacking,
        crouching: s.crouching,
        recoil: s.recoil,
        muzzleFlash: s.muzzleFlash,
        weapon: s.weapons[s.activeSlot],
        dualWield: s.dualWield[s.activeSlot],
        shield: s.shield,
        team: s.team,
        emoteText: s.emoteText,
        avatar: s.avatar,
        name: s.name,
        hp: s.hp,
        maxHp: s.maxHp,
        reloadingFrac: s.reloadTimer > 0 ? 1 - s.reloadTimer / s.reloadMax : 0,
        isLocal: s.isLocal,
        isLeader: s.id === this.leaderId,
        invuln: s.invulnTimer > 0,
        elapsed: this.elapsed,
      });
    }

    // 8. High-Velocity Tracer Rounds, Spinning Sawblades, Phaser Lasers, Rockets & Frag Grenades
    for (const b of this.bullets) {
      if (b.bouncesLeft !== undefined && WEAPONS[b.weapon].bounces) {
        // Spinning Toothed Steel Ripsaw Blade!
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.rot || 0);
        ctx.fillStyle = '#cbd5e1';
        ctx.strokeStyle = '#121519';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let t = 0; t < 16; t++) {
          const a = (t / 16) * Math.PI * 2;
          const r = t % 2 === 0 ? 10 : 6.5;
          if (t === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(0, 0, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (b.beam) {
        // High-Energy Glowing Cyan Phaser Laser Beam!
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.38)';
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x - b.vx * 0.045, b.y - b.vy * 0.045);
        ctx.stroke();
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x - b.vx * 0.04, b.y - b.vy * 0.04);
        ctx.stroke();
      } else if (b.explosive) {
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(Math.atan2(b.vy, b.vx));
        // Smoke plume tail behind rocket
        ctx.fillStyle = 'rgba(200, 205, 210, 0.45)';
        ctx.beginPath();
        ctx.ellipse(-18, 0, 12, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        // Olive/crimson warhead
        ctx.fillStyle = '#475534';
        ctx.strokeStyle = '#121519';
        ctx.lineWidth = 1.6;
        ctx.fillRect(-10, -3.5, 16, 7);
        ctx.strokeRect(-10, -3.5, 16, 7);
        ctx.fillStyle = '#b91c1c';
        ctx.beginPath();
        ctx.moveTo(6, -4.5); ctx.lineTo(14, 0); ctx.lineTo(6, 4.5);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        // Rocket thruster flare
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(-11, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (b.flame) {
        ctx.fillStyle = Math.random() < 0.45 ? '#ea580c' : '#facc15';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 7 + Math.random() * 5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Sleek tapered tracer streak
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.35)';
        ctx.lineWidth = b.weapon === 'sniper' ? 5 : 3.4;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x - b.vx * 0.032, b.y - b.vy * 0.032);
        ctx.stroke();

        ctx.strokeStyle = b.color;
        ctx.lineWidth = b.weapon === 'sniper' ? 2.4 : 1.8;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x - b.vx * 0.022, b.y - b.vy * 0.022);
        ctx.stroke();
      }
    }

    for (const g of this.grenades) {
      const blink = Math.floor(g.fuse * 10) % 2 === 0;
      ctx.fillStyle = '#475534';
      ctx.strokeStyle = '#121519';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(g.x, g.y, 6.8, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      if (blink) {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(g.x, g.y - 3, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 9. Smoke Clouds, Brass Shell Casings, Sparks & Damage Floaters
    for (const p of this.particles) {
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      if (p.isShell) {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        ctx.fillRect(-3, -1.4, 6, 2.8);
      } else {
        ctx.beginPath();
        const expand = p.gravity < 0 ? 1.5 - alpha * 0.5 : 0.4 + alpha * 0.6;
        ctx.arc(p.x, p.y, p.size * expand, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    for (const f of this.floaters) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - f.life / f.maxLife);
      ctx.font = '800 14px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#121519';
      ctx.lineWidth = 3.5;
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }

    // 9.1 Expanding Shockwave Blast Rings & Spinning Physics Helmets!
    for (const sw of this.shockwaves) {
      const a = Math.max(0, 1 - sw.life / sw.maxLife);
      ctx.save();
      ctx.globalAlpha = a * 0.65;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 2 + a * 5;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    for (const fh of this.flyingHelmets) {
      const a = Math.min(1, (fh.maxLife - fh.life) * 1.2);
      ctx.save();
      ctx.globalAlpha = Math.max(0, a);
      ctx.translate(fh.x, fh.y);
      ctx.rotate(fh.rot);
      drawFlyingHelmet(ctx, fh.hat, fh.suitColor, fh.vestColor);
      ctx.restore();
    }

    ctx.restore(); // exit world camera

    // 9.2 Map-Specific Atmospheric Weather (Blizzard Snow / Desert Sand / Cavern Embers!)
    if (m.weather && m.weather !== 'none') {
      ctx.save();
      const count = m.weather === 'snow' ? 60 : 42;
      for (let i = 0; i < count; i++) {
        const seed = i * 97.3;
        if (m.weather === 'snow') {
          const px = ((seed * 19 + this.elapsed * (35 + (i % 4) * 12) - this.camX * 0.4) % W + W) % W;
          const py = ((seed * 13 + this.elapsed * (55 + (i % 5) * 14)) % H + H) % H;
          ctx.fillStyle = 'rgba(226, 238, 248, 0.55)';
          ctx.beginPath();
          ctx.arc(px, py, 1.5 + (i % 3) * 0.9, 0, Math.PI * 2);
          ctx.fill();
        } else if (m.weather === 'sand') {
          const px = ((seed * 23 - this.elapsed * (180 + (i % 4) * 40) - this.camX * 0.35) % W + W) % W;
          const py = ((seed * 17 + Math.sin(this.elapsed * 2 + i) * 16) % H + H) % H;
          ctx.fillStyle = 'rgba(214, 180, 128, 0.28)';
          ctx.fillRect(px, py, 14 + (i % 3) * 10, 1.5);
        } else if (m.weather === 'embers') {
          const px = ((seed * 29 + Math.sin(this.elapsed * 2 + i) * 28 - this.camX * 0.3) % W + W) % W;
          const py = ((seed * 11 - this.elapsed * (38 + (i % 4) * 15)) % H + H) % H;
          ctx.fillStyle = i % 2 === 0 ? 'rgba(249, 115, 22, 0.65)' : 'rgba(253, 224, 71, 0.55)';
          ctx.beginPath();
          ctx.arc(px, py, 1.8 + (i % 2), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // 9.5 Subtle Gritty Tactical Screen Vignette
    const vig = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.36, W / 2, H / 2, Math.max(W, H) * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(8, 10, 13, 0.44)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    // 9.6 Red Screen-Edge Damage Flash Pulse
    if (this.damageFlash > 0 && this.mode !== 'lobby') {
      const df = Math.min(1, this.damageFlash / 0.42);
      const dmgVig = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.28, W / 2, H / 2, Math.max(W, H) * 0.68);
      dmgVig.addColorStop(0, 'rgba(220, 38, 38, 0)');
      dmgVig.addColorStop(1, `rgba(220, 38, 38, ${(df * 0.42).toFixed(3)})`);
      ctx.fillStyle = dmgVig;
      ctx.fillRect(0, 0, W, H);
    }

    // 9.7 Off-Screen Directional Threat, Hill & Airdrop Chevron Pointers!
    if (this.mode !== 'lobby') {
      const drawEdgeArrow = (wx: number, wy: number, color: string, label?: string) => {
        const sxPos = (wx - this.camX) * this.camZoom + W / 2;
        const syPos = (wy - this.camY) * this.camZoom + H / 2;
        if (sxPos > 36 && sxPos < W - 36 && syPos > 36 && syPos < H - 36) return;
        const ang = Math.atan2(syPos - H / 2, sxPos - W / 2);
        const pad = 44;
        const px = Math.max(pad, Math.min(W - pad, W / 2 + Math.cos(ang) * (W / 2 - pad)));
        const py = Math.max(70, Math.min(H - 96, H / 2 + Math.sin(ang) * (H / 2 - pad)));
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(ang);
        ctx.fillStyle = color;
        ctx.strokeStyle = '#0e110f';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(10, 0); ctx.lineTo(-6, -6.5); ctx.lineTo(-3, 0); ctx.lineTo(-6, 6.5);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.restore();
        if (label) {
          ctx.save();
          ctx.font = '800 9px Share Tech Mono, monospace';
          ctx.fillStyle = color;
          ctx.textAlign = 'center';
          ctx.fillText(label, px, py + 17);
          ctx.restore();
        }
      };

      // Point to incoming Supply Airdrops
      for (const ad of this.airdrops) drawEdgeArrow(ad.x, ad.y, '#fbbf24', 'DROP');
      // Point to active KOTH Hill
      if (this.gameMode === 'koth' && m.hillZones && m.hillZones.length > 0) {
        const hz = m.hillZones[this.hillIndex % m.hillZones.length];
        drawEdgeArrow(hz.x, hz.y, '#f59e0b', 'HILL');
      }
      // Point to nearest off-screen hostile
      const me = this.soldiers.get(this.localPlayerId);
      if (me && me.alive) {
        let closest: SoldierEntity | null = null;
        let minD = Infinity;
        for (const s of this.soldiers.values()) {
          if (!s.alive || s.isLocal || s.id === 'showcase') continue;
          if (this.gameMode === 'tdm' && me.team !== 'none' && me.team === s.team) continue;
          const d = Math.hypot(s.x - me.x, s.y - me.y);
          if (d < minD) { minD = d; closest = s; }
        }
        if (closest) drawEdgeArrow(closest.x, closest.y, '#ef4444');
      }
    }

    // 9.8 Classic Tactical Minimap Radar (bottom-left on desktop widths)
    if (this.mode !== 'lobby' && W >= 860 && H >= 520) {
      const rw = 168;
      const rh = Math.round((m.height / m.width) * rw);
      const rx = 16;
      const ry = H - rh - 18;
      const sxMap = rw / m.width;
      const syMap = rh / m.height;

      ctx.save();
      ctx.fillStyle = 'rgba(10, 14, 18, 0.78)';
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(rx, ry, rw, rh, 10);
      ctx.fill(); ctx.stroke();

      // Terrain silhouette
      ctx.fillStyle = 'rgba(148, 163, 184, 0.34)';
      for (const blk of m.blocks) {
        ctx.fillRect(rx + blk.x * sxMap, ry + blk.y * syMap, Math.max(1.5, blk.w * sxMap), Math.max(1.5, blk.h * syMap));
      }
      // Hazards & Portals on radar
      if (m.hazards) {
        ctx.fillStyle = '#ea580c';
        for (const hz of m.hazards) ctx.fillRect(rx + hz.x * sxMap, ry + hz.y * syMap, hz.w * sxMap, Math.max(2, hz.h * syMap));
      }
      if (m.portals) {
        for (const pt of m.portals) {
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(rx + pt.x * sxMap, ry + pt.y * syMap, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Soldiers radar blips + KOTH Hill radar beacon
      if (this.gameMode === 'koth' && m.hillZones && m.hillZones.length > 0) {
        const hz = m.hillZones[this.hillIndex % m.hillZones.length];
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(rx + hz.x * sxMap, ry + hz.y * syMap, Math.max(5, hz.r * sxMap), 0, Math.PI * 2);
        ctx.stroke();
      }
      for (const s of this.soldiers.values()) {
        if (!s.alive) continue;
        ctx.fillStyle = s.isLocal ? '#4ade80' : s.team === 'alpha' ? '#60a5fa' : '#ef4444';
        ctx.beginPath();
        ctx.arc(rx + s.x * sxMap, ry + s.y * syMap, s.isLocal ? 3.2 : 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 9.9 Hold [TAB] Tactical Live Scoreboard Overlay & [H] Controls Guide!
    if (this.mode !== 'lobby' && this.showScoreboard) {
      const sorted = Array.from(this.soldiers.values()).sort((a, b) =>
        this.gameMode === 'koth' ? b.hillScore - a.hillScore || b.kills - a.kills : b.kills - a.kills || a.deaths - b.deaths
      );
      const sw = Math.min(580, W - 40);
      const sh = 94 + sorted.length * 32;
      const bx = (W - sw) / 2;
      const by = (H - sh) / 2;
      ctx.save();
      ctx.fillStyle = 'rgba(10, 14, 20, 0.92)';
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(bx, by, sw, sh, 16);
      ctx.fill(); ctx.stroke();

      ctx.font = '800 12.5px Syne, sans-serif';
      ctx.fillStyle = '#fbbf24';
      ctx.textAlign = 'left';
      ctx.fillText(`SCOREBOARD · ${m.name}`, bx + 20, by + 30);
      const acc = this.localShotsFired > 0 ? Math.round((this.localShotsHit / this.localShotsFired) * 100) : 0;
      ctx.font = '700 11px JetBrains Mono, monospace';
      ctx.fillStyle = '#94a3b8';
      ctx.textAlign = 'right';
      ctx.fillText(`ACCURACY ${acc}%`, bx + sw - 20, by + 30);

      ctx.fillStyle = '#64748b';
      ctx.textAlign = 'left';
      ctx.fillText('SOLDIER', bx + 20, by + 56);
      ctx.textAlign = 'right';
      ctx.fillText('KILLS   DEATHS   HS   STREAK', bx + sw - 20, by + 56);

      sorted.forEach((s, idx) => {
        const ry = by + 84 + idx * 32;
        if (s.isLocal) {
          ctx.fillStyle = 'rgba(132, 204, 22, 0.16)';
          ctx.fillRect(bx + 12, ry - 18, sw - 24, 26);
        }
        ctx.fillStyle = s.isLocal ? '#bef264' : '#e2e8f0';
        ctx.textAlign = 'left';
        ctx.fillText(`#${idx + 1}  ${s.name}`, bx + 20, ry);
        ctx.textAlign = 'right';
        ctx.fillText(
          `${String(s.kills).padStart(3)}      ${String(s.deaths).padStart(3)}    ${String(s.headshots).padStart(2)}      ${String(s.bestStreak).padStart(2)}`,
          bx + sw - 20,
          ry
        );
      });
      ctx.restore();
    }

    if (this.mode !== 'lobby' && this.showHelpOverlay) {
      const hw = 320;
      const hh = 176;
      const hx = W - hw - 18;
      const hy = H - hh - 92;
      ctx.save();
      ctx.fillStyle = 'rgba(10, 14, 20, 0.9)';
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(hx, hy, hw, hh, 12);
      ctx.fill(); ctx.stroke();
      ctx.font = '800 11px JetBrains Mono, monospace';
      ctx.fillStyle = '#fbbf24';
      ctx.textAlign = 'left';
      ctx.fillText('TACTICAL CONTROLS [H TO HIDE]', hx + 14, hy + 24);
      ctx.fillStyle = '#cbd5e1';
      const lines = [
        'A / D ............ Move    W / SPACE .. Jetpack',
        'LMB .............. Shoot   RMB / G .... Frag',
        'Q / Wheel ........ Swap    R .......... Reload',
        'E ................ Pickup / Akimbo Dual-Wield',
        'F ................ Melee   TAB ........ Score',
        '1 / 2 / 3 / 4 .... Quick-Chat Taunt Bubbles',
      ];
      lines.forEach((ln, idx) => ctx.fillText(ln, hx + 14, hy + 48 + idx * 20));
      ctx.restore();
    }

    // 10. Crisp Tactical Mil-Dot Crosshair + Hitmarker X Flash at Mouse Cursor during Gameplay!
    if (this.mode !== 'lobby') {
      ctx.save();
      ctx.translate(this.mouseX, this.mouseY);
      ctx.strokeStyle = 'rgba(241, 245, 249, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.moveTo(-16, 0); ctx.lineTo(-6, 0);
      ctx.moveTo(6, 0); ctx.lineTo(16, 0);
      ctx.moveTo(0, -16); ctx.lineTo(0, -6);
      ctx.moveTo(0, 6); ctx.lineTo(0, 16);
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, 0, 2, 0, Math.PI * 2);
      ctx.fill();

      if (this.hitMarkerTimer > 0) {
        const hmAlpha = Math.min(1, this.hitMarkerTimer / 0.14);
        ctx.globalAlpha = hmAlpha;
        ctx.strokeStyle = this.hitMarkerKill ? '#ef4444' : '#ffffff';
        ctx.lineWidth = this.hitMarkerKill ? 2.6 : 2;
        ctx.beginPath();
        ctx.moveTo(-13, -13); ctx.lineTo(-6, -6);
        ctx.moveTo(13, -13); ctx.lineTo(6, -6);
        ctx.moveTo(-13, 13); ctx.lineTo(-6, 6);
        ctx.moveTo(13, 13); ctx.lineTo(6, 6);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private renderMapBackdropArchitecture(
    ctx: CanvasRenderingContext2D,
    m: MapDef,
    tex: ReturnType<typeof getMapTextures>
  ): void {
    const drawPillar = (x: number, y1: number, y2: number, w = 22) => {
      ctx.fillStyle = '#1c2126';
      ctx.fillRect(x, y1, w, y2 - y1);
      ctx.fillStyle = '#2d353d';
      ctx.fillRect(x + 4, y1, w - 8, y2 - y1);
      ctx.strokeStyle = '#111417';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y1, w, y2 - y1);
      // Cross rivets down column
      ctx.fillStyle = '#525d68';
      for (let py = y1 + 18; py < y2 - 10; py += 38) {
        ctx.fillRect(x + w / 2 - 2, py, 4, 4);
      }
    };

    const drawBunkerLamp = (x: number, y: number, coneH = 220, tint = 'rgba(251, 191, 36, 0.13)') => {
      // Hanging conduit + cage fixture
      ctx.fillStyle = '#252b31';
      ctx.fillRect(x - 14, y, 28, 8);
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(x - 9, y + 7, 18, 4);
      const cone = ctx.createLinearGradient(x, y + 10, x, y + coneH);
      cone.addColorStop(0, tint);
      cone.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(x - 11, y + 10);
      ctx.lineTo(x + 11, y + 10);
      ctx.lineTo(x + 110, y + coneH);
      ctx.lineTo(x - 110, y + coneH);
      ctx.closePath();
      ctx.fill();
    };

    const drawSandbags = (x: number, groundY: number) => {
      const bags = [
        [0, 0], [22, 0], [44, 0],
        [11, -10], [33, -10],
        [22, -20],
      ];
      ctx.strokeStyle = '#15181c';
      ctx.lineWidth = 1.8;
      for (const [bx, by] of bags) {
        ctx.fillStyle = '#75684b';
        ctx.beginPath();
        ctx.roundRect(x + bx, groundY - 12 + by, 24, 12, 5);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(x + bx + 3, groundY - 4 + by, 18, 3);
      }
    };

    if (m.id === 'outpost') {
      // Recessed Concrete Bunker Rooms under Left & Right Cliff Decks (classic Mini Militia Outpost!)
      ctx.fillStyle = tex.bunkerWallPattern || '#252a2e';
      ctx.fillRect(60, 500, 440, 720);
      ctx.fillRect(1900, 500, 440, 720);
      // Dark atmospheric shadow inside bunkers
      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.fillRect(60, 500, 440, 720);
      ctx.fillRect(1900, 500, 440, 720);

      // Steel Support Columns holding up Central Sniper Tower & Catwalks!
      drawPillar(910, 955, 1220, 24);
      drawPillar(1466, 955, 1220, 24);
      drawPillar(1055, 670, 920, 18);
      drawPillar(1327, 670, 920, 18);
      drawPillar(1135, 388, 640, 14);
      drawPillar(1251, 388, 640, 14);

      // Hanging Bunker Floodlights + Swaying Bunker Power Cables & Stenciled Wall Markings!
      const drawCable = (x1: number, y1: number, x2: number, y2: number, sag: number) => {
        const sway = Math.sin(this.elapsed * 1.6 + x1 * 0.01) * 6;
        ctx.strokeStyle = 'rgba(15, 19, 22, 0.72)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.quadraticCurveTo((x1 + x2) / 2 + sway, Math.max(y1, y2) + sag, x2, y2);
        ctx.stroke();
      };
      drawCable(60, 536, 460, 650, 55);
      drawCable(1940, 650, 2340, 536, 55);
      drawCable(840, 586, 1030, 640, 42);
      drawCable(1370, 640, 1560, 586, 42);

      // Faded stenciled military bunker markings
      ctx.save();
      ctx.font = '800 18px Share Tech Mono, monospace';
      ctx.fillStyle = 'rgba(214, 206, 178, 0.14)';
      ctx.textAlign = 'left';
      ctx.fillText('SECTOR 01 // BUNKER A', 92, 960);
      ctx.fillText('RESTRICTED AREA', 1940, 960);
      ctx.restore();

      drawBunkerLamp(240, 536, 260);
      drawBunkerLamp(2160, 536, 260);
      drawBunkerLamp(260, 882, 280);
      drawBunkerLamp(2140, 882, 280);
      drawBunkerLamp(1200, 674, 240);

      // Stacked Canvas Sandbag Fortifications
      drawSandbags(980, 920);
      drawSandbags(1350, 920);
      drawSandbags(310, 1220);
      drawSandbags(2010, 1220);
    } else if (m.id === 'hightower') {
      // Towering Steel Scaffolding Trusses behind Central Citadel!
      drawPillar(890, 1150, 1420, 26);
      drawPillar(1284, 1150, 1420, 26);
      drawPillar(950, 850, 1120, 22);
      drawPillar(1228, 850, 1120, 22);
      drawPillar(1005, 550, 820, 18);
      drawPillar(1177, 550, 820, 18);
      drawPillar(1045, 284, 520, 14);
      drawPillar(1141, 284, 520, 14);

      // Diagonal Steel Cross-Bracing between tower floors
      ctx.strokeStyle = 'rgba(30, 38, 46, 0.72)';
      ctx.lineWidth = 4;
      const tiers = [
        [916, 1150, 1284, 1420],
        [972, 850, 1228, 1120],
        [1023, 550, 1177, 820],
      ];
      for (const [x1, y1, x2, y2] of tiers) {
        ctx.beginPath();
        ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
        ctx.moveTo(x2, y1); ctx.lineTo(x1, y2);
        ctx.stroke();
      }

      drawBunkerLamp(1100, 854, 260, 'rgba(147, 197, 253, 0.14)');
      drawBunkerLamp(1100, 552, 260, 'rgba(147, 197, 253, 0.14)');
      drawSandbags(920, 1120);
      drawSandbags(1210, 1120);
    } else if (m.id === 'catacombs') {
      // Catacombs: Deep Subterranean Stone Cavern Back-Wall + Hanging Stalactites + Volcanic Glow!
      ctx.fillStyle = tex.bunkerWallPattern || '#1c1716';
      ctx.fillRect(70, 70, m.width - 140, m.height - 150);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillRect(70, 70, m.width - 140, m.height - 150);

      // Warm volcanic lava glow rising from cavern floor
      const lavaGlow = ctx.createLinearGradient(0, m.height - 320, 0, m.height);
      lavaGlow.addColorStop(0, 'rgba(234, 88, 12, 0)');
      lavaGlow.addColorStop(1, 'rgba(234, 88, 12, 0.24)');
      ctx.fillStyle = lavaGlow;
      ctx.fillRect(70, m.height - 320, m.width - 140, 240);

      // Hanging stalactites along cavern ceiling
      ctx.fillStyle = '#241e1c';
      ctx.strokeStyle = '#12100f';
      ctx.lineWidth = 2;
      for (let sx = 140; sx < m.width - 120; sx += 160) {
        const sh = 40 + ((sx * 7) % 55);
        ctx.beginPath();
        ctx.moveTo(sx - 24, 70);
        ctx.lineTo(sx, 70 + sh);
        ctx.lineTo(sx + 24, 70);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      }

      drawPillar(720, 766, 1120, 22);
      drawPillar(1458, 766, 1120, 22);
      drawBunkerLamp(260, 466, 280, 'rgba(249, 115, 22, 0.16)');
      drawBunkerLamp(1940, 466, 280, 'rgba(249, 115, 22, 0.16)');
      drawBunkerLamp(1100, 406, 300, 'rgba(249, 115, 22, 0.16)');
    } else if (m.id === 'subzero') {
      // Subzero Base: Twin Cryo Silo Bunkers + Giant Recessed ICBM Missile Silhouette + Cold Blue Floodlights!
      ctx.fillStyle = tex.bunkerWallPattern || '#1f2b36';
      ctx.fillRect(60, 760, 480, 420);
      ctx.fillRect(1760, 760, 480, 420);
      ctx.fillStyle = 'rgba(10, 20, 32, 0.36)';
      ctx.fillRect(60, 760, 480, 420);
      ctx.fillRect(1760, 760, 480, 420);

      // Towering Missile Silo Silhouette in Central Background
      ctx.fillStyle = '#253340';
      ctx.strokeStyle = '#121820';
      ctx.lineWidth = 2.5;
      ctx.fillRect(1085, 360, 130, 820);
      ctx.strokeRect(1085, 360, 130, 820);
      ctx.beginPath();
      ctx.moveTo(1085, 360); ctx.lineTo(1150, 220); ctx.lineTo(1215, 360);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(1085, 420, 130, 18);

      drawPillar(780, 958, 1180, 22);
      drawPillar(1498, 958, 1180, 22);
      drawBunkerLamp(280, 800, 280, 'rgba(125, 211, 252, 0.16)');
      drawBunkerLamp(2020, 800, 280, 'rgba(125, 211, 252, 0.16)');
      drawBunkerLamp(1150, 634, 260, 'rgba(125, 211, 252, 0.16)');
      drawSandbags(920, 920);
      drawSandbags(1320, 920);
    } else if (m.id === 'boneyard') {
      // Desert Yard: Crashed Military Gunship Silhouette + Steel Cargo Gantry + Warm Searchlights!
      drawPillar(860, 882, 1200, 24);
      drawPillar(1516, 882, 1200, 24);
      drawPillar(1020, 572, 840, 18);
      drawPillar(1362, 572, 840, 18);

      // Wrecked Military Chopper Hull resting on Central Cargo Deck
      ctx.save();
      ctx.translate(1200, 815);
      ctx.fillStyle = '#3c3a32';
      ctx.strokeStyle = '#181613';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-110, 24); ctx.lineTo(-95, -24); ctx.lineTo(-20, -40);
      ctx.lineTo(55, -26); ctx.lineTo(135, -18); ctx.lineTo(145, -45);
      ctx.lineTo(156, -45); ctx.lineTo(152, 6); ctx.lineTo(45, 24);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // Shattered dark cockpit glass
      ctx.fillStyle = '#1a242b';
      ctx.beginPath();
      ctx.moveTo(-88, -12); ctx.lineTo(-42, -32); ctx.lineTo(-32, -8);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // Bent rotor mast
      ctx.fillStyle = '#25282c';
      ctx.fillRect(-16, -58, 10, 22);
      ctx.fillRect(-120, -60, 220, 5);
      ctx.restore();

      drawBunkerLamp(260, 474, 280, 'rgba(251, 191, 36, 0.14)');
      drawBunkerLamp(2140, 474, 280, 'rgba(251, 191, 36, 0.14)');
      drawSandbags(670, 1200);
      drawSandbags(1630, 1200);
    }
  }

  private updateHud(): void {
    const mapBadge = document.getElementById('hud-map-pill');
    if (mapBadge) {
      const m = MAPS[this.currentMapId];
      if (this.gameMode === 'tdm') {
        mapBadge.textContent = `ALPHA ${this.teamAlphaScore}  //  ${this.teamBravoScore} BRAVO  ·  ${m.gimmickTag}`;
      } else if (this.gameMode === 'koth') {
        mapBadge.textContent = `KING OF THE HILL  //  ${m.name}`;
      } else {
        mapBadge.textContent = `${m.name}  //  ${m.gimmickTag}`;
      }
    }
    if (this.elPerf) {
      this.elPerf.textContent = `${this.currentFps} FPS | ${this.net.connected ? `${this.net.pingMs} ms` : 'LOCAL'}`;
    }
    if (this.elTimer) {
      const s = Math.ceil(this.timeRemaining);
      this.elTimer.textContent = `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;
      this.elTimer.classList.toggle('urgent', s <= 15);
    }
    if (this.elLeaderboard) {
      const scoreVal = (s: SoldierEntity) => (this.gameMode === 'koth' ? s.hillScore : s.kills);
      const sorted = Array.from(this.soldiers.values()).sort((a, b) => scoreVal(b) - scoreVal(a) || b.kills - a.kills || a.deaths - b.deaths);
      const top5 = sorted.slice(0, 5);
      const myIdx = sorted.findIndex((s) => s.isLocal);
      const renderRow = (s: SoldierEntity, i: number, extraStyle = '') => `
          <div class="lb-row ${s.isLocal ? 'is-me' : ''}"${extraStyle ? ` style="${extraStyle}"` : ''}>
            <span class="lb-rank">${s.id === this.leaderId ? 'LDR' : `#${i + 1}`}</span>
            <span class="lb-dot" style="background:${s.team === 'alpha' ? '#60a5fa' : s.team === 'bravo' ? '#ef4444' : s.avatar.suitColor}"></span>
            <span class="lb-name">${s.name}</span>
            <span class="lb-ko">${scoreVal(s)}</span>
          </div>`;
      let html = top5.map((s, i) => renderRow(s, i)).join('');
      if (myIdx >= 5) {
        html += renderRow(sorted[myIdx], myIdx, 'margin-top:4px;padding-top:5px;border-top:1px solid rgba(255,255,255,0.14);');
      }
      this.elLeaderboard.innerHTML = html;
    }

    const me = this.soldiers.get(this.localPlayerId);
    if (!me) return;
    if (!me.alive && this.elRespawnSec) this.elRespawnSec.textContent = `${Math.max(1, Math.ceil(me.respawnTimer))}`;

    const hpPct = Math.max(0, Math.min(100, (me.hp / me.maxHp) * 100));
    if (this.elHpFill) {
      this.elHpFill.style.width = `${hpPct}%`;
      this.elHpFill.style.background = hpPct > 50 ? 'linear-gradient(90deg,#5c8a24,#84cc16)' : hpPct > 25 ? '#d49b28' : '#d43f3a';
    }
    if (this.elHpVal) this.elHpVal.textContent = me.shield > 0 ? `${Math.ceil(me.hp)} +${Math.ceil(me.shield)}` : `${Math.ceil(me.hp)}`;
    const shTrack = document.getElementById('hud-shield-track');
    const shFill = document.getElementById('hud-shield-fill');
    if (shTrack && shFill) {
      shTrack.classList.toggle('hidden', me.shield <= 0);
      shFill.style.width = `${Math.min(100, (me.shield / 50) * 100)}%`;
    }
    if (this.elJetFill) this.elJetFill.style.width = `${Math.round(me.jetFuel)}%`;

    const wCur = WEAPONS[me.weapons[me.activeSlot]];
    const wAlt = WEAPONS[me.weapons[me.activeSlot === 0 ? 1 : 0]];
    const isDual = me.dualWield[me.activeSlot];
    const maxMag = this.getEffectiveMag(me, me.activeSlot);
    const curAmmo = me.ammo[me.activeSlot];
    if (this.elWeaponName) this.elWeaponName.textContent = isDual ? `DUAL ${wCur.name}` : wCur.name;
    if (this.elAmmoVal) {
      this.elAmmoVal.textContent = me.reloadTimer > 0 ? 'RELOADING...' : `${curAmmo} / ${maxMag}`;
    }
    const pipsEl = document.getElementById('hud-ammo-pips');
    if (pipsEl) {
      const pipTotal = Math.min(20, maxMag);
      const lit = Math.ceil((curAmmo / Math.max(1, maxMag)) * pipTotal);
      let html = '';
      for (let p = 0; p < pipTotal; p++) {
        html += `<span class="ammo-pip${p >= lit ? ' spent' : ''}"></span>`;
      }
      pipsEl.innerHTML = html;
    }
    if (this.elAltWeapon) this.elAltWeapon.textContent = `[Q] ${wAlt.shortName}`;
    const fragNum = document.getElementById('hud-frag-num');
    if (fragNum) fragNum.textContent = `x${me.grenades}`;
  }
}
