require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const WebSocket = require('ws');
const { Server } = require('socket.io');
const { setupWSConnection } = require('y-websocket/bin/utils');

const connectDB = require('./config/db');
const authRoutes = require('./routes/auth');
const roomRoutes = require('./routes/room');
const executionRoutes = require('./routes/execution');
const socketHandler = require('./socket/socketHandler');

const app = express();
const server = http.createServer(app);

// Connect to database
connectDB();

// Middlewares
app.use(cors());
app.use(express.json());

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/execution', executionRoutes);

// Base route
app.get('/', (req, res) => {
  res.json({ message: 'CodeSync API is running smoothly' });
});

// Configure Socket.io
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});
socketHandler(io);

// Configure y-websocket for Yjs code sync
const wss = new WebSocket.Server({ noServer: true });

wss.on('connection', (ws, req) => {
  // Strip the '/yjs/' prefix from URL so doc name is just the roomId
  if (req.url.startsWith('/yjs/')) {
    req.url = '/' + req.url.substring(5);
  } else if (req.url.startsWith('/yjs')) {
    req.url = '/' + req.url.substring(4);
  }
  
  // Set up connection
  setupWSConnection(ws, req);
});

// Handle WebSocket upgrades
server.on('upgrade', (request, socket, head) => {
  const pathname = new URL(request.url, `http://${request.headers.host}`).pathname;

  if (pathname.startsWith('/yjs')) {
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  }
  // Socket.io upgrade requests start with /socket.io and are handled automatically
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    success: false,
    message: err.message || 'Server Error'
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
