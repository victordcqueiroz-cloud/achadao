# Visual animado — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deixar o site do Achadão animado e arredondado como a prévia "v2" aprovada, corrigindo o vazio em tela larga e o cabeçalho que quebra com zoom, sem perder segurança, velocidade ou acessibilidade.

**Architecture:** Toda animação contínua ou de estado é CSS (transições/keyframes) com tokens em `tokens.css`. O que precisa de JS (contagem do preço, inclinação 3D, confete, onda, placeholder que se escreve) fica em `src/scripts/animacoes.ts`, carregado uma vez pelo `Base.astro`, com a matemática pura em `src/lib/animacao.ts` (testada no Vitest). Nada inline: CSP intocada.

**Tech Stack:** Astro 7.4.14, TypeScript estrito, CSS puro, Vitest 5.1.2, Playwright + axe.

**Spec:** `docs/superpowers/specs/2026-12-07-visual-animado-design.md` (e `docs/superpowers/specs/2026-12-04-achadao-design.md` §7.6, §7.8 e §7.9 para o resto do site).

## Global Constraints

- Paleta e fontes do spec 7.8 não mudam; toda cor nova sai dos tokens existentes (`--fundo`, `--superficie`, `--texto`, `--texto-2`, `--preco`, `--desconto-real`, `--desconto-maquiado`, `--destaque`, `--texto-sobre-destaque`, `--linha`). Nunca texto vermelho sobre amarelo.
- CSP `script-src 'self'; style-src 'self'`: nenhum `<script>` sem `src`, nenhum atributo `style=` fora de `<svg>`, nenhum `<style>` inline no HTML final (o `scripts/verificar-build.ts` já reprova isso). Estilo dinâmico só via CSSOM (`el.style.setProperty`) em JS.
- Nenhuma dependência nova. Orçamento de JS do `verificar-build.ts` (`LIMITE_JS_BYTES = 60 * 1024`) continua passando.
- `prefers-reduced-motion: reduce` ⇒ nenhuma animação nem transição; o preço final aparece de imediato; JS de animação não roda.
- Sem JavaScript, o site mostra tudo certo (preços reais, cards, links); só perde os efeitos.
- Nenhum movimento automático dura mais de 5 s sem poder pausar (WCAG 2.2.2): o logo balança só ao carregar e no hover; "Caiu agora" pulsa 3 vezes e para; o brilho do selo só no hover; a faixa de quedas mantém o botão de pausa atual.
- Raios: `--raio-botao: 12px`, `--raio-card: 18px`, `--raio-pilula: 999px`. Mola: `--mola: cubic-bezier(.3, 1.5, .5, 1)`. Durações entre 0,2 s e 0,9 s.
- Alvos de toque continuam com no mínimo 44px.
- Cópia em português, sentença normal, sem promessas que o site não cumpre ("Ver oferta" leva à página de detalhes, não "Ver na loja").

## Review Focus

- **Leitor de tela durante a contagem do preço:** o valor lido é sempre o final, nunca um número intermediário (o número animado é `aria-hidden`, o real fica em `.so-leitor`).
- **Celular / sem mouse:** inclinação 3D e efeitos de hover não disparam em `(hover: none)`; tocar no card abre a oferta normalmente e a onda não atrapalha o clique.
- **Modo escuro:** pílulas de filtro, botão "Ver oferta", "Caiu agora" e indicador deslizante passam no axe (contraste AA) no claro e no escuro.
- **Muitos cards na lista:** a contagem só roda quando o card entra na tela (IntersectionObserver, uma vez por elemento) e a inclinação só lê `getBoundingClientRect` do card sob o mouse; rolar a lista toda não trava.
- **Zoom 200% / 960px de largura:** cabeçalho em uma linha; em 375px a busca pode descer, mas sem sobrepor nada.

---

### Task 1: Tokens de movimento e funções puras de animação

**Files:**
- Modify: `apps/web/src/estilos/tokens.css`
- Create: `apps/web/src/lib/animacao.ts`
- Test: `apps/web/test/animacao.test.ts`

