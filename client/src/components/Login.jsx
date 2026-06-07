import React, { useState } from 'react';

export default function Login({ onJoin, savedNickname }) {
  const [nickname, setNickname] = useState(savedNickname || '');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (nickname.trim()) onJoin(nickname.trim());
  };

  return (
    <div className="app-container">
      <div className="login-container">
        <div className="login-box">
          <h1>💬 实时群聊</h1>
          <p>输入昵称加入聊天室</p>
          <form onSubmit={handleSubmit}>
            <input
              type="text"
              placeholder="请输入昵称"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              maxLength={20}
              autoFocus
            />
            <button type="submit" disabled={!nickname.trim()}>
              加入聊天室
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
