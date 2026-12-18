-- Card sem informação errada (avaliação, item 3).
-- 1) Horários de bastidor num campo próprio do show (chegada, montagem, passagem, abertura), em HH:MM.
--    Antes viviam soltos no texto de info ("Montagem às 18h30") e cada tela lia de um jeito.
alter table public.shows add column if not exists horarios jsonb not null default '{}'::jsonb;
comment on column public.shows.horarios is 'Horários de bastidor do show em HH:MM: {chegada, montagem, passagem, abertura}. O servidor normaliza ao gravar (_shared/horarios.ts).';

-- 2) Checklist e pendências passam a gravar a data com o ano (dd/mm/aaaa hh:mm).
--    As marcações antigas são todas de novembro e dezembro de 2026.
update public.marcacoes set quando = substr(quando,1,5) || '/2026' || substr(quando,6)
 where quando ~ '^\d{2}/\d{2} \d{2}:\d{2}$';
update public.pendencias set quando = substr(quando,1,5) || '/2026' || substr(quando,6)
 where quando ~ '^\d{2}/\d{2} \d{2}:\d{2}$';
update public.pendencias set resolvido_em = substr(resolvido_em,1,5) || '/2026' || substr(resolvido_em,6)
 where resolvido_em ~ '^\d{2}/\d{2} \d{2}:\d{2}$';
