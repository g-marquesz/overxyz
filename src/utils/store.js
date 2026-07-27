const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const GUILDS_FILE = path.join(DATA_DIR, 'guilds.json');

function ensureStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(GUILDS_FILE)) {
    fs.writeFileSync(GUILDS_FILE, '{}', 'utf8');
  }
}

function readAll() {
  ensureStore();
  try {
    return JSON.parse(fs.readFileSync(GUILDS_FILE, 'utf8'));
  } catch {
    return {};
  }
}

function writeAll(data) {
  ensureStore();
  fs.writeFileSync(GUILDS_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function defaultGuildConfig() {
  return {
    welcome: {
      enabled: false,
      channelId: null,
      message: 'Bem-vindo(a) {user} ao **{server}**! Você é o membro #{count}.',
      roleId: null,
    },
    tickets: {
      enabled: false,
      /** 'channel' = canal de texto na categoria | 'thread' = tópico privado */
      mode: 'channel',
      categoryId: null,
      parentChannelId: null,
      supportRoleId: null,
      panelChannelId: null,
      logChannelId: null,
      panelImage: null,
      counter: 0,
      /** { [channelOrThreadId]: { ownerId, typeId } } */
      active: {},
    },
    avisos: {
      channelId: null,
      mentionEveryone: false,
    },
    sistema: {
      // Canais onde links SÃO permitidos (whitelist). Se vazio, links liberados em todos.
      linkChannels: [],
      // Canais onde comandos de bot/prefixo SÃO permitidos
      commandChannels: [],
      // Canais onde imagens/anexos SÃO permitidos
      imageChannels: [],
      // Se true, aplica bloqueio automático nas mensagens
      enforceLinks: false,
      enforceCommands: false,
      enforceImages: false,
      // Canais bloqueados manualmente (over!block)
      blockedChannels: [],
      // Cargos isentos da moderação automática
      bypassRoles: [],
    },
    // Histórico de bans: { [userId]: BanRecord }
    bans: {},
    // Calls temporárias
    calls: {
      categoryId: null,
      creators: [], // quem pode usar /call
      active: {}, // { [voiceChannelId]: CallRecord }
    },
    // Fóruns gerenciados pelo bot
    forums: {
      categoryId: null, // categoria onde novos fóruns nascem
      forumId: null, // fórum alvo para posts
      createdIds: [], // fóruns criados pelo bot
    },
    // Logs do servidor (clear, deletes, voz, avatar)
    logs: {
      channelId: null, // canal geral (fallback)
      clearChannelId: null,
      messageChannelId: null,
      voiceChannelId: null,
      avatarChannelId: null,
    },
  };
}

function getGuild(guildId) {
  const all = readAll();
  if (!all[guildId]) {
    all[guildId] = defaultGuildConfig();
    writeAll(all);
  }
  // Merge defaults for missing keys (upgrades)
  const merged = {
    ...defaultGuildConfig(),
    ...all[guildId],
    welcome: { ...defaultGuildConfig().welcome, ...(all[guildId].welcome || {}) },
    tickets: {
      ...defaultGuildConfig().tickets,
      ...(all[guildId].tickets || {}),
      active: { ...(all[guildId].tickets?.active || {}) },
    },
    avisos: { ...defaultGuildConfig().avisos, ...(all[guildId].avisos || {}) },
    sistema: { ...defaultGuildConfig().sistema, ...(all[guildId].sistema || {}) },
    bans: { ...(all[guildId].bans || {}) },
    calls: {
      ...defaultGuildConfig().calls,
      ...(all[guildId].calls || {}),
      creators: [...(all[guildId].calls?.creators || [])],
      active: { ...(all[guildId].calls?.active || {}) },
    },
    forums: {
      ...defaultGuildConfig().forums,
      ...(all[guildId].forums || {}),
      createdIds: [...(all[guildId].forums?.createdIds || [])],
    },
    logs: {
      ...defaultGuildConfig().logs,
      ...(all[guildId].logs || {}),
    },
  };
  return merged;
}

function updateGuild(guildId, updater) {
  const all = readAll();
  const current = getGuild(guildId);
  const next = typeof updater === 'function' ? updater(current) : { ...current, ...updater };
  all[guildId] = next;
  writeAll(all);
  return next;
}

module.exports = {
  getGuild,
  updateGuild,
  defaultGuildConfig,
};
