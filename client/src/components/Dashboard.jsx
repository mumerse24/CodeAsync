import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';

const Dashboard = ({ onJoinRoom }) => {
  const { user, logout } = useAuth();
  const [roomName, setRoomName] = useState('');
  const [roomIdToJoin, setRoomIdToJoin] = useState('');
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState('');
  const [joinError, setJoinError] = useState('');

  const handleCreateRoom = async (e) => {
    e.preventDefault();
    if (!roomName.trim()) {
      setCreateError('Please enter a room name');
      return;
    }

    try {
      setCreateError('');
      setCreateLoading(true);
      const res = await axios.post('http://localhost:5000/api/rooms', { name: roomName });
      if (res.data.success && res.data.room?.roomId) {
        onJoinRoom(res.data.room.roomId);
      } else {
        setCreateError('Failed to create room');
      }
    } catch (err) {
      setCreateError(err.response?.data?.message || 'Error creating room');
    } finally {
      setCreateLoading(false);
    }
  };

  const handleJoinRoom = async (e) => {
    e.preventDefault();
    const cleanId = roomIdToJoin.trim();
    if (!cleanId) {
      setJoinError('Please enter a Room ID');
      return;
    }

    try {
      setJoinError('');
      // Check if room exists first
      const res = await axios.get(`http://localhost:5000/api/rooms/${cleanId}`);
      if (res.data.success) {
        onJoinRoom(cleanId);
      } else {
        setJoinError('Room not found');
      }
    } catch (err) {
      setJoinError(err.response?.data?.message || 'Room not found or invalid ID');
    }
  };

  return (
    <div className="dashboard-wrapper">
      <header className="dashboard-header animate-fade-in">
        <h1 className="dashboard-logo">CodeSync</h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
          <span style={{ color: 'var(--text-muted)' }}>
            Welcome, <strong>{user?.username}</strong>
          </span>
          <button onClick={logout} className="btn-secondary" style={{ padding: '8px 16px', fontSize: '13px' }}>
            Logout
          </button>
        </div>
      </header>

      <div className="dashboard-cards animate-fade-in" style={{ animationDelay: '0.1s' }}>
        {/* Create Room Card */}
        <div className="dashboard-card glass-panel">
          <h3>Create a Workspace</h3>
          <p>Start a new collaborative session. You will be the creator and can share the Room ID with others.</p>
          
          {createError && <div className="auth-error" style={{ padding: '6px', margin: '10px 0 0' }}>{createError}</div>}
          
          <form onSubmit={handleCreateRoom} style={{ marginTop: '20px' }}>
            <input
              type="text"
              className="input-field"
              placeholder="Workspace Name (e.g. Algo Practice)"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              disabled={createLoading}
              required
            />
            <button type="submit" className="btn-primary" style={{ justifyContent: 'center' }} disabled={createLoading}>
              {createLoading ? 'Creating...' : 'Create Room'}
            </button>
          </form>
        </div>

        {/* Join Room Card */}
        <div className="dashboard-card glass-panel">
          <h3>Join an Existing Room</h3>
          <p>Enter a unique Room ID provided by a collaborator to connect and code together in real-time.</p>
          
          {joinError && <div className="auth-error" style={{ padding: '6px', margin: '10px 0 0' }}>{joinError}</div>}
          
          <form onSubmit={handleJoinRoom} style={{ marginTop: '20px' }}>
            <input
              type="text"
              className="input-field"
              placeholder="Enter Room ID (e.g. a1b2c3d4)"
              value={roomIdToJoin}
              onChange={(e) => setRoomIdToJoin(e.target.value)}
              required
            />
            <button type="submit" className="btn-secondary" style={{ justifyContent: 'center', border: '1px solid var(--primary)', boxShadow: '0 0 10px rgba(138, 43, 226, 0.2)' }}>
              Join Room
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
