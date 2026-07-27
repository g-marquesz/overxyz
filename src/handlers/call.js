const {
  StringSelectMenuBuilder,
  UserSelectMenuBuilder,
  ChannelType,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  PermissionFlagsBits,
  ActionRowBuilder,
  OverwriteType,
} = require('discord.js');
const { getGuild, updateGuild } = require('../utils/store');
const { canCreateCall } = require('../utils/helpers');
const {
  theme,
  buildPanel,
  asUpdate,
  grayButton,
  backButton,
  V2_EPHEMERAL,
} = require('../utils/ui');

function findOwnedCall(guildConfig, userId) {
  const active = guildConfig.calls?.active || {};
  return Object.entries(active).find(([, call]) => call.ownerId === userId) || null;
}

/** Call do usuário com canal ainda existindo (limpa fantasma se o canal sumiu) */
async function getOwnedActiveCall(guild, userId) {
  const cfg = getGuild(guild.id);
  const owned = findOwnedCall(cfg, userId);
  if (!owned) return null;

  const [channelId, call] = owned;
  const channel = await guild.channels.fetch(channelId).catch(() => null);
  if (!channel) {
    updateGuild(guild.id, (c) => {
      delete c.calls.active[channelId];
      return c;
    });
    return null;
  }
  return { channelId, call, channel };
}

/** Atualiza o painel após modal (evita Unknown Message em message.edit) */
async function refreshPanelAfterModal(interaction, channelIdHint = null) {
  const payload = asUpdate(await buildHomePayload(interaction, channelIdHint));
  try {
    await interaction.editReply(payload);
  } catch {
    try {
      if (interaction.message?.id) {
        await interaction.webhook.editMessage(interaction.message.id, payload);
      }
    } catch {
      await interaction
        .followUp({
          ...payload,
          flags: V2_EPHEMERAL,
        })
        .catch(() => null);
    }
  }
}

/** Só a call do próprio usuário — ninguém gerencia call alheia pelo /call */
function getManagedCall(interaction, channelIdHint = null) {
  const cfg = getGuild(interaction.guildId);
  const owned = findOwnedCall(cfg, interaction.user.id);
  if (!owned) return null;

  const [channelId, call] = owned;
  if (channelIdHint && channelIdHint !== channelId) return null;
  return { channelId, call };
}

function buildOverwritePayload(guild, call) {
  return [
    {
      id: guild.roles.everyone.id,
      type: OverwriteType.Role,
      deny: [PermissionFlagsBits.Connect, PermissionFlagsBits.ViewChannel],
    },
    {
      id: guild.members.me?.id || guild.client.user.id,
      type: OverwriteType.Member,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.Connect,
        PermissionFlagsBits.ManageChannels,
        PermissionFlagsBits.ManageRoles,
        PermissionFlagsBits.MoveMembers,
        PermissionFlagsBits.Speak,
      ],
    },
    {
      id: call.ownerId,
      type: OverwriteType.Member,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.Connect,
        PermissionFlagsBits.Speak,
        PermissionFlagsBits.Stream,
      ],
    },
    ...(call.allowedUsers || [])
      .filter((id) => id !== call.ownerId)
      .map((id) => ({
        id,
        type: OverwriteType.Member,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.Connect,
          PermissionFlagsBits.Speak,
          PermissionFlagsBits.Stream,
        ],
      })),
  ];
}

async function applyAllowList(channel, call, guild) {
  await channel.permissionOverwrites.set(buildOverwritePayload(guild, call));
}

/** Verifica permissões do bot no servidor / categoria */
function getMissingCallPermissions(guild, categoryId) {
  const me = guild.members.me;
  if (!me) return ['Bot não está no servidor corretamente'];

  const needed = [
    { bit: PermissionFlagsBits.ViewChannel, name: 'Ver Canais' },
    { bit: PermissionFlagsBits.ManageChannels, name: 'Gerenciar Canais' },
    { bit: PermissionFlagsBits.ManageRoles, name: 'Gerenciar Cargos' },
    { bit: PermissionFlagsBits.Connect, name: 'Conectar' },
    { bit: PermissionFlagsBits.MoveMembers, name: 'Mover Membros' },
  ];

  const missing = [];

  for (const n of needed) {
    if (!me.permissions.has(n.bit)) missing.push(n.name);
  }

  if (categoryId) {
    const category = guild.channels.cache.get(categoryId);
    if (!category) {
      missing.push('Categoria inválida (reconfigure no /setcall)');
    } else {
      const perms = category.permissionsFor(me);
      if (perms && !perms.has(PermissionFlagsBits.ManageChannels)) {
        missing.push(`Gerenciar Canais na categoria **${category.name}**`);
      }
      if (perms && !perms.has(PermissionFlagsBits.ViewChannel)) {
        missing.push(`Ver Canais na categoria **${category.name}**`);
      }
    }
  }

  return missing;
}

