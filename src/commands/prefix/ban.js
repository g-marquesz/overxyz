const { PermissionFlagsBits } = require('discord.js');
const config = require('../../config');
const { isOwner, parseUserId, parseMotivo } = require('../../utils/helpers');
const { storePending, buildConfirmPanel } = require('../../handlers/banConfirm');
const { replyPrivate } = require('../../utils/reply');

module.exports = {
  name: 'ban',
  aliases: ['banir'],
  description: 'Bane um usuário do servidor (pede confirmação)',
  usage: 'over!ban <@user|id> motivo: texto',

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
        `❌ Uso: \`${config.prefix}ban <@user|id> motivo: motivo do ban\``
      );
    }

    if (userId === message.author.id) {
      return replyPrivate(message, '❌ Você não pode se banir.');
    }
    if (userId === message.client.user.id) {
      return replyPrivate(message, '❌ Não posso banir a mim mesmo.');
    }
    if (userId === message.guild.ownerId) {
      return replyPrivate(message, '❌ Não é possível banir o dono do servidor.');
    }
    if (userId === config.ownerId) {
      return replyPrivate(message, '❌ Não é possível banir o dono do overxyz.');
    }

    const reasonArgs = message.mentions.users.size
      ? args.filter((a) => !/^<@!?\d+>$/.test(a))
      : args.slice(1);
    const reason = parseMotivo(reasonArgs);

    const member = await message.guild.members.fetch(userId).catch(() => null);
    if (member) {
      if (!member.bannable) {
        return replyPrivate(
          message,
          '❌ Não consigo banir este usuário (cargo igual/acima do bot ou permissões).'
        );
      }
      if (
        message.member.id !== message.guild.ownerId &&
        member.roles.highest.position >= message.member.roles.highest.position
      ) {
        return replyPrivate(
          message,
          '❌ Você não pode banir alguém com cargo igual ou superior ao seu.'
        );
      }
    }

    const user =
      member?.user ||
      (await message.client.users.fetch(userId).catch(() => null));

    if (!user) {
      return replyPrivate(
        message,
        '❌ Usuário não encontrado. Use um @mention ou ID válido.'
      );
    }

    storePending({
      guildId: message.guild.id,
      userId: user.id,
      tag: user.tag,
      reason,
      moderatorId: message.author.id,
    });

    return replyPrivate(
      message,
      buildConfirmPanel({ user, reason, moderator: message.author })
    );
  },
};
