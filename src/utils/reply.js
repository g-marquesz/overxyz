/**
 * Respostas privadas para comandos de prefixo (não poluem o canal).
 * Discord só tem ephemeral em interactions — aqui usamos DM + apaga o comando.
 */
const { PermissionFlagsBits } = require('discord.js');

async function replyPrivate(message, payload) {
  const author = message.author;

  if (message.guild?.members?.me?.permissions?.has(PermissionFlagsBits.ManageMessages)) {
    await message.delete().catch(() => null);
  } else if (message.deletable) {
    await message.delete().catch(() => null);
  }

  try {
    if (typeof payload === 'string') {
      await author.send({ content: payload });
    } else {
      await author.send(payload);
    }
    return null;
  } catch {
    const warn = await message.channel
      .send({
        content: `${author}, abra suas DMs com o servidor para receber as respostas do overxyz.`,
      })
      .catch(() => null);

    if (warn) {
      setTimeout(() => warn.delete().catch(() => null), 8000);
    }
    return null;
  }
}

module.exports = {
  replyPrivate,
};
