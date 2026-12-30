# Local BYOK Chat

Phase 1 of a standalone, local-only web app.

## Run

From the repository root:

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory ai-app
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000).

## Phase 1 includes

- Device-only primary and fallback BYOK settings stored in browser local storage
- Masked API key fields, connection tests, and clear-key buttons
- Direct browser calls to `POST {baseUrl}/chat/completions`
- At most one automatic failover hop on timeout, rate limit, server, or network/CORS errors
- Primary/fallback status badge and manual fallback pinning
- Real streamed tokens when the endpoint supports SSE or text streaming
- Plain-text numbered logs, the newest 18 lines per turn, `.txt` export, and numbering reset on clear
- No hard-coded API keys, hidden backend proxy, subscriptions, or fake replies

## Later phases

Video slicing, microphone capture and transcription, TTS, correction interrupts, and plain-text tutorial cards are not included yet.

API keys remain in this browser profile's local storage. Direct calls depend on the provider allowing browser CORS requests.
