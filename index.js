// Arquivo principal: liga o bot, o servidor web (para o Render) e o "anti-sono".
require('dotenv').config();
const { Client, GatewayIntentBits, Events } = require('discord.js');
const express = require('express');
const db = require('./db');
const { commandDefs, handleCommand } = require('./commands');
const panels = require('./panels');
const embeds = require('./embeds');
const tickets = require('./tickets');
const { ephemeral } = require('./utils');

const TOKEN = process.env.DISCORD_TOKEN;
if (!TOKEN) {
  console.error('❌ Falta a variável DISCORD_TOKEN. Veja o README.');
  process.exit(1);
}

process.on('unhandledRejection', (err) => console.error('Erro não tratado:', err));

// ---------- Servidor web + anti-sono (Render) ----------
const app = express();
app.get('/', (req, res) => res.send('Bot de polícia online ✅'));
app.listen(process.env.PORT || 3000, () => console.log('🌐 Servidor web ligado'));

// O Render cria a variável RENDER_EXTERNAL_URL sozinho. O bot "visita" o próprio link
// a cada 5 minutos para o Render não colocar o serviço para dormir.
const urlPublica = process.env.RENDER_EXTERNAL_URL;
if (urlPublica) {
  setInterval(() => {
    fetch(urlPublica)
      .then(() => console.log('🔔 Ping anti-sono ok'))
      .catch(() => console.log('⚠️ Ping anti-sono falhou'));
  }, 5 * 60 * 1000);
}

// ---------- Bot ----------
const client = new Client({ intents: [GatewayIntentBits.Guilds] });
db.init(client); // o banco de dados fica num canal do Discord

// Prepara o banco do servidor (cria o canal se precisar) e registra os comandos (aparecem na hora)
async function registrarComandos(guild) {
  try {
    await db.ensureGuild(guild);
  } catch (err) {
    console.error(`⚠️ Banco não preparado em ${guild.name}: ${err.message}. Dê ao bot a permissão "Gerenciar Canais".`);
  }
  try {
    await guild.commands.set(commandDefs);
    console.log(`📌 Comandos registrados em: ${guild.name}`);
  } catch (err) {
    console.error(`Erro ao registrar comandos em ${guild.name}:`, err.message);
  }
}

client.once(Events.ClientReady, async (c) => {
  console.log(`🤖 Online como ${c.user.tag}`);
  for (const guild of c.guilds.cache.values()) await registrarComandos(guild);
});

client.on(Events.GuildCreate, (guild) => registrarComandos(guild));

client.on(Events.InteractionCreate, async (interaction) => {
  try {
    if (interaction.isChatInputCommand()) return await handleCommand(interaction);
    if (interaction.isButton()) {
      if (interaction.customId.startsWith('tk:')) return await tickets.handleButton(interaction);
      return await panels.handleButton(interaction);
    }
    if (interaction.isModalSubmit()) {
      if (interaction.customId.startsWith('embedmodal:')) return await embeds.handleModal(interaction);
      if (interaction.customId.startsWith('tkmodal:')) return await tickets.handleModal(interaction);
      return await panels.handleModal(interaction);
    }
  } catch (err) {
    console.error('Erro na interação:', err);
    const msg = ephemeral(
      err.message === 'SEM_BANCO'
        ? '❌ Não consegui criar/abrir o canal do banco de dados. Um administrador precisa dar ao bot a permissão **Gerenciar Canais** (pode tirar depois que o canal `bot-banco-de-dados` for criado).'
        : '❌ Deu um erro aqui. Tente de novo; se continuar, avise o administrador.'
    );
    if (interaction.replied || interaction.deferred) interaction.followUp(msg).catch(() => {});
    else interaction.reply(msg).catch(() => {});
  }
});

// Quando o Render desliga o bot (deploy/reinício), termina de salvar tudo antes
async function desligar() {
  console.log('💾 Salvando dados antes de desligar...');
  await db.flushAll().catch(() => {});
  process.exit(0);
}
process.on('SIGTERM', desligar);
process.on('SIGINT', desligar);

client.login(TOKEN).catch((err) => {
  console.error('❌ Erro ao iniciar:', err);
  process.exit(1);
});
