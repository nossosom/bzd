-- Mídia social do Benzadeus dentro do app BZD: números das redes, calendário de posts ligado aos shows,
-- ideias, acervo e relatório. Acesso pela área de permissão "midia" (0 sem, 1 ver e aprovar, 2 ver e editar).
-- Tudo com RLS ligado e sem policies: só a função bzd (service role) lê e grava. Nada aqui publica nas redes.

create table if not exists public.midia_leituras (
  id bigserial primary key,
  lido_em date not null default current_date,
  rede text not null,                 -- spotify, youtube, tiktok, instagram, facebook
  valor bigint,                       -- número principal (ouvintes, inscritos, seguidores)
  rotulo text,                        -- o que o número é ("ouvintes mensais")
  detalhe text,                       -- linha curta extra ("88.080 seguidores")
  dados jsonb not null default '{}'::jsonb,  -- listas (vídeos mais vistos, cidades, músicas)
  fonte text,                         -- "público", "print", "à mão"
  autor text,
  criado_em timestamptz not null default now()
);
create index if not exists midia_leituras_rede_idx on public.midia_leituras (rede, lido_em desc);
alter table public.midia_leituras enable row level security;

create table if not exists public.midia_shows (
  show_id text primary key,
  publico boolean not null,
  atualizado_por text,
  atualizado_em timestamptz not null default now()
);
alter table public.midia_shows enable row level security;

create table if not exists public.midia_posts (
  id bigserial primary key,
  show_id text,                       -- post do pacote de um show (ou de uma ideia ligada a show)
  tipo text,                          -- anuncio, contagem, aovivo, agradecimento, reel; null = post avulso
  data date not null,
  titulo text not null,
  descricao text,
  rede text,
  status smallint not null default 0, -- 0 A fazer, 1 Gravado, 2 Editado, 3 Aprovado, 4 Publicado
  ideia_id bigint,
  criado_por text,
  atualizado_por text,
  atualizado_em timestamptz not null default now()
);
create unique index if not exists midia_posts_show_tipo_uq on public.midia_posts (show_id, tipo) where show_id is not null and tipo is not null;
create index if not exists midia_posts_data_idx on public.midia_posts (data);
alter table public.midia_posts enable row level security;

create table if not exists public.midia_ideias (
  id bigserial primary key,
  titulo text not null,
  texto text,
  base text,
  status text not null default 'nova', -- nova, calendario, descartada
  criado_por text,
  criado_em timestamptz not null default now()
);
alter table public.midia_ideias enable row level security;

create table if not exists public.midia_acervo (
  id bigserial primary key,
  titulo text not null,
  tipo text,                          -- Ao vivo, Clipe, DVD, Álbum, Bruto, Bastidor
  detalhe text,
  show_id text,
  data date,
  link text,
  quem text,                          -- quem filmou
  criado_por text,
  criado_em timestamptz not null default now()
);
alter table public.midia_acervo enable row level security;

-- Números públicos lidos em 13/12/2026 (Spotify, YouTube, TikTok). Instagram e Facebook pedem a conta ligada.
insert into public.midia_leituras (lido_em, rede, valor, rotulo, detalhe, dados, fonte, autor)
select * from (values
 ('2026-12-13'::date, 'spotify', 2135395::bigint, 'ouvintes mensais', '88.080 seguidores',
  '{"seguidores":88080,"cidades":[["São Paulo",395922],["Rio de Janeiro",259008],["Porto Alegre",108363],["Belo Horizonte",102200],["Campinas",96401]],"musicas":[["Perdas e Danos (Ao Vivo)",27130604,"com Sorriso Maroto e Ferrugem",1],["Erro Calculado (Ao Vivo)",13865826,"com Mari Fernandez",1],["Um Amor Gigante / Faz Falta (Ao Vivo)",8848278,"",0],["Amar Se Aprende Amando",3577113,"com Ivete Sangalo",1],["Limite (Ao Vivo)",1934307,"",0]]}'::jsonb,
  'público', 'Modelo de 13/12'),
 ('2026-12-13'::date, 'youtube', 127000::bigint, 'inscritos', '263 vídeos',
  '{"videos":[["Erro Calculado (Clipe)",10000000,"com Mari Fernandez",1],["Quem Será / Para Tudo / 1 Metro e 65",7844363,"Ao Vivo em Itacimirim, com Farias",1],["Love Friend",3000000,"com Suel",1],["Amar se Aprende Amando",2100000,"BenzaElas, com Ivete Sangalo",1],["Engajamento",1600000,"com J. Eskine",1],["Ainda Gosto de Você / Coração Deserto",1300000,"Ao Vivo em Itacimirim",0],["Era uma Vez",586000,"",0],["Assume",73000,"",0]]}'::jsonb,
  'público', 'Modelo de 13/12'),
 ('2026-12-13'::date, 'tiktok', 74700::bigint, 'seguidores', '461,5 mil curtidas', '{"curtidas":461500}'::jsonb, 'público', 'Modelo de 13/12')
) v(lido_em, rede, valor, rotulo, detalhe, dados, fonte, autor)
where not exists (select 1 from public.midia_leituras);

