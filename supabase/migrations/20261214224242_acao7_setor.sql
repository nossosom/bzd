-- Ação 7 (Cobrar o fornecedor do LED): o responsável passou a ser Pedro (Luz), da técnica; a ação vai para o setor Técnica
update acoes set setor = 'Técnica', atualizado_em = now(), atualizado_por = 'Artur Senna'
 where id = 7 and setor = 'Produção' and responsavel_id = 4;
insert into acao_evolucao (acao_id, autor, status_de, status_para, texto, fotos)
select 7, 'Artur Senna', status, status, 'Passou de Produção para Técnica, o setor de Pedro (Luz)', '{}'
  from acoes where id = 7 and setor = 'Técnica'
   and not exists (select 1 from acao_evolucao where acao_id = 7 and texto like 'Passou de Produção para Técnica%');
