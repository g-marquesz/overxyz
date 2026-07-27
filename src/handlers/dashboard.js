const {
  StringSelectMenuBuilder,
  ChannelSelectMenuBuilder,
  RoleSelectMenuBuilder,
  ChannelType,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
} = require('discord.js');
const { getGuild, updateGuild } = require('../utils/store');
const {
  theme,
  buildPanel,
  asUpdate,
  grayButton,
  backButton,
} = require('../utils/ui');

function buildModuleSelect(placeholder = 'Escolha o que deseja configurar…') {
  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId('dashboard_select')
      .setPlaceholder(placeholder)
      .addOptions(
        {
          label: 'Bem-vindo',
          description: 'Canal, mensagem e cargo de entrada',
          value: 'welcome',
          emoji: { name: '👋' },
        },
        {
          label: 'Tickets',
          description: 'Suporte: dúvidas e parcerias',
          value: 'tickets',
          emoji: { name: '🎫' },
        },
        {
          label: 'Avisos',
          description: 'Canal de anúncios do servidor',
          value: 'avisos',
          emoji: { name: '📢' },
        },
        {
          label: 'Logs',
          description: 'Clear, deletes, voz e avatar',
          value: 'logs',
          emoji: { name: '📋' },
        }
      )
  );
}

function buildHomePayload(interaction) {
  const g = getGuild(interaction.guildId);

  return buildPanel({
    title: 'overxyz · Dashboard',
    description:
      'Use o **seletor abaixo** para configurar o servidor.\nO painel **atualiza sozinho** após cada mudança.',
    fields: [
      {
        name: '👋 Bem-vindo',
        value: g.welcome.enabled
          ? `Ativo · ${g.welcome.channelId ? `<#${g.welcome.channelId}>` : 'sem canal'}`
          : 'Desativado',
      },
      {
        name: '🎫 Tickets de suporte',
        value: g.tickets.enabled
          ? `Ativo · ${
              g.tickets.mode === 'thread'
                ? g.tickets.parentChannelId
                  ? `tópico em <#${g.tickets.parentChannelId}>`
                  : 'tópico (sem canal)'
                : g.tickets.categoryId
                  ? `canal em <#${g.tickets.categoryId}>`
                  : 'canal (sem categoria)'
            }`
          : 'Desativado',
      },
      {
        name: '📢 Avisos',
        value: g.avisos.channelId ? `<#${g.avisos.channelId}>` : 'Não configurado',
      },
      {
        name: '📋 Logs',
        value: g.logs.channelId ? `<#${g.logs.channelId}>` : 'Não configurado',
      },
    ],
    rows: [
      new ActionRowBuilder().addComponents(backButton('config_home')),
      buildModuleSelect(),
    ],
    accent: theme.black,
    footer: `overxyz · ${interaction.guild.name}`,
  });
}

function buildWelcomePayload(interaction) {
  const w = getGuild(interaction.guildId).welcome;

  return buildPanel({
    title: '👋 Bem-vindo',
    description: 'Configure as boas-vindas do servidor.\nVariáveis: `{user}` `{server}` `{count}`',
    fields: [
      { name: 'Status', value: w.enabled ? 'Ativo' : 'Desativado' },
      { name: 'Canal', value: w.channelId ? `<#${w.channelId}>` : '_não definido_' },
      { name: 'Cargo', value: w.roleId ? `<@&${w.roleId}>` : '_nenhum_' },
      { name: 'Mensagem', value: `\`\`\`${w.message}\`\`\`` },
    ],
    rows: [
      buildModuleSelect('Trocar módulo…'),
      new ActionRowBuilder().addComponents(
        backButton('dash_home'),
        grayButton('welcome_toggle', w.enabled ? 'Desativar' : 'Ativar'),
        grayButton('welcome_message', 'Editar mensagem', { emoji: '✏️' })
      ),
      new ActionRowBuilder().addComponents(
        new ChannelSelectMenuBuilder()
          .setCustomId('welcome_channel')
          .setPlaceholder('Selecionar canal de bem-vindo')
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
      ),
      new ActionRowBuilder().addComponents(
        new RoleSelectMenuBuilder()
          .setCustomId('welcome_role')
          .setPlaceholder('Selecionar cargo automático (opcional)')
      ),
    ],
    accent: theme.accent,
    footer: 'overxyz · módulo bem-vindo',
  });
}

