// Banco de dados DENTRO DO DISCORD.
// Em cada servidor o bot cria um canal privado "bot-banco-de-dados" e guarda lá:
//  - uma mensagem "CONFIG" com um arquivo config.json (as configurações do servidor)
//  - uma mensagem "REQ:CODIGO" para cada pedido ainda em andamento (mandado, upamento, set)
// Enquanto o bot roda, tudo fica na memória (rápido). Ao reiniciar, ele lê o canal de volta.
const { ChannelType, OverwriteType, PermissionFlagsBits, AttachmentBuilder } = require('discord.js');

const MARCA = '[BANCO-BOT-POLICIA]'; // fica no tópico do canal, para o bot reconhecê-lo
const NOME_CANAL = 'bot-banco-de-dados';

let client;
const estados = new Map(); // guildId -> estado carregado
const carregando = new Map(); // guildId -> promessa (evita carregar 2x ao mesmo tempo)

function init(c) {
  client = c;
}

function normalizar(doc = {}) {
  return {
    corporacao: doc.corporacao || '',
    channels: doc.channels || {},
    approvers: {
      mandados: [], upamentos: [], set: [], medalhas: [], cnh: [], ausencias: [],
      ticket_policia: [], ticket_faccao: [],
      ...(doc.approvers || {}),
    },
    cargos: doc.cargos || [],
    medalhas: doc.medalhas || [],
    cnh: { ativa: '', sem: '', ...(doc.cnh || {}) },
    ticketCategorias: doc.ticketCategorias || {},
  };
}

// ---------- Leitura/escrita no canal ----------
async function lerJson(anexo) {
  try {
    const r = await fetch(anexo.url);
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  }
}

async function buscarTodas(canal) {
  const todas = [];
  let antes;
  while (true) {
    const lote = await canal.messages.fetch({ limit: 100, ...(antes ? { before: antes } : {}) });
    if (!lote.size) break;
    todas.push(...lote.values());
    antes = lote.last().id;
    if (lote.size < 100) break;
  }
  return todas; // da mais nova para a mais antiga
}

// Fila: as gravações acontecem uma de cada vez, na ordem certa
function enfileirar(st, fn) {
  st.fila = st.fila.then(fn).catch((err) => console.error('❌ Erro ao gravar no canal do banco:', err.message));
  return st.fila;
}

function gravarConfig(st) {
  const copia = JSON.stringify(st.config, null, 1);
  return enfileirar(st, async () => {
    const arquivo = new AttachmentBuilder(Buffer.from(copia), { name: 'config.json' });
    const nova = await st.canal.send({ content: 'CONFIG', files: [arquivo] });
    const antiga = st.configMsgId;
    st.configMsgId = nova.id;
    if (antiga) await st.canal.messages.delete(antiga).catch(() => {});
  });
}

function gravarRequest(st, entry) {
  const { _dbMessageId, ...limpo } = entry;
  const copia = JSON.stringify(limpo, null, 1);
  return enfileirar(st, async () => {
    const arquivo = new AttachmentBuilder(Buffer.from(copia), { name: `req-${entry._id}.json` });
    const nova = await st.canal.send({ content: `REQ:${entry._id}`, files: [arquivo] });
    const antiga = entry._dbMessageId;
    entry._dbMessageId = nova.id;
    if (antiga) await st.canal.messages.delete(antiga).catch(() => {});
  });
}

// ---------- Carregar um servidor ----------
async function carregar(guild) {
  await guild.channels.fetch();
  const eu = guild.members.me || (await guild.members.fetchMe());

  let canal = guild.channels.cache.find(
    (c) => c.type === ChannelType.GuildText && c.topic && c.topic.includes(MARCA)
  );
  if (!canal) {
    canal = await guild.channels.create({
      name: NOME_CANAL,
      type: ChannelType.GuildText,
      topic: `${MARCA} Banco de dados do bot. NÃO apague este canal nem as mensagens dele.`,
      permissionOverwrites: [
        { id: guild.roles.everyone.id, type: OverwriteType.Role, deny: [PermissionFlagsBits.ViewChannel] },
        {
          id: eu.id,
          type: OverwriteType.Member,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.AttachFiles,
            PermissionFlagsBits.ManageMessages,
          ],
        },
      ],
      reason: 'Canal do banco de dados do bot de polícia',
    });
    console.log(`🗄️ Canal do banco criado em: ${guild.name}`);
  }

  const st = {
    guildId: guild.id,
    canal,
    config: normalizar(),
    configMsgId: null,
    requests: new Map(),
    fila: Promise.resolve(),
  };

  for (const m of await buscarTodas(canal)) {
    if (m.author.id !== client.user.id) continue;
    const anexo = m.attachments.first();
    if (!anexo) continue;

    if (m.content === 'CONFIG') {
      if (st.configMsgId) {
        m.delete().catch(() => {}); // sobra de uma gravação antiga
        continue;
      }
      const json = await lerJson(anexo);
      if (json) {
        st.config = normalizar(json);
        st.configMsgId = m.id;
      }
    } else if (m.content.startsWith('REQ:')) {
      const json = await lerJson(anexo);
      if (!json || !json._id) continue;
      if (st.requests.has(json._id)) {
        m.delete().catch(() => {});
        continue;
      }
      json._dbMessageId = m.id;
      st.requests.set(json._id, json);
    }
  }

  if (!st.configMsgId) gravarConfig(st); // primeira vez: cria a mensagem CONFIG
  console.log(`📂 Banco carregado em ${guild.name}: ${st.requests.size} pedido(s) em andamento`);
  return st;
}

