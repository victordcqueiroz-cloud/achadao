# Interface celular e PC — design

**Data:** 2026-12-09
**Aprovado por:** Victor. Ele aprovou o protótipo interativo das duas versões: celular em 09/12, às 08:33, e PC em 09/12, às 09:31.
**Protótipo de referência:** `https://claude.ai/artifact/NBjufext9ixgXucGEU83Yo`. A cópia local fica em `/home/claude/prototipo-celular/index.html` e serve só de referência visual. Não é para copiar o código: o protótipo é um app de uma página só, com estilos inline e dados falsos.

## Intenção e por quê

No celular, o site parece "seco". Início, filtros, cupons e "como funciona" são páginas de texto, o menu é um botão "Menu", e a busca some quando a pessoa desce a tela. O Victor quer que o site pareça um app de compras de bolso: interativo, animado na medida certa e coerente. No PC, as mesmas melhorias têm que aproveitar a tela grande. O propósito do site continua o mesmo: mostrar se o desconto é de verdade.

## Metas

1. **Barra de navegação embaixo, no celular** (abaixo de 64rem). Tem cinco destinos com ícone e rótulo: Início `/`, Categorias `/categorias`, Salvos `/salvos`, Cupons `/cupons` e Mais `/mais`.
   - O destino atual fica marcado com `aria-current="page"` e uma pílula amarela, e o ícone dá um pulo curto quando a página carrega.
   - Salvos mostra quantos favoritos existem.
   - A barra fica fixa, respeita a área segura do iPhone e não cobre o conteúdo (o `body` ganha espaço embaixo).
2. **Cabeçalho no celular.** A linha do logo se recolhe ao rolar e a busca continua fixa no topo, com botão de enviar ao lado do campo. O botão "Menu" (`<details>`) sai.
3. **Cabeçalho no PC** (64rem ou mais), numa linha só: logo, busca larga e links com ícone para Início, Salvos (com o número), Cupons e Mais. Categorias não entra porque já está na barra lateral. O link atual fica com `aria-current="page"` e destaque.
4. **Busca de verdade.**
   - É um `<form action="/busca" method="get" role="search">` com o campo `q` e o botão "Buscar". Sem JavaScript, ela continua funcionando e abre a página `/busca`.
   - Com JavaScript, ao focar o campo abre um painel de sugestões:
     - "Buscas recentes", guardadas no aparelho, com o botão "Limpar";
     - "Em alta": as cinco categorias com mais ofertas;
     - enquanto a pessoa digita: até duas linhas de categoria do tipo `"termo" em Categoria`, até seis ofertas com o trecho digitado em `<mark>` e o preço, e a linha final `Ver todos para "termo"`.
   - No celular, o painel ocupa a tela abaixo do cabeçalho. No PC, ele vira um menu suspenso logo abaixo do campo. Esc ou clicar fora fecha o painel.
   - A página `/busca?q=` mostra os resultados em cards, montados no navegador a partir de `/busca.json`. Sem JavaScript, ela mostra um aviso com link para Categorias. Essa página fica fora dos buscadores (noindex).
5. **Página inicial com cara de vitrine.**
   - O destaque "Maior desconto real agora" vira um cartão amarelo grande, com o ícone da categoria animado ao lado.
   - "Despencou agora" e "Menor preço em 60 dias" viram trilhos horizontais com rolagem que encaixa. No PC, ganham setas ‹ › (só com JavaScript).
   - Entra um bloco escuro "Achados gamer" com as ofertas da categoria games. A regra de sempre continua valendo: nenhum produto se repete entre destaque e vitrines. Se sobrar menos de duas ofertas, o bloco não aparece.
   - "Todas as ofertas" fica por último.
6. **Filtros.**
   - **Opções:**
     - os filtros atuais: frete grátis, loja oficial, esconder esgotados e só favoritos;
     - "Menor em 60 dias", que deixa só o selo `menor_preco`;
     - Loja, com seleção múltipla entre as lojas que aparecem na lista;
     - a ordem atual: desconto real, menor preço final e conferidas agora.
   - **Barra acima da lista** (fixa ao rolar), com:
     - o botão "Filtros" com o número de filtros ativos (só no celular);
     - o botão de ordem, que troca para a próxima ordem;
     - uma pílula removível (×) para cada filtro ativo;
     - a contagem "N ofertas".
   - **Celular:** "Filtros" abre uma gaveta que sobe de baixo, um `<dialog>`.
     - A lista atrás já muda enquanto a pessoa mexe, e o botão do rodapé mostra "Ver N ofertas" com a contagem ao vivo.
     - "Ver N ofertas" confirma. Fechar pelo ×, pelo fundo, pelo Esc ou arrastando a alça para baixo desfaz o que mudou desde que a gaveta abriu.
     - "Limpar" desmarca tudo, menos a ordem.
   - **PC:** os mesmos controles ficam na barra lateral, abaixo das categorias, e valem na hora. Se a lista estiver fora da vista, a página rola até ela.
   - Existe um formulário só: o JavaScript move esse mesmo `<form>` entre a gaveta e a lateral quando a largura cruza 64rem.
