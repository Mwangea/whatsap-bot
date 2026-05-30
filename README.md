# WhatsApp Group Moderation Bot

Auto-deletes **links** and **@mentions** in WhatsApp groups.

---

## Requirements

- Node.js >= 18
- The bot's WhatsApp number must be made a **group admin**
- Google Chrome or Chromium installed (used by Puppeteer under the hood)

---

## Setup

```bash
# 1. Install dependencies
npm install

# 2. Run the bot
npm start
```

A **QR code** will appear in the terminal. Scan it with WhatsApp on your phone (same number you want to use as the bot).

---

## Configuration (in bot.js)

| Option | Default | Description |
|--------|---------|-------------|
| `enforceInAllGroups` | `true` | Apply rules to ALL groups |
| `allowedGroups` | `[]` | Specific group IDs (when above is `false`) |
| `exemptAdmins` | `true` | Don't delete messages from admins |
| `rules.deleteLinks` | `true` | Auto-delete messages with URLs |
| `rules.deleteMentions` | `true` | Auto-delete messages with @mentions |

### Restrict to specific groups only

Set `enforceInAllGroups: false` and add group IDs to `allowedGroups`:

```js
enforceInAllGroups: false,
allowedGroups: ['120363XXXXXXXXXX@g.us'],
```

To find your group ID, send a message to the group and check the console log — the `msg.from` value is the group ID.

---

## ⚠️ Important Notes

1. **Bot must be a group admin** — Only admins can delete others' messages on WhatsApp. If the bot is not an admin, `msg.delete(true)` will fail silently.
2. This bot uses **whatsapp-web.js**, which works by automating WhatsApp Web. It is unofficial and not affiliated with WhatsApp/Meta.
3. Keep the bot running (use `pm2` or `screen` to run in background):
   ```bash
   npm install -g pm2
   pm2 start bot.js --name wa-mod-bot
   pm2 save
   pm2 startup
   ```
