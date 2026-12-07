# FALCON MD

A small owner-controlled WhatsApp command bot with an authenticated live Chrome control panel.

## Live WhatsApp behavior

The live runtime is intentionally limited:

- **PRIVATE only:** commands are processed only when sent from the linked WhatsApp account.
- **No automatic replies:** messages from other accounts are ignored.
- **No PUBLIC mode:** public command access is disabled.
- **No group moderation:** Anti-Link deletion and member/admin actions are disabled.
- **No bulk messaging:** bulk or broadcast sending is not implemented.
- **No media or AI tools:** Sticker, AI Chat, Auto Reply, Welcome, Admin and Reply Test are not live WhatsApp features. They are available only as local browser previews where shown.

Live commands: `menu`, `hi`, `help`, `ping`, `about`, `botname`, `owner`, `features`, `safety`, `groupmenu`, `toolsmenu`, `ownermenu`, and `mode status/private`.

### Quick shortcuts

| Shortcut | Full command |
|---|---|
| `m` | `menu` |
| `g` | `groupmenu` |
| `t` | `toolsmenu` |
| `o` | `ownermenu` |
| `h` | `help` |
| `p` | `ping` |
| `a` | `about` |
| `bn` | `botname` |
| `ow` | `owner` |
| `f` | `features` |
| `s` | `safety` |
| `ms` | `mode status` |
| `mp` | `mode private` |

Shortcuts work without a dot or prefix and are available only from the linked owner account.

Sending `mode public` returns a notice that PUBLIC mode is disabled. The bot will remain PRIVATE.

## Important account-risk note

This project uses **Baileys**, an unofficial WhatsApp Web integration. It is not affiliated with or supported by WhatsApp. Using unofficial automation may still result in service disruption or account restrictions, even with the limited settings in this project. These changes reduce automated activity; they cannot guarantee that an account will never be restricted. Use only an account you control, keep usage low and user-initiated, and follow WhatsApp's terms. Do not use this bot for spam, unsolicited messages, bulk messaging, or attempts to evade platform safeguards.

## Run in GitHub Codespaces

Requires Node.js 20 or newer.

1. Pull the latest code:

   ```bash
   git pull --ff-only origin main
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Start with the existing phone-pairing session:

   ```bash
   npm run whatsapp:pair
   ```

   Or use `npm run whatsapp` for QR login. The pairing and QR sessions use separate folders. Do not delete the session folder for the login method you currently use.

4. Keep the terminal running while connected. Stop the process with `Ctrl+C`.

The pairing code, QR, session files, and credentials are private. Never share or commit them.

## Live Chrome control panel

The live dashboard is served by the WhatsApp process on port `8787`; it is not a localStorage-only preview.

1. Start the bot with `npm run whatsapp:pair` using the existing pairing session.
2. Open Codespaces **Ports**. Forward port `8787` if needed, then click **Open in Browser**.
3. Paste the random private access code printed in the Terminal.
4. Use the Chrome page to switch Bot Commands, Menus & Shortcuts, and Info Commands ON/OFF. You can also edit Bot Name and Owner Name.
5. Settings are saved in `.falcon-data/control-settings.json` and survive a bot restart.

Keep the access code private. Do not share screenshots containing it. The dashboard does not offer PUBLIC mode, Auto Reply, Anti-Link deletion, bulk messaging, or group admin actions.

## Tests

Run:

```bash
npm test
```

## Session and secrets

The `.whatsapp-session/`, `.whatsapp-session-pairing/`, `.env`, and `.falcon-data/` directories/files are excluded by `.gitignore`. Never commit QR codes, pairing codes, WhatsApp auth/session files, tokens, or passwords.
