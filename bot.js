/**
 * WhatsApp Group Moderation Bot
 * ─────────────────────────────
 * Features:
 *  - Auto-deletes messages containing links (URLs)
 *  - Auto-deletes messages that contain @all (broadcast mention to all members)
 *  - Auto-deletes status updates that mention/tag the group
 *  - Normal @someone mentions (tagging one person) are ALLOWED
 *  - Warns the sender with a friendly message
 *  - Logs every action to the console so you know it's working
 *  - Prints group IDs on startup so you can find your group easily
 *
 * Requirements:
 *  - Node.js >= 18
 *  - Bot's WhatsApp number must be a GROUP ADMIN
 *
 * Setup:
 *  npm install whatsapp-web.js qrcode-terminal
 *  node bot.js
 */

require('dotenv').config();

const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');

// Group IDs from .env (GROUP_ID or Group_ID). Comma-separated for multiple groups.
function getAllowedGroupsFromEnv() {
  const raw = process.env.GROUP_ID || process.env.Group_ID || '';
  return raw
    .split(',')
    .map((id) => id.trim())
    .filter((id) => id.length > 0);
}

// ─── CONFIGURATION ────────────────────────────────────────────────────────────

const CONFIG = {
  // Set to false to only moderate the group(s) listed in allowedGroups below
  enforceInAllGroups: false,

  // Loaded from .env — see .env.example
  allowedGroups: getAllowedGroupsFromEnv(),

  // If true, admins' messages are NOT deleted (they are exempt)
  exemptAdmins: true,

  // Rules toggle
  rules: {
    deleteLinks: true,        // Delete messages that contain URLs/links
    deleteAtAll: true,        // Delete messages that contain @all (mass mention)
    deleteStatusMention: true,// Delete status updates that tag/mention the group
  },

  // Warning messages sent to the group after a deletion
  warnings: {
    link: (name) =>
      `⚠️ *[Auto-Mod]* @${name}, links are not allowed in this group. Your message was deleted.`,
    atAll: (name) =>
      `⚠️ *[Auto-Mod]* @${name}, using @all to mention everyone is not allowed in this group. Your message was deleted.`,
    statusMention: (name) =>
      `⚠️ *[Auto-Mod]* @${name}, mentioning this group in your status is not allowed. The message was deleted.`,
  },
};

// ─── REGEX PATTERNS ───────────────────────────────────────────────────────────

