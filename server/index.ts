import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import {
  ClientToServerMsg,
  DEFAULT_AVATAR,
  MAPS,
  MATCH_DURATION_SEC,
  MapId,
  NetSoldierState,
  RESPAWN_TIME_SEC,
  ServerToClientMsg,
  SoldierAvatar,
} from '../shared/types';
import {
  awardMatchRewards,
  getGlobalLeaderboard,
  getSponsorConfig,
  getUserByToken,
  loginUser,
  registerUser,
  saveUserAvatar,
  unlockCosmetic,
  updateSponsorConfig,
} from './db';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '../dist');
const PORT = Number(process.env.PORT || 3001);

interface ConnectedClient {
  id: string;
  ws: WebSocket;
  roomCode: string | null;
}

interface Room {
  code: string;
  mapId: MapId;
  clients: Map<string, ConnectedClient>;
  players: Map<string, NetSoldierState>;
  timeRemaining: number;
  ended: boolean;
  respawnTimers: Map<string, ReturnType<typeof setTimeout>>;
}

const allClients = new Map<string, ConnectedClient>();
const rooms = new Map<string, Room>();
let nextId = 1;

function send(ws: WebSocket, msg: ServerToClientMsg): void {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
}

function broadcastAll(msg: ServerToClientMsg): void {
  const payload = JSON.stringify(msg);
  for (const c of allClients.values()) {
    if (c.ws.readyState === WebSocket.OPEN) c.ws.send(payload);
  }
}

function broadcastRoom(room: Room, msg: ServerToClientMsg, exceptId?: string): void {
  const payload = JSON.stringify(msg);
  for (const [cid, c] of room.clients) {
    if (cid === exceptId) continue;
    if (c.ws.readyState === WebSocket.OPEN) c.ws.send(payload);
  }
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let i = 0; i < 30; i++) {
    let code = '';
    for (let k = 0; k < 4; k++) code += chars[Math.floor(Math.random() * chars.length)];
    if (!rooms.has(code)) return code;
  }
  return `M${Math.floor(100 + Math.random() * 899)}`;
}

function createRoom(mapId: MapId): Room {
  const code = generateRoomCode();
  const safeMap: MapId = MAPS[mapId] ? mapId : 'outpost';
  const room: Room = {
    code,
    mapId: safeMap,
    clients: new Map(),
    players: new Map(),
    timeRemaining: MATCH_DURATION_SEC,
    ended: false,
    respawnTimers: new Map(),
  };
  rooms.set(code, room);
  return room;
}

function addPlayerToRoom(client: ConnectedClient, room: Room, name: string, avatar: SoldierAvatar): void {
  leaveCurrentRoom(client);
  const mapCfg = MAPS[room.mapId];
  const sp = mapCfg.spawns[room.players.size % mapCfg.spawns.length];
  const player: NetSoldierState = {
    id: client.id,
    name: (name || 'SOLDIER').slice(0, 14).toUpperCase(),
    avatar: { ...DEFAULT_AVATAR, ...avatar },
    isBot: false,
    x: sp.x,
    y: sp.y,
    vx: 0,
    vy: 0,
    aimAngle: 0,
    facing: 1,
    jetpacking: false,
    crouching: false,
    hp: 100,
    maxHp: 100,
    alive: true,
    weapon: 'rifle',
    kills: 0,
    deaths: 0,
    streak: 0,
  };
  room.clients.set(client.id, client);
  room.players.set(client.id, player);
  client.roomCode = room.code;

  send(client.ws, {
    type: 'room_joined',
    code: room.code,
    mapId: room.mapId,
    playerId: client.id,
    timeRemaining: room.timeRemaining,
    players: Array.from(room.players.values()),
  });
  broadcastRoom(room, { type: 'player_joined', player }, client.id);
}

function leaveCurrentRoom(client: ConnectedClient): void {
  if (!client.roomCode) return;
  const room = rooms.get(client.roomCode);
  client.roomCode = null;
  if (!room) return;
  const rt = room.respawnTimers.get(client.id);
  if (rt) clearTimeout(rt);
  room.respawnTimers.delete(client.id);
  room.clients.delete(client.id);
  room.players.delete(client.id);
  broadcastRoom(room, { type: 'player_left', playerId: client.id });
  if (room.clients.size === 0) {
    for (const t of room.respawnTimers.values()) clearTimeout(t);
    rooms.delete(room.code);
  }
}

