# FALCON-MD

A prefix-free command-system prototype for a FALCON MD style WhatsApp bot.

## Current status

This project currently runs a local command demo. **It is not connected to WhatsApp**, does not read or send WhatsApp messages, and does not perform group moderation.

## Commands in the demo

| Command | Demo response |
|---|---|
| `menu` | Displays the FALCON MD menu |
| `help` | Shows command usage |
| `ping` | Returns a Pong response |
| `owner` | Shows configured owner label |
| `about` | Shows project status |
| `welcome`, `antilink`, `sticker`, `admin`, `aichat`, `autoreply` | Clearly marked as not connected yet |

Commands are prefix-free: enter `menu`, not `.menu`.

## Run in Codespaces

Requires Node.js 20 or newer.

```bash
npm test
npm start -- menu
npm start -- ping
```

## Next integration stage

A WhatsApp connection and message-event handler still need to be added. The feature commands above are placeholders, not active WhatsApp features. Unofficial WhatsApp Web automation can lead to account restrictions and may stop working when WhatsApp changes its service.

## Credentials and privacy

Never commit QR images, pairing codes, WhatsApp session/auth folders, access tokens, API keys, or passwords. Keep secrets in private environment variables or a secure secret store. This repository is public.
