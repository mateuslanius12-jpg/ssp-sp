// Painéis (botões), formulários (modais) e fluxo de aprovação.
const {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, ModalBuilder,
  TextInputBuilder, TextInputStyle, AttachmentBuilder,
} = require('discord.js');
const db = require('./db');
const {
  COR, EPH, ephemeral, cut, nomeUsuario, isApprover, buildNickname, parseNickname, findCargo, findMedalha,
} = require('./utils');

// Canais que o administrador configura com /configurar canal
const CANAIS = {
  mandados_pedidos: 'Mandados - pedidos (para aprovar)',
  mandados_registro: 'Mandados - registro final',
  upamentos: 'Corregedoria - pedidos de upamento',
  set: 'Recrutamento - pedidos de set',
  medalhas: 'Medalhas - pedidos',
  cnh: 'CNH - pedidos de registro',
  ausencias: 'Ausências - pedidos',
  patrulha: 'Relatórios de patrulha',
  apreensoes: 'Apreensões',
  prisoes: 'Prisões',
  tickets_log: 'Tickets - registro de fechamentos (opcional)',
};

// Cada formulário: campos, canal de destino e se precisa de aprovação
const FORMS = {
  mandado: {
    titulo: 'Solicitar mandado',
    painelTitulo: '📜 Solicitação de Mandado',
    painelDescricao: 'Clique no botão abaixo e preencha o **nome**, o **ID** e o **motivo**.\nUm responsável vai aprovar ou reprovar o pedido.',
    botao: 'Solicitar mandado',
    embedTitulo: '📜 Pedido de mandado',
    quem: 'Solicitante',
    canal: 'mandados_pedidos',
    aprovacao: 'mandados',
    campos: [
      { id: 'nome', label: 'Nome do alvo', max: 80 },
      { id: 'id', label: 'ID do alvo', max: 20 },
      { id: 'motivo', label: 'Motivo do mandado', max: 1000, longo: true },
    ],
  },
  upamento: {
    titulo: 'Pedir upamento',
    painelTitulo: '📈 Pedido de Upamento',
    painelDescricao: 'Clique no botão abaixo e informe seu **cargo atual**, o **cargo desejado** e o **motivo** de merecer a promoção.\nA Corregedoria vai analisar.',
    botao: 'Pedir upamento',
    embedTitulo: '📈 Pedido de upamento',
    quem: 'Solicitante',
    canal: 'upamentos',
    aprovacao: 'upamentos',
    campos: [
      { id: 'cargo_atual', label: 'Qual seu cargo atual?', max: 60 },
      { id: 'cargo_desejado', label: 'Qual cargo você deseja?', max: 60 },
      { id: 'motivo', label: 'Por que deve receber esse cargo?', max: 1000, longo: true },
    ],
  },
  set: {
    titulo: 'Pedir set',
    painelTitulo: '🪪 Pedido de Set (Recrutamento)',
    painelDescricao: 'Clique no botão abaixo e informe **nome**, **ID**, **cargo** e quem **autorizou**.\nSe for aceito, você recebe o cargo e o apelido `[SIGLA] NOME | ID`.',
    botao: 'Pedir set',
    embedTitulo: '🪪 Pedido de set',
    quem: 'Solicitante',
    canal: 'set',
    aprovacao: 'set',
    campos: [
      { id: 'nome', label: 'Nome', max: 40 },
      { id: 'id', label: 'ID', max: 10 },
      { id: 'cargo', label: 'Cargo (sigla ou nome do cargo)', max: 60 },
      { id: 'autorizacao', label: 'Autorização (quem autorizou)', max: 80 },
    ],
  },
  medalha: {
    titulo: 'Pedir medalha',
    painelTitulo: '🏅 Pedido de Medalha',
    painelDescricao: 'Clique no botão abaixo e informe a **medalha desejada** e o **motivo** de merecê-la.\nSe for aprovado, você recebe o cargo da medalha.',
    botao: 'Pedir medalha',
    embedTitulo: '🏅 Pedido de medalha',
    quem: 'Solicitante',
    canal: 'medalhas',
    aprovacao: 'medalhas',
    campos: [
      { id: 'medalha', label: 'Qual medalha você deseja?', max: 60 },
      { id: 'motivo', label: 'Por que deve receber essa medalha?', max: 1000, longo: true },
    ],
  },
  cnh: {
    titulo: 'Registrar CNH',
    painelTitulo: '🚗 Registro de CNH',
    painelDescricao: 'Clique em **Tenho CNH** (informe nome, ID e categoria) ou em **Não tenho CNH** (informe nome e ID).\nUm responsável vai liberar. Se liberado, você recebe o cargo correspondente.',
    botao: 'Registrar CNH',
    embedTitulo: '🚗 Registro de CNH',
    quem: 'Solicitante',
    canal: 'cnh',
    aprovacao: 'cnh',
    campos: [
      { id: 'nome', label: 'Nome', max: 60 },
      { id: 'id', label: 'ID', max: 10 },
      { id: 'categoria', label: 'Categoria da CNH (ex: B)', max: 20 },
    ],
  },
  ausencia: {
    titulo: 'Pedir ausência',
    painelTitulo: '🕒 Pedido de Ausência',
    painelDescricao: 'Vai se ausentar? Clique no botão abaixo e informe **nome**, **ID**, **quantidade de dias** e o **motivo**.\nUm responsável vai aprovar ou reprovar.',
    botao: 'Pedir ausência',
    embedTitulo: '🕒 Pedido de ausência',
    quem: 'Solicitante',
    canal: 'ausencias',
    aprovacao: 'ausencias',
    campos: [
      { id: 'nome', label: 'Nome', max: 60 },
      { id: 'id', label: 'ID', max: 10 },
      { id: 'dias', label: 'Quantidade de dias (só o número)', max: 6 },
      { id: 'motivo', label: 'Motivo da ausência', max: 1000, longo: true },
    ],
  },
  patrulha: {
    titulo: 'Relatório de patrulha',
    painelTitulo: '🚓 Relatório de Patrulha',
    painelDescricao: 'Clique no botão abaixo para registrar sua patrulha: **viatura**, **parceiros**, **horário** e **resumo**.',
    botao: 'Enviar relatório',
    embedTitulo: '🚓 Relatório de patrulha',
    quem: 'Policial',
    canal: 'patrulha',
    aprovacao: null,
    campos: [
      { id: 'viatura', label: 'Viatura', max: 60 },
      { id: 'parceiros', label: 'Parceiros', max: 200 },
      { id: 'horario', label: 'Horário (início e fim)', max: 60 },
      { id: 'resumo', label: 'Resumo da patrulha', max: 1000, longo: true },
    ],
  },
  apreensao: {
    titulo: 'Registrar apreensão',
    painelTitulo: '🧰 Registro de Apreensão',
    painelDescricao: 'Clique no botão abaixo para registrar **armas**, **drogas** e **dinheiro** apreendidos.',
    botao: 'Registrar apreensão',
    embedTitulo: '🧰 Apreensão registrada',
    quem: 'Policial',
    canal: 'apreensoes',
    aprovacao: null,
    campos: [
      { id: 'abordado', label: 'Abordado (nome e ID)', max: 100 },
      { id: 'armas', label: 'Armas apreendidas', max: 500, longo: true, opcional: true },
      { id: 'drogas', label: 'Drogas apreendidas', max: 500, longo: true, opcional: true },
      { id: 'dinheiro', label: 'Dinheiro apreendido', max: 100, opcional: true },
      { id: 'obs', label: 'Observações', max: 500, longo: true, opcional: true },
    ],
  },
  prisao: {
    titulo: 'Registrar prisão',
    painelTitulo: '🚔 Registro de Prisão',
    painelDescricao: 'Clique no botão abaixo para registrar uma **prisão**: nome, ID, crimes, pena e multa.',
    botao: 'Registrar prisão',
    embedTitulo: '🚔 Prisão registrada',
    quem: 'Policial',
    canal: 'prisoes',
    aprovacao: null,
    campos: [
      { id: 'nome', label: 'Nome do preso', max: 80 },
      { id: 'id', label: 'ID do preso', max: 20 },
      { id: 'crimes', label: 'Crimes', max: 600, longo: true },
      { id: 'pena', label: 'Pena e multa', max: 200 },
      { id: 'obs', label: 'Observações', max: 500, longo: true, opcional: true },
    ],
  },
};

