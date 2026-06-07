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

const onlineUsers = new Map();
const messageHistory = [];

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

wss.on('connection', (ws) => {
  const clientId = uuidv4();
  let userData = null;
  let heartbeatTimer = null;
  let nickname = null;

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
      nickname = (data.nickname || '').trim().slice(0, 20);
      if (!nickname) nickname = `用户${clientId.slice(0, 4)}`;

      userData = { id: clientId, nickname, ws };
      onlineUsers.set(clientId, userData);

      ws.send(JSON.stringify({
        type: 'init',
        selfId: clientId,
        nickname,
        users: getUserList(),
        history: messageHistory,
      }));

      const sysMsg = {
        id: uuidv4(),
        type: 'system',
        content: `${nickname} 加入了聊天室`,
        timestamp: Date.now(),
      };
      addHistoryMessage(sysMsg);
      broadcast({ type: 'users', users: getUserList() });
      broadcast({ type: 'message', message: sysMsg });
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

    const leftNickname = userData.nickname;
    onlineUsers.delete(clientId);

    const sysMsg = {
      id: uuidv4(),
      type: 'system',
      content: `${leftNickname} 离开了聊天室`,
      timestamp: Date.now(),
    };
    addHistoryMessage(sysMsg);
    broadcast({ type: 'users', users: getUserList() });
    broadcast({ type: 'message', message: sysMsg });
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
