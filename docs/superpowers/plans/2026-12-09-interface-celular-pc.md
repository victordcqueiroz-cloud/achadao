# Interface celular e PC — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Levar para o site Astro o protótipo aprovado:
- navegação de baixo no celular e cabeçalho com links no PC;
- busca com sugestões e as páginas Salvos, Mais, Categorias e Busca;
- filtros em gaveta e na lateral, e ficha rápida da oferta;
- gráfico com eixos, rodapé padrão, segurar para salvar e tela larga.

**Architecture:** O site continua estático e com várias páginas. Cada destino é uma página de verdade, e o JavaScript pequeno só melhora a experiência. A ficha rápida copia o bloco `[data-ficha]` do HTML da página da oferta. Salvos, Vistos e Busca são montados no navegador a partir de `/busca.json`. Estilos só em CSS escopado ou em arquivos de `src/estilos`. Nada de inline.

**Tech Stack:** Astro 7, TypeScript strict (`noUncheckedIndexedAccess`), Vitest, Playwright com axe, CSS puro e SVG.

**Spec:** `docs/superpowers/specs/2026-12-09-interface-celular-pc-design.md`. Leia a spec inteira antes de começar. O protótipo de referência visual é `/home/claude/prototipo-celular/index.html`: olhe o visual, mas não copie o código, porque ele usa estilo inline e dados falsos.

## Global Constraints

- **CSP:**
  - nenhum atributo `style=`, nenhum `<style>` inline e nenhum `<script>` sem `src` no HTML gerado;
  - só por CSSOM (`el.style.setProperty`), e só em resposta a uma ação da pessoa: arrastar, segurar ou mexer o mouse;
  - SVG pode ser mexido com `setAttribute`;
  - o `_headers` não muda;
  - o teste `nenhuma página de lista tem script ou estilo inline (CSP)` e o `npm run verificar` têm que passar.
- **Orçamento de JS:** `LIMITE_JS_BYTES = 60 * 1024` (`scripts/verificar-build.ts`). Nenhuma dependência nova no `package.json`.
- **Larguras:**
  - celular abaixo de `64rem`; PC a partir de `64rem` (é a quebra da `BarraCategorias`);
  - site até `--largura: 120rem` (era 72rem);
  - tablet (de 37,5rem a 64rem): layout de celular em tela cheia, gaveta com no máximo 40rem e centralizada.
- **Movimento:**
  - usar `--mola`, `--suave`, `--dur-rapida`, `--dur-media` e `--dur-lenta`;
  - com `prefers-reduced-motion: reduce`, nada se move sozinho e só aparece o estado final;
  - nenhuma animação automática passa de 5 s, exceto as ondas da água, que só existem enquanto a pessoa segura.
- **Acessibilidade:**
  - alvos de pelo menos 44×44px e foco visível;
  - gavetas e ficha são `<dialog>` com `showModal()`, `aria-labelledby` e foco devolvido a quem abriu;
  - axe sem violações nas páginas novas, no tema claro e no escuro.
- **Armazenamento:** sempre dentro de `try/catch`. Chaves: `achadao:favoritos` (já existe), `achadao:recentes` (5), `achadao:vistos` (12), `achadao:tema` (`"auto"`, `"claro"` ou `"escuro"`) e `achadao:dica-segurar` (`"1"`).
- **Honestidade:**
  - nada de alertas, Telegram ou cupons inventados;
  - "Você economiza" só aparece com `selo.descontoReal > 0` e `precoTipico > preco`;
  - "Atualizado às" vem do `snapshot.geradoEm`;
  - segurar o card salva em Salvos e nunca diz "carrinho".
- **Sem JavaScript:**
  - Início, Categoria, Oferta, Cupons, Como funciona e Categorias funcionam;
  - a busca é um `<form action="/busca" method="get">`;
  - Salvos, Mais/Vistos e Busca mostram um aviso em `<noscript>`.
- **Textos:** em português, frases normais, verbo primeiro nos botões.
- **Testes:**
  - todo teste novo de lógica vai para `apps/web/test/*.test.ts`, e todo comportamento de página para `apps/web/e2e/*.spec.ts`;
  - os testes existentes que mudam de comportamento (menu `<details>`, filtros antigos) são **atualizados para o novo comportamento**, nunca apagados sem substituto.
- **Comandos de verificação** (de `/home/claude/achadao`):
  - `npm test -w @achadao/web`
  - `npm run -s typecheck`
  - `npm run -s build -w @achadao/web && npm run -s verificar`
  - e2e: `cd apps/web && pkill -f "astro.mjs preview"; npx playwright test` (o config sobe o preview).

## Review Focus

1. **Barra de baixo cobrindo conteúdo** a 375px: o último card, o rodapé e o botão "Ver N ofertas" da gaveta não podem ficar escondidos atrás da barra nem da área segura. O `body` ganha `padding-bottom` igual à altura da barra mais `env(safe-area-inset-bottom)`. É coberto na Tarefa 1.
2. **Voltar do celular com a ficha aberta:**
   - Voltar fecha a ficha;
   - fechar pelo × chama `history.back()` uma vez só;
   - abrir duas fichas seguidas não empilha entradas soltas no histórico;
   - recarregar em `/oferta/slug` mostra a página normal.
   É coberto na Tarefa 8.
