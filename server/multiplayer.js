import { WebSocketServer, WebSocket } from 'ws';
import { Chess } from 'chess.js';
import {
  SUPPORTED_VARIANTS,
  createInitialVariantState,
  applyVariantMove,
  variantStateToFen
} from './variantRules.js';

const rooms = new Map();
const clients = new Map(); // ws -> { playerId, name, roomId }
let quickMatchQueue = []; // [{ ws, timeControl }]

function makeRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? makeRoomCode() : code;
}

function send(ws, data) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(data));
  }
}

function getLobbyState() {
  const openRooms = [];
  for (const room of rooms.values()) {
    if (room.isPublic && room.status === 'waiting') {
      openRooms.push({
        roomId: room.roomId,
        hostName: room.players[0]?.name || 'Player',
        timeControl: room.timeControl,
        variantId: room.variantId || 'standard',
        hostColorPref: room.hostColorPref,
        createdAt: room.createdAt
      });
    }
  }
  return {
    type: 'lobby_state',
    onlineCount: clients.size,
    openRooms
  };
}

function broadcastLobby() {
  const state = getLobbyState();
  for (const ws of clients.keys()) {
    send(ws, state);
  }
}

function startRoomGame(room) {
  room.status = 'playing';
  const [p1, p2] = room.players;

  let p1Color = room.hostColorPref;
  if (p1Color === 'random') {
    p1Color = Math.random() < 0.5 ? 'w' : 'b';
  }
  const p2Color = p1Color === 'w' ? 'b' : 'w';

  p1.color = p1Color;
  p2.color = p2Color;

  const baseMs = (room.timeControl?.minutes || 10) * 60 * 1000;
  const incMs = (room.timeControl?.increment || 0) * 1000;

  room.clocks = {
    w: baseMs,
    b: baseMs,
    increment: incMs,
    unlimited: !room.timeControl || room.timeControl.minutes === 0,
    lastTick: Date.now(),
    turn: 'w'
  };
  room.moves = [];
  room.variantId = SUPPORTED_VARIANTS.includes(room.variantId) ? room.variantId : 'standard';
  if (room.variantId === 'standard') {
    room.chess = new Chess();
    room.variantState = null;
  } else {
    room.chess = null;
    room.variantState = createInitialVariantState(room.variantId);
  }

  for (const player of room.players) {
    const opp = room.players.find((p) => p !== player);
    send(player.ws, {
      type: 'game_start',
      roomId: room.roomId,
      variantId: room.variantId,
      variantState: room.variantState,
      yourColor: player.color,
      opponent: { name: opp.name, playerId: opp.playerId },
      timeControl: room.timeControl,
      clocks: room.clocks
    });
  }
  broadcastLobby();
}

function leaveCurrentRoom(ws, notifyOpponent = true) {
  const info = clients.get(ws);
  if (!info || !info.roomId) return;

  const room = rooms.get(info.roomId);
  info.roomId = null;
  if (!room) return;

  const remaining = room.players.filter((p) => p.ws !== ws);
  room.players = remaining;

  if (remaining.length === 0) {
    rooms.delete(room.roomId);
  } else if (notifyOpponent) {
    for (const p of remaining) {
      send(p.ws, { type: 'opponent_left', roomId: room.roomId });
    }
    if (room.status === 'playing') {
      room.status = 'finished';
    }
  }
  broadcastLobby();
}

