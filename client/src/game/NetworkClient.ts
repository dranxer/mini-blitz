import { ClientToServerMsg, MapId, ServerToClientMsg, SoldierAvatar } from '@shared/types';

export class NetworkClient {
  private ws: WebSocket | null = null;
  private onMessage: (msg: ServerToClientMsg) => void;
  private onStatus: (connected: boolean, onlineCount: number) => void;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  public connected = false;
  public playerId: string | null = null;
  public roomCode: string | null = null;
  public pingMs = 1;

  constructor(
    onMessage: (msg: ServerToClientMsg) => void,
    onStatus: (connected: boolean, onlineCount: number) => void
  ) {
    this.onMessage = onMessage;
    this.onStatus = onStatus;
  }

  connect(): void {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) return;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;

    try {
      const ws = new WebSocket(url);
      this.ws = ws;
      ws.onopen = () => {
        this.connected = true;
        this.onStatus(true, 1);
        this.send({ type: 'ping', ts: performance.now() });
        if (this.pingTimer) clearInterval(this.pingTimer);
        this.pingTimer = setInterval(() => this.send({ type: 'ping', ts: performance.now() }), 2000);
      };
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data) as ServerToClientMsg;
          if (msg.type === 'pong') {
            this.pingMs = Math.max(1, Math.round(performance.now() - msg.ts));
            return;
          }
          if (msg.type === 'welcome') {
            this.playerId = msg.playerId;
            this.onStatus(true, msg.onlineCount);
          } else if (msg.type === 'room_joined') {
            this.roomCode = msg.code;
          }
          this.onMessage(msg);
        } catch { /* ignore */ }
      };
      ws.onclose = () => {
        this.connected = false;
        this.roomCode = null;
        if (this.pingTimer) clearInterval(this.pingTimer);
        this.onStatus(false, 0);
        setTimeout(() => this.connect(), 3000);
      };
      ws.onerror = () => ws.close();
    } catch {
      this.connected = false;
      this.onStatus(false, 0);
    }
  }

  send(msg: ClientToServerMsg): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
  }

  createRoom(name: string, avatar: SoldierAvatar, mapId: MapId): void {
    this.send({ type: 'create_room', name, avatar, mapId });
  }

  joinRoom(code: string, name: string, avatar: SoldierAvatar): void {
    this.send({ type: 'join_room', code: code.toUpperCase(), name, avatar });
  }

  leaveRoom(): void {
    this.roomCode = null;
    this.send({ type: 'leave_room' });
  }
}
