# Achadão: design do site de ofertas com afiliados

Data: 04/12/2026
Situação: aguardando aprovação

## 1. Intenção e por quê

O Achadão é um site de ofertas que reúne produtos de várias lojas (Shopee e Mercado Livre no começo, Amazon depois) e leva o visitante para a loja por um link de afiliado. Quando a pessoa compra, o dono recebe uma comissão.

O dono quer uma renda extra que funcione quase sozinha: o sistema coleta as ofertas, publica no site e no Telegram, e o trabalho dele é acompanhar as vendas e divulgar. Ele quer algo que realmente funcione, mesmo que o retorno seja pequeno, e não quer pagar por estrutura antes de ter vendas.

O diferencial em relação aos sites grandes (Pelando, Promobit, Zoom, Buscapé) é a **honestidade com o preço**. As reclamações mais comuns contra esses sites são desconto maquiado ("metade do dobro"), ofertas que funcionam como isca, preço que muda antes da compra, cupons que não funcionam, lojas duvidosas e spam. O Achadão responde a cada uma delas de forma visível.

## 2. Objetivos

1. Site no ar com ofertas reais, atualizadas automaticamente pelo menos a cada 2 horas.
2. Cada oferta mostra o preço atual, o histórico de 60 dias, um selo honesto (menor preço, preço normal ou desconto maquiado), o frete e a hora da última conferência.
3. Canal no Telegram alimentado automaticamente com as melhores ofertas de desconto real.
4. Custo mensal de R$ 0, usando só planos gratuitos. O único custo aceito é o domínio, de cerca de R$ 40 por ano.
5. Arquitetura em partes separadas, para que trocar ou adicionar uma loja não exija mexer no site.
6. Boas práticas de site: rápido no celular, acessível, bem indexado no Google e em conformidade com a LGPD.

## 3. Fora do escopo (não-objetivos)

- Contas de usuário e login. Favoritos ficam no navegador e alertas funcionam pelo Telegram.
- Venda direta, carrinho, estoque ou dropshipping.
- Aplicativo de celular.
- Anúncios pagos e outras formas de monetização além das comissões.
- Comparação do mesmo produto entre lojas na primeira versão (identificar que dois anúncios são o mesmo produto é difícil; ver seção 9).

## 4. Fracassos mesmo que funcione (anti-objetivos)

- Conta de afiliado banida por violar regras de algum programa. Toda coleta usa APIs oficiais ou métodos permitidos pelos termos de cada programa; nada de raspagem proibida.
- Virar um site de clickbait: cronômetros falsos de urgência, preço "de" inventado, pop-ups, cadastro obrigatório, mensagens que a pessoa não pediu.
- Mostrar oferta esgotada como se estivesse disponível.
- Esconder que o site ganha comissão.
- Estourar os limites gratuitos sem perceber e o site sair do ar.

## 5. Restrições

- **Orçamento zero** de infraestrutura no início. Migrar para um servidor pago só se houver receita.
- **Dados reais dependem de aprovação** nos programas Shopee Afiliados e Mercado Livre Afiliados. Até lá o sistema roda com dados de exemplo no mesmo formato dos reais.
- **Uso comercial nos planos gratuitos.** O plano gratuito da Vercel não permite uso comercial, e o GitHub Pages também não é para sites comerciais. Por isso a hospedagem do site é o **Cloudflare Pages**, com publicação feita pelo GitHub Actions (direct upload). O construtor deve confirmar os limites atuais antes de começar.
- **GitHub Actions:** repositório público tem minutos ilimitados; repositório privado tem 2.000 minutos por mês, o que obriga a coletar a cada 2 horas ou menos vezes. Ver pergunta aberta na seção 10.
- **Supabase gratuito:** 500 MB de banco, e o projeto pausa após uma semana sem atividade. A coleta frequente mantém o projeto ativo; o histórico de preços precisa ser compactado (ver 7.3).
- **Uma pessoa mantém tudo**, e ela está começando. O sistema precisa de poucas peças, uma linguagem só e mensagens de erro claras.

## 6. Abordagens consideradas

