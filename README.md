# FALCON-MD

A prefix-free command-system prototype and browser console for a FALCON MD style bot.

## Current status

This project includes a local command demo, a browser dashboard, and an optional unofficial Baileys WhatsApp connection. The live WhatsApp process supports prefix-free commands, owner-only controls, PRIVATE/PUBLIC access modes, and per-group Anti-Link moderation. Other feature switches and Auto Reply configuration remain local previews.

## Browser demo in GitHub Codespaces

Requires Node.js 20 or newer.

1. Pull the latest files in the Codespaces terminal:

   ```bash
   git pull --ff-only origin main
   ```

2. Start the static browser server:

   ```bash
   python3 -m http.server 8000
   ```

3. Open the **Ports** tab in Codespaces. If port `8000` appears, click **Open in Browser**. If it does not appear, use **Forward a Port**, enter `8000`, then open the forwarded port.

4. Use **Owner & Bot Settings** to change the display name, owner name, welcome template, and six local feature preview switches. Click **Save Settings** to store these values in the current browser's local storage.

5. In **Custom Auto Reply Rules**, enter a trigger phrase and reply text, then click **Add Rule**. Rules save in this browser. Add up to 20. Matching is case-insensitive and checks whether a sample message contains the trigger phrase.

6. To use the same reply for messages that do not match a trigger, enable **Reply to every incoming message**, edit the **Default reply for all other messages**, and click **Save Default Reply**. Trigger-specific rules take priority over the default. The Auto Reply feature switch must also be ON.

7. Test with the **Test a Sample Message** field, or run `replytest <sample message>` in the command terminal.

Stop the server with `Ctrl+C` in the terminal.

## Local settings

- Bot display name: updates the dashboard heading and `botname` / `about` responses.
- Owner name: used by the `owner` command.
- Welcome template: supports `{name}` and `{group}` placeholders in the dashboard preview and `welcome` command response.
- Feature switches: locally preview Group Welcome, Anti-Link, Admin Commands, Sticker Tools, AI Chat, and Auto Reply as ON/OFF.
- Auto Reply rules: each rule consists of a trigger word/phrase and reply text. Up to 20 rules are stored locally. Duplicate triggers update the existing rule.
- Reply to every message: if enabled, messages that do not match a specific trigger use the saved default reply. A matching trigger rule takes priority.

These values stay in the current browser's local storage. They are not uploaded to GitHub and are not sent to WhatsApp. Clearing browser site data may remove them. Switching a feature ON only changes its local preview state; it does not make a live bot action happen.

## Test the command handlers

```bash
npm test
npm start -- menu
npm start -- ping
npm start -- autoreply
npm start -- replytest hello
```

## Demo commands

| Command | Demo response |
|---|---|
| `menu` | Displays the FALCON MD command menu |
| `help` | Shows command usage |
| `ping` | Returns a Pong response |
| `botname` | Shows the locally configured bot name |
| `owner` | Shows the locally configured owner name |
| `about` | Shows the configured bot display name and demo status |
| `welcome` | Previews the saved welcome message template and local ON/OFF state |
| `features` | Lists all six local feature preview switches |
| `autoreply` | Lists saved browser-local Auto Reply rules, reply-all setting and default response |
| `replytest <sample message>` | Tests a sample message against trigger rules and the default reply |
| `antilink on/off/status` | Owner-only per-group Anti-Link control in the WhatsApp runtime |

Commands are prefix-free: enter `menu`, not `.menu`. The WhatsApp menu is a premium formatted chat card; type `menu`, `hi`, `hello`, or `start` to show it. Use `groupmenu`, `toolsmenu`, and `ownermenu` for separate menu sections. WhatsApp does not let an unofficial bot place a floating overlay over the app screen.

## WhatsApp connection (unofficial)

This repository includes an **optional Baileys connection**. Baileys is a community-maintained, unofficial WhatsApp Web library and is not affiliated with WhatsApp. Use it only with an account you control, for expected low-volume replies. Unofficial automation may stop working or lead to account restrictions. Do not use it for spam, bulk messaging, or messaging people who have not asked to hear from you.

