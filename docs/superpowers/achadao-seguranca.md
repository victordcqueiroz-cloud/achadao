# Revisão de segurança do Achadão (branch `fundacao`, commit 0e988df)

Data: 07/12/2026. Revisão só de leitura: nada no repositório foi alterado. Os testes de ataque foram feitos com cópias em `/tmp`, fora do projeto.

## Resumo

O risco geral é **baixo para publicar o repositório agora**: não há nenhuma senha, chave ou token no código nem no histórico do git (as duas branches), o banco tem RLS ligado em todas as tabelas e o site escapa corretamente todo texto vindo das lojas. Não há problema crítico nem alto. Os pontos que pedem atenção são de "defesa em camadas": o site confia cegamente no que está no banco (link e imagem), um título de produto com `<script` trava a publicação, e no pipeline as chaves ficam no mesmo "computador" que roda centenas de pacotes de terceiros.

Contagem: Crítico 0 · Alto 0 · Médio 5 · Baixo 7.

---

## Problemas encontrados

### Crítico

Nenhum.

### Alto

Nenhum.

### Médio

#### M1. A imagem da oferta não é conferida (já está nas pendências como "M2", mas o risco é concreto)

- **O que é:** o endereço da foto (`imagem`) vem da loja e vai direto para a página, sem nenhuma checagem. A validação confere preço, título e link, mas não a imagem.
- **Onde:** `packages/core/src/validacao.ts:56-69` (não olha `o.imagem`); usado em `apps/web/src/componentes/CardOferta.astro:17`, `apps/web/src/pages/oferta/[slug].astro:38`, `apps/web/src/layouts/Base.astro:43` (`og:image`) e `apps/web/src/componentes/DadosEstruturados.astro:15`. A CSP aceita imagem de qualquer site: `apps/web/public/_headers:2` (`img-src 'self' https: data:`).
- **Como alguém exploraria:** um vendedor (ou um feed adulterado) coloca como foto `https://site-do-atacante.com/pixel.gif`. Cada visitante que abre a página carrega essa imagem, e o atacante passa a ver o IP, o navegador e o horário de quem visita o Achadão (rastreamento escondido, o que contraria a página de Privacidade e a LGPD). Também dá para exibir uma imagem imprópria ou ofensiva no seu site, ou uma imagem `http://` (conteúdo misto). Testei: com `imagem: "http://tracker.evil/p.gif"` o build gerou 7 referências a esse endereço (página, cartões, `og:image` e JSON-LD). Não dá para rodar JavaScript por aqui (navegadores não executam script em `<img>`), então o dano é privacidade e reputação.
- **Como corrigir:**
  1. Em `validacao.ts`, aceitar `imagem` só se for `https:` e o domínio estiver numa lista de CDNs de imagem de cada loja (por exemplo, criar `DOMINIOS_IMAGEM` ao lado de `DOMINIOS_PERMITIDOS` em `dominios.ts`, com os domínios de imagem que a Shopee e o Mercado Livre usarem de verdade). Fora da lista: gravar `imagem: null` (a oferta continua, só sem foto). Limitar o tamanho (ex.: 500 caracteres).
  2. Depois disso, trocar na CSP `img-src 'self' https: data:` por `img-src 'self' https://<cdn-shopee> https://<cdn-mercadolivre>` (e tirar `data:` se não for usado).

#### M2. O site confia no banco: um link `javascript:` gravado no banco vira botão "Ver oferta"

- **O que é:** o link de afiliado só é conferido na hora da coleta. Na exportação do snapshot e no build ninguém confere de novo. Se algo entrar no banco por outro caminho (um coletor futuro que esqueça a validação, um script manual, ou alguém com a chave `service_role`), o site publica o que estiver lá.
- **Onde:** `packages/dados/src/snapshot.ts:39-58` (copia `link`, `imagem` e `slug` sem conferir) e `apps/web/src/pages/oferta/[slug].astro:52` (`href={oferta.link}`).
- **Como alguém exploraria:** testei com um snapshot adulterado (`link: "javascript:alert(5)"`): o HTML gerado foi `<a class="comprar" href="javascript:alert(5)" ...>`. Hoje a CSP (`script-src 'self'`) impede esse link de rodar, mas é a última barreira. Também passa um link para qualquer site (troca do link de afiliado por um golpe), que a CSP não impede.
- **Como corrigir:**
  1. Exportar a função `linkPermitido` de `validacao.ts` e, em `exportarSnapshot`, descartar (e registrar no log) toda oferta cujo `link` não passe, cuja `imagem` não passe na regra do M1, ou cujo `slug` não seja `^[a-z0-9-]{1,100}$`.
  2. Em `scripts/verificar-build.ts`, falhar se algum `href` começar com algo diferente de `/`, `#` ou `https://` de um domínio permitido.

