/**
 * Phone UI Controller for Telnyx/ClawdTalk Integration
 * Handles the phone panel, dialpad, and call state management
 */

// ===== Phone State =====
let phoneState = {
  isReady: false,
  callState: 'idle', // idle | dialing | ringing | connected | ended
  currentCallId: null,
  callerId: null,
  isMuted: false,
  callStartTime: null,
  callDurationTimer: null
};

// ===== DOM Elements =====
let phonePanel = null;
let phoneStatus = null;
let phoneStatusText = null;
let phoneInput = null;
let dialpad = null;
let incomingCall = null;
let activeCall = null;
let dialBtn = null;
let answerBtn = null;
let rejectBtn = null;
let hangupBtn = null;
let muteBtn = null;
let callDuration = null;

// ===== Initialize Phone UI =====
function initPhoneUI() {
  // Get DOM elements
  phonePanel = document.getElementById('phone-panel');
  phoneStatus = document.getElementById('phone-status');
  phoneStatusText = document.getElementById('phone-status-text');
  phoneInput = document.getElementById('phone-input');
  dialpad = document.getElementById('dialpad');
  incomingCall = document.getElementById('incoming-call');
  activeCall = document.getElementById('active-call');
  dialBtn = document.getElementById('dial-btn');
  answerBtn = document.getElementById('answer-call-btn');
  rejectBtn = document.getElementById('reject-call-btn');
  hangupBtn = document.getElementById('hangup-btn');
  muteBtn = document.getElementById('mute-btn');
  callDuration = document.getElementById('call-duration');

  // Bind event listeners
  bindPhoneEvents();
  
  // Setup Telnyx event listeners
  setupTelnyxListeners();
  
  console.log('[Phone] UI initialized');
}

// ===== Bind Phone Events =====
function bindPhoneEvents() {
  // Phone button in bottom bar
  const phoneBtn = document.getElementById('phone-btn');
  if (phoneBtn) {
    phoneBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      togglePhonePanel();
    });
  }

  // Close button
  const closeBtn = document.getElementById('close-phone-panel');
  if (closeBtn) {
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      phonePanel.style.display = 'none';
    });
  }

  // Dialpad keys
  document.querySelectorAll('.dialpad-key').forEach(key => {
    key.addEventListener('click', () => {
      const digit = key.dataset.digit;
      if (digit) {
        addDigitToInput(digit);
        // Send DTMF if in active call
        if (phoneState.callState === 'connected') {
          sendDTMF(digit);
        }
      }
    });
  });

  // Dial button
  if (dialBtn) {
    dialBtn.addEventListener('click', () => {
      const number = phoneInput.value.trim();
      if (number) {
        makeCall(number);
      }
    });
  }

  // Answer button
  if (answerBtn) {
    answerBtn.addEventListener('click', () => {
      answerIncomingCall();
    });
  }

  // Reject button
  if (rejectBtn) {
    rejectBtn.addEventListener('click', () => {
      rejectIncomingCall();
    });
  }

  // Hangup button
  if (hangupBtn) {
    hangupBtn.addEventListener('click', () => {
      hangupCall();
    });
  }

  // Mute button
  if (muteBtn) {
    muteBtn.addEventListener('click', () => {
      toggleMute();
    });
  }

  // Enter key on input
  if (phoneInput) {
    phoneInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        const number = phoneInput.value.trim();
        if (number) {
          makeCall(number);
        }
      }
    });
  }
}

