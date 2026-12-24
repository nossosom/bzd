-- Leitura da IA que para no meio (24/12/2026): o Supabase desliga o servidor pelo tempo de parede e a leitura em
-- segundo plano morria calada, ficando "lendo". Agora o trabalho guarda a mensagem que chegou (entrada), quantas
-- vezes já foi tentado (tentativas) e a última batida de ponto da leitura (batida): sem batida há 35 s, a próxima
-- pergunta de andamento retoma a leitura com a mesma mensagem (até 3 vezes); a mensagem também volta para a tela
-- quando dá erro, para mandar de novo com um toque.
alter table public.ia_trabalhos
  add column entrada jsonb,
  add column tentativas integer not null default 1,
  add column batida timestamptz not null default now();
comment on column public.ia_trabalhos.entrada is 'Mensagem enviada à IA (texto, caminhos dos arquivos no armazenamento, nomes, show) para retomar ou reenviar.';
comment on column public.ia_trabalhos.tentativas is 'Quantas vezes a leitura já começou (retoma sozinha até 3).';
comment on column public.ia_trabalhos.batida is 'Última batida de ponto da leitura em andamento (a cada 10 s).';