#### M3. Um título de produto com `<script` (ou ` style=`) trava toda a publicação

- **O que é:** o verificador do build procura `<script` e ` style=` no HTML inteiro com expressão regular, inclusive dentro de atributos. O título do produto vai para `<meta property="og:title" content="...">`, e dentro de atributo o Astro não troca `<` por `&lt;` (isso é seguro para o navegador, mas engana o verificador).
- **Onde:** `scripts/verificar-build.ts:210-217` e `apps/web/src/layouts/Base.astro:40`. (A parte do `style=` já está nas pendências, Task 9; o caso do `<script` não está, e o efeito é maior do que o registrado.)
- **Como alguém exploraria:** qualquer vendedor da Shopee ou do Mercado Livre cria um anúncio com o título `Capa <script> iPhone`. Se essa oferta for coletada, o verificador acusa "script inline" e o deploy não roda. O site fica congelado na última versão até alguém apagar a oferta à mão. Testei: com esse tipo de título, `verificar` falhou com `oferta/...: script inline` e `categoria/...: script inline`.
- **Como corrigir:** no verificador, analisar o HTML com um parser de verdade em vez de regex. O `parse5` já está em `node_modules` (vem do Astro); basta declarar como devDependency e percorrer os elementos `<script>` (sem `src` e sem `type="application/ld+json"` é erro) e os atributos `style` fora de `<svg>`. Assim, texto dentro de atributo ou de parágrafo nunca é confundido com código.

#### M4. No pipeline, "um segredo por passo" não isola as chaves; e o snapshot usa a chave mestra sem precisar

- **O que é:** em `coletar-e-publicar.yml` todos os passos rodam no **mesmo job**, na mesma máquina e no mesmo disco. Cada segredo só aparece no passo que o usa, o que é bom, mas um pacote malicioso que rode em qualquer passo (instalação, build) pode alterar arquivos em `node_modules` (por exemplo o `wrangler`) e roubar o token da Cloudflare no passo seguinte. Além disso, o passo "Exportar snapshot" só **lê** dados, mas recebe a `service_role` (que lê, altera e apaga tudo).
- **Onde:** `.github/workflows/coletar-e-publicar.yml:58-83`; `packages/dados/src/cli-snapshot.ts:14`.
- **Como alguém exploraria:** uma versão comprometida de uma das ~420 dependências de produção (ou um script de instalação, como o do `esbuild`) escreve código dentro de `node_modules/wrangler`; quando o passo "Publicar" roda com `CLOUDFLARE_API_TOKEN`, o token é enviado para fora e o atacante publica um site falso no seu domínio. Ou, no passo do snapshot, leva a `service_role` e apaga ou troca os links do banco.
- **Como corrigir:**
  1. Dividir em três jobs: `coletar` (só ele recebe a `service_role`), `construir` (sem nenhum segredo; gera o snapshot e o `dist` e envia o `dist` com `actions/upload-artifact` fixado por hash) e `publicar` (baixa só o artifact, roda `npm ci --ignore-scripts` e o `wrangler`, e só ele recebe o token da Cloudflare). Jobs diferentes rodam em máquinas novas, então um não consegue mexer no disco do outro.
  2. No snapshot, usar a chave **anon** (só leitura, limitada pelo RLS às tabelas públicas) no lugar da `service_role`: criar o segredo `SUPABASE_ANON_KEY` e trocar `cli-snapshot.ts` para usá-lo.
  3. Colocar os segredos num **Environment** do GitHub (Settings → Environments → `producao`), com regra "só a branch `main`", e usar `environment: producao` nos jobs que precisam. Assim nem um workflow alterado em outra branch recebe as chaves.

#### M5. Muitas dependências e atualizações automáticas sem período de espera

