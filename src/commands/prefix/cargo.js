const { PermissionFlagsBits } = require('discord.js');
const config = require('../../config');
const { isOwner, parseUserId } = require('../../utils/helpers');
const { theme, buildPublicPanel } = require('../../utils/ui');
const { replyPrivate } = require('../../utils/reply');

function parseRole(guild, text, message) {
  if (!text && message?.mentions?.roles?.size) {
    return message.mentions.roles.first();
  }

  const raw = (text || '').trim();
  if (!raw) return null;

  const mention = raw.match(/^<@&(\d+)>$/);
  if (mention) return guild.roles.cache.get(mention[1]) || null;

  if (/^\d{17,20}$/.test(raw)) return guild.roles.cache.get(raw) || null;

  const byName = guild.roles.cache.find(
    (r) => r.name.toLowerCase() === raw.toLowerCase().replace(/^@/, '')
  );
  if (byName) return byName;

  const partial = guild.roles.cache.find((r) =>
    r.name.toLowerCase().includes(raw.toLowerCase().replace(/^@/, ''))
  );
  return partial || null;
}

module.exports = {
  name: 'cargo',
  aliases: ['role', 'setcargo', 'addcargo'],
  description: 'Adiciona ou remove um cargo de um membro',
  usage: 'over!cargo [@user|id] [@cargo|nome] | over!cargo remove [@user] [@cargo]',

  async execute(message, args) {
    if (!isOwner(message.author)) {
      return replyPrivate(message, '❌ Só o **dono do bot** pode usar este comando.');
    }

    if (!message.guild) {
      return replyPrivate(message, '❌ Use este comando em um servidor.');
    }

    const me = message.guild.members.me;
    if (!me?.permissions?.has(PermissionFlagsBits.ManageRoles)) {
      return replyPrivate(
        message,
        '❌ Eu preciso da permissão **Gerenciar Cargos**.'
      );
    }

    let action = 'add';
    let rest = [...args];

    const first = (rest[0] || '').toLowerCase();
    if (['remove', 'remover', 'tirar', 'del', 'rm'].includes(first)) {
      action = 'remove';
      rest.shift();
    } else if (['add', 'adicionar', 'set', 'dar'].includes(first)) {
      action = 'add';
      rest.shift();
    }

    // user: arg ou menção
    let userId = parseUserId(rest[0], message);
    let roleArgIndex = 1;

    if (!userId && message.mentions.users.size) {
      userId = message.mentions.users.first().id;
      // se o 1º arg era a menção do user, role vem depois
      if (rest[0] && /^<@!?\d+>$/.test(rest[0])) roleArgIndex = 1;
      else roleArgIndex = 0;
    }

    if (!userId) {
      return replyPrivate(
        message,
        `❌ Uso:\n` +
          `\`${config.prefix}cargo @user @cargo\` — adiciona\n` +
          `\`${config.prefix}cargo remove @user @cargo\` — remove`
      );
    }

    // cargo: menção de role, id, ou nome (resto dos args)
    let role =
      message.mentions.roles.first() ||
      parseRole(message.guild, rest[roleArgIndex], message);

    if (!role && rest.length > roleArgIndex) {
      role = parseRole(message.guild, rest.slice(roleArgIndex).join(' '), message);
    }

    if (!role) {
      return replyPrivate(
        message,
        '❌ Cargo não encontrado. Use @cargo, ID ou o nome do cargo.'
      );
    }

    if (role.managed) {
      return replyPrivate(
        message,
        '❌ Esse cargo é gerenciado por uma integração e não pode ser editado assim.'
      );
    }

    if (role.id === message.guild.id) {
      return replyPrivate(message, '❌ Não é possível setar o cargo @everyone.');
    }

    if (me.roles.highest.comparePositionTo(role) <= 0) {
      return replyPrivate(
        message,
        '❌ Meu cargo precisa estar **acima** do cargo que você quer setar.'
      );
    }

    const member = await message.guild.members.fetch(userId).catch(() => null);
    if (!member) {
      return replyPrivate(message, '❌ Membro não encontrado neste servidor.');
    }

    try {
      if (action === 'add') {
        if (member.roles.cache.has(role.id)) {
          return replyPrivate(
            message,
            buildPublicPanel({
              title: 'Cargo',
              description: `${member} **já tem** o cargo ${role}.`,
              accent: theme.gray,
              footer: 'overxyz · cargo',
            })
          );
        }
        await member.roles.add(role, `over!cargo por ${message.author.tag}`);
        return replyPrivate(
          message,
          buildPublicPanel({
            title: 'Cargo adicionado',
            description: `Dei ${role} para ${member}.`,
            accent: theme.black,
            footer: 'overxyz · cargo',
          })
        );
      }

      // remove
      if (!member.roles.cache.has(role.id)) {
        return replyPrivate(
          message,
          buildPublicPanel({
            title: 'Cargo',
            description: `${member} **não tem** o cargo ${role}.`,
            accent: theme.gray,
            footer: 'overxyz · cargo',
          })
        );
      }
      await member.roles.remove(role, `over!cargo remove por ${message.author.tag}`);
      return replyPrivate(
        message,
        buildPublicPanel({
          title: 'Cargo removido',
          description: `Removi ${role} de ${member}.`,
          accent: theme.black,
          footer: 'overxyz · cargo',
        })
      );
    } catch (err) {
      console.error('Erro cargo:', err);
      return replyPrivate(
        message,
        `❌ Falha ao alterar o cargo.\nDetalhe: \`${err.message || 'erro'}\``
      );
    }
  },
};
