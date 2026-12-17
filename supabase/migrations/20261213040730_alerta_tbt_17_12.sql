-- Primeiro alerta (pedido do Artur em 13/12/2026): no TBT do Benza de 17/12 o Raul não vai e o Artur faz PA e monitor.
update shows set alertas = coalesce(alertas,'[]'::jsonb) || jsonb_build_array(jsonb_build_object(
  'id','a-tbt-1712','nivel','aviso','texto','O Raul não vai. O Artur faz PA e monitor.',
  'quem',jsonb_build_array('Raul (PA)','Artur Senna'),'por','Artur Senna','em',now()))
where id = '2026-12-17-tbt-do-benza-brasilia-df'
  and not coalesce(alertas,'[]'::jsonb) @> '[{"id":"a-tbt-1712"}]'::jsonb;
