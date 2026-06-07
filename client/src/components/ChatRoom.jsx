import React, { useEffect, useRef, useState } from 'react';
import MessageList from './MessageList.jsx';
import UserList from './UserList.jsx';
import MessageInput from './MessageInput.jsx';

const WS_URL = 'ws://localhost:3001';
const PING_INTERVAL = 15000;

export default function ChatRoom({ nickname }) {
  const [messages, setMessages] = useState([]);
  const [users, setUsers] = useState([]);
  const [selfId, setSelfId] = useState(null);
  const [connected, setConnected] = useState(false);

  const wsRef = useRef(null);
  const pingTimerRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const titleFlashRef = useRef(null);
  const originalTitleRef = useRef(document.title);
  const unreadCountRef = useRef(0);
  const isVisibleRef = useRef(document.visibilityState === 'visible');
  const selfIdRef = useRef(null);

  useEffect(() => {
    selfIdRef.current = selfId;
  }, [selfId]);

  const stopTitleFlash = () => {
    if (titleFlashRef.current) {
      clearInterval(titleFlashRef.current);
      titleFlashRef.current = null;
    }
    document.title = originalTitleRef.current;
    unreadCountRef.current = 0;
  };

  const startTitleFlash = () => {
    if (titleFlashRef.current || isVisibleRef.current) return;
    unreadCountRef.current += 1;
    let showNew = true;
    titleFlashRef.current = setInterval(() => {
      document.title = showNew
        ? `(${unreadCountRef.current}) 新消息 · 实时群聊`
        : originalTitleRef.current;
      showNew = !showNew;
    }, 800);
  };

  useEffect(() => {
    const handleVisibility = () => {
      isVisibleRef.current = document.visibilityState === 'visible';
      if (isVisibleRef.current) stopTitleFlash();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      stopTitleFlash();
    };
  }, []);

  useEffect(() => {
    let destroyed = false;
    let manualClose = false;

    const connect = () => {
      if (destroyed) return;
      const ws = new WebSocket(WS_URL);
      wsRef.current = ws;

      ws.onopen = () => {
        if (destroyed) return;
        setConnected(true);
        ws.send(JSON.stringify({ type: 'join', nickname }));
        pingTimerRef.current = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' }));
          }
        }, PING_INTERVAL);
      };

      ws.onclose = () => {
        if (destroyed) return;
        setConnected(false);
        if (pingTimerRef.current) {
          clearInterval(pingTimerRef.current);
          pingTimerRef.current = null;
        }
        if (!manualClose) {
          reconnectTimerRef.current = setTimeout(connect, 2000);
        }
      };

      ws.onerror = () => {
        try { ws.close(); } catch (e) {}
      };

      ws.onmessage = (event) => {
        if (destroyed) return;
        let data;
        try {
          data = JSON.parse(event.data);
        } catch (e) {
          return;
        }

        if (data.type === 'pong') return;

        if (data.type === 'init') {
          setSelfId(data.selfId);
          setUsers(data.users || []);
          setMessages(data.history || []);
          return;
        }

        if (data.type === 'users') {
          setUsers(data.users || []);
          return;
        }

        if (data.type === 'message') {
          setMessages((prev) => [...prev, data.message]);
          if (data.message.type === 'chat' && data.message.userId !== selfIdRef.current) {
            startTitleFlash();
          }
        }
      };
    };

    connect();

    return () => {
      destroyed = true;
      manualClose = true;
      if (pingTimerRef.current) {
        clearInterval(pingTimerRef.current);
        pingTimerRef.current = null;
      }
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (wsRef.current) {
        try { wsRef.current.close(); } catch (e) {}
        wsRef.current = null;
      }
    };
  }, [nickname]);

  const sendMessage = (content) => {
    if (!content.trim() || !wsRef.current) return;
    if (wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'chat', content }));
    }
  };

  return (
    <div className="app-container">
      <div className="chat-container">
        <div className="user-sidebar">
          <UserList users={users} selfId={selfId} />
        </div>
        <div className="message-area">
          <div className="message-header">
            <h2>公共聊天室</h2>
            <div className="status">
              <span className={`dot ${connected ? '' : 'disconnected'}`} />
              {connected ? '已连接' : '连接中...'}
            </div>
          </div>
          <MessageList messages={messages} selfId={selfId} />
          <MessageInput onSend={sendMessage} disabled={!connected} />
        </div>
      </div>
    </div>
  );
}
