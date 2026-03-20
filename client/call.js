// ─── WebRTC Call Manager ───────────────────────────────────────────────────
'use strict';

const CallManager = {
  localStream: null,
  peerConnections: {}, // mapping socketId -> RTCPeerConnection
  currentCallRoom: null, // The active chat ID for the call
  isCallActive: false,
  isVideo: true,
  
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' }
    ]
  },

  init: function() {
    this.createUI();
    this.attachEvents();
  },

  createUI: function() {
    // Inject Call UI overlays if they don't exist
    if (!document.getElementById('incomingCallOverlay')) {
      const incomingHtml = `
        <div id="incomingCallOverlay" class="hidden" style="position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.8);z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;color:white;">
          <div id="incomingCallAvatar" style="width:100px;height:100px;border-radius:50%;background:#555;display:flex;align-items:center;justify-content:center;font-size:40px;margin-bottom:20px;"></div>
          <h2 id="incomingCallName">Name</h2>
          <p id="incomingCallType" style="margin-bottom:30px;opacity:0.8;">Incoming Video Call...</p>
          <div style="display:flex;gap:30px;">
            <button id="acceptCallBtn" style="background:#25D366;border:none;border-radius:50%;width:60px;height:60px;color:white;cursor:pointer;font-size:24px;">📞</button>
            <button id="rejectCallBtn" style="background:#ff3b30;border:none;border-radius:50%;width:60px;height:60px;color:white;cursor:pointer;font-size:24px;">❌</button>
          </div>
        </div>
      `;
      document.body.insertAdjacentHTML('beforeend', incomingHtml);
    }

    if (!document.getElementById('activeCallOverlay')) {
      const activeHtml = `
        <div id="activeCallOverlay" class="hidden" style="position:fixed;top:0;left:0;right:0;bottom:0;background:#111;z-index:9998;display:flex;flex-direction:column;">
          <div id="remoteVideosContainer" style="flex:1;display:flex;flex-wrap:wrap;justify-content:center;align-items:center;padding:10px;gap:10px;">
             <!-- Remote videos go here -->
          </div>
          <div style="position:absolute;bottom:100px;right:20px;width:120px;height:160px;border-radius:12px;overflow:hidden;background:#222;border:2px solid #555;">
             <video id="localVideo" autoplay muted playsinline style="width:100%;height:100%;object-fit:cover;"></video>
          </div>
          <div style="height:80px;background:rgba(0,0,0,0.5);display:flex;align-items:center;justify-content:center;gap:30px;padding:0 20px;">
            <button id="toggleMicBtn" class="call-control-btn">🎙️</button>
            <button id="toggleVideoBtn" class="call-control-btn">📹</button>
            <button id="endCallBtn" style="background:#ff3b30;border:none;border-radius:50%;width:50px;height:50px;color:white;cursor:pointer;font-size:20px;">❌</button>
          </div>
        </div>
      `;
      document.body.insertAdjacentHTML('beforeend', activeHtml);
      
      const style = document.createElement('style');
      style.innerHTML = `
        .call-control-btn { background:#333; border:none; border-radius:50%; width:50px; height:50px; color:white; cursor:pointer; font-size:20px; }
        .call-control-btn.disabled { background:#555; opacity:0.6; }
        .remote-video { width: 100%; max-width: 600px; height: auto; border-radius: 12px; object-fit: cover; background:#000; }
      `;
      document.head.appendChild(style);
    }
  },

  attachEvents: function() {
    document.getElementById('acceptCallBtn').addEventListener('click', () => this.acceptCall());
    document.getElementById('rejectCallBtn').addEventListener('click', () => this.rejectCall());
    document.getElementById('endCallBtn').addEventListener('click', () => this.endCall());
    document.getElementById('toggleMicBtn').addEventListener('click', () => this.toggleMic());
    document.getElementById('toggleVideoBtn').addEventListener('click', () => this.toggleVideo());

    // Socket listeners
    if (window.socket) {
      window.socket.on('call_incoming', (data) => this.handleIncomingCall(data));
      window.socket.on('call_accepted', (data) => this.handleCallAccepted(data));
      window.socket.on('call_rejected', () => this.handleCallRejected());
      window.socket.on('webrtc_signal', (data) => this.handleWebRTCSignal(data));
      window.socket.on('call_ended', () => this.handleCallEndedRemotely());
    }
  },

  startCall: async function(chatId, isVideo = true, targets = []) {
    this.isVideo = isVideo;
    this.currentCallRoom = chatId;
    try {
      this.localStream = await navigator.mediaDevices.getUserMedia({ video: isVideo, audio: true });
      document.getElementById('localVideo').srcObject = this.localStream;
      
      document.getElementById('activeCallOverlay').classList.remove('hidden');
      this.isCallActive = true;

      // Start peer connection to each target
      targets.forEach(targetId => {
        const pc = this.createPeerConnection(targetId);
        this.peerConnections[targetId] = pc;
        this.localStream.getTracks().forEach(track => pc.addTrack(track, this.localStream));
        
        pc.createOffer().then(offer => {
           pc.setLocalDescription(offer);
           window.socket.emit('call_user', { userToCall: targetId, isVideo, chatId, offer });
        });
      });
    } catch (err) {
      console.error('Failed to get user media', err);
      alert('Could not access camera/microphone');
    }
  },

  handleIncomingCall: function(data) {
    if (this.isCallActive) return; // Ignore if already in call

    this.incomingCallData = data;
    const overlay = document.getElementById('incomingCallOverlay');
    document.getElementById('incomingCallName').innerText = data.fromName || 'Unknown';
    document.getElementById('incomingCallAvatar').innerText = data.fromName ? data.fromName[0].toUpperCase() : '?';
    document.getElementById('incomingCallAvatar').style.backgroundColor = data.fromAvatarColor || '#555';
    document.getElementById('incomingCallType').innerText = data.isVideo ? 'Incoming Video Call...' : 'Incoming Voice Call...';
    
    overlay.classList.remove('hidden');
  },

  acceptCall: async function() {
    document.getElementById('incomingCallOverlay').classList.add('hidden');
    const data = this.incomingCallData;
    this.isVideo = data.isVideo;
    this.currentCallRoom = data.chatId;

    try {
      this.localStream = await navigator.mediaDevices.getUserMedia({ video: this.isVideo, audio: true });
      document.getElementById('localVideo').srcObject = this.localStream;
      document.getElementById('activeCallOverlay').classList.remove('hidden');
      this.isCallActive = true;

      const pc = this.createPeerConnection(data.from);
      this.peerConnections[data.from] = pc;
      this.localStream.getTracks().forEach(track => pc.addTrack(track, this.localStream));

      if (data.offer) {
        await pc.setRemoteDescription(new RTCSessionDescription(data.offer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        window.socket.emit('answer_call', { to: data.from, answer });
      }
    } catch (err) {
      console.error('Failed to get media', err);
      window.socket.emit('reject_call', { to: data.from });
    }
  },

  rejectCall: function() {
    document.getElementById('incomingCallOverlay').classList.add('hidden');
    if (this.incomingCallData) {
      window.socket.emit('reject_call', { to: this.incomingCallData.from });
    }
    this.incomingCallData = null;
  },

  handleCallAccepted: async function(data) {
    const pc = this.peerConnections[data.from];
    if (pc && data.signal) {
       await pc.setRemoteDescription(new RTCSessionDescription(data.signal));
    }
  },

  handleCallRejected: function() {
    alert('Call was rejected or unanswered.');
    this.endCall();
  },

  handleWebRTCSignal: async function(data) {
     const pc = this.peerConnections[data.from];
     if (!pc) return;
     if (data.signal.candidate) {
        await pc.addIceCandidate(new RTCIceCandidate(data.signal));
     }
  },

  handleCallEndedRemotely: function() {
     this.endCall(); // For simplicity, tear down entire call. In mesh, we'd remove just one user.
  },

  createPeerConnection: function(targetId) {
    const pc = new RTCPeerConnection(this.config);
    
    pc.onicecandidate = event => {
      if (event.candidate) {
        window.socket.emit('webrtc_signal', { to: targetId, signal: event.candidate, chatId: this.currentCallRoom });
      }
    };

    pc.ontrack = event => {
      let remoteVideo = document.getElementById('remoteVideo_' + targetId);
      if (!remoteVideo) {
        remoteVideo = document.createElement('video');
        remoteVideo.id = 'remoteVideo_' + targetId;
        remoteVideo.className = 'remote-video';
        remoteVideo.autoplay = true;
        remoteVideo.playsInline = true;
        document.getElementById('remoteVideosContainer').appendChild(remoteVideo);
      }
      remoteVideo.srcObject = event.streams[0];
    };

    return pc;
  },

  endCall: function() {
    this.isCallActive = false;
    document.getElementById('incomingCallOverlay').classList.add('hidden');
    document.getElementById('activeCallOverlay').classList.add('hidden');
    
    // Stop tracks
    if (this.localStream) {
       this.localStream.getTracks().forEach(t => t.stop());
    }
    document.getElementById('localVideo').srcObject = null;
    document.getElementById('remoteVideosContainer').innerHTML = '';

    // Close connections
    Object.values(this.peerConnections).forEach(pc => pc.close());
    this.peerConnections = {};

    window.socket.emit('end_call', { chatId: this.currentCallRoom });
    this.currentCallRoom = null;
  },

  toggleMic: function() {
    if (this.localStream) {
      const audioTrack = this.localStream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        document.getElementById('toggleMicBtn').classList.toggle('disabled', !audioTrack.enabled);
      }
    }
  },

  toggleVideo: function() {
    if (this.localStream) {
      const videoTrack = this.localStream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        document.getElementById('toggleVideoBtn').classList.toggle('disabled', !videoTrack.enabled);
      }
    }
  }
};

window.CallManager = CallManager;
