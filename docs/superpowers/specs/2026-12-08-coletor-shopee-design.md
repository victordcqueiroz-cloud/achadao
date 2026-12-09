# Coletor da Shopee — design curto

Data: 2026-12-08. O Victor pediu para adiantar o coletor antes da aprovação no Shopee Afiliados ("consegue adicionar essas coisas"). Quando as chaves chegarem, só falta ele colar os segredos no GitHub.

## Por quê
O site precisa de ofertas reais, com link de comissão e preço monitorado. O Mercado Livre está bloqueado no DevCenter. A Shopee tem uma API oficial de afiliados que entrega produto, preço, foto e link de afiliado juntos.

## A API (pesquisada em 2026-12-08, sem acesso ao painel; conferir com o GraphiQL oficial quando houver chave)
- Endpoint do Brasil: `https://open-api.affiliate.shopee.com.br/graphql`, com POST e corpo JSON `{"query": ..., "variables": ...}`.
- Autenticação: `Authorization: SHA256 Credential={AppId}, Timestamp={unix segundos}, Signature={hex minúsculo}`, onde `Signature = SHA256(AppId + Timestamp + Payload + Secret)`. O Payload é o corpo JSON exatamente como enviado.
- Consulta `productOfferV2(keyword, productCatId, itemId, sortType, page, limit)` retorna `nodes` com `itemId`, `productName`, `priceMin`, `priceMax`, `imageUrl`, `productLink`, `offerLink`, `shopId`, `shopName` e `commissionRate`, além de `pageInfo { page limit hasNextPage }`.
- Campos que talvez existam e são tratados como opcionais: `priceDiscountRate`, `sales`, `ratingStar`. Nenhum desses campos pode ser obrigatório para gravar a oferta.

## O que muda
1. **`packages/coletor/src/shopee/`**
   - `assinatura.ts`: função pura `assinar(appId, timestamp, corpo, segredo) → string`. Tem teste com um vetor fixo calculado à parte.
   - `cliente.ts`: `buscarOfertas(params)` com `fetch` injetável, para os testes.
     - Timeout de 15 s.
     - Até 2 novas tentativas, só para 5xx e erro de rede, com espera crescente.
     - Erro GraphQL (`errors[]`) vira exceção com a mensagem, sem vazar o segredo nem a assinatura.
   - `coletor-shopee.ts`: implementa a interface `Coletor` já existente (veja `coletor.ts` e `exemplo.ts`).
     - Lê a lista de buscas de `coletor/buscas-shopee.json`, com o formato `[{ "categoria": "Games", "palavra": "headset gamer", "limite": 15 }]`, e roda uma consulta por item, sem rodar em paralelo.
     - Converte cada nó em `OfertaColetada` com `loja: "shopee"`, o preço atual = `priceMin`, a foto = `imageUrl` e o link = `offerLink`. O link é validado contra `DOMINIOS_PERMITIDOS.shopee`; se o host não estiver lá, a oferta é descartada e registrada no log.
     - `precoDe` vem de `priceDiscountRate` quando ele existe e é maior que 0: `precoDe = preço / (1 − taxa/100)`, arredondado em centavos. Sem esse campo, `precoDe` fica null. Os selos (§7.4) já tratam o "De" inflado.
     - O mesmo `itemId` vindo de buscas diferentes é gravado uma vez só (fica a primeira categoria).
     - O id da oferta é estável: `shopee:{shopId}:{itemId}`.
   - Se faltar `SHOPEE_APP_ID` ou `SHOPEE_SECRET`, o coletor da Shopee é pulado com uma linha de log. O coletor de exemplo continua rodando como hoje, e o site continua em demonstração.
   - Quando houver ofertas reais, o exemplo deixa de rodar. Elas nunca se misturam.
2. **Domínios.** Os hosts reais dos links (`offerLink` costuma ser `s.shopee.com.br`; conferir também `shope.ee`) e das imagens entram em `DOMINIOS_PERMITIDOS` e `DOMINIOS_IMAGEM`. A CSP `img-src` passa a cobrir as imagens. Os testes precisam cobrir hosts aceitos e recusados.
3. **Workflow `coletar-e-publicar.yml`.** O job `coletar` recebe `SHOPEE_APP_ID` e `SHOPEE_SECRET` vindos de `secrets` do environment `producao`, só nesse job. Os outros jobs não veem esses segredos.
4. **Doc `docs/configurar-contas.md`.** Ganha a seção "Shopee Afiliados → Open API": onde pegar o App ID e o Secret, e como colá-los como segredos do environment `producao`. Em linguagem simples, para o Victor.
5. **`coletor/buscas-shopee.json` inicial.** De 2 a 3 buscas por categoria, nas 8 categorias atuais, com 15 itens cada. Games ganha mais buscas, como headset, mouse, teclado mecânico, controle, cadeira gamer e monitor gamer, para alimentar o "Achados gamer".

## Regras
- O segredo nunca aparece em log, erro ou snapshot.
- Tudo é testado sem rede, com respostas gravadas à mão no formato documentado acima.
- A CSP e o resto do site não mudam, exceto o `img-src`.
- Nenhuma dependência nova: o SHA256 vem de `node:crypto` e o `fetch` é o nativo.

## Fora do escopo
- O robô do Telegram e o despertador do Cloudflare, que vêm em tarefas próprias.
- O Mercado Livre.

## Como saber que deu certo
- Testes unitários:
  - assinatura;
  - montagem do header;
  - conversão de nó em oferta, com e sem os campos opcionais;
  - link fora do domínio é descartado;
  - itens repetidos são gravados uma vez;
  - nova tentativa só em 5xx;
  - sem chaves, o coletor pula;
  - erro GraphQL não vaza o segredo.
- `npm test`, typecheck, e2e, build e verificar passam.
- O workflow continua válido em YAML.
