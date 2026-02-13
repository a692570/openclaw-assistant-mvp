/**
 * Telnyx Telephony Service for OpenClaw Assistant
 * 
 * Enables real phone calls via Telnyx WebRTC SDK.
 * Bridges the existing STT/TTS pipeline with actual telephony.
 * 
 * @see https://developers.telnyx.com
 */

const { ipcMain } = require('electron');
const TelnyxWebRTC = require('@telnyx/webrtc');

// Configuration (loaded from environment)
const TELNYX_CONFIG = {
  // Telnyx SIP credentials (from Telnyx Portal > SIP Connections)
  sipUsername: process.env.TELNYX_SIP_USERNAME || '',
  sipPassword: process.env.TELNYX_SIP_PASSWORD || '',
  sipCallerId: process.env.TELNYX_CALLER_ID || '', // Your Telnyx phone number
  
  // Telnyx API credentials (for number provisioning)
  apiKey: process.env.TELNYX_API_KEY || '',
  
  // WebRTC configuration
  ringtone: {
    incoming: '/sounds/incoming-call.mp3',
    outgoing: '/sounds/outgoing-call.mp3'
  }
};

// State management
let telnyxClient = null;
let activeCall = null;
let isInitialized = false;
let currentCallState = 'idle'; // idle | ringing | dialing | connected | ended
let mainWindowRef = null;

// Audio context for bridging call audio to TTS/STT pipeline
let callAudioStream = null;
let callAudioContext = null;

/**
 * Initialize the Telnyx WebRTC client
 */
