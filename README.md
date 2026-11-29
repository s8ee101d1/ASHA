# ASHA Voice Record (Offline-First Voice Health Assistant)

A voice-first, offline-first Progressive Web App (PWA) designed for 1M+ ASHA and ANM health workers in rural India to record maternal and child health visits in Telugu, Hindi, English, or mixed speech.

## Quick Start
```bash
npm install
npm start
```
Open http://localhost:3000 in Chrome or Edge.

No API key is required. Without `LLM_API_KEY`, records are extracted locally using the built-in rules; AI-assisted extraction is optional.

Start a visit recording to capture the conversation transcript. On desktop, the app also captures audio locally for replay; on phones, Chrome uses one-shot speech recognition and does not record audio simultaneously. When a sentence session ends, tap **Tap to speak next sentence** to open the microphone for the next phrase; this avoids repeated automatic microphone restarts. Finalized phrases stay in the transcript, while interim words are shown separately. Recognition errors are shown on the recording screen. Audio is not uploaded and is cleared when the visit is saved or discarded. Telugu uses te-IN, Tenglish and Hinglish use en-IN, and Hindi uses hi-IN recognition; unsupported recognition languages fall back to en-IN. The browser determines the script used by recognized words, so review the transcript for mixed-language corrections. Speech recognition and downloadable offline dictation models depend on browser and device support. If an offline model is unavailable, use online recognition or type/correct the transcript.

Run the checks with `npm test`.
