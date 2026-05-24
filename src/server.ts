import { createServer } from 'http';
import { parse } from 'url';
import next from 'next';
import { WebSocketServer } from 'ws';
import type { IncomingMessage } from 'http';
import type { Duplex } from 'stream';

const dev = process.env.COZE_PROJECT_ENV !== 'PROD';
const hostname = process.env.HOSTNAME || 'localhost';
const PORT = parseInt(process.env.DEPLOY_RUN_PORT || '5000', 10);

// Create Next.js app
const app = next({ dev, hostname, port: PORT });
const handle = app.getRequestHandler();

// ─── WS 路由注册 ────────────────────────────────
const wssMap = new Map<string, WebSocketServer>();

function registerWsEndpoint(path: string): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true });
  wssMap.set(path, wss);
  return wss;
}

function handleUpgrade(req: IncomingMessage, socket: Duplex, head: Buffer) {
  const { pathname } = new URL(req.url!, `http://${req.headers.host}`);
  const wss = wssMap.get(pathname);
  if (wss) {
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
  } else if (!dev) {
    // 生产环境销毁未注册的 upgrade 请求
    socket.destroy();
  }
}

// ─── 注册游戏 WebSocket 端点 ──────────────────────
const gameWss = registerWsEndpoint('/ws/game');

interface WsMessage {
  type: string;
  payload: unknown;
}

// Room-based connection management
const roomConnections = new Map<string, Set<import('ws').WebSocket>>();

function getRoomConnections(roomId: string): Set<import('ws').WebSocket> {
  if (!roomConnections.has(roomId)) {
    roomConnections.set(roomId, new Set());
  }
  return roomConnections.get(roomId)!;
}

function broadcastToRoom(roomId: string, message: WsMessage, excludeWs?: import('ws').WebSocket) {
  const connections = roomConnections.get(roomId);
  if (!connections) return;
  const data = JSON.stringify(message);
  for (const ws of connections) {
    if (ws !== excludeWs && ws.readyState === 1) { // WebSocket.OPEN
      ws.send(data);
    }
  }
}

gameWss.on('connection', (ws: import('ws').WebSocket) => {
  let currentRoomId: string | null = null;

  ws.on('message', (raw: import('ws').RawData) => {
    try {
      const msg: WsMessage = JSON.parse(raw.toString());

      if (msg.type === 'ping') {
        ws.send(JSON.stringify({ type: 'pong', payload: null }));
        return;
      }

      if (msg.type === 'join_room') {
        const { room_id } = msg.payload as { room_id: string };
        // Leave previous room
        if (currentRoomId) {
          const prevConns = getRoomConnections(currentRoomId);
          prevConns.delete(ws);
          broadcastToRoom(currentRoomId, {
            type: 'player_left',
            payload: { room_id: currentRoomId },
          });
        }
        // Join new room
        currentRoomId = room_id;
        const conns = getRoomConnections(room_id);
        conns.add(ws);
        ws.send(JSON.stringify({ type: 'room_joined', payload: { room_id } }));
        broadcastToRoom(room_id, {
          type: 'player_joined',
          payload: { room_id },
        }, ws);
        return;
      }

      if (msg.type === 'action_result') {
        // Broadcast action result to all players in the room
        if (currentRoomId) {
          broadcastToRoom(currentRoomId, msg);
        }
        return;
      }

      if (msg.type === 'chat_message') {
        // Broadcast chat to all players in the room
        if (currentRoomId) {
          broadcastToRoom(currentRoomId, msg);
        }
        return;
      }

      if (msg.type === 'state_update') {
        // Broadcast state update to all players in the room
        if (currentRoomId) {
          broadcastToRoom(currentRoomId, msg);
        }
        return;
      }
    } catch (err) {
      console.error('[WS] Message parse error:', err);
    }
  });

  // Heartbeat
  let alive = true;
  const interval = setInterval(() => {
    if (!alive) {
      ws.terminate();
      return;
    }
    alive = false;
    ws.ping();
  }, 30000);

  ws.on('pong', () => { alive = true; });

  ws.on('close', () => {
    clearInterval(interval);
    if (currentRoomId) {
      const conns = getRoomConnections(currentRoomId);
      conns.delete(ws);
      broadcastToRoom(currentRoomId, {
        type: 'player_left',
        payload: { room_id: currentRoomId },
      });
    }
  });
});

// ─── Start Server ────────────────────────────────
app.prepare().then(() => {
  const server = createServer(async (req, res) => {
    try {
      const parsedUrl = parse(req.url!, true);
      await handle(req, res, parsedUrl);
    } catch (err) {
      console.error('Error occurred handling', req.url, err);
      res.statusCode = 500;
      res.end('Internal server error');
    }
  });

  server.once('error', err => {
    console.error(err);
    process.exit(1);
  });

  server.on('upgrade', handleUpgrade);

  server.listen(PORT, () => {
    console.log(
      `> Server listening at http://${hostname}:${PORT} as ${
        dev ? 'development' : process.env.COZE_PROJECT_ENV
      }`,
    );
  });
});