**Interfaces:**
- Produces:
  - CSS: `--raio-botao`, `--raio-card`, `--raio-pilula` (o antigo `--raio` vira alias de `--raio-botao`), `--mola`, `--suave: cubic-bezier(.2,.8,.2,1)`, `--dur-rapida: .2s`, `--dur-media: .35s`, `--dur-lenta: .6s`.
  - `easeOutCubic(t: number): number` — clampa `t` em [0,1].
  - `valorNaContagem(final: number, progresso: number): number` — `progresso >= 1` devolve `final` exato; antes disso, `Math.round(final * easeOutCubic(progresso))`.
  - `proximoPlaceholder(estado: EstadoDigitacao, exemplos: readonly string[]): { estado: EstadoDigitacao; texto: string; esperaMs: number }` com `type EstadoDigitacao = { indice: number; letras: number; apagando: boolean }`. Escreve 90 ms/letra, espera 1400 ms com a palavra completa, apaga 40 ms/letra, passa para o próximo exemplo (circular). `texto` é `"Buscar " + exemplo.slice(0, letras)`.

- [ ] **Step 1: Write the failing tests** em `test/animacao.test.ts`:
  - `easeOutCubic(0) === 0`, `easeOutCubic(1) === 1`, `easeOutCubic(-1) === 0`, `easeOutCubic(2) === 1`, `easeOutCubic(0.5) === 0.875`.
  - `valorNaContagem(189.9, 1) === 189.9`; `valorNaContagem(189.9, 0) === 0`; `valorNaContagem(189.9, 0.5) === 166`; `valorNaContagem(189.9, 1.3) === 189.9`.
  - `proximoPlaceholder({indice:0,letras:0,apagando:false}, ["fone"])` → `texto "Buscar f"`, `esperaMs 90`.
  - Com `letras: 3` em `["fone"]` → `letras 4`, `apagando true`, `esperaMs 1400`, `texto "Buscar fone"`.
  - Com `{indice:0,letras:1,apagando:true}` em `["fone","air fryer"]` → `{indice:1,letras:0,apagando:false}`, `texto "Buscar "`, `esperaMs 40`.
- [ ] **Step 2: Run** `npm test -w @achadao/web -- animacao` → FAIL (módulo não existe).
- [ ] **Step 3: Implement** `src/lib/animacao.ts` com as três funções acima e acrescente os tokens em `:root` do `tokens.css`. Troque o bloco `prefers-reduced-motion: reduce` atual por um que também zere `transition-delay`/`animation-delay` (`0s !important`) para nada ficar esperando.
- [ ] **Step 4: Run** `npm test -w @achadao/web` → PASS (todos).
- [ ] **Step 5: Commit** `feat(web): tokens de movimento e funções puras de animação`.

### Task 2: Cabeçalho vivo que não quebra com zoom

**Files:**
- Modify: `apps/web/src/layouts/Base.astro`
- Create: `apps/web/src/scripts/animacoes.ts`
- Test: `apps/web/test/componentes.test.ts`, `apps/web/e2e/visual.spec.ts` (novo)

**Interfaces:**
- Consumes: `proximoPlaceholder`, `EstadoDigitacao` (Task 1).
- Produces: `src/scripts/animacoes.ts` exporta `movimentoPermitido(): boolean` (`!matchMedia("(prefers-reduced-motion: reduce)").matches`) e `iniciarPlaceholder(campo: HTMLInputElement, exemplos: readonly string[]): void`; é importado uma vez por `<script>import "../scripts/animacoes";</script>` no `Base.astro`, e chama no carregamento as funções de inicialização (as próximas tasks acrescentam as suas aqui).

- [ ] **Step 1: Write the failing tests.**
  - `componentes.test.ts` → `Base` renderiza `.marca svg[aria-hidden="true"]` (ícone de etiqueta antes do nome) e `#busca-campo` com `data-exemplos` contendo um JSON de pelo menos 3 exemplos.
  - `e2e/visual.spec.ts` → `test("cabeçalho em uma linha a 960px")`: viewport `960x800`, `/`; os `boundingBox().y` de `.marca` e de `[data-busca]` diferem menos de 12px e a altura de `.barra` é menor que 80px.
  - Mesmo arquivo → `test("placeholder se escreve e para no foco")`: após 1,5 s o placeholder de `#busca-campo` começa com `"Buscar "` e é diferente de `"Buscar ofertas"`; depois de `focus()`, o placeholder vira `"Buscar ofertas"`.
  - Mesmo arquivo, `test.describe` com `test.use({ reducedMotion: "reduce" })` → o placeholder continua `"Buscar ofertas"` após 1,5 s.
