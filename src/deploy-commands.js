const { REST, Routes } = require('discord.js');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const token = process.env.DISCORD_TOKEN;
const clientId = process.env.CLIENT_ID;

if (!token || !clientId) {
  console.error('❌ Defina DISCORD_TOKEN e CLIENT_ID no arquivo .env');
  process.exit(1);
}

const commands = [];
const commandsPath = path.join(__dirname, 'commands', 'slash');
const files = fs.readdirSync(commandsPath).filter((f) => f.endsWith('.js'));

for (const file of files) {
  const command = require(path.join(commandsPath, file));
  if (command.data) {
    commands.push(command.data.toJSON());
    console.log(`📦 Preparando /${command.data.name}`);
  }
}

const rest = new REST({ version: '10' }).setToken(token);

(async () => {
  try {
    console.log(`🚀 Registrando ${commands.length} comando(s) slash…`);
    await rest.put(Routes.applicationCommands(clientId), { body: commands });
    console.log('✅ Comandos slash registrados globalmente (pode levar alguns minutos para aparecer).');
  } catch (error) {
    console.error('❌ Falha ao registrar comandos:', error);
  }
})();