3. **Mudar a largura com a gaveta de filtros aberta:** passar de celular para PC fecha a gaveta, move o formulário para a lateral e preserva os filtros marcados. É coberto na Tarefa 7.
4. **localStorage bloqueado** (Safari privado, onde `setItem` lança erro): Salvos, Vistos, Tema, a dica e os recentes não quebram a página. É coberto nas Tarefas 3, 4 e 5.
5. **Texto da pessoa na busca:** um `q` com `<script>`, acentos, maiúsculas ou espaços é mostrado só com `textContent`, e `buscar` e `marcarTrecho` acham "cafe" em "Café". É coberto na Tarefa 4.

---

### Task 1 (Tarefa 1): Casca do site — largura, cabeçalho, barra de baixo, tema e rodapé

**Files:**
- Modify: `apps/web/src/estilos/tokens.css` (`--largura: 120rem`; tokens novos para as cores das categorias se precisar)
- Create: `apps/web/src/componentes/Icone.astro`, com SVGs de traço e props `nome` e `tamanho`. Nomes: `inicio`, `categorias`, `salvos`, `cupons`, `mais`, `buscar`, `enviar`, `filtros`, `ordem`, `fechar`, `esquerda`, `direita`, `compartilhar`, `escudo`, `relogio`, `check` e `lixeira`.
- Create: `apps/web/src/componentes/NavPrincipal.astro`
- Create: `apps/web/src/scripts/cabecalho.ts`, `apps/web/src/scripts/contador-salvos.ts`
- Create: `apps/web/public/tema.js` (script clássico, sem módulo)
- Modify: `apps/web/src/layouts/Base.astro`
- Test: `apps/web/e2e/casca.spec.ts` (novo); atualizar `apps/web/e2e/visual.spec.ts`, porque os testes do menu `<details>` e do cabeçalho mudam

**Interfaces:**
- Produces: `Base.astro` aceita a prop `secao?: "inicio" | "categorias" | "salvos" | "cupons" | "mais"`, que marca `aria-current="page"` no `NavPrincipal`.
- Produces: o elemento `[data-contador-salvos]` no `NavPrincipal`, atualizado pelo `contador-salvos.ts`, que escuta o `EVENTO` de `favoritos.ts`.
- Produces: o cabeçalho tem `<form class="busca" action="/busca" method="get" role="search">` com `<input name="q" id="q" type="search">` e `<button type="submit" aria-label="Buscar">`. A Tarefa 4 liga as sugestões nesse formulário.
- Produces: o rodapé novo, com `aria-label` "Navegue" e "Sobre" nos `<nav>`, e o quadro `.transparencia`.

- [ ] **Step 1: Escrever os testes e2e que falham**, em `casca.spec.ts`:
  - `a 390px a barra de baixo tem 5 links (Início, Categorias, Salvos, Cupons, Mais) e /cupons marca Cupons com aria-current`: a `nav[aria-label="Principal"]` tem `position: fixed` e fica com `bottom` ≤ 1px da janela, e cada link tem altura ≥ 44.
  - `a 1280px os links ficam no cabeçalho, sem Categorias, e a busca tem botão de enviar`: o link Categorias da nav fica oculto e `button[type=submit]` está visível dentro de `form[role=search]`.
  - `a 390px, ao rolar 400px, a linha do logo some e a busca continua visível no topo`: o `boundingBox().y` de `#q` fica entre 0 e 80 depois de rolar.
  - `a 375px o último elemento do rodapé não fica atrás da barra`: o `bottom` do último link do rodapé, depois de rolar até o fim, fica ≤ o `top` da barra.
  - `sem JavaScript, enviar a busca abre /busca?q=`: usar o contexto com `javaScriptEnabled: false`.
  - `favoritar uma oferta atualiza o número de Salvos`: o texto visível vira `1`, e o leitor de tela recebe "1 salvo".
  - `o tema salvo como escuro é aplicado antes de pintar`: `localStorage` com `achadao:tema = "escuro"`, recarregar, e o `html` tem `data-tema="escuro"`, sem esperar o `load`.
  - `rodapé tem Navegue, Sobre, Transparência e a linha do ©`.
  - `a 1920px o conteúdo usa até 120rem`: a largura do `.contido` é ≥ 1800 quando a janela tem 1920.
- [ ] **Step 2: Rodar os testes e ver falhar.** Rodar `npx playwright test e2e/casca.spec.ts`. Esperado: FAIL.
- [ ] **Step 3: Implementar.**
  - Uma única `<nav aria-label="Principal">` dentro do `<header>`. No celular ela é `position: fixed; bottom: 0`, e no PC fica em linha no cabeçalho. Nada de `transform`, `filter` ou `backdrop-filter` no `<header>`, porque isso quebraria o `fixed`.
  - O `cabecalho.ts` liga e desliga a classe `recolhido` no `<header>` com `scrollY > 40`, ouvindo `scroll` passivo com `requestAnimationFrame`. A classe só tem efeito abaixo de 64rem.
  - O `tema.js` lê `achadao:tema` e põe `data-tema="claro|escuro"` no `<html>`, ou nada quando for auto. Ele entra no `<head>` como `<script is:inline src="/tema.js"></script>`, sem `defer`.
  - `tokens.css` passa a respeitar `[data-tema=claro]{color-scheme:light}` e `[data-tema=escuro]{color-scheme:dark}`.
  - O `<details class="menu">` sai.
  - O `body` ganha `padding-bottom: calc(altura da barra + env(safe-area-inset-bottom))` abaixo de 64rem.