// ===== Setup Telnyx Event Listeners =====
function setupTelnyxListeners() {
  if (!window.electronAPI || !window.electronAPI.telnyx) {
    console.warn('[Phone] Telnyx API not available');
    return;
  }

  // Ready event
  window.electronAPI.telnyx.onReady((data) => {
    phoneState.isReady = true;
    phoneState.callerId = data.callerId;
    updatePhoneStatus('ready');
    console.log('[Phone] Telnyx ready, caller ID:', data.callerId);
  });

  // Incoming call
  window.electronAPI.telnyx.onIncomingCall((data) => {
    phoneState.callState = 'ringing';
    phoneState.currentCallId = data.callId;
    showIncomingCall(data.callerNumber, data.callerName);
    console.log('[Phone] Incoming call from:', data.callerNumber);
  });

  // Call status updates
  window.electronAPI.telnyx.onCallStatus((data) => {
    handleCallStatusUpdate(data);
  });

  // Audio ready
  window.electronAPI.telnyx.onAudioReady((data) => {
    console.log('[Phone] Audio ready:', data);
  });

  // Error
  window.electronAPI.telnyx.onError((data) => {
    console.error('[Phone] Error:', data.error);
    updatePhoneStatus('error', data.error);
  });

  // Check initial status
  window.electronAPI.telnyx.getStatus().then(status => {
    phoneState.isReady = status.isInitialized;
    phoneState.callerId = status.callerId;
    if (status.isInitialized) {
      updatePhoneStatus('ready');
    }
  }).catch(err => {
    console.warn('[Phone] Status check failed:', err);
  });
}

// ===== Toggle Phone Panel =====
function togglePhonePanel() {
  if (!phonePanel) return;
  
  const isVisible = phonePanel.style.display === 'flex';
  phonePanel.style.display = isVisible ? 'none' : 'flex';
  
  if (!isVisible) {
    // Initialize Telnyx when panel opens
    if (!phoneState.isReady) {
      window.electronAPI.telnyx.init().then(result => {
        if (result.success) {
          updatePhoneStatus('ready');
        } else {
          updatePhoneStatus('error', result.error);
        }
      });
    }
  }
}

// ===== Update Phone Status Display =====
function updatePhoneStatus(status, message = null) {
  if (!phoneStatusText) return;

  const statusMessages = {
    'idle': '准备就绪',
    'ready': '电话服务已连接',
    'dialing': '正在拨号...',
    'ringing': '来电中...',
    'connected': '通话中',
    'ended': '通话结束',
    'error': message || '服务错误'
  };

  phoneStatusText.textContent = statusMessages[status] || status;

  // Update status icon
  const statusIcon = phoneStatus?.querySelector('.phone-status-icon .iconify');
  if (statusIcon) {
    const icons = {
      'idle': 'mdi:phone',
      'ready': 'mdi:phone-check',
      'dialing': 'mdi:phone-outgoing',
      'ringing': 'mdi:phone-ring',
      'connected': 'mdi:phone-in-talk',
      'ended': 'mdi:phone-hangup',
      'error': 'mdi:phone-alert'
    };
    statusIcon.setAttribute('data-icon', icons[status] || 'mdi:phone');
  }
}

// ===== Add Digit to Input =====
function addDigitToInput(digit) {
  if (phoneInput) {
    phoneInput.value += digit;
  }
}

// ===== Make Call =====
async function makeCall(phoneNumber) {
  if (!phoneState.isReady) {
    updatePhoneStatus('error', '电话服务未就绪');
    return;
  }

  const cleanNumber = phoneNumber.replace(/[^\d+]/g, '');
  
  try {
    updatePhoneStatus('dialing');
    const result = await window.electronAPI.telnyx.call(cleanNumber);
    
    if (result.success) {
      phoneState.callState = 'dialing';
      phoneState.currentCallId = result.callId;
      showActiveCallUI();
    } else {
      updatePhoneStatus('error', result.error);
    }
  } catch (error) {
    console.error('[Phone] Call failed:', error);
    updatePhoneStatus('error', error.message);
  }
}

// ===== Show Incoming Call UI =====
function showIncomingCall(number, name = 'Unknown') {
  if (incomingCall) {
    const callerName = document.getElementById('caller-name');
    const callerNumber = document.getElementById('caller-number');
    
    if (callerName) callerName.textContent = name;
    if (callerNumber) callerNumber.textContent = number;
    
    dialpad.style.display = 'none';
    activeCall.style.display = 'none';
    incomingCall.style.display = 'flex';
  }
}

