const { EmbedBuilder } = require('discord.js');
const Tesseract = require('tesseract.js');
const config = require('../../config');
const { isOwner } = require('../../utils/helpers');
const { theme } = require('../../utils/ui');

function isImageAttachment(att) {
  if (!att) return false;
  // Discord marca width/height em imagens
  if (att.width > 0 || att.height > 0) return true;
  const type = (att.contentType || '').toLowerCase();
  if (type.startsWith('image/')) return true;
  return /\.(png|jpe?g|gif|webp|bmp)(\?|$)/i.test(att.name || att.url || '');
}

function getImageAttachment(message) {
  if (!message?.attachments?.size) return null;
  return (
    message.attachments.find((att) => isImageAttachment(att)) ||
    message.attachments.first()
  );
}

function getImageFromEmbeds(message) {
  for (const emb of message.embeds || []) {
    if (emb.image?.url) return { url: emb.image.url };
    if (emb.thumbnail?.url) return { url: emb.thumbnail.url };
  }
  return null;
}

/** Prioridade: anexo da própria mensagem → reply → embed */
async function resolveImageSource(message) {
  const own = getImageAttachment(message);
  if (own) {
    return {
      url: own.proxyURL || own.url,
      name: own.name || 'imagem.png',
      from: 'attachment',
    };
  }

  if (message.reference?.messageId) {
    const ref = await message.channel.messages
      .fetch(message.reference.messageId)
      .catch(() => null);
    if (ref) {
      const refAtt = getImageAttachment(ref);
      if (refAtt) {
        return {
          url: refAtt.proxyURL || refAtt.url,
          name: refAtt.name || 'imagem.png',
          from: 'reply',
        };
      }
      const emb = getImageFromEmbeds(ref);
      if (emb) return { ...emb, name: 'imagem.png', from: 'reply-embed' };
    }
  }

  const emb = getImageFromEmbeds(message);
  if (emb) return { ...emb, name: 'imagem.png', from: 'embed' };

  return null;
}

async function downloadImage(url) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`download HTTP ${res.status}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (!buf.length) throw new Error('arquivo vazio');
  return buf;
}

module.exports = {
  name: 'ocr',
  aliases: ['ler', 'texto'],
  description: 'Lê o texto de uma imagem anexada (OCR)',
  usage: 'over!ocr + anexe a imagem',

  async execute(message) {
    if (!isOwner(message.author)) {
      return message.reply({
        content: '❌ Só o **dono do bot** pode usar este comando.',
      });
    }

    const source = await resolveImageSource(message);
    if (!source?.url) {
      return message.reply({
        content:
          `❌ Mande \`${config.prefix}ocr\` **junto com a imagem anexada**.\n` +
          `_Também funciona respondendo uma mensagem que tenha imagem._`,
      });
    }

    const status = await message.reply({
      content: '🔍 Lendo o texto da imagem…',
    });

    try {
      // Baixa o anexo (mais estável que passar URL do CDN pro Tesseract)
      const buffer = await downloadImage(source.url);

      const result = await Tesseract.recognize(buffer, 'por+eng', {
        logger: () => {},
      });

      let text = (result?.data?.text || '')
        .replace(/\r/g, '')
        .split('\n')
        .map((l) => l.trimEnd())
        .join('\n')
        .trim()
        .replace(/\n{3,}/g, '\n\n');

      if (!text) {
        return status.edit({
          content: '❌ Não encontrei texto legível nessa imagem.',
        });
      }

      const max = 3900;
      const body = text.length > max ? `${text.slice(0, max)}\n…` : text;

      const embed = new EmbedBuilder()
        .setTitle('🔍 OCR')
        .setDescription(`\`\`\`\n${body.replace(/```/g, "'''")}\n\`\`\``)
        .setColor(theme.black)
        .setFooter({ text: 'overxyz · ocr' });

      return status.edit({ content: null, embeds: [embed] });
    } catch (err) {
      console.error('Erro OCR:', err);
      return status.edit({
        content: `❌ Falha ao ler a imagem.\nDetalhe: \`${err.message || 'erro'}\``,
      });
    }
  },
};