function buildTicketsPayload(interaction) {
  const t = getGuild(interaction.guildId).tickets;
  const isThread = t.mode === 'thread';

  const destinationRow = isThread
    ? new ActionRowBuilder().addComponents(
        new ChannelSelectMenuBuilder()
          .setCustomId('tickets_parent')
          .setPlaceholder('Canal onde os tópicos de ticket abrem')
          .addChannelTypes(
            ChannelType.GuildText,
            ChannelType.GuildAnnouncement
          )
      )
    : new ActionRowBuilder().addComponents(
        new ChannelSelectMenuBuilder()
          .setCustomId('tickets_category')
          .setPlaceholder('Categoria dos canais de ticket')
          .addChannelTypes(ChannelType.GuildCategory)
      );

  return buildPanel({
    title: '🎫 Tickets de Suporte',
    description:
      'Suporte: **dúvidas** e **parcerias**.\n' +
      'Escolha se abre em **canal de texto** ou **tópico**, configure o destino e envie o painel.',
    fields: [
      { name: 'Status', value: t.enabled ? 'Ativo' : 'Desativado' },
      {
        name: 'Modo',
        value: isThread ? 'Tópico privado' : 'Canal de texto',
      },
      {
        name: isThread ? 'Canal de tópicos' : 'Categoria',
        value: isThread
          ? t.parentChannelId
            ? `<#${t.parentChannelId}>`
            : '_não definido_'
          : t.categoryId
            ? `<#${t.categoryId}>`
            : '_não definida_',
      },
      {
        name: 'Cargo suporte',
        value: t.supportRoleId ? `<@&${t.supportRoleId}>` : '_não definido_',
      },
      { name: 'Log', value: t.logChannelId ? `<#${t.logChannelId}>` : '_não definido_' },
      {
        name: 'Imagem do painel',
        value: t.panelImage ? `[link](${t.panelImage})` : '_sem imagem_',
      },
    ],
    rows: [
      new ActionRowBuilder().addComponents(
        backButton('dash_home'),
        grayButton(
          'tickets_mode',
          isThread ? 'Modo: Tópico' : 'Modo: Canal'
        ),
        grayButton('tickets_toggle', t.enabled ? 'Desativar' : 'Ativar'),
        grayButton('tickets_send_panel', 'Enviar painel'),
        grayButton('tickets_image', 'Imagem')
      ),
      destinationRow,
      new ActionRowBuilder().addComponents(
        new RoleSelectMenuBuilder()
          .setCustomId('tickets_support_role')
          .setPlaceholder('Cargo da equipe de suporte')
      ),
      new ActionRowBuilder().addComponents(
        new ChannelSelectMenuBuilder()
          .setCustomId('tickets_log')
          .setPlaceholder('Canal de logs (opcional)')
          .addChannelTypes(ChannelType.GuildText)
      ),
    ],
    accent: theme.accentSoft,
    footer: 'overxyz · módulo suporte',
  });
}

function buildAvisosPayload(interaction) {
  const a = getGuild(interaction.guildId).avisos;

  return buildPanel({
    title: '📢 Avisos',
    description: 'Configure o canal de anúncios. Depois use **/config → Enviar aviso**.',
    fields: [
      { name: 'Canal', value: a.channelId ? `<#${a.channelId}>` : '_não definido_' },
      { name: '@everyone padrão', value: a.mentionEveryone ? 'Sim' : 'Não' },
    ],
    rows: [
      buildModuleSelect('Trocar módulo…'),
      new ActionRowBuilder().addComponents(
        backButton('dash_home'),
        grayButton(
          'avisos_toggle_everyone',
          a.mentionEveryone ? 'Desativar @everyone' : 'Ativar @everyone'
        )
      ),
      new ActionRowBuilder().addComponents(
        new ChannelSelectMenuBuilder()
          .setCustomId('avisos_channel')
          .setPlaceholder('Selecionar canal de avisos')
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
      ),
    ],
    accent: theme.accentLight,
    footer: 'overxyz · módulo avisos',
  });
}

