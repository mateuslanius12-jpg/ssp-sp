# 🚓 Bot de Polícia para GTA RP

Um único bot que você convida para **vários servidores** (PM, PC, PRF...). Cada servidor tem a **sua própria configuração**, feita toda pelo Discord.

**O que ele faz**
- 📜 Mandados: pedido (nome, ID, motivo) → aprovar/reprovar → foto do mandado → canal de registro
- 📈 Upamentos (Corregedoria): cargo atual, cargo desejado e motivo → aprovar/reprovar
- 🪪 Pedir set: nome, ID, cargo e autorização → aceito = recebe o cargo e o apelido `[SIGLA] NOME | ID`
- 🏅 Medalhas: pedido (medalha e motivo) → aprovar/reprovar → recebe o cargo da medalha
- 🚗 CNH: escolhe "Tenho CNH" (informa categoria) ou "Não tenho CNH" → liberação → cargo "CNH ativa" ou "sem CNH"
- 🕒 Ausências: nome, ID, quantidade de dias e motivo → aprovar/reprovar (mostra a data de retorno)
- 🎫 Tickets em canal privado, de 2 tipos:
  - **Polícia:** transferência, denúncia, solicitar afastamento, solicitar inscrição em curso, solicitar desligamento da corporação
  - **Facção:** solicitar saída da organização, denunciar membro, justificar ausência
- 🚓 Relatório de patrulha, 🧰 apreensões, 🚔 prisões
- 🎨 Criador de embeds (`/embed criar` e `/embed editar`)
- 💤 Anti-sono: o bot visita o próprio link a cada 5 minutos

## 🗄️ Onde ficam os dados (sem banco externo)

Quando o bot entra num servidor, ele **cria sozinho um canal privado** chamado `bot-banco-de-dados` e guarda as configurações lá. Só administradores enxergam esse canal.

- ⚠️ **Não apague esse canal nem as mensagens dele**, senão as configurações daquele servidor se perdem.
- Não escreva nada nesse canal.
- Quando o Render reinicia, o bot lê o canal de volta e continua de onde parou.
- Para criar o canal, o bot precisa da permissão **Gerenciar Canais** (o link de convite abaixo já inclui).

---

## PARTE 1 — Criar o bot no Discord

1. Entre em https://discord.com/developers/applications e clique em **New Application**. Dê um nome.
2. No menu da esquerda, abra **Bot**. Clique em **Reset Token** e **copie o token** (guarde num bloco de notas).
   - ⚠️ O token é a senha do bot. Nunca mande para ninguém nem coloque no GitHub.
3. Não precisa ligar nenhuma "Privileged Intent". Pode deixar tudo desligado.
4. Abra **General Information** e copie o **Application ID**.
5. Monte o link de convite trocando `SEU_APPLICATION_ID`:

```
https://discord.com/oauth2/authorize?client_id=SEU_APPLICATION_ID&permissions=402770960&scope=bot+applications.commands
```

6. Abra o link e convide o bot para cada servidor (PM, PC, PRF...).

## PARTE 2 — Subir no GitHub

1. Extraia o arquivo `.zip` no seu computador.
2. Em https://github.com crie um repositório novo (pode ser **Private**).
3. Clique em **Add file → Upload files** e arraste **o conteúdo da pasta** (pasta `src`, `package.json`, `.gitignore`, `README.md`, `.env.example`).
4. Clique em **Commit changes**.

## PARTE 3 — Colocar no Render

1. Em https://render.com crie uma conta e conecte o GitHub.
2. **New +** → **Web Service** → escolha o repositório.
3. Preencha:
   - **Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** Free
4. Em **Environment Variables** adicione só uma:
   - `DISCORD_TOKEN` = o token do bot
5. Clique em **Create Web Service**. Quando aparecer `🤖 Online como ...` e `🗄️ Canal do banco criado` nos logs, o bot está no ar.

### Sobre o anti-sono
O bot visita o próprio link a cada 5 minutos, então o Render não o coloca para dormir. Por garantia, crie também um monitor grátis no https://uptimerobot.com apontando para o link do seu serviço (ex: `https://seu-bot.onrender.com`).

## PARTE 4 — Configurar dentro do Discord (em cada servidor)

