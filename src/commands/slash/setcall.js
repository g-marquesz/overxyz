const { SlashCommandBuilder } = require('discord.js');
const { buildSetcallHome } = require('../../handlers/setcall');
const { isOwner } = require('../../utils/helpers');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('setcall')
    .setDescription('overxyz · define quem pode usar /call e a categoria'),

  async execute(interaction) {
    if (!isOwner(interaction.user)) {
      return interaction.reply({
        content: '❌ Só o **dono do bot** pode usar `/setcall`.',
        ephemeral: true,
      });
    }
    await interaction.reply(buildSetcallHome(interaction));
  },
};
