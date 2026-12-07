# Visual animado do Achadão — design curto

Data: 2026-12-07 · Aprovação: pendente (Victor)

## Por quê
Victor acha o site "parado" e "marromeno": em tela grande sobra espaço vazio, e com zoom de 200% o cabeçalho quebra em duas linhas. Ele quer um site **mais animado**, com cantos arredondados como no Pelando, e que pareça profissional. Ele aprovou a prévia "v2" (mais animada) mostrada na conversa.

## Objetivos
- Cards, filtros, busca e botões reagem ao toque e ao mouse, como na prévia v2.
- Cantos arredondados em tudo, com filtros e busca em formato de pílula.
- Nada de espaço vazio gigante em tela larga, e o cabeçalho não quebra com zoom.
- Texto legível nos modos claro e escuro. O texto dos filtros precisa ter contraste AA, que foi a falha apontada na prévia v1.

## Fora do escopo
- Mudar a paleta de cores ou as fontes (Anton nos preços, Archivo no texto) do spec 7.8.
- Votos ou "temperatura" de comunidade (ficam para o Plano 2).
- Coletor do Mercado Livre (fica para o Plano 4).

## Anti-objetivos
Qualquer um destes é falha, mesmo que o site "funcione":
- Site lento, ou uma biblioteca de animação pesada.
- Script ou estilo inline. A CSP atual (`script-src 'self'; style-src 'self'`) não muda.
- Animação para quem pediu menos movimento no sistema (`prefers-reduced-motion`).
- Preço errado ou piscando para leitor de tela.

## Abordagens
1. **CSS puro, com JS pequeno em arquivo separado (escolhida).** As transições e os keyframes ficam no CSS. Contagem do preço, inclinação 3D, confete, onda no clique e busca que se escreve ficam num `scripts/animacoes.ts` pequeno, carregado como módulo. Isso respeita a CSP e não adiciona dependência.
2. **Biblioteca (GSAP ou Motion).** Mais poder, mas pesa dezenas de KB e adiciona uma dependência para coisas que o CSS já faz.
3. **View Transitions do Astro entre páginas.** É um bom extra, mas não resolve a página parada. Pode vir depois.

## O que muda
1. **Tokens.** O raio passa a ter três tamanhos: 12px em botões, 18px em cards, e 999px em pílulas. Entram também as curvas de mola (`cubic-bezier(.3,1.5,.5,1)`) e as durações. Tudo vai para `tokens.css`, junto com o bloco `prefers-reduced-motion` que zera animações e transições.
2. **Cabeçalho.**
   - Logo com a etiqueta que balança de vez em quando.
   - Busca em pílula que acende em amarelo no foco.
   - O placeholder se escreve sozinho com exemplos, mas para quando a busca recebe foco.
   - O cabeçalho não quebra linha: abaixo de 40rem, a busca encolhe antes de descer.
3. **Faixa de quedas.** Corre continuamente e pausa com o mouse ou o foco. O comportamento atual de pausa é mantido.
4. **Filtros.** Ficam em pílulas, com um indicador amarelo que desliza até o filtro ativo. O texto é sempre `--texto-sobre-destaque` ou `--texto`, nunca cinza claro. Os cards fora do filtro ficam esmaecidos por uma fração de segundo antes de sumir.
5. **Card de oferta.**
   - Entra com "pop" em cascata.
   - Com o mouse, sobe e inclina em 3D seguindo o cursor (só em dispositivos com mouse), o ícone ou a foto aumenta e o preço dá um pulinho.
   - O selo "menor preço" ou "desconto real" ganha um brilho que passa por ele.
   - A etiqueta "Caiu agora" pulsa, mas só em ofertas que estão em `quedas`.
   - O preço conta de zero até o valor ao entrar na tela. O texto final real já fica no HTML e só o visual anima, com `aria-hidden` no número animado e `sr-only` com o valor.
   - O coração solta confete ao favoritar.
   - O botão "Ver na loja" fica vermelho, com a seta andando e uma onda no clique.
6. **Tela larga.** O conteúdo fica limitado a `--largura`. A grade usa `auto-fill` com cards de 15 a 18rem, e o bloco de abertura, hoje grande e vazio, vira uma faixa compacta.
7. **Modo escuro.** Todas as cores das animações vêm dos tokens, e os contrastes são conferidos.

## Fica a critério de quem constrói
Nomes de classes, a divisão do JS em funções, e os valores exatos de atraso e duração dentro da faixa da prévia (0,2 a 0,9 s).

## Como saber que deu certo
- Os testes atuais passam: Vitest, Playwright e axe.
- O axe não acusa nada no claro nem no escuro.
- Há um teste Playwright novo com `reducedMotion: 'reduce'` que verifica que o preço aparece certo de imediato.
- Capturas em 1920px e com zoom de 200% sem cabeçalho quebrado e sem buraco vazio.
- `verificarBuild` continua sem achar script ou estilo inline.
