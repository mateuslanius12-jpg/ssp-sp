// Comandos de barra (/configurar, /cargo, /painel, /mandado-foto, /embed, /ajuda)
const { SlashCommandBuilder, PermissionFlagsBits, ChannelType, EmbedBuilder } = require('discord.js');
const db = require('./db');
const { CANAIS, FORMS, postarPainel, mandadoFoto } = require('./panels');
const embeds = require('./embeds');
const tickets = require('./tickets');
const { COR, ephemeral, isAdmin } = require('./utils');

const canalChoices = Object.entries(CANAIS).map(([value, name]) => ({ name, value }));
const aprovChoices = [
  { name: 'Mandados', value: 'mandados' },
  { name: 'Corregedoria (upamentos)', value: 'upamentos' },
  { name: 'Recrutamento (pedidos de set)', value: 'set' },
  { name: 'Medalhas', value: 'medalhas' },
  { name: 'CNH (liberação)', value: 'cnh' },
  { name: 'Ausências', value: 'ausencias' },
  { name: 'Tickets da Polícia (equipe)', value: 'ticket_policia' },
  { name: 'Tickets da Facção (equipe)', value: 'ticket_faccao' },
];
const painelChoices = Object.entries(FORMS).map(([value, f]) => ({
  name: f.painelTitulo.replace(/^\S+\s/, ''),
  value,
})).concat([
  { name: 'Tickets da Polícia', value: 'ticket_policia' },
  { name: 'Tickets da Facção', value: 'ticket_faccao' },
]);

const definicoes = [
  new SlashCommandBuilder()
    .setName('configurar')
    .setDescription('Configura o bot neste servidor')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((s) =>
      s.setName('canal').setDescription('Define o canal de cada função')
        .addStringOption((o) => o.setName('tipo').setDescription('Para qual função é o canal').setRequired(true).addChoices(...canalChoices))
        .addChannelOption((o) => o.setName('canal').setDescription('Escolha o canal').addChannelTypes(ChannelType.GuildText).setRequired(true))
    )
    .addSubcommand((s) =>
      s.setName('aprovador').setDescription('Define quem pode aprovar/reprovar pedidos')
        .addStringOption((o) => o.setName('acao').setDescription('Adicionar ou remover').setRequired(true).addChoices({ name: 'Adicionar', value: 'adicionar' }, { name: 'Remover', value: 'remover' }))
        .addStringOption((o) => o.setName('tipo').setDescription('Qual tipo de pedido').setRequired(true).addChoices(...aprovChoices))
        .addRoleOption((o) => o.setName('cargo').setDescription('Cargo que pode aprovar').setRequired(true))
    )
    .addSubcommand((s) =>
      s.setName('nome').setDescription('Nome da corporação (aparece no rodapé dos embeds)')
        .addStringOption((o) => o.setName('nome').setDescription('Ex: Polícia Militar').setRequired(true).setMaxLength(60))
    )
    .addSubcommand((s) =>
      s.setName('cnh').setDescription('Define os cargos de CNH ativa e de sem CNH')
        .addRoleOption((o) => o.setName('ativa').setDescription('Cargo de quem tem CNH (CNH ativa)').setRequired(true))
        .addRoleOption((o) => o.setName('sem').setDescription('Cargo de quem não tem CNH (sem CNH)').setRequired(true))
    )
    .addSubcommand((s) =>
      s.setName('categoria').setDescription('Categoria do Discord onde os tickets são criados (opcional)')
        .addStringOption((o) => o.setName('tipo').setDescription('Tickets de qual tipo').setRequired(true).addChoices({ name: 'Polícia', value: 'policia' }, { name: 'Facção', value: 'faccao' }))
        .addChannelOption((o) => o.setName('categoria').setDescription('A categoria (pasta de canais)').addChannelTypes(ChannelType.GuildCategory).setRequired(true))
    )
    .addSubcommand((s) => s.setName('ver').setDescription('Mostra o que já está configurado')),

  new SlashCommandBuilder()
    .setName('cargo')
    .setDescription('Cadastra os cargos policiais e suas siglas')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((s) =>
      s.setName('adicionar').setDescription('Cadastra um cargo com sigla (ou muda a sigla)')
        .addRoleOption((o) => o.setName('cargo').setDescription('O cargo do servidor').setRequired(true))
        .addStringOption((o) => o.setName('sigla').setDescription('Ex: SD 2º CLASS').setRequired(true).setMaxLength(20))
    )
    .addSubcommand((s) =>
      s.setName('remover').setDescription('Remove um cargo cadastrado')
        .addRoleOption((o) => o.setName('cargo').setDescription('O cargo').setRequired(true))
    )
    .addSubcommand((s) => s.setName('listar').setDescription('Lista os cargos cadastrados')),

  new SlashCommandBuilder()
    .setName('medalha')
    .setDescription('Cadastra as medalhas (cada medalha é um cargo)')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((s) =>
      s.setName('adicionar').setDescription('Cadastra uma medalha (ou muda o nome dela)')
        .addRoleOption((o) => o.setName('cargo').setDescription('O cargo da medalha').setRequired(true))
        .addStringOption((o) => o.setName('nome').setDescription('Nome da medalha').setRequired(true).setMaxLength(40))
    )
    .addSubcommand((s) =>
      s.setName('remover').setDescription('Remove uma medalha cadastrada')
        .addRoleOption((o) => o.setName('cargo').setDescription('O cargo da medalha').setRequired(true))
    )
    .addSubcommand((s) => s.setName('listar').setDescription('Lista as medalhas cadastradas')),

  new SlashCommandBuilder()
    .setName('painel')
    .setDescription('Posta um painel (com botão) em um canal')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption((o) => o.setName('tipo').setDescription('Qual painel').setRequired(true).addChoices(...painelChoices))
    .addChannelOption((o) => o.setName('canal').setDescription('Canal onde o painel vai ficar (padrão: este)').addChannelTypes(ChannelType.GuildText)),

  new SlashCommandBuilder()
    .setName('mandado-foto')
    .setDescription('Anexa a foto de um mandado aprovado e registra')
    .addStringOption((o) => o.setName('codigo').setDescription('Código do mandado (aparece no pedido)').setRequired(true))
    .addAttachmentOption((o) => o.setName('foto').setDescription('Foto do mandado').setRequired(true)),

  new SlashCommandBuilder()
    .setName('embed')
    .setDescription('Cria ou edita embeds')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((s) =>
      s.setName('criar').setDescription('Cria um embed novo')
        .addChannelOption((o) => o.setName('canal').setDescription('Canal onde enviar (padrão: este)').addChannelTypes(ChannelType.GuildText))
    )
    .addSubcommand((s) =>
      s.setName('editar').setDescription('Edita um embed que o bot já enviou')
        .addStringOption((o) => o.setName('mensagem').setDescription('ID da mensagem do embed').setRequired(true))
        .addChannelOption((o) => o.setName('canal').setDescription('Canal da mensagem (padrão: este)').addChannelTypes(ChannelType.GuildText))
    ),

  new SlashCommandBuilder().setName('ajuda').setDescription('Mostra o passo a passo para configurar o bot'),
];