function scheduleRespawn(room: Room, victimId: string): void {
  const prev = room.respawnTimers.get(victimId);
  if (prev) clearTimeout(prev);
  const timer = setTimeout(() => {
    room.respawnTimers.delete(victimId);
    const p = room.players.get(victimId);
    if (!p) return;
    const sp = MAPS[room.mapId].spawns[Math.floor(Math.random() * MAPS[room.mapId].spawns.length)];
    p.alive = true;
    p.hp = p.maxHp;
    p.x = sp.x;
    p.y = sp.y;
    broadcastRoom(room, { type: 'soldier_respawned', playerId: victimId, x: sp.x, y: sp.y, hp: p.hp });
  }, RESPAWN_TIME_SEC * 1000);
  room.respawnTimers.set(victimId, timer);
}

setInterval(() => {
  for (const room of rooms.values()) {
    if (room.ended) continue;
    room.timeRemaining = Math.max(0, room.timeRemaining - 1);
    broadcastRoom(room, { type: 'timer_sync', timeRemaining: room.timeRemaining });
    if (room.timeRemaining <= 0) {
      room.ended = true;
      const standings = Array.from(room.players.values())
        .sort((a, b) => b.kills - a.kills || a.deaths - b.deaths)
        .map((p) => ({ id: p.id, name: p.name, suitColor: p.avatar.suitColor, kills: p.kills, deaths: p.deaths }));
      broadcastRoom(room, { type: 'match_over', standings });
    }
  }
}, 1000);

function readJsonBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 64_000) req.destroy();
    });
    req.on('end', () => {
      try { resolve(JSON.parse(data || '{}') as Record<string, unknown>); } catch { resolve({}); }
    });
  });
}

function jsonRes(res: http.ServerResponse, status: number, payload: unknown): void {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(payload));
}

function getBearer(req: http.IncomingMessage): string {
  const auth = req.headers.authorization || '';
  return auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
}

const MIME: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
};

