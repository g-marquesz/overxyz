const { getGuild, updateGuild } = require('../utils/store');
const { theme } = require('../utils/ui');
const { sendModLog } = require('../utils/modLogs');
const { touchCallActivity } = require('../utils/callCleanup');

/** Logs de voz + atividade das calls (sem apagar ao esvaziar) */
module.exports = {
  name: 'voiceStateUpdate',
  async execute(oldState, newState) {
    const guild = oldState.guild || newState.guild;
    if (!guild) return;

    const member = newState.member || oldState.member;
    const user = member?.user;
    const oldCh = oldState.channel;
    const newCh = newState.channel;

    // Log entrar / sair / trocar
    try {
      if (user && !user.bot && oldState.channelId !== newState.channelId) {
        if (!oldCh && newCh) {
          await sendModLog(guild, 'voice', {
            title: 'Entrou no canal de voz',
            description: `**Usuário:** ${user}\n**Canal:** ${newCh}`,
            accent: theme.accentSoft,
          });
        } else if (oldCh && !newCh) {
          await sendModLog(guild, 'voice', {
            title: 'Saiu do canal de voz',
            description: `**Usuário:** ${user}\n**Canal:** ${oldCh}`,
            accent: theme.accentLight,
          });
        } else if (oldCh && newCh) {
          await sendModLog(guild, 'voice', {
            title: 'Trocou de canal de voz',
            description: `**Usuário:** ${user}\n**De:** ${oldCh}\n**Para:** ${newCh}`,
            accent: theme.gray,
          });
        }
      }
    } catch (err) {
      console.error('Erro voice log:', err);
    }

    // Atualiza atividade da call quando alguém (não bot) entra nela
    if (
      user &&
      !user.bot &&
      newState.channelId &&
      newState.channelId !== oldState.channelId
    ) {
      const cfg = getGuild(guild.id);
      if (cfg.calls?.active?.[newState.channelId]) {
        touchCallActivity(guild.id, newState.channelId);
      }
    }

    // Se o canal da call foi apagado fora do bot, limpa o registro
    if (oldState.channelId && oldState.channelId !== newState.channelId) {
      const cfg = getGuild(guild.id);
      const call = cfg.calls?.active?.[oldState.channelId];
      if (!call) return;

      const channel = await guild.channels.fetch(oldState.channelId).catch(() => null);
      if (!channel) {
        updateGuild(guild.id, (c) => {
          delete c.calls.active[oldState.channelId];
          return c;
        });
      }
    }
  },
};
