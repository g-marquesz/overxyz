const { Events } = require('discord.js');
const { theme } = require('../utils/ui');
const { sendModLog } = require('../utils/modLogs');

module.exports = {
  name: Events.UserUpdate,
  async execute(oldUser, newUser, client) {
    try {
      if (oldUser.avatar === newUser.avatar) return;

      const oldUrl = oldUser.displayAvatarURL({ size: 256, extension: 'png' });
      const newUrl = newUser.displayAvatarURL({ size: 256, extension: 'png' });

      for (const guild of client.guilds.cache.values()) {
        let member = guild.members.cache.get(newUser.id);
        if (!member) {
          member = await guild.members.fetch(newUser.id).catch(() => null);
        }
        if (!member) continue;

        await sendModLog(guild, 'avatar', {
          title: 'Foto de perfil alterada',
          description:
            `**Usuário:** ${newUser}\n` +
            `**Antes:** [abrir](${oldUrl})\n` +
            `**Depois:** [abrir](${newUrl})`,
          image: newUrl,
          accent: theme.gray,
        });
      }
    } catch (err) {
      console.error('Erro userUpdate avatar log:', err);
    }
  },
};
