const {
  Client,
  GatewayIntentBits,
  Partials,
  Collection,
} = require('discord.js');
const fs = require('fs');
const path = require('path');
const config = require('./config');

if (!config.token) {
  console.error('❌ DISCORD_TOKEN não definido. Copie .env.example para .env e preencha.');
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.DirectMessages,
  ],
  partials: [
    Partials.Channel,
    Partials.Message,
    Partials.GuildMember,
    Partials.User,
  ],
});

client.slashCommands = new Collection();
client.prefixCommands = new Collection();

// Slash commands
const slashPath = path.join(__dirname, 'commands', 'slash');
for (const file of fs.readdirSync(slashPath).filter((f) => f.endsWith('.js'))) {
  const command = require(path.join(slashPath, file));
  if (command.data?.name) {
    client.slashCommands.set(command.data.name, command);
    console.log(`✓ Slash: /${command.data.name}`);
  }
}

// Prefix commands
const prefixPath = path.join(__dirname, 'commands', 'prefix');
for (const file of fs.readdirSync(prefixPath).filter((f) => f.endsWith('.js'))) {
  const command = require(path.join(prefixPath, file));
  if (command.name) {
    client.prefixCommands.set(command.name, command);
    console.log(`✓ Prefixo: ${config.prefix}${command.name}`);
  }
}

// Events
const eventsPath = path.join(__dirname, 'events');
for (const file of fs.readdirSync(eventsPath).filter((f) => f.endsWith('.js'))) {
  const event = require(path.join(eventsPath, file));
  if (event.once) {
    client.once(event.name, (...args) => event.execute(...args, client));
  } else {
    client.on(event.name, (...args) => event.execute(...args, client));
  }
  console.log(`✓ Evento: ${event.name}`);
}

client.login(config.token);
