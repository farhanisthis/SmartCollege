import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { io } from "socket.io-client";
import { useAuth } from "@/hooks/use-auth";

interface WebSocketState {
  socket: ReturnType<typeof io> | null;
  connected: boolean;
}

const WebSocketContext = createContext<WebSocketState>({ socket: null, connected: false });

export function WebSocketProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id;
  const [socket, setSocket] = useState<WebSocketState["socket"]>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!userId) return;
    const connection = io(import.meta.env.VITE_API_URL || window.location.origin, {
      withCredentials: true,
    });
    const markDisconnected = () => setConnected(false);
    connection.on("connect", () => setConnected(true));
    connection.on("disconnect", markDisconnected);
    connection.on("connect_error", markDisconnected);
    setSocket(connection);

    return () => {
      connection.disconnect();
      setConnected(false);
      setSocket(null);
    };
  }, [userId]);

  return (
    <WebSocketContext.Provider value={{ socket, connected }}>
      {children}
    </WebSocketContext.Provider>
  );
}

export function useWebSocket() {
  return useContext(WebSocketContext);
}
