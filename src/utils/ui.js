const {
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
} = require('discord.js');

/** Paleta overxyz — preto / cinza / branco */
const theme = {
  black: 0x0a0a0a,
  dark: 0x141414,
  gray: 0x6e6e6e,
  muted: 0x9a9a9a,
  white: 0xffffff,
  /** Accents de container (borda esquerda) */
  accent: 0x1c1c1c,
  accentSoft: 0x2e2e2e,
  accentLight: 0x4a4a4a,
};

const V2 = MessageFlags.IsComponentsV2;
const V2_EPHEMERAL = MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral;

function text(content) {
  return new TextDisplayBuilder().setContent(content);
}

function separator(divider = true) {
  return new SeparatorBuilder().setDivider(divider);
}

function container(accent = theme.accent) {
  return new ContainerBuilder().setAccentColor(accent);
}

/** Botão no estilo cinza (único neutro nativo do Discord) */
function grayButton(customId, label, options = {}) {
  const btn = new ButtonBuilder()
    .setCustomId(customId)
    .setLabel(label)
    .setStyle(ButtonStyle.Secondary);
  if (options.emoji) btn.setEmoji(options.emoji);
  if (options.disabled) btn.setDisabled(true);
  return btn;
}

function backButton(customId = 'dash_home') {
  return grayButton(customId, 'Voltar', { emoji: '◀️' });
}

/**
 * Painel V2 padrão (substitui embed).
 * @param {{ title: string, description?: string, fields?: {name:string,value:string}[], rows?: ActionRowBuilder[], accent?: number, ephemeral?: boolean, image?: string|null }} opts
 */
function buildPanel({
  title,
  description = '',
  fields = [],
  rows = [],
  accent = theme.accent,
  ephemeral = true,
  footer = 'overxyz',
  image = null,
}) {
  const c = container(accent);

  let header = `## ${title}`;
  if (description) header += `\n${description}`;
  c.addTextDisplayComponents(text(header));

  if (image) {
    c.addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems(
        new MediaGalleryItemBuilder().setURL(image)
      )
    );
  }

  if (fields.length) {
    c.addSeparatorComponents(separator(true));
    const body = fields
      .map((f) => `**${f.name}**\n${f.value}`)
      .join('\n\n');
    c.addTextDisplayComponents(text(body));
  }

  c.addSeparatorComponents(separator(true));
  c.addTextDisplayComponents(text(`-# ${footer}`));

  for (const row of rows) {
    if (row) c.addActionRowComponents(row);
  }

  return {
    components: [c],
    flags: ephemeral ? V2_EPHEMERAL : V2,
  };
}

/** Mensagem pública V2 (sem ephemeral) */
function buildPublicPanel(opts) {
  return buildPanel({ ...opts, ephemeral: false });
}

/** Payload só com flag V2 para update (mensagem já ephemeral) */
function asUpdate(payload) {
  return {
    components: payload.components,
    flags: V2,
  };
}

module.exports = {
  theme,
  V2,
  V2_EPHEMERAL,
  text,
  separator,
  container,
  grayButton,
  backButton,
  buildPanel,
  buildPublicPanel,
  asUpdate,
  ButtonStyle,
  ActionRowBuilder,
  MessageFlags,
};
