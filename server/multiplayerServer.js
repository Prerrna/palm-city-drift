import { WebSocketServer } from 'ws';

const PORT = Number(process.env.PORT || 3001);
const wss = new WebSocketServer({ port: PORT });

// Room state: roomCode -> Map<playerId, { ws, player }>
const rooms = new Map();
let nextPlayerId = 1;

function getOrCreateRoom(code) {
  if (!rooms.has(code)) {
    rooms.set(code, {
      code,
      players: new Map(),
      phase: 'lobby', // 'lobby' | 'countdown' | 'racing' | 'roaming'
      startTime: 0
    });
  }
  return rooms.get(code);
}

function broadcast(room, payload, excludeId = null) {
  const raw = JSON.stringify(payload);
  for (const [id, entry] of room.players) {
    if (id === excludeId) continue;
    if (entry.ws.readyState === 1) {
      entry.ws.send(raw);
    }
  }
}

function sendLobbyUpdate(room) {
  const list = [];
  for (const [, entry] of room.players) {
    list.push({
      id: entry.player.id,
      name: entry.player.name,
      carIndex: entry.player.carIndex,
      paintIndex: entry.player.paintIndex,
      custom: entry.player.custom,
      lap: entry.player.lap,
      totalProgress: entry.player.totalProgress,
      finished: entry.player.finished,
      finishTime: entry.player.finishTime
    });
  }
  broadcast(room, {
    type: 'lobby',
    roomCode: room.code,
    phase: room.phase,
    players: list
  });
}

function randomRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

wss.on('connection', (ws) => {
  const id = `p${nextPlayerId++}`;
  let currentRoom = null;
  let player = {
    id,
    name: `DRIVER ${nextPlayerId - 1}`,
    carIndex: 0,
    paintIndex: 0,
    custom: {},
    x: 208,
    z: 60,
    yaw: Math.PI,
    speed: 0,
    steer: 0,
    boost: false,
    drift: false,
    braking: false,
    lap: 1,
    totalProgress: 0,
    finished: false,
    finishTime: 0
  };

  ws.send(JSON.stringify({ type: 'welcome', id }));

  ws.on('message', (data) => {
    let msg;
    try {
      msg = JSON.parse(data.toString());
    } catch {
      return;
    }

    if (msg.type === 'ping') {
      ws.send(JSON.stringify({ type: 'pong', t: msg.t }));
      return;
    }

    if (msg.type === 'join') {
      // Leave previous room cleanly
      if (currentRoom) {
        currentRoom.players.delete(id);
        broadcast(currentRoom, { type: 'leave', id });
        sendLobbyUpdate(currentRoom);
      }

      const requested = String(msg.roomCode || '').trim().toUpperCase();
      const code = requested === 'CREATE'
        ? randomRoomCode()
        : requested || 'GLOBAL';

      currentRoom = getOrCreateRoom(code);
      player = {
        ...player,
        name: String(msg.name || player.name).slice(0, 16),
        carIndex: Number(msg.carIndex) || 0,
        paintIndex: Number(msg.paintIndex) || 0,
        custom: msg.custom || {},
        lap: 1,
        totalProgress: 0,
        finished: false,
        finishTime: 0
      };

      currentRoom.players.set(id, { ws, player });

      ws.send(JSON.stringify({
        type: 'joined',
        roomCode: currentRoom.code,
        id,
        phase: currentRoom.phase
      }));
      sendLobbyUpdate(currentRoom);
      return;
    }

    if (!currentRoom) return;

    if (msg.type === 'profile') {
      player.name = String(msg.name || player.name).slice(0, 16);
      player.carIndex = Number(msg.carIndex) || 0;
      player.paintIndex = Number(msg.paintIndex) || 0;
      player.custom = msg.custom || {};
      sendLobbyUpdate(currentRoom);
      return;
    }

    if (msg.type === 'start_race' || msg.type === 'start_roam') {
      const mode = msg.type === 'start_race' ? 'racing' : 'roaming';
      currentRoom.phase = mode;
      currentRoom.startTime = Date.now() + (mode === 'racing' ? 3200 : 0);
      // Assign staggered grid slots on Ocean Drive
      let slot = 0;
      const slots = {};
      for (const [pid, entry] of currentRoom.players) {
        entry.player.lap = 1;
        entry.player.totalProgress = 0;
        entry.player.finished = false;
        entry.player.finishTime = 0;
        slots[pid] = slot++;
      }
      broadcast(currentRoom, {
        type: 'session_start',
        mode,
        startAt: currentRoom.startTime,
        slots
      });
      return;
    }

    if (msg.type === 'state') {
      player.x = Number(msg.x) || 0;
      player.z = Number(msg.z) || 0;
      player.yaw = Number(msg.yaw) || 0;
      player.speed = Number(msg.speed) || 0;
      player.steer = Number(msg.steer) || 0;
      player.boost = Boolean(msg.boost);
      player.drift = Boolean(msg.drift);
      player.braking = Boolean(msg.braking);
      player.lap = Number(msg.lap) || 1;
      player.totalProgress = Number(msg.totalProgress) || 0;
      player.finished = Boolean(msg.finished);
      player.finishTime = Number(msg.finishTime) || 0;

      broadcast(currentRoom, {
        type: 'remote_state',
        id,
        name: player.name,
        carIndex: player.carIndex,
        paintIndex: player.paintIndex,
        custom: player.custom,
        x: player.x,
        z: player.z,
        yaw: player.yaw,
        speed: player.speed,
        steer: player.steer,
        boost: player.boost,
        drift: player.drift,
        braking: player.braking,
        lap: player.lap,
        totalProgress: player.totalProgress,
        finished: player.finished,
        finishTime: player.finishTime
      }, id);
      return;
    }

    if (msg.type === 'finish') {
      player.finished = true;
      player.finishTime = Number(msg.finishTime) || 0;
      sendLobbyUpdate(currentRoom);
    }
  });

  ws.on('close', () => {
    if (currentRoom) {
      currentRoom.players.delete(id);
      broadcast(currentRoom, { type: 'leave', id });
      if (currentRoom.players.size === 0 && currentRoom.code !== 'GLOBAL') {
        rooms.delete(currentRoom.code);
      } else {
        sendLobbyUpdate(currentRoom);
      }
    }
  });
});

console.log(`[Vice Drift MP Server] Listening on ws://localhost:${PORT}`);