- **O que é:** o spec pede "poucas dependências", mas o lockfile tem 664 pacotes (420 de produção, 244 de desenvolvimento). Três têm script de instalação: `esbuild@0.28.2`, `workerd@1.20261201.1` e `fsevents@2.3.3`. O `npm audit` só encontra falhas **já conhecidas**; ele não pega um pacote que foi sequestrado ontem. O Dependabot abre PR toda semana com a versão mais nova, sem esperar.
- **Onde:** `package-lock.json` (contagem feita lendo o lockfile); `.github/dependabot.yml:1-15`.
- **Como alguém exploraria:** um mantenedor de algum pacote tem a conta roubada e publica uma versão com código malicioso. Na segunda-feira o Dependabot abre o PR, você aprova porque "o CI passou", e na próxima coleta o código roda com as suas chaves (ver M4).
- **Como corrigir:**
  1. Em `dependabot.yml`, adicionar em cada bloco `cooldown:` com `default-days: 7` (espera 7 dias depois de publicada a versão; a maioria dos pacotes sequestrados é descoberta antes disso).
  2. Nunca aprovar PR do Dependabot sem ler o que mudou (nome do pacote, versão, se é um pacote novo).
  3. Nos passos que não precisam de binários nativos, usar `npm ci --ignore-scripts`.
  4. Manter `npm audit --audit-level=high` no CI (hoje: `found 0 vulnerabilities`).

### Baixo

#### B1. O banco depende só do RLS (as permissões padrão do Supabase ficam abertas)

- **O que é:** as migrações ligam RLS em todas as 7 tabelas e criam só políticas de leitura para `anon` em `ofertas`, `historico_precos` e `cupons` (bom). Mas não retiram as permissões padrão que o Supabase dá aos papéis `anon` e `authenticated` (por padrão, "tudo" nas tabelas do schema `public`). Hoje o RLS bloqueia a escrita; se um dia uma tabela nova for criada sem `enable row level security`, ela fica aberta para leitura **e escrita** de qualquer pessoa com a chave anon. Além disso, a leitura pública de `ofertas` inclui colunas internas (`id_na_loja`), e o cadastro de usuários (Auth) do Supabase vem ligado por padrão, mesmo o site não tendo contas.
- **Onde:** `supabase/migrations/20261205000000_inicial.sql:1-93` (não há `revoke`); políticas em `:91-93`.
- **O que um atacante com a chave anon consegue hoje:** ler ofertas, histórico de preços e cupons (dados que o site já mostra). Não consegue ler `votos`, `alertas` (ids do Telegram) nem `lojas`, e não consegue gravar nada. A chave anon não aparece em lugar nenhum do site (o site é estático e não fala com o Supabase), então hoje nem isso fica exposto.
- **Como corrigir:** criar uma migração nova com `revoke all on all tables in schema public from anon, authenticated;`, depois `grant select on public.ofertas, public.historico_precos, public.cupons to anon;` e `alter default privileges in schema public revoke all on tables from anon, authenticated;`. No painel do Supabase, em Authentication, desligar "Allow new users to sign up". Se `id_na_loja` não precisa ser público, trocar a leitura direta por uma view só com as colunas públicas (é o que o spec 7.9 descreve: "o público só lê as visões públicas"). Tirar `SUPABASE_ANON_KEY` do `.env.example` se não for usada (ou usá-la no snapshot, como no M4).

#### B2. Sem limite de tamanho e de quantidade no que vem das lojas

- **O que é:** o título é cortado em 200 caracteres, mas `categoria`, `idNaLoja`, `link` e `imagem` não têm limite, e não há limite de ofertas nem de categorias por coleta. Cada oferta vira uma página e cada categoria diferente vira outra página.
- **Onde:** `packages/core/src/validacao.ts:29-69`; `packages/dados/src/snapshot.ts:66-72`.
- **Como alguém exploraria:** um feed com defeito ou adulterado manda 50 mil ofertas ou milhares de categorias com nomes enormes. O build demora demais (o job tem limite de 30 min) ou passa do limite de arquivos por deploy do Cloudflare Pages no plano gratuito (na casa de 20 mil arquivos; confira o limite atual), e o site para de atualizar.
- **Como corrigir:** em `validarOferta`, limitar `categoria` (ex.: 60 caracteres, mesma limpeza do título), `idNaLoja` (ex.: 100), `link` e `imagem` (ex.: 500). No coletor, limitar a quantidade de ofertas por loja por coleta (ex.: 2 mil) e, no snapshot, o número de categorias (ex.: 50, o resto vai para "Outros").

#### B3. Link "Ver oferta" abre em nova aba sem `noopener`

- **O que é:** `target="_blank"` com `rel="sponsored nofollow"`, sem `noopener`.
- **Onde:** `apps/web/src/pages/oferta/[slug].astro:52`.
- **Como alguém exploraria:** navegadores atuais já tratam `_blank` como `noopener`, então o risco real é pequeno; em navegadores antigos, a página da loja (ou de um redirecionamento) poderia trocar a aba do Achadão por uma página falsa.
- **Como corrigir:** `rel="sponsored nofollow noopener"`.