7. **Ficha rápida da oferta.**
   - Um clique simples no card (botão esquerdo, sem Ctrl, Cmd, Shift ou Alt) abre a ficha, em vez de trocar de página.
   - No celular ela é uma gaveta de baixo, com alça para arrastar e botão ×. No PC é uma janela no centro da tela, com a foto à esquerda e as informações à direita.
   - O conteúdo vem da própria página `/oferta/slug`: o script baixa o HTML e copia o bloco `[data-ficha]` com `DOMParser`. Assim não existe uma segunda fonte de verdade.
   - O endereço muda para `/oferta/slug` (`history.pushState`). O botão Voltar do celular fecha a ficha, e fechar a ficha volta o endereço.
   - A ficha tem o link "Abrir página da oferta". Se o carregamento falhar, o navegador abre a página normalmente.
8. **Salvos** (`/salvos`): a lista dos favoritos do aparelho, montada no navegador com `/busca.json`, com o coração para remover. Vazia, ela mostra "Nada salvo ainda" e o botão "Ver ofertas". Ao favoritar em qualquer lugar do site, aparece um aviso "Salvo em Salvos" com o botão "Desfazer", e o número da barra pula.
9. **Mais** (`/mais`):
   - "Vistos recentemente": as 12 últimas ofertas abertas na ficha ou na página da oferta, guardadas no aparelho, com o botão "Limpar".
   - "Como funcionam os selos": uma sanfona com exemplos de selo de verdade, gerados pelo componente `Selo`.
   - "Tema": automático, claro ou escuro, guardado no aparelho.
   - Links para Como funciona, Privacidade e Termos.
10. **Categorias** (`/categorias`): uma grade de cartões coloridos, com o ícone animado de cada categoria, o número de ofertas e "Achados gamer" primeiro.
11. **Páginas menos secas:**
    - Cupons continua honesta, sem cupons, mas ganha uma ilustração de cupom e o convite para as ofertas.
    - Como funciona ganha os exemplos de selo e um passo a passo visual em três etapas: guardamos o preço, comparamos com o típico e mostramos o selo.
    - A página da oferta ganha preço grande, botão da loja em destaque e, no celular, uma barra fixa com o preço e o botão da loja.

