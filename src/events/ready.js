const { Events, ActivityType } = require('discord.js');
const { brand, ownerId, allowedGuildId } = require('../config');
const { leaveUnauthorizedGuilds } = require('../utils/guildGuard');
const { startCallInactivityWatcher } = require('../utils/callCleanup');

module.exports = {
  name: Events.ClientReady,
  once: true,
  async execute(client) {
    console.log(`✅ overxyz online como ${client.user.tag}`);
    console.log(`👑 Dono: ${ownerId}`);
    console.log(`🏠 Servidor permitido: ${allowedGuildId}`);
    console.log(`📊 Servidores: ${client.guilds.cache.size}`);

    await leaveUnauthorizedGuilds(client);

    console.log(`📊 Servidores (após filtro): ${client.guilds.cache.size}`);
    client.user.setActivity(brand.activity, { type: ActivityType.Watching });

    startCallInactivityWatcher(client);
  },
};