| Abordagem | Como funciona | Prós | Contras |
|---|---|---|---|
| **A. Site estático gerado por coleta (escolhida)** | GitHub Actions coleta, grava no Supabase e gera as páginas prontas, publicadas no Cloudflare Pages. Votos, cupons e alertas usam o Supabase direto. | Muito rápido, ótimo para SEO (uma página por produto), quase não cai, cabe com folga nos limites gratuitos. | Preços atualizam de tempos em tempos, não a cada visita. |
| B. Site dinâmico (Next.js na Vercel) | Cada visita consulta o banco. | Preço sempre atualizado na visita. | Mais complexo, gasta mais limite, mais lento se o banco demorar, e o plano gratuito da Vercel não permite uso comercial. |
| C. Servidor alugado (VPS) | Tudo num servidor próprio. | Sem limites de plano gratuito. | Custa de R$ 25 a R$ 40 por mês desde o primeiro dia e exige cuidar do servidor. |

O dono escolheu a **A**. A **C** só fica para depois se houver vendas, porque nenhuma venda é garantida.

## 7. Como funciona

### 7.1 Visão geral

```
            a cada 2 h (GitHub Actions)
                     │
   ┌─────────────────┼──────────────────┐
   ▼                 ▼                  ▼
Coletor Shopee   Coletor ML    (Coletor Amazon, depois)
   └─────────┬───────┘
             ▼
     Normalizador + regras de preço ──► Supabase (Postgres)
                                            │
             ┌──────────────────────────────┼──────────────────┐
             ▼                              ▼                  ▼
   Gerador do site (Astro)        Bot do Telegram       Funções do Supabase
             │                    (posta ofertas,       (votos e cupons,
             ▼                     envia alertas)        com limite anti-abuso)
   Cloudflare Pages ◄── visitantes ──► chamam as funções para votar
```

### 7.2 Partes e responsabilidades

1. **Coletores (um por loja).** Cada um implementa a mesma interface: buscar ofertas e devolver uma lista no formato comum (`OfertaColetada`: id da loja, título, categoria, preço, preço "de", frete, imagem, link de afiliado, disponível sim ou não, vendedor oficial sim ou não). A lógica de cada loja fica isolada no seu coletor; o resto do sistema não sabe de onde a oferta veio.
2. **Normalizador e regras de preço.** Recebe as ofertas coletadas, grava o preço no histórico, calcula os selos (7.4) e marca como esgotado o que sumiu ou ficou indisponível.
3. **Banco de dados (Supabase Postgres).** É a fonte da verdade. Todo acesso de escrita do coletor usa a chave de serviço, guardada como segredo do GitHub. O site público só lê, e só o necessário.
4. **Gerador do site (Astro + TypeScript).** Lê o banco, gera todas as páginas estáticas e publica no Cloudflare Pages ao final de cada coleta.
5. **Bot do Telegram.** Depois de cada coleta, posta no canal as ofertas que passam no critério (7.5). Também atende comandos no privado para alertas de preço.
6. **Funções do Supabase (Edge Functions).** Recebem votos de oferta e de cupom vindos do site, com limite por dispositivo e por IP (guardado só como hash) para evitar abuso.

Linguagem única: **TypeScript** em todas as partes, num só repositório com pastas separadas por parte.

### 7.3 Dados

Tabelas principais (nomes indicativos; detalhes ficam com o construtor):

- `lojas`: nome, programa de afiliado, ativa.
- `ofertas`: uma linha por anúncio de uma loja. Título, categoria, imagem, link de afiliado, preço atual, preço "de", frete, vendedor oficial, disponível, última conferência, selo calculado, desconto real.
- `historico_precos`: oferta, preço, data e hora. Para respeitar os 500 MB: guardar um ponto por coleta nos últimos 7 dias, um ponto por dia (o menor) até 90 dias, e apagar o que for mais antigo.
- `cupons`: loja, código, descrição do desconto, oferta ligada (opcional), validade, votos sim e não.
- `votos`: tipo (oferta ou cupom), alvo, valor (+1 ou −1), hash do dispositivo, data. Um voto por dispositivo por alvo.
- `alertas`: chat do Telegram, oferta, preço desejado, criado em, disparado em.
- `posts_telegram`: oferta, data, para não repetir a mesma oferta no canal.

### 7.4 Regras dos selos (o coração do site)

