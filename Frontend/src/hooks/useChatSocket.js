import { useCallback, useEffect, useRef, useState } from 'react';
import { WS_URL } from '../lib/api';

/**
 * WebSocket connection to the assistant with automatic reconnect.
 * status: 'connecting' | 'open' | 'closed'
 */
export function useChatSocket(onEvent) {
  const [status, setStatus] = useState('connecting');
  const socketRef = useRef(null);
  const handlerRef = useRef(onEvent);
  handlerRef.current = onEvent;

  useEffect(() => {
    let retry = 0;
    let timer = null;
    let disposed = false;

    const connect = () => {
      setStatus('connecting');
      const socket = new WebSocket(WS_URL);
      socketRef.current = socket;

      socket.onopen = () => {
        retry = 0;
        setStatus('open');
      };
      socket.onmessage = (event) => {
        try {
          handlerRef.current(JSON.parse(event.data));
        } catch (err) {
          console.error('Bad message from assistant', err);
        }
      };
      socket.onclose = () => {
        if (disposed) return;
        setStatus('closed');
        // Let the page know an in-flight answer won't arrive.
        handlerRef.current({ type: 'disconnected' });
        const delay = Math.min(1000 * 2 ** retry, 15000);
        retry += 1;
        timer = setTimeout(connect, delay);
      };
    };

    connect();
    return () => {
      disposed = true;
      clearTimeout(timer);
      socketRef.current?.close();
    };
  }, []);

  const send = useCallback((payload) => {
    const socket = socketRef.current;
    if (socket?.readyState !== WebSocket.OPEN) return false;
    socket.send(JSON.stringify(payload));
    return true;
  }, []);

  return { status, send };
}