// Matches common URLs
const LINK_REGEX =
  /((https?:\/\/|ftp:\/\/|www\.)[^\s]+)|([a-zA-Z0-9.-]+\.(com|net|org|io|me|co|gg|tv|ly|cc|in|ke|tz|ug|rw|ng|za|app|dev|link|chat|group|page|site|online|shop|store|info|biz|xyz|top|club|news|live|pro)([\/\?#][^\s]*)?)/gi;

// Matches @all, @everyone, @here — broadcast-style mass mentions ONLY
// Does NOT match @phonenumber or @specificperson
const AT_ALL_REGEX = /@(all|everyone|here)\b/gi;

// ─── CLIENT SETUP ─────────────────────────────────────────────────────────────

const client = new Client({
  authStrategy: new LocalAuth({ clientId: 'mod-bot' }),
  puppeteer: {
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  },
});

// ─── QR CODE ──────────────────────────────────────────────────────────────────

client.on('qr', (qr) => {
  console.log('\n📱 Scan this QR code with WhatsApp:\n');
  qrcode.generate(qr, { small: true });
  console.log('\nWaiting for scan...\n');
});

client.on('authenticated', () => {
  console.log('✅ Authenticated successfully!');
});

client.on('auth_failure', (msg) => {
  console.error('❌ Authentication failed:', msg);
  console.error('   Delete the .wwebjs_auth folder and restart to re-scan QR.');
});

// ─── READY: Print all groups the bot is in ───────────────────────────────────

client.on('ready', async () => {
  console.log('\n🤖 Bot is online!\n');
  console.log('─────────────────────────────────────────');
  console.log('📋 Groups this number is part of:');
  console.log('─────────────────────────────────────────');

  try {
    const chats = await client.getChats();
    const groups = chats.filter((c) => c.isGroup);

    if (groups.length === 0) {
      console.log('   (No groups found — make sure this number is in a group)');
    } else {
      groups.forEach((g) => {
        console.log(`   Name : ${g.name}`);
        console.log(`   ID   : ${g.id._serialized}`);
        console.log('   ─────');
      });
      console.log('\n👆 Copy the ID of the group you want to moderate');
      console.log('   and paste it into CONFIG.allowedGroups in bot.js\n');
    }
  } catch (err) {
    console.error('Could not fetch groups:', err.message);
  }

  console.log('─────────────────────────────────────────');
  if (CONFIG.enforceInAllGroups) {
    console.log('🔍 Monitoring: ALL groups');
  } else {
    const configured = CONFIG.allowedGroups;
    if (configured.length === 0) {
      console.log('⚠️  Monitoring: NONE — set GROUP_ID in your .env file (see .env.example)');
    } else {
      console.log(`🔍 Monitoring: ${configured.length} group(s):`);
      configured.forEach((id) => console.log(`   → ${id}`));
    }
  }
  console.log('─────────────────────────────────────────');
  console.log('📌 Active rules:');
  console.log(`   Delete links       : ${CONFIG.rules.deleteLinks ? '✅ ON' : '❌ OFF'}`);
  console.log(`   Delete @all        : ${CONFIG.rules.deleteAtAll ? '✅ ON' : '❌ OFF'}`);
  console.log(`   Delete status tags : ${CONFIG.rules.deleteStatusMention ? '✅ ON' : '❌ OFF'}`);
  console.log(`   Exempt admins      : ${CONFIG.exemptAdmins ? '✅ YES' : '❌ NO'}`);
  console.log('─────────────────────────────────────────\n');
});

// ─── HELPER: Check if sender is admin ────────────────────────────────────────
// WhatsApp often sends msg.author as @lid while participants use @c.us — resolve both.

function participantSerializedIds(participant) {
  const id = participant.id;
  const out = new Set();
  if (!id) return out;
  if (typeof id === 'string') {
    out.add(id);
    return out;
  }
  if (id._serialized) out.add(id._serialized);
  if (id.user) {
    out.add(`${id.user}@c.us`);
    out.add(id.user);
  }
  return out;
}

async function collectSenderIds(client, msg, contact) {
  const ids = new Set();
  const add = (v) => {
    if (v && typeof v === 'string') ids.add(v);
  };

  add(msg.author);
  if (contact?.id?._serialized) add(contact.id._serialized);
  if (contact?.number) {
    add(contact.number);
    add(`${contact.number}@c.us`);
  }

  const seed = [...ids];
  for (const id of seed) {
    try {
      const c = await client.getContactById(id);
      if (c?.id?._serialized) add(c.id._serialized);
      if (c?.number) add(`${c.number}@c.us`);
    } catch {
      // ignore lookup failures
    }
  }

  if (typeof client.getContactLidAndPhone === 'function' && seed.length > 0) {
    try {
      const mappings = await client.getContactLidAndPhone(seed);
      for (const m of mappings || []) {
        add(m.lid);
        add(m.pn);
      }
    } catch {
      // ignore LID mapping failures
    }
  }

  return ids;
}

function participantMatchesSender(participant, senderIds, contact) {
  const pIds = participantSerializedIds(participant);
  for (const sid of senderIds) {
    if (pIds.has(sid)) return true;
    const userPart = sid.split('@')[0];
    if (participant.id?.user && participant.id.user === userPart) return true;
  }
  if (contact?.number && participant.id?.user === contact.number) return true;
  return false;
}

async function isSenderAdmin(client, chat, msg, contact) {
  let groupChat = chat;
  try {
    const fresh = await client.getChatById(chat.id._serialized);
    if (fresh?.isGroup) groupChat = fresh;
  } catch {
    // use cached chat
  }

  const participants = groupChat.participants || [];
  if (participants.length === 0) return false;

  const senderIds = await collectSenderIds(client, msg, contact);

  return participants.some(
    (p) =>
      participantMatchesSender(p, senderIds, contact) &&
      (p.isAdmin || p.isSuperAdmin)
  );
}

// ─── HELPER: Try to delete and warn ──────────────────────────────────────────

async function deleteAndWarn(msg, chat, contact, warningText, logLabel) {
  try {
    await msg.delete(true);
    console.log(`   ↳ ${logLabel} DELETED from "${contact.pushname || contact.number}"`);
    await chat.sendMessage(warningText, { mentions: [contact] });
  } catch (err) {
    console.warn(`   ↳ ❌ Could not delete — is the bot an admin? (${err.message})`);
  }
}

// ─── GROUP MESSAGE HANDLER ───────────────────────────────────────────────────

client.on('message_create', async (msg) => {
  try {
    // Only handle group messages
    if (!msg.from.endsWith('@g.us')) return;

    // Skip bot's own messages
    if (msg.fromMe) return;

    const chat = await msg.getChat();
    const time = new Date().toLocaleTimeString();

    console.log(`[${time}] 📨 Group msg in "${chat.name}"`);

    // Check if this group should be moderated
    if (!CONFIG.enforceInAllGroups) {
      if (!CONFIG.allowedGroups.includes(chat.id._serialized)) {
        console.log(`   ↳ Skipped (not a monitored group)`);
        return;
      }
    }

    // Get sender
    const contact = await msg.getContact();
    const senderNumber = contact.number;

    // Exempt admins (resolves @lid vs @c.us ID mismatch)
    if (CONFIG.exemptAdmins && (await isSenderAdmin(client, chat, msg, contact))) {
      console.log(`   ↳ Skipped (sender is admin)`);
      return;
    }

    const body = msg.body || '';

    // ── Rule 1: Delete links ─────────────────────────────────────────────
    if (CONFIG.rules.deleteLinks && LINK_REGEX.test(body)) {
      LINK_REGEX.lastIndex = 0;
      await deleteAndWarn(
        msg, chat, contact,
        CONFIG.warnings.link(senderNumber),
        '🔗'
      );
      return;
    }

    // ── Rule 2: Delete @all / @everyone / @here ──────────────────────────
    // This ONLY triggers on mass-mention keywords.
    // Normal @mentions of a specific person are NOT affected.
    if (CONFIG.rules.deleteAtAll && AT_ALL_REGEX.test(body)) {
      AT_ALL_REGEX.lastIndex = 0;
      await deleteAndWarn(
        msg, chat, contact,
        CONFIG.warnings.atAll(senderNumber),
        '📣'
      );
      return;
    }

    // ── Rule 3: Delete if ALL group members are mentioned (true @all) ────
    // WhatsApp's native @all tags every participant in mentionedIds.
    // If the number of mentions equals or exceeds group participant count,
    // it's effectively a broadcast mention — treat it as @all.
    if (CONFIG.rules.deleteAtAll && msg.mentionedIds) {
      const mentionCount = msg.mentionedIds.length;
      const memberCount = chat.participants.length;

      // Trigger if 5+ people are mentioned OR all/most members are tagged
      const isBroadcastMention =
        mentionCount >= memberCount ||
        (memberCount > 5 && mentionCount >= memberCount - 1);

      if (isBroadcastMention) {
        await deleteAndWarn(
          msg, chat, contact,
          CONFIG.warnings.atAll(senderNumber),
          '📣 @all (native broadcast)'
        );
        return;
      }
    }

    console.log(`   ↳ ✅ Clean message, no action taken`);

  } catch (err) {
    console.error('❌ Error in message handler:', err.message);
  }
});

// ─── STATUS MENTION HANDLER ──────────────────────────────────────────────────
// Fires when someone's status update tags/mentions one of your groups.
// The bot deletes the forwarded status notification from the group.

client.on('message_create', async (msg) => {
  try {
    if (!CONFIG.rules.deleteStatusMention) return;

    // Status mentions forwarded into a group appear as group messages
    // with msg.type === 'revoked' or contain a status context
    // The most reliable check: msg.hasQuotedMsg from a status broadcast
    // OR the message originates from status@broadcast

    const isStatusMention =
      msg.isStatus ||
      msg.from === 'status@broadcast' ||
      (msg.id && msg.id.remote === 'status@broadcast');

    if (!isStatusMention) return;
    if (msg.fromMe) return;

    // Most status mention events are not standard group chat messages.
    // If the underlying message remote ID is the status broadcast feed,
    // deletion is not reliably supported by whatsapp-web.js.
    if (msg.id && msg.id.remote === 'status@broadcast') {
      console.log(
        '   ↳ Skipped status mention: message originates from status@broadcast and cannot be deleted reliably'
      );
      return;
    }

    // Only act on groups we're watching
    if (!msg.from.endsWith('@g.us') && msg.from !== 'status@broadcast') return;

    const contact = await msg.getContact();
    const senderNumber = contact.number;
    const time = new Date().toLocaleTimeString();

    console.log(`[${time}] 📸 Status mention detected from ${senderNumber}`);

    if (typeof msg.delete !== 'function') {
      console.log('   ↳ Skipped status mention: delete() is not available on this message object');
      return;
    }

    try {
      await msg.delete(true);
      console.log(`   ↳ 🗑️  Deleted status mention from "${contact.pushname || senderNumber}"`);

      // Find the group and send warning
      const chats = await client.getChats();
      for (const chat of chats.filter((c) => c.isGroup)) {
        if (
          CONFIG.enforceInAllGroups ||
          CONFIG.allowedGroups.includes(chat.id._serialized)
        ) {
          await chat.sendMessage(
            CONFIG.warnings.statusMention(senderNumber),
            { mentions: [contact] }
          );
          break;
        }
      }
    } catch (err) {
      console.warn(`   ↳ ❌ Could not delete status mention: ${err.message}`);
    }

  } catch (err) {
    console.error('❌ Error in status handler:', err.message);
  }
});

// ─── DISCONNECT HANDLER ───────────────────────────────────────────────────────

client.on('disconnected', (reason) => {
  console.log('🔌 Bot disconnected:', reason);
  console.log('   Restart with: pm2 restart wa-mod-bot  OR  npm start');
});

// ─── START ────────────────────────────────────────────────────────────────────

console.log('🚀 Starting WhatsApp Moderation Bot...');
client.initialize();