-- PROPOSED, NOT APPLIED. Waits for the owner's decision.
--
-- An invitation stops working 24 hours after it was made, whenever the
-- event is. Invite a friend on Monday to something on Saturday, and by
-- Wednesday the button in their chat says "Invite expired".
--
-- This keeps an invitation good until the day after the event starts (the
-- extra day covers time zones, which events don't store) and never for
-- less than 24 hours. The app's "works for 24 hours" wording for event
-- links has to change with it: share.hint, share.copied, invite.footerEvent
-- and invite.expiredEventHint. Group links keep their 24 hours.

create or replace function public.create_event_invite(p_event_id uuid)
returns text
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_token      text;
  v_visibility text;
  v_date       date;
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  select visibility, event_date into v_visibility, v_date
    from public.events where id = p_event_id;
  if v_visibility is null then
    raise exception 'event not found' using errcode = '42704';
  end if;

  if v_visibility = 'private' and not (
    exists (select 1 from public.events where id = p_event_id and creator_id = auth.uid())
    or exists (select 1 from public.participants
                where event_id = p_event_id and user_id = auth.uid())
  ) then
    raise exception 'must be host or participant to share a private event'
      using errcode = '42501';
  end if;

  for i in 1..5 loop
    v_token := public.generate_invite_token();
    exit when not exists (select 1 from public.event_invites where token = v_token);
  end loop;
  insert into public.event_invites (token, event_id, inviter_id, expires_at)
  values (
    v_token,
    p_event_id,
    auth.uid(),
    greatest(now() + interval '24 hours', (v_date + 2)::timestamptz)
  );
  return v_token;
end;
$function$;