function formatMissingPerms(missing) {
  return (
    '❌ O bot **não tem permissão** para criar calls.\n\n' +
    'No Discord: **Configurações do servidor → Cargos → cargo do overxyz** e ative:\n' +
    missing.map((m) => `• ${m}`).join('\n') +
    '\n\n_Dica: você também pode dar **Administrador** só no cargo do bot para testar._'
  );
}

async function createVoiceCall(interaction, { nome, limite, categoryId }) {
  const owned = await getOwnedActiveCall(interaction.guild, interaction.user.id);
  if (owned) {
    const err = new Error('ALREADY_HAS_CALL');
    err.channelId = owned.channelId;
    throw err;
  }

  const missing = getMissingCallPermissions(interaction.guild, categoryId);
  if (missing.length) {
    const err = new Error('MISSING_PERMS');
    err.missing = missing;
    throw err;
  }

  const call = {
    ownerId: interaction.user.id,
    name: nome,
    userLimit: limite,
    allowedUsers: [interaction.user.id],
    createdAt: new Date().toISOString(),
    lastActivityAt: new Date().toISOString(),
  };

  const channel = await interaction.guild.channels.create({
    name: nome.slice(0, 100),
    type: ChannelType.GuildVoice,
    parent: categoryId,
    userLimit: limite,
    reason: `Call overxyz por ${interaction.user.tag}`,
    permissionOverwrites: buildOverwritePayload(interaction.guild, call),
  });

  return { channel, call };
}

function buildMainSelect(hasCall, canCreate) {
  const options = [];

  if (!hasCall && canCreate) {
    options.push({
      label: 'Criar call',
      description: 'Criar uma call privada (nome + limite)',
      value: 'criar',
      emoji: { name: '➕' },
    });
  }

  if (hasCall) {
    options.push(
      {
        label: 'Permitir entrar',
        description: 'Liberar alguém para entrar na call',
        value: 'permitir',
        emoji: { name: '✅' },
      },
      {
        label: 'Remover da call',
        description: 'Tirar permissão e expulsar da call',
        value: 'remover',
        emoji: { name: '🚫' },
      },
      {
        label: 'Alterar limite',
        description: 'Quantas pessoas podem entrar',
        value: 'limite',
        emoji: { name: '🔢' },
      },
      {
        label: 'Renomear call',
        description: 'Mudar o nome da call',
        value: 'nome',
        emoji: { name: '✏️' },
      },
      {
        label: 'Fechar call',
        description: 'Apagar a call permanentemente',
        value: 'fechar',
        emoji: { name: '🔒' },
      }
    );
  }

  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId('call_select')
      .setPlaceholder('Escolha o que deseja configurar…')
      .addOptions(options)
  );
}

