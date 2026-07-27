const {
  StringSelectMenuBuilder,
  ChannelType,
  PermissionFlagsBits,
  ActionRowBuilder,
} = require('discord.js');
const { getGuild, updateGuild } = require('../utils/store');
const {
  theme,
  buildPublicPanel,
  grayButton,
} = require('../utils/ui');

const TICKET_TYPES = {
  duvidas: {
    id: 'duvidas',
    label: 'Dúvidas',
    description: 'Tire dúvidas com a equipe de suporte',
    channelPrefix: 'duvida',
    welcome:
      'Conte sua dúvida com o máximo de detalhes possível.\nA equipe de suporte vai te responder por aqui.',
  },
  parcerias: {
    id: 'parcerias',
    label: 'Parcerias',
    description: 'Propostas de parceria e colaborações',
    channelPrefix: 'parceria',
    welcome:
      'Descreva sua proposta de parceria (quem você é, o que oferece e o que busca).\nA equipe analisará e retornará neste canal.',
  },
};

function parseTicketTopic(topic) {
  if (!topic?.startsWith('ticket:')) return null;
  const parts = topic.split(':');
  return {
    ownerId: parts[1] || null,
    type: parts[2] && TICKET_TYPES[parts[2]] ? parts[2] : null,
  };
}

function registerTicket(guildId, channelId, ownerId, typeId) {
  updateGuild(guildId, (c) => {
    c.tickets.active[channelId] = { ownerId, typeId };
    return c;
  });
}

function unregisterTicket(guildId, channelId) {
  updateGuild(guildId, (c) => {
    delete c.tickets.active[channelId];
    return c;
  });
}

function getTicketMeta(guildId, channelId, topic) {
  const cfg = getGuild(guildId);
  const fromStore = cfg.tickets.active?.[channelId];
  if (fromStore) {
    return {
      ownerId: fromStore.ownerId,
      type: fromStore.typeId && TICKET_TYPES[fromStore.typeId] ? fromStore.typeId : null,
    };
  }
  return parseTicketTopic(topic || '');
}

function findUserTicket(guild, tickets, userId) {
  for (const [id, meta] of Object.entries(tickets.active || {})) {
    if (meta.ownerId !== userId) continue;
    const ch = guild.channels.cache.get(id);
    if (ch) return ch;
  }

  if (tickets.mode === 'channel' && tickets.categoryId) {
    return guild.channels.cache.find((c) => {
      if (c.parentId !== tickets.categoryId) return false;
      const parsed = parseTicketTopic(c.topic || '');
      return parsed?.ownerId === userId;
    });
  }

  return null;
}

function sanitizeTicketNick(member, user) {
  const raw =
    member?.displayName ||
    member?.nickname ||
    user?.username ||
    'user';
  const clean = String(raw)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-_]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
  return clean || 'user';
}

function buildTicketChannelName(type, member, user) {
  const nick = sanitizeTicketNick(member, user);
  // nick na frente + prefixo do tipo (ex: rarexv-duvida)
  return `${nick}-${type.channelPrefix}`.slice(0, 100);
}

function ticketsConfigured(tickets) {
  if (!tickets.supportRoleId) return false;
  if (tickets.mode === 'thread') return Boolean(tickets.parentChannelId);
  return Boolean(tickets.categoryId);
}

function buildSupportPanel(guildId) {
  const image = guildId ? getGuild(guildId).tickets.panelImage : null;

  return buildPublicPanel({
    title: 'overxyz · Suporte',
    description:
      'Precisa de ajuda ou quer fechar uma parceria?\n' +
      'Escolha abaixo o tipo de atendimento — um atendimento privado será aberto com a equipe.\n\n' +
      '**Dúvidas** — servidor, regras, eventos…\n' +
      '**Parcerias** — colaboração e divulgação',
    image: image || null,
    rows: [
      new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId('ticket_type_select')
          .setPlaceholder('Selecione o tipo de suporte…')
          .addOptions(
            {
              label: TICKET_TYPES.duvidas.label,
              description: TICKET_TYPES.duvidas.description,
              value: 'duvidas',
            },
            {
              label: TICKET_TYPES.parcerias.label,
              description: TICKET_TYPES.parcerias.description,
              value: 'parcerias',
            }
          )
      ),
    ],
    accent: theme.black,
    footer: 'overxyz · suporte',
  });
}

