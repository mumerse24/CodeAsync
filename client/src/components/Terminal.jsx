import React from 'react';

const Terminal = ({ output, loading, executionMeta, onClear }) => {
  const isError = executionMeta && executionMeta.status && executionMeta.status.id > 3 && executionMeta.status.id !== 15; // statuses other than accepted/accepted simulated

  return (
    <div className="terminal-pane">
      <div className="terminal-header">
        <div className="terminal-title">Output Console</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
          {executionMeta && (
            <div style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'flex', gap: '10px' }}>
              <span>Time: <strong>{executionMeta.time ? `${executionMeta.time}s` : 'N/A'}</strong></span>
              <span>Memory: <strong>{executionMeta.memory ? `${(executionMeta.memory / 1024).toFixed(1)}MB` : 'N/A'}</strong></span>
              <span>Status: <strong style={{ color: isError ? 'var(--error)' : 'var(--success)' }}>{executionMeta.status?.description || 'N/A'}</strong></span>
            </div>
          )}
          <button
            onClick={onClear}
            className="btn-copy"
            style={{ padding: '2px 8px', background: 'rgba(255,255,255,0.05)', borderRadius: '4px' }}
          >
            Clear
          </button>
        </div>
      </div>

      <div className={`terminal-body ${isError ? 'error-log' : ''}`}>
        {loading ? (
          <div style={{ color: 'var(--secondary)', animation: 'pulse 1s infinite' }}>
            Compiling and running code...
          </div>
        ) : output ? (
          output
        ) : (
          <div style={{ color: 'var(--text-dark)' }}>
            Console is empty. Click "Run Code" above to see output.
          </div>
        )}
      </div>
    </div>
  );
};

export default Terminal;
