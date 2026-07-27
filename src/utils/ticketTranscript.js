const { AttachmentBuilder } = require('discord.js');

const MAX_EMBED_BYTES = 7 * 1024 * 1024; // por arquivo
const MAX_HTML_BYTES = 20 * 1024 * 1024; // HTML final aproximado

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatTs(date) {
  try {
    return new Date(date).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  } catch {
    return String(date);
  }
}

function collectTextFromComponents(components, out = []) {
  if (!components) return out;
  for (const comp of components) {
    const data = comp?.data || comp;
    if (data?.content) out.push(data.content);
    if (comp?.content) out.push(comp.content);
    const kids =
      comp.components ||
      data?.components ||
      comp.items ||
      data?.items ||
      [];
    if (Array.isArray(kids) && kids.length) collectTextFromComponents(kids, out);
    const mediaUrl = data?.media?.url || comp?.media?.url;
    if (mediaUrl) out.push(`[mídia] ${mediaUrl}`);
  }
  return out;
}

function messagePlainText(message, { allowEmpty = false } = {}) {
  const parts = [];
  if (message.content) parts.push(message.content);

  if (message.embeds?.size || message.embeds?.length) {
    const embeds = [...(message.embeds.values?.() || message.embeds)];
    for (const emb of embeds) {
      if (emb.title) parts.push(`[embed] ${emb.title}`);
      if (emb.description) parts.push(emb.description);
      if (emb.url) parts.push(emb.url);
      for (const f of emb.fields || []) {
        parts.push(`${f.name}: ${f.value}`);
      }
      if (emb.image?.url) parts.push(`[imagem] ${emb.image.url}`);
      if (emb.thumbnail?.url) parts.push(`[thumb] ${emb.thumbnail.url}`);
    }
  }

  if (message.components?.length) {
    const fromV2 = collectTextFromComponents(message.components);
    if (fromV2.length) parts.push(fromV2.join('\n'));
  }

  const text = parts.join('\n').trim();
  if (text) return text;
  if (allowEmpty) return '';
  if (message.attachments?.size || message.stickers?.size) return '';
  return '_sem texto_';
}

function isImageName(nameOrUrl = '') {
  return /\.(png|jpe?g|gif|webp|bmp|svg)(\?|$)/i.test(nameOrUrl);
}

function isVideoName(nameOrUrl = '') {
  return /\.(mp4|webm|mov|mkv)(\?|$)/i.test(nameOrUrl);
}

function isAudioName(nameOrUrl = '') {
  return /\.(mp3|wav|ogg|m4a|flac)(\?|$)/i.test(nameOrUrl);
}

function isImageAttachment(att) {
  const type = (att.contentType || '').toLowerCase();
  if (type.startsWith('image/')) return true;
  return isImageName(att.name) || isImageName(att.url);
}

function isVideoAttachment(att) {
  const type = (att.contentType || '').toLowerCase();
  if (type.startsWith('video/')) return true;
  return isVideoName(att.name) || isVideoName(att.url);
}

function isAudioAttachment(att) {
  const type = (att.contentType || '').toLowerCase();
  if (type.startsWith('audio/')) return true;
  return isAudioName(att.name) || isAudioName(att.url);
}

async function fetchAllMessages(channel) {
  const collected = [];
  let lastId;

  while (true) {
    const options = { limit: 100 };
    if (lastId) options.before = lastId;
    const batch = await channel.messages.fetch(options);
    if (!batch.size) break;
    const arr = [...batch.values()];
    collected.push(...arr);
    lastId = arr[arr.length - 1].id;
    if (batch.size < 100) break;
  }

  return collected.sort((a, b) => a.createdTimestamp - b.createdTimestamp);
}

