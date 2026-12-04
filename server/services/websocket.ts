import type { IncomingMessage, Server as HTTPServer } from "node:http";
import type { RequestHandler } from "express";
import type { Session, SessionData } from "express-session";
import { Server as SocketIOServer } from "socket.io";
import type { UpdateWithAuthor } from "@shared/schema";

type SessionRequest = IncomingMessage & {
  session?: Session & Partial<SessionData>;
  sessionID?: string;
};

export class WebSocketService {
  private io: SocketIOServer;

  constructor(httpServer: HTTPServer, sessionMiddleware: RequestHandler, origins: string[]) {
    this.io = new SocketIOServer(httpServer, {
      cors: { origin: origins, credentials: true },
    });

    this.io.engine.use(sessionMiddleware);
    this.io.use((socket, next) => {
      const request = socket.request as SessionRequest;
      if (!request.session?.userId) return next(new Error("Authentication required"));
      next();
    });
    this.io.on("connection", (socket) => {
      const request = socket.request as SessionRequest;
      socket.join(`session:${request.sessionID}`);
    });
  }

  public disconnectSession(sessionId: string) {
    this.io.in(`session:${sessionId}`).disconnectSockets(true);
  }

  public broadcastNewUpdate(_update: UpdateWithAuthor) {
    this.io.emit("update:new");
  }

  public broadcastUpdateChange(_update: UpdateWithAuthor, action: "updated" | "deleted") {
    this.io.emit(`update:${action}`);
  }
}

let webSocketService: WebSocketService | null = null;

export function initializeWebSocket(
  httpServer: HTTPServer,
  sessionMiddleware: RequestHandler,
  origins: string[],
) {
  webSocketService = new WebSocketService(httpServer, sessionMiddleware, origins);
}

export function getWebSocketService(): WebSocketService {
  if (!webSocketService) throw new Error("WebSocket service not initialized");
  return webSocketService;
}