async function buildHomePayload(interaction, channelIdHint = null) {
  const cfg = getGuild(interaction.guildId);
  const canCreate = canCreateCall(interaction.member, cfg);
  const managed = getManagedCall(interaction, channelIdHint);

  let channel = null;
  if (managed) {
    channel = await interaction.guild.channels.fetch(managed.channelId).catch(() => null);
    if (!channel) {
      updateGuild(interaction.guildId, (c) => {
        delete c.calls.active[managed.channelId];
        return c;
      });
    }
  }

  const hasCall = Boolean(channel && managed);
  const rows = [];

  if (!canCreate && !hasCall) {
    return buildPanel({
      title: '📞 Painel de Call',
      description:
        'Você **não tem permissão** para criar calls.\nPeça ao dono do bot: `/setcall`',
      accent: theme.black,
    });
  }

  if (!cfg.calls.categoryId && !hasCall) {
    return buildPanel({
      title: '📞 Painel de Call',
      description:
        'A categoria de calls ainda não foi definida.\nStaff: use `/setcall`',
      accent: theme.black,
    });
  }

  const fields = [];
  let description =
    'Use o **seletor abaixo**. O painel **atualiza sozinha** após cada ação.';

  if (!hasCall) {
    description =
      'Você ainda **não tem uma call ativa**.\nUse o seletor para **criar** uma call privada.';
    fields.push({ name: 'Status', value: 'Sem call' });
  } else {
    const call = managed.call;
    fields.push(
      { name: 'Canal', value: `${channel}` },
      {
        name: 'Limite',
        value: call.userLimit ? String(call.userLimit) : 'Sem limite',
      },
      { name: 'Dono', value: `<@${call.ownerId}>` },
      {
        name: 'Podem entrar',
        value: (call.allowedUsers || []).map((id) => `<@${id}>`).join(', ') || '_ninguém_',
      },
      {
        name: 'Dentro agora',
        value: channel.members.size
          ? [...channel.members.values()].map((m) => `${m}`).join(', ')
          : '_vazia_',
      }
    );
  }

  rows.push(buildMainSelect(hasCall, canCreate));

  return buildPanel({
    title: 'overxyz · Painel de Call',
    description,
    fields,
    rows,
    accent: theme.black,
    footer: 'overxyz · use o seletor abaixo',
  });
}

async function showAllowPanel(interaction, channelId) {
  const managed = getManagedCall(interaction, channelId);
  if (!managed) {
    return interaction.update(asUpdate(await buildHomePayload(interaction)));
  }

  const payload = buildPanel({
    title: '✅ Permitir entrar',
    description: `Selecione quem pode entrar em <#${managed.channelId}>.\nA lista **atualiza sozinha**.`,
    fields: [
      {
        name: 'Podem entrar agora',
        value:
          (managed.call.allowedUsers || []).map((id) => `<@${id}>`).join(', ') || '_ninguém_',
      },
    ],
    rows: [
      new ActionRowBuilder().addComponents(
        new UserSelectMenuBuilder()
          .setCustomId(`call_allow_user:${managed.channelId}`)
          .setPlaceholder('Selecione usuários para liberar')
          .setMinValues(1)
          .setMaxValues(10)
      ),
      new ActionRowBuilder().addComponents(backButton('call_home')),
    ],
    accent: theme.accentSoft,
  });

  return interaction.update(asUpdate(payload));
}

async function showRemovePanel(interaction, channelId) {
  const managed = getManagedCall(interaction, channelId);
  if (!managed) {
    return interaction.update(asUpdate(await buildHomePayload(interaction)));
  }

  const payload = buildPanel({
    title: '🚫 Remover da call',
    description: `Quem **não pode mais** entrar em <#${managed.channelId}> será expulso se estiver dentro.`,
    fields: [
      {
        name: 'Liberados agora',
        value:
          (managed.call.allowedUsers || [])
            .filter((id) => id !== managed.call.ownerId)
            .map((id) => `<@${id}>`)
            .join(', ') || '_só o dono_',
      },
    ],
    rows: [
      new ActionRowBuilder().addComponents(
        new UserSelectMenuBuilder()
          .setCustomId(`call_remove_user:${managed.channelId}`)
          .setPlaceholder('Selecione usuários para remover')
          .setMinValues(1)
          .setMaxValues(10)
      ),
      new ActionRowBuilder().addComponents(backButton('call_home')),
    ],
    accent: theme.accentLight,
  });

  return interaction.update(asUpdate(payload));
}

async function showCloseConfirm(interaction, channelId) {
  const managed = getManagedCall(interaction, channelId);
  if (!managed) {
    return interaction.update(asUpdate(await buildHomePayload(interaction)));
  }

  const payload = buildPanel({
    title: '🔒 Fechar call?',
    description: `Tem certeza que deseja apagar <#${managed.channelId}>?\nEsta ação **não pode ser desfeita**.`,
    rows: [
      new ActionRowBuilder().addComponents(
        grayButton(`call_close_yes:${managed.channelId}`, 'Sim, fechar'),
        backButton('call_home')
      ),
    ],
    accent: theme.black,
  });

  return interaction.update(asUpdate(payload));
}

