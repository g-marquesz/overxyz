const { PermissionFlagsBits } = require('discord.js');
const config = require('../../config');
const { updateGuild, getGuild } = require('../../utils/store');
const { isOwner, parseUserId, parseMotivo } = require('../../utils/helpers');
const { theme, buildPublicPanel } = require('../../utils/ui');
const { replyPrivate } = require('../../utils/reply');

module.exports = {
  name: 'unban',
  aliases: ['desbanir', 'revogar'],
  description: 'Revoga o ban de um usuário',
  usage: 'over!unban <@user|id> motivo: texto',

  async execute(message, args) {
    if (!isOwner(message.author)) {
      return replyPrivate(message, '❌ Só o **dono do bot** pode usar este comando.');
    }

    if (!message.guild.members.me.permissions.has(PermissionFlagsBits.BanMembers)) {
      return replyPrivate(message, '❌ Eu preciso da permissão **Banir Membros**.');
    }

    const userId = parseUserId(args[0], message);
    if (!userId) {
      return replyPrivate(
        message,
        `❌ Uso: \`${config.prefix}unban <id|@user> motivo: motivo do unban\`\n` +
          '_Dica: para quem já saiu do servidor, use o **ID**._'
      );
    }

    const reasonArgs = message.mentions.users.size
      ? args.filter((a) => !/^<@!?\d+>$/.test(a))
      : args.slice(1);
    const reason = parseMotivo(reasonArgs);

    const ban = await message.guild.bans.fetch(userId).catch(() => null);
    if (!ban) {
      return replyPrivate(message, '❌ Este usuário não está banido neste servidor.');
    }

    try {
      await message.guild.members.unban(
        userId,
        `${reason} | por ${message.author.tag} (${message.author.id})`
      );

      const stored = getGuild(message.guild.id).bans[userId];
      updateGuild(message.guild.id, (cfg) => {
        const prev = cfg.bans[userId] || {
          userId,
          tag: ban.user.tag,
          reason: ban.reason || 'Sem motivo no Discord',
          moderatorId: null,
          moderatorTag: null,
          bannedAt: null,
        };
        cfg.bans[userId] = {
          ...prev,
          active: false,
          unbanReason: reason,
          unbannedBy: message.author.id,
          unbannedByTag: message.author.tag,
          unbannedAt: new Date().toISOString(),
        };
        return cfg;
      });

      return replyPrivate(
        message,
        buildPublicPanel({
          title: 'Ban revogado',
          fields: [
            { name: 'Usuário', value: `${ban.user.tag} (\`${ban.user.id}\`)` },
            { name: 'Moderador', value: `${message.author}` },
            {
              name: 'Motivo do ban (anterior)',
              value: stored?.reason || ban.reason || 'Sem motivo registrado',
            },
            { name: 'Motivo do unban', value: reason },
          ],
          accent: theme.accentSoft,
        })
      );
    } catch (err) {
      console.error(err);
      return replyPrivate(
        message,
        '❌ Falha ao revogar o ban. Verifique as permissões do bot.'
      );
    }
  },
};
