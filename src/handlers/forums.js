const {
  StringSelectMenuBuilder,
  ChannelSelectMenuBuilder,
  ChannelType,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  EmbedBuilder,
  PermissionFlagsBits,
} = require('discord.js');
const { getGuild, updateGuild } = require('../utils/store');
const { isOwner } = require('../utils/helpers');
const { theme, buildPanel, asUpdate, backButton } = require('../utils/ui');

function canManageForums(interaction) {
  return isOwner(interaction.user);
}

function isHttpUrl(value) {
  if (!value) return false;
  try {
    const u = new URL(value);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function parseEmbedColor(raw) {
  const value = (raw || '').trim().replace(/^#/, '');
  if (!value) return theme.black;
  if (/^[0-9a-fA-F]{6}$/.test(value)) return parseInt(value, 16);
  return theme.black;
}

function forumsActionSelect() {
  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId('forums_select')
      .setPlaceholder('O que deseja fazer no fórum…')
      .addOptions(
        {
          label: 'Criar fórum',
          description: 'O bot cria um canal de fórum novo',
          value: 'criar',
          emoji: { name: '➕' },
        },
        {
          label: 'Publicar post (embed)',
          description: 'Postar no fórum com título, texto e imagens',
          value: 'postar',
          emoji: { name: '📝' },
        }
      )
  );
}

function buildForumsHome(interaction) {
  const cfg = getGuild(interaction.guildId).forums;

  return buildPanel({
    title: 'overxyz · Fóruns',
    description:
      'Crie fóruns e publique posts em **embed** (com imagem e thumbnail).\n' +
      '1) escolha a **categoria** (opcional)\n' +
      '2) escolha o **fórum** alvo\n' +
      '3) use o seletor para **criar** ou **postar**',
    fields: [
      {
        name: 'Categoria',
        value: cfg.categoryId ? `<#${cfg.categoryId}>` : '_não definida_',
      },
      {
        name: 'Fórum alvo',
        value: cfg.forumId ? `<#${cfg.forumId}>` : '_não definido_',
      },
      {
        name: 'Criados pelo bot',
        value: cfg.createdIds?.length
          ? cfg.createdIds.map((id) => `<#${id}>`).join(', ')
          : '_nenhum_',
      },
    ],
    rows: [
      new ActionRowBuilder().addComponents(
        new ChannelSelectMenuBuilder()
          .setCustomId('forums_category')
          .setPlaceholder('Categoria onde novos fóruns nascem')
          .addChannelTypes(ChannelType.GuildCategory)
      ),
      new ActionRowBuilder().addComponents(
        new ChannelSelectMenuBuilder()
          .setCustomId('forums_target')
          .setPlaceholder('Fórum onde o bot vai postar')
          .addChannelTypes(ChannelType.GuildForum)
      ),
      forumsActionSelect(),
      new ActionRowBuilder().addComponents(backButton('config_home')),
    ],
    accent: theme.black,
    footer: 'overxyz · fóruns',
  });
}

async function handleForumsSelect(interaction) {
  if (!canManageForums(interaction)) {
    return interaction.reply({ content: '❌ Sem permissão.', ephemeral: true });
  }

  const value = interaction.values[0];

  if (value === 'criar') {
    const modal = new ModalBuilder()
      .setCustomId('forums_create_modal')
      .setTitle('overxyz · criar fórum');

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('forum_nome')
          .setLabel('Nome do fórum')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(100)
          .setPlaceholder('ex: updates')
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('forum_topico')
          .setLabel('Descrição / guidelines (opcional)')
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(false)
          .setMaxLength(1024)
      )
    );

    return interaction.showModal(modal);
  }

  if (value === 'postar') {
    const cfg = getGuild(interaction.guildId).forums;
    if (!cfg.forumId) {
      return interaction.reply({
        content: '❌ Selecione um **fórum alvo** no painel antes de postar.',
        ephemeral: true,
      });
    }

    const modal = new ModalBuilder()
      .setCustomId('forums_post_modal')
      .setTitle('overxyz · post no fórum');

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('post_titulo')
          .setLabel('Título do post')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(100)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('post_texto')
          .setLabel('Texto do embed')
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true)
          .setMaxLength(4000)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('post_imagem')
          .setLabel('URL da imagem grande (opcional)')
          .setStyle(TextInputStyle.Short)
          .setRequired(false)
          .setMaxLength(500)
          .setPlaceholder('https://...')
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('post_thumb')
          .setLabel('URL da thumbnail (opcional)')
          .setStyle(TextInputStyle.Short)
          .setRequired(false)
          .setMaxLength(500)
          .setPlaceholder('https://...')
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('post_cor')
          .setLabel('Cor do embed (hex, opcional)')
          .setStyle(TextInputStyle.Short)
          .setRequired(false)
          .setMaxLength(7)
          .setPlaceholder('#0a0a0a')
      )
    );

    return interaction.showModal(modal);
  }
}

async function handleForumsMenus(interaction) {
  if (!canManageForums(interaction)) {
    return interaction.reply({ content: '❌ Sem permissão.', ephemeral: true });
  }

  const id = interaction.customId;
  const selected = interaction.values[0];

  if (id === 'forums_category') {
    updateGuild(interaction.guildId, (cfg) => {
      cfg.forums.categoryId = selected;
      return cfg;
    });
    return interaction.update(asUpdate(buildForumsHome(interaction)));
  }

  if (id === 'forums_target') {
    updateGuild(interaction.guildId, (cfg) => {
      cfg.forums.forumId = selected;
      return cfg;
    });
    return interaction.update(asUpdate(buildForumsHome(interaction)));
  }

  return false;
}

