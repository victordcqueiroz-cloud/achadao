-- Privilégios mínimos para os papéis públicos do Supabase (defesa além do RLS).
-- Por padrão o Supabase dá "tudo" a anon e authenticated no schema public; o RLS barrava, mas uma
-- tabela nova criada sem RLS ficaria aberta. Aqui: nada para ninguém, depois só a leitura pública.
-- O site não tem contas: authenticated não recebe nada. A chave anon só é usada no snapshot.

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from anon, authenticated;

-- Objetos criados depois (pelas migrações, que rodam como postgres) já nascem fechados.
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated;

-- Visão pública das ofertas: sem id_na_loja (id interno da loja). security_invoker faz a visão
-- respeitar o RLS e os grants de quem lê (sem isso ela leria a tabela com os direitos do dono).
-- O id fica: o PostgREST precisa dele para embutir historico_precos.
create view public.ofertas_publicas with (security_invoker = true) as
  select id, slug, loja, titulo, categoria, imagem, link, preco, preco_de, frete, vendedor_oficial,
    disponivel, ultima_conferencia, selo, desconto_real, preco_tipico, motivo
  from public.ofertas;

-- Como a visão usa os direitos de quem lê, anon precisa ler essas colunas da tabela (só essas).
grant select (id, slug, loja, titulo, categoria, imagem, link, preco, preco_de, frete, vendedor_oficial,
  disponivel, ultima_conferencia, selo, desconto_real, preco_tipico, motivo) on public.ofertas to anon;
grant select on public.ofertas_publicas to anon;
grant select on public.historico_precos to anon;
grant select on public.cupons to anon;
