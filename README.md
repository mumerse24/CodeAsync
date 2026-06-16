# CodeSync — Real-Time Collaborative Code Editor 🚀

[![Node.js](https://img.shields.io/badge/Node.js-16+-339933?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![Yjs](https://img.shields.io/badge/Yjs-CRDT-F05032?style=for-the-badge&logo=git&logoColor=white)](https://yjs.dev/)
[![Socket.io](https://img.shields.io/badge/Socket.io-v4-010101?style=for-the-badge&logo=socket.io&logoColor=white)](https://socket.io/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![WebRTC](https://img.shields.io/badge/WebRTC-Audio-333333?style=for-the-badge&logo=webrtc&logoColor=white)](https://webrtc.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](https://opensource.org/licenses/MIT)

CodeSync is a production-ready, high-performance **real-time collaborative code editor** that enables developers to write, run, and discuss code together in real time. Architected with a decoupled frontend-backend model, it leverages Conflict-Free Replicated Data Types (CRDTs) for seamless text synchronization and WebSockets for real-time presence, chat, and WebRTC voice communication.

---

## 📸 System Architecture

CodeSync manages three main layers of communication between the frontend client and the backend server:

```mermaid
graph TD
    subgraph Client [React Frontend (Vite)]
        Monaco[Monaco Editor] <--> YMonaco[y-monaco binding]
        YDoc[Y.js Doc State] <--> YMonaco
        ClientVoice[WebRTC Voice Chat]
        UI[Glassmorphism UI / Chat / Terminal]
    end

    subgraph DualProtocolServer [Node.js + Express WebSocket Server]
        HttpApp[Express REST API]
        WssYjs[y-websocket Server]
        SocketIO[Socket.io Hub]
    end

    subgraph ExternalServices [External Integrations]
        Mongo[(MongoDB)]
        Judge0[Judge0 Code Execution]
    end

    %% Yjs Sync Routing
    YDoc <-->|y-websocket /yjs| WssYjs
    
    %% Socket.io presence, chat, signaling
    UI <-->|Socket.io /socket.io| SocketIO
    ClientVoice <-->|WebRTC Signaling| SocketIO
    
    %% API Requests
    UI -->|HTTP Requests| HttpApp
    HttpApp <-->|Mongoose| Mongo
    HttpApp -->|REST API Calls| Judge0
    
    %% Peer to Peer Voice Link
    ClientVoice <===>|WebRTC P2P Audio Link| ClientVoice
```

---

## 🌟 Key Features

*   **Conflict-Free Real-Time Synchronization**: Backed by **Y.js** (CRDT) and **y-monaco**, enabling multiple developers to edit the same file simultaneously without merge conflicts, cursor jumps, or document desynchronization.
*   **Collaborative Presence & Colored Cursors**: Live cursor tracking and text selections, styled with custom, unique colors assigned to each developer, accompanied by floating username flags.
*   **Real-Time WebRTC Voice Chat**: Built-in peer-to-peer audio channels utilizing **WebRTC** RTCPeerConnections (signaled via Socket.io) with mute/unmute states and dynamic voice room join/leave detection.
*   **Sandboxed Code Execution**: Run code in 10+ programming languages (JavaScript, TypeScript, Python 3, C++, C, Java, Rust, Go, Ruby, PHP) powered by the **Judge0 API**. If Judge0 is offline, a secure Node.js `vm` sandbox runs JS code locally.
*   **Version Snapshots & Restore**: Save named code checkpoints to the MongoDB database and instantly restore previous versions across all participants' screens in real time.
*   **Role-Based Security (Viewer vs. Collaborator)**: Generate read-only tokens for rooms, allowing viewers to see live updates, cursors, and terminal outputs without editor write access, voice chat permissions, or chat privileges.
*   **Premium Dark UI/UX**: Custom styling with a modern glassmorphism aesthetic, smooth micro-animations, color-coded indicators, responsive split-screen layouts, and a dedicated compiler console.

---

## 📂 Project Structure

The project codebase is divided into two main folders, `client` (frontend) and `server` (backend):

```
CodeSync/
├── client/                     # React Single Page Application (Vite-powered)
│   ├── public/                 # Static assets
│   ├── src/
│   │   ├── components/         # Modular React views
│   │   │   ├── Chat.jsx        # Floating text chat panel
│   │   │   ├── Dashboard.jsx   # Create/Join Room menu
│   │   │   ├── Editor.jsx      # Monaco Editor wrapped with Yjs bindings & theme customizer
│   │   │   ├── Login.jsx       # User authentication sign-in
│   │   │   ├── Register.jsx    # User sign-up flow
│   │   │   ├── Sidebar.jsx     # Active user presence panel & audio controls
│   │   │   ├── Terminal.jsx    # Standard Output (stdout/stderr) rendering panel
│   │   │   ├── VoiceChat.jsx   # WebRTC voice handler component (Peer connection & signaling)
│   │   │   └── Workspace.jsx   # Core coordinator layout linking socket, editor, and UI
│   │   ├── context/
│   │   │   └── AuthContext.jsx # JWT React Context provider for global user state
│   │   ├── styles/
│   │   │   ├── App.css         # Glassmorphism widgets, animations, layout rules
│   │   │   └── index.css       # Core typography, dark mode CSS variables
│   │   ├── App.jsx             # SPA router mapping Auth to Dashboard to Workspace
│   │   └── main.jsx            # Application entry point wrapped in AuthProvider
│   ├── index.html              # Main HTML entry template
│   ├── vite.config.js          # Vite plugins & server config
│   └── package.json            # Frontend dependency manifest
│
└── server/                     # Node.js Express REST + WebSocket server
    ├── src/
    │   ├── config/
    │   │   └── db.js           # Mongoose MongoDB connection initializer
    │   ├── controllers/        # REST Route handlers
    │   │   ├── auth.js         # Register, login, and profile fetching
    │   │   ├── execution.js    # Judge0 compilation forwarding & local Node.js vm fallback
    │   │   └── room.js         # Room CRUD and database snapshot management
    │   ├── middleware/
    │   │   └── auth.js         # Mongoose protected routes JWT parsing
    │   ├── models/             # MongoDB Mongoose Schemas
    │   │   ├── Room.js         # Room records, titles, owners, and viewer tokens
    │   │   ├── Snapshot.js     # Saved version control entries (creator, code block, language)
    │   │   └── User.js         # Password-hashed registration schemas (bcryptjs)
    │   ├── routes/             # REST Route mappings
    │   │   ├── auth.js         # Authenticated credentials routes
    │   │   ├── execution.js    # Sandbox script compile execution
    │   │   └── room.js         # Workspaces and checkpoint routes
    │   ├── socket/
    │   │   └── socketHandler.js# Socket.io chat, compile status, WebRTC voice signaling
    │   └── index.js            # Combined HTTP + WS / Yjs entry gateway
    ├── .env                    # System secrets (JWT keys, DB links, RapidAPI tokens)
    └── package.json            # Backend dependency manifest
```

---

## ⚡ Setup & Installation

### Prerequisites
*   **Node.js** (v16.0.0 or higher recommended)
*   **MongoDB** (Local instance running on `mongodb://127.0.0.1:27017/codesync` or a remote MongoDB Atlas URI)

### 1. Backend Server Setup
1.  Navigate to the `server/` directory:
    ```bash
    cd server
    ```
2.  Install all backend packages:
    ```bash
    npm install
    ```
3.  Configure your environment variables. Create a `.env` file in the root of the `server/` folder:
    ```env
    PORT=5000
    MONGODB_URI=mongodb://127.0.0.1:27017/codesync
    JWT_SECRET=replace_this_with_your_secure_random_jwt_key
    
    # Code Execution Settings (Judge0 CE API via RapidAPI)
    # Register on RapidAPI for a free key: https://rapidapi.com/judge0-official/api/judge0-ce
    RAPIDAPI_KEY=your_rapidapi_key_here
    RAPIDAPI_HOST=judge0-ce.p.rapidapi.com
    
    # Optional: If you prefer hosting your own local Judge0 instance via Docker, uncomment and set:
    # JUDGE0_API_URL=http://localhost:2358
    ```
4.  Launch the server in development mode (starts with `nodemon` for auto-reloading):
    ```bash
    npm run dev
    ```

### 2. Frontend Client Setup
1.  Open a new terminal session and navigate to the `client/` directory:
    ```bash
    cd client
    ```
2.  Install dependencies (using peer-deps resolution since we use React 19):
    ```bash
    npm install --legacy-peer-deps
    ```
3.  Start the Vite local server:
    ```bash
    npm run dev
    ```
4.  Open your browser and navigate to `http://localhost:5173`.

---

## 🛠️ Verification & Test Plan

To verify the features of CodeSync, follow this verification flow:

### 1. Real-Time Collaborative Writing
*   Open two separate browser windows (e.g., Google Chrome normal mode and Incognito mode) side-by-side at `http://localhost:5173`.
*   **Sign Up** / **Log In** with two different accounts: `User_A` in Window 1 and `User_B` in Window 2.
*   In Window 1, enter a room name (e.g., "Algorithm Jam") and click **Create Room**.
*   In Window 1, copy the **Room ID** from the sidebar.
*   In Window 2, paste the Room ID and click **Join Room**.
*   Type code in Window 1. Verify that edits appear in Window 2 instantly.
*   Move the text cursor and highlight lines in Window 1. Verify that a colored marker and flag showing `User_A` appears in Window 2.

### 2. WebRTC Voice Chat Verification
*   Ensure both Window 1 and Window 2 have joined the same workspace as collaborators.
*   In the sidebar of Window 1, click **Join Voice**. Give permission to access your microphone if prompted.
*   In the sidebar of Window 2, click **Join Voice**.
*   Verify that audio streams are active. You should be able to hear audio from one window in the other.
*   Toggle the **Mute** button in Window 1. In Window 2, look at the active user list in the sidebar and verify that the mic icon for `User_A` shows a muted status.
*   Click **Leave Voice** or close one window, and check that the other window cleans up its WebRTC stream and removes the audio element.

### 3. Sandboxed Code Execution
*   In the workspace control bar, select **Python 3** or **JavaScript** from the language dropdown in the sidebar.
*   Write code that prints text to standard output, for example:
    *   **Python**: `print("Hello from CodeSync Python Sandbox!")`
    *   **JavaScript**: `console.log("Hello from Javascript VM!");`
*   Click the **Run Code** button.
*   Verify that the bottom compiler terminal displays the correct output.
*   Verify that while code is executing, the other user sees a status banner indicating `"Collaborator is running code..."`.

### 4. Room Snapshots & Restoration
*   Write a block of code in the editor.
*   Click **Save Version** in the workspace control bar.
*   In the pop-up modal, type a version description (e.g., `"Implemented Fibonacci Function"`) and click **Save Snapshot**.
*   Edit the code in the editor, replacing it with new code.
*   Click the **History** button.
*   Click on the snapshot `"Implemented Fibonacci Function"` in the dropdown list.
*   Confirm the prompt to restore. Verify that the editor content rolls back to the snapshot code for both users in the room.

---

## 📡 API Reference & WebSocket Event Guide

### 📂 REST APIs

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Register a new developer profile | No |
| `POST` | `/api/auth/login` | Login and fetch bearer JWT access token | No |
| `GET` | `/api/auth/me` | Fetch active user credentials from header | Yes (JWT) |
| `POST` | `/api/rooms` | Create a new room with collaborator & viewer keys | Yes (JWT) |
| `GET` | `/api/rooms/:roomId` | Fetch metadata and verify roomId exists | Yes (JWT) |
| `GET` | `/api/rooms/view/:viewToken`| Fetch view-only room metadata (viewer gateway) | No |
| `POST` | `/api/rooms/:roomId/snapshots`| Save the current text editor code block as a version | Yes (JWT) |
| `GET` | `/api/rooms/:roomId/snapshots`| Fetch list of all saved version checkpoints | Yes (JWT) |
| `POST` | `/api/execution/run` | Execute code using Judge0 / local VM fallback | Yes (JWT) |

### 🔌 WebSocket Core events (Socket.io)

| Event | Direction | Payload | Description |
| :--- | :--- | :--- | :--- |
| `join-room` | Client ➡️ Server | `{ roomId, username, userId, isViewer }` | Joins a room channel, assigns user theme colors |
| `user-joined` | Server ➡️ Client | `{ username, userId, color, isViewer, message }` | Broadcasts join message to room participants |
| `room-users` | Server ➡️ Client | `Array<{ username, userId, color, isViewer, inVoice }>` | Distributes full list of active users |
| `send-message` | Client ➡️ Server | `{ text }` | Submits a chat text to the room |
| `receive-message`| Server ➡️ Client | `{ text, sender, color, timestamp }` | Distributes room chat bubble to participants |
| `language-change`| Client ➡️ Server | `{ language }` | Changes default compiler language for the room |
| `language-changed`| Server ➡️ Client | `{ language, changedBy }` | Synchronizes language selection across all clients |
| `compiling-status`| Client ➡️ Server | `{ isCompiling }` | Notifies the room that a code run has started/ended |
| `compiling-status-changed`| Server ➡️ Client | `{ username, isCompiling }` | Updates compilation active spinner for user indicators |
| `join-voice` | Client ➡️ Server | *None* | Announces intent to open WebRTC audio stream |
| `leave-voice` | Client ➡️ Server | *None* | Announces intent to disconnect WebRTC audio stream |
| `voice-users-list`| Server ➡️ Client | `Array<{ socketId, username }>` | Sends list of active voice users to a new voice joiner |
| `voice-offer` | Client 🔁 Client | `{ targetSocketId, offer }` | Relays WebRTC Offer via Socket.io signaling server |
| `voice-answer` | Client 🔁 Client | `{ targetSocketId, answer }` | Relays WebRTC Answer via Socket.io signaling server |
| `voice-ice-candidate`| Client 🔁 Client| `{ targetSocketId, candidate }` | Relays WebRTC ICE candidate for peer negotiation |

---

## 📈 Scalability & Production Roadmap

*   **Redis Socket.io Adapter**: To scale horizontal Node server instances behind a load balancer, integrate `@socket.io/redis-adapter` to distribute socket events and WebRTC signals across server nodes.
*   **Dedicated TURN Server**: In local development, Google's public STUN servers resolve ICE candidate paths. For reliable P2P WebRTC audio connections across restricted corporate firewalls (Symmetric NATs), deploy a dedicated **Coturn** TURN server.
*   **Dockerized Judge0 Sandbox**: In a high-traffic production setup, compile code inside a private, sandboxed, rate-limited Judge0 instance hosted in a secured Kubernetes cluster.
*   **Token-based Room Invites**: Implement temporary expiry durations for viewer links and generate one-click invitation links.

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