// ---------- Montagem de embeds e modais ----------
function montarEmbed(tipo, dados, autor, cfg, codigo) {
  const f = FORMS[tipo];
  const embed = new EmbedBuilder()
    .setTitle(f.embedTitulo)
    .setColor(COR.padrao)
    .setAuthor({ name: nomeUsuario(autor), iconURL: autor.displayAvatarURL() })
    .setTimestamp();

  for (const c of f.campos) {
    let valor = dados[c.id];
    if (!valor) continue;
    if (tipo === 'set' && c.id === 'cargo' && dados.cargoRoleId) {
      valor = `<@&${dados.cargoRoleId}> (${dados.sigla})`;
    }
    if (tipo === 'medalha' && c.id === 'medalha' && dados.medalhaRoleId) {
      valor = `<@&${dados.medalhaRoleId}>`;
    }
    if (tipo === 'ausencia' && c.id === 'dias') valor = `${valor} dia(s)`;
    embed.addFields({ name: c.label, value: cut(valor, 1024), inline: !c.longo });
  }
  if (tipo === 'cnh') {
    embed.addFields({ name: 'Possui CNH?', value: dados.possui ? '✅ Sim' : '❌ Não', inline: true });
  }
  embed.addFields({ name: f.quem, value: `<@${autor.id}>`, inline: true });

  const rodape = [cfg.corporacao, codigo ? `Código: ${codigo}` : null].filter(Boolean).join(' • ');
  if (rodape) embed.setFooter({ text: rodape });
  return embed;
}

