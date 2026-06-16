import React, { useState, useEffect, useRef } from 'react';

const Chat = ({ socket, username, isViewer }) => {
  const [messageText, setMessageText] = useState('');
  const [messages, setMessages] = useState([]);
  const messagesEndRef = useRef(null);

  // Listen for incoming messages
  useEffect(() => {
    if (!socket) return;

    const handleMessage = (message) => {
      setMessages((prev) => [...prev, message]);
    };

    socket.on('receive-message', handleMessage);

    return () => {
      socket.off('receive-message', handleMessage);
    };
  }, [socket]);

  // Auto scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!messageText.trim() || !socket) return;

    // Send via socket.io
    socket.emit('send-message', { text: messageText });
    setMessageText('');
  };

  return (
    <div className="chat-panel">
      <div className="chat-header">
        <h3>Room Chat</h3>
        <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
          {messages.length} messages
        </span>
      </div>

      <div className="chat-messages">
        {messages.length === 0 ? (
          <div style={{ textAlign: 'center', color: 'var(--text-dark)', marginTop: '20px', fontSize: '13px' }}>
            No messages yet. Start chatting!
          </div>
        ) : (
          messages.map((msg, index) => {
            const isSelf = msg.sender === username;
            return (
              <div key={index} className={`chat-msg ${isSelf ? 'self' : ''}`}>
                <span className="chat-msg-sender" style={{ color: msg.color || 'var(--text-muted)' }}>
                  {msg.sender} {isSelf && '(You)'}
                </span>
                <div className="chat-msg-bubble">
                  {msg.text}
                </div>
                <span className="chat-msg-time">{msg.timestamp}</span>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="chat-input-container">
        {isViewer ? (
          <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px', fontStyle: 'italic', padding: '10px 0' }}>
            🔒 Chat is read-only for viewers
          </div>
        ) : (
          <form onSubmit={handleSendMessage} className="chat-form">
            <input
              type="text"
              className="input-field"
              placeholder="Type a message..."
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              style={{ padding: '10px 14px' }}
            />
            <button type="submit" className="btn-primary" style={{ padding: '10px 16px' }}>
              Send
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export default Chat;