Calculadas com o histórico dos últimos 60 dias, sem contar o preço atual:

- **Histórico em formação:** menos de 14 dias de dados. Não mostra desconto real nem selo de menor preço.
- **Menor preço em 60 dias:** preço atual menor ou igual ao menor preço do período.
- **Desconto maquiado:** o preço "de" é mais de 20% maior que o maior preço praticado no período, **ou** o preço subiu mais de 15% nos 14 dias anteriores à queda. Mostra o desconto real em vez do anunciado.
- **Preço normal:** os outros casos.
- **Desconto real:** quanto o preço atual está abaixo da **mediana** dos 60 dias (mediana em vez de média, para um pico isolado não inflar o desconto).

Os limites (14 dias, 20%, 15%) ficam em configuração, para ajustar sem mexer no código. Esta parte precisa de testes automatizados com casos reais de "metade do dobro".

### 7.5 Telegram

- **Canal público:** posta ofertas com selo "Menor preço em 60 dias" ou desconto real de pelo menos 20%, disponíveis, de vendedor oficial ou com boa votação. No máximo 12 posts por dia, nunca a mesma oferta duas vezes em 7 dias, e nada entre 23h e 7h (horário de Manaus).
- **Alertas no privado:** a pessoa manda ao bot o link da oferta do Achadão e o preço desejado. Quando uma coleta encontra o preço igual ou menor, o bot avisa uma vez. Sem cadastro e sem e-mail.

### 7.6 Site

Páginas:

- **Início:** oferta do dia, "Despencou agora", categorias, vitrine "Menor preço em 60 dias", ofertas recentes.
- **Categoria e loja:** lista com filtros (frete grátis, loja oficial, esconder esgotados) e ordenação (desconto real, mais votadas, menor preço final, conferidas agora). Filtros e ordenação funcionam no navegador sobre os dados da página, sem servidor.
- **Busca:** índice de busca gerado no build e carregado só quando a pessoa usa a busca.
- **Oferta (uma página por oferta):** gráfico de 60 dias, selo, frete, cupom, votos, botão para a loja e instrução para criar alerta no Telegram.
- **Cupons**, **Como funciona** (transparência e comissão), **Privacidade** e **Termos**.

Ofertas esgotadas continuam com página própria, marcadas como esgotadas e sem botão de compra, para não virarem isca nem link quebrado no Google.

Favoritos ficam salvos no navegador (localStorage), sem conta.

### 7.7 Boas práticas exigidas

**Velocidade (celular em 4G é o alvo):**
- LCP abaixo de 2,5 s, CLS abaixo de 0,1, INP abaixo de 200 ms (Core Web Vitals).
- Páginas de lista com no máximo 60 KB de JavaScript comprimido. A página funciona sem JavaScript para ler e clicar; o JavaScript só adiciona filtros, votos e favoritos.
- Imagens com largura e altura definidas, `loading="lazy"` fora da primeira tela e tamanho adequado. Usar a imagem fornecida pela API da loja, como os termos do programa permitirem.
- Fontes próprias com `font-display: swap` e só os pesos usados.

**Acessibilidade (WCAG 2.1 AA):**
- Contraste mínimo de 4,5:1 no texto, foco visível, alvos de toque de 44 px, navegação completa por teclado, textos alternativos, gráfico com descrição em texto (por exemplo "caiu de R$ 189 para R$ 119 em 60 dias").
- Respeitar `prefers-reduced-motion` e o modo escuro do sistema.

**SEO:**
- Títulos e descrições únicos por página, URLs legíveis (`/oferta/fone-bluetooth-cancelamento-ruido-shopee`), `sitemap.xml`, `robots.txt`, link canônico.
- Dados estruturados schema.org `Product` com `Offer` (preço, moeda, disponibilidade) nas páginas de oferta.
- Links de afiliado com `rel="sponsored nofollow"`.

**Segurança e privacidade (LGPD):**
- Segredos (chaves de API, token do bot, chave de serviço do Supabase) só em segredos do GitHub e do Supabase, nunca no código.
- Regras de segurança por linha (RLS) no Supabase: o público só lê tabelas públicas e só escreve votos pelas funções.
- Cabeçalhos de segurança (CSP, HSTS e afins) configurados no Cloudflare.
- Sem rastreamento de terceiros na primeira versão. Se houver estatística de visitas, usar uma ferramenta sem cookies (por exemplo Cloudflare Web Analytics) e explicar na página de Privacidade.
- Aviso de afiliado visível no rodapé e na página Como funciona.