// Quais campos aparecem: na CNH, quem NÃO tem CNH não preenche a categoria
function camposDe(tipo, variante) {
  const f = FORMS[tipo];
  if (tipo === 'cnh' && variante === 'nao') return f.campos.filter((c) => c.id !== 'categoria');
  return f.campos;
}

function montarModal(tipo, variante) {
  const f = FORMS[tipo];
  const customId = variante ? `modal:${tipo}:${variante}` : `modal:${tipo}`;
  const titulo = tipo === 'cnh' ? (variante === 'nao' ? 'CNH - não tenho CNH' : 'CNH - tenho CNH') : f.titulo;
  const modal = new ModalBuilder().setCustomId(customId).setTitle(titulo);
  for (const c of camposDe(tipo, variante)) {
    const input = new TextInputBuilder()
      .setCustomId(c.id)
      .setLabel(c.label)
      .setStyle(c.longo ? TextInputStyle.Paragraph : TextInputStyle.Short)
      .setRequired(!c.opcional)
      .setMaxLength(c.max);
    modal.addComponents(new ActionRowBuilder().addComponents(input));
  }
  return modal;
}

// ---------- Postar o painel num canal (/painel) ----------
async function postarPainel(canal, tipo) {
  const f = FORMS[tipo];
  const embed = new EmbedBuilder()
    .setTitle(f.painelTitulo)
    .setDescription(f.painelDescricao)
    .setColor(COR.padrao);
  let botoes;
  if (tipo === 'cnh') {
    botoes = [
      new ButtonBuilder().setCustomId('panel:cnh:sim').setLabel('Tenho CNH').setStyle(ButtonStyle.Success).setEmoji('✅'),
      new ButtonBuilder().setCustomId('panel:cnh:nao').setLabel('Não tenho CNH').setStyle(ButtonStyle.Secondary).setEmoji('🚫'),
    ];
  } else {
    botoes = [new ButtonBuilder().setCustomId(`panel:${tipo}`).setLabel(f.botao).setStyle(ButtonStyle.Primary)];
  }
  await canal.send({ embeds: [embed], components: [new ActionRowBuilder().addComponents(...botoes)] });
}

