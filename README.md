# ASHA Voice Record (Offline-First Voice Health Assistant)

A voice-first, offline-first Progressive Web App (PWA) designed for 1M+ ASHA and ANM health workers in rural India to record maternal and child health visits in Telugu, Hindi, English, or mixed speech.

## Quick Start
```bash
npm install
npm start
```
Open http://localhost:3000 in Chrome or Edge.

No API key is required. Without `LLM_API_KEY`, records are extracted locally using the built-in rules; AI-assisted extraction is optional.

Start a visit recording to capture the complete audio locally while the browser builds a transcript. Tap **Done** to replay the audio, review the full transcript, and extract fields for the visit. Audio is not uploaded and is cleared when the visit is saved or discarded. Tenglish uses Telugu speech recognition and Hinglish uses Hindi speech recognition; speech recognition and downloadable offline models depend on browser and device support. If an offline model is unavailable, use online recognition or type/correct the transcript.

Run the checks with `npm test`.
