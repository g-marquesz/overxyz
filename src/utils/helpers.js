const { PermissionFlagsBits } = require('discord.js');
const config = require('../config');

function isOwner(userOrMemberOrId) {
  if (!userOrMemberOrId) return false;
  const id =
    typeof userOrMemberOrId === 'string'
      ? userOrMemberOrId
      : userOrMemberOrId.id || userOrMemberOrId.user?.id;
  return Boolean(id && id === config.ownerId);
}

function isStaff(member) {
  if (!member) return false;
  if (isOwner(member)) return true;
  return (
    member.permissions.has(PermissionFlagsBits.Administrator) ||
    member.permissions.has(PermissionFlagsBits.ManageGuild) ||
    member.permissions.has(PermissionFlagsBits.ManageChannels)
  );
}

/** Comandos de moderação do bot: só o dono */
function canBan(member) {
  return isOwner(member);
}

/** Dono do bot ou usuário liberado em /setcall */
function canCreateCall(member, guildConfig) {
  if (!member) return false;
  if (isOwner(member)) return true;
  return Boolean(guildConfig?.calls?.creators?.includes(member.id));
}

/** Extrai ID de @user, <@id> ou snowflake puro */
function parseUserId(text, message) {
  const raw = (text || '').trim();
  const mention = raw.match(/^<@!?(\d+)>$/);
  if (mention) return mention[1];
  if (/^\d{17,20}$/.test(raw)) return raw;

  // Só usa a coleção de mentions se o texto não trouxe ID (ex.: reply)
  if (message?.mentions?.users?.size === 1) {
    return message.mentions.users.first().id;
  }
  return null;
}

/**
 * Motivo a partir de: `motivo: texto` ou resto dos args após o alvo.
 * Ex.: over!ban @user motivo: spam | over!ban @user spam
 */
function parseMotivo(args) {
  const joined = (args || []).join(' ').trim();
  if (!joined) return 'Sem motivo informado';
  const match = joined.match(/motivo\s*:\s*(.+)/i);
  if (match) {
    const reason = match[1].trim();
    return reason || 'Sem motivo informado';
  }
  return joined;
}

function hasBypass(member, configData) {
  if (!member) return false;
  if (isOwner(member)) return true;
  if (!configData?.sistema?.bypassRoles?.length) return false;
  return member.roles.cache.some((role) => configData.sistema.bypassRoles.includes(role.id));
}

function parseChannelMention(text, guild) {
  const mention = text?.match(/^<#(\d+)>$/);
  if (mention) return guild.channels.cache.get(mention[1]) || null;
  if (/^\d+$/.test(text || '')) return guild.channels.cache.get(text) || null;
  return (
    guild.channels.cache.find(
      (c) => c.name.toLowerCase() === (text || '').toLowerCase().replace(/^#/, '')
    ) || null
  );
}

function containsLink(content) {
  return /https?:\/\/|www\.|discord\.gg\/|discord\.com\/invite\//i.test(content || '');
}

function looksLikeBotCommand(content, prefix) {
  if (!content) return false;
  const trimmed = content.trim();
  if (prefix && trimmed.startsWith(prefix)) return true;
  return /^[/!$%.?=]/.test(trimmed);
}

function hasImageAttachment(message) {
  if (!message.attachments?.size) return false;
  return message.attachments.some((att) => {
    const type = att.contentType || '';
    if (type.startsWith('image/') || type.startsWith('video/')) return true;
    return /\.(png|jpe?g|gif|webp|mp4|webm|mov)$/i.test(att.name || '');
  });
}

module.exports = {
  isOwner,
  isStaff,
  canBan,
  canCreateCall,
  hasBypass,
  parseChannelMention,
  parseUserId,
  parseMotivo,
  containsLink,
  looksLikeBotCommand,
  hasImageAttachment,
};