- [ ] **Step 2: Run** `npm test -w @achadao/web` e `npm run test:e2e -w @achadao/web -- visual` → FAIL.
- [ ] **Step 3: Implement.**
  - `.marca` ganha o SVG de etiqueta (o mesmo traço `GENERICO` do `SemFoto`), em `--destaque` com contorno `--texto`, e balança uma vez ao carregar e no `:hover`, com rotação de até −18° usando `--mola`.
  - `.barra` deixa de quebrar linha a partir de `40rem`: `flex-wrap: nowrap`, com a busca em `flex: 1 1 10rem; min-width: 0`. Abaixo de `40rem` a busca ocupa a linha inteira embaixo.
  - O input vira pílula (`--raio-pilula`) com borda de 2px transparente. No `:focus-within` a borda fica `--destaque` e ganha um anel de 4px de `--destaque` a 20%, com transição `--dur-rapida`.
  - `iniciarPlaceholder` só roda se `movimentoPermitido()`. Para quando o campo tem foco ou valor, e então mostra `"Buscar ofertas"`. Retoma no `blur` se o campo estiver vazio.
  - Exemplos em `data-exemplos`: `["fone bluetooth","air fryer","ventilador","cadeira gamer"]`.
- [ ] **Step 4: Run** os dois comandos → PASS. Rode também `npm run test:e2e -w @achadao/web -- acessibilidade` → PASS.
- [ ] **Step 5: Commit** `feat(web): cabeçalho animado em uma linha`.

### Task 3: Card de oferta animado

**Files:**
- Modify: `apps/web/src/componentes/CardOferta.astro`, `apps/web/src/componentes/Vitrine.astro`, `apps/web/src/componentes/Selo.astro`, `apps/web/src/componentes/ListaOfertas.astro`, `apps/web/src/pages/index.astro`, `apps/web/src/scripts/animacoes.ts`
- Test: `apps/web/test/componentes.test.ts`, `apps/web/e2e/visual.spec.ts`

**Interfaces:**
- Consumes: `movimentoPermitido` (Task 2), tokens (Task 1).
- Produces:
  - `CardOferta` aceita a prop `caiu?: boolean` (padrão `false`).
  - `Vitrine` aceita a prop `caiu?: boolean` e a repassa a cada card. `index.astro` passa `caiu` só na vitrine "Despencou agora".
  - `animacoes.ts` ganha `iniciarInclinacao(): void` e `iniciarOnda(): void`.

- [ ] **Step 1: Write the failing tests** (`componentes.test.ts`):
  - `CardOferta` com `caiu: true` renderiza `.caiu` com o texto `"Caiu agora"`.
  - Com `caiu` ausente, não há `.caiu`.
  - Com `selo.selo: "maquiado"` e `caiu: true`, não há `.caiu`, porque nunca se promove maquiado.
  - O card renderiza `.ver` com o texto `"Ver oferta"` e `aria-hidden="true"`, porque o card inteiro já é o link do título.

  E2E (`visual.spec.ts`, viewport desktop com mouse): depois de `hover()` no primeiro `.card`, o `transform` computado do card é diferente de `none`. Com `reducedMotion: "reduce"`, o `transform` é `none` após o hover.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.**
  - **Card:** usa `--raio-card` e borda `1px solid var(--linha)`.
    - Entra com "pop" (translateY 24px e scale .9 → normal, `--dur-lenta`, `--mola`), em cascata com atraso de 60 ms × posição. A posição vem de `--i`, posto no `<li>` por JS via CSSOM, até 8 itens; acima disso o atraso é 0.
    - No hover (só em `@media (hover: hover)`), sobe 6px com sombra suave; o `img` ou `.sem-foto svg` cresce 1.25 com −8°; `.preco` faz scale 1.12 com −2°.
  - **Inclinação:** `iniciarInclinacao` liga `pointermove`/`pointerleave` por card, só se `movimentoPermitido()` e `matchMedia("(hover: hover) and (pointer: fine)")`. Escreve `--rx`/`--ry` (até 10° e 12°) via `style.setProperty`, e o CSS compõe `transform: translateY(-6px) rotateX(var(--rx)) rotateY(var(--ry))`.
  - **"Ver oferta":** pílula no fim do `.corpo`, fundo `--texto` e texto `--fundo`. No hover do card, vira fundo `--preco` com texto branco (confira o contraste AA no escuro; se `--preco` escuro não passar com branco, use texto `--texto-sobre-destaque` sobre `--preco`). A seta anda 5px.
  - **Onda:** `iniciarOnda` adiciona um `<span class="onda">` posicionado por CSSOM no ponto do clique em `.ver` e o remove em 650 ms. O clique continua navegando normalmente, porque a onda não chama `preventDefault`.
  - **"Caiu agora":** pílula `--preco` com texto branco no canto superior esquerdo. Pulsa 3 vezes (`animation-iteration-count: 3`) e para.
  - **Selo:** as variantes `bom` ganham `::after` com um brilho que atravessa uma vez a cada hover do card.
  - **Grade** (`Vitrine` e `ListaOfertas`): `minmax(min(100%, 15rem), 1fr)` vira `minmax(min(100%, 14rem), 1fr)`, com `gap` de `var(--espaco-2)` e `perspective: 800px`.
