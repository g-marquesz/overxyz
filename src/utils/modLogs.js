const { getGuild } = require('./store');
const { theme, buildPublicPanel } = require('./ui');

/** IDs sendo apagados por over!clear — evita log duplicado em messageDelete */
const bulkClearIds = new Set();

function markClearing(ids) {
  for (const id of ids) bulkClearIds.add(id);
}

function unmarkClearing(ids) {
  for (const id of ids) bulkClearIds.delete(id);
}

function isClearing(id) {
  return bulkClearIds.has(id);
}

/**
 * @param {'clear'|'message'|'voice'|'avatar'} kind
 */
function resolveLogChannelId(guildId, kind) {
  const logs = getGuild(guildId).logs || {};
  const keyed = {
    clear: logs.clearChannelId,
    message: logs.messageChannelId,
    voice: logs.voiceChannelId,
    avatar: logs.avatarChannelId,
  };
  return keyed[kind] || logs.channelId || null;
}

async function getLogChannel(guild, kind) {
  const id = resolveLogChannelId(guild.id, kind);
  if (!id) return null;
  const channel = await guild.channels.fetch(id).catch(() => null);
  if (!channel?.isTextBased?.()) return null;
  return channel;
}

async function sendModLog(guild, kind, panelOpts, files = []) {
  const channel = await getLogChannel(guild, kind);
  if (!channel) return null;

  const payload = buildPublicPanel({
    accent: theme.dark,
    footer: 'overxyz · logs',
    ...panelOpts,
  });

  await channel.send(payload).catch(() => null);
  if (files?.length) {
    await channel
      .send({
        content: files.length === 1 ? '📎 Anexo do log' : '📎 Anexos do log',
        files,
      })
      .catch(() => null);
  }
  return channel;
}

module.exports = {
  markClearing,
  unmarkClearing,
  isClearing,
  resolveLogChannelId,
  getLogChannel,
  sendModLog,
};