export function attachMultiplayer(server) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  // Server-authoritative clock timeout enforcement
  const clockTimer = setInterval(() => {
    const now = Date.now();
    for (const room of rooms.values()) {
      if (room.status !== 'playing' || !room.clocks || room.clocks.unlimited || room.moves.length === 0) {
        continue;
      }
      const activeColor = room.clocks.turn;
      const elapsed = now - room.clocks.lastTick;
      if (room.clocks[activeColor] - elapsed <= 0) {
        room.clocks[activeColor] = 0;
        room.status = 'finished';
        const winner = activeColor === 'w' ? 'b' : 'w';
        for (const p of room.players) {
          send(p.ws, { type: 'game_over', reason: 'timeout', winner });
        }
      }
    }
  }, 1000);

  wss.on('close', () => clearInterval(clockTimer));

  wss.on('connection', (ws) => {
    clients.set(ws, { playerId: `anon_${Date.now()}`, name: 'Guest', roomId: null });
    send(ws, getLobbyState());
    broadcastLobby();

    ws.on('message', (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }

      const client = clients.get(ws);
      if (!client) return;

      switch (msg.type) {
        case 'hello': {
          client.playerId = msg.playerId || client.playerId;
          client.name = (msg.name || 'Player').slice(0, 24);
          send(ws, getLobbyState());
          break;
        }

        case 'get_lobby': {
          send(ws, getLobbyState());
          break;
        }

        case 'create_room': {
          leaveCurrentRoom(ws, true);
          quickMatchQueue = quickMatchQueue.filter((q) => q.ws !== ws);

          const roomId = makeRoomCode();
          const variantId = SUPPORTED_VARIANTS.includes(msg.variantId) ? msg.variantId : 'standard';
          const room = {
            roomId,
            isPublic: msg.isPublic !== false,
            hostColorPref: msg.color || 'random',
            timeControl: msg.timeControl || { label: '10+0 Rapid', minutes: 10, increment: 0 },
            variantId,
            status: 'waiting',
            createdAt: Date.now(),
            players: [{ ws, playerId: client.playerId, name: client.name, color: null }],
            moves: [],
            clocks: null,
            rematchVotes: new Set()
          };
          rooms.set(roomId, room);
          client.roomId = roomId;

          send(ws, { type: 'room_created', roomId, isPublic: room.isPublic, timeControl: room.timeControl, variantId });
          broadcastLobby();
          break;
        }

        case 'join_room': {
          const roomId = (msg.roomId || '').trim().toUpperCase();
          const room = rooms.get(roomId);
          if (!room) {
            send(ws, { type: 'error', message: `Room ${roomId} not found.` });
            return;
          }
          if (room.players.length >= 2 || room.status !== 'waiting') {
            send(ws, { type: 'error', message: `Room ${roomId} is already full or in progress.` });
            return;
          }
          if (room.players[0].ws === ws) return;

          leaveCurrentRoom(ws, true);
          quickMatchQueue = quickMatchQueue.filter((q) => q.ws !== ws);

          room.players.push({ ws, playerId: client.playerId, name: client.name, color: null });
          client.roomId = roomId;
          startRoomGame(room);
          break;
        }

        case 'quick_match': {
          leaveCurrentRoom(ws, true);
          quickMatchQueue = quickMatchQueue.filter((q) => q.ws !== ws && q.ws.readyState === WebSocket.OPEN);

          const tc = msg.timeControl || { label: '10+0 Rapid', minutes: 10, increment: 0 };
          const variantId = SUPPORTED_VARIANTS.includes(msg.variantId) ? msg.variantId : 'standard';
          const matchIdx = quickMatchQueue.findIndex(
            (q) =>
              q.timeControl.minutes === tc.minutes &&
              q.timeControl.increment === tc.increment &&
              q.variantId === variantId
          );

          if (matchIdx !== -1) {
            const opponentEntry = quickMatchQueue.splice(matchIdx, 1)[0];
            const oppClient = clients.get(opponentEntry.ws);
            if (!oppClient) break;

            const roomId = makeRoomCode();
            const room = {
              roomId,
              isPublic: false,
              hostColorPref: 'random',
              timeControl: tc,
              variantId,
              status: 'waiting',
              createdAt: Date.now(),
              players: [
                { ws: opponentEntry.ws, playerId: oppClient.playerId, name: oppClient.name, color: null },
                { ws, playerId: client.playerId, name: client.name, color: null }
              ],
              moves: [],
              clocks: null,
              rematchVotes: new Set()
            };
            rooms.set(roomId, room);
            oppClient.roomId = roomId;
            client.roomId = roomId;
            startRoomGame(room);
          } else {
            quickMatchQueue.push({ ws, timeControl: tc, variantId });
            send(ws, { type: 'quick_match_waiting', timeControl: tc, variantId });
          }
          break;
        }

        case 'cancel_quick_match': {
          quickMatchQueue = quickMatchQueue.filter((q) => q.ws !== ws);
          send(ws, { type: 'quick_match_cancelled' });
          break;
        }

        case 'leave_room': {
          leaveCurrentRoom(ws, true);
          break;
        }

        case 'move': {
          const room = rooms.get(client.roomId);
          if (!room || room.status !== 'playing') return;

          const player = room.players.find((p) => p.ws === ws);
          if (!player || player.color !== room.clocks.turn) return;

          // Server-authoritative move validation
          let serverFen = '';
          let serverSan = '';
          let gameOverPayload = null;

          if (room.variantId === 'standard' && room.chess) {
            let applied = null;
            try {
              applied = room.chess.move(msg.move);
            } catch {
              applied = null;
            }
            if (!applied) {
              send(ws, { type: 'error', message: 'Illegal move rejected by server.' });
              return;
            }
            serverFen = room.chess.fen();
            serverSan = applied.san;
            if (room.chess.isGameOver()) {
              if (room.chess.isCheckmate()) {
                gameOverPayload = { reason: 'checkmate', winner: player.color };
              } else {
                gameOverPayload = { reason: 'draw', winner: 'draw' };
              }
            }
          } else if (room.variantState) {
            const nextState = applyVariantMove(room.variantState, msg.move?.from, msg.move?.to);
            if (!nextState) {
              send(ws, { type: 'error', message: 'Illegal variant move rejected by server.' });
              return;
            }
            room.variantState = nextState;
            serverFen = variantStateToFen(nextState);
            serverSan = nextState.moves[nextState.moves.length - 1];
            if (nextState.status !== 'playing') {
              gameOverPayload = {
                reason: nextState.status === 'bare_king' ? 'bare king' : nextState.status,
                winner: nextState.winner || 'draw'
              };
            }
          }

          const now = Date.now();
          if (!room.clocks.unlimited && room.moves.length > 0) {
            const elapsed = now - room.clocks.lastTick;
            room.clocks[player.color] = Math.max(0, room.clocks[player.color] - elapsed) + room.clocks.increment;
          }
          room.clocks.lastTick = now;
          room.clocks.turn = player.color === 'w' ? 'b' : 'w';

          room.moves.push(serverSan || msg.move);
          for (const p of room.players) {
            send(p.ws, {
              type: 'move_made',
              move: msg.move,
              san: serverSan,
              fen: serverFen,
              variantId: room.variantId,
              variantState: room.variantState,
              byColor: player.color,
              clocks: room.clocks
            });
          }
          if (gameOverPayload) {
            room.status = 'finished';
            for (const p of room.players) {
              send(p.ws, { type: 'game_over', ...gameOverPayload });
            }
          }
          break;
        }

        case 'resign': {
          const room = rooms.get(client.roomId);
          if (!room || room.status !== 'playing') return;
          const player = room.players.find((p) => p.ws === ws);
          if (!player) return;
          room.status = 'finished';
          for (const p of room.players) {
            send(p.ws, { type: 'game_over', reason: 'resignation', winner: player.color === 'w' ? 'b' : 'w' });
          }
          break;
        }

        case 'offer_draw': {
          const room = rooms.get(client.roomId);
          if (!room || room.status !== 'playing') return;
          const opp = room.players.find((p) => p.ws !== ws);
          if (opp) send(opp.ws, { type: 'draw_offered' });
          break;
        }

        case 'accept_draw': {
          const room = rooms.get(client.roomId);
          if (!room || room.status !== 'playing') return;
          room.status = 'finished';
          for (const p of room.players) {
            send(p.ws, { type: 'game_over', reason: 'agreement', winner: 'draw' });
          }
          break;
        }

        case 'decline_draw': {
          const room = rooms.get(client.roomId);
          if (!room) return;
          const opp = room.players.find((p) => p.ws !== ws);
          if (opp) send(opp.ws, { type: 'draw_declined' });
          break;
        }

        case 'rematch_request': {
          const room = rooms.get(client.roomId);
          if (!room || room.players.length < 2) return;
          room.rematchVotes.add(ws);
          if (room.rematchVotes.size >= 2) {
            room.rematchVotes.clear();
            room.hostColorPref = room.players[0].color === 'w' ? 'b' : 'w';
            startRoomGame(room);
          } else {
            const opp = room.players.find((p) => p.ws !== ws);
            if (opp) send(opp.ws, { type: 'rematch_offered' });
          }
          break;
        }

        case 'chat': {
          const room = rooms.get(client.roomId);
          if (!room) return;
          const text = String(msg.text || '').slice(0, 300);
          if (!text) return;
          for (const p of room.players) {
            send(p.ws, { type: 'chat', sender: client.name, text, ts: Date.now() });
          }
          break;
        }
      }
    });

    ws.on('close', () => {
      quickMatchQueue = quickMatchQueue.filter((q) => q.ws !== ws);
      leaveCurrentRoom(ws, true);
      clients.delete(ws);
      broadcastLobby();
    });
  });
}
