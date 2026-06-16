import React, { useState, useEffect } from 'react';
import { useAuth } from './context/AuthContext';
import Login from './components/Login';
import Register from './components/Register';
import Dashboard from './components/Dashboard';
import Workspace from './components/Workspace';
import './styles/App.css';

function App() {
  const { token, user, loading } = useAuth();
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'register'
  const [activeRoomId, setActiveRoomId] = useState(null);

  // Read-only share link routing states
  const [viewToken, setViewToken] = useState(null);
  const [guestName, setGuestName] = useState('');
  const [guestUser, setGuestUser] = useState(null);
  const [guestNameError, setGuestNameError] = useState('');

  // Check URL pathname for /view/:token
  useEffect(() => {
    const path = window.location.pathname;
    if (path.startsWith('/view/')) {
      const token = path.substring(6);
      if (token) {
        setViewToken(token);
      }
    }
  }, []);

  // Handle guest submission
  const handleGuestSubmit = (e) => {
    e.preventDefault();
    const cleanName = guestName.trim();
    if (!cleanName) {
      setGuestNameError('Please enter a nickname');
      return;
    }
    if (cleanName.length < 3) {
      setGuestNameError('Nickname must be at least 3 characters');
      return;
    }
    setGuestUser({
      _id: 'guest-' + Math.random().toString(36).substr(2, 9),
      username: cleanName + ' (Viewer)'
    });
  };

  if (loading) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        height: '100vh',
        gap: '15px',
        color: 'var(--text-muted)'
      }}>
        <div style={{
          width: '40px',
          height: '40px',
          border: '3px solid var(--card-border)',
          borderTopColor: 'var(--primary)',
          borderRadius: '50%',
          animation: 'pulse 1s infinite'
        }}></div>
        <span>Initializing CodeSync...</span>
      </div>
    );
  }

  // A. View-Only Mode Routing
  if (viewToken) {
    // If not logged in and guest details not entered, show Nickname prompt
    if (!token && !guestUser) {
      return (
        <div className="auth-wrapper">
          <div className="auth-card glass-panel glass-panel-glow">
            <h2 className="auth-title">Watch Live Code</h2>
            <p className="auth-subtitle">Enter a display name to watch this collaborative session</p>

            {guestNameError && <div className="auth-error">{guestNameError}</div>}

            <form onSubmit={handleGuestSubmit}>
              <div className="auth-form-group">
                <label htmlFor="nickname">Your Nickname</label>
                <input
                  id="nickname"
                  type="text"
                  className="input-field"
                  placeholder="e.g. Observer1"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  autoFocus
                  required
                />
              </div>
              <button type="submit" className="btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
                Join Stream
              </button>
            </form>
            <p className="auth-switch">
              Or <span onClick={() => window.location.pathname = '/'}>Log in to edit</span>
            </p>
          </div>
        </div>
      );
    }

    // Load read-only workspace (using guestUser if not authenticated, otherwise real user)
    return (
      <Workspace
        viewToken={viewToken}
        isViewer={true}
        guestUser={guestUser || user}
        onLeave={() => window.location.pathname = '/'}
      />
    );
  }

  // B. Normal Workspace / Dashboard routing
  // 1. Not Authenticated: Show Login / Register
  if (!token) {
    return authMode === 'login' ? (
      <Login onSwitchAuth={() => setAuthMode('register')} />
    ) : (
      <Register onSwitchAuth={() => setAuthMode('login')} />
    );
  }

  // 2. Authenticated but not in a room: Show Dashboard
  if (!activeRoomId) {
    return (
      <Dashboard onJoinRoom={(roomId) => setActiveRoomId(roomId)} />
    );
  }

  // 3. Authenticated & inside room: Show Collaborative Workspace
  return (
    <Workspace
      roomId={activeRoomId}
      onLeave={() => setActiveRoomId(null)}
    />
  );
}

export default App;
