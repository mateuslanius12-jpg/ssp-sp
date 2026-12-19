// Funções de apoio usadas pelo bot todo.
const { MessageFlags, PermissionFlagsBits } = require('discord.js');

const EPH = MessageFlags.Ephemeral; // mensagem que só quem clicou enxerga
const ephemeral = (content) => ({ content, flags: EPH });

const COR = {
  padrao: 0x2b2d31,
  pendente: 0xf1c40f,
  ok: 0x2ecc71,
  erro: 0xe74c3c,
};

// Corta textos grandes para caber nos limites do Discord
function cut(texto, max = 1000) {
  const t = String(texto ?? '');
  return t.length > max ? t.slice(0, max - 1) + '…' : t;
}

const nomeUsuario = (user) => user.globalName || user.username;

function isAdmin(member) {
  return (
    member.permissions.has(PermissionFlagsBits.Administrator) ||
    member.permissions.has(PermissionFlagsBits.ManageGuild)
  );
}

// tipo = 'mandados' | 'upamentos' | 'set'
function isApprover(member, cfg, tipo) {
  if (isAdmin(member)) return true;
  const ids = cfg.approvers[tipo] || [];
  return ids.some((id) => member.roles.cache.has(id));
}

function parseColor(texto, padrao = COR.padrao) {
  const m = String(texto || '').trim().match(/^#?([0-9a-f]{6})$/i);
  return m ? parseInt(m[1], 16) : padrao;
}

// Monta o apelido no formato [SIGLA] NOME | ID (máximo 32 letras no Discord)
function buildNickname(sigla, nome, id) {
  const prefixo = `[${sigla}] `;
  const sufixo = ` | ${id}`;
  const sobra = 32 - prefixo.length - sufixo.length;
  let n = String(nome).trim();
  if (sobra <= 0) return `${prefixo}${n}${sufixo}`.slice(0, 32);
  if (n.length > sobra) n = n.slice(0, sobra).trim();
  return `${prefixo}${n}${sufixo}`;
}

// Lê um apelido [SIGLA] NOME | ID e devolve as partes
function parseNickname(apelido) {
  const m = String(apelido || '').match(/^\[(.+?)\]\s*(.+?)\s*\|\s*(.+)$/);
  return m ? { sigla: m[1], nome: m[2], id: m[3] } : null;
}

// Acha um cargo cadastrado pelo texto digitado (sigla ou nome do cargo)
function findCargo(cfg, guild, texto) {
  const t = String(texto || '').trim().toLowerCase();
  if (!t) return null;
  return (
    cfg.cargos.find((c) => {
      const role = guild.roles.cache.get(c.roleId);
      return c.sigla.toLowerCase() === t || (role && role.name.toLowerCase() === t);
    }) || null
  );
}

// Acha uma medalha cadastrada pelo texto digitado (nome da medalha ou nome do cargo)
function findMedalha(cfg, guild, texto) {
  const t = String(texto || '').trim().toLowerCase();
  if (!t) return null;
  return (
    cfg.medalhas.find((m) => {
      const role = guild.roles.cache.get(m.roleId);
      return m.nome.toLowerCase() === t || (role && role.name.toLowerCase() === t);
    }) || null
  );
}

module.exports = {
  EPH, ephemeral, COR, cut, nomeUsuario, isAdmin, isApprover,
  parseColor, buildNickname, parseNickname, findCargo, findMedalha,
};
