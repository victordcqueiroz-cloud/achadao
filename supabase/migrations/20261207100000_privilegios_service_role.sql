-- O projeto foi criado com "Grant API access to new tables automatically" desligado.
-- Com isso nem o service_role (usado só pelo coletor, no GitHub Actions) recebe acesso às tabelas.
-- O service_role ignora o RLS, mas ainda precisa dos privilégios de tabela.
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
alter default privileges for role postgres in schema public grant select, insert, update, delete on tables to service_role;
alter default privileges for role postgres in schema public grant usage, select on sequences to service_role;
