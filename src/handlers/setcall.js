const {
  UserSelectMenuBuilder,
  ChannelSelectMenuBuilder,
  ChannelType,
  ActionRowBuilder,
} = require('discord.js');
const { getGuild, updateGuild } = require('../utils/store');
const { isOwner } = require('../utils/helpers');
const { theme, buildPanel, asUpdate } = require('../utils/ui');

function canManageSetcall(interaction) {
  return isOwner(interaction.user);
}

function buildSetcallHome(interaction) {
  const cfg = getGuild(interaction.guildId).calls;

  return buildPanel({
    title: 'overxyz · setcall',
    description:
      'Configure **quem pode usar `/call`** e em qual **categoria** as calls nascem.\n' +
      'Só o **dono do bot** usa este painel. Quem estiver na lista (e o dono) consegue abrir `/call`.\n\n' +
      '⚠️ O cargo do bot precisa de: **Ver Canais**, **Gerenciar Canais**, **Gerenciar Cargos**, **Conectar**, **Mover Membros**.',
    fields: [
      {
        name: 'Categoria',
        value: cfg.categoryId ? `<#${cfg.categoryId}>` : '_não definida_',
      },
      {
        name: 'Quem pode usar /call',
        value: cfg.creators?.length
          ? cfg.creators.map((id) => `<@${id}>`).join(', ')
          : '_ninguém liberado ainda (só staff/dono)_',
      },
      {
        name: 'Calls ativas',
        value: Object.keys(cfg.active || {}).length
          ? Object.entries(cfg.active)
              .map(([id, c]) => `<#${id}> · <@${c.ownerId}>`)
              .join('\n')
          : '_nenhuma_',
      },
    ],
    rows: [
      new ActionRowBuilder().addComponents(
        new ChannelSelectMenuBuilder()
          .setCustomId('setcall_category')
          .setPlaceholder('Selecionar categoria das calls')
          .addChannelTypes(ChannelType.GuildCategory)
      ),
      new ActionRowBuilder().addComponents(
        new UserSelectMenuBuilder()
          .setCustomId('setcall_add')
          .setPlaceholder('Liberar usuários para /call')
          .setMinValues(1)
          .setMaxValues(10)
      ),
      new ActionRowBuilder().addComponents(
        new UserSelectMenuBuilder()
          .setCustomId('setcall_remove')
          .setPlaceholder('Remover permissão de /call')
          .setMinValues(1)
          .setMaxValues(10)
      ),
    ],
    accent: theme.black,
    footer: 'overxyz · setcall',
  });
}

async function handleSetcallMenus(interaction) {
  const id = interaction.customId;
  if (id !== 'setcall_category' && id !== 'setcall_add' && id !== 'setcall_remove') {
    return false;
  }

  if (!canManageSetcall(interaction)) {
    return interaction.reply({ content: '❌ Sem permissão.', ephemeral: true });
  }

  if (id === 'setcall_category') {
    updateGuild(interaction.guildId, (cfg) => {
      cfg.calls.categoryId = interaction.values[0];
      return cfg;
    });
  }

  if (id === 'setcall_add') {
    updateGuild(interaction.guildId, (cfg) => {
      const set = new Set(cfg.calls.creators || []);
      for (const userId of interaction.values) set.add(userId);
      cfg.calls.creators = [...set];
      return cfg;
    });
  }

  if (id === 'setcall_remove') {
    updateGuild(interaction.guildId, (cfg) => {
      const remove = new Set(interaction.values);
      cfg.calls.creators = (cfg.calls.creators || []).filter((uid) => !remove.has(uid));
      return cfg;
    });
  }

  await interaction.update(asUpdate(buildSetcallHome(interaction)));
  return true;
}

module.exports = {
  buildSetcallHome,
  handleSetcallMenus,
  canManageSetcall,
};