// ---------- Botões ----------
async function handleButton(interaction) {
  const [prefixo, a, b] = interaction.customId.split(':');

  if (prefixo === 'panel') {
    const f = FORMS[a];
    if (!f) return interaction.reply(ephemeral('❌ Painel desconhecido.'));
    const cfg = await db.getConfig(interaction.guildId);
    if (!cfg.channels[f.canal]) {
      return interaction.reply(ephemeral('❌ O canal desse painel ainda não foi configurado. Peça a um administrador para usar `/configurar canal`.'));
    }
    if (a === 'cnh' && !(cfg.cnh.ativa && cfg.cnh.sem)) {
      return interaction.reply(ephemeral('❌ Os cargos de CNH ainda não foram configurados. Peça a um administrador para usar `/configurar cnh`.'));
    }
    return interaction.showModal(montarModal(a, b));
  }

  if (prefixo === 'req') return decidir(interaction, a === 'ok', b);
}

// ---------- Formulário enviado ----------
async function handleModal(interaction) {
  const [, tipo, variante] = interaction.customId.split(':');
  const f = FORMS[tipo];
  if (!f) return;

  await interaction.deferReply({ flags: EPH });

  const cfg = await db.getConfig(interaction.guildId);
  const canalId = cfg.channels[f.canal];
  const canal = canalId ? await interaction.guild.channels.fetch(canalId).catch(() => null) : null;
  if (!canal) {
    return interaction.editReply('❌ O canal desse painel não está configurado (ou foi apagado). Peça a um administrador para usar `/configurar canal`.');
  }

  const dados = {};
  for (const c of camposDe(tipo, variante)) dados[c.id] = interaction.fields.getTextInputValue(c.id).trim();

  // Pedido de set: o cargo digitado precisa estar cadastrado
  if (tipo === 'set') {
    const cargo = findCargo(cfg, interaction.guild, dados.cargo);
    if (!cargo) {
      const lista = cfg.cargos.length
        ? cfg.cargos.map((c) => `• ${c.sigla}`).join('\n')
        : 'Nenhum cargo cadastrado ainda. Peça a um administrador para usar `/cargo adicionar`.';
      return interaction.editReply(`❌ Não encontrei esse cargo. Digite a sigla ou o nome exato.\n\n**Cargos disponíveis:**\n${cut(lista, 1500)}`);
    }
    dados.cargoRoleId = cargo.roleId;
    dados.sigla = cargo.sigla;
  }

  // Pedido de medalha: a medalha digitada precisa estar cadastrada
  if (tipo === 'medalha') {
    const medalha = findMedalha(cfg, interaction.guild, dados.medalha);
    if (!medalha) {
      const lista = cfg.medalhas.length
        ? cfg.medalhas.map((m) => `• ${m.nome}`).join('\n')
        : 'Nenhuma medalha cadastrada ainda. Peça a um administrador para usar `/medalha adicionar`.';
      return interaction.editReply(`❌ Não encontrei essa medalha. Digite o nome exato.\n\n**Medalhas disponíveis:**\n${cut(lista, 1500)}`);
    }
    dados.medalhaRoleId = medalha.roleId;
    dados.medalhaNome = medalha.nome;
  }

  // Ausência: precisa ser um número de dias
  if (tipo === 'ausencia') {
    const m = dados.dias.match(/^(\d{1,3})(\s*dias?)?$/i);
    const n = m ? parseInt(m[1], 10) : 0;
    if (n < 1 || n > 365) {
      return interaction.editReply('❌ Digite só o número de dias (de 1 a 365). Exemplo: `3`');
    }
    dados.dias = String(n);
  }

  // CNH: marca se a pessoa disse que tem ou não
  if (tipo === 'cnh') {
    if (!(cfg.cnh.ativa && cfg.cnh.sem)) {
      return interaction.editReply('❌ Os cargos de CNH ainda não foram configurados. Peça a um administrador para usar `/configurar cnh`.');
    }
    dados.possui = variante !== 'nao';
  }

  try {
    if (f.aprovacao) {
      const codigo = await db.createRequest({
        guildId: interaction.guildId,
        tipo,
        authorId: interaction.user.id,
        dados,
      });
      const embed = montarEmbed(tipo, dados, interaction.user, cfg, codigo)
        .setColor(COR.pendente)
        .addFields({ name: 'Status', value: '⏳ Aguardando análise' });
      const linha = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`req:ok:${codigo}`).setLabel('Aprovar').setStyle(ButtonStyle.Success).setEmoji('✅'),
        new ButtonBuilder().setCustomId(`req:no:${codigo}`).setLabel('Reprovar').setStyle(ButtonStyle.Danger).setEmoji('❌')
      );
      const pings = (cfg.approvers[f.aprovacao] || []).map((id) => `<@&${id}>`).join(' ');
      const msg = await canal.send({ content: pings || undefined, embeds: [embed], components: [linha] });
      await db.updateRequest(interaction.guildId, codigo, { messageId: msg.id, channelId: canal.id });
      return interaction.editReply(`✅ Pedido enviado para análise em ${canal}! Seu código: **${codigo}**`);
    }

    // Sem aprovação: registra direto no canal
    const embed = montarEmbed(tipo, dados, interaction.user, cfg).setColor(COR.ok);
    await canal.send({ embeds: [embed] });
    return interaction.editReply(`✅ Registrado com sucesso em ${canal}!`);
  } catch (err) {
    console.error(err);
    return interaction.editReply('❌ Não consegui enviar no canal. Confira se o bot tem permissão de **ver o canal**, **enviar mensagens** e **inserir links** lá.');
  }
}