const commandDefs = definicoes.map((c) => c.toJSON());

// ---------- Execução ----------
async function handleCommand(interaction) {
  switch (interaction.commandName) {
    case 'configurar': return configurar(interaction);
    case 'cargo': return cargo(interaction);
    case 'medalha': return medalha(interaction);
    case 'painel': return painel(interaction);
    case 'mandado-foto': return mandadoFoto(interaction);
    case 'embed': return embeds.comando(interaction);
    case 'ajuda': return ajuda(interaction);
  }
}

const semPermissao = (interaction) => interaction.reply(ephemeral('🚫 Só administradores podem usar esse comando.'));

// Avisa se algum cargo está acima do cargo do bot (aí o bot não consegue entregá-lo)
function avisoCargoBot(guild, roleIds) {
  const meu = guild.members.me.roles.highest;
  const ruins = roleIds.filter((id) => {
    const r = guild.roles.cache.get(id);
    return r && (r.managed || r.position >= meu.position);
  });
  return ruins.length
    ? '\n⚠️ Esse cargo está **acima (ou igual)** ao cargo do bot. Arraste o cargo do bot para cima dele em Configurações do servidor → Cargos, senão não consigo entregá-lo.'
    : '';
}

async function configurar(interaction) {
  if (!isAdmin(interaction.member)) return semPermissao(interaction);
  const sub = interaction.options.getSubcommand();
  const cfg = await db.getConfig(interaction.guildId);

  if (sub === 'canal') {
    const tipo = interaction.options.getString('tipo');
    const escolhido = interaction.options.getChannel('canal');
    const canal = await interaction.guild.channels.fetch(escolhido.id);
    cfg.channels[tipo] = canal.id;
    await db.saveConfig(cfg);
    const perms = canal.permissionsFor(interaction.guild.members.me);
    const aviso = perms && perms.has(['ViewChannel', 'SendMessages', 'EmbedLinks'])
      ? ''
      : '\n⚠️ Atenção: o bot ainda **não tem permissão** de ver/enviar mensagens/inserir links nesse canal. Ajuste as permissões do canal.';
    return interaction.reply(ephemeral(`✅ **${CANAIS[tipo]}** agora é ${canal}.${aviso}`));
  }

  if (sub === 'aprovador') {
    const acao = interaction.options.getString('acao');
    const tipo = interaction.options.getString('tipo');
    const role = interaction.options.getRole('cargo');
    const lista = cfg.approvers[tipo] || [];
    if (acao === 'adicionar') {
      if (!lista.includes(role.id)) lista.push(role.id);
    } else {
      cfg.approvers[tipo] = lista.filter((id) => id !== role.id);
    }
    if (acao === 'adicionar') cfg.approvers[tipo] = lista;
    await db.saveConfig(cfg);
    return interaction.reply(ephemeral(`✅ ${acao === 'adicionar' ? 'Adicionado' : 'Removido'}: <@&${role.id}> (${tipo}).`));
  }

  if (sub === 'nome') {
    cfg.corporacao = interaction.options.getString('nome').trim();
    await db.saveConfig(cfg);
    return interaction.reply(ephemeral(`✅ Nome da corporação: **${cfg.corporacao}**`));
  }

  if (sub === 'cnh') {
    const ativa = interaction.options.getRole('ativa');
    const sem = interaction.options.getRole('sem');
    cfg.cnh = { ativa: ativa.id, sem: sem.id };
    await db.saveConfig(cfg);
    return interaction.reply(ephemeral(`✅ CNH ativa: <@&${ativa.id}> • Sem CNH: <@&${sem.id}>${avisoCargoBot(interaction.guild, [ativa.id, sem.id])}`));
  }

  if (sub === 'categoria') {
    const tipo = interaction.options.getString('tipo');
    const categoria = interaction.options.getChannel('categoria');
    cfg.ticketCategorias[tipo] = categoria.id;
    await db.saveConfig(cfg);
    return interaction.reply(ephemeral(`✅ Os tickets de **${tipo === 'policia' ? 'Polícia' : 'Facção'}** serão criados na categoria **${categoria.name}**.`));
  }

  // ver
  const linhasCanais = Object.entries(CANAIS).map(([k, nome]) => `${cfg.channels[k] ? '✅' : '❌'} ${nome}: ${cfg.channels[k] ? `<#${cfg.channels[k]}>` : 'não definido'}`);
  const linhasAprov = aprovChoices.map((a) => {
    const ids = cfg.approvers[a.value] || [];
    return `${ids.length ? '✅' : '❌'} ${a.name}: ${ids.length ? ids.map((id) => `<@&${id}>`).join(' ') : 'só administradores'}`;
  });
  const embed = new EmbedBuilder()
    .setTitle('⚙️ Configuração atual')
    .setColor(COR.padrao)
    .addFields(
      { name: 'Corporação', value: cfg.corporacao || '❌ não definido (use `/configurar nome`)' },
      { name: 'Canais', value: linhasCanais.join('\n').slice(0, 1024) },
      { name: 'Quem aprova', value: linhasAprov.join('\n').slice(0, 1024) },
      { name: 'Cargos cadastrados', value: `${cfg.cargos.length} (veja com \`/cargo listar\`)` },
      { name: 'Medalhas cadastradas', value: `${cfg.medalhas.length} (veja com \`/medalha listar\`)` },
      {
        name: 'CNH',
        value: cfg.cnh.ativa && cfg.cnh.sem
          ? `✅ Ativa: <@&${cfg.cnh.ativa}> • Sem CNH: <@&${cfg.cnh.sem}>`
          : '❌ não definido (use `/configurar cnh`)',
      }
    );
  return interaction.reply({ embeds: [embed], flags: ephemeral('').flags });
}

async function cargo(interaction) {
  if (!isAdmin(interaction.member)) return semPermissao(interaction);
  const sub = interaction.options.getSubcommand();
  const cfg = await db.getConfig(interaction.guildId);

  if (sub === 'adicionar') {
    const role = interaction.options.getRole('cargo');
    const sigla = interaction.options.getString('sigla').trim();
    const existente = cfg.cargos.find((c) => c.roleId === role.id);
    if (existente) existente.sigla = sigla;
    else cfg.cargos.push({ roleId: role.id, sigla });
    await db.saveConfig(cfg);

    const roleCompleto = interaction.guild.roles.cache.get(role.id);
    const meu = interaction.guild.members.me.roles.highest;
    const aviso = roleCompleto && (roleCompleto.managed || roleCompleto.position >= meu.position)
      ? '\n⚠️ Esse cargo está **acima (ou igual)** ao cargo do bot. Arraste o cargo do bot para cima dele em Configurações do servidor → Cargos, senão não consigo entregá-lo.'
      : '';
    return interaction.reply(ephemeral(`✅ Cargo <@&${role.id}> cadastrado com a sigla **${sigla}**.${aviso}`));
  }

  if (sub === 'remover') {
    const role = interaction.options.getRole('cargo');
    cfg.cargos = cfg.cargos.filter((c) => c.roleId !== role.id);
    await db.saveConfig(cfg);
    return interaction.reply(ephemeral(`✅ Cargo <@&${role.id}> removido da lista.`));
  }

  // listar
  if (!cfg.cargos.length) return interaction.reply(ephemeral('Nenhum cargo cadastrado ainda. Use `/cargo adicionar`.'));
  const texto = cfg.cargos.map((c) => `<@&${c.roleId}> → **[${c.sigla}]**`).join('\n');
  return interaction.reply(ephemeral(`**Cargos cadastrados:**\n${texto}`.slice(0, 1900)));
}

async function medalha(interaction) {
  if (!isAdmin(interaction.member)) return semPermissao(interaction);
  const sub = interaction.options.getSubcommand();
  const cfg = await db.getConfig(interaction.guildId);

  if (sub === 'adicionar') {
    const role = interaction.options.getRole('cargo');
    const nome = interaction.options.getString('nome').trim();
    const existente = cfg.medalhas.find((m) => m.roleId === role.id);
    if (existente) existente.nome = nome;
    else cfg.medalhas.push({ roleId: role.id, nome });
    await db.saveConfig(cfg);
    return interaction.reply(ephemeral(`✅ Medalha <@&${role.id}> cadastrada como **${nome}**.${avisoCargoBot(interaction.guild, [role.id])}`));
  }

  if (sub === 'remover') {
    const role = interaction.options.getRole('cargo');
    cfg.medalhas = cfg.medalhas.filter((m) => m.roleId !== role.id);
    await db.saveConfig(cfg);
    return interaction.reply(ephemeral(`✅ Medalha <@&${role.id}> removida da lista.`));
  }

  // listar
  if (!cfg.medalhas.length) return interaction.reply(ephemeral('Nenhuma medalha cadastrada ainda. Use `/medalha adicionar`.'));
  const texto = cfg.medalhas.map((m) => `<@&${m.roleId}> → **${m.nome}**`).join('\n');
  return interaction.reply(ephemeral(`**Medalhas cadastradas:**\n${texto}`.slice(0, 1900)));
}

async function painel(interaction) {
  if (!isAdmin(interaction.member)) return semPermissao(interaction);
  const tipo = interaction.options.getString('tipo');
  const escolhido = interaction.options.getChannel('canal');
  const canal = await interaction.guild.channels.fetch(escolhido ? escolhido.id : interaction.channelId);
  try {
    if (tipo.startsWith('ticket_')) await tickets.postarPainel(canal, tipo.replace('ticket_', ''));
    else await postarPainel(canal, tipo);
  } catch (err) {
    console.error(err);
    return interaction.reply(ephemeral('❌ Não consegui postar o painel. Confira se o bot pode ver e enviar mensagens nesse canal.'));
  }
  return interaction.reply(ephemeral(`✅ Painel postado em ${canal}.`));
}

async function ajuda(interaction) {
  const embed = new EmbedBuilder()
    .setTitle('📖 Como configurar o bot')
    .setColor(COR.padrao)
    .setDescription(
      [
        '**1.** `/configurar nome` — nome da corporação.',
        '**2.** `/cargo adicionar` — cadastre cada cargo policial com a sigla (ex: SD 2º CLASS).',
        '**3.** `/configurar canal` — escolha o canal de cada função (mandados, upamentos, set, medalhas, CNH, ausências, patrulha, apreensões, prisões; o de registro dos tickets é opcional).',
        '**4.** `/configurar aprovador` — diga quais cargos aprovam mandados, upamentos, sets, medalhas, CNH e ausências, e quem é a **equipe dos tickets** (polícia e facção).',
        '**5.** `/painel` — poste cada painel no canal que os policiais vão usar.',
        '**6.** `/configurar ver` — confira se está tudo certo.',
        '',
        '**Importante:** o cargo do bot precisa estar ACIMA dos cargos policiais na lista de cargos do servidor.',
        '**Embeds:** use `/embed criar` e `/embed editar`.',
        '**Medalhas:** cadastre cada medalha (que também é um cargo) com `/medalha adicionar`.',
        '**CNH:** use `/configurar cnh` para escolher o cargo "CNH ativa" e o cargo "sem CNH".',
        '**Tickets:** `/painel tipo:Tickets da Polícia` e `/painel tipo:Tickets da Facção`. Opcional: `/configurar categoria` para escolher onde os canais dos tickets são criados.',
        '**Mandado aprovado:** o aprovador usa `/mandado-foto` para anexar a foto.',
      ].join('\n')
    );
  return interaction.reply({ embeds: [embed], flags: ephemeral('').flags });
}

module.exports = { commandDefs, handleCommand };
