const {
  StringSelectMenuBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
} = require('discord.js');
const { getGuild } = require('../utils/store');
const { isOwner } = require('../utils/helpers');
const {
  theme,
  buildPanel,
  buildPublicPanel,
  asUpdate,
} = require('../utils/ui');
const { buildHomePayload: buildDashboardHome } = require('./dashboard');
const { buildHomePayload: buildSistemaHome } = require('./sistema');
const { buildForumsHome } = require('./forums');

function canConfig(interaction) {
  return isOwner(interaction.user);
}

function configSelect(placeholder = 'Escolha o que deseja configurar…') {
  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId('config_select')
      .setPlaceholder(placeholder)
      .addOptions(
        {
          label: 'Dashboard',
          description: 'Bem-vindo, tickets e avisos',
          value: 'dashboard',
          emoji: { name: '⚙️' },
        },
        {
          label: 'Sistema de bloqueio',
          description: 'Links, comandos e imagens',
          value: 'sistema',
          emoji: { name: '🛡️' },
        },
        {
          label: 'Fóruns',
          description: 'Criar fóruns e postar embeds com imagens',
          value: 'forums',
          emoji: { name: '🗂️' },
        },
        {
          label: 'Enviar aviso',
          description: 'Publicar um aviso no canal configurado',
          value: 'aviso',
          emoji: { name: '📢' },
        }
      )
  );
}

function buildConfigHome(interaction) {
  const g = getGuild(interaction.guildId);

  return buildPanel({
    title: 'overxyz · Configuração',
    description:
      'Configuração do servidor em **um só painel**.\n' +
      'Calls: use **`/setcall`** (permissões) e **`/call`** (criar call).\n' +
      'A interface **atualiza sozinha**.',
    fields: [
      {
        name: '⚙️ Dashboard',
        value: [
          g.welcome.enabled ? 'Bem-vindo ativo' : 'Bem-vindo off',
          g.tickets.enabled ? 'Tickets ativos' : 'Tickets off',
          g.avisos.channelId ? `Avisos em <#${g.avisos.channelId}>` : 'Avisos off',
        ].join(' · '),
      },
      {
        name: '🛡️ Sistema',
        value: [
          g.sistema.enforceLinks ? 'Links ON' : 'Links OFF',
          g.sistema.enforceCommands ? 'Cmds ON' : 'Cmds OFF',
          g.sistema.enforceImages ? 'Imgs ON' : 'Imgs OFF',
        ].join(' · '),
      },
      {
        name: '🗂️ Fóruns',
        value: g.forums.forumId
          ? `Alvo: <#${g.forums.forumId}>`
          : 'Nenhum fórum alvo',
      },
    ],
    rows: [configSelect()],
    accent: theme.black,
    footer: `overxyz · ${interaction.guild.name}`,
  });
}

async function handleConfigSelect(interaction) {
  if (!canConfig(interaction)) {
    return interaction.reply({ content: '❌ Sem permissão.', ephemeral: true });
  }

  const value = interaction.values[0];

  if (value === 'dashboard') {
    return interaction.update(asUpdate(buildDashboardHome(interaction)));
  }

  if (value === 'sistema') {
    return interaction.update(asUpdate(buildSistemaHome(interaction)));
  }

  if (value === 'forums') {
    return interaction.update(asUpdate(buildForumsHome(interaction)));
  }

  if (value === 'aviso') {
    const cfg = getGuild(interaction.guildId);
    if (!cfg.avisos.channelId) {
      return interaction.reply({
        content: '❌ Configure o canal de avisos em **Dashboard → Avisos** primeiro.',
        ephemeral: true,
      });
    }

    const modal = new ModalBuilder()
      .setCustomId('config_aviso_modal')
      .setTitle('overxyz · enviar aviso');

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('aviso_titulo')
          .setLabel('Título')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(100)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('aviso_mensagem')
          .setLabel('Mensagem')
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true)
          .setMaxLength(2000)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('aviso_everyone')
          .setLabel('Mencionar @everyone? (sim/nao)')
          .setStyle(TextInputStyle.Short)
          .setRequired(false)
          .setMaxLength(3)
          .setPlaceholder('nao')
      )
    );

    return interaction.showModal(modal);
  }
}

async function handleConfigHome(interaction) {
  return interaction.update(asUpdate(buildConfigHome(interaction)));
}

async function handleConfigAvisoModal(interaction) {
  const titulo = interaction.fields.getTextInputValue('aviso_titulo').trim();
  const mensagem = interaction.fields.getTextInputValue('aviso_mensagem').trim();
  const everyoneRaw = (interaction.fields.getTextInputValue('aviso_everyone') || '')
    .trim()
    .toLowerCase();

  const guildConfig = getGuild(interaction.guildId);
  const channelId = guildConfig.avisos.channelId;

  if (!channelId) {
    return interaction.reply({
      content: '❌ Canal de avisos não configurado.',
      ephemeral: true,
    });
  }

  const channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
  if (!channel) {
    return interaction.reply({
      content: '❌ Canal de avisos inválido.',
      ephemeral: true,
    });
  }

  let mention = guildConfig.avisos.mentionEveryone;
  if (everyoneRaw === 'sim' || everyoneRaw === 'yes' || everyoneRaw === 's') mention = true;
  if (
    everyoneRaw === 'nao' ||
    everyoneRaw === 'não' ||
    everyoneRaw === 'n' ||
    everyoneRaw === 'no'
  ) {
    mention = false;
  }

  await channel.send(
    buildPublicPanel({
      title: `📢 ${titulo}`,
      description: (mention ? '@everyone\n\n' : '') + mensagem,
      accent: theme.gray,
      footer: `overxyz · por ${interaction.user.tag}`,
    })
  );

  await interaction.deferUpdate();
  if (interaction.message?.editable) {
    await interaction.message.edit(asUpdate(buildConfigHome(interaction))).catch(() => null);
  }

  return interaction.followUp({
    content: `✅ Aviso enviado em ${channel}.`,
    ephemeral: true,
  });
}

module.exports = {
  buildConfigHome,
  handleConfigSelect,
  handleConfigHome,
  handleConfigAvisoModal,
};
