-- One show, one event.
--
-- karabas.com sometimes publishes a show under several links: nine for one
-- New Year matinee in Vinnytsia, all with the same hall and minute. Each
-- link is its own source_id, so each became its own event on the map.
--
-- ingest_external_event() now looks for the same show before it inserts.
-- Everything else in it is unchanged from 20260721000000_event_sources.sql.

create or replace function public.ingest_external_event(
  p_source        text,
  p_source_id     text,
  p_title         text,
  p_description   text,
  p_emoji         text,
  p_latitude      double precision,
  p_longitude     double precision,
  p_address       text,
  p_event_date    date,
  p_event_time    time,
  p_tags          text[],
  p_source_url    text,
  p_image_url     text,
  p_geo_precision text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_bot     uuid;
  v_id      uuid;
  v_existed boolean;
  v_body    text;
  v_desc    text;
  v_twin    uuid;
begin
  select bot_profile_id into v_bot
    from public.event_sources where id = p_source and enabled;
  if v_bot is null then
    raise exception 'unknown or disabled event source: %', p_source;
  end if;

  select id into v_id
    from public.events
   where source = p_source and source_id = p_source_id;
  v_existed := v_id is not null;

  -- The same show under another link: same title, place and minute. One
  -- hall can't hold it twice, so the one already here stands for both.
  select id into v_twin
    from public.events
   where source = p_source
     and id is distinct from v_id
     and title = left(p_title, 80)
     and address is not distinct from left(p_address, 200)
     and event_date = p_event_date
     and event_time = p_event_time
   order by created_at, id
   limit 1;

  if v_twin is not null then
    if not v_existed then
      return v_twin;
    end if;
    -- Both are here already: a show was moved onto the other's time.
    -- Only a copy nobody has touched may go.
    delete from public.events e
     where e.id = v_id
       and not exists (select 1 from public.participants p where p.event_id = e.id)
       and not exists (select 1 from public.saved_events s where s.event_id = e.id)
       and not exists (select 1 from public.event_invites i where i.event_id = e.id)
       and not exists (
         select 1 from public.messages m
          where m.event_id = e.id
            and (m.sender_id is not null or m.type <> 'system')
       );
    if found then
      return v_twin;
    end if;
  end if;

  if v_existed then
    update public.events
       set title = left(p_title, 80),
           description = left(p_description, 500),
           emoji = p_emoji,
           latitude = p_latitude,
           longitude = p_longitude,
           address = left(p_address, 200),
           event_date = p_event_date,
           event_time = p_event_time,
           tags = p_tags,
           source_url = p_source_url,
           image_url = p_image_url,
           geo_precision = p_geo_precision
     where id = v_id;
  else
    insert into public.events (
      creator_id, title, description, emoji, latitude, longitude, address,
      event_date, event_time, visibility, tags,
      source, source_id, source_url, image_url, geo_precision
    )
    values (
      v_bot, left(p_title, 80), left(p_description, 500), p_emoji,
      p_latitude, p_longitude, left(p_address, 200),
      p_event_date, p_event_time, 'public', p_tags,
      p_source, p_source_id, p_source_url, p_image_url, p_geo_precision
    )
    returning id into v_id;

    -- Everything about the event, in the chat, from the start.
    -- (Poster image lands here too once media messages are wired up —
    --  events.image_url already carries the URL.)
    v_desc := coalesce(nullif(btrim(p_description), ''), '');
    if char_length(v_desc) > 900 then
      v_desc := left(v_desc, 900) || '…';
    end if;

    v_body := p_emoji || ' ' || p_title
      || case when p_address is not null and btrim(p_address) <> ''
              then E'\n📍 ' || p_address else '' end
      || E'\n🗓 ' || to_char(p_event_date, 'DD.MM.YYYY') || ' · ' || to_char(p_event_time, 'HH24:MI')
      || case when v_desc <> '' then E'\n\n' || v_desc else '' end
      || case when p_source_url is not null and btrim(p_source_url) <> ''
              then E'\n\n🎟 ' || p_source_url else '' end;

    insert into public.messages (event_id, sender_id, type, text)
    values (v_id, null, 'system', left(v_body, 2000));
  end if;

  return v_id;
end;
$$;
