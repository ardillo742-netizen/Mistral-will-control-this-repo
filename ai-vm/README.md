# AI VM

A standalone browser VM/workspace with a virtual filesystem and real BYOK AI calls.

## Run

From the repository root:

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory ai-vm
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000).

## Included

- Device-only BYOK settings in browser local storage
- Direct `POST {baseUrl}/chat/completions` calls with streamed tokens when supported
- Plain-text numbered logs, `.txt` export, and clear/reset
- In-browser virtual filesystem stored in local storage
- Terminal commands: `help`, `ls`, `cat <file>`, `echo <text> > <file>`, `rm <file>`, `reset-fs`, `clear`, `whoami`, `date`
- No hard-coded API keys, hidden backend proxy, subscriptions, or fake replies

## Limits

This is a browser VM/workspace, not a hypervisor. The virtual filesystem exists only in this browser profile. Direct AI calls depend on the provider allowing browser CORS requests. Real provider testing requires your own BYOK credentials.