12. **Pedidos do Victor de 09/12, às 11:11** (já estão no protótipo):
    - **Tela larga sem vão.** O site inteiro vai até 120rem de largura, em vez dos 72rem de hoje. A grade e os trilhos ganham colunas conforme a largura (trilho no PC: `max(14rem, (100% - 5 gaps) / 6)`). Acima de 120rem, o site fica centralizado com bordas laterais finas.
    - **Topo da página inicial.** Hoje o `h1` "Ofertas com histórico de preço de verdade" fica solto acima do destaque. Ele vira um bloco de abertura:
      - `h1` "Achados de hoje";
      - a frase "Cada preço comparado com o histórico de 60 dias da própria loja.";
      - pílulas de prova: "N ofertas conferidas", "Atualizado às HH:MM" (vem do horário do snapshot, nunca inventado) e o link "Como sabemos?" para `/como-funciona`.
      - No celular, as pílulas ficam numa linha que desliza para o lado. No PC, ficam à direita do título.
    - **Segurar o card para salvar.**
      - Pressionar e segurar um card por 140 ms começa a encher o card de baixo para cima, em 750 ms, com uma água amarela que parece de verdade (pedido de 09/12, às 11:18: "igual encher um copo, mais amarelo"):
        - corpo opaco em degradê amarelo (`#FFE14D` → `#FFD400` → `#F5B800`), que cobre o card;
        - duas ondas em SVG no topo, correndo em sentidos e velocidades diferentes (1,15 s e 1,9 s; a de trás mais clara e transparente);
        - o nível balança ±2° como líquido num copo;
        - 5 bolhinhas brancas sobem.
        - Quando enche, o balanço para e as ondas ficam lentas.
      - Quando enche: vibração curta (`navigator.vibrate?.(18)`, onde existir), o card fica amarelo cheio com um ✓ e "Salvo na sua lista", confete, e o aviso "Salvo em Salvos" com "Desfazer".
      - Soltar antes de encher faz a água escoar em cerca de 220 ms, sem salvar. Mexer o dedo mais de 10 px ou rolar (`pointercancel`) cancela. O clique que vem ao soltar não abre a ficha.
      - Se a oferta já estiver salva, o card enche e mostra "Já está nos Salvos", sem desfazer nada.
      - O card bloqueia o menu de toque longo do sistema (`-webkit-touch-callout: none` e `contextmenu` cancelado só dentro do card).
      - Na primeira visita aparece uma dica, uma vez só: "Dica: segure um card para salvar na sua lista".
      - O coração continua sendo o jeito acessível (teclado e leitor de tela). Segurar é um atalho e não substitui o botão.
      - Com movimento reduzido, a água sobe sem onda.
      - **Por que "salvar" e não "carrinho":** o Achadão não vende nada. A compra acontece na loja, pelo link de afiliado, e não existe carrinho nosso nem jeito de pôr no carrinho da Shopee ou do Mercado Livre. Chamar de carrinho seria prometer o que o site não faz.
    - **Inclinação do card (o coração "sumia").** Hoje o canto debaixo do ponteiro afunda (`inclinacao` gira para longe), então o coração, que fica num canto, encolhe e parece sumir. Duas mudanças:
      - o canto debaixo do ponteiro passa a **subir** na direção da pessoa (inverter o sinal de `rx` e `ry`);
      - com o ponteiro sobre um botão do card (o coração ou "Ver oferta"), o card **endireita** (`--rx` e `--ry` voltam a 0 com transição).
    - **Extras de experiência** (escolhidos por mim):
      - "Você economiza R$ X em relação ao preço típico" na ficha e no destaque. Só aparece quando o selo é desconto real (`desconto_real` ou `menor_preco`).
      - Botão "Compartilhar" na ficha: `navigator.share` com título e link, ou um link do WhatsApp (`https://wa.me/?text=`) quando o aparelho não tiver compartilhamento.

13. **Pedidos do Victor de 09/12, às 11:15** (já estão no protótipo):
    - **Gráfico de preço com referência.** Hoje são "linhas aleatórias que sobem e descem", sem eixos. O `GraficoHistorico` passa a ter:
      - título "Preço por dia (R$) nos últimos 60 dias";
      - **eixo y em reais**, com 3 linhas de grade rotuladas (menor, meio e maior valor do período, arredondados para reais inteiros);
      - **eixo x com datas**: 4 rótulos ("11 out", "31 out", "20 nov", "hoje"), formados a partir das datas reais do histórico;
      - **um ponto por dia**, o último preço conferido em cada dia. Hoje o eixo é por horário, e várias conferências no mesmo dia viram um serrote;
      - a linha tracejada do preço típico, com a legenda **embaixo do gráfico** ("- - - típico R$ X"), para não cruzar a linha de preço;
      - o **menor preço do período** marcado com um círculo verde vazado, mais a legenda "○ menor: R$ X em DD mês";
      - com JavaScript, **tocar ou passar o mouse** mostra uma linha vertical e um balão "9 nov · R$ 84,03" no dia mais próximo. O balão é mexido só com `setAttribute` do SVG, sem `style`, e "Toque ou passe o mouse no gráfico para ver cada dia" fica escrito embaixo;
      - o `aria-label` do SVG resume tudo: típico, menor (valor e data) e hoje.
    - **Rodapé padrão, sem esquisitice.** Hoje é um parágrafo solto com três links sublinhados. Passa a ter:
      - (1) a marca (logo e nome) com uma frase sobre o site;
      - (2) duas colunas de links, "Navegue" (Início, Categorias, Cupons e Salvos) e "Sobre" (Como funciona, Privacidade e Termos), sem sublinhado e sublinhando no hover;
      - (3) um quadro "Transparência", com ícone de escudo: "o Achadão ganha uma pequena comissão quando você compra pelos links das lojas. O preço para você é o mesmo, e a comissão nunca muda qual oferta aparece primeiro.";
      - (4) uma linha de base com "© 2026 Achadão" e "Preço e estoque podem mudar a qualquer momento. Confira sempre na loja.".
      - No PC, (1), (2) e (3) ficam lado a lado em 3 colunas. No celular, tudo empilhado, com espaço embaixo para a barra de navegação.

