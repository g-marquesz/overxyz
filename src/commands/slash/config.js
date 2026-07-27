const { SlashCommandBuilder } = require('discord.js');
const { buildConfigHome } = require('../../handlers/config');
const { isOwner } = require('../../utils/helpers');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('config')
    .setDescription('overxyz · painel de configuração do servidor'),

  async execute(interaction) {
    if (!isOwner(interaction.user)) {
      return interaction.reply({
        content: '❌ Só o **dono do bot** pode usar `/config`.',
        ephemeral: true,
      });
    }
    await interaction.reply(buildConfigHome(interaction));
  },
};
