-- Aviso ao admin quando uma ação atrasada é concluída (fica separado do aviso do dia e do resumo da semana).
-- Só acrescenta uma coluna: nenhuma linha existente é apagada ou mudada.
alter table public.push_inscricoes add column if not exists aviso_extra jsonb;
