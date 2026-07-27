const config = require('../../config');
const { isOwner } = require('../../utils/helpers');
const { theme, buildPublicPanel } = require('../../utils/ui');
const { replyPrivate } = require('../../utils/reply');

module.exports = {
  name: 'help',
  aliases: ['ajuda', 'comandos'],
  description: 'Lista os comandos com prefixo',
  usage: 'over!help',

  async execute(message) {
    if (!isOwner(message.author)) {
      return replyPrivate(message, '❌ Só o **dono do bot** pode usar este comando.');
    }

    const { brand, prefix } = config;

    return replyPrivate(
      message,
      buildPublicPanel({
        title: 'overxyz · Comandos',
        description: `Prefixo: \`${prefix}\`\n${brand.tagline}\n\n👑 Você é o **dono do overxyz** — acesso total.`,
        fields: [
          {
            name: '🔒 Moderação (só dono)',
            value:
              `\`${prefix}ban <@user> motivo: texto\` — bane\n` +
              `\`${prefix}unban <id> motivo: texto\` — revoga ban\n` +
              `\`${prefix}infoban <@user|id>\` — vê motivo do ban\n` +
              `\`${prefix}block [#canal]\` — bloqueia o canal\n` +
              `\`${prefix}unlock [#canal]\` — desbloqueia o canal\n` +
              `\`${prefix}clear <1-100>\` — limpa o chat (salva nos logs)\n` +
              `\`${prefix}clearpv\` — apaga msgs do bot no seu PV\n` +
              `\`${prefix}cargo @user @cargo\` — seta cargo\n` +
              `\`${prefix}cargo remove @user @cargo\` — remove cargo\n` +
              `\`${prefix}ocr\` — lê texto de uma imagem\n` +
              `\`${prefix}help\` — esta lista`,
          },
          {
            name: '⚙️ Slash',
            value:
              '**`/config`** — dashboard, sistema, avisos, fóruns *(só dono)*\n' +
              '**`/setcall`** — liberar quem pode usar `/call` *(só dono)*\n' +
              '**`/call`** — criar call *(dono ou quem você liberar)*',
          },
        ],
        accent: theme.black,
        footer: brand.footer('dono do bot'),
      })
    );
  },
};
