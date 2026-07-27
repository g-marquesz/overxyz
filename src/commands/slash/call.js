const { SlashCommandBuilder } = require('discord.js');
const { getGuild } = require('../../utils/store');
const { canCreateCall } = require('../../utils/helpers');
const { buildHomePayload } = require('../../handlers/call');
const { theme, buildPanel } = require('../../utils/ui');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('call')
    .setDescription('overxyz · criar e gerenciar sua call privada'),

  async execute(interaction) {
    const guildConfig = getGuild(interaction.guildId);

    if (!canCreateCall(interaction.member, guildConfig)) {
      return interaction.reply(
        buildPanel({
          title: '📞 Sem permissão',
          description:
            'Você **não pode** usar `/call`.\n\n' +
            'Peça ao **dono do bot** para te liberar com **`/setcall`**.',
          accent: theme.black,
          footer: 'overxyz · call',
        })
      );
    }

    await interaction.reply(await buildHomePayload(interaction));
  },
};
