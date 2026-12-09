# Configurar as contas (passo a passo)

Este guia é para quem nunca fez isso antes. Siga na ordem. Tudo é gratuito.

> Os nomes de menus mudam de vez em quando. Quando um botão não tiver exatamente o nome abaixo, procure por algo parecido (está dito o que procurar).

## Regras de ouro

- **Nunca** cole senhas, tokens ou chaves em arquivos do projeto, em conversas ou em prints. Elas só ficam nos "Secrets" do GitHub.
- A chave `service_role` do Supabase é como a chave mestra do banco de dados: quem a tem consegue ler, alterar e apagar tudo. **Nunca** a compartilhe, nem a coloque no site.
- Guarde os códigos de recuperação do 2FA em um lugar seguro (gerenciador de senhas ou papel guardado em casa).
- Os logs do GitHub Actions de um repositório público são públicos. **Nenhum código do projeto pode imprimir no log** URL de API das lojas (pode conter token), resposta das lojas ou dado de usuário (por exemplo, ids do Telegram dos alertas). Imprima só contagens e motivos, como o coletor e o snapshot já fazem.
- Se uma chave vazar (WhatsApp, e-mail, print, conversa com IA), gere uma nova na hora: Supabase em "API Keys" (rotate), Cloudflare em "Roll" no token.

## 1. Ligue a verificação em duas etapas (2FA) em tudo, primeiro

Faça isso **antes** de criar qualquer outra coisa, em cada conta: GitHub, Supabase, Cloudflare (e depois Telegram e os programas de afiliados).

1. Instale um aplicativo autenticador no celular (por exemplo Google Authenticator, Microsoft Authenticator ou Aegis).
2. Em cada site, abra as configurações de segurança da conta e procure por "Two-factor authentication", "2FA" ou "Verificação em duas etapas".
3. Escolha a opção de **aplicativo autenticador**, leia o QR code com o aplicativo e digite o código de 6 dígitos.
4. Salve os códigos de recuperação.

## 2. GitHub: e-mail privado

Os commits que você fizer levam o e-mail configurado no seu git, e num repositório público ele fica visível para todo mundo.

1. No GitHub, abra **Settings → Emails**.
2. Marque **Keep my email addresses private** e **Block command line pushes that expose my email**.
3. Na mesma página aparece um endereço do tipo `12345678+seu-usuario@users.noreply.github.com`. No terminal, dentro da pasta do projeto, configure o git com ele:

```
git config user.email "12345678+seu-usuario@users.noreply.github.com"
```

## 3. Supabase (o banco de dados)

1. Acesse supabase.com e crie a conta (pode entrar com o GitHub).
2. Crie um projeto novo (procure por "New project"). Escolha o plano **Free**, um nome (ex.: `achadao`) e uma senha do banco forte; guarde-a no gerenciador de senhas. Escolha a região mais próxima (São Paulo, se houver).
3. Espere o projeto terminar de ser criado (alguns minutos).
4. Anote o **project ref**: é o código na URL do painel (`supabase.com/dashboard/project/<ref>`) e também a parte inicial da URL do projeto (`https://<ref>.supabase.co`).

### Desligar o cadastro de usuários

O site não tem contas de usuário, mas o Supabase vem com o cadastro ligado. No painel do projeto, abra **Authentication**, procure as configurações de cadastro (em "Sign In / Providers" ou "Settings") e **desligue "Allow new users to sign up"**. Salve.

### Aplicar as migrações (criar as tabelas e as permissões)

No terminal, dentro da pasta do projeto (precisa de Node 22 e `npm ci` feito; o `supabase` já vem instalado no projeto, na versão travada no `package-lock.json`, e o `--no-install` garante que nada é baixado na hora):

```
npx --no-install supabase login
npx --no-install supabase link --project-ref <ref>
npx --no-install supabase db push
npx --no-install supabase logout
```

- `login` abre o navegador para você autorizar.
- `link` pede a senha do banco criada no início desta seção. Ele cria a pasta `supabase/.temp/`, que o `.gitignore` já ignora.
- `db push` aplica **todas** as migrações da pasta `supabase/migrations`: cria as tabelas, liga a proteção (RLS) e deixa a chave pública (`anon`) só com leitura das ofertas, do histórico de preços e dos cupons. Confirme quando perguntar.
- `logout` apaga do seu computador o token de acesso total à sua conta Supabase que o `login` criou. Rode sempre ao terminar.

Sempre que o projeto ganhar uma migração nova, repita esses quatro comandos antes da próxima coleta.

### Onde achar a URL e as chaves

1. No painel do projeto, abra as configurações (ícone de engrenagem, "Project Settings") e procure a seção **API** (em versões novas pode estar em "API Keys" ou "Data API").
2. Copie a **Project URL** (algo como `https://<ref>.supabase.co`). Ela será o segredo `SUPABASE_URL`.
3. Na lista de chaves, procure pela chave **`service_role`** (em versões novas pode aparecer como "secret key"). Clique em revelar e copie. Ela será o segredo `SUPABASE_SERVICE_ROLE_KEY`. Só a coleta usa essa chave (ela grava no banco).
4. Copie também a chave **`anon`** (em versões novas pode aparecer como "publishable key"). Ela será o segredo `SUPABASE_ANON_KEY`. O snapshot usa essa chave: ela só lê o que o site já mostra, e não grava nada.

