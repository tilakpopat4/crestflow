/**
 * SQLite-backed Durable Object implementing LiveSupportRoom using the Cloudflare
 * WebSocket Hibernation API so idle sockets incur 0 GB-s on the Free plan.
 */

interface SocketMeta {
  role: 'client' | 'developer';
  sessionId: string;
}

interface HibernationWebSocket extends WebSocket {
  serializeAttachment?: (value: unknown) => void;
  deserializeAttachment?: () => unknown;
}

interface DurableObjectContextLike {
  acceptWebSocket: (ws: WebSocket, tags?: string[]) => void;
  getWebSockets: (tag?: string) => HibernationWebSocket[];
}

declare class WebSocketPair {
  0: WebSocket;
  1: WebSocket;
}

/**
 * Coordinates live developer presence and real-time client <-> developer messages.
 */
export class LiveSupportRoom {
  private readonly ctx: DurableObjectContextLike;

  constructor(ctx: DurableObjectContextLike) {
    this.ctx = ctx;
  }

  /**
   * Handles presence checks and WebSocket upgrades for clients and developers.
   */
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname.endsWith('/status')) {
      const devs = this.ctx.getWebSockets('developer');
      const clients = this.ctx.getWebSockets('client');
      return new Response(
        JSON.stringify({
          developerOnline: devs.length > 0,
          developerCount: devs.length,
          clientCount: clients.length,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Expected WebSocket upgrade', { status: 426 });
    }

    const role = url.searchParams.get('role') === 'developer' ? 'developer' : 'client';
    const sessionId = (url.searchParams.get('sessionId') || 'default').slice(0, 80);

    const pair = new WebSocketPair();
    const clientSocket = pair[0];
    const serverSocket = pair[1] as HibernationWebSocket;

    const meta: SocketMeta = { role, sessionId };
    serverSocket.serializeAttachment?.(meta);
    this.ctx.acceptWebSocket(serverSocket, [role, `session:${sessionId}`]);

    if (role === 'client') {
      this.broadcastToRole('developer', {
        type: 'client_joined',
        sessionId,
        timestamp: Date.now(),
      });
    } else {
      serverSocket.send(
        JSON.stringify({
          type: 'dev_connected',
          activeClients: this.ctx.getWebSockets('client').map((ws) => {
            const attached = ws.deserializeAttachment?.() as SocketMeta | undefined;
            return attached?.sessionId || 'unknown';
          }),
        })
      );
    }

    return new Response(null, { status: 101, webSocket: clientSocket } as ResponseInit);
  }

  /**
   * Relays incoming WebSocket messages between clients and connected developers.
   */
  async webSocketMessage(ws: HibernationWebSocket, message: string | ArrayBuffer): Promise<void> {
    const rawText = typeof message === 'string' ? message : new TextDecoder().decode(message);
    const meta = (ws.deserializeAttachment?.() as SocketMeta | undefined) || {
      role: 'client' as const,
      sessionId: 'default',
    };

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      parsed = { content: rawText };
    }

    const content = typeof parsed.content === 'string' ? parsed.content.trim().slice(0, 2000) : '';
    const imageBase64 = typeof parsed.imageBase64 === 'string' ? parsed.imageBase64 : null;

    if (meta.role === 'developer') {
      if (parsed.type === 'end_chat') {
        const targetSession = typeof parsed.sessionId === 'string' ? parsed.sessionId : '';
        this.notifyClientsDevLeft(targetSession || undefined);
        return;
      }
      if (!content) return;
      const targetSession = typeof parsed.sessionId === 'string' ? parsed.sessionId : '';
      const targets = targetSession
        ? this.ctx.getWebSockets(`session:${targetSession}`)
        : this.ctx.getWebSockets('client');

      const outbound = JSON.stringify({
        type: 'message',
        role: 'developer',
        sessionId: targetSession || meta.sessionId,
        content,
        timestamp: Date.now(),
      });
      for (const clientWs of targets) {
        const cMeta = clientWs.deserializeAttachment?.() as SocketMeta | undefined;
        if (cMeta?.role === 'client') {
          try {
            clientWs.send(outbound);
          } catch {
            // Ignore closed client sockets.
          }
        }
      }
      return;
    }

    if (!content && !imageBase64) return;
    this.broadcastToRole('developer', {
      type: 'message',
      role: 'client',
      sessionId: meta.sessionId,
      userEmail: typeof parsed.userEmail === 'string' ? parsed.userEmail.slice(0, 120) : '',
      activeTab: typeof parsed.activeTab === 'string' ? parsed.activeTab.slice(0, 60) : 'Dashboard',
      content,
      imageBase64,
      timestamp: Date.now(),
    });
  }

  /**
   * Notifies clients when the last developer disconnects so widgets switch back to AI mode.
   */
  async webSocketClose(ws: HibernationWebSocket): Promise<void> {
    const meta = ws.deserializeAttachment?.() as SocketMeta | undefined;
    if (meta?.role === 'developer') {
      const remainingDevs = this.ctx.getWebSockets('developer').filter((d) => d !== ws);
      if (remainingDevs.length === 0) {
        this.notifyClientsDevLeft();
      }
    } else if (meta?.role === 'client') {
      this.broadcastToRole('developer', {
        type: 'client_left',
        sessionId: meta.sessionId,
        timestamp: Date.now(),
      });
    }
  }

  async webSocketError(ws: HibernationWebSocket): Promise<void> {
    await this.webSocketClose(ws);
  }

  private broadcastToRole(role: 'client' | 'developer', payload: Record<string, unknown>): void {
    const serialized = JSON.stringify(payload);
    for (const sock of this.ctx.getWebSockets(role)) {
      try {
        sock.send(serialized);
      } catch {
        // Ignore stale sockets.
      }
    }
  }

  private notifyClientsDevLeft(sessionId?: string): void {
    const targets = sessionId
      ? this.ctx.getWebSockets(`session:${sessionId}`)
      : this.ctx.getWebSockets('client');
    const serialized = JSON.stringify({ type: 'dev_left', timestamp: Date.now() });
    for (const sock of targets) {
      const meta = sock.deserializeAttachment?.() as SocketMeta | undefined;
      if (meta?.role !== 'client') continue;
      try {
        sock.send(serialized);
      } catch {
        // Ignore closed sockets.
      }
    }
  }
}
