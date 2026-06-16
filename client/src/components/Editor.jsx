import React, { useEffect, useRef, useState } from 'react';
import MonacoEditor from '@monaco-editor/react';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { MonacoBinding } from 'y-monaco';

const Editor = ({ roomId, username, userColor, language, onCodeChange, rollbackCode, isViewer }) => {
  const editorRef = useRef(null);
  const providerRef = useRef(null);
  const ydocRef = useRef(null);
  const bindingRef = useRef(null);
  const [provider, setProvider] = useState(null);

  // Initialize Y.js and Y-Websocket
  useEffect(() => {
    if (!roomId) return;

    // 1. Create Yjs Document
    const ydoc = new Y.Doc();
    ydocRef.current = ydoc;

    // 2. Initialize WebSocket Provider
    // Points to the server's /yjs websocket upgrade path
    const wsUrl = `ws://localhost:5000/yjs`;
    console.log(`Connecting Yjs to room: ${roomId} via WS: ${wsUrl}`);
    const provider = new WebsocketProvider(wsUrl, roomId, ydoc);
    providerRef.current = provider;
    setProvider(provider);

    // Debugging connection
    provider.on('status', (event) => {
      console.log(`Yjs WS Connection Status: ${event.status}`);
    });

    // Cleanup on unmount
    return () => {
      console.log('Destroying Yjs editor connections...');
      if (bindingRef.current) {
        bindingRef.current.destroy();
        bindingRef.current = null;
      }
      if (providerRef.current) {
        providerRef.current.destroy();
        providerRef.current = null;
      }
      if (ydocRef.current) {
        ydocRef.current.destroy();
        ydocRef.current = null;
      }
    };
  }, [roomId]);

  // Update Yjs Awareness when user details or color change
  useEffect(() => {
    if (!provider || !username) return;

    const color = userColor || '#8a2be2';
    console.log(`Updating local Yjs awareness state for '${username}' with color: ${color}`);
    
    provider.awareness.setLocalStateField('user', {
      name: username,
      color: color
    });
  }, [provider, username, userColor]);

  // Handle Code Rollback / Restore Snapshot
  useEffect(() => {
    if (!ydocRef.current || !rollbackCode) return;

    try {
      console.log('Restoring code snapshot in Yjs...');
      const yText = ydocRef.current.getText('monaco');
      ydocRef.current.transact(() => {
        yText.delete(0, yText.length);
        yText.insert(0, rollbackCode);
      });
    } catch (err) {
      console.error('Failed to rollback code', err);
    }
  }, [rollbackCode]);

  // Bind Yjs document to Monaco Editor instance
  const handleEditorDidMount = (editor, monaco) => {
    editorRef.current = editor;

    if (!ydocRef.current || !providerRef.current) return;

    // Get shared text type
    const yText = ydocRef.current.getText('monaco');

    // Create Monaco binding
    const binding = new MonacoBinding(
      yText,
      editor.getModel(),
      new Set([editor]),
      providerRef.current.awareness
    );
    bindingRef.current = binding;

    // Set up themes
    monaco.editor.defineTheme('codesync-dark', {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: 'comment', foreground: '5c6370', fontStyle: 'italic' },
        { token: 'keyword', foreground: 'c678dd' },
        { token: 'number', foreground: 'd19a66' },
        { token: 'string', foreground: '98c379' },
      ],
      colors: {
        'editor.background': '#161c2d00', // transparent to let App.css background gradients show
        'editor.lineHighlightBackground': '#2c313c33',
        'editorGutter.background': '#0a0e1766',
      }
    });
    monaco.editor.setTheme('codesync-dark');

    // Listen to changes to report back to parent (e.g. for snapshots)
    editor.onDidChangeModelContent(() => {
      if (onCodeChange) {
        onCodeChange(editor.getValue());
      }
    });
  };

  return (
    <div className="editor-pane">
      <MonacoEditor
        height="100%"
        width="100%"
        language={language}
        theme="vs-dark"
        options={{
          fontSize: 14,
          fontFamily: "'Fira Code', monospace",
          minimap: { enabled: true },
          automaticLayout: true,
          cursorBlinking: isViewer ? 'blink' : 'smooth',
          cursorSmoothCaretAnimation: !isViewer,
          readOnly: isViewer,
          domReadOnly: isViewer,
          lineNumbers: 'on',
          scrollBeyondLastLine: false,
          tabSize: 2,
        }}
        onMount={handleEditorDidMount}
      />
    </div>
  );
};

export default Editor;
