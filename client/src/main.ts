import {
  BotDifficulty,
  COSMETIC_CATALOG,
  DEFAULT_AVATAR,
  GameMode,
  MAPS,
  MAP_LIST,
  MapId,
  SUIT_PALETTES,
  SponsorConfig,
  UserProfile,
} from '@shared/types';
import { GameEngine } from './game/GameEngine';
import './style.css';

const TOKEN_KEY = 'mini_blitz_token';
let authToken = localStorage.getItem(TOKEN_KEY) || '';
let selectedMap: MapId = 'outpost';
let authMode: 'login' | 'register' = 'login';

let profile: UserProfile = {
  id: 'guest',
  username: 'SGT_' + Math.floor(100 + Math.random() * 899),
  isGuest: true,
  level: 1,
  xp: 0,
  coins: 400,
  wins: 0,
  kills: 0,
  bestStreak: 0,
  unlockedItems: COSMETIC_CATALOG.filter((c) => c.price === 0).map((c) => c.id),
  avatar: { ...DEFAULT_AVATAR },
};

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const lobbyOverlay = document.getElementById('lobby-overlay')!;
const hudOverlay = document.getElementById('hud-overlay')!;
const podiumOverlay = document.getElementById('podium-overlay')!;
const killfeedEl = document.getElementById('hud-killfeed')!;
const bannerEl = document.getElementById('hud-banner')!;
const mpStatusEl = document.getElementById('mp-status')!;
const roomPillEl = document.getElementById('hud-room-pill')!;
const roomCodeLabel = document.getElementById('hud-room-code')!;
const roomCodeInput = document.getElementById('room-code-input') as HTMLInputElement;
const authModal = document.getElementById('auth-modal')!;
const sponsorModal = document.getElementById('sponsor-modal')!;

let bannerTimer: ReturnType<typeof setTimeout> | null = null;
function showBanner(text: string, color = '#fbbf24'): void {
  bannerEl.textContent = text;
  bannerEl.style.color = color;
  bannerEl.classList.remove('hidden');
  if (bannerTimer) clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => bannerEl.classList.add('hidden'), 2400);
}

function addKillFeed(killer: string, victim: string, source: string, highlight: boolean): void {
  const row = document.createElement('div');
  row.className = `kf-item ${highlight ? 'highlight' : ''}`;
  row.innerHTML = `<span>${killer}</span><span class="kf-src">[${source}]</span><span>${victim}</span>`;
  killfeedEl.prepend(row);
  while (killfeedEl.children.length > 5) killfeedEl.lastElementChild?.remove();
  setTimeout(() => row.remove(), 5500);
}

async function apiFetch(path: string, method = 'GET', body?: unknown) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  const res = await fetch(path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  return res.json();
}

