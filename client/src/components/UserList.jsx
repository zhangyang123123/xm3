import React from 'react';

function getAvatarColor(name) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const colors = [
    '#e74c3c', '#e67e22', '#f39c12', '#27ae60', '#16a085',
    '#3498db', '#2980b9', '#9b59b6', '#8e44ad', '#1abc9c',
  ];
  return colors[Math.abs(hash) % colors.length];
}

export default function UserList({ users, selfId }) {
  return (
    <>
      <div className="sidebar-header">
        <span>在线用户</span>
        <span className="count">{users.length}</span>
      </div>
      <div className="user-list">
        {users.map((user) => (
          <div className="user-item" key={user.id}>
            <div
              className="user-avatar"
              style={{ background: getAvatarColor(user.nickname) }}
            >
              {user.nickname.slice(0, 1).toUpperCase()}
            </div>
            <span className={`name ${user.id === selfId ? 'self-tag' : ''}`}>
              {user.nickname}
              {user.id === selfId && ' (我)'}
            </span>
          </div>
        ))}
      </div>
    </>
  );
}
