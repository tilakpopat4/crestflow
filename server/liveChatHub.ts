/**
 * Local Express WebSocket hub mirroring the Cloudflare LiveSupportRoom Durable Object
 * so live developer handoff and /dev-console work directly in preview on port 3000.
 */

import type { IncomingMessage } from 'node:http';
import type { Server as HttpServer } from 'node:http';
import crypto from 'node:crypto';
import { WebSocketServer, WebSocket } from 'ws';
import { sanitizeImageBase64 } from '../src/shared/crestflowGuideRag.ts';

interface ClientEntry {
  ws: WebSocket;
  sessionId: string;
}

const developerSockets = new Set<WebSocket>();
const clientEntries = new Set<ClientEntry>();

/**
 * Constant-time token check for developer WebSocket connections.
 */
function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Returns true if at least one developer is currently connected to /dev-console.
 */
export function isLocalDeveloperOnline(): boolean {
  for (const ws of developerSockets) {
    if (ws.readyState === WebSocket.OPEN) return true;
  }
  return false;
}

function broadcastToDevelopers(payload: Record<string, unknown>): void {
  const serialized = JSON.stringify(payload);
  for (const ws of developerSockets) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(serialized);
    }
  }
}

function notifyClientsDevLeft(sessionId?: string): void {
  const serialized = JSON.stringify({ type: 'dev_left', timestamp: Date.now() });
  for (const entry of clientEntries) {
    if (sessionId && entry.sessionId !== sessionId) continue;
    if (entry.ws.readyState === WebSocket.OPEN) {
      entry.ws.send(serialized);
    }
  }
}

/**
 * Attaches the /ws/live-chat WebSocket upgrade handler to the Express HTTP server.
 */
export function attachLiveChatWebSocket(httpServer: HttpServer): void {
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (request: IncomingMessage, socket, head) => {
    const reqUrl = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
    if (reqUrl.pathname !== '/ws/live-chat') {
      return;
    }

    const role = reqUrl.searchParams.get('role') === 'developer' ? 'developer' : 'client';
    if (role === 'developer') {
      const expected = (process.env.ADMIN_SEED_SECRET || '').trim();
      const provided = (reqUrl.searchParams.get('token') || '').trim();
      const isProd = process.env.NODE_ENV === 'production';
      if ((isProd && !expected) || (expected && !safeEqual(provided, expected))) {
        socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
        socket.destroy();
        return;
      }
    }

    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  });

  wss.on('connection', (ws: WebSocket, request: IncomingMessage) => {
    const reqUrl = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
    const role = reqUrl.searchParams.get('role') === 'developer' ? 'developer' : 'client';
    const sessionId = (reqUrl.searchParams.get('sessionId') || 'default').slice(0, 80);

    if (role === 'developer') {
      developerSockets.add(ws);
      ws.send(
        JSON.stringify({
          type: 'dev_connected',
          activeClients: Array.from(clientEntries).map((c) => c.sessionId),
        })
      );

      ws.on('message', (raw) => {
        let parsed: Record<string, unknown>;
        try {
          parsed = JSON.parse(String(raw)) as Record<string, unknown>;
        } catch {
          parsed = { content: String(raw) };
        }

        const targetSession = typeof parsed.sessionId === 'string' ? parsed.sessionId.trim() : '';
        if (parsed.type === 'end_chat') {
          notifyClientsDevLeft(targetSession || undefined);
          return;
        }
        const content = typeof parsed.content === 'string' ? parsed.content.trim().slice(0, 2000) : '';
        if (!content) return;

        const outbound = JSON.stringify({
          type: 'message',
          role: 'developer',
          sessionId: targetSession || sessionId,
          content,
          timestamp: Date.now(),
        });
        for (const entry of clientEntries) {
          if (targetSession && entry.sessionId !== targetSession) continue;
          if (entry.ws.readyState === WebSocket.OPEN) {
            entry.ws.send(outbound);
          }
        }
      });

      ws.on('close', () => {
        developerSockets.delete(ws);
        if (!isLocalDeveloperOnline()) {
          notifyClientsDevLeft();
        }
      });
      return;
    }

    const clientEntry: ClientEntry = { ws, sessionId };
    clientEntries.add(clientEntry);
    broadcastToDevelopers({ type: 'client_joined', sessionId, timestamp: Date.now() });

    ws.on('message', (raw) => {
      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(String(raw)) as Record<string, unknown>;
      } catch {
        parsed = { content: String(raw) };
      }
      const content = typeof parsed.content === 'string' ? parsed.content.trim().slice(0, 2000) : '';
      const imageBase64 = sanitizeImageBase64(parsed.imageBase64);
      if (!content && !imageBase64) return;

      broadcastToDevelopers({
        type: 'message',
        role: 'client',
        sessionId,
        userEmail: typeof parsed.userEmail === 'string' ? parsed.userEmail.slice(0, 120) : '',
        activeTab: typeof parsed.activeTab === 'string' ? parsed.activeTab.slice(0, 60) : 'Dashboard',
        content,
        imageBase64,
        timestamp: Date.now(),
      });
    });

    ws.on('close', () => {
      clientEntries.delete(clientEntry);
      broadcastToDevelopers({ type: 'client_left', sessionId, timestamp: Date.now() });
    });
  });
}
