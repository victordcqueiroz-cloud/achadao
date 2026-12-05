-- Achadão: schema inicial. RLS ligado em todas as tabelas; leitura pública só em ofertas, historico_precos e cupons.

create table public.lojas (
  id text primary key,
  nome text not null,
  programa_afiliado text,
  ativa boolean not null default true
);
alter table public.lojas enable row level security;

insert into public.lojas (id, nome, programa_afiliado, ativa) values
  ('shopee', 'Shopee', 'Shopee Afiliados', true),
  ('mercadolivre', 'Mercado Livre', 'Mercado Livre Afiliados', true),
  ('exemplo', 'Loja de exemplo', null, false)
on conflict (id) do nothing;

create table public.ofertas (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  loja text not null references public.lojas (id),
  id_na_loja text not null,
  titulo text not null,
  categoria text not null,
  imagem text,
  link text not null,
  preco numeric(12, 2) not null check (preco > 0),
  preco_de numeric(12, 2),
  frete numeric(12, 2) not null default 0,
  vendedor_oficial boolean not null default false,
  disponivel boolean not null default true,
  ultima_conferencia timestamptz not null default now(),
  selo text not null default 'normal' check (selo in ('formacao', 'menor_preco', 'maquiado', 'normal')),
  desconto_real numeric(6, 2),
  preco_tipico numeric(12, 2),
  unique (loja, id_na_loja)
);
alter table public.ofertas enable row level security;
create index ofertas_loja_id_na_loja_idx on public.ofertas (loja, id_na_loja);
create index ofertas_slug_idx on public.ofertas (slug);

create table public.historico_precos (
  id bigint generated always as identity primary key,
  oferta_id uuid not null references public.ofertas (id) on delete cascade,
  preco numeric(12, 2) not null,
  em timestamptz not null
);
alter table public.historico_precos enable row level security;
create index historico_precos_oferta_id_em_idx on public.historico_precos (oferta_id, em);

create table public.cupons (
  id uuid primary key default gen_random_uuid(),
  loja text not null references public.lojas (id),
  codigo text not null,
  descricao text not null,
  oferta_id uuid references public.ofertas (id) on delete set null,
  validade timestamptz,
  votos_sim integer not null default 0,
  votos_nao integer not null default 0
);
alter table public.cupons enable row level security;

create table public.votos (
  id bigint generated always as identity primary key,
  tipo text not null check (tipo in ('oferta', 'cupom')),
  alvo uuid not null,
  valor smallint not null check (valor in (1, -1)),
  hash_dispositivo text not null,
  criado_em timestamptz not null default now(),
  unique (tipo, alvo, hash_dispositivo)
);
alter table public.votos enable row level security;

create table public.alertas (
  id bigint generated always as identity primary key,
  chat_telegram text not null,
  oferta_id uuid not null references public.ofertas (id) on delete cascade,
  preco_desejado numeric(12, 2) not null,
  criado_em timestamptz not null default now(),
  disparado_em timestamptz
);
alter table public.alertas enable row level security;

create table public.posts_telegram (
  id bigint generated always as identity primary key,
  oferta_id uuid not null references public.ofertas (id) on delete cascade,
  postado_em timestamptz not null default now()
);
alter table public.posts_telegram enable row level security;

-- Leitura pública (anon): somente select, somente nestas três tabelas.
create policy ofertas_leitura_publica on public.ofertas for select to anon using (true);
create policy historico_precos_leitura_publica on public.historico_precos for select to anon using (true);
create policy cupons_leitura_publica on public.cupons for select to anon using (true);
