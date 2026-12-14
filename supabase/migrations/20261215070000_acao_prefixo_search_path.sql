-- Teste geral: fixa o search_path da função do número da ação (aviso de segurança do Supabase)
alter function public.acao_prefixo(text) set search_path = public, pg_temp;
