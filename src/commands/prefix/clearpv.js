const { isOwner } = require('../../utils/helpers');
const { replyPrivate } = require('../../utils/reply');

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

module.exports = {
  name: 'clearpv',
  aliases: ['limparpv', 'cleardm', 'limpardm'],
  description: 'Apaga todas as mensagens do bot no seu PV',
  usage: 'over!clearpv',
  allowDm: true,

  async execute(message) {
    if (!isOwner(message.author)) {
      if (message.guild) {
        return replyPrivate(message, '❌ Só o **dono do bot** pode usar este comando.');
      }
      return message.reply({ content: '❌ Só o **dono do bot** pode usar este comando.' });
    }

    let dm;
    try {
      dm = message.channel.isDMBased?.()
        ? message.channel
        : await message.author.createDM();
    } catch {
      return replyPrivate(
        message,
        '❌ Não consegui abrir o PV. Ative DMs com o bot e tente de novo.'
      );
    }

    if (message.channel.isDMBased?.()) {
      await message.reply({ content: '🧹 Limpando o PV… isso pode demorar um pouco.' });
    } else {
      await replyPrivate(message, '🧹 Limpando as mensagens do overxyz no seu PV…');
    }

    const botId = message.client.user.id;
    const toDelete = [];
    let lastId;
    const maxPages = 50; // até ~5000 msgs varridas

    try {
      for (let page = 0; page < maxPages; page++) {
        const options = { limit: 100 };
        if (lastId) options.before = lastId;

        const batch = await dm.messages.fetch(options);
        if (!batch.size) break;

        for (const msg of batch.values()) {
          if (msg.author?.id === botId) toDelete.push(msg);
        }

        lastId = batch.last().id;
        if (batch.size < 100) break;
      }

      let deleted = 0;
      for (const msg of toDelete) {
        const ok = await msg.delete().catch(() => null);
        if (ok !== null) deleted += 1;
        await sleep(350);
      }

      const done = `✅ PV limpo. Apaguei **${deleted}** mensagem(ns) do overxyz.`;

      if (message.channel.isDMBased?.()) {
        await dm.send({ content: done }).catch(() => null);
      } else {
        await message.author.send({ content: done }).catch(() => null);
      }
    } catch (err) {
      console.error('Erro clearpv:', err);
      const fail = `❌ Falha ao limpar o PV.\nDetalhe: \`${err.message || 'erro'}\``;
      if (message.channel.isDMBased?.()) {
        await message.reply({ content: fail }).catch(() => null);
      } else {
        await replyPrivate(message, fail);
      }
    }
  },
};
