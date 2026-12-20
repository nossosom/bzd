-- Versão mínima do app para gravar no show (20/12/2026): cópia guardada no celular de antes desta publicação
-- não grava (Confra Sabin: a montagem caiu no início do show por uma cópia antiga) e a tela se atualiza sozinha.
insert into public.bzd_config (chave, valor) values ('app_min', '202612201223')
on conflict (chave) do update set valor = excluded.valor;
