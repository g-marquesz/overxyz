const { getGuild } = require('../utils/store');
const { theme, buildPublicPanel } = require('../utils/ui');

module.exports = {
  name: 'guildMemberAdd',
  async execute(member) {
    const cfg = getGuild(member.guild.id);
    if (!cfg.welcome.enabled || !cfg.welcome.channelId) return;

    const channel = await member.guild.channels.fetch(cfg.welcome.channelId).catch(() => null);
    if (!channel) return;

    const text = (cfg.welcome.message || '')
      .replaceAll('{user}', `${member}`)
      .replaceAll('{server}', member.guild.name)
      .replaceAll('{count}', String(member.guild.memberCount));

    await channel
      .send(
        buildPublicPanel({
          title: `Bem-vindo(a) a ${member.guild.name}`,
          description: `${member}\n\n${text}`,
          accent: theme.black,
          footer: `overxyz · ID ${member.id}`,
        })
      )
      .catch(() => null);

    if (cfg.welcome.roleId) {
      await member.roles.add(cfg.welcome.roleId).catch(() => null);
    }
  },
};