#### B4. O guia manda rodar `npx supabase` sem versão fixa, e o `supabase link` cria uma pasta não ignorada

- **O que é:** `npx supabase login/link/db push` baixa a versão mais nova do pacote `supabase` na hora (ele não está no `package-lock.json`) e roda o script de instalação dele. O `supabase link` cria a pasta `supabase/.temp/` (com o project ref e o endereço do banco), que não está no `.gitignore`. O `supabase login` deixa no seu computador um token com acesso total à sua conta Supabase.
- **Onde:** `docs/configurar-contas.md:33-41`; `.gitignore:1-6`.
- **Como corrigir:** adicionar `supabase` como devDependency com versão exata (fica travado no lockfile) e trocar no guia para `npx --no-install supabase ...`. Adicionar `supabase/.temp/` e `supabase/.branches/` ao `.gitignore`. No guia, mandar rodar `npx supabase logout` ao terminar.

#### B5. Logs do GitHub Actions ficam públicos, e o seu e-mail pode aparecer nos commits

- **O que é:** em repositório público, qualquer pessoa vê os logs das execuções. Hoje o coletor só imprime contagens (`packages/coletor/src/cli.ts:17-21`) e o GitHub esconde os segredos. Mas coletores futuros podem imprimir URLs da API das lojas com tokens, ou dados de alertas do Telegram. Os commits atuais têm autor `Claude <noreply@anthropic.com>`; os próximos que você fizer usarão o e-mail configurado no seu git, que ficará público.
- **Como corrigir:** regra no projeto: nunca imprimir URL de API, resposta da loja ou dado de usuário no log. No GitHub, em Settings → Emails, marcar "Keep my email addresses private" e "Block command line pushes that expose my email", e configurar `git config user.email` com o endereço `...@users.noreply.github.com`.

#### B6. Lista de domínios de link aceita qualquer subdomínio das lojas

- **O que é:** `host.endsWith("." + d)` aceita qualquer subdomínio de `shopee.com.br`, `mercadolivre.com.br` e `mercadolivre.com`. Isso está correto contra domínios falsos (testes como `shopee.com.br.golpe.com` são recusados), mas se algum subdomínio das lojas tiver um redirecionamento aberto, um link "permitido" pode levar para fora.
- **Onde:** `packages/core/src/dominios.ts:3-7`, `packages/core/src/validacao.ts:41-52`.
- **Como corrigir:** quando os coletores reais existirem, trocar por uma lista exata dos hosts que os programas de afiliados realmente geram (por exemplo, o domínio de link curto de cada programa) e recusar caminhos de redirecionamento conhecidos.

#### B7. Pequenos ajustes de cabeçalhos

- **O que é:** `Strict-Transport-Security` usa `includeSubDomains`; quando você usar um domínio próprio, isso obriga HTTPS em **todos** os subdomínios (se um dia tiver um subdomínio sem HTTPS, ele para de abrir). A CSP não tem `object-src 'none'` explícito (o `default-src 'self'` já cobre) e não há `Cross-Origin-Opener-Policy`.
- **Onde:** `apps/web/public/_headers:2-6`.
- **Como corrigir:** manter `includeSubDomains` só sabendo desse efeito; adicionar `object-src 'none'` na CSP e a linha `Cross-Origin-Opener-Policy: same-origin`.

---

## O que já está bem protegido

