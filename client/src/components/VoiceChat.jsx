import React, { useEffect, useRef } from 'react';

const VoiceChat = ({ socket, voiceConnected, isMuted }) => {
  const localStreamRef = useRef(null);
  const pcsRef = useRef({}); // socketId -> RTCPeerConnection

  // Helper to play remote stream
  const playRemoteAudio = (socketId, stream) => {
    console.log(`Playing remote audio for socket: ${socketId}`);
    let audioEl = document.getElementById(`audio-peer-${socketId}`);
    if (!audioEl) {
      audioEl = document.createElement('audio');
      audioEl.id = `audio-peer-${socketId}`;
      audioEl.autoplay = true;
      document.body.appendChild(audioEl);
    }
    audioEl.srcObject = stream;
  };

  // Helper to stop remote stream
  const stopRemoteAudio = (socketId) => {
    console.log(`Stopping remote audio for socket: ${socketId}`);
    const audioEl = document.getElementById(`audio-peer-${socketId}`);
    if (audioEl) {
      audioEl.srcObject = null;
      audioEl.remove();
    }
  };

  // Helper to clean up all peer connections
  const cleanUpAllConnections = () => {
    console.log('Cleaning up all WebRTC connections...');
    
    // Stop local stream tracks
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => track.stop());
      localStreamRef.current = null;
    }

    // Close and delete all RTCPeerConnections
    Object.keys(pcsRef.current).forEach(socketId => {
      if (pcsRef.current[socketId]) {
        pcsRef.current[socketId].close();
      }
      stopRemoteAudio(socketId);
    });
    pcsRef.current = {};
  };

  // Create Peer Connection Helper
  const createPeerConnection = (socketId, isInitiator) => {
    console.log(`Creating RTCPeerConnection for socket: ${socketId} (isInitiator: ${isInitiator})`);
    
    const pc = new RTCPeerConnection({
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
      ]
    });

    // Handle ICE Candidates
    pc.onicecandidate = (event) => {
      if (event.candidate && socket) {
        socket.emit('voice-ice-candidate', {
          targetSocketId: socketId,
          candidate: event.candidate
        });
      }
    };

    // Handle Remote Stream Track
    pc.ontrack = (event) => {
      console.log(`Received remote track from socket: ${socketId}`);
      if (event.streams && event.streams[0]) {
        playRemoteAudio(socketId, event.streams[0]);
      }
    };

    // Add local tracks to peer connection
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => {
        pc.addTrack(track, localStreamRef.current);
      });
    }

    pcsRef.current[socketId] = pc;
    return pc;
  };

  // WebRTC Handshake coordination
  useEffect(() => {
    if (!socket || !voiceConnected) return;

    // 1. Listen for new voice joiner (we are existing voice user -> we act as receiver of offers)
    socket.on('user-joined-voice', async ({ socketId, username }) => {
      console.log(`Peer '${username}' (${socketId}) joined voice. Waiting for offer...`);
    });

    // 2. Listen for voice user leaving
    socket.on('user-left-voice', ({ socketId, username }) => {
      console.log(`Peer '${username}' (${socketId}) left voice. Cleaning up connection...`);
      if (pcsRef.current[socketId]) {
        pcsRef.current[socketId].close();
        delete pcsRef.current[socketId];
      }
      stopRemoteAudio(socketId);
    });

    // 3. Receive Voice Offer (we act as answerer)
    socket.on('voice-offer', async ({ senderSocketId, offer }) => {
      console.log(`Received WebRTC offer from sender: ${senderSocketId}`);
      try {
        let pc = pcsRef.current[senderSocketId];
        if (!pc) {
          pc = createPeerConnection(senderSocketId, false);
        }

        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);

        socket.emit('voice-answer', {
          targetSocketId: senderSocketId,
          answer
        });
      } catch (err) {
        console.error('Error handling WebRTC offer', err);
      }
    });

    // 4. Receive Voice Answer (we act as initiator)
    socket.on('voice-answer', async ({ senderSocketId, answer }) => {
      console.log(`Received WebRTC answer from sender: ${senderSocketId}`);
      try {
        const pc = pcsRef.current[senderSocketId];
        if (pc) {
          await pc.setRemoteDescription(new RTCSessionDescription(answer));
        }
      } catch (err) {
        console.error('Error handling WebRTC answer', err);
      }
    });

    // 5. Receive ICE Candidate
    socket.on('voice-ice-candidate', async ({ senderSocketId, candidate }) => {
      try {
        const pc = pcsRef.current[senderSocketId];
        if (pc) {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        }
      } catch (err) {
        console.error('Error adding WebRTC ICE candidate', err);
      }
    });

    return () => {
      socket.off('user-joined-voice');
      socket.off('user-left-voice');
      socket.off('voice-offer');
      socket.off('voice-answer');
      socket.off('voice-ice-candidate');
    };
  }, [socket, voiceConnected]);

  // Main voice activation hook
  useEffect(() => {
    const activateVoice = async () => {
      if (!socket) return;

      if (voiceConnected) {
        console.log('Voice toggled ON. Capturing local audio stream...');
        try {
          // Request mic stream
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          localStreamRef.current = stream;
          
          // Apply initial mute state
          stream.getAudioTracks().forEach(track => {
            track.enabled = !isMuted;
          });

          // Join voice channel
          socket.emit('join-voice');

          // Listen for voice users list (we act as initiator to connect to existing users)
          socket.once('voice-users-list', async (voiceUsers) => {
            console.log('Received active voice users list:', voiceUsers);
            for (const peer of voiceUsers) {
              try {
                const pc = createPeerConnection(peer.socketId, true);
                const offer = await pc.createOffer();
                await pc.setLocalDescription(offer);

                socket.emit('voice-offer', {
                  targetSocketId: peer.socketId,
                  offer
                });
              } catch (err) {
                console.error(`Error connecting to voice peer ${peer.username}`, err);
              }
            }
          });
        } catch (err) {
          console.error('Failed to get user microphone permission', err);
          alert('Could not access microphone. Please ensure microphone permissions are enabled.');
          cleanUpAllConnections();
        }
      } else {
        console.log('Voice toggled OFF. Leaving voice...');
        socket.emit('leave-voice');
        cleanUpAllConnections();
      }
    };

    activateVoice();

    return () => {
      cleanUpAllConnections();
    };
  }, [voiceConnected, socket]);

  // Handle local mute triggers dynamically
  useEffect(() => {
    if (localStreamRef.current) {
      console.log(`Setting local stream audio track status (enabled: ${!isMuted})`);
      localStreamRef.current.getAudioTracks().forEach(track => {
        track.enabled = !isMuted;
      });
    }
  }, [isMuted]);

  return null; // Renderless component
};

export default VoiceChat;
