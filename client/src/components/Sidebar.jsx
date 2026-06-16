import React, { useState } from 'react';

const languagesList = [
  { value: 'javascript', label: 'JavaScript' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'python', label: 'Python 3' },
  { value: 'cpp', label: 'C++ (GCC)' },
  { value: 'c', label: 'C (GCC)' },
  { value: 'java', label: 'Java (OpenJDK)' },
  { value: 'rust', label: 'Rust' },
  { value: 'go', label: 'Go Lang' },
  { value: 'ruby', label: 'Ruby' },
  { value: 'php', label: 'PHP' }
];

const Sidebar = ({
  roomId,
  viewToken,
  roomName,
  users,
  currentLanguage,
  onLanguageChange,
  compilingStatusMap,
  onLeaveRoom,
  isViewer = false,
  voiceConnected = false,
  onVoiceToggle,
  voiceMuted = false,
  onMuteToggle
}) => {
  const [copyText, setCopyText] = useState('Copy');
  const [copyLinkText, setCopyLinkText] = useState('Copy Link');

  const copyRoomId = async () => {
    try {
      await navigator.clipboard.writeText(roomId);
      setCopyText('Copied!');
      setTimeout(() => setCopyText('Copy'), 2000);
    } catch (err) {
      console.error('Failed to copy ID', err);
    }
  };

  const copyViewLink = async () => {
    try {
      const viewUrl = `${window.location.origin}/view/${viewToken}`;
      await navigator.clipboard.writeText(viewUrl);
      setCopyLinkText('Copied Link!');
      setTimeout(() => setCopyLinkText('Copy Link'), 2000);
    } catch (err) {
      console.error('Failed to copy link', err);
    }
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <h2 className="sidebar-logo">CodeSync</h2>
        
        {isViewer ? (
          <div className="room-info">
            <span style={{ fontSize: '11px', color: 'var(--text-dark)', fontWeight: 600, textTransform: 'uppercase' }}>
              Viewing Workspace:
            </span>
            <div style={{ marginTop: '5px', fontSize: '15px', fontWeight: 600, color: 'var(--secondary)' }}>
              {roomName || 'Collaborative Room'}
            </div>
          </div>
        ) : (
          <>
            <div className="room-info">
              <span style={{ fontSize: '11px', color: 'var(--text-dark)', fontWeight: 600, textTransform: 'uppercase' }}>
                Room: <strong>{roomName || 'Collaborative Room'}</strong>
              </span>
              <div className="room-id-container">
                <span className="room-id-value">{roomId}</span>
                <button onClick={copyRoomId} className="btn-copy">
                  {copyText}
                </button>
              </div>
            </div>

            {viewToken && (
              <div className="room-info" style={{ marginTop: '10px' }}>
                <span style={{ fontSize: '11px', color: 'var(--text-dark)', fontWeight: 600, textTransform: 'uppercase' }}>
                  Read-Only Viewer Link:
                </span>
                <div className="room-id-container">
                  <span className="room-id-value" style={{ fontSize: '11px', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '140px', whiteSpace: 'nowrap' }}>
                    View-Mode Link
                  </span>
                  <button onClick={copyViewLink} className="btn-copy">
                    {copyLinkText}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Language Selection */}
      <div className="sidebar-section">
        <h4>Language</h4>
        <select
          value={currentLanguage}
          onChange={(e) => onLanguageChange(e.target.value)}
          className="lang-select"
          disabled={isViewer}
        >
          {languagesList.map((lang) => (
            <option key={lang.value} value={lang.value}>
              {lang.label}
            </option>
          ))}
        </select>
      </div>

      {/* User Presence */}
      <div className="sidebar-section" style={{ flex: 1 }}>
        <h4>Collaborators ({users.length})</h4>
        <div className="user-list">
          {users.map((u, idx) => {
            const initials = u.username ? u.username.substring(0, 2).toUpperCase() : '??';
            const isCompiling = compilingStatusMap[u.username];
            return (
              <div key={idx} className="user-item" style={{ opacity: u.isViewer ? 0.6 : 1 }}>
                <div
                  className="user-avatar active-avatar"
                  style={{
                    backgroundColor: u.color || 'var(--primary)',
                    color: '#05070a',
                    fontWeight: 'bold',
                    boxShadow: u.isViewer ? 'none' : `0 0 10px ${u.color}80`
                  }}
                >
                  {initials}
                </div>
                <span style={{ fontWeight: 500, color: u.isViewer ? 'var(--text-muted)' : '#fff', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  {u.username} {u.isViewer && '👁️'} {u.inVoice && <span style={{ fontSize: '12px' }} title="In Voice Channel">🎙️</span>}
                </span>
                {isCompiling && <span className="user-compiling">Compiling...</span>}
              </div>
            );
          })}
        </div>
      </div>

      {/* Voice Channel Controls */}
      {!isViewer && (
        <div className="sidebar-section" style={{ marginTop: 'auto', marginBottom: '15px' }}>
          <h4>Voice Connection</h4>
          <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
            <button
              onClick={onVoiceToggle}
              className="btn-secondary"
              style={{
                flex: 1,
                fontSize: '11px',
                padding: '8px 4px',
                borderColor: voiceConnected ? 'var(--success)' : 'var(--card-border)',
                color: voiceConnected ? 'var(--success)' : '#fff',
                justifyContent: 'center',
                gap: '4px'
              }}
            >
              {voiceConnected ? '📞 Connected' : '📞 Join Voice'}
            </button>
            
            {voiceConnected && (
              <button
                onClick={onMuteToggle}
                className="btn-secondary"
                style={{
                  flex: 1,
                  fontSize: '11px',
                  padding: '8px 4px',
                  borderColor: voiceMuted ? 'var(--error)' : 'var(--success)',
                  color: voiceMuted ? 'var(--error)' : 'var(--success)',
                  justifyContent: 'center',
                  gap: '4px'
                }}
              >
                {voiceMuted ? '🔇 Muted' : '🔊 Unmuted'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Controls */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <button onClick={onLeaveRoom} className="btn-secondary" style={{ border: '1px solid rgba(239, 68, 68, 0.4)', color: 'var(--error)' }}>
          {isViewer ? 'Exit View' : 'Leave Room'}
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