// ---------- Aprovar / Reprovar ----------
async function decidir(interaction, aprovar, codigo) {
  const cfg = await db.getConfig(interaction.guildId);
  const req = await db.getRequest(interaction.guildId, codigo);
  if (!req || req.guildId !== interaction.guildId) {
    return interaction.reply(ephemeral('❌ Pedido não encontrado (ou já foi analisado).'));
  }
  const f = FORMS[req.tipo];
  if (!isApprover(interaction.member, cfg, f.aprovacao)) {
    return interaction.reply(ephemeral('🚫 Você não tem permissão para analisar este pedido.'));
  }

  const novoStatus = !aprovar ? 'reprovado' : req.tipo === 'mandado' ? 'aguardando_foto' : 'aprovado';
  const pego = await db.claimRequest(interaction.guildId, codigo, {
    status: novoStatus,
    decididoPor: interaction.user.id,
    decididoEm: new Date(),
  });
  if (!pego) return interaction.reply(ephemeral('⚠️ Esse pedido já foi analisado.'));

  await interaction.deferUpdate();

  const autor = await interaction.client.users.fetch(req.authorId);
  const embed = montarEmbed(req.tipo, req.dados, autor, cfg, codigo);
  let status;

  if (!aprovar) {
    embed.setColor(COR.erro);
    status = `❌ **Reprovado** por <@${interaction.user.id}>`;
  } else {
    embed.setColor(COR.ok);
    status = `✅ **Aprovado** por <@${interaction.user.id}>`;
    if (req.tipo === 'mandado') {
      status += `\n📎 Falta anexar a foto do mandado. Use o comando:\n\`/mandado-foto codigo:${codigo}\``;
    }
    if (req.tipo === 'set') status += '\n' + (await aplicarSet(interaction.guild, req)).join('\n');
    if (req.tipo === 'upamento') status += '\n' + (await aplicarUpamento(interaction.guild, cfg, req)).join('\n');
    if (req.tipo === 'medalha') status += '\n' + (await aplicarMedalha(interaction.guild, req)).join('\n');
    if (req.tipo === 'cnh') status += '\n' + (await aplicarCnh(interaction.guild, cfg, req)).join('\n');
    if (req.tipo === 'ausencia') {
      const volta = Math.floor(Date.now() / 1000) + parseInt(req.dados.dias, 10) * 86400;
      status += `\n📅 Retorno previsto: <t:${volta}:D>`;
    }
  }

  embed.addFields({ name: 'Status', value: cut(status, 1024) });
  await interaction.editReply({ content: '', embeds: [embed], components: [] });

  // Terminou? Apaga o registro do canal do banco. (Mandado aprovado ainda espera a foto.)
  if (!aprovar || req.tipo !== 'mandado') await db.finishRequest(interaction.guildId, codigo);

  // Avisa o solicitante no privado (se ele deixar)
  autor
    .send(`${aprovar ? '✅ Seu pedido foi **aprovado**' : '❌ Seu pedido foi **reprovado**'} em **${interaction.guild.name}** (código ${codigo}).`)
    .catch(() => {});
}

