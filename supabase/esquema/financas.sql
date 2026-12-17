-- Estrutura do esquema "financas" no banco, gerada com ferramentas/esquema-gerar.sql. Não edite à mão:
-- mudanças no banco entram por supabase/migrations, e depois este arquivo é gerado de novo.

create sequence if not exists financas.log_id_seq;

create sequence if not exists financas.login_falhas_id_seq;

create table if not exists financas.banco (
  conta text not null,
  banco text,
  agencia text,
  numero text,
  atualizado_por text,
  atualizado_em timestamp with time zone default now()
);

create table if not exists financas.contas (
  id uuid default gen_random_uuid() not null,
  nome text not null,
  dia integer,
  dia_txt text,
  valor numeric,
  variavel boolean default false,
  quem text default 'Artur'::text not null,
  forma text default 'pix'::text,
  categoria text default 'Casa'::text,
  pix_chave text,
  pix_tipo text,
  pix_banco text,
  pix_nome text,
  como_pagar text,
  ativo boolean default true,
  ordem integer default 0,
  criado_em timestamp with time zone default now(),
  atualizado_em timestamp with time zone default now()
);

create table if not exists financas.lanc (
  id uuid default gen_random_uuid() not null,
  conta_id uuid,
  mes text not null,
  nome text not null,
  vencimento date,
  valor numeric,
  quem text default 'Artur'::text not null,
  forma text,
  status text default 'aberto'::text not null,
  pago_em date,
  pago_por text,
  valor_pago numeric,
  pago_de text,
  obs text,
  origem text default 'app'::text,
  apagado boolean default false,
  criado_em timestamp with time zone default now(),
  atualizado_em timestamp with time zone default now()
);

create table if not exists financas.log (
  id bigint default nextval('financas.log_id_seq'::regclass) not null,
  em timestamp with time zone default now(),
  por text,
  acao text,
  detalhe jsonb
);

create table if not exists financas.login_falhas (
  id bigint default nextval('financas.login_falhas_id_seq'::regclass) not null,
  ip text,
  em timestamp with time zone default now()
);

create table if not exists financas.meta (
  chave text not null,
  valor text,
  ver bigint default 0
);

create table if not exists financas.mov (
  id uuid default gen_random_uuid() not null,
  data date not null,
  tipo text not null,
  descricao text,
  categoria text default 'Outros'::text,
  valor numeric not null,
  meio text,
  origem text default 'app'::text,
  apagado boolean default false,
  criado_em timestamp with time zone default now()
);

create table if not exists financas.pessoas (
  id uuid default gen_random_uuid() not null,
  nome text not null,
  codigo text not null,
  papel text default 'membro'::text not null,
  quem text not null,
  ordem integer default 0,
  perm jsonb default '{}'::jsonb
);

create table if not exists financas.push (
  id uuid default gen_random_uuid() not null,
  pessoa_id uuid not null,
  endpoint text not null,
  sub jsonb not null,
  aparelho text,
  criado_em timestamp with time zone default now() not null,
  ult_envio timestamp with time zone
);

create table if not exists financas.saldos (
  conta text not null,
  saldo numeric,
  data date,
  fonte text,
  ordem integer default 0,
  dono text default 'Artur'::text,
  pagavel boolean default true,
  atualizado_por text,
  atualizado_em timestamp with time zone default now()
);

alter table financas.banco add constraint banco_pkey PRIMARY KEY (conta);

alter table financas.contas add constraint contas_pkey PRIMARY KEY (id);

alter table financas.lanc add constraint lanc_pkey PRIMARY KEY (id);

alter table financas.log add constraint log_pkey PRIMARY KEY (id);

alter table financas.login_falhas add constraint login_falhas_pkey PRIMARY KEY (id);

alter table financas.meta add constraint meta_pkey PRIMARY KEY (chave);

alter table financas.mov add constraint mov_pkey PRIMARY KEY (id);