- [ ] **Step 4: Atualizar** os testes de `visual.spec.ts` que testavam o menu `<details>` e os links em linha, para o comportamento novo (nav de baixo no celular e links com ícone no PC). Rodar `npx playwright test e2e/casca.spec.ts e2e/visual.spec.ts`. Esperado: PASS.
- [ ] **Step 5: Rodar toda a verificação** (os comandos dos Global Constraints). Esperado: tudo PASS.
- [ ] **Step 6: Commit** `feat(web): casca nova — barra de baixo, cabeçalho com busca fixa, tema, rodapé e largura 120rem`.

### Task 2 (Tarefa 2): Gráfico de preço com eixos, datas e balão

**Files:**
- Modify: `apps/web/src/lib/grafico.ts`, `apps/web/src/componentes/GraficoHistorico.astro`
- Create: `apps/web/src/scripts/grafico.ts`
- Test: `apps/web/test/grafico.test.ts` (já existe? Se sim, estender; se não, criar); `apps/web/e2e/grafico.spec.ts`

**Interfaces:**
- Produces `porDia(historico: {em: string; preco: number}[]): {dia: string; preco: number}[]`. Devolve uma entrada por dia do calendário de São Paulo (`America/Sao_Paulo`), com o **último** preço conferido no dia, em ordem crescente. O `dia` vem em ISO `AAAA-MM-DD`.
- Produces `calcularGeometria(historico, mediana)`, que agora devolve `Geometria`:
  `{ pontos: string; ultimo: {x,y}; yMediana: number|null; ticksY: {y: number; rotulo: string}[]; ticksX: {x: number; rotulo: string; ancora: "start"|"middle"|"end"}[]; menor: {x: number; y: number; preco: number; dia: string} | null; dias: {x: number; y: number; dia: string; preco: number}[]; area: {esquerda: number; direita: number; topo: number; base: number} }`
  - `ticksY` tem 3 itens (menor, meio e maior), com o rótulo `R$ 92` arredondado.
  - `ticksX` tem 4 itens: o primeiro dia, ⅓, ⅔ e o último. Os rótulos são `"11 out"` e, no último, `"hoje"`.
  - `menor` é `null` quando o menor preço é o último dia.
  - `dias` alimenta o balão.
  - A margem esquerda cresce para caber os rótulos do eixo y, com uns 56 unidades de viewBox.
- Produces: `rotuloDia(diaIso: string, ehUltimo: boolean): string` (por exemplo, `"9 nov"` ou `"hoje"`).

- [ ] **Step 1: Testes que falham** em `test/grafico.test.ts`:
  - `porDia junta várias conferências do mesmo dia e fica com a última`: com 3 pontos no dia 2026-11-09, às 10h, 14h e 23h de SP, sai 1 item com o preço das 23h.
  - `porDia usa o dia de São Paulo`: `2026-11-10T02:00:00Z` conta como 2026-11-09.
  - `ticksY tem menor, meio e maior com rótulo em reais inteiros`, com os valores esperados conferidos a partir de um histórico fixo.
  - `ticksX tem 4 rótulos e o último é "hoje"`.
  - `menor aponta o dia do preço mínimo`.
  - `menor é null quando o mínimo é hoje`.
  - `com um dia só devolve null` (comportamento atual mantido).
- [ ] **Step 2:** rodar `npm test -w @achadao/web -- grafico` e ver FAIL.
- [ ] **Step 3: Implementar** `porDia`, `rotuloDia` e a nova `calcularGeometria`. O componente passa a desenhar:
  - o título "Preço por dia (R$) nos últimos 60 dias";
  - as linhas de grade com os rótulos de `ticksY`;
  - as datas de `ticksX`;
  - o típico tracejado, **sem texto dentro do SVG**;
  - a linha de preço e o ponto de hoje;
  - o círculo vazado verde (`--desconto-real`) no `menor`;
  - a legenda embaixo: `- - - típico R$ X` e `○ menor: R$ X em 9 nov`;
  - a dica "Toque ou passe o mouse no gráfico para ver cada dia", que só aparece com JS (`hidden` tirado pelo script);
  - o grupo do balão, escondido com `visibility="hidden"`, e os `dias` em `data-dias` (JSON) no `<figure>`.
  O `aria-label` resume o típico, o menor (com a data) e o preço de hoje.
- [ ] **Step 4:** em `scripts/grafico.ts`, `ligarGraficos(raiz: ParentNode = document): void`:
  - em `pointermove` e `pointerdown` no SVG, acha o dia mais próximo de `x` e mexe só com `setAttribute` na linha vertical, no círculo, no `rect` e no `text` do balão (texto `"9 nov · R$ 84,03"`);
  - em `pointerleave`, esconde;
  - ele é exportado porque a ficha rápida (Tarefa 8) chama de novo no conteúdo inserido.
  No e2e `grafico.spec.ts`:
  - `o gráfico da oferta tem eixo de reais, 4 datas terminando em hoje e legenda do típico`;
  - `passar o mouse mostra o balão com data e preço`: o texto bate com `/^\d{1,2} [a-z]{3} · R\$ /`.
