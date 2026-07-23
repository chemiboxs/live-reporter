import { useEffect, useRef, useState } from "react";

const MAX_RETRIES = 5;
const BASE_DELAY = 1000;

async function checkServerHealth(wsUrl) {
  try {
    const httpUrl = wsUrl.replace("ws://", "http://").replace("wss://", "https://");
    const baseUrl = httpUrl.split("?")[0].replace(/\/$/, "");
    const res = await fetch(`${baseUrl}/health`, { signal: AbortSignal.timeout(3000) });
    return res.ok;
  } catch {
    return false;
  }
}

export default function useWebSocket(url, onMessage) {
  const [wsConnected, setWsConnected] = useState(false);
  const [wsError, setWsError] = useState(null);
  const wsRef = useRef(null);
  const wsRetryRef = useRef(0);
  const wsTimeoutRef = useRef(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;

    const connect = async () => {
      if (!mountedRef.current) return;
      if (wsRef.current?.readyState === WebSocket.OPEN || wsRef.current?.readyState === WebSocket.CONNECTING) return;

      const healthy = await checkServerHealth(url);
      if (!mountedRef.current) return;

      if (!healthy) {
        scheduleReconnect();
        return;
      }

      try {
        const socket = new WebSocket(url);
        wsRef.current = socket;

        socket.onopen = () => {
          if (!mountedRef.current) return;
          setWsConnected(true);
          setWsError(null);
          wsRetryRef.current = 0;
        };

        socket.onmessage = (event) => {
          if (!mountedRef.current) return;
          try {
            onMessage(JSON.parse(event.data));
          } catch (err) {
            console.error("Failed to parse WebSocket message:", err);
          }
        };

        socket.onerror = () => {
          // wsError shown only after all retries exhausted
        };

        socket.onclose = () => {
          if (!mountedRef.current) return;
          wsRef.current = null;
          setWsConnected(false);
          scheduleReconnect();
        };
      } catch {
        if (mountedRef.current) {
          setWsError("Failed to connect to WebSocket");
          scheduleReconnect();
        }
      }
    };

    const scheduleReconnect = () => {
      if (!mountedRef.current || wsRetryRef.current >= MAX_RETRIES) {
        setWsError(`WebSocket connection unavailable`);
        return;
      }
      const delay = BASE_DELAY * Math.pow(2, wsRetryRef.current);
      wsRetryRef.current++;
      wsTimeoutRef.current = setTimeout(() => {
        if (mountedRef.current) connect();
      }, delay);
    };

    connect();

    return () => {
      mountedRef.current = false;
      if (wsRef.current) wsRef.current.close();
      if (wsTimeoutRef.current) clearTimeout(wsTimeoutRef.current);
    };
  }, [url, onMessage]);

  return { wsConnected, wsError };
}
