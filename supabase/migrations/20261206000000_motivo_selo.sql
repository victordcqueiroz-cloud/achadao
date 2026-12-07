-- Motivo do desconto maquiado: preço "de" inflado ou alta do preço antes da queda.
-- Só preenchido quando selo = 'maquiado'.
alter table public.ofertas
  add column motivo text check (motivo in ('de_inflado', 'alta_previa')),
  add constraint ofertas_motivo_so_maquiado check (motivo is null or selo = 'maquiado');