- [ ] **Step 5:** verificação completa. Esperado: PASS.
- [ ] **Step 6: Commit** `feat(web): gráfico com eixo de preço, datas, um ponto por dia, menor preço e balão`.

### Task 3 (Tarefa 3): Cards — inclinação corrigida, segurar para salvar com água, aviso com desfazer

**Files:**
- Modify: `apps/web/src/lib/animacao.ts`, `apps/web/src/scripts/animacoes.ts`, `apps/web/src/componentes/CardOferta.astro`, `apps/web/src/scripts/favoritos.ts`
- Create: `apps/web/src/lib/segurar.ts`, `apps/web/src/scripts/segurar.ts`, `apps/web/src/scripts/aviso.ts`, `apps/web/src/estilos/agua.css` (importado pelo card ou pelo Base)
- Modify: `apps/web/src/layouts/Base.astro`, para o elemento `<div class="aviso-flutuante" role="status" aria-live="polite">` com o texto e o botão "Desfazer"
- Test: `apps/web/test/animacao.test.ts` (estender), `apps/web/test/segurar.test.ts`, `apps/web/e2e/segurar.spec.ts`

**Interfaces:**
- Changes `inclinacao()`: o **sinal inverte**, e o canto sob o ponteiro sobe. Com o ponteiro no canto superior direito, `rx > 0` e `ry < 0`. É o oposto do atual: atualize o teste existente.
- Produces `nivelAgua(msDesdeInicio: number, duracaoMs = 750): number`, em [0, 1], linear e preso nos dois lados. E `escoar(nivel: number, msDesdeSoltar: number, duracaoMs = 220): number`, que vai até 0.
- Produces `SEGURAR_ESPERA_MS = 140`, `SEGURAR_DURACAO_MS = 750` e `SEGURAR_TOLERANCIA_PX = 10` em `lib/segurar.ts`.
- Produces, em `scripts/aviso.ts`, `mostrarAviso(texto: string, desfazer?: () => void): void`. O aviso some em 3,2 s. "Desfazer" chama a função e fecha.
- Produces, em `favoritos.ts`:
  - `alternarFavorito(slug: string, origem?: HTMLElement): boolean`, que devolve o novo estado, atualiza todos os botões, dispara `EVENTO`, solta o confete e chama `mostrarAviso("Salvo em Salvos", desfazer)` ou `mostrarAviso("Removido dos Salvos", desfazer)`;
  - `ligarFavoritos(raiz: ParentNode = document): void` (a Tarefa 4 usa).

- [ ] **Step 1: Testes que falham.**
  - Unitários:
    - `inclinacao: ponteiro no canto superior direito levanta esse canto` (`rx > 0`, `ry < 0`);
    - `nivelAgua` (0 ms → 0, 375 ms → 0.5, 900 ms → 1, negativo → 0);
    - `escoar` (de 0.6 e 110 ms → 0.3, chegando a 0).
  - e2e `segurar.spec.ts` (390px, `hasTouch`):
    - `segurar um card por 1 s salva, mostra "Salvo na sua lista" e não abre a oferta`: usar `page.mouse.down()`, esperar 1000 ms e soltar com `up()`. A URL não muda, o `localStorage` tem o slug e o aviso diz "Salvo em Salvos";
    - `soltar antes de 140 ms abre a oferta normalmente (clique)`;
    - `soltar no meio não salva e a água some`: a `.agua` sai do DOM em até 600 ms;
    - `mover 20px durante o segurar cancela`;
    - `segurar uma oferta já salva mostra "Já está nos Salvos" e continua salva`;
    - `"Desfazer" no aviso tira dos Salvos`;
    - `a dica aparece uma vez só` (recarregar e conferir que não aparece de novo);
    - `com localStorage bloqueado (setItem lança) segurar ainda mostra a água e não quebra` (usar `addInitScript` para trocar `Storage.prototype.setItem` por uma função que lança erro).
  - e2e da inclinação (1280px, `visual.spec.ts`): `com o mouse sobre o coração o card fica reto`, ou seja, depois de mover até o coração, o `getComputedStyle(card).getPropertyValue('--rx')` fica vazio ou `0deg`.
- [ ] **Step 2:** ver FAIL.
- [ ] **Step 3: Implementar.**
  - **Água** (visual da spec, item 12):
    - ela é um `<div class="agua" aria-hidden="true">` criado pelo script dentro do card, com `.nivel` (que contém `.corpo`, dois `<svg class="onda o1|o2">` e 5 `.bolha`) e `.ok` (✓ e o texto);
    - a altura sai de `--n`, definida com `style.setProperty`, o que é permitido porque é interação;
    - as bolhas usam classes `b1` a `b5` com posição e tempo no CSS, e não `style`.
  - **Segurar:**
    - no `pointerdown` (botão 0, fora de `button` e de `.ver`), espera 140 ms e começa;
    - `pointermove` além de 10 px, `pointerup` ou `pointercancel` soltam;
    - quando enche, `navigator.vibrate?.(18)`, depois `alternarFavorito` (só se ainda não for favorito) e engole o próximo `click` na fase de captura;
    - `contextmenu` é cancelado só dentro do `.card`;
    - o CSS do card ganha `-webkit-touch-callout: none` e `user-select: none`.
  - **Dica:** `mostrarAviso("Dica: segure um card para salvar na sua lista")` uma vez, 1,8 s depois de carregar uma página que tenha cards, guardando `achadao:dica-segurar`.
  - **Inclinação:**
    - inverter o sinal;
    - em `pointerover` de `button, .ver, a.ver` dentro do card, tirar `--rx` e `--ry` e pôr a classe `reto`;
    - em `pointerout`, voltar a calcular.