Lembre: a `service_role` nunca é compartilhada nem colocada no código.

## 4. Cloudflare Pages (onde o site fica)

1. Acesse cloudflare.com e crie a conta (com 2FA ligado).
2. No painel, procure por **Workers & Pages** e crie um projeto do tipo **Pages**. Escolha **Direct Upload** (enviar arquivos direto, sem conectar ao GitHub).
3. Dê um nome ao projeto (ex.: `achadao`). Esse nome será a variável `CLOUDFLARE_PAGES_PROJECT`, e o site ficará em `https://<nome>.pages.dev`.
4. Se o assistente pedir um primeiro envio de arquivos, pode enviar uma pasta com um arquivo `index.html` qualquer só para criar o projeto; o pipeline substituirá depois.
5. Anote o **Account ID**: aparece na página inicial da conta ou na barra lateral da página do Workers & Pages. Será o segredo `CLOUDFLARE_ACCOUNT_ID`.

### Token de API com permissão mínima

1. Clique no ícone do seu perfil, depois em **My Profile**, e procure **API Tokens** (ou abra dash.cloudflare.com/profile/api-tokens).
2. Clique em **Create Token** e escolha **Create Custom Token** (ou "Get started" ao lado de token personalizado).
3. Dê um nome (ex.: `achadao-deploy`).
4. Em **Permissions**, escolha: Account, **Cloudflare Pages**, **Edit**. **Só essa permissão**, nada mais.
5. Em **Account Resources**, escolha apenas a sua conta.
6. Crie o token e copie o valor **na hora**: ele só aparece uma vez. Será o segredo `CLOUDFLARE_API_TOKEN`.
7. Nunca use a "Global API Key" da Cloudflare.

> Sobre HTTPS: o site envia o cabeçalho `Strict-Transport-Security` com `includeSubDomains`. Quando você usar um domínio próprio, os navegadores passam a exigir HTTPS em **todos** os subdomínios dele por um ano; um subdomínio sem HTTPS deixa de abrir.

## 5. GitHub: configurações do repositório

Faça logo depois de criar o repositório (e do primeiro push). Os nomes dos menus podem variar um pouco.

### Varredura de segredos

Em **Settings**, procure **Advanced Security** (ou "Code security") e ligue:

- **Secret scanning**: avisa se um segredo for parar no repositório.
- **Push protection**: bloqueia o envio de código que contenha um segredo.

Em repositórios públicos essas opções são gratuitas.

### Actions

Em **Settings → Actions → General**:

- Em "Fork pull request workflows from outside collaborators", escolha **Require approval for all external contributors** (PRs de outras pessoas só rodam o CI depois que você aprovar).
- Em "Workflow permissions", escolha **Read repository contents and packages permissions**.
- **Desmarque** "Allow GitHub Actions to create and approve pull requests".

### Proteger a `main`

Em **Settings → Branches** (ou "Rules → Rulesets"), crie uma regra para a branch `main`:

- exigir pull request antes de juntar;
- exigir que o CI passe;
- bloquear force push e exclusão da branch.

### Environment `producao` com os segredos

Os segredos ficam num **environment**, não soltos no repositório: assim só a branch `main` recebe as chaves, e um workflow alterado em outra branch não consegue usá-las.

1. Em **Settings → Environments**, clique em **New environment** e dê o nome `producao` (exatamente assim).
2. Em **Deployment branches and tags**, escolha **Selected branches and tags** e adicione só `main`.
3. Ainda no environment, em **Environment secrets**, crie os 5 segredos (e, quando a Shopee aprovar, mais 2: veja o passo 7), com exatamente estes nomes:

| Nome | Valor | Quem usa |
|---|---|---|
| `SUPABASE_URL` | Project URL do Supabase | coleta e snapshot |
| `SUPABASE_SERVICE_ROLE_KEY` | chave `service_role` do Supabase | só a coleta |
| `SUPABASE_ANON_KEY` | chave `anon` do Supabase | só o snapshot |
| `CLOUDFLARE_API_TOKEN` | token criado no passo 4 | só a publicação |
| `CLOUDFLARE_ACCOUNT_ID` | Account ID da Cloudflare | só a publicação |

4. Em **Environment variables**, crie as variáveis (não são segredos):

| Nome | Valor |
|---|---|
| `CLOUDFLARE_PAGES_PROJECT` | o nome do projeto no Cloudflare Pages (ex.: `achadao`) |
| `SITE_URL` | o endereço público do site, com `https://` e sem barra no fim (ex.: `https://achadao.pages.dev`, ou o seu domínio quando tiver um) |

5. Se você já tinha criado algum desses segredos em **Settings → Secrets and variables → Actions** (soltos no repositório), apague-os de lá.