const engine = new GameEngine(canvas, {
  onKillFeed: addKillFeed,
  onBanner: showBanner,
  onRoomJoined: (code, mapId) => {
    selectedMap = mapId;
    killfeedEl.innerHTML = '';
    lobbyOverlay.classList.add('hidden');
    podiumOverlay.classList.add('hidden');
    hudOverlay.classList.remove('hidden');
    roomPillEl.classList.remove('hidden');
    roomCodeLabel.textContent = code;
    canvas.classList.add('in-match');
  },
  onRoomError: (msg) => {
    mpStatusEl.textContent = msg.toUpperCase();
  },
  onServerStatus: (connected, onlineCount) => {
    mpStatusEl.textContent = connected ? `LIVE · ${onlineCount} IN OUTPOST` : 'SOLO READY';
  },
  onSponsorUpdated: (sponsor) => syncSponsorUI(sponsor),
  onMatchOver: async (standings, localKills, localWon, bestStreak) => {
    canvas.classList.remove('in-match');
    podiumOverlay.classList.remove('hidden');
    const winner = standings[0];
    document.getElementById('podium-title')!.textContent = localWon ? 'MISSION VICTORY' : `${winner?.name || 'SQUAD'} WINS`;
    const stats = engine.getMatchStats();
    const stripEl = document.getElementById('podium-stats-strip');
    if (stripEl) {
      stripEl.innerHTML = `
        <div class="debrief-cell"><strong>${stats.kills}</strong><small>KILLS</small></div>
        <div class="debrief-cell"><strong>${stats.headshots}</strong><small>HEADSHOTS</small></div>
        <div class="debrief-cell"><strong>${stats.accuracy}%</strong><small>ACCURACY</small></div>
        <div class="debrief-cell"><strong>${stats.bestStreak}x</strong><small>MAX STREAK</small></div>
      `;
    }
    document.getElementById('podium-standings')!.innerHTML = standings
      .slice(0, 6)
      .map(
        (s, i) => `
        <div class="rank-row" style="${i === 0 ? 'border-color:rgba(212,155,40,0.65);background:rgba(212,155,40,0.16)' : ''}">
          <span style="width:24px;font-family:'Share Tech Mono',monospace;color:#d49b28">#${i + 1}</span>
          <span class="lb-dot" style="background:${s.suitColor}"></span>
          <span style="flex:1;text-align:left">${s.name}</span>
          <span style="font-family:'Share Tech Mono',monospace">${s.kills}K / ${s.deaths}D</span>
        </div>`
      )
      .join('');

    const rewardPill = document.getElementById('podium-reward-pill')!;
    if (!profile.isGuest && authToken) {
      try {
        const res = await apiFetch('/api/profile/reward', 'POST', { kills: localKills, won: localWon, bestStreak });
        if (res.ok && res.profile) {
          profile = res.profile;
          renderHeader();
          rewardPill.textContent = `+${res.earnedCoins} BONDS // +${res.earnedXp} XP SAVED`;
          rewardPill.classList.remove('hidden');
          return;
        }
      } catch { /* ignore */ }
    }
    const gCoins = Math.max(30, localKills * 20 + (localWon ? 100 : 25));
    profile.coins += gCoins;
    renderHeader();
    rewardPill.textContent = `+${gCoins} BONDS (SIGN IN TO PERSIST)`;
    rewardPill.classList.remove('hidden');
  },
});

function getMilitaryRank(level: number): string {
  const ranks = ['PVT', 'CPL', 'SGT', 'LT', 'CPT', 'MAJ', 'CMD', 'WLD'];
  const code = ranks[Math.min(ranks.length - 1, Math.max(0, level - 1))];
  return `${code} ${level}`;
}

function syncSponsorUI(sponsor: SponsorConfig): void {
  document.getElementById('ui-sponsor-name')!.textContent = sponsor.brandName;
  (document.getElementById('sp-brand') as HTMLInputElement).value = sponsor.brandName;
  (document.getElementById('sp-tagline') as HTMLInputElement).value = sponsor.tagline;
  (document.getElementById('sp-color') as HTMLInputElement).value = sponsor.accentColor;
  (document.getElementById('sp-url') as HTMLInputElement).value = sponsor.url;
}

function renderHeader(): void {
  document.getElementById('ui-coins')!.textContent = String(profile.coins);
  document.getElementById('ui-lvl')!.textContent = getMilitaryRank(profile.level);
  document.getElementById('ui-username')!.textContent = profile.username;
  document.getElementById('ui-auth-tag')!.textContent = profile.isGuest ? 'SIGN IN' : 'DOSSIER';

  document.getElementById('prof-name')!.textContent = profile.username;
  document.getElementById('prof-level')!.textContent = getMilitaryRank(profile.level);
  document.getElementById('prof-coins')!.textContent = String(profile.coins);
  document.getElementById('prof-wins')!.textContent = String(profile.wins);
  document.getElementById('prof-kills')!.textContent = String(profile.kills);
}

async function persistAvatar(): Promise<void> {
  engine.setShowcaseAvatar(profile.avatar);
  if (!profile.isGuest && authToken) {
    try { await apiFetch('/api/profile/avatar', 'POST', { avatar: profile.avatar }); } catch { /* ignore */ }
  }
}

