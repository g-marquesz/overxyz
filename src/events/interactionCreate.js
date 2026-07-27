const { Events, InteractionType } = require('discord.js');
const {
  handleDashboardSelect,
  handleDashHome,
  handleWelcomeButtons,
  handleTicketButtons,
  handleSelectMenus,
  handleWelcomeModal,
  handleTicketsImageModal,
} = require('../handlers/dashboard');
const {
  handleSistemaSelect,
  handleSistemaHome,
  handleSistemaChannelSets,
  handleSistemaToggleRule,
  handleSistemaBypass,
} = require('../handlers/sistema');
const {
  handleConfigSelect,
  handleConfigHome,
  handleConfigAvisoModal,
} = require('../handlers/config');
const {
  handleForumsSelect,
  handleForumsMenus,
  handleForumsCreateModal,
  handleForumsPostModal,
} = require('../handlers/forums');
const { handleSetcallMenus } = require('../handlers/setcall');
const {
  handleCallSelect,
  handleCallHome,
  handleCallUserSelect,
  handleCallButtons,
  handleCallModals,
} = require('../handlers/call');
const { handleBanButtons } = require('../handlers/banConfirm');
const { openTicket, closeTicket, handleTicketTypeSelect } = require('../handlers/tickets');

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction, client) {
    try {
      if (interaction.isChatInputCommand()) {
        const command = client.slashCommands.get(interaction.commandName);
        if (!command) return;
        await command.execute(interaction);
        return;
      }

      if (interaction.isStringSelectMenu()) {
        if (interaction.customId === 'config_select') {
          return handleConfigSelect(interaction);
        }
        if (interaction.customId === 'forums_select') {
          return handleForumsSelect(interaction);
        }
        if (interaction.customId === 'dashboard_select') {
          return handleDashboardSelect(interaction);
        }
        if (interaction.customId === 'sistema_select') {
          return handleSistemaSelect(interaction);
        }
        if (interaction.customId === 'sistema_toggle_rule') {
          return handleSistemaToggleRule(interaction);
        }
        if (interaction.customId === 'call_select') {
          return handleCallSelect(interaction);
        }
        if (interaction.customId === 'ticket_type_select') {
          return handleTicketTypeSelect(interaction);
        }
      }

      if (interaction.isUserSelectMenu()) {
        if (
          interaction.customId.startsWith('call_allow_user:') ||
          interaction.customId.startsWith('call_remove_user:')
        ) {
          return handleCallUserSelect(interaction);
        }
        if (await handleSetcallMenus(interaction)) return;
      }

      if (interaction.isChannelSelectMenu() || interaction.isRoleSelectMenu()) {
        if (await handleForumsMenus(interaction)) return;
        if (await handleSetcallMenus(interaction)) return;
        if (await handleSistemaChannelSets(interaction)) return;
        if (await handleSistemaBypass(interaction)) return;
        const handled = await handleSelectMenus(interaction);
        if (handled) return;
      }

      if (interaction.isButton()) {
        const id = interaction.customId;
        if (id.startsWith('ban_confirm:') || id.startsWith('ban_cancel:')) {
          return handleBanButtons(interaction);
        }
        if (id === 'config_home') return handleConfigHome(interaction);
        if (id === 'dash_home') return handleDashHome(interaction);
        if (id === 'sistema_home') return handleSistemaHome(interaction);
        if (id === 'call_home' || id.startsWith('call_close_yes:')) {
          return handleCallButtons(interaction);
        }
        if (id === 'ticket_open') return openTicket(interaction, 'duvidas');
        if (id === 'ticket_close') return closeTicket(interaction);
        if (id.startsWith('welcome_')) return handleWelcomeButtons(interaction);
        if (
          id.startsWith('tickets_') ||
          id.startsWith('avisos_')
        ) {
          return handleTicketButtons(interaction);
        }
      }

      if (interaction.type === InteractionType.ModalSubmit) {
        if (interaction.customId === 'welcome_message_modal') {
          return handleWelcomeModal(interaction);
        }
        if (interaction.customId === 'tickets_image_modal') {
          return handleTicketsImageModal(interaction);
        }
        if (interaction.customId === 'config_aviso_modal') {
          return handleConfigAvisoModal(interaction);
        }
        if (interaction.customId === 'forums_create_modal') {
          return handleForumsCreateModal(interaction);
        }
        if (interaction.customId === 'forums_post_modal') {
          return handleForumsPostModal(interaction);
        }
        if (
          interaction.customId === 'call_create_modal' ||
          interaction.customId.startsWith('call_limit_modal:') ||
          interaction.customId.startsWith('call_name_modal:')
        ) {
          return handleCallModals(interaction);
        }
      }
    } catch (err) {
      console.error('Erro em interaction:', err);
      const payload = {
        content: '❌ overxyz: ocorreu um erro ao processar esta ação.',
        ephemeral: true,
      };
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp(payload).catch(() => null);
      } else {
        await interaction.reply(payload).catch(() => null);
      }
    }
  },
};
