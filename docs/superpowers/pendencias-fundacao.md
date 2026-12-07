# Pendências da fundação (para os Planos 2 a 5)

Itens adiados nas revisões da fundação, com a decisão tomada em cada um.

- Ruling: "dias distintos" em T1 contados no fuso America/Manaus, igual T3 — consistência com o spec (horário de Manaus) — custo se errado: borda de 1 dia no selo de formação.
- Ruling: Review Focus 1 pertence à T1 e Review Focus 3 à T7 (onde os testes já estão no plano) — o texto do Review Focus apontou a task errada — custo: nenhum.
- Ruling: T7 configura `build.inlineStylesheets: "never"` no Astro e T9 `verificarBuild` também falha se houver `<script>` inline ou `style=`/`<style>` inline que a CSP bloquearia (exceto SVG com atributos de apresentação) — a CSP do spec proíbe inline — custo: ajuste de config.
- Ruling: T4 step 6 (db push) e T10 step 5 (execução real) ficam adiados para quando o dono criar as contas; verificação local substitui (SQL validado por teste estático; workflow validado com actionlint) — exigem contas e são efeitos fora do worktree — custo: erros só aparecem no primeiro deploy.
- Ruling: se o download de navegadores do Playwright for bloqueado, os testes e2e são escritos e executados no CI; localmente roda-se o restante — limitação do ambiente — custo: e2e sem execução local.
- Ruling: T1 teste 'menor preço' usa precoDe 110 em vez de 150 — 150 > 100*1.2 dispara 'maquiado' que tem precedência pela ordem do plano — custo: nenhum, o teste continua provando a regra de menor preço.
- Task 1: minor (deferred): sem testes de borda de DIAS_MINIMOS (13 vs 14 dias) e de virada de dia em Manaus dentro de calcularSelo
- Task 1: minor (deferred): vitest.workspace.ts sem uso / formato antigo do Vitest
- Task 1: minor (deferred): .gitignore cobre só .env, não .env.local
- Task 1: minor (deferred): tsconfig.base sem include; vitest.workspace.ts não é checado
- Task 1: minor (deferred): descontoReal também retornado para "maquiado" — UI deve decidir (T7)
- Ruling: T2 tab/quebra de linha no título viram espaço antes de remover controles — evita colar palavras — custo: nenhum.
- Task 2: minor (deferred): titulo não-string lança TypeError em vez de rejeitar (feed quebrado pode abortar lote) — T5 deve capturar exceções por oferta
- Task 2: minor (deferred): controles C1, bidi e zero-width não removidos do título
- Task 2: minor (deferred): slice(0,200) pode partir emoji (surrogate)
- Task 2: minor (deferred): sem testes de regressão para user@host, ponto final e host maiúsculo
- Task 3: minor (deferred): sem teste na borda 6/7 dias nem de ponto após 20h Manaus (dia UTC diferente)
- Ruling: T4 o id da oferta é gerado pelo chamador (T5, crypto.randomUUID) e reaproveitado em coletas seguintes; RepositorioSupabase deve enviar o id no upsert para os dois repositórios se comportarem igual — custo: ids divergentes entre memória e Supabase quebrariam marcarIndisponivel.
- Ruling: T4 loja "exemplo" semeada como ativa=true enquanto o site roda só com dados de exemplo — custo: trocar na migração de lançamento (Plano 5).
- Task 4: minor (deferred): PostgREST limita 1000 linhas — paginar listar* quando catálogo crescer
- Task 4: minor (deferred): salvar não transacional (corrigido na coleta seguinte)
- Task 4: minor (deferred): teste memoria usa /id/ genérico; memoria sobrescreve por id sem checar (loja,idNaLoja) alheio; Supabase não impõe contrato de id
- Task 4: minor (deferred): RepositorioSupabase nunca rodou contra banco real — validar no primeiro deploy (Plano 5)
- Ruling: T5 oferta coletada porém rejeitada conta como 'vista' e não é marcada indisponível — leitura ruim não deve derrubar oferta existente — custo: oferta com dados quebrados persistentes fica com preço antigo até voltar a validar; ultimaConferencia mostra a idade.
- Task 5: minor (deferred): coletor que devolve lista vazia sem erro marca a loja inteira indisponível — guarda necessária antes dos coletores reais (Plano 4)
- Task 5: minor (deferred): idNaLoja duplicado no mesmo lote gera ids diferentes para oferta nova
- Task 5: minor (deferred): erro em marcarIndisponivel preenche erro mesmo com salvas>0; reformatação do package.json raiz
- Task 6: minor (deferred): quedas com queda arredondada 0 aparecem (faixa mostraria "caiu 0%") — corrigir antes do lançamento
- Task 6: minor (deferred): categorias agrupadas por nome; slugs duplicados/vazios possíveis (07/12: categoria agora é limpa e limitada a 60 caracteres e o snapshot tem no máximo 50 categorias; slug de categoria vazio ou duplicado continua possível)
- Task 6: minor (deferred): sem teste de gravarSnapshot/caminho padrão
- Ruling: T7 implementada no modelo padrão (sonnet) — limite semanal do modelo mais capaz atingido — custo: revisão de design pode exigir mais rodadas.
- Task 7: minor (deferred): .card:focus-within mostra contorno no clique (usar :has(a:focus-visible))
- Task 7: minor (deferred): texto do gráfico lido duas vezes (aria-label + figcaption)
- Task 7: minor (deferred): gráfico denso (até ~720 pontos) — reduzir amostragem
- Task 7: minor (deferred): esquema do link garantido só pela validação da T2 (ok)
- Ruling: T8 ordenação 'mais votadas' fica para o Plano 2 (votos não existem na fundação) — custo: nenhum.
- Task 8: minor (deferred): categoria sem ofertas sem estado vazio; busca sem navegação por setas (combobox incompleto)
- Task 8: minor (deferred): snapshot de exemplo não gera selo menor_preco — vitrine "Menor preço" nunca aparece com dados de exemplo; testes das vitrines condicionais (podem passar vazios)
- Task 8: minor (deferred): faixa reinicia do zero ao sair o foco (salto visual)
- Task 8: minor (deferred): favoritos com botões duplicados na home (vitrines + lista) — verificar sincronia do script
- Task 9: minor (deferred): ~~regex style= varre texto do corpo~~ (**corrigido** 07/12: verificador usa parse5, revisão de segurança M3); descrição da oferta promete "selo de desconto real" mesmo sem o selo; checagem de título roda em qualquer HTML
- Ruling: T10 wrangler deve ser devDependency fixa (versão travada no lockfile), não `npx wrangler` solto — spec exige versões travadas — custo: atualização manual via Dependabot.
- Ruling: T10 ci.yml inclui `npm audit --audit-level=high` — spec 7.9 lista npm audit no pipeline — custo: CI pode falhar por vulnerabilidade de dependência, o que é o objetivo.
- Ruling: T10 vulnerabilidades críticas (astro XSS/RCE, tinypool via vitest) corrigidas nesta task atualizando para versões corrigidas — spec exige npm audit e o site não pode sair com falhas conhecidas — custo: atualização com quebra pode exigir ajustes nas tasks 7-9.
- Task 10: minor (deferred): CI roda duas vezes em PR (push sem filtro); sem alerta quando a coleta agendada falha (Plano 5)
- Task 10: minor (deferred): astro preview do Astro 7 roda em segundo plano em ambiente de agente (e2e local exige env -u AI_AGENT -u CLAUDECODE); CI normal não afetado
- Ruling: quedas ("Despencou agora" e faixa) só com selo menor_preco/normal, medidas contra o preço típico (mediana diária de 60 dias), mínimo 5% — corrige a definição da T6 no plano, que promovia descontos maquiados — custo: faixa com menos itens.
- Ruling: com dados de exemplo o site mostra faixa "Site em demonstração", noindex e sem JSON-LD de produto — spec proíbe preços inventados como reais — custo: nenhum quando os coletores reais entrarem.
- Ruling: selos calculados sobre um valor por dia (mínimo diário em Manaus), não por leitura — o histórico compactado mistura densidades e distorcia mediana e alta prévia — custo: variações dentro do mesmo dia não contam para o selo.
- Ruling: I7, M1 e M3 entram na onda de correção por serem baratos; M2 (validação de imagem) e M4 (lotes no Supabase) ficam para o Plano 4. — Atualização 07/12: validação de imagem **corrigida** (revisão de segurança M1); lotes no Supabase continuam para o Plano 4.
- Parked — "maior preço praticado" usa mínimos diários: um "de" igual a uma alta real dentro do dia pode ser marcado como inflado — Ruling: fica até haver dados reais; decidir com o dono no Plano 4 (é uma acusação contra a loja) — custo: falso "de inflado" em produtos com grande oscilação no dia.
- Parked — salvar no Supabase (apagar e reinserir histórico) não é atômico — Ruling: aceitar por ora; RPC transacional no Plano 5 — custo: histórico de uma oferta vazio até a coleta seguinte se a inserção falhar.
- ~~Parked — nova migração (motivo) precisa de `supabase db push` antes da próxima coleta real; doc só cita a migração inicial~~ (**corrigido** 07/12: o guia manda aplicar todas as migrações a cada atualização) — Ruling: incluir "aplicar migrações a cada atualização" no guia no Plano 5; hoje não há banco real — custo: coleta falharia sem a migração.
- Parked — precoTipico com ruído de ponto flutuante — Ruling: só exibido formatado; arredondar no core depois — custo: nenhum visível.