- [ ] **Step 4:** ver PASS e rodar a verificação completa.
- [ ] **Step 5: Commit** `feat(web): segurar o card enche de água e salva; inclinação sobe na direção do ponteiro; aviso com desfazer`.

### Task 4 (Tarefa 4): Busca com sugestões e página /busca

**Files:**
- Modify: `apps/web/src/lib/busca.ts`, `apps/web/src/pages/busca.json.ts`, `apps/web/src/scripts/busca.ts`, `apps/web/src/scripts/favoritos.ts` (se faltar `ligarFavoritos`)
- Create: `apps/web/src/pages/busca.astro`, `apps/web/src/scripts/pagina-busca.ts`, `apps/web/src/scripts/card-leve.ts`, `apps/web/src/lib/recentes.ts`, `apps/web/src/lib/selo-curto.ts` (se o texto curto do selo ainda não estiver numa função reaproveitável: extraia a lógica do `Selo.astro` e faça o componente usar a função)
- Test: `apps/web/test/busca.test.ts` (estender), `apps/web/test/recentes.test.ts`, `apps/web/e2e/busca.spec.ts`

**Interfaces:**
- Changes `ItemBusca` para `{ slug; titulo; categoria; categoriaSlug; loja; preco; imagem: string | null; frete: number | null; disponivel: boolean; seloCurto: string; seloVariante: string }`. A variante é a classe usada pelo `Selo` (real, maquiado, formação ou normal).
- Produces:
  - `marcarTrecho(titulo: string, termo: string): { antes: string; marcado: string; depois: string } | null`. Ignora acentos e maiúsculas e mapeia de volta para as posições do texto original.
  - `sugerirCategorias(indice, termo, max = 2): { nome: string; slug: string; total: number }[]`, com as categorias que têm resultados para o termo, ordenadas pelo total.
  - `emAlta(indice, n = 5): { nome: string; slug: string; total: number }[]`.
- Produces, em `lib/recentes.ts`: `adicionarRecente(lista: readonly string[], termo: string, max = 5): string[]`. Corta os espaços, ignora vazio, tira duplicata sem olhar maiúsculas e coloca o novo primeiro.
- Produces, em `scripts/card-leve.ts`: `criarCardLeve(item: ItemBusca, opcoes?: { favorito?: boolean }): HTMLLIElement`. Usa o DOM com `textContent`, tem a mesma aparência do `CardOferta` (as classes globais `.card` etc.; se o CSS do card for escopado, mova o necessário para `src/estilos/card.css`) e linka `/oferta/slug`.
- Produces, em `scripts/busca.ts`: o painel `[data-sugestoes]` (um `role="listbox"` não é obrigatório; uma lista de links e botões basta).

- [ ] **Step 1: Testes que falham.**
  - Unitários:
    - `marcarTrecho acha "cafe" em "Cafeteira Elétrica" e devolve os pedaços originais`;
    - `marcarTrecho com acento no título ("Café")`;
    - `marcarTrecho devolve null sem achar`;
    - `sugerirCategorias`, `emAlta` e `adicionarRecente` (deduplicação, limite e espaços);
    - `buscar com "  FONE  " acha "Fone"`.
  - e2e `busca.spec.ts`:
    - `focar a busca mostra Buscas recentes (depois de uma busca) e Em alta`;
    - `digitar "mou" mostra a linha de categoria, até 6 ofertas com <mark> e "Ver todos para"`;
    - `Esc fecha o painel` e `clicar fora fecha`;
    - `enviar abre /busca?q=mouse com cards e o título "Resultados para "mouse""`;
    - `/busca?q=<script>alert(1)</script> mostra o texto como texto`: nenhum `dialog` é disparado e o título contém `<script>` como texto;
    - `/busca sem resultado mostra "Nenhuma oferta para" e o link Ver categorias`;
    - `no PC o painel abre logo abaixo do campo, com a mesma largura (±2px)`;
    - `favoritar um card da página /busca funciona`.
- [ ] **Step 2:** ver FAIL.
- [ ] **Step 3: Implementar.**
  - `busca.json.ts` com os campos novos.
  - **Painel:**
    - abre no `focus` e no `input`;
    - o JSON é carregado uma vez, na primeira vez que o painel abre;
    - abaixo de 64rem ocupa a largura toda, abaixo do cabeçalho; no PC é um menu suspenso posicionado só por CSS (`position: absolute` dentro do `form`, `top: 100%` e largura de 100%);
    - "Limpar" apaga os recentes;
    - ao enviar o form, o termo vai para os recentes.
  - **`/busca`:**
    - `noindex` (meta robots) e `secao` sem destaque;
    - `<noscript>` com o aviso;
    - o script lê `q` de `location.search`, preenche o `#q`, monta os cards com `criarCardLeve` e chama `ligarFavoritos(lista)`.
