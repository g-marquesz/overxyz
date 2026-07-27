const {
  ChannelSelectMenuBuilder,
  RoleSelectMenuBuilder,
  StringSelectMenuBuilder,
  ChannelType,
  ActionRowBuilder,
} = require('discord.js');
const { getGuild, updateGuild } = require('../utils/store');
const { theme, buildPanel, asUpdate, backButton } = require('../utils/ui');

function formatChannelList(ids) {
  if (!ids?.length) return '_Nenhum (bloqueado em todos se a regra estiver ativa)_';
  return ids.map((id) => `<#${id}>`).join(', ');
}

function buildMainSelect(placeholder = 'Escolha o que deseja configurar…') {
  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId('sistema_select')
      .setPlaceholder(placeholder)
      .addOptions(
        {
          label: 'Canais de Links',
          description: 'Onde é permitido enviar links',
          value: 'links',
          emoji: { name: '🔗' },
        },
        {
          label: 'Canais de Comandos',
          description: 'Onde é permitido usar comandos de bot',
          value: 'comandos',
          emoji: { name: '⌨️' },
        },
        {
          label: 'Canais de Imagens',
          description: 'Onde é permitido enviar imagens/vídeos',
          value: 'imagens',
          emoji: { name: '🖼️' },
        },
        {
          label: 'Ativar/Desativar regras',
          description: 'Liga ou desliga o bloqueio automático',
          value: 'toggle',
          emoji: { name: '⚙️' },
        },
        {
          label: 'Cargo Bypass',
          description: 'Cargos isentos do bloqueio',
          value: 'bypass',
          emoji: { name: '✨' },
        }
      )
  );
}

function backRow() {
  return new ActionRowBuilder().addComponents(backButton('sistema_home'));
}

function buildHomePayload(interaction) {
  const s = getGuild(interaction.guildId).sistema;

  return buildPanel({
    title: 'overxyz · Sistema de Bloqueio',
    description:
      'Whitelist de **links**, **comandos** e **imagens**.\nA interface **atualiza sozinha** após cada mudança.',
    fields: [
      {
        name: `🔗 Links · ${s.enforceLinks ? 'ATIVO' : 'OFF'}`,
        value: formatChannelList(s.linkChannels),
      },
      {
        name: `⌨️ Comandos · ${s.enforceCommands ? 'ATIVO' : 'OFF'}`,
        value: formatChannelList(s.commandChannels),
      },
      {
        name: `🖼️ Imagens · ${s.enforceImages ? 'ATIVO' : 'OFF'}`,
        value: formatChannelList(s.imageChannels),
      },
      {
        name: '🚫 Canais bloqueados (over!block)',
        value: s.blockedChannels?.length
          ? s.blockedChannels.map((id) => `<#${id}>`).join(', ')
          : '_Nenhum_',
      },
      {
        name: '✨ Cargos bypass',
        value: s.bypassRoles?.length
          ? s.bypassRoles.map((id) => `<@&${id}>`).join(', ')
          : '_Nenhum (só staff)_',
      },
    ],
    rows: [
      new ActionRowBuilder().addComponents(backButton('config_home')),
      buildMainSelect(),
    ],
    accent: theme.black,
    footer: 'overxyz · atualiza automaticamente',
  });
}

function buildLinksPayload(interaction) {
  const s = getGuild(interaction.guildId).sistema;
  return buildPanel({
    title: '🔗 Canais — Links',
    description: 'Selecione onde **links são permitidos**.',
    fields: [
      {
        name: `Status · ${s.enforceLinks ? 'ATIVO' : 'OFF'}`,
        value: formatChannelList(s.linkChannels),
      },
    ],
    rows: [
      buildMainSelect('Trocar módulo…'),
      new ActionRowBuilder().addComponents(
        new ChannelSelectMenuBuilder()
          .setCustomId('sistema_set_links')
          .setPlaceholder('Selecione canais (pode vários)')
          .setMinValues(0)
          .setMaxValues(10)
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
      ),
      backRow(),
    ],
    accent: theme.accent,
  });
}

function buildComandosPayload(interaction) {
  const s = getGuild(interaction.guildId).sistema;
  return buildPanel({
    title: '⌨️ Canais — Comandos',
    description: 'Selecione onde **comandos de bot** são permitidos.',
    fields: [
      {
        name: `Status · ${s.enforceCommands ? 'ATIVO' : 'OFF'}`,
        value: formatChannelList(s.commandChannels),
      },
    ],
    rows: [
      buildMainSelect('Trocar módulo…'),
      new ActionRowBuilder().addComponents(
        new ChannelSelectMenuBuilder()
          .setCustomId('sistema_set_comandos')
          .setPlaceholder('Selecione canais (pode vários)')
          .setMinValues(0)
          .setMaxValues(10)
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
      ),
      backRow(),
    ],
    accent: theme.accentSoft,
  });
}