async function initializeTelnyx() {
  if (isInitialized) {
    return { success: true, message: 'Already initialized' };
  }

  if (!TELNYX_CONFIG.sipUsername || !TELNYX_CONFIG.sipPassword) {
    console.warn('[Telnyx] Missing SIP credentials. Phone calling disabled.');
    return { 
      success: false, 
      error: 'Missing Telnyx SIP credentials. Please configure TELNYX_SIP_USERNAME and TELNYX_SIP_PASSWORD in .env' 
    };
  }

  try {
    console.log('[Telnyx] Initializing WebRTC client...');

    telnyxClient = new TelnyxWebRTC.Client({
      env: 'production',
      // Login with SIP credentials
      login: TELNYX_CONFIG.sipUsername,
      password: TELNYX_CONFIG.sipPassword
    });

    // Event handlers
    telnyxClient.on('ready', () => {
      console.log('[Telnyx] WebRTC client ready');
      isInitialized = true;
      notifyRenderer('telnyx:ready', { callerId: TELNYX_CONFIG.sipCallerId });
    });

    telnyxClient.on('error', (error) => {
      console.error('[Telnyx] Client error:', error);
      notifyRenderer('telnyx:error', { error: error.message || String(error) });
    });

    telnyxClient.on('notification', (notification) => {
      handleNotification(notification);
    });

    // Connect to Telnyx
    await telnyxClient.connect();
    
    console.log('[Telnyx] Connected to Telnyx SIP network');
    isInitialized = true;

    return { success: true, message: 'Telnyx client initialized' };
  } catch (error) {
    console.error('[Telnyx] Initialization failed:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Handle incoming notifications (calls, messages, etc.)
 */
function handleNotification(notification) {
  console.log('[Telnyx] Notification:', notification.type, notification);

  switch (notification.type) {
    case 'callUpdate':
      handleCallUpdate(notification.call);
      break;
    case 'userMediaError':
      console.error('[Telnyx] Media error:', notification.error);
      notifyRenderer('telnyx:error', { error: 'Media access denied' });
      break;
    default:
      console.log('[Telnyx] Unhandled notification type:', notification.type);
  }
}

/**
 * Handle call state updates
 */
function handleCallUpdate(call) {
  if (!call) return;

  const prevState = currentCallState;
  currentCallState = call.state;

  console.log(`[Telnyx] Call update: ${prevState} -> ${currentCallState}`);

  switch (call.state) {
    case 'ringing':
      // Incoming call
      activeCall = call;
      notifyRenderer('telnyx:incomingCall', {
        callId: call.id,
        callerNumber: call.from || 'Unknown',
        callerName: call.callerName || call.from || 'Unknown'
      });
      break;

    case 'trying':
      // Outgoing call dialing
      notifyRenderer('telnyx:callStatus', { 
        state: 'dialing', 
        callId: call.id,
        number: call.to 
      });
      break;

    case 'active':
      // Call connected
      notifyRenderer('telnyx:callStatus', { 
        state: 'connected', 
        callId: call.id,
        duration: 0
      });
      // Start audio streaming
      setupCallAudio(call);
      break;

    case 'done':
    case 'hangup':
      // Call ended
      notifyRenderer('telnyx:callStatus', { 
        state: 'ended', 
        callId: call.id,
        reason: call.hangupCause || 'normal'
      });
      cleanupCall();
      break;

    case 'failed':
      notifyRenderer('telnyx:callStatus', { 
        state: 'failed', 
        callId: call.id,
        reason: call.hangupCause || 'unknown'
      });
      cleanupCall();
      break;

    default:
      console.log('[Telnyx] Unknown call state:', call.state);
  }
}

/**
 * Setup bidirectional audio streaming for the call
 * This bridges the call audio with the AI voice pipeline
 */
function setupCallAudio(call) {
  try {
    // The WebRTC SDK handles audio automatically
    // For AI integration, we can intercept the audio stream
    console.log('[Telnyx] Setting up call audio bridge');

    // Note: For full AI integration, you would:
    // 1. Get the remote audio stream from the call
    // 2. Pipe it to your STT service (Deepgram)
    // 3. Pipe TTS output to the call's local stream
    // This requires additional setup with the WebRTC SDK's audio hooks

    if (call.remoteStream) {
      callAudioStream = call.remoteStream;
      console.log('[Telnyx] Remote audio stream available');
      
      // Notify renderer that audio is ready
      notifyRenderer('telnyx:audioReady', {
        hasAudio: true
      });
    }
  } catch (error) {
    console.error('[Telnyx] Audio setup error:', error);
  }
}

/**
 * Cleanup after call ends
 */
function cleanupCall() {
  activeCall = null;
  currentCallState = 'idle';
  callAudioStream = null;
  
  if (callAudioContext) {
    callAudioContext.close().catch(() => {});
    callAudioContext = null;
  }
}

/**
 * Make an outbound call
 */
async function makeCall(phoneNumber) {
  if (!isInitialized) {
    const initResult = await initializeTelnyx();
    if (!initResult.success) {
      return initResult;
    }
  }

  if (activeCall) {
    return { success: false, error: 'A call is already in progress' };
  }

  // Validate phone number (E.164 format preferred)
  const cleanNumber = phoneNumber.replace(/[^\d+]/g, '');
  if (cleanNumber.length < 10) {
    return { success: false, error: 'Invalid phone number format' };
  }

  try {
    console.log(`[Telnyx] Making call to ${cleanNumber}`);
    currentCallState = 'dialing';

    const call = await telnyxClient.newCall({
      destinationNumber: cleanNumber,
      callerId: TELNYX_CONFIG.sipCallerId,
      audio: true
    });

    activeCall = call;
    
    notifyRenderer('telnyx:callStatus', { 
      state: 'dialing', 
      callId: call.id,
      number: cleanNumber 
    });

    return { success: true, callId: call.id };
  } catch (error) {
    console.error('[Telnyx] Call failed:', error);
    currentCallState = 'idle';
    return { success: false, error: error.message };
  }
}

/**
 * Answer an incoming call
 */
async function answerCall(callId) {
  if (!activeCall || activeCall.id !== callId) {
    return { success: false, error: 'No matching incoming call' };
  }

  try {
    console.log(`[Telnyx] Answering call ${callId}`);
    await activeCall.answer();
    
    return { success: true };
  } catch (error) {
    console.error('[Telnyx] Answer failed:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Hang up the active call
 */
async function hangupCall() {
  if (!activeCall) {
    return { success: false, error: 'No active call' };
  }

  try {
    console.log('[Telnyx] Hanging up call');
    await activeCall.hangup();
    cleanupCall();
    
    return { success: true };
  } catch (error) {
    console.error('[Telnyx] Hangup failed:', error);
    cleanupCall();
    return { success: false, error: error.message };
  }
}

/**
 * Send DTMF tones (for IVR navigation)
 */
async function sendDTMF(digit) {
  if (!activeCall) {
    return { success: false, error: 'No active call' };
  }

  try {
    await activeCall.dtmf(digit);
    return { success: true };
  } catch (error) {
    console.error('[Telnyx] DTMF failed:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Mute/unmute the call
 */
async function setMuted(muted) {
  if (!activeCall) {
    return { success: false, error: 'No active call' };
  }

  try {
    if (muted) {
      await activeCall.mute();
    } else {
      await activeCall.unmute();
    }
    return { success: true, muted };
  } catch (error) {
    console.error('[Telnyx] Mute failed:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Get current call status
 */
function getCallStatus() {
  return {
    isInitialized,
    state: currentCallState,
    hasActiveCall: !!activeCall,
    callerId: TELNYX_CONFIG.sipCallerId
  };
}

/**
 * Notify renderer process of events
 */
function notifyRenderer(channel, data) {
  if (mainWindowRef && !mainWindowRef.isDestroyed()) {
    mainWindowRef.webContents.send(channel, data);
  }
}

/**
 * Register IPC handlers for renderer communication
 */
function registerIPCHandlers(mainWindow) {
  mainWindowRef = mainWindow;

  // Initialize Telnyx
  ipcMain.handle('telnyx:init', async () => {
    return await initializeTelnyx();
  });

  // Make a call
  ipcMain.handle('telnyx:call', async (event, phoneNumber) => {
    return await makeCall(phoneNumber);
  });

  // Answer incoming call
  ipcMain.handle('telnyx:answer', async (event, callId) => {
    return await answerCall(callId);
  });

  // Hang up call
  ipcMain.handle('telnyx:hangup', async () => {
    return await hangupCall();
  });

  // Send DTMF
  ipcMain.handle('telnyx:dtmf', async (event, digit) => {
    return await sendDTMF(digit);
  });

  // Mute/unmute
  ipcMain.handle('telnyx:mute', async (event, muted) => {
    return await setMuted(muted);
  });

  // Get status
  ipcMain.handle('telnyx:status', async () => {
    return getCallStatus();
  });

  console.log('[Telnyx] IPC handlers registered');
}

/**
 * Cleanup on app shutdown
 */
function shutdown() {
  if (activeCall) {
    hangupCall().catch(() => {});
  }
  
  if (telnyxClient) {
    telnyxClient.disconnect();
    telnyxClient = null;
  }
  
  isInitialized = false;
  console.log('[Telnyx] Shutdown complete');
}

module.exports = {
  initializeTelnyx,
  registerIPCHandlers,
  makeCall,
  answerCall,
  hangupCall,
  sendDTMF,
  setMuted,
  getCallStatus,
  shutdown
};
