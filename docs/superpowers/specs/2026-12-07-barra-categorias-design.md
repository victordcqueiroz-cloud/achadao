# Barra lateral de categorias com ícones animados — design curto

Data: 2026-12-07. Aprovado pelo Victor ("Ficou ótimo, pode colocar no site") a partir da prévia v3 mostrada na conversa. O protótipo aprovado está em `docs/superpowers/specs/assets/icones-categorias-v3.html`, que é a referência visual exata.

## Por quê
O Victor quer dar destaque aos gamers sem perder o público geral. Ele também quer categorias "animadas e bonitinhas": cada ícone ganha uma característica própria ao passar o mouse. Um exemplo é a casa, que ganha telhado.

## O que muda
1. **Componente `IconeCategoria.astro`.** Recebe `slug` e desenha o SVG inline da prévia v3, no estilo de ícone de app (quadrado arredondado colorido). As categorias são games, casa, celular, eletronicos, informatica, esporte, moda e beleza. Qualquer outro slug recebe um ícone genérico de etiqueta no mesmo estilo. Os SVGs são `aria-hidden`.
2. **Animações iguais às da prévia v3.** Disparam com o mouse em cima da linha da categoria e também com `:focus-visible`, para quem usa teclado. O ícone anima e fica vivo na pose final enquanto o mouse ou o foco estiver nele. Ao sair, tudo volta ao normal.
   - A animação contínua existe só durante a interação, que é iniciada pelo usuário. Isso atende a WCAG 2.2.2.
   - Com `prefers-reduced-motion: reduce`, nada se mexe. O ícone mostra direto a pose final, com telhado e telas acesas, sem transição.
3. **Barra lateral, a partir de 64rem.** Na home e nas páginas de categoria, a coluna da esquerda (~250px, `position: sticky`) mostra "Categorias" com a lista de links. Cada item tem o ícone, o nome e a contagem de ofertas.
   - O primeiro item é **"Achados gamer"**, que leva para `/categoria/games`. Ele tem fundo escuro, como na prévia.
   - O item da página de categoria em que a pessoa está fica marcado com `aria-current="page"`.
   - O conteúdo atual vai para a coluna da direita.
4. **Abaixo de 64rem.** A mesma lista vira uma faixa horizontal que rola para o lado, no lugar da seção de pílulas "Categorias". Os ícones e o item gamer escuro continuam.
5. **A seção antiga de pílulas "Categorias" sai.** A barra ou a faixa a substitui.

## Regras
- A CSP continua igual: nada de `style=`, `<style>` ou `<script>` inline. SVG inline com atributos de apresentação (`fill`, `stroke`) é aceito, porque o `verificar-build` já permite SVG.
- As cores dos fundos dos ícones vêm da prévia. O texto da lista usa os tokens (`--texto` e `--superficie`) e precisa passar no axe, no claro e no escuro.
- Os alvos de toque têm 44px. O foco fica visível.
- Nenhum JavaScript é necessário.

## Fora do escopo
- A página de curadoria gamer.
- A tag #gamer no Telegram.

## Como saber que deu certo
- Testes de componente:
  - cada slug conhecido gera o seu ícone, e um slug desconhecido gera o genérico;
  - a barra aparece na home e na página de categoria;
  - o link gamer aparece em primeiro;
  - `aria-current` está no item certo.
- E2E:
  - a 1280px a barra fica à esquerda dos cards, e a 375px a faixa rola para o lado;
  - com hover, a animação do telhado roda (o `transform` computado do `.teto` muda);
  - com movimento reduzido, nada se mexe;
  - o axe passa no claro e no escuro.
- As capturas a 375, 960 e 1920 mostram tudo como esperado.
- Todos os testes atuais continuam passando, e o `verificar` passa.