- [ ] **Step 4:** ver PASS e rodar a verificação completa.
- [ ] **Step 5: Commit** `feat(web): busca com sugestões (recentes, em alta, categorias, trecho marcado) e página /busca`.

### Task 5 (Tarefa 5): Páginas Categorias, Salvos e Mais (vistos, selos, tema)

**Files:**
- Create: `apps/web/src/pages/categorias.astro`, `apps/web/src/pages/salvos.astro`, `apps/web/src/pages/mais.astro`, `apps/web/src/scripts/salvos.ts`, `apps/web/src/scripts/mais.ts`, `apps/web/src/scripts/vistos.ts`, `apps/web/src/lib/vistos.ts`
- Modify: `apps/web/src/pages/oferta/[slug].astro` (registra o visto), `scripts/verificar-build.ts` (se ele tiver lista de páginas obrigatórias)
- Test: `apps/web/test/vistos.test.ts`, `apps/web/e2e/paginas-novas.spec.ts`, `apps/web/e2e/acessibilidade.spec.ts` (incluir `/categorias`, `/salvos`, `/mais` e `/busca?q=mouse`, no claro e no escuro)

**Interfaces:**
- Consumes: `criarCardLeve`, `ligarFavoritos`, `lerFavoritos`, `EVENTO` e `ItemBusca` (Tarefas 3 e 4), e `Base` com `secao` (Tarefa 1).
- Produces, em `lib/vistos.ts`: `registrarVisto(lista: readonly string[], slug: string, max = 12): string[]` (o mais recente primeiro, sem repetir).
- Produces, em `scripts/vistos.ts`: `marcarVisto(slug: string): void` (lê, registra e grava dentro de `try/catch`). A Tarefa 8 também chama.

- [ ] **Step 1: Testes que falham.**
  - Unitários de `registrarVisto`: ordem, sem duplicata, limite 12 e lista vazia.
  - e2e:
    - `/categorias lista todas as categorias do snapshot com contagem e "Achados gamer" primeiro; cada cartão linka /categoria/slug`;
    - `/salvos vazio mostra "Nada salvo ainda" e o botão Ver ofertas`;
    - `/salvos com 2 favoritos mostra 2 cards e remover tira da lista`;
    - `abrir /oferta/x registra em Vistos e /mais mostra o item; Limpar esvazia`;
    - `/mais: a sanfona "Como funcionam os selos" abre e mostra exemplos de selo`;
    - `/mais: escolher Escuro põe data-tema=escuro e sobrevive ao recarregar; Automático tira`;
    - `sem JS, /salvos e /mais mostram o aviso do noscript`.
  - axe nas páginas novas.
- [ ] **Step 2:** ver FAIL.
- [ ] **Step 3: Implementar.**
  - **Categorias:** cartões em grade, com o `IconeCategoria`, a cor de fundo da categoria por classe (sem `style`) e o total.
  - **Salvos:** carrega `/busca.json`, filtra pelos favoritos, monta com `criarCardLeve` e re-renderiza quando chega o `EVENTO`.
  - **Mais:**
    - lista "Vistos recentemente" (com Limpar);
    - `<details>` "Como funcionam os selos", com exemplos reais do componente `Selo` (montados com objetos de exemplo e rotulados "Exemplo");
    - grupo de 3 botões de tema com `aria-pressed`;
    - links para Como funciona, Privacidade e Termos.
- [ ] **Step 4:** ver PASS e rodar a verificação completa.
- [ ] **Step 5: Commit** `feat(web): páginas Categorias, Salvos e Mais (vistos recentes, selos, tema)`.

### Task 6 (Tarefa 6): Início — abertura, destaque, trilhos com setas e bloco gamer

**Files:**
- Modify: `apps/web/src/pages/index.astro`, `apps/web/src/componentes/Vitrine.astro`, `apps/web/src/componentes/Etiqueta.astro` (se o destaque usar)
- Create: `apps/web/src/scripts/trilhos.ts`, `apps/web/src/lib/economia.ts`
- Test: `apps/web/test/economia.test.ts`, `apps/web/e2e/inicio.spec.ts`; atualizar `visual.spec.ts` e `navegacao.spec.ts` onde eles conferem o `h1` antigo ou as vitrines em grade

**Interfaces:**
- Produces `economia(o: Pick<OfertaPublica, "preco" | "selo">): number | null`. Devolve `precoTipico - preco`, arredondado em centavos, só quando `selo.descontoReal > 0` e `precoTipico > preco`. Caso contrário, `null`. A Tarefa 8 também usa.
- Produces: `Vitrine` com a prop `variante?: "trilho" | "grade"` (padrão `"grade"`) e `escura?: boolean`. O trilho tem os botões `[data-trilho-anterior]` e `[data-trilho-proximo]` com `hidden` no HTML. O `trilhos.ts` tira o `hidden` e faz o `scrollBy` de 80% da largura visível (`behavior` `auto` com movimento reduzido).

