require('dotenv').config();
const { theme } = require('./utils/ui');

/** Identidade visual e de marca do bot */
const brand = {
  name: 'overxyz',
  displayName: 'overxyz',
  tagline: 'comunidade · moderação · tickets',
  prefix: process.env.PREFIX || 'over!',
  colors: {
    primary: theme.black,
    secondary: theme.dark,
    gray: theme.gray,
    white: theme.white,
    success: theme.accentSoft,
    error: theme.accentLight,
    info: theme.accent,
    warn: theme.gray,
  },
  footer: (extra = '') => (extra ? `overxyz · ${extra}` : 'overxyz'),
  activity: 'overxyz · /config',
};

module.exports = {
  token: process.env.DISCORD_TOKEN,
  clientId: process.env.CLIENT_ID,
  ownerId: process.env.OWNER_ID || '216279960795480067',
  /** Único servidor permitido — overclock.xyz */
  allowedGuildId: process.env.ALLOWED_GUILD_ID || '1530729278981935154',
  allowedGuildInvite: 'https://discord.gg/UjBb37h5qk',
  prefix: brand.prefix,
  brand,
  colors: brand.colors,
};