async function createChannelTicket(interaction, type, cfg, channelName, counter) {
  const channel = await interaction.guild.channels.create({
    name: channelName,
    type: ChannelType.GuildText,
    parent: cfg.tickets.categoryId,
    topic: `ticket:${interaction.user.id}:${type.id}`,
    permissionOverwrites: [
      {
        id: interaction.guild.id,
        deny: [PermissionFlagsBits.ViewChannel],
      },
      {
        id: interaction.user.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.AttachFiles,
          PermissionFlagsBits.ReadMessageHistory,
        ],
      },
      {
        id: cfg.tickets.supportRoleId,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.AttachFiles,
          PermissionFlagsBits.ManageMessages,
          PermissionFlagsBits.ReadMessageHistory,
        ],
      },
      {
        id: interaction.client.user.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ManageChannels,
          PermissionFlagsBits.ManageMessages,
        ],
      },
    ],
  });

  registerTicket(interaction.guildId, channel.id, interaction.user.id, type.id);
  return channel;
}

async function createThreadTicket(interaction, type, cfg, channelName) {
  const parent = await interaction.guild.channels
    .fetch(cfg.tickets.parentChannelId)
    .catch(() => null);

  if (!parent?.isTextBased?.() || !parent.threads) {
    throw new Error('Canal de tópicos inválido');
  }

  const thread = await parent.threads.create({
    name: channelName.slice(0, 100),
    type: ChannelType.PrivateThread,
    invitable: false,
    reason: `Ticket overxyz · ${type.label} · ${interaction.user.tag}`,
  });

  await thread.members.add(interaction.user.id).catch(() => null);
  registerTicket(interaction.guildId, thread.id, interaction.user.id, type.id);
  return thread;
}

async function openTicket(interaction, typeId) {
  const type = TICKET_TYPES[typeId];
  if (!type) {
    return interaction.reply({ content: '❌ Tipo de ticket inválido.', ephemeral: true });
  }

  const cfg = getGuild(interaction.guildId);
  if (!cfg.tickets.enabled) {
    return interaction.reply({
      content: '❌ O sistema de suporte está desativado.',
      ephemeral: true,
    });
  }

  if (!ticketsConfigured(cfg.tickets)) {
    return interaction.reply({
      content:
        cfg.tickets.mode === 'thread'
          ? '❌ Configure o **canal de tópicos** e o **cargo de suporte**.'
          : '❌ Configure a **categoria** e o **cargo de suporte**.',
      ephemeral: true,
    });
  }

  const existing = findUserTicket(interaction.guild, cfg.tickets, interaction.user.id);
  if (existing) {
    return interaction.reply({
      content: `❌ Você já tem um ticket de suporte aberto: ${existing}`,
      ephemeral: true,
    });
  }

  await interaction.deferReply({ ephemeral: true });

  const counter = updateGuild(interaction.guildId, (c) => {
    c.tickets.counter = (c.tickets.counter || 0) + 1;
    return c;
  }).tickets.counter;

  const channelName = buildTicketChannelName(
    type,
    interaction.member,
    interaction.user
  );

  try {
    const mode = cfg.tickets.mode === 'thread' ? 'thread' : 'channel';
    const channel =
      mode === 'thread'
        ? await createThreadTicket(interaction, type, cfg, channelName)
        : await createChannelTicket(interaction, type, cfg, channelName, counter);

    await channel.send(
      buildPublicPanel({
        title: `${type.label} · ${interaction.member?.displayName || interaction.user.username}`,
        description:
          `${interaction.user} · <@&${cfg.tickets.supportRoleId}>\n\n` +
          `${type.welcome}`,
        fields: [{ name: 'Tipo', value: type.label }],
        rows: [
          new ActionRowBuilder().addComponents(
            grayButton('ticket_close', 'Fechar ticket', { emoji: '🔒' })
          ),
        ],
        accent: theme.dark,
        footer: 'overxyz · suporte',
      })
    );

    if (cfg.tickets.logChannelId) {
      const log = await interaction.guild.channels
        .fetch(cfg.tickets.logChannelId)
        .catch(() => null);
      if (log) {
        await log.send(
          buildPublicPanel({
            title: 'Ticket de suporte aberto',
            description: `${interaction.user} abriu ${channel}\n**Tipo:** ${type.label}\n**Modo:** ${mode === 'thread' ? 'tópico' : 'canal'}`,
            accent: theme.accentSoft,
            footer: 'overxyz · suporte',
          })
        );
      }
    }

    return interaction.editReply({
      content: `✅ Ticket de **${type.label}** criado: ${channel}`,
    });
  } catch (err) {
    console.error(err);
    return interaction.editReply({
      content:
        '❌ Falha ao criar o ticket. Verifique as permissões do bot ' +
        '(criar canais / criar tópicos privados).',
    });
  }
}

