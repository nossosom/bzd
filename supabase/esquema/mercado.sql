-- Estrutura do esquema "mercado" no banco, gerada com ferramentas/esquema-gerar.sql. Não edite à mão:
-- mudanças no banco entram por supabase/migrations, e depois este arquivo é gerado de novo.

create sequence if not exists mercado.login_falhas_id_seq;

create sequence if not exists mercado.precos_id_seq;

create table if not exists mercado.compras (
  id uuid default gen_random_uuid() not null,
  data date default ((now() AT TIME ZONE 'America/Sao_Paulo'::text))::date,
  mercado text,
  total numeric,
  itens jsonb default '[]'::jsonb,
  lista text,
  fonte text default 'app'::text,
  por text,
  lancado_financas boolean default false,
  criado_em timestamp with time zone default now()
);

create table if not exists mercado.itens (
  id uuid not null,
  lista_id uuid,
  nome text not null,
  qtd text default ''::text,
  categoria text default 'out'::text,
  obs text default ''::text,
  comprado boolean default false,
  comprado_em timestamp with time zone,
  comprado_por text,
  preco numeric,
  aprovado boolean default true,
  criado_por text,
  criado_em timestamp with time zone default now(),
  atualizado_em timestamp with time zone default now(),
  apagado boolean default false
);

create table if not exists mercado.listas (
  id uuid default gen_random_uuid() not null,
  nome text not null,
  icone text default ''::text,
  ordem integer default 0,
  padrao boolean default false,
  apagado boolean default false,
  atualizado_em timestamp with time zone default now()
);

create table if not exists mercado.login_falhas (
  id bigint default nextval('mercado.login_falhas_id_seq'::regclass) not null,
  ip text,
  em timestamp with time zone default now()
);

create table if not exists mercado.mercados (
  id uuid default gen_random_uuid() not null,
  nome text not null,
  ordem_cat text[] default '{}'::text[],
  ordem integer default 0,
  apagado boolean default false
);

create table if not exists mercado.meta (
  chave text not null,
  valor text,
  ver bigint default 0
);

create table if not exists mercado.pessoas (
  id uuid default gen_random_uuid() not null,
  nome text not null,
  codigo text not null,
  papel text default 'membro'::text not null,
  ordem integer default 0
);

create table if not exists mercado.precos (
  id bigint default nextval('mercado.precos_id_seq'::regclass) not null,
  chave text not null,
  nome text,
  mercado text,
  preco numeric not null,
  data date default ((now() AT TIME ZONE 'America/Sao_Paulo'::text))::date,
  fonte text default 'app'::text
);

create table if not exists mercado.produtos (
  chave text not null,
  nome text not null,
  categoria text default 'out'::text,
  vezes integer default 0,
  ultima_compra date,
  intervalo integer,
  despensa boolean default false,
  estoque text default 'tem'::text,
  atualizado_em timestamp with time zone default now()
);

alter table mercado.compras add constraint compras_pkey PRIMARY KEY (id);

alter table mercado.itens add constraint itens_pkey PRIMARY KEY (id);

alter table mercado.listas add constraint listas_pkey PRIMARY KEY (id);

alter table mercado.login_falhas add constraint login_falhas_pkey PRIMARY KEY (id);

alter table mercado.mercados add constraint mercados_pkey PRIMARY KEY (id);

alter table mercado.meta add constraint meta_pkey PRIMARY KEY (chave);

alter table mercado.pessoas add constraint pessoas_codigo_key UNIQUE (codigo);

alter table mercado.pessoas add constraint pessoas_pkey PRIMARY KEY (id);

alter table mercado.precos add constraint precos_pkey PRIMARY KEY (id);

alter table mercado.produtos add constraint produtos_pkey PRIMARY KEY (chave);

alter table mercado.itens add constraint itens_lista_id_fkey FOREIGN KEY (lista_id) REFERENCES mercado.listas(id);

CREATE INDEX itens_lista ON mercado.itens USING btree (lista_id) WHERE (NOT apagado);

CREATE INDEX precos_chave ON mercado.precos USING btree (chave, data DESC);

alter table mercado.compras enable row level security;

alter table mercado.itens enable row level security;

alter table mercado.listas enable row level security;

alter table mercado.login_falhas enable row level security;

alter table mercado.mercados enable row level security;

alter table mercado.meta enable row level security;

alter table mercado.pessoas enable row level security;

alter table mercado.precos enable row level security;

alter table mercado.produtos enable row level security;

CREATE OR REPLACE FUNCTION mercado.bump()
 RETURNS bigint
 LANGUAGE sql
 SET search_path TO 'mercado'
AS $function$
  update meta set ver = ver + 1 where chave = 'ver' returning ver; $function$
;
