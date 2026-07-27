const { ChannelType } = require('discord.js');
const config = require('../../config');
const { updateGuild } = require('../../utils/store');
const { isOwner, parseChannelMention } = require('../../utils/helpers');
const { theme, buildPublicPanel } = require('../../utils/ui');
const { replyPrivate } = require('../../utils/reply');

module.exports = {
  name: 'block',
  aliases: ['bloquear', 'lock'],
  description: 'Bloqueia um canal (impede @everyone de enviar mensagens)',
  usage: 'over!block [#canal|id]',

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
      return replyPrivate(message, '❌ Só é possível bloquear canais de texto.');
    }

    try {
      await target.permissionOverwrites.edit(message.guild.roles.everyone, {
        SendMessages: false,
        AddReactions: false,
        CreatePublicThreads: false,
        CreatePrivateThreads: false,
        SendMessagesInThreads: false,
      });

      updateGuild(message.guild.id, (cfg) => {
        const set = new Set(cfg.sistema.blockedChannels || []);
        set.add(target.id);
        cfg.sistema.blockedChannels = [...set];
        return cfg;
      });

      return replyPrivate(
        message,
        buildPublicPanel({
          title: 'Canal bloqueado',
          description: `${target} foi bloqueado. Membros não podem enviar mensagens.`,
          accent: theme.black,
          footer: config.brand.footer(`por ${message.author.tag}`),
        })
      );
    } catch (err) {
      console.error(err);
      return replyPrivate(
        message,
        '❌ Não consegui bloquear o canal. Verifique se o bot tem **Gerenciar Canais** e está acima dos cargos.'
      );
    }
  },
};
