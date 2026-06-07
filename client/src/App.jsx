import React, { useState } from 'react';
import ChatRoom from './components/ChatRoom.jsx';
import Login from './components/Login.jsx';

const NICKNAME_COOKIE = 'chat_nickname';

function getCookie(name) {
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) return decodeURIComponent(parts.pop().split(';').shift());
  return '';
}

function setCookie(name, value, days = 30) {
  const expires = new Date(Date.now() + days * 86400000).toUTCString();
  document.cookie = `${name}=${encodeURIComponent(value)}; expires=${expires}; path=/`;
}

export default function App() {
  const [nickname, setNickname] = useState('');
  const [joined, setJoined] = useState(false);

  const handleJoin = (name) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setCookie(NICKNAME_COOKIE, trimmed);
    setNickname(trimmed);
    setJoined(true);
  };

  if (joined) {
    return <ChatRoom nickname={nickname} />;
  }

  return <Login onJoin={handleJoin} savedNickname={getCookie(NICKNAME_COOKIE)} />;
}
