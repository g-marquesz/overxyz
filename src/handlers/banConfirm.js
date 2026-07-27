const { PermissionFlagsBits, ActionRowBuilder } = require('discord.js');
const { updateGuild } = require('../utils/store');
const {
  theme,
  buildPublicPanel,
  asUpdate,
  grayButton,
} = require('../utils/ui');

/** pendingBanId -> { guildId, userId, tag, reason, moderatorId, expiresAt } */
const pendingBans = new Map();

function pendingKey(moderatorId, targetId) {
  return `${moderatorId}:${targetId}`;
}

function storePending(data) {
  const key = pendingKey(data.moderatorId, data.userId);
  pendingBans.set(key, { ...data, expiresAt: Date.now() + 60_000 });
  setTimeout(() => {
    const cur = pendingBans.get(key);
    if (cur && cur.expiresAt <= Date.now()) pendingBans.delete(key);
  }, 65_000);
  return key;
}

function buildConfirmPanel({ user, reason, moderator }) {
  return buildPublicPanel({
    title: 'Confirmar ban?',
    description:
      'Revise os dados abaixo antes de confirmar.\n' +
      'Esta ação **não pode ser desfeita** facilmente.',
    fields: [
      {
        name: 'Usuário',
        value: `${user} · **${user.tag}**\nID: \`${user.id}\``,
      },
      { name: 'Moderador', value: `${moderator}` },
      { name: 'Motivo', value: reason },
    ],
    rows: [
      new ActionRowBuilder().addComponents(
        grayButton(`ban_confirm:${user.id}`, 'Confirmar ban', { emoji: '✅' }),
        grayButton(`ban_cancel:${user.id}`, 'Cancelar', { emoji: '❌' })
      ),
    ],
    accent: theme.gray,
    footer: 'overxyz · expira em 60s · só você vê (DM)',
  });
}

async function executeBan(guild, { userId, tag, reason, moderatorId, moderatorTag, user }) {
  if (user) {
    await user
      .send(
        buildPublicPanel({
          title: `Você foi banido de ${guild.name}`,
          fields: [{ name: 'Motivo', value: reason }],
          accent: theme.black,
        })
      )
      .catch(() => null);
  }

  await guild.members.ban(userId, {
    reason: `${reason} | por ${moderatorTag} (${moderatorId})`,
    deleteMessageSeconds: 0,
  });

  updateGuild(guild.id, (cfg) => {
    cfg.bans[userId] = {
      userId,
      tag,
      reason,
      moderatorId,
      moderatorTag,
      bannedAt: new Date().toISOString(),
      active: true,
      unbanReason: null,
      unbannedBy: null,
      unbannedByTag: null,
      unbannedAt: null,
    };
    return cfg;
  });
}

async function handleBanButtons(interaction) {
  const id = interaction.customId;
  if (!id.startsWith('ban_confirm:') && !id.startsWith('ban_cancel:')) {
    return false;
  }

  const targetId = id.split(':')[1];
  const key = pendingKey(interaction.user.id, targetId);
  const pending = pendingBans.get(key);

  if (!pending) {
    return interaction.update(
      asUpdate(
        buildPublicPanel({
          title: 'Confirmação expirada',
          description: 'Este pedido de ban expirou ou já foi usado. Rode o comando novamente.',
          accent: theme.gray,
        })
      )
    );
  }

  if (pending.moderatorId !== interaction.user.id) {
    return interaction.reply({
      content: '❌ Só quem executou o comando pode confirmar ou cancelar.',
      ephemeral: true,
    });
  }

  if (id.startsWith('ban_cancel:')) {
    pendingBans.delete(key);
    return interaction.update(
      asUpdate(
        buildPublicPanel({
          title: 'Ban cancelado',
          description: `O ban de **${pending.tag}** (\`${pending.userId}\`) foi cancelado.`,
          accent: theme.accentSoft,
        })
      )
    );
  }

  pendingBans.delete(key);

  const guild =
    interaction.guild ||
    (await interaction.client.guilds.fetch(pending.guildId).catch(() => null));

  if (!guild) {
    return interaction.update(
      asUpdate(
        buildPublicPanel({
          title: 'Falha',
          description: 'Não encontrei o servidor deste ban.',
          accent: theme.black,
        })
      )
    );
  }

  const me = guild.members.me || (await guild.members.fetchMe().catch(() => null));
  if (!me?.permissions?.has(PermissionFlagsBits.BanMembers)) {
    return interaction.update(
      asUpdate(
        buildPublicPanel({
          title: 'Falha',
          description: 'Eu preciso da permissão **Banir Membros**.',
          accent: theme.black,
        })
      )
    );
  }

  try {
    const user = await interaction.client.users.fetch(pending.userId).catch(() => null);
    await executeBan(guild, {
      ...pending,
      user,
      moderatorTag: interaction.user.tag,
    });

    return interaction.update(
      asUpdate(
        buildPublicPanel({
          title: 'Usuário banido',
          fields: [
            { name: 'Usuário', value: `${pending.tag} (\`${pending.userId}\`)` },
            { name: 'Moderador', value: `${interaction.user}` },
            { name: 'Motivo', value: pending.reason },
            { name: 'Servidor', value: guild.name },
          ],
          accent: theme.black,
        })
      )
    );
  } catch (err) {
    console.error(err);
    return interaction.update(
      asUpdate(
        buildPublicPanel({
          title: 'Falha ao banir',
          description: 'Verifique permissões e hierarquia de cargos.',
          accent: theme.black,
        })
      )
    );
  }
}

module.exports = {
  storePending,
  buildConfirmPanel,
  handleBanButtons,
};