insert into public.midia_ideias (titulo, texto, base, criado_por)
select * from (values
 ('Cortes verticais de Itacimirim','O vídeo com Farias fez 7,8 milhões no YouTube em 1 mês. Três cortes de 30 segundos para TikTok e Reels levam esse público para onde o Benza ainda é pequeno.','YouTube 7,8 mi · TikTok 74,7 mil','Modelo de 13/12'),
 ('Perdas e Danos no TikTok','A música teve 740 mil plays em 7 dias. Um vídeo da banda cantando o refrão no camarim convida dueto e reaproveita o pico.','Viberate · Spotify 27,1 mi','Modelo de 13/12'),
 ('Série BenzaElas','Um post por participação (Ivete, Marvvila, Lary, Amanda Amado, Mandda e Ayla), marcando cada cantora para chegar ao público dela.','YouTube: Ivete 2,1 mi','Modelo de 13/12'),
 ('Tbt do Benza na quarta, 17/12','Repostar um vídeo antigo do acervo no próprio dia do Tbt, com a chamada para o show.','Agenda do app BZD','Modelo de 13/12'),
 ('Virada em Salvador','Contagem a partir de 26/12 e bastidores da viagem até o Festival da Virada em 2/1.','Agenda do app BZD','Modelo de 13/12'),
 ('Kit do contratante','SP e Rio somam 655 mil ouvintes mensais e têm poucos shows na agenda. Uma página com esses números ajuda a vender datas lá.','Spotify por cidade','Modelo de 13/12')
) v(titulo, texto, base, criado_por)
where not exists (select 1 from public.midia_ideias);

insert into public.midia_acervo (titulo, tipo, detalhe, criado_por)
select * from (values
 ('Ao Vivo em Itacimirim Vol. 1','DVD','Gravação completa · 1,3 mi','Modelo de 13/12'),
 ('Quem Será / Para Tudo','Ao vivo','com Farias · 7,8 mi','Modelo de 13/12'),
 ('BenzaElas','DVD','Ivete, Marvvila, Lary, Amanda, Mandda, Ayla','Modelo de 13/12'),
 ('Erro Calculado','Clipe','Clipe com Mari Fernandez · 10 mi','Modelo de 13/12'),
 ('Na Rota do Benza no Pelô Vol. 2','Álbum','Álbum de 2026','Modelo de 13/12'),
 ('Love Friend','Clipe','com Suel · 3 mi','Modelo de 13/12'),
 ('Chama o Bombeiro','Clipe','com Escandurras · 366 mil','Modelo de 13/12'),
 ('Enxuga o Rosto','Ao vivo','com Ayla · 24 mil','Modelo de 13/12')
) v(titulo, tipo, detalhe, criado_por)
where not exists (select 1 from public.midia_acervo);

-- Perfis: Videomaker novo (o mesmo acesso da Equipe técnica + Mídia para editar); Artistas (os capas) passam a ver a Mídia.
insert into public.perfis (chave, nome, perm, setores, ordem)
select 'videomaker', 'Videomaker', (p.perm || '{"midia":2}'::jsonb), p.setores, 6
from public.perfis p where p.chave = 'tecnica'
on conflict (chave) do nothing;
update public.perfis set perm = perm || '{"midia":1}'::jsonb where chave = 'artistas' and not (perm ? 'midia');
update public.equipe set perfil = 'videomaker' where id = 16 and perfil = 'tecnica' and nome ilike 'Edirlei%';
