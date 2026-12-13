// Comandos de barra (/configurar, /cargo, /painel, /mandado-foto, /embed, /ajuda)
const { SlashCommandBuilder, PermissionFlagsBits, ChannelType, EmbedBuilder } = require('discord.js');
const db = require('./db');
const { CANAIS, FORMS, postarPainel, mandadoFoto } = require('./panels');
const embeds = require('./embeds');
const { COR, ephemeral, isAdmin } = require('./utils');

const canalChoices = Object.entries(CANAIS).map(([value, name]) => ({ name, value }));
const aprovChoices = [
  { name: 'Mandados', value: 'mandados' },
  { name: 'Corregedoria (upamentos)', value: 'upamentos' },
  { name: 'Recrutamento (pedidos de set)', value: 'set' },
];
const painelChoices = Object.entries(FORMS).map(([value, f]) => ({
  name: f.painelTitulo.replace(/^\S+\s/, ''),
  value,
}));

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
    case 'painel': return painel(interaction);
    case 'mandado-foto': return mandadoFoto(interaction);
    case 'embed': return embeds.comando(interaction);
    case 'ajuda': return ajuda(interaction);
  }
}

const semPermissao = (interaction) => interaction.reply(ephemeral('🚫 Só administradores podem usar esse comando.'));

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
      { name: 'Canais', value: linhasCanais.join('\n') },
      { name: 'Quem aprova', value: linhasAprov.join('\n') },
      { name: 'Cargos cadastrados', value: `${cfg.cargos.length} (veja com \`/cargo listar\`)` }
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

async function painel(interaction) {
  if (!isAdmin(interaction.member)) return semPermissao(interaction);
  const tipo = interaction.options.getString('tipo');
  const escolhido = interaction.options.getChannel('canal');
  const canal = await interaction.guild.channels.fetch(escolhido ? escolhido.id : interaction.channelId);
  try {
    await postarPainel(canal, tipo);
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
        '**3.** `/configurar canal` — escolha o canal de cada função (mandados, upamentos, set, patrulha, apreensões, prisões).',
        '**4.** `/configurar aprovador` — diga quais cargos aprovam mandados, upamentos e sets.',
        '**5.** `/painel` — poste cada painel no canal que os policiais vão usar.',
        '**6.** `/configurar ver` — confira se está tudo certo.',
        '',
        '**Importante:** o cargo do bot precisa estar ACIMA dos cargos policiais na lista de cargos do servidor.',
        '**Embeds:** use `/embed criar` e `/embed editar`.',
        '**Mandado aprovado:** o aprovador usa `/mandado-foto` para anexar a foto.',
      ].join('\n')
    );
  return interaction.reply({ embeds: [embed], flags: ephemeral('').flags });
}

module.exports = { commandDefs, handleCommand };
