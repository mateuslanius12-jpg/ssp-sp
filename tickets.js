// Sistema de tickets: dois tipos (polícia e facção). Cada ticket vira um canal privado.
const {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, EmbedBuilder, ModalBuilder,
  OverwriteType, PermissionFlagsBits, TextInputBuilder, TextInputStyle,
} = require('discord.js');
const db = require('./db');
const { COR, EPH, ephemeral, cut, isAdmin, nomeUsuario } = require('./utils');

const MARCA = 'TICKET'; // o tópico do canal fica assim: TICKET|tipo|categoria|idDoUsuario

const TIPOS = {
  policia: {
    nome: 'Polícia',
    titulo: '🎫 Tickets da Polícia',
    descricao: 'Escolha abaixo o tipo de ticket que você precisa.\nUm canal privado será aberto só para você e para a equipe responsável.',
    categorias: {
      transferencia: { nome: 'Transferência', emoji: '🔁', detalhe: 'Para onde deseja ser transferido e por quê?' },
      denuncia: { nome: 'Denúncia', emoji: '🚨', detalhe: 'Descreva a denúncia' },
      afastamento: { nome: 'Solicitar afastamento', emoji: '🏥', detalhe: 'Motivo e tempo do afastamento' },
      curso: { nome: 'Solicitar inscrição em curso', emoji: '📚', detalhe: 'Qual curso deseja fazer?' },
      desligamento: { nome: 'Solicitar desligamento da corporação', emoji: '🚪', detalhe: 'Motivo do desligamento' },
    },
  },
  faccao: {
    nome: 'Facção',
    titulo: '🎫 Tickets da Facção',
    descricao: 'Escolha abaixo o tipo de ticket que você precisa.\nUm canal privado será aberto só para você e para a liderança.',
    categorias: {
      saida: { nome: 'Solicitar saída da organização', emoji: '🚪', detalhe: 'Motivo da saída da organização' },
      denunciar_membro: { nome: 'Denunciar membro', emoji: '🚨', detalhe: 'Quem você denuncia e o que ele fez?' },
      justificar_ausencia: { nome: 'Justificar ausência', emoji: '🕒', detalhe: 'Justifique sua ausência (motivo e dias)' },
    },
  },
};

