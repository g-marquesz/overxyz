const config = require('../config');

/**
 * Sai de qualquer servidor que não seja o overclock.xyz.
 * @returns {Promise<boolean>} true se saiu / não é o servidor permitido
 */
async function enforceAllowedGuild(guild) {
  if (!guild?.id) return false;
  if (guild.id === config.allowedGuildId) return false;

  console.warn(
    `⛔ Servidor não autorizado: ${guild.name} (${guild.id}). Saindo…`
  );

  try {
    await guild.leave();
    console.log(`🚪 Saiu de ${guild.name} (${guild.id})`);
  } catch (err) {
    console.error(`Falha ao sair de ${guild.id}:`, err.message || err);
  }

  return true;
}

async function leaveUnauthorizedGuilds(client) {
  const tasks = [];
  for (const guild of client.guilds.cache.values()) {
    tasks.push(enforceAllowedGuild(guild));
  }
  await Promise.all(tasks);
}

module.exports = {
  enforceAllowedGuild,
  leaveUnauthorizedGuilds,
};