function renderLocker(): void {
  const sw = document.getElementById('suit-swatches')!;
  sw.innerHTML = SUIT_PALETTES.map(
    (s) => `<button class="swatch ${s.suit === profile.avatar.suitColor ? 'selected' : ''}" data-suit="${s.suit}" data-vest="${s.vest}" title="${s.name}" style="background:linear-gradient(135deg,${s.suit},${s.vest})"></button>`
  ).join('');
  sw.querySelectorAll('.swatch').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ds = (btn as HTMLElement).dataset;
      profile.avatar.suitColor = ds.suit!;
      profile.avatar.vestColor = ds.vest!;
      renderLocker();
      persistAvatar();
    });
  });

  const renderGrid = (cat: 'hat' | 'jetpack', elId: string) => {
    const el = document.getElementById(elId)!;
    const items = COSMETIC_CATALOG.filter((c) => c.category === cat);
    el.innerHTML = items
      .map((item) => {
        const owned = profile.unlockedItems.includes(item.id);
        const eq = profile.avatar[cat] === item.value;
        return `
          <button class="cos-btn ${eq ? 'selected' : ''}" data-id="${item.id}">
            <span class="ico">${item.icon}</span>
            <div>
              <div class="nm">${item.name}</div>
              <div class="pr ${owned ? 'owned' : ''}">${eq ? 'EQUIPPED' : owned ? 'OWNED' : `$${item.price}`}</div>
            </div>
          </button>`;
      })
      .join('');

    el.querySelectorAll('.cos-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = (btn as HTMLElement).dataset.id!;
        const item = COSMETIC_CATALOG.find((c) => c.id === id)!;
        const fb = document.getElementById('shop-feedback')!;
        if (profile.unlockedItems.includes(id)) {
          profile.avatar[cat] = item.value as never;
          fb.textContent = `Equipped ${item.name}`;
          renderLocker();
          persistAvatar();
          return;
        }
        if (profile.coins < item.price) {
          fb.textContent = `Need ${item.price} Coins — get kills to earn more!`;
          return;
        }
        if (!profile.isGuest && authToken) {
          const res = await apiFetch('/api/profile/unlock', 'POST', { itemId: id });
          if (res.ok && res.profile) {
            profile = res.profile;
            fb.textContent = `Unlocked & saved ${item.name}!`;
            renderHeader();
            renderLocker();
            engine.setShowcaseAvatar(profile.avatar);
          } else fb.textContent = res.error || 'Could not unlock.';
        } else {
          profile.coins -= item.price;
          profile.unlockedItems.push(id);
          profile.avatar[cat] = item.value as never;
          fb.textContent = `Unlocked ${item.name}!`;
          renderHeader();
          renderLocker();
          engine.setShowcaseAvatar(profile.avatar);
        }
      });
    });
  };

  renderGrid('hat', 'hat-grid');
  renderGrid('jetpack', 'jetpack-grid');
}

function renderMaps(): void {
  const m = MAPS[selectedMap];
  document.getElementById('chip-map-icon')!.textContent = m.icon;
  document.getElementById('chip-map-name')!.textContent = m.name;

  const list = document.getElementById('map-list')!;
  list.innerHTML = MAP_LIST.map((id) => {
    const cfg = MAPS[id];
    return `
      <button class="map-card ${id === selectedMap ? 'selected' : ''}" data-map="${id}">
        <span class="m-ico">${cfg.icon}</span>
        <div style="flex:1;min-width:0">
          <div class="m-head">
            <span class="m-name">${cfg.name}</span>
            <span class="m-tag">${cfg.gimmickTag}</span>
          </div>
          <div class="m-sub">${cfg.subtitle}</div>
        </div>
      </button>`;
  }).join('');
  list.querySelectorAll('.map-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedMap = (btn as HTMLElement).dataset.map as MapId;
      engine.setMap(selectedMap);
      engine.setShowcaseAvatar(profile.avatar);
      renderMaps();
    });
  });
}

async function loadRanks(): Promise<void> {
  const el = document.getElementById('global-leaderboard')!;
  try {
    const res = await apiFetch('/api/leaderboard');
    if (res.ok && res.players.length > 0) {
      el.innerHTML = res.players
        .map(
          (p: { username: string; wins: number; kills: number; suitColor: string }, i: number) => `
          <div class="rank-row">
            <span style="color:#fbbf24;font-family:JetBrains Mono,monospace;width:24px">#${i + 1}</span>
            <span class="lb-dot" style="background:${p.suitColor}"></span>
            <span style="flex:1">${p.username}</span>
            <span style="font-family:JetBrains Mono,monospace;font-size:11px;color:#84cc16">${p.wins}W · ${p.kills} K</span>
          </div>`
        )
        .join('');
    } else {
      el.innerHTML = '<div class="hero-copy">Sign up and win a battle to claim #1 on the Global Leaderboard!</div>';
    }
  } catch {
    el.innerHTML = '<div class="hero-copy">Leaderboard offline.</div>';
  }
}

