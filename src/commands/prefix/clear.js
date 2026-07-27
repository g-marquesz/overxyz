const { PermissionFlagsBits, AttachmentBuilder } = require('discord.js');
const config = require('../../config');
const { isOwner } = require('../../utils/helpers');
const { replyPrivate } = require('../../utils/reply');
const { theme, buildPublicPanel } = require('../../utils/ui');
const {
  markClearing,
  unmarkClearing,
  sendModLog,
  getLogChannel,
} = require('../../utils/modLogs');
const {
  buildTxtFromMessages,
  buildHtmlFromMessages,
} = require('../../utils/ticketTranscript');

module.exports = {
  name: 'clear',
  aliases: ['limpar', 'purge'],
  description: 'Apaga mensagens do canal e salva transcript nos logs',
  usage: 'over!clear <quantidade>',

  async execute(message, args) {
    if (!isOwner(message.author)) {
      return replyPrivate(message, '❌ Só o **dono do bot** pode usar este comando.');
    }

    if (!message.guild) {
      return replyPrivate(message, '❌ Use este comando em um servidor.');
    }

    const amount = parseInt(args[0], 10);
    if (!Number.isFinite(amount) || amount < 1 || amount > 100) {
      return replyPrivate(
        message,
        `❌ Uso: \`${config.prefix}clear <1-100>\`\nEx.: \`${config.prefix}clear 20\``
      );
    }

    const me = message.guild.members.me;
    if (!me?.permissions?.has(PermissionFlagsBits.ManageMessages)) {
      return replyPrivate(
        message,
        '❌ Eu preciso da permissão **Gerenciar Mensagens** neste canal.'
      );
    }

    const logChannel = await getLogChannel(message.guild, 'clear');
    if (!logChannel) {
      return replyPrivate(
        message,
        '❌ Configure o canal de logs em **/config → Dashboard → Logs** antes.'
      );
    }

    const fetched = await message.channel.messages.fetch({
      limit: Math.min(amount + 1, 100),
    });

    const toDelete = [...fetched.values()]
      .filter((m) => m.id !== message.id)
      .slice(0, amount);

    if (!toDelete.length) {
      return replyPrivate(message, '❌ Nenhuma mensagem para apagar.');
    }

    const ids = toDelete.map((m) => m.id);
    markClearing(ids);

    try {
      const sorted = [...toDelete].sort(
        (a, b) => a.createdTimestamp - b.createdTimestamp
      );
      const safe = String(message.channel.name || 'canal')
        .toLowerCase()
        .replace(/[^a-z0-9-_]/g, '-')
        .slice(0, 40);
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const meta = {
        typeLabel: 'clear',
        ownerTag: message.author.tag,
        closedByTag: message.author.tag,
      };

      const txt = buildTxtFromMessages({
        guild: message.guild,
        channel: message.channel,
        messages: sorted,
        meta,
      });
      const html = await buildHtmlFromMessages({
        guild: message.guild,
        channel: message.channel,
        messages: sorted,
        meta,
      });

      const files = [
        new AttachmentBuilder(Buffer.from(txt, 'utf8'), {
          name: `clear-${safe}-${stamp}.txt`,
        }),
        new AttachmentBuilder(Buffer.from(html, 'utf8'), {
          name: `clear-${safe}-${stamp}.html`,
        }),
      ];

      const twoWeeks = Date.now() - 14 * 24 * 60 * 60 * 1000;
      const recent = toDelete.filter((m) => m.createdTimestamp > twoWeeks);
      const old = toDelete.filter((m) => m.createdTimestamp <= twoWeeks);

      if (recent.length) {
        await message.channel.bulkDelete(recent, true);
      }
      for (const m of old) {
        await m.delete().catch(() => null);
      }

      await sendModLog(
        message.guild,
        'clear',
        {
          title: 'Chat limpo (over!clear)',
          description:
            `**Canal:** ${message.channel}\n` +
            `**Por:** ${message.author}\n` +
            `**Quantidade:** ${toDelete.length}\n` +
            'Transcript das mensagens apagadas em **TXT** + **HTML**.',
          accent: theme.gray,
        },
        files
      );

      return replyPrivate(
        message,
        buildPublicPanel({
          title: 'Chat limpo',
          description: `Apaguei **${toDelete.length}** mensagem(ns) em ${message.channel}.\nLog salvo em ${logChannel}.`,
          accent: theme.black,
          footer: 'overxyz · clear',
        })
      );
    } catch (err) {
      console.error('Erro no clear:', err);
      return replyPrivate(
        message,
        `❌ Falha ao limpar o chat.\nDetalhe: \`${err.message || 'erro'}\``
      );
    } finally {
      unmarkClearing(ids);
    }
  },
};