alter table financas.mov add constraint mov_tipo_check CHECK ((tipo = ANY (ARRAY['Entrada'::text, 'Saída'::text])));

alter table financas.pessoas add constraint pessoas_codigo_key UNIQUE (codigo);

alter table financas.pessoas add constraint pessoas_pkey PRIMARY KEY (id);

alter table financas.push add constraint push_endpoint_key UNIQUE (endpoint);

alter table financas.push add constraint push_pkey PRIMARY KEY (id);

alter table financas.saldos add constraint saldos_pkey PRIMARY KEY (conta);

alter table financas.lanc add constraint lanc_conta_id_fkey FOREIGN KEY (conta_id) REFERENCES financas.contas(id);

alter table financas.push add constraint push_pessoa_id_fkey FOREIGN KEY (pessoa_id) REFERENCES financas.pessoas(id) ON DELETE CASCADE;

CREATE UNIQUE INDEX lanc_conta_mes ON financas.lanc USING btree (conta_id, mes) WHERE (conta_id IS NOT NULL);

CREATE INDEX lanc_mes ON financas.lanc USING btree (mes) WHERE (NOT apagado);

CREATE INDEX mov_data ON financas.mov USING btree (data) WHERE (NOT apagado);

CREATE INDEX push_pessoa ON financas.push USING btree (pessoa_id);

alter table financas.banco enable row level security;

alter table financas.contas enable row level security;

alter table financas.lanc enable row level security;

alter table financas.log enable row level security;

alter table financas.login_falhas enable row level security;

alter table financas.meta enable row level security;

alter table financas.mov enable row level security;

alter table financas.pessoas enable row level security;

alter table financas.push enable row level security;

alter table financas.saldos enable row level security;

CREATE OR REPLACE FUNCTION financas.auto_cartao()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'financas'
AS $function$
declare
  hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  ids uuid[];
  n integer;
begin
  with up as (
    update lanc l set
      status = 'pago',
      pago_em = l.vencimento,
      pago_por = coalesce(l.quem, 'Artur'),
      valor_pago = l.valor,
      pago_de = coalesce(nullif(l.pago_de, ''), 'Cartão Ourocard'),
      obs = coalesce(nullif(l.obs, ''), 'Marcada sozinha: débito automático no cartão'),
      atualizado_em = now()
    where l.forma = 'cartao' and l.status = 'aberto'
      and coalesce(l.apagado, false) = false
      and l.vencimento is not null and l.vencimento <= hoje
    returning l.id
  ) select array_agg(id) into ids from up;
  n := coalesce(array_length(ids, 1), 0);
  if n > 0 then
    insert into log(por, acao, detalhe)
      values ('Claude', 'auto_cartao', jsonb_build_object('ids', to_jsonb(ids), 'dia', hoje));
    perform bump();
  end if;
  return n;
end $function$
;

CREATE OR REPLACE FUNCTION financas.bump()
 RETURNS bigint
 LANGUAGE sql
 SET search_path TO 'financas'
AS $function$
  update meta set ver = ver + 1 where chave = 'ver' returning ver; $function$
;

select cron.schedule('financas-avisos', '0 11 * * *', 'select net.http_post(url:=''https://axbpgfktzmjtlntdhape.supabase.co/functions/v1/financas'', body:=jsonb_build_object(''acao'',''tarefa_avisos'',''token'',(select valor from financas.meta where chave=''tarefa_token'')), headers:=''{"Content-Type":"application/json"}''::jsonb, timeout_milliseconds:=60000)');

select cron.schedule('financas-cartao-auto', '5 9 * * *', 'select financas.auto_cartao()');

select cron.schedule('financas-resumo', '0 11 * * *', 'select net.http_post(url:=''https://axbpgfktzmjtlntdhape.supabase.co/functions/v1/financas-resumo'', body:=jsonb_build_object(''token'',(select valor from financas.meta where chave=''tarefa_token'')), timeout_milliseconds:=20000)');