function buildTxtTranscript({ guild, channel, messages, meta }) {
  const lines = [
    'overxyz · transcript de ticket',
    `Servidor: ${guild.name} (${guild.id})`,
    `Canal: #${channel.name} (${channel.id})`,
    `Tipo: ${meta.typeLabel || '—'}`,
    `Autor do ticket: ${meta.ownerTag || meta.ownerId || '—'}`,
    `Fechado por: ${meta.closedByTag || '—'}`,
    `Gerado em: ${formatTs(Date.now())}`,
    `Mensagens: ${messages.length}`,
    ''.padEnd(60, '='),
    '',
  ];

  for (const msg of messages) {
    const author = msg.author
      ? `${msg.author.tag || msg.author.username} (${msg.author.id})`
      : 'desconhecido';
    lines.push(`[${formatTs(msg.createdAt)}] ${author}${msg.author?.bot ? ' [BOT]' : ''}`);
    const text = messagePlainText(msg);
    if (text) lines.push(text);

    for (const att of msg.attachments.values()) {
      lines.push(
        `  · anexo: ${att.name || 'arquivo'} (${att.contentType || 'desconhecido'}) → ${att.url}`
      );
    }

    for (const sticker of msg.stickers.values()) {
      lines.push(`  · figurinha: ${sticker.name} → ${sticker.url || '(sem url)'}`);
    }

    if (msg.reactions?.cache?.size) {
      const reacts = [...msg.reactions.cache.values()]
        .map((r) => `${r.emoji.name || r.emoji.id}:${r.count}`)
        .join(', ');
      if (reacts) lines.push(`  · reações: ${reacts}`);
    }

    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Baixa mídia do Discord e devolve data URI (fica no HTML, não depende do CDN).
 */
async function urlToDataUri(url, hintType, budget) {
  if (!url || budget.used >= MAX_HTML_BYTES) return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (!buf.length || buf.length > MAX_EMBED_BYTES) return null;
    if (budget.used + buf.length > MAX_HTML_BYTES) return null;

    const type =
      hintType ||
      res.headers.get('content-type')?.split(';')[0]?.trim() ||
      'application/octet-stream';
    budget.used += buf.length;
    return `data:${type};base64,${buf.toString('base64')}`;
  } catch {
    return null;
  }
}

async function attachmentHtml(att, budget) {
  const name = escapeHtml(att.name || 'arquivo');
  const remote = att.proxyURL || att.url;
  const type = att.contentType || '';

  if (isImageAttachment(att)) {
    const dataUri = await urlToDataUri(remote, type || 'image/png', budget);
    const src = dataUri || remote;
    const href = dataUri || remote;
    return `<figure class="att image"><a href="${escapeHtml(href)}" target="_blank" rel="noopener"><img src="${escapeHtml(src)}" alt="${name}" loading="lazy" /></a><figcaption>${name}</figcaption></figure>`;
  }

  if (isVideoAttachment(att)) {
    const dataUri = await urlToDataUri(remote, type || 'video/mp4', budget);
    const src = dataUri || remote;
    return `<figure class="att video"><video controls src="${escapeHtml(src)}"></video><figcaption><a href="${escapeHtml(dataUri || remote)}" target="_blank" rel="noopener">${name}</a></figcaption></figure>`;
  }

  if (isAudioAttachment(att)) {
    const dataUri = await urlToDataUri(remote, type || 'audio/mpeg', budget);
    const src = dataUri || remote;
    return `<figure class="att audio"><audio controls src="${escapeHtml(src)}"></audio><figcaption><a href="${escapeHtml(dataUri || remote)}" target="_blank" rel="noopener">${name}</a></figcaption></figure>`;
  }

  // Documentos: tenta embutir download via data URI se couber; senão link remoto
  const dataUri = await urlToDataUri(remote, type || 'application/octet-stream', budget);
  const href = dataUri || remote;
  const download = att.name ? ` download="${escapeHtml(att.name)}"` : '';
  return `<p class="att file">📎 <a href="${escapeHtml(href)}" target="_blank" rel="noopener"${download}>${name}</a> <span class="muted">(${escapeHtml(type || 'arquivo')})</span></p>`;
}

async function buildHtmlTranscript({ guild, channel, messages, meta }) {
  const budget = { used: 0 };
  const blocks = [];

  for (const msg of messages) {
    const author = escapeHtml(msg.author?.tag || msg.author?.username || 'desconhecido');
    let avatar = '';
    try {
      const avatarUrl = msg.author?.displayAvatarURL?.({ size: 64, extension: 'png' });
      if (avatarUrl) {
        const data = await urlToDataUri(avatarUrl, 'image/png', budget);
        avatar = escapeHtml(data || avatarUrl);
      }
    } catch {
      /* ignore */
    }

    const bot = msg.author?.bot ? '<span class="bot">BOT</span>' : '';
    const plain = messagePlainText(msg, { allowEmpty: true });
    const text = plain
      ? `<div class="body">${escapeHtml(plain).replace(/\n/g, '<br>')}</div>`
      : '';

    const atts = [];
    for (const att of msg.attachments.values()) {
      atts.push(await attachmentHtml(att, budget));
    }

    const stickers = [];
    for (const s of msg.stickers.values()) {
      const name = escapeHtml(s.name || 'figurinha');
      const remote = s.url || '';
      if (!remote) {
        stickers.push(`<p class="sticker">🎭 ${name}</p>`);
        continue;
      }
      const dataUri = await urlToDataUri(remote, 'image/png', budget);
      const src = dataUri || remote;
      stickers.push(
        `<figure class="sticker"><a href="${escapeHtml(src)}" target="_blank" rel="noopener"><img src="${escapeHtml(src)}" alt="${name}" loading="lazy" /></a><figcaption>🎭 ${name}</figcaption></figure>`
      );
    }

    const embeds = [];
    for (const emb of msg.embeds || []) {
      const bits = [];
      if (emb.title) bits.push(`<strong>${escapeHtml(emb.title)}</strong>`);
      if (emb.description) {
        bits.push(`<div>${escapeHtml(emb.description).replace(/\n/g, '<br>')}</div>`);
      }
      if (emb.image?.url) {
        const data = await urlToDataUri(emb.image.url, 'image/png', budget);
        const src = data || emb.image.url;
        bits.push(
          `<a href="${escapeHtml(src)}" target="_blank" rel="noopener"><img class="embed-img" src="${escapeHtml(src)}" alt="embed" loading="lazy" /></a>`
        );
      }
      if (emb.thumbnail?.url) {
        const data = await urlToDataUri(emb.thumbnail.url, 'image/png', budget);
        const src = data || emb.thumbnail.url;
        bits.push(
          `<a href="${escapeHtml(src)}" target="_blank" rel="noopener"><img class="embed-thumb" src="${escapeHtml(src)}" alt="thumb" loading="lazy" /></a>`
        );
      }
      embeds.push(`<div class="embed">${bits.join('')}</div>`);
    }

    blocks.push(`
<article class="msg">
  <header>
    ${avatar ? `<img class="avatar" src="${avatar}" alt="" />` : ''}
    <div>
      <div class="author">${author} ${bot}</div>
      <time>${escapeHtml(formatTs(msg.createdAt))}</time>
    </div>
  </header>
  ${text}
  ${embeds.join('\n')}
  ${atts.join('\n')}
  ${stickers.join('\n')}
</article>`);
  }

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Transcript · ${escapeHtml(channel.name)}</title>
<style>
  :root { color-scheme: dark; }
  body { margin:0; font-family: ui-sans-serif, system-ui, Segoe UI, Roboto, Arial, sans-serif; background:#0b0b0b; color:#e8e8e8; }
  .wrap { max-width: 920px; margin: 0 auto; padding: 24px 16px 64px; }
  h1 { font-size: 1.35rem; margin: 0 0 8px; }
  .meta { color:#9a9a9a; font-size: .92rem; line-height: 1.5; margin-bottom: 24px; }
  .msg { background:#141414; border:1px solid #222; border-radius:12px; padding:14px 16px; margin: 12px 0; }
  .msg header { display:flex; gap:12px; align-items:center; margin-bottom:10px; }
  .avatar { width:40px; height:40px; border-radius:50%; background:#222; }
  .author { font-weight:600; }
  .bot { display:inline-block; margin-left:6px; font-size:.7rem; background:#5865f2; color:#fff; border-radius:4px; padding:1px 5px; vertical-align:middle; }
  time { color:#8a8a8a; font-size:.8rem; }
  .body { white-space: normal; line-height:1.45; word-break: break-word; }
  .muted { color:#8a8a8a; font-size:.85rem; }
  .att.image img, .sticker img, .embed-img { max-width:100%; border-radius:10px; display:block; margin-top:8px; }
  .embed-thumb { max-width: 96px; border-radius:8px; margin-top:8px; }
  .att, .sticker, .embed { margin-top:10px; }
  .embed { border-left:3px solid #3a3a3a; padding-left:10px; }
  video, audio { width:100%; max-width:480px; margin-top:8px; }
  a { color:#9ecbff; }
  figcaption { color:#9a9a9a; font-size:.8rem; margin-top:4px; }
</style>
</head>
<body>
  <div class="wrap">
    <h1>overxyz · transcript</h1>
    <div class="meta">
      <div><strong>Servidor:</strong> ${escapeHtml(guild.name)}</div>
      <div><strong>Canal:</strong> #${escapeHtml(channel.name)}</div>
      <div><strong>Tipo:</strong> ${escapeHtml(meta.typeLabel || '—')}</div>
      <div><strong>Autor:</strong> ${escapeHtml(meta.ownerTag || meta.ownerId || '—')}</div>
      <div><strong>Fechado por:</strong> ${escapeHtml(meta.closedByTag || '—')}</div>
      <div><strong>Gerado em:</strong> ${escapeHtml(formatTs(Date.now()))}</div>
      <div><strong>Mensagens:</strong> ${messages.length}</div>
      <div><strong>Mídia embutida:</strong> ${(budget.used / 1024 / 1024).toFixed(2)} MB</div>
    </div>
    ${blocks.join('\n') || '<p class="muted">Nenhuma mensagem.</p>'}
  </div>
</body>
</html>`;
}

/**
 * Gera anexos TXT + HTML do transcript do canal/tópico.
 */
async function buildTicketTranscriptFiles(channel, meta = {}) {
  const messages = await fetchAllMessages(channel);
  const payload = {
    guild: channel.guild,
    channel,
    messages,
    meta,
  };

  const safeName = String(channel.name || 'ticket')
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '-')
    .slice(0, 40);

  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const base = `transcript-${safeName}-${stamp}`;

  const txt = buildTxtTranscript(payload);
  const html = await buildHtmlTranscript(payload);

  return {
    messagesCount: messages.length,
    files: [
      new AttachmentBuilder(Buffer.from(txt, 'utf8'), { name: `${base}.txt` }),
      new AttachmentBuilder(Buffer.from(html, 'utf8'), { name: `${base}.html` }),
    ],
  };
}

module.exports = {
  buildTicketTranscriptFiles,
  fetchAllMessages,
  buildTxtFromMessages: buildTxtTranscript,
  buildHtmlFromMessages: buildHtmlTranscript,
};
