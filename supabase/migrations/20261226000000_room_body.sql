-- Shared classrooms: which anatomical body (female or male) everyone in the room sees.
-- Adds one allowed field, 'variant', to update_room_state. Replaces the function only: no table, row or
-- policy changes. Rooms without the field show the male body, as before.

create or replace function public.update_room_state(p_room uuid, p_version integer, p_patch jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_state public.room_state;
  v_key text;
begin
  if not public._can_control(p_room) then perform public._fail('only the presenter or host can change the view'); end if;
  if jsonb_typeof(p_patch) <> 'object' or pg_column_size(p_patch) > 8192 then perform public._fail('bad change'); end if;
  for v_key in select jsonb_object_keys(p_patch) loop
    if v_key not in ('selected', 'focus', 'highlight', 'hidden', 'isolated', 'layer', 'activity', 'presenting', 'annotations', 'variant') then
      perform public._fail('unknown field ' || v_key);
    end if;
  end loop;
  if p_patch ? 'variant' and p_patch ->> 'variant' not in ('male', 'female') then perform public._fail('unknown body'); end if;
  if p_patch ? 'annotations' and (jsonb_typeof(p_patch -> 'annotations') <> 'array' or jsonb_array_length(p_patch -> 'annotations') > 20) then
    perform public._fail('up to 20 annotations');
  end if;
  select * into v_state from public.room_state s where s.room_id = p_room for update;
  if v_state.version <> p_version then perform public._fail('stale'); end if;
  update public.room_state s set state = s.state || p_patch, version = s.version + 1, updated_at = now(), updated_by = auth.uid()
  where s.room_id = p_room;
  -- What the recap needs: structures shown, activities started, annotations added.
  if p_patch ? 'selected' and p_patch ->> 'selected' is not null then perform public._log(p_room, 'shown', jsonb_build_object('structure', p_patch ->> 'selected')); end if;
  if p_patch ? 'focus' and jsonb_typeof(p_patch -> 'focus') = 'object' then perform public._log(p_room, 'focused', jsonb_build_object('structures', p_patch -> 'focus' -> 'ids')); end if;
  if p_patch ? 'activity' and jsonb_typeof(p_patch -> 'activity') = 'object' then perform public._log(p_room, 'activity', p_patch -> 'activity'); end if;
  if p_patch ? 'annotations' and jsonb_array_length(p_patch -> 'annotations') > jsonb_array_length(coalesce(v_state.state -> 'annotations', '[]'::jsonb)) then
    perform public._log(p_room, 'annotated', p_patch -> 'annotations' -> -1);
  end if;
  return v_state.version + 1;
end $$;