**Operação:**
- Se um coletor falhar, os outros continuam e o site é publicado com os dados que existem. As ofertas da loja que falhou mantêm a hora da última conferência real.
- Falhas geram um aviso no Telegram privado do dono.
- Página interna de status simples (última coleta por loja, quantidade de ofertas, uso do banco).

### 7.8 Direção visual

O protótipo atual (encarte amarelo, vermelho e preto) acertou na ideia e exagerou na quantidade de informação por card. A nova versão mantém a ideia e reduz o ruído.

- **Ideia:** a etiqueta de preço honesta. O elemento marcante do site é a etiqueta de cada oferta (preço grande em Anton e o selo de verdade logo abaixo). Todo o resto é calmo.
- **Cores (teoria aplicada):** cada cor tem um papel só, e o significado é o mesmo em todo o site.
  - Amarelo é a cor de maior visibilidade e o público brasileiro já associa amarelo com encarte e promoção: chama atenção sem parecer alarme. Por isso fica para destaque, nunca para blocos grandes repetidos.
  - Vermelho associa-se a preço e urgência no varejo, mas cansa em excesso: só no número do preço.
  - Verde significa "bom negócio" e fica reservado aos selos honestos; laranja, a "atenção", fica para o desconto maquiado.
  - Cerca de 8% dos homens têm alguma dificuldade para distinguir vermelho e verde. Por isso **nenhum selo depende só da cor**: todo selo tem texto e ícone.
  - Fundo neutro levemente frio (em vez de creme) para as fotos dos produtos parecerem com as cores reais.
  - No modo escuro, nada de preto puro (cansa a vista e "borra" o texto em telas OLED), e as cores ficam mais claras e menos saturadas para manter o contraste.

  | Papel | Claro | Escuro | Contraste com o fundo (claro / escuro) |
  |---|---|---|---|
  | Fundo | `#FFFFFF` | `#121316` | |
  | Superfície (cards) | `#F4F5F7` | `#1C1E22` | |
  | Texto | `#1A1B1E` | `#F2F3F5` | 17,2 / 16,7 |
  | Texto secundário | `#5A5F66` | `#A3A8B0` | 6,4 / 7,8 |
  | Preço | `#C8102E` | `#FF6B78` | 5,9 / 6,8 |
  | Desconto real | `#0A7A3D` | `#3DD68C` | 5,4 / 9,9 |
  | Desconto maquiado | `#A34E00` | `#FFA552` | 5,8 / 9,5 |
  | Destaque (encarte) | `#FFD400` | `#FFD400` | texto escuro sobre ele: 12,0 |

  Todas as combinações de texto passam o nível AA (4,5:1). Regra: **nunca texto vermelho sobre amarelo** (4,1:1, reprova em texto pequeno).
- **Faixa de quedas ao vivo:** uma faixa fina que desliza devagar com as últimas quedas de preço ("SSD 1 TB caiu para R$ 349"), logo abaixo do topo. É o único elemento que se move sozinho no site. Para não atrapalhar: pausa ao passar o mouse, ao tocar e ao receber foco do teclado; tem um botão de pausar sempre visível (exigência da WCAG para movimento automático com mais de 5 segundos); fica parada para quem ativou "reduzir movimento" no sistema; e cada item é um link para a oferta.
- **Tipos:** Anton para preços e títulos curtos; Archivo para o resto. Escala tipográfica fixa (14, 16, 20, 28, 40 px).
- **Card de oferta:** imagem, título, preço, selo, loja e frete. Histórico, cupom e votos aparecem na página da oferta, não no card.
- **Movimento:** além da faixa de quedas, só o que responde a ações (abrir, favoritar, votar).

### 7.9 Segurança

O site estático já elimina a maior parte dos ataques comuns, porque não existe servidor próprio para invadir. Os pontos de risco que sobram e como cada um é tratado:

