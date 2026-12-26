/**
 * Low-latency WebSocket client for real-time multiplayer racing & free roam.
 * Connects via same-origin `/ws` proxy so localhost, Wi-Fi LAN, and tunnels all work seamlessly.
 */
export class MultiplayerClient {
  constructor(handlers = {}) {
    this.handlers = handlers;
    this.ws = null;
    this.id = null;
    this.roomCode = null;
    this.connected = false;
    this.pingMs = 0;
    this.pingTimer = null;
    this.lastSendAt = 0;
  }

  getSocketUrl() {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws`;
  }

  connect() {
    return new Promise((resolve, reject) => {
      if (this.connected && this.ws && this.ws.readyState === 1) {
        resolve(this.id);
        return;
      }

      let settled = false;
      try {
        this.ws = new WebSocket(this.getSocketUrl());
      } catch (err) {
        reject(err);
        return;
      }

      this.ws.onopen = () => {
        this.connected = true;
        this.startPing();
      };

      this.ws.onmessage = (event) => {
        let msg;
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }

        if (msg.type === 'welcome') {
          this.id = msg.id;
          if (!settled) {
            settled = true;
            resolve(this.id);
          }
          return;
        }
        if (msg.type === 'pong') {
          this.pingMs = Math.max(1, Math.round(performance.now() - msg.t));
          if (this.handlers.onPing) this.handlers.onPing(this.pingMs);
          return;
        }
        if (msg.type === 'joined') {
          this.roomCode = msg.roomCode;
          if (this.handlers.onJoined) this.handlers.onJoined(msg);
          return;
        }
        if (msg.type === 'lobby') {
          if (this.handlers.onLobby) this.handlers.onLobby(msg);
          return;
        }
        if (msg.type === 'session_start') {
          if (this.handlers.onSessionStart) this.handlers.onSessionStart(msg);
          return;
        }
        if (msg.type === 'remote_state') {
          if (this.handlers.onRemoteState) this.handlers.onRemoteState(msg);
          return;
        }
        if (msg.type === 'leave') {
          if (this.handlers.onLeave) this.handlers.onLeave(msg.id);
        }
      };

      this.ws.onerror = () => {
        this.connected = false;
        if (!settled) {
          settled = true;
          reject(new Error('Multiplayer server offline. Run: npm run server'));
        }
        if (this.handlers.onError) this.handlers.onError();
      };

      this.ws.onclose = () => {
        this.connected = false;
        this.stopPing();
        if (this.handlers.onClose) this.handlers.onClose();
      };
    });
  }

  startPing() {
    this.stopPing();
    this.pingTimer = setInterval(() => {
      if (this.ws && this.ws.readyState === 1) {
        this.ws.send(JSON.stringify({ type: 'ping', t: performance.now() }));
      }
    }, 2500);
  }

  stopPing() {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  send(payload) {
    if (this.ws && this.ws.readyState === 1) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  join(roomCode, profile) {
    this.send({ type: 'join', roomCode, ...profile });
  }

  updateProfile(profile) {
    this.send({ type: 'profile', ...profile });
  }

  startRace() {
    this.send({ type: 'start_race' });
  }

  startRoam() {
    this.send({ type: 'start_roam' });
  }

  sendState(state) {
    const now = performance.now();
    // 20 Hz crisp low-bandwidth sync
    if (now - this.lastSendAt < 50) return;
    this.lastSendAt = now;
    this.send({ type: 'state', ...state });
  }

  sendFinish(finishTime) {
    this.send({ type: 'finish', finishTime });
  }

  disconnect() {
    this.stopPing();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.connected = false;
    this.roomCode = null;
  }
}