function switchTab(tab: string): void {
  document.querySelectorAll('.nav-tab').forEach((t) => t.classList.toggle('active', (t as HTMLElement).dataset.tab === tab));
  ['play', 'avatar', 'maps', 'ranks'].forEach((id) => {
    document.getElementById(`tab-${id}`)!.classList.toggle('hidden', id !== tab);
  });
  if (tab === 'ranks') loadRanks();
}

document.querySelectorAll('.nav-tab').forEach((btn) => btn.addEventListener('click', () => switchTab((btn as HTMLElement).dataset.tab!)));
document.getElementById('btn-quick-map')!.addEventListener('click', () => switchTab('maps'));

document.querySelectorAll('.mode-pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    const mode = (btn as HTMLElement).dataset.mode as GameMode;
    document.querySelectorAll('.mode-pill').forEach((b) => b.classList.toggle('active', b === btn));
    engine.setGameMode(mode);
  });
});

document.querySelectorAll('.diff-pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    const diff = (btn as HTMLElement).dataset.diff as BotDifficulty;
    document.querySelectorAll('.diff-pill').forEach((b) => b.classList.toggle('active', b === btn));
    engine.setBotDifficulty(diff);
  });
});

document.querySelectorAll('.modal-close').forEach((btn) => {
  btn.addEventListener('click', () => document.getElementById((btn as HTMLElement).dataset.close!)!.classList.add('hidden'));
});

document.getElementById('btn-open-auth')!.addEventListener('click', () => {
  document.getElementById('auth-guest-view')!.classList.toggle('hidden', !profile.isGuest);
  document.getElementById('auth-signed-view')!.classList.toggle('hidden', profile.isGuest);
  document.getElementById('auth-error')!.classList.add('hidden');
  authModal.classList.remove('hidden');
});
document.getElementById('btn-open-sponsor')!.addEventListener('click', () => sponsorModal.classList.remove('hidden'));
document.getElementById('btn-sponsor-live')!.addEventListener('click', () => sponsorModal.classList.remove('hidden'));

const tabLogin = document.getElementById('tab-login-mode')!;
const tabReg = document.getElementById('tab-register-mode')!;
const authSubmit = document.getElementById('auth-submit-btn')!;
tabLogin.addEventListener('click', () => {
  authMode = 'login'; tabLogin.classList.add('active'); tabReg.classList.remove('active'); authSubmit.textContent = 'SIGN IN';
});
tabReg.addEventListener('click', () => {
  authMode = 'register'; tabReg.classList.add('active'); tabLogin.classList.remove('active'); authSubmit.textContent = 'ENLIST (+400 BONDS)';
});

document.getElementById('auth-form')!.addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = (document.getElementById('auth-username') as HTMLInputElement).value;
  const password = (document.getElementById('auth-password') as HTMLInputElement).value;
  const errEl = document.getElementById('auth-error')!;
  errEl.classList.add('hidden');
  const res = await apiFetch(authMode === 'login' ? '/api/auth/login' : '/api/auth/register', 'POST', { username, password });
  if (!res.ok) {
    errEl.textContent = res.error || 'Auth failed.';
    errEl.classList.remove('hidden');
    return;
  }
  authToken = res.token;
  localStorage.setItem(TOKEN_KEY, authToken);
  profile = res.profile;
  renderHeader();
  renderLocker();
  engine.setShowcaseAvatar(profile.avatar);
  authModal.classList.add('hidden');
});

document.getElementById('btn-logout')!.addEventListener('click', () => {
  authToken = '';
  localStorage.removeItem(TOKEN_KEY);
  profile = {
    id: 'guest',
    username: 'SGT_' + Math.floor(100 + Math.random() * 899),
    isGuest: true,
    level: 1,
    xp: 0,
    coins: 400,
    wins: 0,
    kills: 0,
    bestStreak: 0,
    unlockedItems: COSMETIC_CATALOG.filter((c) => c.price === 0).map((c) => c.id),
    avatar: { ...DEFAULT_AVATAR },
  };
  renderHeader();
  renderLocker();
  engine.setShowcaseAvatar(profile.avatar);
  authModal.classList.add('hidden');
});