async function handleForumsHome(interaction) {
  return interaction.update(asUpdate(buildForumsHome(interaction)));
}

async function handleForumsCreateModal(interaction) {
  if (!canManageForums(interaction)) {
    return interaction.reply({ content: '❌ Sem permissão.', ephemeral: true });
  }

  const nome = interaction.fields.getTextInputValue('forum_nome').trim();
  const topico = (interaction.fields.getTextInputValue('forum_topico') || '').trim();
  const cfg = getGuild(interaction.guildId).forums;

  const me = interaction.guild.members.me;
  if (!me?.permissions?.has(PermissionFlagsBits.ManageChannels)) {
    return interaction.reply({
      content: '❌ O bot precisa de **Gerenciar Canais** para criar fóruns.',
      ephemeral: true,
    });
  }

  try {
    const forum = await interaction.guild.channels.create({
      name: nome.slice(0, 100),
      type: ChannelType.GuildForum,
      parent: cfg.categoryId || undefined,
      topic: topico || undefined,
      reason: `Fórum overxyz por ${interaction.user.tag}`,
    });

    updateGuild(interaction.guildId, (c) => {
      c.forums.forumId = forum.id;
      if (!c.forums.createdIds.includes(forum.id)) {
        c.forums.createdIds.push(forum.id);
      }
      return c;
    });

    await interaction.deferUpdate();
    if (interaction.message?.editable) {
      await interaction.message.edit(asUpdate(buildForumsHome(interaction))).catch(() => null);
    } else {
      await interaction.editReply(asUpdate(buildForumsHome(interaction))).catch(() => null);
    }

    return interaction.followUp({
      content: `✅ Fórum criado: ${forum}`,
      ephemeral: true,
    });
  } catch (err) {
    console.error('Erro ao criar fórum:', err);
    return interaction.reply({
      content: `❌ Falha ao criar o fórum.\nDetalhe: \`${err.message || 'erro'}\``,
      ephemeral: true,
    });
  }
}

async function handleForumsPostModal(interaction) {
  if (!canManageForums(interaction)) {
    return interaction.reply({ content: '❌ Sem permissão.', ephemeral: true });
  }

  const titulo = interaction.fields.getTextInputValue('post_titulo').trim();
  const texto = interaction.fields.getTextInputValue('post_texto').trim();
  const imagem = (interaction.fields.getTextInputValue('post_imagem') || '').trim();
  const thumb = (interaction.fields.getTextInputValue('post_thumb') || '').trim();
  const corRaw = (interaction.fields.getTextInputValue('post_cor') || '').trim();

  if (imagem && !isHttpUrl(imagem)) {
    return interaction.reply({
      content: '❌ URL da imagem inválida. Use um link começando com `http://` ou `https://`.',
      ephemeral: true,
    });
  }
  if (thumb && !isHttpUrl(thumb)) {
    return interaction.reply({
      content: '❌ URL da thumbnail inválida. Use um link começando com `http://` ou `https://`.',
      ephemeral: true,
    });
  }

  const forumId = getGuild(interaction.guildId).forums.forumId;
  if (!forumId) {
    return interaction.reply({
      content: '❌ Nenhum fórum alvo configurado.',
      ephemeral: true,
    });
  }

  const forum = await interaction.guild.channels.fetch(forumId).catch(() => null);
  if (!forum || forum.type !== ChannelType.GuildForum) {
    return interaction.reply({
      content: '❌ Fórum alvo inválido. Selecione outro no painel.',
      ephemeral: true,
    });
  }

  const embed = new EmbedBuilder()
    .setTitle(titulo.slice(0, 256))
    .setDescription(texto.slice(0, 4096))
    .setColor(parseEmbedColor(corRaw))
    .setFooter({ text: `overxyz · por ${interaction.user.tag}` })
    .setTimestamp();

  if (imagem) embed.setImage(imagem);
  if (thumb) embed.setThumbnail(thumb);

  try {
    const thread = await forum.threads.create({
      name: titulo.slice(0, 100),
      message: { embeds: [embed] },
      reason: `Post overxyz por ${interaction.user.tag}`,
    });

    await interaction.deferUpdate();
    if (interaction.message?.editable) {
      await interaction.message.edit(asUpdate(buildForumsHome(interaction))).catch(() => null);
    } else {
      await interaction.editReply(asUpdate(buildForumsHome(interaction))).catch(() => null);
    }

    return interaction.followUp({
      content: `✅ Post publicado: ${thread}`,
      ephemeral: true,
    });
  } catch (err) {
    console.error('Erro ao postar no fórum:', err);
    return interaction.reply({
      content: `❌ Falha ao postar no fórum.\nDetalhe: \`${err.message || 'erro'}\``,
      ephemeral: true,
    });
  }
}

module.exports = {
  buildForumsHome,
  handleForumsSelect,
  handleForumsMenus,
  handleForumsHome,
  handleForumsCreateModal,
  handleForumsPostModal,
};