## Revisão de segurança (07/12/2026, `docs/superpowers/achadao-seguranca.md`)

- M1 imagem: **corrigido** — `DOMINIOS_IMAGEM` por loja; imagem fora da lista, sem https ou com mais de 500 caracteres vira null; CSP `img-src` só `'self'` e os CDNs (sem `https:` genérico nem `data:`).
- M2 revalidação: **corrigido** — `exportarSnapshot` descarta link inválido e slug fora de `^[a-z0-9-]{1,100}$` e anula imagem inválida (com aviso no log, sem o endereço); `verificarBuild` acusa `<a href>` fora de `/`, `#`, caminho relativo ou https de loja.
- M3 verificador: **corrigido** — HTML analisado com parse5 (título com `<script`, ` style=` ou `data-demonstracao` não trava mais o deploy).
- M4 pipeline: **corrigido** — jobs `coletar` / `construir` / `publicar` com environment `producao`; snapshot com a chave anon; `publicar` com `npm ci --ignore-scripts`.
- M5 Dependabot: **corrigido** — `cooldown: default-days: 7` nos dois blocos.
- B1 privilégios: **corrigido** — migração `20261207000000_privilegios_publicos.sql` (revoke + default privileges + select só nas colunas públicas; visão `ofertas_publicas` sem `id_na_loja`); guia manda desligar o cadastro no Supabase Auth.
- B2 limites: **corrigido** — categoria 60, idNaLoja 100, link 500, imagem 500; até 2000 ofertas por loja por coleta; até 50 categorias no snapshot (resto em "Outros").
- B3 noopener: **corrigido**.
- B4 supabase CLI: **corrigido** — devDependency exata (3.5.0, sem script de instalação), `npx --no-install supabase`, `logout` no fim, `.gitignore` com `supabase/.temp/` e `supabase/.branches/`.
- B5 logs e e-mail: **corrigido** (guia).
- B6 subdomínios das lojas nos links: **pendente** (Plano 4) — trocar `DOMINIOS_PERMITIDOS` por hosts exatos que os programas de afiliados geram e recusar caminhos de redirecionamento, quando houver coletores reais.
- B7 cabeçalhos: **corrigido** — `object-src 'none'`, `Cross-Origin-Opener-Policy: same-origin`; HSTS mantido, efeito explicado no guia.
- Pendente (Plano 4): confirmar os hosts de `DOMINIOS_IMAGEM` (e a CSP em `_headers`) contra as respostas reais das APIs. A loja `exemplo` aceita `example.com` na validação, mas a CSP não o inclui (o exemplo não usa fotos).
- Pendente (Plano 5): a visão `ofertas_publicas`, os grants e o `RepositorioSupabase` com a chave anon nunca rodaram contra um banco real; rodar `packages/dados/test/supabase.test.ts` com `SUPABASE_TESTE_URL` e `SUPABASE_TESTE_ANON_KEY` num banco de teste antes do primeiro deploy.
- Pendente (Plano 5): o job `publicar` instala todas as dependências do workspace (sem scripts) só para ter o wrangler; dá para reduzir a um `package.json` só com o wrangler.