function buildLogsPayload(interaction) {
  const l = getGuild(interaction.guildId).logs;

  return buildPanel({
    title: '📋 Logs do servidor',
    description:
      'Escolha o canal onde o bot salva:\n' +
      '• `over!clear` (transcript TXT/HTML)\n' +
      '• mensagens apagadas (com anexos)\n' +
      '• entrar / sair / trocar de call\n' +
      '• troca de foto de perfil',
    fields: [
      {
        name: 'Canal de logs',
        value: l.channelId ? `<#${l.channelId}>` : '_não definido_',
      },
    ],
    rows: [
      buildModuleSelect('Trocar módulo…'),
      new ActionRowBuilder().addComponents(backButton('dash_home')),
      new ActionRowBuilder().addComponents(
        new ChannelSelectMenuBuilder()
          .setCustomId('logs_channel')
          .setPlaceholder('Selecionar canal de logs')
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
      ),
    ],
    accent: theme.dark,
    footer: 'overxyz · módulo logs',
  });
}

function panelFor(module, interaction) {
  if (module === 'welcome') return buildWelcomePayload(interaction);
  if (module === 'tickets') return buildTicketsPayload(interaction);
  if (module === 'avisos') return buildAvisosPayload(interaction);
  if (module === 'logs') return buildLogsPayload(interaction);
  return buildHomePayload(interaction);
}

async function refreshPanel(interaction, module) {
  const payload = asUpdate(panelFor(module, interaction));
  if (interaction.isMessageComponent() && !interaction.replied && !interaction.deferred) {
    return interaction.update(payload);
  }
  if (interaction.message?.editable) {
    await interaction.message.edit(payload).catch(() => null);
  }
  return null;
}

async function handleDashboardSelect(interaction) {
  const value = interaction.values[0];
  if (!['welcome', 'tickets', 'avisos', 'logs'].includes(value)) {
    return interaction.update(asUpdate(buildHomePayload(interaction)));
  }
  return interaction.update(asUpdate(panelFor(value, interaction)));
}

async function handleDashHome(interaction) {
  return interaction.update(asUpdate(buildHomePayload(interaction)));
}

async function handleWelcomeButtons(interaction) {
  if (interaction.customId === 'welcome_toggle') {
    updateGuild(interaction.guildId, (cfg) => {
      cfg.welcome.enabled = !cfg.welcome.enabled;
      return cfg;
    });
    return refreshPanel(interaction, 'welcome');
  }

  if (interaction.customId === 'welcome_message') {
    const cfg = getGuild(interaction.guildId);
    const modal = new ModalBuilder()
      .setCustomId('welcome_message_modal')
      .setTitle('overxyz · mensagem de bem-vindo');

    const input = new TextInputBuilder()
      .setCustomId('welcome_msg')
      .setLabel('Mensagem ({user} {server} {count})')
      .setStyle(TextInputStyle.Paragraph)
      .setRequired(true)
      .setMaxLength(1000)
      .setValue(cfg.welcome.message.slice(0, 1000));

    modal.addComponents(new ActionRowBuilder().addComponents(input));
    return interaction.showModal(modal);
  }
}

