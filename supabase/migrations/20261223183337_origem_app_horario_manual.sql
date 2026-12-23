-- Regra do Artur (23/12/2026): quem manda nos shows é a Mídia Sonora, com duas exceções:
--  * show criado pelo app (origem = 'app'): a Mídia Sonora não mexe nem apaga;
--  * horário (início/fim) mudado por alguém no app (horario_manual): a sincronização não sobrescreve.
alter table public.shows add column if not exists origem text;
alter table public.shows add column if not exists horario_manual boolean not null default false;

-- shows já criados por alguém no app (histórico "criado" de uma pessoa)
update public.shows s set origem = 'app'
where s.origem is null and exists (select 1 from public.show_hist h where h.show_id = s.id and h.campo = 'criado' and h.quem not in ('Agenda Google', 'Sync Google'));

-- shows futuros com início/fim já mudados pelo Artur no app
update public.shows s set horario_manual = true
where s.data >= current_date and exists (select 1 from public.show_hist h where h.show_id = s.id and h.campo in ('inicio', 'fim') and h.quem = 'Artur Senna');
