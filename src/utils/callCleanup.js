const { getGuild, updateGuild } = require('./store');

const TEN_DAYS_MS = 10 * 24 * 60 * 60 * 1000;

function touchCallActivity(guildId, channelId) {
  updateGuild(guildId, (cfg) => {
    const call = cfg.calls?.active?.[channelId];
    if (!call) return cfg;
    cfg.calls.active[channelId] = {
      ...call,
      lastActivityAt: new Date().toISOString(),
    };
    return cfg;
  });
}

function callInactiveSince(call) {
  const raw = call.lastActivityAt || call.createdAt;
  if (!raw) return Date.now();
  const t = Date.parse(raw);
  return Number.isFinite(t) ? t : Date.now();
}

/**
 * Apaga calls sem atividade há mais de 10 dias.
 */
async function purgeInactiveCalls(client) {
  const now = Date.now();

  for (const guild of client.guilds.cache.values()) {
    const cfg = getGuild(guild.id);
    const active = cfg.calls?.active || {};
    const entries = Object.entries(active);
    if (!entries.length) continue;

    for (const [channelId, call] of entries) {
      const last = callInactiveSince(call);
      if (now - last < TEN_DAYS_MS) continue;

      const channel = await guild.channels.fetch(channelId).catch(() => null);
      // Se o canal ainda tem gente, só renova atividade
      if (channel?.members?.size > 0) {
        touchCallActivity(guild.id, channelId);
        continue;
      }

      updateGuild(guild.id, (c) => {
        delete c.calls.active[channelId];
        return c;
      });

      if (channel) {
        await channel
          .delete('Call overxyz inativa há mais de 10 dias')
          .catch(() => null);
        console.log(
          `🗑️ Call inativa removida: ${channel.name} (${channelId}) em ${guild.name}`
        );
      }
    }
  }
}

function startCallInactivityWatcher(client) {
  // Checa na subida e a cada 1h
  purgeInactiveCalls(client).catch((err) =>
    console.error('Erro ao limpar calls inativas:', err)
  );

  const hour = 60 * 60 * 1000;
  setInterval(() => {
    purgeInactiveCalls(client).catch((err) =>
      console.error('Erro ao limpar calls inativas:', err)
    );
  }, hour);
}

module.exports = {
  TEN_DAYS_MS,
  touchCallActivity,
  purgeInactiveCalls,
  startCallInactivityWatcher,
};
