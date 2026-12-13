-- Contatos do evento: cada função passa a guardar uma lista de ids ({"produtor":[12,34]}).
update shows s set contatos_evento = coalesce((
  select jsonb_object_agg(e.key, case when jsonb_typeof(e.value)='array' then e.value else jsonb_build_array(e.value) end)
  from jsonb_each(s.contatos_evento) e
  where e.value <> 'null'::jsonb and e.value <> '""'::jsonb and e.value <> '[]'::jsonb
), '{}'::jsonb)
where s.contatos_evento is not null and jsonb_typeof(s.contatos_evento)='object' and s.contatos_evento <> '{}'::jsonb;
comment on column shows.contatos_evento is 'Contatos do evento por função: {"produtor":[id_contato, ...], ...} (vários por função)';