async function handleTicketButtons(interaction) {
  if (interaction.customId === 'tickets_toggle') {
    updateGuild(interaction.guildId, (cfg) => {
      cfg.tickets.enabled = !cfg.tickets.enabled;
      return cfg;
    });
    return refreshPanel(interaction, 'tickets');
  }

  if (interaction.customId === 'tickets_mode') {
    updateGuild(interaction.guildId, (cfg) => {
      cfg.tickets.mode = cfg.tickets.mode === 'thread' ? 'channel' : 'thread';
      return cfg;
    });
    return refreshPanel(interaction, 'tickets');
  }

  if (interaction.customId === 'tickets_image') {
    const cfg = getGuild(interaction.guildId);
    const modal = new ModalBuilder()
      .setCustomId('tickets_image_modal')
      .setTitle('overxyz · imagem do painel');

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('tickets_image_url')
          .setLabel('URL da imagem (vazio = remover)')
          .setStyle(TextInputStyle.Short)
          .setRequired(false)
          .setMaxLength(500)
          .setPlaceholder('https://...')
          .setValue((cfg.tickets.panelImage || '').slice(0, 500))
      )
    );

    return interaction.showModal(modal);
  }

  if (interaction.customId === 'tickets_send_panel') {
    const cfg = getGuild(interaction.guildId);
    if (!cfg.tickets.enabled) {
      return interaction.reply({
        content: '❌ Ative o módulo de suporte primeiro.',
        ephemeral: true,
      });
    }

    const { ticketsConfigured, buildSupportPanel } = require('./tickets');
    if (!ticketsConfigured(cfg.tickets)) {
      return interaction.reply({
        content:
          cfg.tickets.mode === 'thread'
            ? '❌ Configure o **canal de tópicos** e o **cargo de suporte** antes.'
            : '❌ Configure a **categoria** e o **cargo de suporte** antes.',
        ephemeral: true,
      });
    }

    await interaction.channel.send(buildSupportPanel(interaction.guildId));
    updateGuild(interaction.guildId, (c) => {
      c.tickets.panelChannelId = interaction.channel.id;
      return c;
    });

    return refreshPanel(interaction, 'tickets');
  }

  if (interaction.customId === 'avisos_toggle_everyone') {
    updateGuild(interaction.guildId, (cfg) => {
      cfg.avisos.mentionEveryone = !cfg.avisos.mentionEveryone;
      return cfg;
    });
    return refreshPanel(interaction, 'avisos');
  }
}

async function handleSelectMenus(interaction) {
  const id = interaction.customId;
  const selected = interaction.values[0];

  const map = {
    welcome_channel: { path: 'welcome', key: 'channelId', module: 'welcome' },
    welcome_role: { path: 'welcome', key: 'roleId', module: 'welcome' },
    tickets_category: { path: 'tickets', key: 'categoryId', module: 'tickets' },
    tickets_parent: { path: 'tickets', key: 'parentChannelId', module: 'tickets' },
    tickets_support_role: { path: 'tickets', key: 'supportRoleId', module: 'tickets' },
    tickets_log: { path: 'tickets', key: 'logChannelId', module: 'tickets' },
    avisos_channel: { path: 'avisos', key: 'channelId', module: 'avisos' },
    logs_channel: { path: 'logs', key: 'channelId', module: 'logs' },
  };

  const meta = map[id];
  if (!meta) return false;

  updateGuild(interaction.guildId, (cfg) => {
    cfg[meta.path][meta.key] = selected;
    return cfg;
  });

  await interaction.update(asUpdate(panelFor(meta.module, interaction)));
  return true;
}

async function handleWelcomeModal(interaction) {
  const msg = interaction.fields.getTextInputValue('welcome_msg');
  updateGuild(interaction.guildId, (cfg) => {
    cfg.welcome.message = msg;
    return cfg;
  });

  await interaction.deferUpdate();
  if (interaction.message?.editable) {
    await interaction.message
      .edit(asUpdate(buildWelcomePayload(interaction)))
      .catch(() => null);
  }
}

async function handleTicketsImageModal(interaction) {
  const raw = (interaction.fields.getTextInputValue('tickets_image_url') || '').trim();

  if (raw) {
    try {
      const u = new URL(raw);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') {
        return interaction.reply({
          content: '❌ Use uma URL começando com `http://` ou `https://`.',
          ephemeral: true,
        });
      }
    } catch {
      return interaction.reply({
        content: '❌ URL inválida.',
        ephemeral: true,
      });
    }
  }

  updateGuild(interaction.guildId, (cfg) => {
    cfg.tickets.panelImage = raw || null;
    return cfg;
  });

  await interaction.deferUpdate();
  if (interaction.message?.editable) {
    await interaction.message
      .edit(asUpdate(buildTicketsPayload(interaction)))
      .catch(() => null);
  }

  return interaction.followUp({
    content: raw ? '✅ Imagem do painel salva. Reenvie o painel para aplicar.' : '✅ Imagem removida.',
    ephemeral: true,
  });
}

module.exports = {
  buildHomePayload,
  buildWelcomePayload,
  buildTicketsPayload,
  buildAvisosPayload,
  buildLogsPayload,
  handleDashboardSelect,
  handleDashHome,
  handleWelcomeButtons,
  handleTicketButtons,
  handleSelectMenus,
  handleWelcomeModal,
  handleTicketsImageModal,
};
