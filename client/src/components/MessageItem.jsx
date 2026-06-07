import React from 'react';

function formatTime(ts) {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export default function MessageItem({ message, selfId }) {
  if (message.type === 'system') {
    return (
      <div className="system-message">
        {message.content}
      </div>
    );
  }

  const isSelf = message.userId === selfId;

  return (
    <div className={`message-item ${isSelf ? 'self' : 'other'}`}>
      <div className="message-meta">
        {isSelf ? '我' : message.nickname} · {formatTime(message.timestamp)}
      </div>
      <div className="message-bubble">{message.content}</div>
    </div>
  );
}
