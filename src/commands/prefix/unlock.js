const { ChannelType } = require('discord.js');
const config = require('../../config');
const { updateGuild } = require('../../utils/store');
const { isOwner, parseChannelMention } = require('../../utils/helpers');
const { theme, buildPublicPanel } = require('../../utils/ui');
const { replyPrivate } = require('../../utils/reply');

module.exports = {
  name: 'unlock',
  aliases: ['desbloquear', 'desblock'],
  description: 'Desbloqueia um canal (permite @everyone enviar mensagens)',
  usage: 'over!unlock [#canal|id]',

  async execute(message, args) {
    if (!isOwner(message.author)) {
      return replyPrivate(message, '❌ Só o **dono do bot** pode usar este comando.');
    }

    const target =
      message.mentions.channels.first() ||
      (args[0] ? parseChannelMention(args[0], message.guild) : null) ||
      message.channel;

    if (
      ![ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildForum].includes(
        target.type
      )
    ) {
      return replyPrivate(message, '❌ Só é possível desbloquear canais de texto.');
    }

    try {
      await target.permissionOverwrites.edit(message.guild.roles.everyone, {
        SendMessages: null,
        AddReactions: null,
        CreatePublicThreads: null,
        CreatePrivateThreads: null,
        SendMessagesInThreads: null,
      });

      updateGuild(message.guild.id, (cfg) => {
        cfg.sistema.blockedChannels = (cfg.sistema.blockedChannels || []).filter(
          (id) => id !== target.id
        );
        return cfg;
      });

      return replyPrivate(
        message,
        buildPublicPanel({
          title: 'Canal desbloqueado',
          description: `${target} foi liberado. Membros podem enviar mensagens novamente.`,
          accent: theme.accentSoft,
          footer: config.brand.footer(`por ${message.author.tag}`),
        })
      );
    } catch (err) {
      console.error(err);
      return replyPrivate(
        message,
        '❌ Não consegui desbloquear o canal. Verifique as permissões do bot.'
      );
    }
  },
};