- [ ] **Step 4: Run** `npm test -w @achadao/web` e o e2e `visual` + `acessibilidade` → PASS.
- [ ] **Step 5: Commit** `feat(web): card de oferta animado`.

### Task 4: Preço que conta e coração com confete

**Files:**
- Modify: `apps/web/src/componentes/Etiqueta.astro`, `apps/web/src/scripts/animacoes.ts`, `apps/web/src/scripts/favoritos.ts`, `apps/web/src/componentes/CardOferta.astro` (estilo do `.fav`)
- Test: `apps/web/test/componentes.test.ts`, `apps/web/e2e/visual.spec.ts`

**Interfaces:**
- Consumes: `valorNaContagem` (Task 1); `formatarPreco` de `src/lib/formato.ts`; `movimentoPermitido` (Task 2).
- Produces:
  - `Etiqueta` renderiza `<p class="preco"><span class="so-leitor">{preço}</span><span class="numero" aria-hidden="true" data-contar={oferta.preco}>{preço}</span></p>`.
  - `animacoes.ts` exporta `iniciarContagem(): void` e `soltarConfete(alvo: HTMLElement): void`.

- [ ] **Step 1: Write the failing tests.**
  - `componentes.test.ts`: o `Etiqueta` de uma oferta disponível contém `.so-leitor` com `formatarPreco(119.9)` e `[data-contar="119.9"][aria-hidden="true"]` com o mesmo texto. O esgotado não tem `data-contar`.
  - `visual.spec.ts`, com `reducedMotion: "reduce"`: logo após `goto("/")`, todo `[data-contar]` visível tem `textContent` igual ao `.so-leitor` irmão.
  - `visual.spec.ts`, sem redução: após 2 s, o mesmo vale (a contagem terminou no valor exato).
  - `visual.spec.ts`: clicar no `.fav` do primeiro card cria pelo menos um `.confete`, e após 800 ms não sobra nenhum.
  - Atualize os testes existentes que procuravam o preço por texto e agora acham dois nós. Use o `.so-leitor`, sem afrouxar a asserção.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.**
  - **Contagem** (`iniciarContagem`):
    - Só roda se `movimentoPermitido()`.
    - Um IntersectionObserver com `threshold: .4` faz cada `[data-contar]` contar uma única vez, de 0 ao valor, em 900 ms, via `requestAnimationFrame`, formatando com `formatarPreco(valorNaContagem(final, t / 900))`.
    - O texto inicial no HTML já é o valor final, então sem JS ou com redução de movimento nada muda.
  - **Confete** (`soltarConfete`): 10 `<span class="confete">` dentro do botão, com cores alternando `--preco`, `--destaque`, `--desconto-real` e `--texto`. O deslocamento `--x`/`--y` é dado via CSSOM em círculo de 22–32px. Cada um some em 650 ms. Não faz nada se `!movimentoPermitido()`.
  - **favoritos.ts:** ao virar `aria-pressed="true"`, importa e chama `soltarConfete(b)`. O coração faz "beat" (scale 1.6 → 1, `--mola`) via a classe `.bateu`, que sai no `animationend`.
- [ ] **Step 4: Run** tudo → PASS. Rode também `npm run build -w @achadao/web && npm run verificar` na raiz → PASS, sem inline e dentro do orçamento de JS.
- [ ] **Step 5: Commit** `feat(web): preço que conta e confete no favorito`.

### Task 5: Filtros em pílula e ordem com indicador deslizante

**Files:**
- Modify: `apps/web/src/componentes/Filtros.astro`, `apps/web/src/scripts/filtros.ts`, `apps/web/src/pages/index.astro` (estilo das categorias)
- Test: `apps/web/e2e/navegacao.spec.ts`, `apps/web/e2e/visual.spec.ts`

**Interfaces:**
- Consumes: tokens (Task 1).
- Produces: a ordem deixa de ser `<select>` e vira `<fieldset class="ordem"><legend>Ordenar por</legend>` com três `<input type="radio" name="ordem">`: valores `real` (marcado por padrão), `menor` e `recente`, com os mesmos rótulos de hoje, mais `<span class="indicador" aria-hidden="true">`. `filtros.ts` lê `form.querySelector<HTMLInputElement>("input[name=ordem]:checked")?.value`.

