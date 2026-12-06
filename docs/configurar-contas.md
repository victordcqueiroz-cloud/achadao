# Configurar as contas (passo a passo)

Este guia é para quem nunca fez isso antes. Siga na ordem. Tudo é gratuito.

> Os nomes de menus mudam de vez em quando. Quando um botão não tiver exatamente o nome abaixo, procure por algo parecido (está dito o que procurar).

## Regras de ouro

- **Nunca** cole senhas, tokens ou chaves em arquivos do projeto, em conversas ou em prints. Elas só ficam nos "Secrets" do GitHub.
- A chave `service_role` do Supabase é como a chave mestra do banco de dados: quem a tem consegue ler, alterar e apagar tudo. **Nunca** a compartilhe, nem a coloque no site.
- Guarde os códigos de recuperação do 2FA em um lugar seguro (gerenciador de senhas ou papel guardado em casa).

## 1. Ligue a verificação em duas etapas (2FA) em tudo, primeiro

Faça isso **antes** de criar qualquer outra coisa, em cada conta: GitHub, Supabase, Cloudflare (e depois Telegram e os programas de afiliados).

1. Instale um aplicativo autenticador no celular (por exemplo Google Authenticator, Microsoft Authenticator ou Aegis).
2. Em cada site, abra as configurações de segurança da conta e procure por "Two-factor authentication", "2FA" ou "Verificação em duas etapas".
3. Escolha a opção de **aplicativo autenticador**, leia o QR code com o aplicativo e digite o código de 6 dígitos.
4. Salve os códigos de recuperação.

## 2. Supabase (o banco de dados)

1. Acesse supabase.com e crie a conta (pode entrar com o GitHub).
2. Crie um projeto novo (procure por "New project"). Escolha o plano **Free**, um nome (ex.: `achadao`) e uma senha do banco forte; guarde-a no gerenciador de senhas. Escolha a região mais próxima (São Paulo, se houver).
3. Espere o projeto terminar de ser criado (alguns minutos).
4. Anote o **project ref**: é o código na URL do painel (`supabase.com/dashboard/project/<ref>`) e também a parte inicial da URL do projeto (`https://<ref>.supabase.co`).

### Aplicar a migração (criar as tabelas)

No terminal, dentro da pasta do projeto (precisa de Node 22 e `npm install` feito):

```
npx supabase login
npx supabase link --project-ref <ref>
npx supabase db push
```

- `login` abre o navegador para você autorizar.
- `link` pede a senha do banco criada no passo 2.
- `db push` cria as tabelas e liga a proteção (RLS). Confirme quando perguntar.

### Onde achar a URL e a chave `service_role`

1. No painel do projeto, abra as configurações (ícone de engrenagem, "Project Settings") e procure a seção **API** (em versões novas pode estar em "API Keys" ou "Data API").
2. Copie a **Project URL** (algo como `https://<ref>.supabase.co`). Ela será o segredo `SUPABASE_URL`.
3. Na lista de chaves, procure pela chave **`service_role`** (em versões novas pode aparecer como "secret key"). Clique em revelar e copie. Ela será o segredo `SUPABASE_SERVICE_ROLE_KEY`.
4. Não use a chave `anon`/`public` aqui; ela não tem permissão para gravar.

Lembre: a `service_role` nunca é compartilhada nem colocada no código.

## 3. Cloudflare Pages (onde o site fica)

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

## 4. GitHub: segredos e variável

No repositório do projeto, abra **Settings**, depois **Secrets and variables**, depois **Actions**.

Na aba **Secrets** (botão "New repository secret"), crie os 4 segredos, com exatamente estes nomes:

| Nome | Valor |
|---|---|
| `SUPABASE_URL` | Project URL do Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | chave `service_role` do Supabase |
| `CLOUDFLARE_API_TOKEN` | token criado no passo 3 |
| `CLOUDFLARE_ACCOUNT_ID` | Account ID da Cloudflare |

Na aba **Variables** (botão "New repository variable"), crie as variáveis (não são segredos):

| Nome | Valor |
|---|---|
| `CLOUDFLARE_PAGES_PROJECT` | o nome do projeto no Cloudflare Pages (ex.: `achadao`) |
| `SITE_URL` | o endereço público do site, com `https://` e sem barra no fim (ex.: `https://achadao.pages.dev`, ou o seu domínio quando tiver um) |

`SITE_URL` é usada no build para os links canônicos, o sitemap e o `robots.txt`. É opcional: se não existir, o site usa `https://achadao.pages.dev`. Se o nome do seu projeto no Cloudflare for outro, crie a variável com `https://<nome-do-projeto>.pages.dev`; senão os buscadores recebem o endereço errado.

### Ligar a varredura de segredos

Ainda em **Settings**, procure **Advanced Security** (ou "Code security"; o nome varia) e ligue:

- **Secret scanning**: avisa se um segredo for parar no repositório.
- **Push protection**: bloqueia o envio de código que contenha um segredo.

Em repositórios públicos essas opções são gratuitas.

## 5. Rodar pela primeira vez

1. No repositório, abra a aba **Actions**.
2. Na lista da esquerda, escolha **Coletar e publicar**.
3. Clique em **Run workflow** (botão à direita) e confirme na branch principal.
4. Aguarde alguns minutos e atualize a página.

**Sucesso parece assim:**

- A execução termina com o ícone verde, com todos os passos marcados (coletar, snapshot, build, verificar e publicar).
- O site abre em `https://<nome-do-projeto>.pages.dev` e mostra as ofertas.

**Se ficar vermelho:** abra a execução, clique no passo que falhou e leia a mensagem. Causas comuns: nome de segredo escrito diferente, token da Cloudflare sem a permissão Pages Edit, migração do Supabase não aplicada. Quando falha, **nada é publicado**: o site continua com a última versão boa.

Depois disso, o pipeline roda sozinho a cada 2 horas.