## Não-metas

- Alertas de preço, canal do Telegram e cupons de exemplo **não entram**. O site não mostra recurso que não existe, e isso é regra de honestidade.
- Contas de usuário: Salvos, Vistos e Tema ficam só no aparelho.
- Mudar o coletor, o banco ou o snapshot. Só o `busca.json` ganha campos novos.

## Anti-metas (falha mesmo se "funcionar")

- Qualquer atributo `style=`, `<script>` sem `src` ou `<style>` inline no HTML final. A CSP do `_headers` não muda.
- Página que precisa de JavaScript para mostrar ofertas. Sem JS, Início, Categoria, Oferta, Cupons, Como funciona e Categorias funcionam por links. Salvos, Mais/Vistos e Busca avisam que precisam de JS.
- Animação automática de mais de 5 s, ou animação com `prefers-reduced-motion: reduce`.
- Gaveta ou ficha que prende o foco para sempre, que some sem devolver o foco ao botão que a abriu, ou que rola a página por trás.

## Restrições

- **CSP:** `script-src 'self'; style-src 'self'`. Estilo dinâmico só por CSSOM (`el.style.setProperty`) em resposta à pessoa, como arrastar a gaveta. O teste `nenhuma página de lista tem script ou estilo inline` mede a página carregada, sem interação.
- **Orçamento de JS:** `LIMITE_JS_BYTES = 60 * 1024` do `scripts/verificar-build.ts`. Nenhuma dependência nova.
- **Tokens:** os de `tokens.css`. As cores novas, como as cores de categoria e o bloco gamer, entram como tokens ou classes por slug, nunca como estilo inline.
- **Acessibilidade:**
  - alvos de toque de pelo menos 44px;
  - foco visível;
  - axe sem violações nas páginas novas, no claro e no escuro;
  - gaveta e ficha são `<dialog>` modais (`showModal`), com título ligado por `aria-labelledby`;
  - o número da barra tem texto para leitor de tela ("2 salvos").
- **Armazenamento local:** sempre dentro de `try/catch`. Chaves `achadao:favoritos` (já existe), `achadao:recentes`, `achadao:vistos` e `achadao:tema`.
- **Tema:** um script clássico externo pequeno, `/tema.js` em `public/`, carregado no `<head>` sem `defer`, aplica `data-theme` antes de pintar a tela, para não piscar.
- **Pontos de quebra:** `64rem` separa celular de PC, como a barra de categorias atual. Abaixo de 64rem vale a navegação de baixo e a gaveta de filtros. De 64rem em diante, valem o cabeçalho com links, a lateral com filtros e a ficha centralizada.
- **Zoom e tablet:** o zoom do navegador muda a largura em px de CSS, então toda largura tem que ficar boa.
  - De 37,5rem a 64rem (tablet, ou PC com zoom), vale o layout do celular ocupando a tela toda: sem moldura de aparelho, grade com mais colunas, gaveta com no máximo 40rem e centralizada.
  - Em tela muito larga (zoom para longe), o site inteiro fica limitado a 100rem, centralizado e com a lateral colada ao conteúdo. Nada flutua solto nos cantos.
  - O Victor reclamou disso no protótipo em 09/12, e já foi corrigido lá.
- **Textos:** em português, frases normais, verbo primeiro nos botões ("Ver 9 ofertas", "Limpar", "Desfazer").

## Abordagens consideradas

1. **Transformar o site num app de página única**, como o protótipo. Descartada: perde SEO, o funcionamento sem JS, a CSP simples e as páginas de oferta compartilháveis.
2. **Fazer páginas novas e melhorar as atuais com JavaScript pequeno** (a escolhida). Cada destino da barra é uma página de verdade. A ficha rápida reaproveita o HTML da página da oferta. Os filtros reaproveitam o formulário que já existe. Mantém tudo o que já funciona (sem JS, CSP, testes) e entrega a experiência do protótipo.
3. **Só CSS, sem a ficha rápida e sem a gaveta.** Descartada: a ficha e a gaveta foram o centro do que o Victor aprovou ("interativo").

## O que fica a critério de quem constrói

- Ícones: SVG inline nos componentes, no mesmo traço dos ícones de categoria (`IconeCategoria`). Nada de fonte de ícones externa.
- Microanimações: seguir as do protótipo (pulo do ícone da aba, pulo do número, coração com confete que já existe, gaveta com mola), sempre com os tokens `--mola` e `--dur-*`.
- Nome e arquivo de cada script, desde que cada página só carregue o que usa.