- **Nenhum segredo no repositório nem no histórico:** varri `git log --all -p` atrás de JWT (`eyJ...`), chaves `sb_secret`/`sb_publishable`, tokens do GitHub, do Telegram, chaves privadas e e-mails; só aparecem textos do guia. `.env.example` está vazio. `.gitignore` ignora `.env` e `.env.*` em qualquer pasta. `snapshot.json`, `dist/`, `.astro/` e `test-results/` são ignorados. Os 119 arquivos rastreados são só código, docs, migrações e lockfile.
- **RLS em todas as 7 tabelas**, com teste automático (`packages/dados/test/rls.test.ts`) que falha se aparecer tabela sem RLS ou política que não seja só de leitura.
- **A `service_role` nunca vai para o site:** só aparece em `cli.ts` e `cli-snapshot.ts`, lida de variável de ambiente; o bundle JavaScript e o `busca.json` não têm nada além de slug, título, categoria, loja e preço.
- **Texto das lojas sempre escapado:** testei títulos e categorias com `"><img onerror=...>`, `</script><script>` e `{{x}}`. Em todo lugar saíram como texto (`&lt;script&gt;`). O JSON-LD troca `<` por `<` (`DadosEstruturados.astro:26`).
- **Scripts do navegador seguros:** busca usa `textContent` e `encodeURIComponent` (`busca.ts:27-28`), favoritos usam `CSS.escape` e filtram o que vem do `localStorage` (`favoritos.ts:6,35`), nenhum `innerHTML`.
- **Build compatível com a CSP:** nenhum `<script>` inline (só arquivos `/_astro/*.js` e JSON-LD), nenhum `<style>` ou `style=` inline, nenhuma requisição a terceiros (fontes locais, sem CDN, sem analytics), nenhum `http://` em página. `verificar` passou no build de exemplo (54 páginas).
- **Cabeçalhos completos:** CSP com `script-src 'self'`, `frame-ancestors 'none'`, `base-uri`, `form-action`, `upgrade-insecure-requests`; HSTS, `nosniff`, `Referrer-Policy`, `Permissions-Policy`. Sem redirecionamentos, logo sem redirecionamento aberto.
- **Links de afiliado:** só `https:` e domínios da lista; slug sempre `[a-z0-9-]` e um slug com `../` testado faz o build falhar em vez de escrever fora da pasta.
- **`SITE_URL` validada** (só `https`, só a origem); `SNAPSHOT_PATH` só é lida no build e o pipeline não a define.
- **CI/CD:** `permissions: contents: read`, `persist-credentials: false`, ações fixadas por hash de commit, nenhum `${{ }}` dentro de `run:` (valores passam por `env:`), `pull_request` de forks não recebe segredos, `workflow_dispatch` só para quem tem acesso de escrita, `npm ci` com lockfile v3 (todo pacote com `integrity`, todos vindos de `registry.npmjs.org`), `wrangler` travado em 4.171.0 e chamado com `--no-install`, Dependabot para npm e para as ações, `npm audit`: 0 vulnerabilidades, `npm test` passando em todos os pacotes.
- **Guia das contas:** pede 2FA com aplicativo antes de tudo, token da Cloudflare só com "Pages Edit" numa conta, secret scanning e push protection.

---

## Antes de publicar no GitHub (checklist)

**Pode publicar já** (nenhum item abaixo impede o push; os marcados com * fazem antes da primeira coleta real):

- [ ] Ligar 2FA (aplicativo autenticador) no GitHub **antes** de criar o repositório, e guardar os códigos de recuperação.
- [ ] Em Settings → Emails: "Keep my email addresses private" e "Block command line pushes that expose my email"; configurar `git config user.email` com o e-mail `noreply` do GitHub (B5).
- [ ] Logo depois do push: Settings → Code security → ligar **Secret scanning** e **Push protection**.
- [ ] Settings → Actions → General: "Require approval for all external contributors" (PRs de forks só rodam o CI depois da sua aprovação); "Workflow permissions" em **Read repository contents**; desmarcar "Allow GitHub Actions to create and approve pull requests".
- [ ] Settings → Branches: proteger a `main` (exigir PR e CI verde; bloquear force push).
- [ ] Conferir no GitHub que os hashes `3d3c42e5...` (actions/checkout) e `8fccf151...` (actions/setup-node) são mesmo das tags oficiais indicadas no comentário (não pude conferir sem internet).
- [ ] Lembrar que tudo em `docs/` fica público, inclusive as regras de detecção de "desconto maquiado" e o fuso de Manaus. Se não quiser isso público, tirar antes do primeiro push (e do histórico).
- [ ] Adicionar `supabase/.temp/` e `supabase/.branches/` ao `.gitignore` antes de rodar `supabase link` (B4).
- [ ] * Criar os segredos num **Environment** `producao` restrito à `main`, não como segredos soltos do repositório (M4).
- [ ] * Supabase: desligar o cadastro de usuários (Authentication → "Allow new users to sign up") e aplicar a migração de `revoke` (B1). Depois de usar o `supabase login`, rodar `npx supabase logout`.
- [ ] * Nunca mandar a `service_role`, o token da Cloudflare ou a senha do banco por WhatsApp, e-mail, print ou conversa com IA; se acontecer, gerar uma nova chave na hora (Supabase: API Keys → rotate; Cloudflare: Roll token).
- [ ] * Token da Cloudflare: só "Account → Cloudflare Pages → Edit", só a sua conta; nunca usar a "Global API Key".
- [ ] * Corrigir antes dos coletores reais: M1 (imagem), M2 (revalidar no snapshot), M3 (verificador com parser), M4 (separar jobs, chave anon no snapshot) e o `cooldown` do Dependabot (M5).