- [ ] **Step 1: Testes que falham.**
  - Unitários de `economia`: desconto real → valor; maquiado com `descontoReal` 0 → null; típico null → null; típico ≤ preço → null.
  - e2e:
    - `a home abre com h1 "Achados de hoje", a frase dos 60 dias e as pílulas "N ofertas conferidas", "Atualizado às HH:MM" e "Como sabemos?"`. O N é o total de ofertas do snapshot, e a hora é a do `geradoEm` em SP;
    - `o h1 antigo "Ofertas com histórico de preço de verdade" não existe mais`;
    - `o destaque mostra "Você economiza R$" quando tem desconto real`;
    - `Despencou agora é um trilho: a 1280px as setas aparecem e Avançar rola`;
    - `sem JS as setas não aparecem e o trilho rola pelo scroll`;
    - `o bloco Achados gamer aparece com ofertas de games e nenhum produto repete entre destaque e vitrines` (estender o teste de não repetição que já existe);
    - `a 1920px o trilho mostra pelo menos 6 cards inteiros`.
- [ ] **Step 2:** ver FAIL.
- [ ] **Step 3: Implementar** seguindo a ordem do protótipo, sem os chips de categoria (no celular, a `BarraCategorias` já vira faixa):
  1. abertura;
  2. destaque amarelo (cartão grande com o ícone da categoria animado, o preço, o selo e a economia);
  3. Despencou agora;
  4. Achados gamer (bloco escuro);
  5. Menor preço em 60 dias;
  6. Todas as ofertas.

  No PC, o trilho usa `grid-auto-columns: max(14rem, calc((100% - 5 * gap) / 6))`.
- [ ] **Step 4:** ver PASS e rodar a verificação completa.
- [ ] **Step 5: Commit** `feat(web): início com abertura "Achados de hoje", destaque com economia, trilhos com setas e bloco gamer`.

### Task 7 (Tarefa 7): Filtros — barra fixa, gaveta no celular e lateral no PC

**Files:**
- Modify: `apps/web/src/lib/filtrar.ts`, `apps/web/src/componentes/Filtros.astro`, `apps/web/src/componentes/ListaOfertas.astro`, `apps/web/src/componentes/ComBarra.astro`, `apps/web/src/scripts/filtros.ts`
- Create: `apps/web/src/scripts/gaveta.ts`, `apps/web/src/estilos/gaveta.css`
- Test: `apps/web/test/filtrar.test.ts` (estender), `apps/web/e2e/filtros.spec.ts` (novo ou estendido); atualizar os testes atuais dos filtros (indicador deslizante, pílulas)

**Interfaces:**
- Changes `FiltrosOfertas`: acrescenta `menor60: boolean` e `lojas: ReadonlySet<string>` (vazio quer dizer todas). `Filtravel` passa a ter `loja: string` e `selo: Pick<..., "descontoReal" | "selo">`.
- Produces, em `scripts/gaveta.ts`, `ligarGaveta(dialogo: HTMLDialogElement, opcoes?: { aoDispensar?: () => void }): { abrir(origem?: HTMLElement): void; fechar(): void }`:
  - `showModal`;
  - alça de arrastar (`[data-alca]`) com `--arrasto` via `setProperty`; passar de 120 px ou soltar rápido fecha;
  - clicar no fundo (no próprio `dialog`, fora do conteúdo), Esc (`cancel`) e o botão `[data-fechar]` chamam `aoDispensar` e fecham;
  - devolve o foco à origem;
  - trava a rolagem do `body` com a classe `gaveta-aberta`.
  A Tarefa 8 também usa.
- Produces: `ComBarra` com o slot nomeado `lateral`, que renderiza abaixo da `BarraCategorias`, dentro do `aside`.

- [ ] **Step 1: Testes que falham.**
  - Unitários: `menor60 deixa só selo menor_preco`; `lojas filtra por loja e vazio = todas`.
  - e2e a 390px:
    - `a lista começa com a barra: botão Filtros, ordem e "N ofertas"; o formulário não ocupa a tela`: a altura da barra é ≤ 60px, e não há fieldset visível antes do primeiro card;
    - `Filtros abre a gaveta; marcar Frete grátis já muda a lista e o botão mostra "Ver N ofertas" com o N certo`;
    - `fechar pelo × desfaz o que mudou; "Ver N ofertas" mantém`;
    - `arrastar a alça 200px para baixo fecha e desfaz`;
    - `cada filtro ativo vira pílula com × que remove`;
    - `o botão de ordem troca para a próxima ordem e a lista reordena`;
    - `a barra fica fixa ao rolar a lista`.
  - e2e a 1280px:
    - `os filtros aparecem na lateral abaixo das categorias e valem na hora`;
    - `o botão Filtros não aparece`.
  - e2e de redimensionar: `com a gaveta aberta a 390px, mudar para 1280px fecha a gaveta, o form vai para a lateral e o filtro marcado continua`.
  - **Foco:** `abrir e fechar a gaveta pelo teclado devolve o foco ao botão Filtros`.
