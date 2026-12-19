// Criador de embeds feito direto pelo Discord (/embed criar e /embed editar).
const { ActionRowBuilder, EmbedBuilder, ModalBuilder, TextInputBuilder, TextInputStyle } = require('discord.js');
const { EPH, ephemeral, isAdmin, parseColor } = require('./utils');

function campo(id, label, estilo, max, valor, placeholder) {
  const input = new TextInputBuilder()
    .setCustomId(id)
    .setLabel(label)
    .setStyle(estilo)
    .setRequired(false)
    .setMaxLength(max);
  if (placeholder) input.setPlaceholder(placeholder);
  if (valor) input.setValue(String(valor).slice(0, max));
  return new ActionRowBuilder().addComponents(input);
}

function montarModal(customId, titulo, v = {}) {
  return new ModalBuilder()
    .setCustomId(customId)
    .setTitle(titulo)
    .addComponents(
      campo('titulo', 'Título', TextInputStyle.Short, 256, v.titulo),
      campo('descricao', 'Texto (descrição)', TextInputStyle.Paragraph, 4000, v.descricao),
      campo('cor', 'Cor em hexadecimal (ex: #D0021B)', TextInputStyle.Short, 7, v.cor, '#D0021B'),
      campo('imagem', 'Link da imagem grande (opcional)', TextInputStyle.Short, 500, v.imagem),
      campo('rodape', 'Rodapé (opcional)', TextInputStyle.Short, 200, v.rodape)
    );
}

// /embed criar  e  /embed editar
async function comando(interaction) {
  if (!isAdmin(interaction.member)) {
    return interaction.reply(ephemeral('🚫 Só administradores podem usar o criador de embeds.'));
  }
  const sub = interaction.options.getSubcommand();
  const canalOpcao = interaction.options.getChannel('canal');
  const canalId = canalOpcao ? canalOpcao.id : interaction.channelId;

  if (sub === 'criar') {
    return interaction.showModal(montarModal(`embedmodal:criar:${canalId}`, 'Criar embed'));
  }

  // editar
  const msgId = interaction.options.getString('mensagem').trim();
  const canal = await interaction.guild.channels.fetch(canalId).catch(() => null);
  const msg = canal ? await canal.messages.fetch(msgId).catch(() => null) : null;
  if (!msg || msg.author.id !== interaction.client.user.id || !msg.embeds[0]) {
    return interaction.reply(ephemeral('❌ Não achei essa mensagem. Ela precisa ser um embed enviado por este bot, no canal escolhido (ou neste canal). Use o ID da mensagem.'));
  }
  const e = msg.embeds[0];
  const valores = {
    titulo: e.title || '',
    descricao: e.description || '',
    cor: e.color ? '#' + e.color.toString(16).padStart(6, '0') : '',
    imagem: (e.image && e.image.url) || '',
    rodape: (e.footer && e.footer.text) || '',
  };
  return interaction.showModal(montarModal(`embedmodal:editar:${canalId}:${msgId}`, 'Editar embed', valores));
}

// Formulário do embed enviado
async function handleModal(interaction) {
  const [, acao, canalId, msgId] = interaction.customId.split(':');
  if (!isAdmin(interaction.member)) {
    return interaction.reply(ephemeral('🚫 Só administradores podem usar o criador de embeds.'));
  }
  const pegar = (id) => interaction.fields.getTextInputValue(id).trim();
  const titulo = pegar('titulo');
  const descricao = pegar('descricao');
  const cor = pegar('cor');
  const imagem = pegar('imagem');
  const rodape = pegar('rodape');

  if (!titulo && !descricao) {
    return interaction.reply(ephemeral('❌ Preencha pelo menos o título ou o texto.'));
  }
  await interaction.deferReply({ flags: EPH });

  const embed = new EmbedBuilder().setColor(parseColor(cor));
  if (titulo) embed.setTitle(titulo);
  if (descricao) embed.setDescription(descricao);
  if (/^https?:\/\//i.test(imagem)) embed.setImage(imagem);
  if (rodape) embed.setFooter({ text: rodape });

  try {
    const canal = await interaction.guild.channels.fetch(canalId);
    if (acao === 'criar') {
      const enviada = await canal.send({ embeds: [embed] });
      return interaction.editReply(`✅ Embed enviado em ${canal}! ID da mensagem (para editar depois): \`${enviada.id}\``);
    }
    const msg = await canal.messages.fetch(msgId);
    await msg.edit({ embeds: [embed] });
    return interaction.editReply('✅ Embed editado!');
  } catch (err) {
    console.error(err);
    return interaction.editReply('❌ Não consegui enviar. Confira o link da imagem e se o bot tem permissão no canal.');
  }
}

module.exports = { comando, handleModal };
