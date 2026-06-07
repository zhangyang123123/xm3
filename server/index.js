const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

app.use(cors());
app.use(express.json());

const PORT = 3001;
const HEARTBEAT_TIMEOUT = 30000;
const MAX_HISTORY = 100;
const RECONNECT_GRACE_MS = 2000;

const onlineUsers = new Map();
const messageHistory = [];
const pendingLeaves = new Map();

function broadcast(data) {
  const message = JSON.stringify(data);
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  }
}

function getUserList() {
  return Array.from(onlineUsers.values()).map((u) => ({
    id: u.id,
    nickname: u.nickname,
  }));
}

function addHistoryMessage(msg) {
  messageHistory.push(msg);
  if (messageHistory.length > MAX_HISTORY) {
    messageHistory.shift();
  }
}

function cancelPendingLeave(nickname) {
  const pending = pendingLeaves.get(nickname);
  if (pending) {
    clearTimeout(pending.timer);
    pendingLeaves.delete(nickname);
    return pending.prevId;
  }
  return null;
}

function scheduleLeave(userId, nickname) {
  const timer = setTimeout(() => {
    const pending = pendingLeaves.get(nickname);
    if (!pending || pending.prevId !== userId) return;
    pendingLeaves.delete(nickname);
    onlineUsers.delete(userId);

    const sysMsg = {
      id: uuidv4(),
      type: 'system',
      content: `${nickname} 离开了聊天室`,
      timestamp: Date.now(),
    };
    addHistoryMessage(sysMsg);
    broadcast({ type: 'users', users: getUserList() });
    broadcast({ type: 'message', message: sysMsg });
  }, RECONNECT_GRACE_MS);

  pendingLeaves.set(nickname, { timer, prevId: userId });
}

wss.on('connection', (ws) => {
  let clientId = uuidv4();
  let userData = null;
  let heartbeatTimer = null;
  let currentNickname = null;

  function resetHeartbeat() {
    if (heartbeatTimer) clearTimeout(heartbeatTimer);
    heartbeatTimer = setTimeout(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.terminate();
      }
    }, HEARTBEAT_TIMEOUT);
  }

  resetHeartbeat();

  ws.on('message', (raw) => {
    let data;
    try {
      data = JSON.parse(raw.toString());
    } catch (e) {
      return;
    }

    resetHeartbeat();

    if (data.type === 'ping') {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'pong' }));
      }
      return;
    }

    if (data.type === 'join') {
      currentNickname = (data.nickname || '').trim().slice(0, 20);
      if (!currentNickname) currentNickname = `用户${clientId.slice(0, 4)}`;

      const prevId = cancelPendingLeave(currentNickname);
      const isReconnect = prevId !== null;
      if (isReconnect) clientId = prevId;

      userData = { id: clientId, nickname: currentNickname, ws };
      onlineUsers.set(clientId, userData);

      ws.send(JSON.stringify({
        type: 'init',
        selfId: clientId,
        nickname: currentNickname,
        users: getUserList(),
        history: messageHistory,
      }));

      if (!isReconnect) {
        const sysMsg = {
          id: uuidv4(),
          type: 'system',
          content: `${currentNickname} 加入了聊天室`,
          timestamp: Date.now(),
        };
        addHistoryMessage(sysMsg);
        broadcast({ type: 'message', message: sysMsg });
      }
      broadcast({ type: 'users', users: getUserList() });
      return;
    }

    if (!userData) return;

    if (data.type === 'chat') {
      const content = (data.content || '').trim().slice(0, 1000);
      if (!content) return;

      const chatMsg = {
        id: uuidv4(),
        type: 'chat',
        userId: clientId,
        nickname: userData.nickname,
        content,
        timestamp: Date.now(),
      };
      addHistoryMessage(chatMsg);
      broadcast({ type: 'message', message: chatMsg });
    }
  });

  function handleDisconnect() {
    if (heartbeatTimer) clearTimeout(heartbeatTimer);
    if (!userData) return;

    const nickname = userData.nickname;
    cancelPendingLeave(nickname);
    scheduleLeave(clientId, nickname);
  }

  ws.on('close', handleDisconnect);
  ws.on('error', handleDisconnect);
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', onlineUsers: onlineUsers.size });
});

server.listen(PORT, () => {
  console.log(`Chat server running on http://localhost:${PORT}`);
});