`SITE_URL` é usada no build para os links canônicos, o sitemap e o `robots.txt`. É opcional: se não existir, o site usa `https://achadao.pages.dev`. Se o nome do seu projeto no Cloudflare for outro, crie a variável com `https://<nome-do-projeto>.pages.dev`; senão os buscadores recebem o endereço errado.

## 6. Rodar pela primeira vez

1. No repositório, abra a aba **Actions**.
2. Na lista da esquerda, escolha **Coletar e publicar**.
3. Clique em **Run workflow** (botão à direita) e confirme na branch principal.
4. Aguarde alguns minutos e atualize a página.

**Sucesso parece assim:**

- A execução termina com o ícone verde, com os três jobs marcados: **coletar**, **construir** (snapshot, build e verificação) e **publicar**.
- O site abre em `https://<nome-do-projeto>.pages.dev` e mostra as ofertas.

**Se ficar vermelho:** abra a execução, clique no passo que falhou e leia a mensagem. Causas comuns: nome de segredo escrito diferente, segredo criado fora do environment `producao`, token da Cloudflare sem a permissão Pages Edit, migração do Supabase não aplicada. Quando falha, **nada é publicado**: o site continua com a última versão boa.

Depois disso, o pipeline roda sozinho a cada 2 horas.

## 7. Shopee Afiliados → Open API (ofertas reais)

Faça isto só depois que a Shopee aprovar o seu cadastro de afiliado. Enquanto isso não acontecer, não precisa fazer nada: o site continua mostrando as ofertas de exemplo.

### 7.1 Primeiro: atualizar o banco (antes de colar as chaves)

A Shopee não informa o valor do frete, e o banco ainda não sabe guardar "frete desconhecido". Sem este passo, a primeira coleta real dá erro ao gravar. Faça **antes** do passo 7.3:

1. Abra o painel do Supabase (supabase.com/dashboard) e entre no projeto do Achadão.
2. No menu da esquerda, clique em **SQL Editor** (ícone de `>_`) e depois em **New query**.
3. No seu computador, abra o arquivo `supabase/migrations/20261208000000_frete_nulo.sql` do projeto, copie **todo** o texto e cole no editor.
4. Clique em **Run** (ou aperte Ctrl+Enter). Deve aparecer "Success. No rows returned".
5. Pronto. Não precisa repetir. (Se você aplica as migrações pelo terminal com `npx --no-install supabase db push`, como no passo 3, este arquivo já vai junto, e o SQL Editor é desnecessário.)

### 7.2 Pegar o App ID e o Secret

1. Entre no painel do **Shopee Afiliados** (affiliate.shopee.com.br) com a sua conta aprovada.
2. Procure o menu **Open API** (ou "API para afiliados" / "Plataforma aberta"; o nome pode variar um pouco). Se não aparecer, a conta talvez ainda não tenha esse acesso: procure o suporte do Shopee Afiliados.
3. Nessa página aparecem dois dados: o **App ID** (um número) e o **Secret** (uma sequência longa de letras e números). O Secret é como uma senha: **nunca** o cole em arquivos do projeto, conversas ou prints. Se ele vazar, gere outro na hora, na mesma página.

### 7.3 Colar como segredos no GitHub

1. No GitHub, abra **Settings → Environments → `producao`** e, em **Environment secrets**, crie mais 2 segredos, com exatamente estes nomes:

| Nome | Valor | Quem usa |
|---|---|---|
| `SHOPEE_APP_ID` | o App ID | só a coleta |
| `SHOPEE_SECRET` | o Secret | só a coleta |

2. Rode **Coletar e publicar** (passo 6). Nos logs do passo "Coletar" deve aparecer algo como `shopee: busca 1 de 27 ...`, e no fim `shopee: salvas=...`.

### O que muda quando as chaves existem

- O coletor da Shopee passa a rodar **no lugar** do de exemplo (os dois nunca rodam juntos). As buscas ficam no arquivo `coletor/buscas-shopee.json` (categoria, palavra e quantidade de itens); para trocar o que o site procura, edite esse arquivo.
- Assim que existir uma oferta real no banco, o site **deixa de mostrar** as de exemplo e tira o aviso de demonstração sozinho. Apagar as linhas da loja `exemplo` no Supabase é opcional (só para limpar o banco).
- O frete da Shopee aparece como "Frete: consulte na loja" (a API não informa), e essas ofertas não entram no filtro "Frete grátis".
- Oferta que não aparece nas buscas de uma rodada **não** vira "esgotada" por isso: o coletor confere o item direto na Shopee e só marca como indisponível se ela confirmar que saiu. Oferta que ficar mais de 24 horas sem ser conferida some do site.

**Se a Shopee falhar:** confira se os dois nomes de segredo estão certos e se o environment é o `producao`. Se só algumas buscas falharem, a coleta segue com as outras e avisa "coleta incompleta" no log. Se a Shopee recusar a chave (erro 401/403 ou de assinatura), as buscas param na hora. A mensagem de erro do log nunca mostra o Secret.
