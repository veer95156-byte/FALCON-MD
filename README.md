# FALCON-MD

A starter project for a prefix-free FALCON MD style WhatsApp bot.

## Current status

This repository currently contains a **command parser prototype only**. It does not connect to WhatsApp, send messages, read groups, or execute moderation actions.

## Included demo commands

- `menu`
- `help`
- `ping`
- `owner`
- `welcome`
- `antilink`
- `sticker`
- `admin`
- `aichat`
- `autoreply`

The six feature commands are placeholders until an appropriate, permitted messaging integration is configured.

## Run the command demo

Requires Node.js 20 or newer.

```bash
npm start -- menu
npm start -- ping
```

## Safety and credentials

Never commit WhatsApp session data, QR codes, pairing codes, access tokens, API keys, or passwords. Keep credentials in private environment variables, never in this public repository.
