-- Deployment migration. The nil UUID identifies a system publication.
do $$
declare
  current_menu jsonb := softyen.menu_snapshot();
  updated jsonb;
begin
  select jsonb_agg(case when variant is null then item else
    jsonb_set(item, '{name}', to_jsonb(replace(item->>'name','Cup / Cone',variant)))
    end order by pos, seq)
  into updated
  from jsonb_array_elements(current_menu->'entries') with ordinality as items(item,pos)
  left join (values ('Cup',1),('Cone',2)) as options(variant,seq)
    on item->>'groupId'='softy' and item->>'name' in (
      'Vanilla Cup / Cone','Chocolate Cup / Cone','Choco Vanilla Cup / Cone',
      'Vanilla Dip Cup / Cone','Choco Vanilla Dip Cup / Cone','Chocochoco Dip Cup / Cone');
  if jsonb_array_length(updated) - jsonb_array_length(current_menu->'entries') is distinct from 6 then
    raise exception 'Expected six combined softy items. Review the current menu.';
  end if;
  insert into softyen.menu_versions(revision, entries, published_by)
  values ((current_menu->>'revision')::integer + 1, updated, '00000000-0000-0000-0000-000000000000');
end $$;