async function handleCallSelect(interaction) {
  const value = interaction.values[0];
  const managed = getManagedCall(interaction, null);
  const channelId = managed?.channelId || null;

  if (value === 'home') {
    return interaction.update(asUpdate(await buildHomePayload(interaction, channelId)));
  }

  if (value === 'criar') {
    const cfg = getGuild(interaction.guildId);
    if (!canCreateCall(interaction.member, cfg)) {
      return interaction.reply({ content: '❌ Sem permissão.', ephemeral: true });
    }
    if (!cfg.calls.categoryId) {
      return interaction.reply({
        content: '❌ Categoria não configurada (`/setcall`).',
        ephemeral: true,
      });
    }

    const already = await getOwnedActiveCall(interaction.guild, interaction.user.id);
    if (already) {
      return interaction.update(
        asUpdate(await buildHomePayload(interaction, already.channelId))
      );
    }

    const modal = new ModalBuilder()
      .setCustomId('call_create_modal')
      .setTitle('overxyz · criar call');

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('call_nome')
          .setLabel('Nome da call')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(90)
          .setPlaceholder('Ex: Ranked Duo')
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('call_limite')
          .setLabel('Limite de pessoas (0 = sem limite)')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(2)
          .setValue('5')
      )
    );

    return interaction.showModal(modal);
  }

  if (!managed) {
    return interaction.update(asUpdate(await buildHomePayload(interaction)));
  }

  if (value === 'permitir') return showAllowPanel(interaction, channelId);
  if (value === 'remover') return showRemovePanel(interaction, channelId);
  if (value === 'fechar') return showCloseConfirm(interaction, channelId);

  if (value === 'limite') {
    const modal = new ModalBuilder()
      .setCustomId(`call_limit_modal:${channelId}`)
      .setTitle('overxyz · limite da call');
    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('call_limite')
          .setLabel('Limite (0 = sem limite)')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(2)
          .setValue(String(managed.call.userLimit || 0))
      )
    );
    return interaction.showModal(modal);
  }

  if (value === 'nome') {
    const modal = new ModalBuilder()
      .setCustomId(`call_name_modal:${channelId}`)
      .setTitle('overxyz · renomear call');
    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('call_nome')
          .setLabel('Novo nome')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(90)
          .setValue((managed.call.name || '').slice(0, 90))
      )
    );
    return interaction.showModal(modal);
  }
}

async function handleCallHome(interaction) {
  return interaction.update(asUpdate(await buildHomePayload(interaction)));
}

async function handleCallUserSelect(interaction) {
  const [action, channelId] = interaction.customId.split(':');
  const managed = getManagedCall(interaction, channelId);
  if (!managed) {
    return interaction.update(asUpdate(await buildHomePayload(interaction)));
  }

  const channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
  if (!channel) {
    updateGuild(interaction.guildId, (cfg) => {
      delete cfg.calls.active[channelId];
      return cfg;
    });
    return interaction.update(asUpdate(await buildHomePayload(interaction)));
  }

  const users = interaction.users;

  if (action === 'call_allow_user') {
    const next = new Set(managed.call.allowedUsers || []);
    for (const [, user] of users) {
      if (!user.bot) next.add(user.id);
    }
    const nextCall = { ...managed.call, allowedUsers: [...next] };
    await applyAllowList(channel, nextCall, interaction.guild);
    updateGuild(interaction.guildId, (cfg) => {
      cfg.calls.active[channelId] = nextCall;
      return cfg;
    });
    return showAllowPanel(interaction, channelId);
  }

  if (action === 'call_remove_user') {
    let next = [...(managed.call.allowedUsers || [])];
    for (const [, user] of users) {
      if (user.id === managed.call.ownerId) continue;
      next = next.filter((id) => id !== user.id);
      const member = channel.members.get(user.id);
      if (member?.voice?.channelId === channelId) {
        await member.voice.disconnect('Removido da call overxyz').catch(() => null);
      }
    }
    const nextCall = { ...managed.call, allowedUsers: next };
    await applyAllowList(channel, nextCall, interaction.guild);
    updateGuild(interaction.guildId, (cfg) => {
      cfg.calls.active[channelId] = nextCall;
      return cfg;
    });
    return showRemovePanel(interaction, channelId);
  }
}

