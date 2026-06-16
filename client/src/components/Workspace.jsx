import React, { useState, useEffect, useRef } from 'react';
import io from 'socket.io-client';
import axios from 'axios';
import Sidebar from './Sidebar';
import Editor from './Editor';
import Terminal from './Terminal';
import Chat from './Chat';
import VoiceChat from './VoiceChat';

const Workspace = ({ roomId, viewToken, isViewer = false, guestUser = null, onLeave }) => {
  // Current user details
  const [user, setUser] = useState(guestUser);
  const [roomName, setRoomName] = useState('');
  const [usersList, setUsersList] = useState([]);
  
  // Real-time connections
  const [socket, setSocket] = useState(null);
  const [userColor, setUserColor] = useState('');
  
  // The actual Room ID for WebSocket/Yjs connection (resolved via viewToken for viewers)
  const [actualRoomId, setActualRoomId] = useState(isViewer ? null : roomId);
  const [resolvedViewToken, setResolvedViewToken] = useState(viewToken || '');

  // Editor States
  const [language, setLanguage] = useState('javascript');
  const [currentCode, setCurrentCode] = useState('');
  const [rollbackCode, setRollbackCode] = useState('');

  // UI Panels
  const [isChatOpen, setIsChatOpen] = useState(true);
  const [showHistory, setShowHistory] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [snapshotName, setSnapshotName] = useState('');
  const [snapshots, setSnapshots] = useState([]);

  // Terminal & Compilation States
  const [terminalOutput, setTerminalOutput] = useState('');
  const [compiling, setCompiling] = useState(false);
  const [compilingStatusMap, setCompilingStatusMap] = useState({});
  const [executionMeta, setExecutionMeta] = useState(null);

  // Voice Chat States
  const [voiceConnected, setVoiceConnected] = useState(false);
  const [voiceMuted, setVoiceMuted] = useState(false);

  // Load User Profile if not a guest
  useEffect(() => {
    if (guestUser) {
      setUser(guestUser);
      return;
    }
    const loadUser = async () => {
      try {
        const userRes = await axios.get('http://localhost:5000/api/auth/me');
        setUser(userRes.data);
      } catch (err) {
        console.error('Failed to load user profile', err);
        onLeave();
      }
    };
    loadUser();
  }, [guestUser]);

  // Load Room Metadata (using viewToken or roomId)
  useEffect(() => {
    const fetchRoomDetails = async () => {
      try {
        const url = isViewer
          ? `http://localhost:5000/api/rooms/view/${viewToken}`
          : `http://localhost:5000/api/rooms/${roomId}`;
        
        console.log(`Fetching room details from: ${url}`);
        const roomRes = await axios.get(url);
        
        if (roomRes.data.success) {
          setRoomName(roomRes.data.room.name);
          setLanguage(roomRes.data.room.language || 'javascript');
          setActualRoomId(roomRes.data.room.roomId);
          if (roomRes.data.room.viewToken) {
            setResolvedViewToken(roomRes.data.room.viewToken);
          }
        }
      } catch (err) {
        console.error('Failed to load workspace requirements', err);
        onLeave();
      }
    };
    fetchRoomDetails();
  }, [roomId, viewToken, isViewer]);

  // Socket.io Connection & Event Listeners
  useEffect(() => {
    if (!user || !actualRoomId) return;

    // Connect to backend socket server
    const socketConn = io('http://localhost:5000');
    setSocket(socketConn);

    // Join room (passing isViewer flag)
    socketConn.emit('join-room', {
      roomId: actualRoomId,
      username: user.username,
      userId: user._id,
      isViewer
    });

    // Listeners
    socketConn.on('room-users', (users) => {
      setUsersList(users);
      // Find our own assigned color
      const selfUser = users.find(u => u.username === user.username);
      if (selfUser) {
        setUserColor(selfUser.color);
      }
    });

    socketConn.on('language-changed', ({ language: newLang, changedBy }) => {
      setLanguage(newLang);
      setTerminalOutput(prev => prev + `[System] Language updated to ${newLang} by ${changedBy}\n`);
    });

    socketConn.on('compiling-status-changed', ({ username, isCompiling }) => {
      setCompilingStatusMap(prev => ({
        ...prev,
        [username]: isCompiling
      }));
    });

    socketConn.on('user-joined', ({ message, color }) => {
      setTerminalOutput(prev => prev + `[System] ${message}\n`);
    });

    socketConn.on('user-left', ({ message }) => {
      setTerminalOutput(prev => prev + `[System] ${message}\n`);
    });

    return () => {
      console.log('Disconnecting from workspace socket...');
      socketConn.disconnect();
    };
  }, [user, actualRoomId, isViewer]);

  // Load Room Snapshots / Version History (only for editors)
  const fetchSnapshots = async () => {
    if (isViewer) return;
    try {
      const res = await axios.get(`http://localhost:5000/api/rooms/${actualRoomId}/snapshots`);
      if (res.data.success) {
        setSnapshots(res.data.snapshots);
      }
    } catch (err) {
      console.error('Failed to load snapshots', err);
    }
  };

  useEffect(() => {
    if (showHistory && actualRoomId && !isViewer) {
      fetchSnapshots();
    }
  }, [showHistory, actualRoomId, isViewer]);

  // Handle language switch
  const handleLanguageChange = (newLang) => {
    if (isViewer) return; // Prevent viewers
    setLanguage(newLang);
    if (socket) {
      socket.emit('language-change', { language: newLang });
    }
  };

  // Code compilation handler (Judge0 API via backend)
  const handleRunCode = async () => {
    if (compiling || isViewer) return;

    try {
      setCompiling(true);
      setTerminalOutput('');
      setExecutionMeta(null);

      // Broadcast compiling status
      if (socket) {
        socket.emit('compiling-status', { isCompiling: true });
      }

      const res = await axios.post('http://localhost:5000/api/execution/run', {
        code: currentCode,
        language
      });

      if (res.data.success) {
        setTerminalOutput(res.data.output);
        setExecutionMeta({
          status: res.data.status,
          time: res.data.time,
          memory: res.data.memory
        });
      } else {
        setTerminalOutput(`Error: ${res.data.message || 'Execution failed'}`);
      }
    } catch (err) {
      setTerminalOutput(`Execution Network Error: ${err.message}`);
    } finally {
      setCompiling(false);
      if (socket) {
        socket.emit('compiling-status', { isCompiling: false });
      }
    }
  };

  // Snapshot manual save
  const handleSaveSnapshot = async (e) => {
    e.preventDefault();
    if (!snapshotName.trim() || isViewer) return;

    try {
      const res = await axios.post(`http://localhost:5000/api/rooms/${actualRoomId}/snapshots`, {
        code: currentCode,
        language,
        versionName: snapshotName
      });

      if (res.data.success) {
        setSnapshotName('');
        setShowSaveModal(false);
        setTerminalOutput(prev => prev + `[System] Saved version: "${res.data.snapshot.versionName}" successfully.\n`);
        fetchSnapshots();
      }
    } catch (err) {
      alert(`Failed to save snapshot: ${err.message}`);
    }
  };

  // Restore snapshot code
  const handleRestoreSnapshot = (snapshot) => {
    if (isViewer) return;
    if (window.confirm(`Are you sure you want to restore "${snapshot.versionName}"? This will overwrite the current code buffer for everyone.`)) {
      setRollbackCode(snapshot.code);
      setLanguage(snapshot.language);
      if (socket) {
        socket.emit('language-change', { language: snapshot.language });
      }
      setShowHistory(false);
      setTerminalOutput(prev => prev + `[System] Rolled back code to version: "${snapshot.versionName}"\n`);
      // Reset trigger
      setTimeout(() => setRollbackCode(''), 500);
    }
  };

  if (!user || !actualRoomId) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', color: 'var(--text-muted)' }}>
        Loading Workspace...
      </div>
    );
  }

  return (
    <div className={`workspace ${isChatOpen ? '' : 'chat-closed'}`}>
      {/* Left panel: Sidebar */}
      <Sidebar
        roomId={actualRoomId}
        viewToken={resolvedViewToken}
        roomName={roomName}
        users={usersList}
        currentLanguage={language}
        onLanguageChange={handleLanguageChange}
        compilingStatusMap={compilingStatusMap}
        onLeaveRoom={onLeave}
        isViewer={isViewer}
        voiceConnected={voiceConnected}
        onVoiceToggle={() => setVoiceConnected(!voiceConnected)}
        voiceMuted={voiceMuted}
        onMuteToggle={() => setVoiceMuted(!voiceMuted)}
      />

      {/* Center panel: Editor & Output */}
      <div className="editor-container">
        {/* Workspace bar */}
        <div className="control-bar">
          <div className="control-left">
            <h3 style={{ fontSize: '15px', color: '#fff' }}>{roomName}</h3>
            {isViewer && (
              <span className="glass-panel" style={{ fontSize: '12px', color: 'var(--secondary)', padding: '4px 8px', border: '1px solid var(--secondary)' }}>
                👁️ View-Only Mode
              </span>
            )}
            {Object.keys(compilingStatusMap).some(k => compilingStatusMap[k]) && (
              <span style={{ fontSize: '12px', color: 'var(--secondary)', animation: 'pulse 1.5s infinite' }}>
                Collaborator is running code...
              </span>
            )}
          </div>
          <div className="control-right">
            {!isViewer && (
              <>
                <button onClick={handleRunCode} className="btn-primary" style={{ padding: '8px 18px', fontSize: '13px' }} disabled={compiling}>
                  {compiling ? 'Running...' : 'Run Code'}
                </button>
                <button onClick={() => setShowSaveModal(true)} className="btn-secondary" style={{ padding: '8px 16px', fontSize: '13px' }}>
                  Save Version
                </button>
                
                {/* Version dropdown button */}
                <div style={{ position: 'relative' }}>
                  <button
                    onClick={() => setShowHistory(!showHistory)}
                    className="btn-secondary"
                    style={{ padding: '8px 16px', fontSize: '13px', borderColor: showHistory ? 'var(--primary)' : 'var(--card-border)' }}
                  >
                    History
                  </button>
                  {showHistory && (
                    <div className="history-dropdown">
                      <div style={{ padding: '10px 15px', borderBottom: '1px solid var(--card-border)', fontWeight: 600, fontSize: '12px', color: 'var(--text-muted)' }}>
                        Saved Snapshots
                      </div>
                      {snapshots.length === 0 ? (
                        <div style={{ padding: '15px', textAlign: 'center', fontSize: '12px', color: 'var(--text-dark)' }}>
                          No saved versions yet.
                        </div>
                      ) : (
                        snapshots.map((snap) => (
                          <div key={snap._id} className="history-item" onClick={() => handleRestoreSnapshot(snap)}>
                            <div className="history-item-title">{snap.versionName}</div>
                            <div className="history-item-meta">
                              <span>By {snap.savedBy}</span>
                              <span>{new Date(snap.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </>
            )}

            <button
              onClick={() => setIsChatOpen(!isChatOpen)}
              className="btn-secondary"
              style={{ padding: '8px 16px', fontSize: '13px', border: isChatOpen ? '1px solid var(--secondary)' : '1px solid var(--card-border)' }}
            >
              {isChatOpen ? 'Close Chat' : 'Open Chat'}
            </button>
          </div>
        </div>

        {/* Monaco Editor */}
        <Editor
          roomId={actualRoomId}
          username={user.username}
          userColor={userColor}
          language={language}
          onCodeChange={setCurrentCode}
          rollbackCode={rollbackCode}
          isViewer={isViewer}
        />

        {/* Output Console panel */}
        <Terminal
          output={terminalOutput}
          loading={compiling}
          executionMeta={executionMeta}
          onClear={() => setTerminalOutput('')}
        />
      </div>

      {/* Right panel: Chat */}
      {isChatOpen && (
        <Chat
          socket={socket}
          username={user.username}
          isViewer={isViewer}
        />
      )}

      {/* Save Snapshot Modal */}
      {showSaveModal && !isViewer && (
        <div className="modal-overlay">
          <div className="modal-content glass-panel glass-panel-glow">
            <div className="modal-header">
              <h3>Save Code Version</h3>
            </div>
            <form onSubmit={handleSaveSnapshot}>
              <input
                type="text"
                className="input-field"
                placeholder="Version description (e.g. Added bubble sort)"
                value={snapshotName}
                onChange={(e) => setSnapshotName(e.target.value)}
                required
                autoFocus
              />
              <div className="modal-footer">
                <button type="button" onClick={() => setShowSaveModal(false)} className="btn-secondary" style={{ padding: '8px 16px' }}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary" style={{ padding: '8px 16px' }}>
                  Save Snapshot
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Voice Chat Component */}
      <VoiceChat
        socket={socket}
        voiceConnected={voiceConnected}
        isMuted={voiceMuted}
      />
    </div>
  );
};

export default Workspace;
