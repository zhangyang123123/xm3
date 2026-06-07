import React, { useEffect, useRef } from 'react';
import MessageItem from './MessageItem.jsx';

export default function MessageList({ messages, selfId }) {
  const listRef = useRef(null);
  const prevCountRef = useRef(messages.length);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const isNearBottom =
      el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    if (isNearBottom || messages.length > prevCountRef.current + 5) {
      el.scrollTop = el.scrollHeight;
    }
    prevCountRef.current = messages.length;
  }, [messages]);

  return (
    <div className="message-list" ref={listRef}>
      {messages.map((msg) => (
        <MessageItem key={msg.id} message={msg} selfId={selfId} />
      ))}
    </div>
  );
}
