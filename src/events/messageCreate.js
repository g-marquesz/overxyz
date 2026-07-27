const config = require('../config');
const { getGuild } = require('../utils/store');
const {
  isStaff,
  hasBypass,
  containsLink,
  looksLikeBotCommand,
  hasImageAttachment,
} = require('../utils/helpers');

module.exports = {
  name: 'messageCreate',
  async execute(message, client) {
    if (message.author.bot) return;

    const prefix = config.prefix;
    const content = message.content || '';
    const inGuild = Boolean(message.guild);

    // Prefix commands (servidor ou DM se allowDm)
    if (content.toLowerCase().startsWith(prefix.toLowerCase())) {
      const args = content.slice(prefix.length).trim().split(/\s+/);
      const commandName = (args.shift() || '').toLowerCase();
      const command =
        client.prefixCommands.get(commandName) ||
        [...client.prefixCommands.values()].find((c) => c.aliases?.includes(commandName));

      if (command) {
        if (!inGuild && !command.allowDm) {
          return;
        }
        try {
          await command.execute(message, args);
        } catch (err) {
          console.error(`Erro no comando ${commandName}:`, err);
          if (inGuild) {
            const { replyPrivate } = require('../utils/reply');
            await replyPrivate(message, '❌ Erro ao executar o comando.').catch(() => null);
          } else {
            await message.reply({ content: '❌ Erro ao executar o comando.' }).catch(() => null);
          }
        }
        return;
      }
    }

    if (!inGuild) return;

    // Auto-moderation (/sistema)
    const guildConfig = getGuild(message.guild.id);
    const sistema = guildConfig.sistema;

    if (isStaff(message.member) || hasBypass(message.member, guildConfig)) {
      return;
    }

    if (sistema.blockedChannels?.includes(message.channel.id)) {
      await message.delete().catch(() => null);
      return;
    }

    const reasons = [];

    if (sistema.enforceLinks && containsLink(content)) {
      if (!sistema.linkChannels.includes(message.channel.id)) {
        reasons.push('links não são permitidos neste canal');
      }
    }

    if (sistema.enforceCommands && looksLikeBotCommand(content, prefix)) {
      if (!sistema.commandChannels.includes(message.channel.id)) {
        reasons.push('comandos não são permitidos neste canal');
      }
    }

    if (sistema.enforceImages && hasImageAttachment(message)) {
      if (!sistema.imageChannels.includes(message.channel.id)) {
        reasons.push('imagens não são permitidas neste canal');
      }
    }

    if (reasons.length === 0) return;

    await message.delete().catch(() => null);

    await message.author
      .send(
        `Sua mensagem em **#${message.channel.name}** (${message.guild.name}) foi removida: **${reasons.join('; ')}**.`
      )
      .catch(async () => {
        const warn = await message.channel
          .send({
            content: `${message.author}, mensagem removida: **${reasons.join('; ')}**.`,
          })
          .catch(() => null);
        if (warn) setTimeout(() => warn.delete().catch(() => null), 5000);
      });
  },
};
