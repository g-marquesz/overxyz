const { Events, AttachmentBuilder } = require('discord.js');
const { theme } = require('../utils/ui');
const { isClearing, sendModLog } = require('../utils/modLogs');

function summarizeMessage(message) {
  const bits = [];
  if (message.content) bits.push(message.content.slice(0, 1800));
  if (message.attachments?.size) {
    bits.push(
      [...message.attachments.values()]
        .map((a) => `📎 ${a.name || 'arquivo'}: ${a.url}`)
        .join('\n')
    );
  }
  if (message.stickers?.size) {
    bits.push(
      [...message.stickers.values()].map((s) => `🎭 ${s.name}`).join(', ')
    );
  }
  return bits.join('\n\n').trim() || '_sem conteúdo em cache_';
}

async function buildDeleteFiles(message) {
  const files = [];
  for (const att of message.attachments?.values?.() || []) {
    try {
      const res = await fetch(att.proxyURL || att.url);
      if (!res.ok) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > 7 * 1024 * 1024) continue;
      files.push(
        new AttachmentBuilder(buf, {
          name: (att.name || `file-${att.id}`).slice(0, 100),
        })
      );
      if (files.length >= 8) break;
    } catch {
      /* ignore */
    }
  }
  return files;
}

module.exports = {
  name: Events.MessageDelete,
  async execute(message) {
    try {
      if (!message.guild) return;
      if (isClearing(message.id)) return;
      if (message.author?.bot) return;

      if (message.partial) {
        try {
          await message.fetch();
        } catch {
          /* sem cache */
        }
      }

      const files = message.attachments?.size
        ? await buildDeleteFiles(message)
        : [];

      await sendModLog(
        message.guild,
        'message',
        {
          title: 'Mensagem apagada',
          description:
            `**Autor:** ${message.author || 'desconhecido'}\n` +
            `**Canal:** ${message.channel}\n` +
            `**ID:** \`${message.id}\`\n\n` +
            summarizeMessage(message),
          accent: theme.accentLight,
        },
        files
      );
    } catch (err) {
      console.error('Erro messageDelete log:', err);
    }
  },
};