async function aplicarSet(guild, req) {
  const notas = [];
  let membro;
  try {
    membro = await guild.members.fetch(req.authorId);
  } catch {
    return ['⚠️ O membro não está mais no servidor.'];
  }
  try {
    await membro.roles.add(req.dados.cargoRoleId, 'Pedido de set aprovado');
    notas.push(`✅ Cargo <@&${req.dados.cargoRoleId}> entregue.`);
  } catch {
    notas.push('⚠️ Não consegui entregar o cargo. O cargo do bot precisa estar ACIMA desse cargo na lista de cargos do servidor.');
  }
  const apelido = buildNickname(req.dados.sigla, req.dados.nome, req.dados.id);
  try {
    await membro.setNickname(apelido, 'Pedido de set aprovado');
    notas.push(`✅ Apelido definido: **${apelido}**`);
  } catch {
    notas.push('⚠️ Não consegui trocar o apelido (dono do servidor ou cargo mais alto que o do bot). Troque manualmente.');
  }
  return notas;
}

async function aplicarUpamento(guild, cfg, req) {
  const novo = findCargo(cfg, guild, req.dados.cargo_desejado);
  if (!novo) {
    return ['⚠️ O cargo desejado não está cadastrado no bot. Aplique o cargo manualmente (ou cadastre com `/cargo adicionar`).'];
  }
  let membro;
  try {
    membro = await guild.members.fetch(req.authorId);
  } catch {
    return ['⚠️ O membro não está mais no servidor.'];
  }
  const notas = [];
  const antigo = findCargo(cfg, guild, req.dados.cargo_atual);
  try {
    if (antigo && antigo.roleId !== novo.roleId) await membro.roles.remove(antigo.roleId, 'Upamento aprovado');
    await membro.roles.add(novo.roleId, 'Upamento aprovado');
    notas.push(`✅ Cargo alterado para <@&${novo.roleId}>.`);
  } catch {
    notas.push('⚠️ Não consegui alterar os cargos. O cargo do bot precisa estar ACIMA dos cargos policiais.');
  }
  const atual = parseNickname(membro.nickname);
  if (atual) {
    const apelido = buildNickname(novo.sigla, atual.nome, atual.id);
    try {
      await membro.setNickname(apelido, 'Upamento aprovado');
      notas.push(`✅ Apelido atualizado: **${apelido}**`);
    } catch {
      notas.push('⚠️ Não consegui trocar o apelido. Troque manualmente.');
    }
  } else {
    notas.push('⚠️ O apelido atual não está no formato `[SIGLA] NOME | ID`, então não alterei. Troque manualmente.');
  }
  return notas;
}

async function aplicarMedalha(guild, req) {
  let membro;
  try {
    membro = await guild.members.fetch(req.authorId);
  } catch {
    return ['⚠️ O membro não está mais no servidor.'];
  }
  try {
    await membro.roles.add(req.dados.medalhaRoleId, 'Medalha aprovada');
    return [`✅ Medalha <@&${req.dados.medalhaRoleId}> entregue.`];
  } catch {
    return ['⚠️ Não consegui entregar o cargo da medalha. O cargo do bot precisa estar ACIMA dele na lista de cargos.'];
  }
}

// CNH liberada: quem disse que tem ganha "CNH ativa"; quem disse que não tem ganha "sem CNH"
async function aplicarCnh(guild, cfg, req) {
  const dar = req.dados.possui ? cfg.cnh.ativa : cfg.cnh.sem;
  const tirar = req.dados.possui ? cfg.cnh.sem : cfg.cnh.ativa;
  if (!dar) return ['⚠️ Os cargos de CNH não estão configurados. Use `/configurar cnh` e entregue o cargo manualmente.'];
  let membro;
  try {
    membro = await guild.members.fetch(req.authorId);
  } catch {
    return ['⚠️ O membro não está mais no servidor.'];
  }
  const notas = [];
  try {
    await membro.roles.add(dar, 'CNH liberada');
    notas.push(`✅ Cargo <@&${dar}> entregue.`);
  } catch {
    notas.push('⚠️ Não consegui entregar o cargo. O cargo do bot precisa estar ACIMA dos cargos de CNH na lista de cargos.');
  }
  try {
    if (tirar && membro.roles.cache.has(tirar)) await membro.roles.remove(tirar, 'CNH liberada');
  } catch {
    notas.push('⚠️ Não consegui tirar o cargo antigo de CNH.');
  }
  return notas;
}

