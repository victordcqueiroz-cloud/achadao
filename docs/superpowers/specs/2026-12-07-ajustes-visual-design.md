# Ajustes depois do visual animado — design curto

Data: 2026-12-07. Aprovado por Victor ("pode resolver"), a partir da lista de melhorias que ele pediu.

## Por quê
A revisão do visual animado deixou pontos de tela que pesam na leitura e na confiança. Eles vão junto com o PR #5.

## O que muda
1. **Seções sem repetição na página inicial.** "Despencou agora" e "Menor preço em 60 dias" nunca mostram o mesmo produto. A faixa de quedas continua mostrando as quedas. O produto do destaque também não se repete nas vitrines.
2. **"Caiu agora" no lugar certo.** O selo sai da vitrine "Despencou agora", onde o título já diz isso, e aparece nas outras listas ("Menor preço", "Todas as ofertas" e páginas de categoria) para ofertas que estão em `quedas`. A regra de nunca promover ofertas `maquiado` ou `formacao` continua.
3. **Selo curto.** O texto visível fica em uma linha: "−28% · menor em 60 dias" ou "−12% abaixo do típico". O texto completo continua acessível, para leitor de tela e no `title`. Valem as mesmas regras de honestidade dos selos (§7.4).
4. **Cabeçalho no celular.** Abaixo de 40rem, o menu vira um botão "Menu" (`<details>`, que funciona sem JavaScript). Ficam duas linhas: logo com menu, e busca.
5. **Preço sem espaço extra.** `vertical-align: top` no número animado.
6. **Inclinação limitada.** x e y ficam presos em ±0,5, e o retângulo é recalculado ao rolar a página.

## Fora do escopo
A busca por categoria ou loja, os dados reais e os avisos de falha no Telegram ficam para depois.

## Anti-objetivos
- Quebrar a CSP.
- Selo que promete mais do que o dado mostra.
- Texto que some para leitor de tela.

## Como saber que deu certo
- Os testes atuais continuam passando.
- Há um teste novo para cada item.
- O axe passa no claro e no escuro.
- As capturas a 375px e a 1920px mostram o resultado esperado.