function slug(texto) {
  return String(texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function lerTopico(topico) {
  const p = String(topico || '').split('|');
  if (p[0] !== MARCA || p.length < 4) return null;
  return { tipo: p[1], chave: p[2], userId: p[3] };
}

// Procura um ticket já aberto desse usuário nesse tipo (polícia/facção)
function ticketAberto(guild, userId, tipo) {
  return (
    guild.channels.cache.find(
      (c) => c.type === ChannelType.GuildText && c.topic && c.topic.startsWith(`${MARCA}|${tipo}|`) && c.topic.endsWith(`|${userId}`)
    ) || null
  );
}

// ---------- Painel (/painel tipo:ticket_policia ou ticket_faccao) ----------
async function postarPainel(canal, tipo) {
  const t = TIPOS[tipo];
  const embed = new EmbedBuilder().setTitle(t.titulo).setDescription(t.descricao).setColor(COR.padrao);
  const botoes = Object.entries(t.categorias).map(([chave, c]) =>
    new ButtonBuilder()
      .setCustomId(`tk:open:${tipo}:${chave}`)
      .setLabel(c.nome)
      .setEmoji(c.emoji)
      .setStyle(ButtonStyle.Primary)
  );
  await canal.send({ embeds: [embed], components: [new ActionRowBuilder().addComponents(...botoes)] });
}

// ---------- Botões ----------
async function handleButton(interaction) {
  const [, acao, tipo, chave] = interaction.customId.split(':');
  if (acao === 'open') return abrirFormulario(interaction, tipo, chave);
  if (acao === 'close') return fechar(interaction);
}

async function abrirFormulario(interaction, tipo, chave) {
  const t = TIPOS[tipo];
  const c = t && t.categorias[chave];
  if (!c) return interaction.reply(ephemeral('❌ Tipo de ticket desconhecido.'));

  const cfg = await db.getConfig(interaction.guildId);
  if (!(cfg.approvers[`ticket_${tipo}`] || []).length) {
    return interaction.reply(ephemeral('❌ A equipe desse ticket ainda não foi configurada. Peça a um administrador para usar `/configurar aprovador`.'));
  }
  const existente = ticketAberto(interaction.guild, interaction.user.id, tipo);
  if (existente) return interaction.reply(ephemeral(`⚠️ Você já tem um ticket aberto: ${existente}`));

  const campo = (id, label, estilo, max) =>
    new ActionRowBuilder().addComponents(
      new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(estilo).setRequired(true).setMaxLength(max)
    );
  const modal = new ModalBuilder()
    .setCustomId(`tkmodal:${tipo}:${chave}`)
    .setTitle(cut(`Ticket: ${c.nome}`, 45))
    .addComponents(
      campo('nome', 'Seu nome', TextInputStyle.Short, 60),
      campo('id', 'Seu ID', TextInputStyle.Short, 10),
      campo('detalhes', c.detalhe, TextInputStyle.Paragraph, 1000)
    );
  return interaction.showModal(modal);
}

// ---------- Formulário enviado: cria o canal do ticket ----------
async function handleModal(interaction) {
  const [, tipo, chave] = interaction.customId.split(':');
  const t = TIPOS[tipo];
  const c = t && t.categorias[chave];
  if (!c) return;

  await interaction.deferReply({ flags: EPH });

  const cfg = await db.getConfig(interaction.guildId);
  const staff = (cfg.approvers[`ticket_${tipo}`] || []).filter((id) => interaction.guild.roles.cache.has(id));
  if (!staff.length) {
    return interaction.editReply('❌ A equipe desse ticket ainda não foi configurada. Peça a um administrador para usar `/configurar aprovador`.');
  }
  const existente = ticketAberto(interaction.guild, interaction.user.id, tipo);
  if (existente) return interaction.editReply(`⚠️ Você já tem um ticket aberto: ${existente}`);

  const nome = interaction.fields.getTextInputValue('nome').trim();
  const id = interaction.fields.getTextInputValue('id').trim();
  const detalhes = interaction.fields.getTextInputValue('detalhes').trim();

  const guild = interaction.guild;
  const eu = guild.members.me;
  const permMembro = [
    PermissionFlagsBits.ViewChannel,
    PermissionFlagsBits.SendMessages,
    PermissionFlagsBits.ReadMessageHistory,
    PermissionFlagsBits.AttachFiles,
    PermissionFlagsBits.EmbedLinks,
  ];
  const permissoes = [
    { id: guild.roles.everyone.id, type: OverwriteType.Role, deny: [PermissionFlagsBits.ViewChannel] },
    {
      id: eu.id,
      type: OverwriteType.Member,
      allow: [...permMembro, PermissionFlagsBits.ManageChannels],
    },
    { id: interaction.user.id, type: OverwriteType.Member, allow: permMembro },
    ...staff.map((rid) => ({
      id: rid,
      type: OverwriteType.Role,
      allow: [...permMembro, PermissionFlagsBits.ManageMessages],
    })),
  ];

  const categoriaId = cfg.ticketCategorias[tipo];
  const categoria = categoriaId ? guild.channels.cache.get(categoriaId) : null;
  const parent = categoria && categoria.type === ChannelType.GuildCategory ? categoria.id : undefined;

  const base = slug(nome) || slug(nomeUsuario(interaction.user)) || 'membro';
  const nomeCanal = `ticket-${chave.replace(/_/g, '-')}-${base}`.slice(0, 90);

  let canal;
  try {
    canal = await guild.channels.create({
      name: nomeCanal,
      type: ChannelType.GuildText,
      parent,
      topic: `${MARCA}|${tipo}|${chave}|${interaction.user.id}`,
      permissionOverwrites: permissoes,
      reason: `Ticket aberto por ${interaction.user.username}`,
    });
  } catch (err) {
    console.error(err);
    return interaction.editReply('❌ Não consegui criar o canal do ticket. O bot precisa da permissão **Gerenciar Canais** (e, se você escolheu uma categoria, de acesso a ela).');
  }

  try {
    const embed = new EmbedBuilder()
      .setTitle(`${c.emoji} ${c.nome}`)
      .setColor(COR.pendente)
      .addFields(
        { name: 'Tipo', value: t.nome, inline: true },
        { name: 'Nome', value: cut(nome, 1024), inline: true },
        { name: 'ID', value: cut(id, 1024), inline: true },
        { name: c.detalhe, value: cut(detalhes, 1024) },
        { name: 'Aberto por', value: `<@${interaction.user.id}>`, inline: true }
      )
      .setTimestamp();
    if (cfg.corporacao) embed.setFooter({ text: cfg.corporacao });
    const linha = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('tk:close').setLabel('Fechar ticket').setStyle(ButtonStyle.Danger).setEmoji('🔒')
    );
    const avisos = [`<@${interaction.user.id}>`, ...staff.map((rid) => `<@&${rid}>`)].join(' ');
    await canal.send({ content: avisos, embeds: [embed], components: [linha] });
  } catch (err) {
    console.error(err);
    return interaction.editReply(`⚠️ O canal ${canal} foi criado, mas não consegui enviar a mensagem inicial.`);
  }

  return interaction.editReply(`✅ Ticket aberto: ${canal}`);
}

// ---------- Fechar ticket ----------
async function fechar(interaction) {
  const canal = interaction.channel;
  const info = lerTopico(canal.topic);
  if (!info) return interaction.reply(ephemeral('❌ Este canal não é um ticket.'));

  const cfg = await db.getConfig(interaction.guildId);
  const staff = cfg.approvers[`ticket_${info.tipo}`] || [];
  const ehEquipe = isAdmin(interaction.member) || staff.some((rid) => interaction.member.roles.cache.has(rid));
  const ehDono = interaction.user.id === info.userId;
  if (!ehEquipe && !ehDono) {
    return interaction.reply(ephemeral('🚫 Só a equipe ou quem abriu o ticket pode fechá-lo.'));
  }

  await interaction.reply(`🔒 Ticket fechado por <@${interaction.user.id}>. Este canal será apagado em 5 segundos...`);

  // Registro do fechamento (opcional): copia os dados do ticket para o canal de registro
  const logId = cfg.channels.tickets_log;
  if (logId) {
    try {
      const logCanal = await interaction.guild.channels.fetch(logId);
      const original = interaction.message && interaction.message.embeds[0];
      const embed = original ? EmbedBuilder.from(original) : new EmbedBuilder();
      embed
        .setTitle(`🔒 Ticket fechado — ${(TIPOS[info.tipo]?.categorias[info.chave]?.nome) || info.chave}`)
        .setColor(COR.erro)
        .addFields(
          { name: 'Fechado por', value: `<@${interaction.user.id}>`, inline: true },
          { name: 'Aberto em', value: `<t:${Math.floor(canal.createdTimestamp / 1000)}:f>`, inline: true }
        );
      await logCanal.send({ embeds: [embed] });
    } catch (err) {
      console.error('Erro ao registrar fechamento do ticket:', err.message);
    }
  }

  setTimeout(() => canal.delete('Ticket fechado').catch(() => {}), 5000);
}

module.exports = { TIPOS, postarPainel, handleButton, handleModal };
