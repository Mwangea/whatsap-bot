# WhatsApp Group Moderation Bot

A lightweight Node.js bot that keeps WhatsApp groups tidy by automatically removing unwanted messages and posting a short warning to the group.

Built with [whatsapp-web.js](https://github.com/pedroslopez/whatsapp-web.js) — it connects through WhatsApp Web, the same way you use WhatsApp in a browser.

---

## What it does

| Rule | Behavior |
|------|----------|
| **Links** | Deletes messages that contain URLs (http, https, www, common TLDs) |
| **@all / mass mentions** | Deletes `@all`, `@everyone`, `@here`, and native “tag everyone” mentions |
| **Status mentions** | Attempts to remove status updates that tag your group (when supported by the library) |
| **Normal @mentions** | Tagging one person is **allowed** — only broadcast-style mentions are blocked |
| **Admin exemption** | Group admins can be excluded from moderation (configurable) |

After a deletion, the bot sends a friendly warning in the group and logs the action in the terminal.

---

## Requirements

- **Node.js** 18 or newer
- **Google Chrome** or Chromium (used by Puppeteer inside whatsapp-web.js)
- A **dedicated WhatsApp number** (or spare phone) to run as the bot
- That number must be a **group admin** in every group you want to moderate — only admins can delete other members’ messages

---

## Quick start

### 1. Clone and install

```bash
git clone https://github.com/Mwangea/whatsap-bot.git
cd whatsap-bot
npm install
```

### 2. Run the bot

```bash
npm start
```

### 3. Link WhatsApp

1. A **QR code** appears in the terminal.
2. On your phone: **WhatsApp → Linked devices → Link a device**.
3. Scan the QR code.
4. Wait for `Authenticated successfully!` and `Bot is online!`.

Session data is stored locally in `.wwebjs_auth/` (gitignored). You usually only scan once; delete that folder if you need to log in again.

### 4. Configure which groups to moderate

On startup, the bot prints every group it belongs to:

```
Name : My Community Group
ID   : 120363198765432100@g.us
```

1. Copy the example env file:

```bash
copy .env.example .env
```

2. Open `.env` and set your group ID (comma-separated for multiple groups):

```env
GROUP_ID=120363198765432100@g.us
```

3. In `bot.js`, keep `enforceInAllGroups: false` if you only want those groups (default).
4. Restart: `npm start`.

`.env` is gitignored — your group ID stays on your machine only.

### 5. Make the bot an admin

In each moderated group: **Group info → Participants →** promote the bot’s number to **Admin**.

Without admin rights, deletions will fail (you’ll see errors in the console).

---

## Configuration reference

All settings live in the `CONFIG` object in `bot.js`:

| Option | Default | Description |
|--------|---------|-------------|
| `enforceInAllGroups` | `false` | If `true`, every group the bot is in is moderated |
| `allowedGroups` | from `.env` | Set `GROUP_ID` in `.env` (see `.env.example`) |
| `exemptAdmins` | `true` | Skip moderation for group admins |
| `rules.deleteLinks` | `true` | Remove messages containing links |
| `rules.deleteAtAll` | `true` | Remove @all-style and mass mentions |
| `rules.deleteStatusMention` | `true` | Try to remove group tags in status updates |
| `warnings.*` | functions | Customize the warning text sent after a deletion |

Toggle any rule by setting its flag to `false`.

---

## Run in the background (optional)

Use [PM2](https://pm2.keymetrics.io/) to keep the bot running after you close the terminal:

```bash
npm install -g pm2
pm2 start bot.js --name wa-mod-bot
pm2 save
pm2 startup
```

Restart after code changes:

```bash
pm2 restart wa-mod-bot
```

---

## Troubleshooting

| Problem | What to try |
|---------|-------------|
| QR code never connects | Delete `.wwebjs_auth/` and `.wwebjs_cache/`, then run `npm start` again |
| Messages not deleted | Confirm the bot number is a **group admin** |
| Bot ignores a group | Check `GROUP_ID` in `.env` matches the console ID, or set `enforceInAllGroups: true` |
| `Authentication failed` | Remove `.wwebjs_auth/` and scan a new QR code |
| Chrome / Puppeteer errors | Install Chrome, or set `PUPPETEER_EXECUTABLE_PATH` to your Chrome binary |

---

## Project structure

```
whatsap-bot/
├── bot.js           # Bot logic and configuration
├── .env.example     # Template for local .env (copy to .env)
├── package.json     # Dependencies and npm scripts
├── README.md        # This file
└── .gitignore       # Ignores node_modules, .env, session data, etc.
```

---

## Important disclaimer

This project uses an **unofficial** WhatsApp Web automation library. It is not affiliated with WhatsApp or Meta. Use at your own risk; automated clients may violate WhatsApp’s terms of service. Prefer a dedicated number for the bot, not your personal account.

---

## License

MIT — use and modify freely.