- [ ] **Step 1: Write the failing tests.**
  - Em `navegacao.spec.ts`, troque `getByLabel("Ordenar por").selectOption("menor")` por `getByRole("radio", { name: "Menor preço final" }).check()`. A asserção de ordem fica igual.
  - Em `visual.spec.ts`: depois de marcar "Menor preço final", o `boundingBox().x` de `.ordem .indicador` fica a menos de 4px do `x` do rótulo marcado (espere `--dur-media`). Também confirme que "Frete grátis" marcado tem o `background-color` computado igual ao do `--destaque`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.**
  - **Pílulas dos filtros:** cada checkbox de filtro vira um `<label class="pilula">` com o `<input>` visualmente escondido mas focável (`.so-leitor`-like dentro do label).
    - O rótulo tem 44px de altura e usa `--raio-pilula`.
    - Desmarcado: fundo `--superficie`, texto `--texto` e borda `--linha`.
    - Marcado (`:has(:checked)`): fundo `--destaque`, texto `--texto-sobre-destaque`, e um "pop" de scale 1.08 → 1.
    - Foco (`:has(:focus-visible)`): o outline padrão vai no label.
  - **Indicador da ordem:** desliza até o rótulo marcado. O JS em `filtros.ts` escreve `--ix`/`--iw` via CSSOM no `change` e no `resize`, e a transição usa `--dur-media` com `--mola`. Sem JS, o rótulo marcado tem fundo `--destaque` pelo próprio CSS (`:has(:checked)`), e o indicador fica escondido.
  - **Texto:** o texto dos rótulos nunca usa `--texto-2`. Essa é a correção apontada na prévia v1.
  - **Pílulas de categoria** (`index.astro`): no hover, sobem 2px e a borda vira `--destaque`.
- [ ] **Step 4: Run** `npm test -w @achadao/web` e o e2e `navegacao`, `visual` e `acessibilidade` → PASS.
- [ ] **Step 5: Commit** `feat(web): filtros em pílula e ordem deslizante`.

### Task 6: Tela larga, destaque compacto e conferência final

**Files:**
- Modify: `apps/web/src/pages/index.astro`, `apps/web/src/componentes/SemFoto.astro`, `apps/web/src/componentes/CardOferta.astro` (altura da foto)
- Test: `apps/web/e2e/visual.spec.ts`

**Interfaces:**
- Consumes: tudo das tasks 1–5.
- Produces: nada novo para outras tasks.

- [ ] **Step 1: Write the failing tests** (`visual.spec.ts`):
  - `test("sem vazio gigante a 1920px")`: viewport `1920x1080`, `/`. A largura de `main .contido` é no máximo `72 * 16 + 1` px. A `.destaque` tem altura menor que 260px. Nenhum `.card .foto` tem altura maior que 260px.
  - `test("destaque fica em uma faixa")`: a 1280px, o título e a etiqueta do `.destaque` têm o mesmo `y` com diferença menor que 40px (lado a lado).
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.**
  - A `.destaque` vira uma faixa horizontal compacta a partir de `48rem`: grid `1fr auto`, com o título à esquerda e a `Etiqueta grande` à direita. Usa `--raio-card`, mantém a borda esquerda `--destaque` e entra com o mesmo "pop" do card.
  - O `h1` fica menor (`--t-20`, peso 600, cor `--texto-2`), como uma linha de apoio acima do destaque.
  - `.foto` dos cards usa `aspect-ratio: 4/3` com `max-height: 220px`, e `.sem-foto` fica com 100px.
  - **Conferência:** com `npm run build` e o servidor de prévia, tire capturas a 1920px, a 960px (equivalente ao zoom de 200%) e a 375px, nos modos claro e escuro (`page.screenshot`, apenas para olhar; não commitar). Confira:
    - nada de buraco vazio, de cabeçalho quebrado a 960px ou de texto ilegível;
    - nenhum efeito com `reducedMotion: "reduce"`.

    Corrija o que destoar da prévia v2 aprovada.
- [ ] **Step 4: Run** a suíte inteira da raiz: `npm test`, `npm run typecheck -w @achadao/web`, `npm run test:e2e -w @achadao/web`, e `npm run build -w @achadao/web && npm run verificar` → PASS.
- [ ] **Step 5: Commit** `feat(web): tela larga sem vazio e destaque compacto`.