| Risco | Onde | Proteção |
|---|---|---|
| Vazamento de senhas e chaves | Repositório público | Nenhum segredo no código; só nos segredos do GitHub e do Supabase. Varredura automática de segredos (GitHub secret scanning e push protection ligados) e um arquivo `.env.example` sem valores reais. |
| Alguém escrever no banco | Supabase | RLS ligado em **todas** as tabelas desde a criação. O público só lê as visões públicas; escrita só pelas funções com validação. A chave de serviço nunca vai para o site. |
| Spam de votos e robôs | Funções de voto | Limite por dispositivo e por hash de IP, validação de todos os campos, verificação anti-robô invisível (Cloudflare Turnstile, gratuito). |
| Texto malicioso vindo das lojas (XSS) | Títulos e descrições coletados | Todo texto externo é tratado como texto puro: escapado no build, sem `innerHTML` com dados externos, e política CSP rígida que bloqueia scripts de fora. |
| Links trocados por links maliciosos | Links de afiliado | Antes de gravar, o link precisa apontar para um domínio da lista permitida de cada loja; qualquer outro é descartado e registrado. |
| Dependência comprometida | Pacotes npm | Versões travadas (lockfile), Dependabot ligado, `npm audit` no pipeline, poucas dependências. |
| GitHub Actions sequestrado | Pipeline | Permissões mínimas no token, ações de terceiros fixadas por versão exata (hash do commit), segredos só nos jobs que precisam. |
| Bot do Telegram abusado | Comandos no privado | Limite de alertas por pessoa, validação dos links recebidos, token só nos segredos. |
| Ataque de volume (DDoS) | Site | Cloudflare na frente, que absorve isso no plano gratuito. |
| Conta do dono invadida | GitHub, Supabase, Cloudflare, Telegram, programas de afiliados | Autenticação em dois fatores em todas as contas, com aplicativo autenticador. |

Cabeçalhos de segurança obrigatórios no Cloudflare: `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` desligando câmera, microfone e localização, e `frame-ancestors 'none'`. Antes do lançamento, uma revisão de segurança seguindo a lista do OWASP Top 10.

## 8. Decisões tomadas

**Pelo dono:**
- Modelo de afiliados, não dropshipping nem revenda.
- Site geral, sem nicho.
- Começar em planos gratuitos (abordagem A); servidor pago só com vendas.
- Shopee e Mercado Livre primeiro; Amazon depois, por causa da regra de 3 vendas em 180 dias.

**Pelo Claude (podem ser corrigidas):**
- TypeScript em tudo, Astro no site, Supabase no banco, GitHub Actions para coletar e publicar, Cloudflare Pages para hospedar. Motivo: uma linguagem só para quem vai manter, e todos com plano gratuito que permite uso comercial (a confirmar, seção 5).
- Coleta a cada 2 horas.
- Regras dos selos e limites da seção 7.4.
- Regras do canal do Telegram da seção 7.5.
- Sem contas de usuário; favoritos no navegador e alertas pelo Telegram.
- Direção visual da seção 7.8.

## 9. O que fica com o construtor

- Bibliotecas específicas, estrutura de pastas, ferramenta de testes, formato exato das tabelas e das migrações.
- Como cada coletor fala com a API da sua loja. Isso depende do que cada programa liberar após a aprovação; até lá, um coletor de **dados de exemplo** implementa a mesma interface, para todo o resto ser construído e testado.
- Mapeamento das categorias de cada loja para as categorias do Achadão.
- Comparação do mesmo produto entre lojas: fica para uma versão futura. O construtor pode deixar o banco preparado (campo de "produto" agrupando ofertas), sem construir a interface.

## 10. Contas que o dono precisa criar

Todas gratuitas e em nome dele, porque envolvem dados pessoais e recebimento:
GitHub, Supabase, Cloudflare, um bot no Telegram (pelo @BotFather) e o canal público do Telegram, além dos cadastros nos programas de afiliados.

## 11. Perguntas abertas para o dono

1. **Nome e domínio.** "Achadão" é provisório; o dono quer um nome de uma palavra, fácil de falar ("comprei lá no ___"). O domínio `.com.br` e os @ no Instagram e no Telegram precisam estar livres.

Decidido: **repositório público** no GitHub (o dono aprovou).
