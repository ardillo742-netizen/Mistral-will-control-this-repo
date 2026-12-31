# Local BYOK Chat

A standalone, local-only web app with device-only BYOK settings and real endpoint calls.

## Run

From the repository root:

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory ai-app
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000). Camera and microphone features require localhost or HTTPS and browser permission.

## Included

- Device-only primary and fallback BYOK settings stored in browser local storage
- Masked API key fields, connection tests, clear-key buttons, status badge, and fallback pinning
- Direct browser calls to `POST {baseUrl}/chat/completions`
- At most one automatic failover hop on timeout, rate limit, server, or network/CORS errors
- Real streamed tokens when the endpoint supports SSE or text streaming
- Plain-text numbered logs, the newest 18 lines per turn, `.txt` export, and numbering reset on clear
- Muted camera capture with on-demand video slices and blob cleanup
- First-tap microphone permission with echo cancellation, noise suppression, and auto-gain
- Browser speech recognition with typed-input fallback when permission is denied
- Browser TTS with mute, voice picker, rate slider, punctuation queuing, and speaker-prefix stripping
- Plain-text tutorial cards with add, edit, delete, `.txt` import/export, and pull-based lookup
- Raw video tool payloads with a timestamped-strip retry when an endpoint rejects the video
- Tutorial-based correction interrupts with a cooldown guard

## Limits

- No hard-coded API keys, hidden backend proxy, subscriptions, paywalls, or fake replies
- Browser speech recognition may use network services depending on the browser; it is not guaranteed to be on-device
- Provider support for raw video tool payloads varies; the app retries with a timestamped strip on rejection
- Hazard proximity and Android command evidence are not available in a browser app
- API keys remain in this browser profile's local storage. Direct calls depend on the provider allowing browser CORS requests
