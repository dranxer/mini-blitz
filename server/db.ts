import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { DatabaseSync } from 'node:sqlite';
import {
  COSMETIC_CATALOG,
  DEFAULT_AVATAR,
  SoldierAvatar,
  SponsorConfig,
  UserProfile,
} from '../shared/types';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.resolve(__dirname, '../data');
fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(path.join(DATA_DIR, 'miniblitz.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    username_lower TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    salt TEXT NOT NULL,
    token TEXT UNIQUE NOT NULL,
    level INTEGER NOT NULL DEFAULT 1,
    xp INTEGER NOT NULL DEFAULT 0,
    coins INTEGER NOT NULL DEFAULT 400,
    wins INTEGER NOT NULL DEFAULT 0,
    kills INTEGER NOT NULL DEFAULT 0,
    best_streak INTEGER NOT NULL DEFAULT 0,
    unlocked_json TEXT NOT NULL,
    avatar_json TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sponsor_banner (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    brand_name TEXT NOT NULL,
    tagline TEXT NOT NULL,
    accent_color TEXT NOT NULL,
    url TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );
`);

if (!db.prepare('SELECT id FROM sponsor_banner WHERE id = 1').get()) {
  db.prepare(
    'INSERT INTO sponsor_banner (id, brand_name, tagline, accent_color, url, updated_at) VALUES (1, ?, ?, ?, ?, ?)'
  ).run('SPONSOR THIS OUTPOST', 'YOUR BRAND IN-GAME • CLICK SPONSOR ME', '#f59e0b', 'https://github.com/sponsors', Date.now());
}

const DEFAULT_UNLOCKED = COSMETIC_CATALOG.filter((c) => c.price === 0).map((c) => c.id);

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 32).toString('hex');
}

function rowToProfile(row: Record<string, unknown>): UserProfile {
  let unlocked = DEFAULT_UNLOCKED;
  let avatar: SoldierAvatar = { ...DEFAULT_AVATAR };
  try { unlocked = JSON.parse(String(row.unlocked_json)); } catch { /* ignore */ }
  try { avatar = { ...DEFAULT_AVATAR, ...JSON.parse(String(row.avatar_json)) }; } catch { /* ignore */ }
  return {
    id: String(row.id),
    username: String(row.username),
    isGuest: false,
    level: Number(row.level),
    xp: Number(row.xp),
    coins: Number(row.coins),
    wins: Number(row.wins),
    kills: Number(row.kills),
    bestStreak: Number(row.best_streak),
    unlockedItems: unlocked,
    avatar,
  };
}

export function registerUser(usernameRaw: string, password: string): { ok: true; token: string; profile: UserProfile } | { ok: false; error: string } {
  const username = usernameRaw.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 14);
  if (username.length < 3) return { ok: false, error: 'Username must be at least 3 letters/numbers.' };
  if (password.length < 4) return { ok: false, error: 'Password must be at least 4 characters.' };
  const lower = username.toLowerCase();
  if (db.prepare('SELECT id FROM users WHERE username_lower = ?').get(lower)) {
    return { ok: false, error: 'Username already taken.' };
  }
  const id = `s_${crypto.randomBytes(6).toString('hex')}`;
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = hashPassword(password, salt);
  const token = crypto.randomBytes(24).toString('hex');

  db.prepare(
    `INSERT INTO users (id, username, username_lower, password_hash, salt, token, level, xp, coins, wins, kills, best_streak, unlocked_json, avatar_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 1, 0, 400, 0, 0, 0, ?, ?, ?)`
  ).run(id, username, lower, hash, salt, token, JSON.stringify(DEFAULT_UNLOCKED), JSON.stringify(DEFAULT_AVATAR), Date.now());

  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as Record<string, unknown>;
  return { ok: true, token, profile: rowToProfile(row) };
}

export function loginUser(usernameRaw: string, password: string): { ok: true; token: string; profile: UserProfile } | { ok: false; error: string } {
  const lower = usernameRaw.trim().toLowerCase();
  const row = db.prepare('SELECT * FROM users WHERE username_lower = ?').get(lower) as Record<string, unknown> | undefined;
  if (!row || hashPassword(password, String(row.salt)) !== String(row.password_hash)) {
    return { ok: false, error: 'Invalid username or password.' };
  }
  const token = crypto.randomBytes(24).toString('hex');
  db.prepare('UPDATE users SET token = ? WHERE id = ?').run(token, String(row.id));
  return { ok: true, token, profile: rowToProfile(row) };
}

export function getUserByToken(token: string): UserProfile | null {
  if (!token) return null;
  const row = db.prepare('SELECT * FROM users WHERE token = ?').get(token) as Record<string, unknown> | undefined;
  return row ? rowToProfile(row) : null;
}

export function saveUserAvatar(token: string, avatar: SoldierAvatar): UserProfile | null {
  const user = getUserByToken(token);
  if (!user) return null;
  const merged: SoldierAvatar = { ...DEFAULT_AVATAR, ...avatar };
  db.prepare('UPDATE users SET avatar_json = ? WHERE id = ?').run(JSON.stringify(merged), user.id);
  return { ...user, avatar: merged };
}

export function unlockCosmetic(token: string, itemId: string): { ok: true; profile: UserProfile } | { ok: false; error: string } {
  const user = getUserByToken(token);
  if (!user) return { ok: false, error: 'Sign in to save unlocks permanently.' };
  const item = COSMETIC_CATALOG.find((c) => c.id === itemId);
  if (!item) return { ok: false, error: 'Item not found.' };
  if (user.unlockedItems.includes(item.id)) return { ok: true, profile: user };
  if (user.coins < item.price) return { ok: false, error: `Need ${item.price} Coins (you have ${user.coins}).` };

  const newCoins = user.coins - item.price;
  const newUnlocked = [...user.unlockedItems, item.id];
  const newAvatar = { ...user.avatar };
  if (item.category === 'hat') newAvatar.hat = item.value as SoldierAvatar['hat'];
  if (item.category === 'jetpack') newAvatar.jetpack = item.value as SoldierAvatar['jetpack'];

  db.prepare('UPDATE users SET coins = ?, unlocked_json = ?, avatar_json = ? WHERE id = ?').run(
    newCoins, JSON.stringify(newUnlocked), JSON.stringify(newAvatar), user.id
  );
  return { ok: true, profile: { ...user, coins: newCoins, unlockedItems: newUnlocked, avatar: newAvatar } };
}

export function awardMatchRewards(token: string, kills: number, won: boolean, bestStreak: number) {
  const user = getUserByToken(token);
  if (!user) return null;
  const earnedCoins = Math.max(30, kills * 20 + (won ? 100 : 25));
  const earnedXp = Math.max(50, kills * 30 + (won ? 130 : 40));
  let xp = user.xp + earnedXp;
  let level = user.level;
  while (xp >= level * 200) {
    xp -= level * 200;
    level += 1;
  }
  const coins = user.coins + earnedCoins;
  const wins = user.wins + (won ? 1 : 0);
  const totalKills = user.kills + kills;
  const streak = Math.max(user.bestStreak, bestStreak);
  db.prepare('UPDATE users SET level = ?, xp = ?, coins = ?, wins = ?, kills = ?, best_streak = ? WHERE id = ?').run(
    level, xp, coins, wins, totalKills, streak, user.id
  );
  return { profile: { ...user, level, xp, coins, wins, kills: totalKills, bestStreak: streak }, earnedCoins, earnedXp };
}

export function getGlobalLeaderboard() {
  const rows = db.prepare('SELECT username, level, wins, kills, avatar_json FROM users ORDER BY wins DESC, kills DESC LIMIT 8').all() as Array<Record<string, unknown>>;
  return rows.map((r) => {
    let suitColor = '#4d7c0f';
    try { suitColor = JSON.parse(String(r.avatar_json)).suitColor || suitColor; } catch { /* ignore */ }
    return { username: String(r.username), level: Number(r.level), wins: Number(r.wins), kills: Number(r.kills), suitColor };
  });
}

export function getSponsorConfig(): SponsorConfig {
  const row = db.prepare('SELECT brand_name, tagline, accent_color, url FROM sponsor_banner WHERE id = 1').get() as Record<string, unknown>;
  return {
    brandName: String(row.brand_name),
    tagline: String(row.tagline),
    accentColor: String(row.accent_color),
    url: String(row.url),
  };
}

export function updateSponsorConfig(cfg: Partial<SponsorConfig>): SponsorConfig {
  const cur = getSponsorConfig();
  const next: SponsorConfig = {
    brandName: (cfg.brandName || cur.brandName).trim().slice(0, 24).toUpperCase() || cur.brandName,
    tagline: (cfg.tagline || cur.tagline).trim().slice(0, 44).toUpperCase() || cur.tagline,
    accentColor: /^#[0-9a-fA-F]{6}$/.test(cfg.accentColor || '') ? cfg.accentColor! : cur.accentColor,
    url: (cfg.url || cur.url).trim().slice(0, 120) || cur.url,
  };
  db.prepare('UPDATE sponsor_banner SET brand_name = ?, tagline = ?, accent_color = ?, url = ?, updated_at = ? WHERE id = 1').run(
    next.brandName, next.tagline, next.accentColor, next.url, Date.now()
  );
  return next;
}