### Start it in GitHub Codespaces

Requires Node.js 20 or newer.

1. Open this repository in your Codespace and pull the new files:

   ```bash
   git pull --ff-only origin main
   ```

2. Install the added packages:

   ```bash
   npm install
   ```

3. Choose one login method:

   - QR login: `npm run whatsapp`
   - Phone-number pairing code (no QR): `npm run whatsapp:pair`

4. For pairing-code login, enter your full number with country code in the Codespaces terminal using digits only. For India, start with `91`; do not type a plus sign, spaces, or dashes. The pairing code appears only in the terminal.

5. On your phone, open WhatsApp → **Linked devices** → **Link a device** → **Link with phone number instead** (wording may vary by app version), then enter the code. Never share the code with anyone.

6. When the terminal says **FALCON MD connected to WhatsApp**, send `menu` or `ping` from a different WhatsApp account to test command replies. Commands do not need a dot or prefix.

7. Keep the Codespaces terminal running while you use the bot. Stop it with `Ctrl+C`. A Codespace that stops or sleeps will disconnect the bot; this is not 24/7 hosting.

The QR login uses `.whatsapp-session/`; pairing-code login uses a separate `.whatsapp-session-pairing/` folder. Both are excluded from Git. Your existing QR session is left untouched when you try pairing code. Once the pairing-code login works, you may remove the old QR-linked device from WhatsApp → Linked devices if you no longer need it.


The live process starts in PRIVATE mode and ignores non-owner commands. In PUBLIC mode, members can use the regular commands listed below. The owner can control Anti-Link by sending `antilink on`, `antilink off`, or `antilink status` from the linked WhatsApp account inside the target group. Browser Auto Reply rules, Reply-to-every-message, group welcome, sticker, and AI controls remain dashboard-only previews.

### PRIVATE / PUBLIC mode and owner commands

The bot starts in **PRIVATE** mode. In this mode, only commands sent from the linked WhatsApp account are processed. The owner can use the existing bot commands in a group, and in the linked account's own chat when WhatsApp provides that self-chat event.

The owner can send these commands from the linked account:

- `mode status` — show the current mode.
- `mode private` — allow commands only from the linked owner account.
- `mode public` — allow regular menu and utility commands for other members.

In **PUBLIC** mode, members can use the general commands listed in the menu (such as `menu`, `help`, `ping`, `about`, `botname`, `features`, `welcome`, `admin`, `sticker`, `aichat`, `autoreply`, and `replytest`). The `mode`, `owner`, and Anti-Link controls remain owner-only. The owner can still use every command in either mode.

The mode is global for this bot and is saved in `.falcon-data/bot-settings.json`. Group Anti-Link state remains stored separately per group in `.falcon-data/groups.json`. Both data files are excluded from Git.



### Group Anti-Link control

The live WhatsApp process currently supports one group-moderation feature: **Anti-Link**. In the target group, send these commands from the same WhatsApp account that is linked to FALCON MD:

- `antilink on` — enable link removal for that group.
- `antilink off` — disable link removal for that group.
- `antilink status` — check that group's setting.

Only commands sent from the linked account can change the setting; ordinary group members cannot toggle it. FALCON MD must be a group admin to remove messages. When enabled, links posted by non-admin members are deleted; group admins may still share links. This setting is stored per group in `.falcon-data/groups.json` and is not controlled by the browser dashboard.

### Session security

Baileys saves account session keys in `.whatsapp-session/` for QR login and `.whatsapp-session-pairing/` for pairing-code login. Both folders are excluded by `.gitignore`; keep them private and never commit, upload, screenshot, or share their contents. Never share a QR code or pairing code with anyone. To unlink the bot, use WhatsApp → **Linked devices** and remove the linked session.

## Credentials and privacy

Never commit QR images, pairing codes, WhatsApp session/auth folders, access tokens, API keys, or passwords. Keep secrets in private environment variables or a secure secret store. This repository is public.
