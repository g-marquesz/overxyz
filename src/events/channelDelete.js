const { Events } = require('discord.js');
const { getGuild, updateGuild } = require('../utils/store');

/** Se alguém apagar a call manualmente no Discord, limpa o registro */
module.exports = {
  name: Events.ChannelDelete,
  async execute(channel) {
    try {
      if (!channel.guild) return;
      const cfg = getGuild(channel.guild.id);
      if (!cfg.calls?.active?.[channel.id]) return;

      updateGuild(channel.guild.id, (c) => {
        delete c.calls.active[channel.id];
        return c;
      });
      console.log(`🧹 Call removida do store (canal apagado): ${channel.id}`);
    } catch (err) {
      console.error('Erro channelDelete call cleanup:', err);
    }
  },
};