function ensureGuild(guild) {
  if (estados.has(guild.id)) return Promise.resolve(estados.get(guild.id));
  if (!carregando.has(guild.id)) {
    const p = carregar(guild)
      .then((st) => {
        estados.set(guild.id, st);
        return st;
      })
      .finally(() => carregando.delete(guild.id));
    carregando.set(guild.id, p);
  }
  return carregando.get(guild.id);
}

async function getEstado(guildId) {
  if (estados.has(guildId)) return estados.get(guildId);
  const guild = client.guilds.cache.get(guildId);
  if (!guild) throw new Error('SEM_BANCO');
  try {
    return await ensureGuild(guild);
  } catch (err) {
    console.error(`❌ Não consegui preparar o banco em ${guild.name}:`, err.message);
    throw new Error('SEM_BANCO');
  }
}

// ---------- Configuração de cada servidor ----------
async function getConfig(guildId) {
  const st = await getEstado(guildId);
  return { _id: guildId, ...structuredClone(st.config) };
}

async function saveConfig(cfg) {
  const st = await getEstado(cfg._id);
  const { _id, ...resto } = cfg;
  st.config = normalizar(resto);
  gravarConfig(st);
}

// ---------- Pedidos (mandado, upamento, set) ----------
function novoCodigo() {
  return Math.random().toString(36).slice(2, 8).padEnd(6, '0').toUpperCase();
}

async function createRequest(data) {
  const st = await getEstado(data.guildId);
  let codigo;
  do {
    codigo = novoCodigo();
  } while (st.requests.has(codigo));
  const entry = { _id: codigo, status: 'pendente', createdAt: new Date().toISOString(), ...data };
  st.requests.set(codigo, entry);
  gravarRequest(st, entry);
  return codigo;
}

async function getRequest(guildId, codigo) {
  const st = await getEstado(guildId);
  return st.requests.get(codigo) || null;
}

async function updateRequest(guildId, codigo, patch) {
  const st = await getEstado(guildId);
  const entry = st.requests.get(codigo);
  if (!entry) return null;
  Object.assign(entry, patch);
  gravarRequest(st, entry);
  return entry;
}

// Muda o status só se o pedido ainda estiver em "de" (evita 2 pessoas decidirem ao mesmo tempo)
async function claimRequest(guildId, codigo, patch, de = 'pendente') {
  const st = await getEstado(guildId);
  const entry = st.requests.get(codigo);
  if (!entry || entry.status !== de) return null;
  Object.assign(entry, patch); // verifica e muda no mesmo instante: ninguém passa na frente
  gravarRequest(st, entry);
  return entry;
}

// Pedido terminou: apaga o registro do canal do banco (o resultado já foi postado nos canais)
async function finishRequest(guildId, codigo) {
  const st = await getEstado(guildId);
  const entry = st.requests.get(codigo);
  if (!entry) return;
  st.requests.delete(codigo);
  enfileirar(st, async () => {
    if (entry._dbMessageId) await st.canal.messages.delete(entry._dbMessageId).catch(() => {});
  });
}

// Espera todas as gravações terminarem (usado quando o Render desliga o bot)
async function flushAll() {
  await Promise.all([...estados.values()].map((s) => s.fila));
}

module.exports = {
  init, ensureGuild, getConfig, saveConfig, createRequest, getRequest,
  updateRequest, claimRequest, finishRequest, flushAll,
};
