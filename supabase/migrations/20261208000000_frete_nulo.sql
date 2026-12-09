-- Frete desconhecido: a Shopee não informa o frete, e "0" significaria "frete grátis".
-- Passa a aceitar NULL (desconhecido) e tira o padrão 0. As visões não mudam (as colunas são as mesmas).
alter table public.ofertas alter column frete drop not null;
alter table public.ofertas alter column frete drop default;
