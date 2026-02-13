# Telnyx/ClawdTalk Phone Integration

This document explains how to set up and use the phone calling feature powered by Telnyx WebRTC.

## Overview

OpenClaw Assistant now supports making and receiving real phone calls via Telnyx's global SIP network. This integration bridges your AI voice assistant with actual telephony, enabling:

- **Outbound calls**: Make phone calls to any number worldwide
- **Inbound calls**: Receive calls on your Telnyx phone number
- **DTMF support**: Navigate IVR systems during calls
- **Call controls**: Mute, hangup, and call duration tracking

## Prerequisites

1. A [Telnyx account](https://portal.telnyx.com/) (free trial available)
2. A Telnyx phone number (provisioned via Telnyx Portal)
3. SIP credentials from a Telnyx SIP Connection

## Quick Setup

### Step 1: Create a Telnyx Account

1. Sign up at [portal.telnyx.com](https://portal.telnyx.com/)
2. Complete account verification
3. Add funds to your account (minimum $5 for testing)

### Step 2: Provision a Phone Number

1. Navigate to **Numbers** > **Number Search**
2. Search for and purchase a phone number
3. Note your number in E.164 format (e.g., `+15551234567`)

### Step 3: Create a SIP Connection

1. Navigate to **SIP Connections** > **Create Connection**
2. Configure the connection:
   - **Connection Name**: `OpenClaw Assistant`
   - **Encoding**: `G711 (PCMA/PCMU)`
   - **IP Access List**: Add your IP or leave open for testing
3. Save and note your SIP credentials:
   - **Username** (e.g., `abc123`)
   - **Password** (e.g., `xyz789`)

### Step 4: Configure the Assistant

Update your `.env` file in the project root:

```env
# Telnyx SIP Credentials
TELNYX_SIP_USERNAME=your_sip_username
TELNYX_SIP_PASSWORD=your_sip_password
TELNYX_CALLER_ID=+15551234567
TELNYX_API_KEY=your_api_key_optional
```

### Step 5: Install Dependencies

```bash
npm install
```

### Step 6: Run the Assistant

```bash
npm start
```

## Using the Phone Feature

### Making a Call

1. Click the **phone icon** in the bottom toolbar
2. Enter the phone number (with country code, e.g., `+1` for US)
3. Click the green **call button** to dial

### Receiving a Call

When someone calls your Telnyx number:

1. The phone panel will show the incoming call screen
2. Caller ID and number will be displayed
3. Click **answer** (green) or **reject** (red)

### During a Call

- **Mute**: Click the microphone button to mute/unmute
- **Hangup**: Click the red hangup button to end the call
- **DTMF**: Use the dialpad to send tones (for IVR navigation)
- **Duration**: Call timer shows elapsed time

## Technical Architecture

### Components

```
┌─────────────────────────────────────────────────────────┐
│                   OpenClaw Assistant                     │
├─────────────────────────────────────────────────────────┤
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────┐  │
│  │  Renderer   │◄──►│   Main      │◄──►│   Telnyx    │  │
│  │  (UI/Phone) │    │  Process    │    │   Service   │  │
│  └─────────────┘    └─────────────┘    └─────────────┘  │
│         │                  │                  │         │
│         ▼                  ▼                  ▼         │
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────┐  │
│  │   phone-    │    │    IPC      │    │   WebRTC    │  │
│  │   ui.js     │    │  Handlers   │    │   Client    │  │
│  └─────────────┘    └─────────────┘    └─────────────┘  │
└─────────────────────────────────────────────────────────┘
                              │
                              ▼
                    ┌─────────────────┐
                    │ Telnyx SIP      │
                    │ Network         │
                    └─────────────────┘
```

### File Structure

```
electron/
├── main.js              # Main process (updated with Telnyx init)
├── preload.js           # IPC bridge (updated with Telnyx API)
└── telnyx-service.js    # Telnyx WebRTC integration (NEW)

public/
├── index.html           # Phone panel UI (updated)
├── phone-ui.js          # Phone UI controller (NEW)
├── styles.css           # Phone panel styles (updated)
└── app.js               # Main app logic (updated)
```

### IPC Channels

| Channel | Direction | Description |
|---------|-----------|-------------|
| `telnyx:init` | Renderer → Main | Initialize Telnyx client |
| `telnyx:call` | Renderer → Main | Make outbound call |
| `telnyx:answer` | Renderer → Main | Answer incoming call |
| `telnyx:hangup` | Renderer → Main | End active call |
| `telnyx:dtmf` | Renderer → Main | Send DTMF tones |
| `telnyx:mute` | Renderer → Main | Mute/unmute call |
| `telnyx:status` | Renderer → Main | Get current status |
| `telnyx:ready` | Main → Renderer | Client connected |
| `telnyx:incomingCall` | Main → Renderer | Incoming call event |
| `telnyx:callStatus` | Main → Renderer | Call state updates |
| `telnyx:audioReady` | Main → Renderer | Audio stream ready |
| `telnyx:error` | Main → Renderer | Error events |

## AI Voice Bridge (Future Enhancement)

The current implementation provides a foundation for bridging calls with the AI voice pipeline. Future enhancements could include:

1. **Inbound Audio → STT**: Stream caller audio to Deepgram for transcription
2. **TTS → Outbound Audio**: Pipe AI responses to the call
3. **Full Duplex AI**: Real-time conversation with AI handling both sides

```javascript
// Conceptual implementation
async function bridgeCallAudio(call) {
  // Get remote audio stream from call
  const remoteStream = call.remoteStream;
  
  // Pipe to STT service
  const sttResult = await deepgram.transcribe(remoteStream);
  
  // Process with AI
  const aiResponse = await chatbot.process(sttResult);
  
  // Convert to speech and pipe to call
  const ttsAudio = await minimax.tts(aiResponse);
  call.sendAudio(ttsAudio);
}
```

## Troubleshooting

### "Missing Telnyx SIP credentials"

Ensure your `.env` file contains valid `TELNYX_SIP_USERNAME` and `TELNYX_SIP_PASSWORD` values.

### "Call failed: Invalid phone number"

Use E.164 format with country code:
- ✅ `+15551234567` (US number)
- ✅ `+442012345678` (UK number)
- ❌ `555-123-4567` (missing country code)

### "Media access denied"

The app needs microphone permission. Grant access in:
- **macOS**: System Preferences > Security & Privacy > Microphone
- **Windows**: Settings > Privacy > Microphone

### "Connection refused"

1. Check your SIP credentials in Telnyx Portal
2. Verify your account has sufficient balance
3. Ensure the SIP connection is active (not disabled)

## Resources

- [Telnyx Documentation](https://developers.telnyx.com)
- [Telnyx WebRTC SDK](https://github.com/team-telnyx/telnyx-webrtc-js)
- [Telnyx Portal](https://portal.telnyx.com)
- [ClawdTalk](https://clawdtalk.com) - Voice for AI Agents

## License

MIT License - See [LICENSE](LICENSE) for details.
