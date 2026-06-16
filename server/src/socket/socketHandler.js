// Premium cursor/avatar colors for users
const USER_COLORS = [
  '#e06c75', // Coral Red
  '#98c379', // Sage Green
  '#d19a66', // Warm Orange
  '#61afef', // Sky Blue
  '#c678dd', // Neon Purple
  '#56b6c2', // Cyan/Teal
  '#ffcb6b', // Yellow
  '#f07178'  // Pink
];

// In-memory store of active socket sessions: socket.id -> { roomId, username, userId, color, isViewer, inVoice }
const socketUsers = new Map();

const socketHandler = (io) => {
  io.on('connection', (socket) => {
    console.log(`Socket connected: ${socket.id}`);

    // User joins a room
    socket.on('join-room', ({ roomId, username, userId, isViewer }) => {
      if (!roomId || !username) return;

      // Join the socket room
      socket.join(roomId);

      // Assign a color based on current number of users in room
      const roomClients = io.sockets.adapter.rooms.get(roomId);
      const userCount = roomClients ? roomClients.size - 1 : 0;
      const color = USER_COLORS[userCount % USER_COLORS.length];

      // Save user details
      socketUsers.set(socket.id, { roomId, username, userId, color, isViewer: !!isViewer, inVoice: false });

      // Notify others in room
      socket.to(roomId).emit('user-joined', {
        username,
        userId,
        color,
        isViewer: !!isViewer,
        message: `${username} joined the room as a ${isViewer ? 'viewer' : 'collaborator'}`
      });

      // Send the current list of active users to everyone in the room
      sendRoomUsersUpdate(io, roomId);
      console.log(`User '${username}' joined room: ${roomId} (isViewer: ${!!isViewer})`);
    });

    // --- WebRTC Voice Chat Events ---

    // User joins the voice channel
    socket.on('join-voice', () => {
      const user = socketUsers.get(socket.id);
      if (!user || user.isViewer) return; // Viewers can't join voice

      user.inVoice = true;
      socketUsers.set(socket.id, user);

      console.log(`User '${user.username}' (${socket.id}) joined voice in room: ${user.roomId}`);

      // Broadcast to other sockets in the room that this user joined voice
      socket.to(user.roomId).emit('user-joined-voice', {
        socketId: socket.id,
        username: user.username
      });

      // Send list of users currently in voice to the newly joined user
      const voiceUsers = [];
      const clients = io.sockets.adapter.rooms.get(user.roomId);
      if (clients) {
        for (const socketId of clients) {
          if (socketId !== socket.id) {
            const otherUser = socketUsers.get(socketId);
            if (otherUser && otherUser.inVoice) {
              voiceUsers.push({
                socketId,
                username: otherUser.username
              });
            }
          }
        }
      }
      socket.emit('voice-users-list', voiceUsers);
    });

    // User leaves the voice channel
    socket.on('leave-voice', () => {
      const user = socketUsers.get(socket.id);
      if (user && user.inVoice) {
        user.inVoice = false;
        socketUsers.set(socket.id, user);

        console.log(`User '${user.username}' (${socket.id}) left voice in room: ${user.roomId}`);
        socket.to(user.roomId).emit('user-left-voice', {
          socketId: socket.id,
          username: user.username
        });
      }
    });

    // Signaling: Forward offer to specific peer
    socket.on('voice-offer', ({ targetSocketId, offer }) => {
      const user = socketUsers.get(socket.id);
      if (!user) return;
      
      console.log(`Forwarding offer from ${user.username} (${socket.id}) to target socket: ${targetSocketId}`);
      io.to(targetSocketId).emit('voice-offer', {
        senderSocketId: socket.id,
        offer
      });
    });

    // Signaling: Forward answer to specific peer
    socket.on('voice-answer', ({ targetSocketId, answer }) => {
      const user = socketUsers.get(socket.id);
      if (!user) return;

      console.log(`Forwarding answer from ${user.username} (${socket.id}) to target socket: ${targetSocketId}`);
      io.to(targetSocketId).emit('voice-answer', {
        senderSocketId: socket.id,
        answer
      });
    });

    // Signaling: Forward ICE candidate to specific peer
    socket.on('voice-ice-candidate', ({ targetSocketId, candidate }) => {
      io.to(targetSocketId).emit('voice-ice-candidate', {
        senderSocketId: socket.id,
        candidate
      });
    });

    // --- End WebRTC Voice Chat Events ---

    // Chat Message sent
    socket.on('send-message', ({ text }) => {
      const user = socketUsers.get(socket.id);
      if (!user || user.isViewer) return; // Prevent viewers from chatting

      const { roomId, username, color } = user;
      
      const chatMsg = {
        text,
        sender: username,
        color,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      io.to(roomId).emit('receive-message', chatMsg);
    });

    // Language changed in editor
    socket.on('language-change', ({ language }) => {
      const user = socketUsers.get(socket.id);
      if (!user || user.isViewer) return; // Prevent viewers from changing language

      const { roomId, username } = user;
      
      // Broadcast language change to other users
      socket.to(roomId).emit('language-changed', {
        language,
        changedBy: username
      });
      console.log(`Room '${roomId}' language changed to '${language}' by ${username}`);
    });

    // User starts compiling code
    socket.on('compiling-status', ({ isCompiling }) => {
      const user = socketUsers.get(socket.id);
      if (!user || user.isViewer) return; // Prevent viewers from running code
      socket.to(user.roomId).emit('compiling-status-changed', {
        username: user.username,
        isCompiling
      });
    });

    // User disconnects
    socket.on('disconnect', () => {
      const user = socketUsers.get(socket.id);
      if (user) {
        const { roomId, username, userId, inVoice } = user;
        
        // Remove from list
        socketUsers.delete(socket.id);

        // Notify voice peers if they were in voice
        if (inVoice) {
          socket.to(roomId).emit('user-left-voice', {
            socketId: socket.id,
            username
          });
        }

        // Notify others
        socket.to(roomId).emit('user-left', {
          username,
          userId,
          message: `${username} left the room`
        });

        // Update user list for the room
        sendRoomUsersUpdate(io, roomId);
        console.log(`User '${username}' disconnected from room: ${roomId}`);
      }
    });
  });
};

// Helper function to broadcast updated user list
const sendRoomUsersUpdate = (io, roomId) => {
  const usersInRoom = [];
  
  // Find all active sockets in the room
  const clients = io.sockets.adapter.rooms.get(roomId);
  if (clients) {
    for (const socketId of clients) {
      const user = socketUsers.get(socketId);
      if (user) {
        usersInRoom.push({
          username: user.username,
          userId: user.userId,
          color: user.color,
          isViewer: !!user.isViewer,
          inVoice: !!user.inVoice
        });
      }
    }
  }

  io.to(roomId).emit('room-users', usersInRoom);
};

module.exports = socketHandler;