- [ ] **Step 2:** ver FAIL.
- [ ] **Step 3: Implementar.** Existe um `<form data-filtros>` só. O `filtros.ts` move o form com `appendChild` entre o corpo da gaveta e o slot da lateral, usando `matchMedia("(min-width: 64rem)")` e o `change`. As opções novas ("Menor em 60 dias" e o fieldset "Loja", com as lojas que existem na lista) entram em `Filtros.astro`. O `ListaOfertas` ganha `data-loja` e `data-selo` em cada item. Rascunho: ao abrir a gaveta, guarda o estado do form; `aoDispensar` restaura e dispara `change`.
- [ ] **Step 4:** ver PASS e rodar a verificação completa.
- [ ] **Step 5: Commit** `feat(web): filtros em barra compacta, gaveta com contagem ao vivo no celular e lateral no PC`.

### Task 8 (Tarefa 8): Ficha rápida da oferta e página da oferta

**Files:**
- Modify: `apps/web/src/pages/oferta/[slug].astro`
- Create: `apps/web/src/scripts/ficha.ts`, `apps/web/src/lib/compartilhar.ts`
- Modify: `apps/web/src/layouts/Base.astro` (o `<dialog class="gaveta ficha" data-ficha-dialogo aria-labelledby="ficha-titulo">` vazio, com alça e ×)
- Test: `apps/web/test/compartilhar.test.ts`, `apps/web/e2e/ficha.spec.ts`

**Interfaces:**
- Consumes: `ligarGaveta` (Tarefa 7), `ligarGraficos` (Tarefa 2), `marcarVisto` (Tarefa 5), `economia` (Tarefa 6) e `ligarFavoritos` (Tarefa 3).
- Produces, em `lib/compartilhar.ts`: `linkWhatsApp(titulo: string, url: string): string`, que devolve `https://wa.me/?text=` mais `encodeURIComponent(\`${titulo} ${url}\`)`.

- [ ] **Step 1: Testes que falham.**
  - Unitário de `linkWhatsApp` (acentos e `&` codificados).
  - e2e:
    - `clicar no título de um card na home abre a ficha sem sair da página: URL vira /oferta/slug, a ficha tem o título, preço, gráfico e "Ver na loja"`;
    - `Voltar do navegador fecha a ficha e a URL volta para /`;
    - `fechar no × volta a URL para / (uma entrada de histórico só)`: depois de fechar, um `goBack()` sai da home e não reabre a ficha;
    - `Ctrl+clique (ou clique do meio) abre a página normal`;
    - `recarregar em /oferta/slug mostra a página completa`;
    - `se o fetch falhar, navega para a página`: usar `page.route` para abortar;
    - `a ficha registra em Vistos`;
    - `a ficha mostra "Você economiza" quando há desconto real`;
    - `o botão Compartilhar existe; sem navigator.share é um link para wa.me`;
    - `a 1280px a ficha é uma janela centralizada com foto à esquerda; a 390px é gaveta que sobe de baixo`;
    - `a página da oferta a 390px tem barra fixa com preço e botão da loja`;
    - `o balão do gráfico funciona dentro da ficha`.
- [ ] **Step 2:** ver FAIL.
- [ ] **Step 3: Implementar.**
  - A página da oferta envolve o bloco principal (foto, título, preço, selo, economia, gráfico e ações) em `<div data-ficha>`.
  - O `ficha.ts` intercepta `click` (botão 0, sem modificadores) em `a[href^="/oferta/"]` dentro de `.card` e do destaque:
    - `fetch` mais `DOMParser`;
    - `document.importNode` do `[data-ficha]`, que vai para o corpo da ficha;
    - `pushState({ficha: slug}, "", href)`, abrir e `marcarVisto`;
    - `ligarGraficos(corpo)` e `ligarFavoritos(corpo)`.
  - **Histórico:** `popstate` fecha sem chamar `back`. Fechar pelo ×, pelo fundo, pelo Esc ou arrastando chama `history.back()` se o estado atual for de ficha.
  - **Compartilhar:** `navigator.share` quando existir. Sem ele, o botão já é um `<a href={linkWhatsApp(...)} target="_blank" rel="noopener">`, e o JS troca o comportamento só quando `share` existe.
- [ ] **Step 4:** ver PASS e rodar a verificação completa.
- [ ] **Step 5: Commit** `feat(web): ficha rápida da oferta (gaveta no celular, janela no PC), economia e compartilhar`.

### Task 9 (Tarefa 9): Cupons e Como funciona mais ricos, e acabamento

**Files:**
- Modify: `apps/web/src/pages/cupons.astro`, `apps/web/src/pages/como-funciona.astro`
- Test: `apps/web/e2e/paginas-novas.spec.ts` (estender), `apps/web/e2e/acessibilidade.spec.ts`

- [ ] **Step 1: Testes que falham.**
  - `Cupons mostra a ilustração (svg aria-hidden), a frase honesta de que ainda não há cupons e o botão "Ver ofertas"`.
  - `Como funciona tem 3 passos numerados (guardamos o preço, comparamos com o típico, mostramos o selo) e exemplos dos selos`.
  - axe nas duas, no claro e no escuro.
- [ ] **Step 2:** ver FAIL.
- [ ] **Step 3: Implementar**, reaproveitando `Selo` e `Icone`. Os passos são de fato uma sequência, então números são adequados.
- [ ] **Step 4:** rodar a suíte inteira (unitários, typecheck, build, verificar e todos os e2e). Esperado: PASS.
- [ ] **Step 5: Commit** `feat(web): Cupons e Como funciona com ilustração, passos e exemplos de selo`.
