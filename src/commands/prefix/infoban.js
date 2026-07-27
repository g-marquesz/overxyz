const { PermissionFlagsBits } = require('discord.js');
const config = require('../../config');
const { getGuild } = require('../../utils/store');
const { isOwner, parseUserId } = require('../../utils/helpers');
const { theme, buildPublicPanel } = require('../../utils/ui');
const { replyPrivate } = require('../../utils/reply');

module.exports = {
  name: 'infoban',
  aliases: ['baninfo', 'motivo'],
  description: 'Mostra o motivo / histórico de ban de um usuário',
  usage: 'over!infoban <@user|id>',

  async execute(message, args) {
    if (!isOwner(message.author)) {
      return replyPrivate(message, '❌ Só o **dono do bot** pode usar este comando.');
    }

    const userId = parseUserId(args[0], message);
    if (!userId) {
      return replyPrivate(message, `❌ Uso: \`${config.prefix}infoban <@user|id>\``);
    }

    const stored = getGuild(message.guild.id).bans[userId] || null;
    const discordBan = message.guild.members.me.permissions.has(PermissionFlagsBits.BanMembers)
      ? await message.guild.bans.fetch(userId).catch(() => null)
      : null;

    const user =
      discordBan?.user ||
      (await message.client.users.fetch(userId).catch(() => null));

    if (!stored && !discordBan) {
      return replyPrivate(
        message,
        '❌ Nenhum ban encontrado para este usuário neste servidor.'
      );
    }

    const active = Boolean(discordBan) || stored?.active === true;
    const fields = [
      {
        name: 'Usuário',
        value: user ? `${user.tag} (\`${user.id}\`)` : `\`${userId}\``,
      },
    ];

    if (stored) {
      fields.push(
        { name: 'Motivo do ban', value: stored.reason || 'Sem motivo' },
        {
          name: 'Banido por',
          value: stored.moderatorTag
            ? `${stored.moderatorTag} (\`${stored.moderatorId}\`)`
            : '_não registrado_',
        },
        {
          name: 'Data do ban',
          value: stored.bannedAt
            ? `<t:${Math.floor(new Date(stored.bannedAt).getTime() / 1000)}:F>`
            : '_não registrada_',
        }
      );

      if (!stored.active || stored.unbannedAt) {
        fields.push(
          { name: 'Motivo do unban', value: stored.unbanReason || '_não informado_' },
          {
            name: 'Unban por',
            value: stored.unbannedByTag
              ? `${stored.unbannedByTag} (\`${stored.unbannedBy}\`)`
              : '_não registrado_',
          },
          {
            name: 'Data do unban',
            value: stored.unbannedAt
              ? `<t:${Math.floor(new Date(stored.unbannedAt).getTime() / 1000)}:F>`
              : '_não registrada_',
          }
        );
      }
    } else if (discordBan) {
      fields.push({
        name: 'Motivo (Discord)',
        value: discordBan.reason || 'Sem motivo no Discord',
      });
    }

    if (discordBan && stored) {
      fields.push({
        name: 'Motivo no Discord',
        value: discordBan.reason || 'Sem motivo no Discord',
      });
    }

    return replyPrivate(
      message,
      buildPublicPanel({
        title: active ? 'Info do ban (ativo)' : 'Info do ban (revogado)',
        description:
          !stored && discordBan
            ? '_Ban no Discord sem registro local do overxyz._'
            : undefined,
        fields,
        accent: active ? theme.black : theme.gray,
      })
    );
  },
};