async function handleCallButtons(interaction) {
  if (interaction.customId === 'call_home') {
    return handleCallHome(interaction);
  }

  if (interaction.customId.startsWith('call_close_yes:')) {
    const channelId = interaction.customId.split(':')[1];
    const managed = getManagedCall(interaction, channelId);
    if (!managed) {
      return interaction.update(asUpdate(await buildHomePayload(interaction)));
    }

    updateGuild(interaction.guildId, (cfg) => {
      delete cfg.calls.active[channelId];
      return cfg;
    });
    const channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
    if (channel) await channel.delete('Call overxyz fechada').catch(() => null);

    return interaction.update(asUpdate(await buildHomePayload(interaction)));
  }
}

async function handleCallModals(interaction) {
  if (interaction.customId === 'call_create_modal') {
    const cfg = getGuild(interaction.guildId);
    if (!canCreateCall(interaction.member, cfg) || !cfg.calls.categoryId) {
      return interaction.reply({ content: '❌ Não foi possível criar a call.', ephemeral: true });
    }

    const already = await getOwnedActiveCall(interaction.guild, interaction.user.id);
    if (already) {
      await interaction.deferUpdate();
      return refreshPanelAfterModal(interaction, already.channelId);
    }

    const nome = interaction.fields.getTextInputValue('call_nome').trim();
    const limiteRaw = interaction.fields.getTextInputValue('call_limite').trim();
    const limite = Math.max(0, Math.min(99, parseInt(limiteRaw, 10) || 0));

    await interaction.deferUpdate();

    try {
      const { channel, call } = await createVoiceCall(interaction, {
        nome,
        limite,
        categoryId: cfg.calls.categoryId,
      });

      updateGuild(interaction.guildId, (c) => {
        c.calls.active[channel.id] = call;
        return c;
      });

      return refreshPanelAfterModal(interaction, channel.id);
    } catch (err) {
      console.error('Erro ao criar call:', err);
      if (err.message === 'ALREADY_HAS_CALL') {
        return refreshPanelAfterModal(interaction, err.channelId);
      }
      if (err.message === 'MISSING_PERMS' && err.missing) {
        return interaction.followUp({
          content: formatMissingPerms(err.missing),
          ephemeral: true,
        });
      }
      const apiMsg = err?.rawError?.message || err?.message || 'erro desconhecido';
      return interaction.followUp({
        content:
          '❌ Falha ao criar a call.\n' +
          `Detalhe: \`${apiMsg}\``,
        ephemeral: true,
      });
    }
  }

  if (interaction.customId.startsWith('call_limit_modal:')) {
    const channelId = interaction.customId.split(':')[1];
    const managed = getManagedCall(interaction, channelId);
    if (!managed) {
      return interaction.reply({ content: '❌ Call não encontrada.', ephemeral: true });
    }

    const limiteRaw = interaction.fields.getTextInputValue('call_limite').trim();
    const limite = Math.max(0, Math.min(99, parseInt(limiteRaw, 10) || 0));
    const channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
    if (!channel) {
      return interaction.reply({ content: '❌ Canal não existe mais.', ephemeral: true });
    }

    await channel.setUserLimit(limite);
    updateGuild(interaction.guildId, (cfg) => {
      cfg.calls.active[channelId] = { ...managed.call, userLimit: limite };
      return cfg;
    });

    await interaction.deferUpdate();
    return refreshPanelAfterModal(interaction, channelId);
  }

  if (interaction.customId.startsWith('call_name_modal:')) {
    const channelId = interaction.customId.split(':')[1];
    const managed = getManagedCall(interaction, channelId);
    if (!managed) {
      return interaction.reply({ content: '❌ Call não encontrada.', ephemeral: true });
    }

    const nome = interaction.fields.getTextInputValue('call_nome').trim();
    const channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
    if (!channel) {
      return interaction.reply({ content: '❌ Canal não existe mais.', ephemeral: true });
    }

    await channel.setName(nome);
    updateGuild(interaction.guildId, (cfg) => {
      cfg.calls.active[channelId] = { ...managed.call, name: nome };
      return cfg;
    });

    await interaction.deferUpdate();
    return refreshPanelAfterModal(interaction, channelId);
  }
}

module.exports = {
  buildHomePayload,
  handleCallSelect,
  handleCallHome,
  handleCallUserSelect,
  handleCallButtons,
  handleCallModals,
};