// ---------- /mandado-foto ----------
async function mandadoFoto(interaction) {
  const codigo = interaction.options.getString('codigo').trim().toUpperCase();
  const foto = interaction.options.getAttachment('foto');
  await interaction.deferReply({ flags: EPH });

  const cfg = await db.getConfig(interaction.guildId);
  const req = await db.getRequest(interaction.guildId, codigo);
  if (!req || req.guildId !== interaction.guildId || req.tipo !== 'mandado') {
    return interaction.editReply('❌ Código de mandado não encontrado.');
  }
  if (!isApprover(interaction.member, cfg, 'mandados')) {
    return interaction.editReply('🚫 Só quem pode aprovar mandados pode anexar a foto.');
  }
  if (req.status !== 'aguardando_foto') {
    return interaction.editReply('⚠️ Esse mandado não está aguardando foto (não foi aprovado, ou já foi registrado).');
  }
  if (!foto.contentType || !foto.contentType.startsWith('image/')) {
    return interaction.editReply('❌ O arquivo precisa ser uma imagem (png, jpg...).');
  }
  const canalId = cfg.channels.mandados_registro;
  const canal = canalId ? await interaction.guild.channels.fetch(canalId).catch(() => null) : null;
  if (!canal) {
    return interaction.editReply('❌ O canal de registro de mandados não está configurado. Use `/configurar canal`.');
  }

  const pego = await db.claimRequest(interaction.guildId, codigo, { status: 'concluido', fotoPor: interaction.user.id }, 'aguardando_foto');
  if (!pego) return interaction.editReply('⚠️ Esse mandado já foi registrado.');

  try {
    // Baixa a imagem e reenvia, para não perder o link depois
    const resposta = await fetch(foto.url);
    const buffer = Buffer.from(await resposta.arrayBuffer());
    const ext = ((foto.name || 'foto.png').split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '') || 'png';
    const nomeArquivo = `mandado-${codigo}.${ext}`;
    const arquivo = new AttachmentBuilder(buffer, { name: nomeArquivo });

    const embed = new EmbedBuilder()
      .setTitle('📜 Mandado registrado')
      .setColor(COR.ok)
      .addFields(
        { name: 'Alvo', value: cut(req.dados.nome, 1024), inline: true },
        { name: 'ID', value: cut(req.dados.id, 1024), inline: true },
        { name: 'Motivo', value: cut(req.dados.motivo, 1024) },
        { name: 'Solicitante', value: `<@${req.authorId}>`, inline: true },
        { name: 'Aprovado por', value: `<@${req.decididoPor}>`, inline: true }
      )
      .setImage(`attachment://${nomeArquivo}`)
      .setFooter({ text: [cfg.corporacao, `Código: ${codigo}`].filter(Boolean).join(' • ') })
      .setTimestamp();
    await canal.send({ embeds: [embed], files: [arquivo] });
  } catch (err) {
    console.error(err);
    await db.updateRequest(interaction.guildId, codigo, { status: 'aguardando_foto' }); // desfaz para poder tentar de novo
    return interaction.editReply('❌ Não consegui registrar. Confira as permissões do bot no canal de registro (enviar mensagens, anexar arquivos, inserir links) e tente de novo.');
  }

  // Atualiza a mensagem original do pedido (se ainda existir)
  try {
    const canalPedido = await interaction.guild.channels.fetch(req.channelId);
    const msg = await canalPedido.messages.fetch(req.messageId);
    const e = EmbedBuilder.from(msg.embeds[0]);
    const campos = (e.data.fields || []).map((c) =>
      c.name === 'Status' ? { ...c, value: c.value.replace(/📎[\s\S]*$/, '✅ Foto anexada e mandado registrado.') } : c
    );
    e.setFields(campos);
    await msg.edit({ embeds: [e] });
  } catch {
    /* sem problema se não achar a mensagem */
  }

  await db.finishRequest(interaction.guildId, codigo);
  return interaction.editReply(`✅ Mandado **${codigo}** registrado em ${canal}!`);
}

module.exports = { CANAIS, FORMS, postarPainel, handleButton, handleModal, mandadoFoto };