1. **Arraste o cargo do bot para cima** dos cargos policiais (Configurações do servidor → Cargos). Sem isso ele não consegue dar cargo nem trocar apelido.
2. `/configurar nome` — nome da corporação.
3. `/cargo adicionar` — para cada cargo policial, escolha o cargo e a sigla (ex: `SD 2º CLASS`).
   - `/medalha adicionar` — para cada medalha, escolha o cargo da medalha e o nome dela.
   - `/configurar cnh` — escolha o cargo **CNH ativa** e o cargo **sem CNH**.
4. `/configurar canal` — um por função (o de registro dos tickets é opcional).
5. `/configurar aprovador` — quais cargos aprovam mandados, upamentos, sets, medalhas, CNH e ausências. Aqui também você define a **equipe dos tickets** (escolha "Tickets da Polícia" e "Tickets da Facção").
6. `/painel` — poste cada painel no canal onde os policiais vão clicar (inclui "Tickets da Polícia" e "Tickets da Facção").
   - Opcional: `/configurar categoria` escolhe em qual categoria do Discord os canais dos tickets são criados.
7. `/configurar ver` — confira se está tudo certo.

### Como funciona o mandado
1. Policial clica em **Solicitar mandado** e preenche.
2. O pedido cai no canal de pedidos com **Aprovar / Reprovar**.
3. Se aprovado, o aprovador usa `/mandado-foto codigo:XXXXXX foto:(imagem)`.
4. O mandado com a foto vai para o canal de **registro de mandados**.

### Como funcionam medalha, CNH e ausência
- **Medalha:** o policial digita o nome da medalha (ela precisa estar cadastrada). Aprovada, ele recebe o cargo da medalha.
- **CNH:** o painel tem dois botões. **Tenho CNH** pede nome, ID e categoria. **Não tenho CNH** pede só nome e ID. Quando o responsável libera, quem disse que tem ganha **CNH ativa** e quem disse que não tem ganha **sem CNH**.
- **Ausência:** o policial informa os dias (só o número). Quando aprovada, o bot mostra a data de retorno.

### Como funcionam os tickets
1. A pessoa clica no tipo de ticket e preenche nome, ID e os detalhes.
2. O bot cria um **canal privado** só para ela e para a equipe do ticket.
3. Quem abriu, ou a equipe, clica em **Fechar ticket**. O canal é apagado em 5 segundos e, se você configurou o canal de registro, um resumo fica salvo lá.
4. Cada pessoa só pode ter **1 ticket aberto por tipo** (polícia ou facção).

---

## Erros comuns

| Problema | Solução |
|---|---|
| Os comandos `/` não aparecem | Convide o bot com o link da Parte 1 (precisa de `applications.commands`) e aguarde 1 minuto. |
| "Não consegui criar/abrir o canal do banco de dados" | Dê ao bot a permissão **Gerenciar Canais** (Configurações do servidor → Cargos → cargo do bot). Depois que o canal `bot-banco-de-dados` existir, pode tirar a permissão. |
| Configurações sumiram | Alguém apagou o canal `bot-banco-de-dados` ou as mensagens dele. Configure de novo com `/configurar`. |
| "Não consegui entregar o cargo" | Arraste o cargo do bot para cima dos cargos policiais. |
| "Não consegui trocar o apelido" | O bot não muda o apelido do dono do servidor nem de quem tem cargo acima dele. |
| "Não consegui enviar no canal" | Dê ao bot permissão de ver o canal, enviar mensagens, inserir links e anexar arquivos. |
| "Falta a variável DISCORD_TOKEN" | Adicione `DISCORD_TOKEN` no Render (Environment). |
| "Não encontrei essa medalha" | A medalha precisa estar cadastrada com `/medalha adicionar`. O policial digita o nome exato. |
| "Os cargos de CNH ainda não foram configurados" | Use `/configurar cnh` e escolha os dois cargos. |
| "A equipe desse ticket ainda não foi configurada" | Use `/configurar aprovador` e escolha "Tickets da Polícia" ou "Tickets da Facção". |
| "Não consegui criar o canal do ticket" | O bot precisa da permissão **Gerenciar Canais** (e acesso à categoria, se você escolheu uma). |
| "Não encontrei esse cargo" ao pedir set | O cargo precisa estar cadastrado com `/cargo adicionar`. O policial digita a sigla ou o nome do cargo. |
