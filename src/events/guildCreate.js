const { Events } = require('discord.js');
const { enforceAllowedGuild } = require('../utils/guildGuard');

module.exports = {
  name: Events.GuildCreate,
  async execute(guild) {
    await enforceAllowedGuild(guild);
  },
};