const httpServer = http.createServer(async (req, res) => {
  const url = (req.url || '/').split('?')[0];
  if (url === '/health' || url === '/api/health') {
    return jsonRes(res, 200, {
      ok: true,
      status: 'healthy',
      rooms: rooms.size,
      online: allClients.size,
      uptimeSec: Math.round(process.uptime()),
    });
  }
  if (url === '/api/auth/register' && req.method === 'POST') {
    const b = await readJsonBody(req);
    const r = registerUser(String(b.username || ''), String(b.password || ''));
    return jsonRes(res, r.ok ? 200 : 400, r);
  }
  if (url === '/api/auth/login' && req.method === 'POST') {
    const b = await readJsonBody(req);
    const r = loginUser(String(b.username || ''), String(b.password || ''));
    return jsonRes(res, r.ok ? 200 : 401, r);
  }
  if (url === '/api/auth/me' && req.method === 'GET') {
    const p = getUserByToken(getBearer(req));
    return p ? jsonRes(res, 200, { ok: true, profile: p }) : jsonRes(res, 401, { ok: false });
  }
  if (url === '/api/profile/avatar' && req.method === 'POST') {
    const b = await readJsonBody(req);
    const p = saveUserAvatar(getBearer(req), b.avatar as SoldierAvatar);
    return p ? jsonRes(res, 200, { ok: true, profile: p }) : jsonRes(res, 401, { ok: false });
  }
  if (url === '/api/profile/unlock' && req.method === 'POST') {
    const b = await readJsonBody(req);
    const r = unlockCosmetic(getBearer(req), String(b.itemId || ''));
    return jsonRes(res, r.ok ? 200 : 400, r);
  }
  if (url === '/api/profile/reward' && req.method === 'POST') {
    const b = await readJsonBody(req);
    const r = awardMatchRewards(getBearer(req), Number(b.kills || 0), Boolean(b.won), Number(b.bestStreak || 0));
    return r ? jsonRes(res, 200, { ok: true, ...r }) : jsonRes(res, 401, { ok: false });
  }
  if (url === '/api/leaderboard' && req.method === 'GET') {
    return jsonRes(res, 200, { ok: true, players: getGlobalLeaderboard() });
  }
  if (url === '/api/sponsor' && req.method === 'GET') {
    return jsonRes(res, 200, { ok: true, sponsor: getSponsorConfig() });
  }
  if (url === '/api/sponsor' && req.method === 'POST') {
    const b = await readJsonBody(req);
    const sponsor = updateSponsorConfig({
      brandName: String(b.brandName || ''),
      tagline: String(b.tagline || ''),
      accentColor: String(b.accentColor || ''),
      url: String(b.url || ''),
    });
    broadcastAll({ type: 'sponsor_updated', sponsor });
    return jsonRes(res, 200, { ok: true, sponsor });
  }

  if (!fs.existsSync(DIST_DIR)) {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('MINI BLITZ server running.');
    return;
  }
  let filePath = path.join(DIST_DIR, url === '/' ? 'index.html' : url);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

wss.on('connection', (ws) => {
  const id = `m_${nextId++}`;
  const client: ConnectedClient = { id, ws, roomCode: null };
  allClients.set(id, client);
  send(ws, { type: 'welcome', playerId: id, onlineCount: allClients.size, sponsor: getSponsorConfig() });

  ws.on('message', (raw) => {
    let msg: ClientToServerMsg;
    try { msg = JSON.parse(raw.toString()) as ClientToServerMsg; } catch { return; }

    if (msg.type === 'ping') return send(ws, { type: 'pong', ts: msg.ts });
    if (msg.type === 'create_room') return addPlayerToRoom(client, createRoom(msg.mapId), msg.name, msg.avatar);
    if (msg.type === 'join_room') {
      const code = (msg.code || '').trim().toUpperCase();
      const room = rooms.get(code);
      if (!room) return send(ws, { type: 'room_error', message: `Room "${code}" not found.` });
      if (room.players.size >= 8) return send(ws, { type: 'room_error', message: `Room "${code}" is full!` });
      return addPlayerToRoom(client, room, msg.name, msg.avatar);
    }
    if (msg.type === 'leave_room') return leaveCurrentRoom(client);

    if (!client.roomCode) return;
    const room = rooms.get(client.roomCode);
    if (!room) return;
    const player = room.players.get(client.id);
    if (!player) return;

    if (msg.type === 'state') {
      Object.assign(player, msg.state, { id: player.id, hp: player.hp, alive: player.alive, kills: player.kills, deaths: player.deaths, streak: player.streak });
      broadcastRoom(room, { type: 'player_state', playerId: client.id, state: msg.state }, client.id);
    } else if (msg.type === 'shoot') {
      broadcastRoom(room, { type: 'shot_fired', shooterId: client.id, weapon: msg.weapon, x: msg.x, y: msg.y, angle: msg.angle }, client.id);
    } else if (msg.type === 'throw_grenade') {
      broadcastRoom(room, { type: 'grenade_thrown', throwerId: client.id, x: msg.x, y: msg.y, vx: msg.vx, vy: msg.vy }, client.id);
    } else if (msg.type === 'emote') {
      const safeText = String(msg.text || '').trim().slice(0, 24);
      if (safeText) broadcastRoom(room, { type: 'player_emote', playerId: client.id, text: safeText }, client.id);
    } else if (msg.type === 'hit_soldier') {
      const target = room.players.get(msg.targetId);
      if (!target || !target.alive) return;
      target.hp = Math.max(0, target.hp - Math.max(0, Math.min(120, msg.damage)));
      broadcastRoom(room, {
        type: 'soldier_damaged',
        targetId: target.id,
        attackerId: client.id,
        damage: msg.damage,
        newHp: target.hp,
        kbX: msg.kbX,
        kbY: msg.kbY,
        source: msg.source,
      });
      if (target.hp <= 0) {
        target.alive = false;
        target.deaths += 1;
        target.streak = 0;
        if (player.id !== target.id) {
          player.kills += 1;
          player.streak += 1;
        }
        broadcastRoom(room, {
          type: 'soldier_killed',
          victimId: target.id,
          killerId: player.id !== target.id ? player.id : '',
          source: msg.source,
          killerKills: player.kills,
          killerStreak: player.streak,
          victimDeaths: target.deaths,
        });
        scheduleRespawn(room, target.id);
      }
    } else if (msg.type === 'request_rematch') {
      if (!room.ended) return;
      room.ended = false;
      room.timeRemaining = MATCH_DURATION_SEC;
      const spList = MAPS[room.mapId].spawns;
      let i = 0;
      for (const p of room.players.values()) {
        const sp = spList[i++ % spList.length];
        p.kills = 0; p.deaths = 0; p.streak = 0; p.hp = p.maxHp; p.alive = true; p.x = sp.x; p.y = sp.y;
        broadcastRoom(room, { type: 'soldier_respawned', playerId: p.id, x: sp.x, y: sp.y, hp: p.hp });
      }
      broadcastRoom(room, { type: 'match_restarted', timeRemaining: room.timeRemaining });
    }
  });

  ws.on('close', () => {
    leaveCurrentRoom(client);
    allClients.delete(id);
  });
});

const HOST = process.env.HOST || '0.0.0.0';
httpServer.listen(PORT, HOST, () => {
  console.log(`🪖 MINI BLITZ server (Auth + SQLite + Sponsors + WS) on http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
});

function shutdown(): void {
  wss.close();
  httpServer.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000).unref();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