function buildImagensPayload(interaction) {
  const s = getGuild(interaction.guildId).sistema;
  return buildPanel({
    title: '🖼️ Canais — Imagens',
    description: 'Selecione onde **imagens/vídeos** são permitidos.',
    fields: [
      {
        name: `Status · ${s.enforceImages ? 'ATIVO' : 'OFF'}`,
        value: formatChannelList(s.imageChannels),
      },
    ],
    rows: [
      buildMainSelect('Trocar módulo…'),
      new ActionRowBuilder().addComponents(
        new ChannelSelectMenuBuilder()
          .setCustomId('sistema_set_imagens')
          .setPlaceholder('Selecione canais (pode vários)')
          .setMinValues(0)
          .setMaxValues(10)
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
      ),
      backRow(),
    ],
    accent: theme.accentLight,
  });
}

function buildTogglePayload(interaction) {
  const s = getGuild(interaction.guildId).sistema;
  return buildPanel({
    title: '⚙️ Regras de bloqueio',
    description: 'Escolha uma regra para alternar — o status atualiza na hora.',
    fields: [
      { name: '🔗 Links', value: s.enforceLinks ? '**ON**' : '**OFF**' },
      { name: '⌨️ Comandos', value: s.enforceCommands ? '**ON**' : '**OFF**' },
      { name: '🖼️ Imagens', value: s.enforceImages ? '**ON**' : '**OFF**' },
    ],
    rows: [
      buildMainSelect('Trocar módulo…'),
      new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId('sistema_toggle_rule')
          .setPlaceholder('Alternar regra…')
          .addOptions(
            { label: 'Alternar Links', value: 'links', emoji: { name: '🔗' } },
            { label: 'Alternar Comandos', value: 'comandos', emoji: { name: '⌨️' } },
            { label: 'Alternar Imagens', value: 'imagens', emoji: { name: '🖼️' } }
          )
      ),
      backRow(),
    ],
    accent: theme.gray,
  });
}

function buildBypassPayload(interaction) {
  const s = getGuild(interaction.guildId).sistema;
  return buildPanel({
    title: '✨ Cargo Bypass',
    description: 'Membros com estes cargos **não** são afetados pelo bloqueio.',
    fields: [
      {
        name: 'Cargos atuais',
        value: s.bypassRoles.length
          ? s.bypassRoles.map((id) => `<@&${id}>`).join(', ')
          : '_nenhum_',
      },
    ],
    rows: [
      buildMainSelect('Trocar módulo…'),
      new ActionRowBuilder().addComponents(
        new RoleSelectMenuBuilder()
          .setCustomId('sistema_set_bypass')
          .setPlaceholder('Selecione cargos isentos')
          .setMinValues(0)
          .setMaxValues(10)
      ),
      backRow(),
    ],
    accent: theme.dark,
  });
}

function panelFor(view, interaction) {
  if (view === 'links') return buildLinksPayload(interaction);
  if (view === 'comandos') return buildComandosPayload(interaction);
  if (view === 'imagens') return buildImagensPayload(interaction);
  if (view === 'toggle') return buildTogglePayload(interaction);
  if (view === 'bypass') return buildBypassPayload(interaction);
  return buildHomePayload(interaction);
}

async function handleSistemaSelect(interaction) {
  return interaction.update(asUpdate(panelFor(interaction.values[0], interaction)));
}

async function handleSistemaHome(interaction) {
  return interaction.update(asUpdate(buildHomePayload(interaction)));
}

async function handleSistemaChannelSets(interaction) {
  const map = {
    sistema_set_links: { key: 'linkChannels', view: 'links' },
    sistema_set_comandos: { key: 'commandChannels', view: 'comandos' },
    sistema_set_imagens: { key: 'imageChannels', view: 'imagens' },
  };
  const meta = map[interaction.customId];
  if (!meta) return false;

  updateGuild(interaction.guildId, (cfg) => {
    cfg.sistema[meta.key] = interaction.values;
    return cfg;
  });

  await interaction.update(asUpdate(panelFor(meta.view, interaction)));
  return true;
}

async function handleSistemaToggleRule(interaction) {
  if (interaction.customId !== 'sistema_toggle_rule') return false;

  const tipo = interaction.values[0];
  const keyMap = {
    links: 'enforceLinks',
    comandos: 'enforceCommands',
    imagens: 'enforceImages',
  };

  updateGuild(interaction.guildId, (cfg) => {
    cfg.sistema[keyMap[tipo]] = !cfg.sistema[keyMap[tipo]];
    return cfg;
  });

  await interaction.update(asUpdate(buildTogglePayload(interaction)));
  return true;
}

async function handleSistemaBypass(interaction) {
  if (interaction.customId !== 'sistema_set_bypass') return false;

  updateGuild(interaction.guildId, (cfg) => {
    cfg.sistema.bypassRoles = interaction.values;
    return cfg;
  });

  await interaction.update(asUpdate(buildBypassPayload(interaction)));
  return true;
}

module.exports = {
  buildHomePayload,
  handleSistemaSelect,
  handleSistemaHome,
  handleSistemaChannelSets,
  handleSistemaToggleRule,
  handleSistemaBypass,
};
