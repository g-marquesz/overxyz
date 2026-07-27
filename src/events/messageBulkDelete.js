const { Events } = require('discord.js');
const { theme } = require('../utils/ui');
const { sendModLog } = require('../utils/modLogs');

module.exports = {
  name: Events.MessageBulkDelete,
  async execute(messages, channel) {
    try {
      const guild = channel.guild;
      if (!guild) return;

      const list = [...messages.values()].filter((m) => !m.author?.bot);
      if (!list.length) return;

      // Se todos estão marcados como clear, o clear já logou
      const { isClearing } = require('../utils/modLogs');
      if (list.every((m) => isClearing(m.id))) return;

      const preview = list
        .slice(0, 15)
        .map((m) => {
          const who = m.author?.tag || m.author?.id || '?';
          const text = (m.content || '[anexo/sem texto]').slice(0, 120);
          return `• **${who}**: ${text}`;
        })
        .join('\n');

      await sendModLog(guild, 'message', {
        title: 'Mensagens apagadas em massa',
        description:
          `**Canal:** ${channel}\n` +
          `**Quantidade:** ${list.length}\n\n` +
          preview +
          (list.length > 15 ? `\n_…e mais ${list.length - 15}_` : ''),
        accent: theme.accentLight,
      });
    } catch (err) {
      console.error('Erro messageBulkDelete log:', err);
    }
  },
};
