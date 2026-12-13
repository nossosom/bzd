-- Alertas de exceção de cada show (algo fora do normal: alguém não vai, troca de função etc.).
alter table shows add column if not exists alertas jsonb not null default '[]'::jsonb;
comment on column shows.alertas is 'Alertas do show: [{"id","nivel":"aviso"|"critico","texto","quem":[nomes da equipe afetados],"por","em"}]';