document.getElementById('sponsor-form')!.addEventListener('submit', async (e) => {
  e.preventDefault();
  const brandName = (document.getElementById('sp-brand') as HTMLInputElement).value;
  const tagline = (document.getElementById('sp-tagline') as HTMLInputElement).value;
  const accentColor = (document.getElementById('sp-color') as HTMLInputElement).value;
  const url = (document.getElementById('sp-url') as HTMLInputElement).value;
  const msgEl = document.getElementById('sponsor-msg')!;
  const res = await apiFetch('/api/sponsor', 'POST', { brandName, tagline, accentColor, url });
  if (res.ok && res.sponsor) {
    engine.setSponsor(res.sponsor);
    syncSponsorUI(res.sponsor);
    msgEl.textContent = '★ LIVE! Updated all Outpost Billboards!';
    msgEl.classList.remove('hidden');
    setTimeout(() => sponsorModal.classList.add('hidden'), 1000);
  }
});

document.getElementById('btn-play-solo')!.addEventListener('click', () => {
  killfeedEl.innerHTML = '';
  lobbyOverlay.classList.add('hidden');
  podiumOverlay.classList.add('hidden');
  hudOverlay.classList.remove('hidden');
  roomPillEl.classList.add('hidden');
  canvas.classList.add('in-match');
  engine.startSoloMatch(profile.username, profile.avatar, selectedMap);
});

document.getElementById('btn-create-room')!.addEventListener('click', () => engine.net.createRoom(profile.username, profile.avatar, selectedMap));
document.getElementById('btn-join-room')!.addEventListener('click', () => {
  const code = roomCodeInput.value.trim().toUpperCase();
  if (code.length >= 3) engine.net.joinRoom(code, profile.username, profile.avatar);
});
document.getElementById('btn-copy-code')!.addEventListener('click', () => {
  const code = roomCodeLabel.textContent || '';
  navigator.clipboard?.writeText(code).catch(() => {});
  showBanner(`COPIED ROOM CODE: ${code}`, '#7aa838');
});
document.getElementById('btn-copy-link')!.addEventListener('click', () => {
  const code = roomCodeLabel.textContent || '';
  const inviteUrl = `${window.location.origin}/?room=${encodeURIComponent(code)}`;
  navigator.clipboard?.writeText(inviteUrl).catch(() => {});
  showBanner(`INVITE LINK COPIED (${code})`, '#d49b28');
});

const soundBtn = document.getElementById('btn-sound-toggle')!;
soundBtn.addEventListener('click', () => {
  engine.audio.setMuted(!engine.audio.muted);
  document.getElementById('ico-sound-on')?.classList.toggle('hidden', engine.audio.muted);
  document.getElementById('ico-sound-off')?.classList.toggle('hidden', !engine.audio.muted);
});

document.getElementById('btn-leave-match')!.addEventListener('click', () => {
  canvas.classList.remove('in-match');
  engine.returnToLobby();
  hudOverlay.classList.add('hidden');
  podiumOverlay.classList.add('hidden');
  lobbyOverlay.classList.remove('hidden');
});
document.getElementById('btn-play-again')!.addEventListener('click', () => {
  killfeedEl.innerHTML = '';
  podiumOverlay.classList.add('hidden');
  canvas.classList.add('in-match');
  engine.requestRematch(profile.username, profile.avatar);
});
document.getElementById('btn-back-lobby')!.addEventListener('click', () => {
  canvas.classList.remove('in-match');
  engine.returnToLobby();
  hudOverlay.classList.add('hidden');
  podiumOverlay.classList.add('hidden');
  lobbyOverlay.classList.remove('hidden');
});

async function init(): Promise<void> {
  renderHeader();
  renderLocker();
  renderMaps();
  engine.setShowcaseAvatar(profile.avatar);

  try {
    const sp = await apiFetch('/api/sponsor');
    if (sp.ok && sp.sponsor) {
      engine.setSponsor(sp.sponsor);
      syncSponsorUI(sp.sponsor);
    }
  } catch { /* ignore */ }

  if (authToken) {
    try {
      const me = await apiFetch('/api/auth/me');
      if (me.ok && me.profile) {
        profile = me.profile;
        renderHeader();
        renderLocker();
        engine.setShowcaseAvatar(profile.avatar);
      }
    } catch { /* ignore */ }
  }

  // 1-Click Invite Link auto-join (?room=XXXX)
  const inviteRoom = new URLSearchParams(window.location.search).get('room')?.trim().toUpperCase();
  if (inviteRoom && inviteRoom.length >= 3) {
    roomCodeInput.value = inviteRoom;
    setTimeout(() => engine.net.joinRoom(inviteRoom, profile.username, profile.avatar), 450);
  }
}

init();