// ===== Answer Incoming Call =====
async function answerIncomingCall() {
  if (!phoneState.currentCallId) return;

  try {
    const result = await window.electronAPI.telnyx.answer(phoneState.currentCallId);
    
    if (result.success) {
      phoneState.callState = 'connected';
      showActiveCallUI();
      startCallTimer();
    } else {
      updatePhoneStatus('error', result.error);
    }
  } catch (error) {
    console.error('[Phone] Answer failed:', error);
    updatePhoneStatus('error', error.message);
  }
}

// ===== Reject Incoming Call =====
async function rejectIncomingCall() {
  try {
    await window.electronAPI.telnyx.hangup();
    resetCallUI();
  } catch (error) {
    console.error('[Phone] Reject failed:', error);
    resetCallUI();
  }
}

// ===== Show Active Call UI =====
function showActiveCallUI() {
  if (dialpad) dialpad.style.display = 'none';
  if (incomingCall) incomingCall.style.display = 'none';
  if (activeCall) activeCall.style.display = 'flex';
  updatePhoneStatus('connected');
}

// ===== Hangup Call =====
async function hangupCall() {
  try {
    await window.electronAPI.telnyx.hangup();
    stopCallTimer();
    resetCallUI();
  } catch (error) {
    console.error('[Phone] Hangup failed:', error);
    resetCallUI();
  }
}

// ===== Toggle Mute =====
async function toggleMute() {
  const newMuted = !phoneState.isMuted;
  
  try {
    const result = await window.electronAPI.telnyx.setMuted(newMuted);
    
    if (result.success) {
      phoneState.isMuted = newMuted;
      if (muteBtn) {
        muteBtn.classList.toggle('active', newMuted);
      }
    }
  } catch (error) {
    console.error('[Phone] Mute toggle failed:', error);
  }
}

// ===== Send DTMF =====
async function sendDTMF(digit) {
  try {
    await window.electronAPI.telnyx.sendDTMF(digit);
  } catch (error) {
    console.error('[Phone] DTMF failed:', error);
  }
}

// ===== Handle Call Status Update =====
function handleCallStatusUpdate(data) {
  console.log('[Phone] Call status:', data.state);

  switch (data.state) {
    case 'dialing':
      phoneState.callState = 'dialing';
      showActiveCallUI();
      break;
      
    case 'connected':
      phoneState.callState = 'connected';
      showActiveCallUI();
      startCallTimer();
      break;
      
    case 'ended':
    case 'failed':
      stopCallTimer();
      resetCallUI();
      updatePhoneStatus('ended');
      break;
  }
}

// ===== Start Call Timer =====
function startCallTimer() {
  phoneState.callStartTime = Date.now();
  
  phoneState.callDurationTimer = setInterval(() => {
    const elapsed = Math.floor((Date.now() - phoneState.callStartTime) / 1000);
    const minutes = Math.floor(elapsed / 60).toString().padStart(2, '0');
    const seconds = (elapsed % 60).toString().padStart(2, '0');
    
    if (callDuration) {
      callDuration.textContent = `${minutes}:${seconds}`;
    }
  }, 1000);
}

// ===== Stop Call Timer =====
function stopCallTimer() {
  if (phoneState.callDurationTimer) {
    clearInterval(phoneState.callDurationTimer);
    phoneState.callDurationTimer = null;
  }
}

// ===== Reset Call UI =====
function resetCallUI() {
  phoneState.callState = 'idle';
  phoneState.currentCallId = null;
  phoneState.callStartTime = null;
  
  if (dialpad) dialpad.style.display = 'block';
  if (incomingCall) incomingCall.style.display = 'none';
  if (activeCall) activeCall.style.display = 'none';
  if (callDuration) callDuration.textContent = '00:00';
  
  updatePhoneStatus('ready');
}

// Export for use in app.js
window.initPhoneUI = initPhoneUI;