async function handleTicketTypeSelect(interaction) {
  if (interaction.customId !== 'ticket_type_select') return false;
  await openTicket(interaction, interaction.values[0]);
  return true;
}

async function closeTicket(interaction) {
  const cfg = getGuild(interaction.guildId);
  const parsed = getTicketMeta(
    interaction.guildId,
    interaction.channel.id,
    interaction.channel.topic || ''
  );

  if (!parsed?.ownerId) {
    return interaction.reply({
      content: '❌ Este canal não é um ticket de suporte.',
      ephemeral: true,
    });
  }

  const isTicketOwner = interaction.user.id === parsed.ownerId;
  const isSupport =
    cfg.tickets.supportRoleId &&
    interaction.member.roles.cache.has(cfg.tickets.supportRoleId);
  const isAdmin = interaction.member.permissions.has(PermissionFlagsBits.ManageChannels);

  if (!isTicketOwner && !isSupport && !isAdmin) {
    return interaction.reply({
      content: '❌ Só o autor do ticket ou a staff pode fechar.',
      ephemeral: true,
    });
  }

  const type = parsed.type ? TICKET_TYPES[parsed.type] : null;
  const channelId = interaction.channel.id;
  const ticketChannel = interaction.channel;

  await interaction.reply({
    content: '🔒 Gerando transcript e fechando o ticket…',
  });

  let ownerTag = parsed.ownerId;
  try {
    const ownerUser = await interaction.client.users.fetch(parsed.ownerId);
    ownerTag = ownerUser.tag;
  } catch {
    /* ignore */
  }

  if (cfg.tickets.logChannelId) {
    const log = await interaction.guild.channels
      .fetch(cfg.tickets.logChannelId)
      .catch(() => null);

    if (log?.isTextBased?.()) {
      try {
        const { buildTicketTranscriptFiles } = require('../utils/ticketTranscript');
        const { files, messagesCount } = await buildTicketTranscriptFiles(ticketChannel, {
          typeLabel: type?.label || parsed.type || '—',
          ownerId: parsed.ownerId,
          ownerTag,
          closedByTag: interaction.user.tag,
        });

        await log.send(
          buildPublicPanel({
            title: 'Ticket de suporte fechado',
            description:
              `**Canal:** \`#${ticketChannel.name}\`\n` +
              `**Fechado por:** ${interaction.user}\n` +
              (type ? `**Tipo:** ${type.label}\n` : '') +
              `**Autor:** <@${parsed.ownerId}>\n` +
              `**Mensagens:** ${messagesCount}\n\n` +
              'Transcript em **TXT** e **HTML** (imagens, figurinhas, docs e links).',
            accent: theme.accentLight,
            footer: 'overxyz · suporte',
          })
        );

        await log.send({
          content: `📎 Transcript de \`#${ticketChannel.name}\``,
          files,
        });
      } catch (err) {
        console.error('Erro ao gerar/enviar transcript:', err);
        await log
          .send(
            buildPublicPanel({
              title: 'Ticket fechado (sem transcript)',
              description:
                `${ticketChannel.name} fechado por ${interaction.user}` +
                (type ? `\n**Tipo:** ${type.label}` : '') +
                `\n\n❌ Falha ao gerar transcript: \`${err.message || 'erro'}\``,
              accent: theme.accentLight,
              footer: 'overxyz · suporte',
            })
          )
          .catch(() => null);
      }
    }
  }

  setTimeout(() => {
    unregisterTicket(interaction.guildId, channelId);
    ticketChannel.delete('Ticket overxyz fechado').catch(() => null);
  }, 4000);
}

module.exports = {
  TICKET_TYPES,
  ticketsConfigured,
  buildSupportPanel,
  openTicket,
  closeTicket,
  handleTicketTypeSelect,
};
