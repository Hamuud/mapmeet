# Event ingest — deploy runbook

Pulls concerts / festivals / theatre from partner ticketing sites once a
day and drops them on the map as ordinary MapMeet events (own marker,
own group chat, joinable). First source: **karabas.com** (Ukraine).

## 0. Prerequisites

Apply `supabase/migrations/20260721000000_event_sources.sql` and the later
migrations that touch it (the newest is
`20261231000000_external_event_twins.sql`). The first adds the
`source*` columns on `events`, the `event_sources` registry (with the
karabas row + its bot profile), `geocode_cache`, and the
`ingest_external_event` / `purge_past_external_events` functions.

Nothing imports until this runs — the function returns a 400 saying so.

## 1. Set the shared secret

The function is deployed `--no-verify-jwt` so `pg_cron` can call it, which
makes this header the only gate in front of a crawl run. Pick any long
random string:

```
supabase secrets set INGEST_SECRET="$(openssl rand -hex 32)"
```

(If `INGEST_SECRET` is unset the gate is skipped — fine locally, not in
production.)

## 2. Deploy

```
supabase functions deploy ingest-events --no-verify-jwt
```

`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are injected automatically.

## 3. Try it before scheduling it

`dryRun` fetches + geocodes and reports what *would* land, writing nothing
except the geocode cache:

```
curl -X POST "https://<project-ref>.functions.supabase.co/ingest-events" \
  -H "x-ingest-secret: $INGEST_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"dryRun": true}'
```

The response is a per-source summary — `listed`, `pinned` (exact venue →
directions on its card), `cityOnly` (only the street or the city known),
`skippedNoGeo`, `failed`. Drop `dryRun` to actually import.

Other options: `{"days": 14}` widens the window (default 7, max 31),
`{"source": "karabas"}` runs one source.

**A full run takes about a minute.** Every venue's place is kept in
`geocode_cache`, so only new venues cost a lookup (2–10 seconds each). A run
spends at most 45 seconds on them, because the function has to answer within
150. Events whose venue didn't get its turn count as `failed`, and the next
day's run places them.

**Look at `failed` and `errors` when events seem to be missing.** They say
which service didn't answer and why.

## 4. Schedule it — every day

Run once in the SQL editor, substituting your project ref + secret:

```sql
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'mapmeet-ingest-daily',
  '25 3 * * *', -- UTC: early morning in Ukraine, summer and winter
  $$
  select net.http_post(
    url     := 'https://<project-ref>.functions.supabase.co/ingest-events',
    headers := jsonb_build_object(
                 'Content-Type', 'application/json',
                 'x-ingest-secret', '<INGEST_SECRET>'
               ),
    body    := '{}'::jsonb,
    timeout_milliseconds := 600000
  );
  $$
);
```

Check on it: `select * from cron.job;` /
`select * from cron.job_run_details order by start_time desc limit 5;` /
`select id, last_run_at, last_run_count from public.event_sources;`

To pause a source without redeploying:
`update public.event_sources set enabled = false where id = 'karabas';`

## What lands in the app

- **Marker emoji** — concert 🎤, festival 🎫, theatre 🎭.
- **Tags** — category + city (`концерт`, `львів`), so the existing tag
  search finds "concerts in Lviv" with no extra work.
- **Chat** — on first import the event's chat gets a system message with
  the title, venue, date/time, description and ticket link. Anyone who
  joins sees it as the first message. (`events.image_url` already holds
  the poster for when media messages are wired up; the peek renders it
  today.)
- **Only a week ahead** — the window is today → +7 days.
- **Only what's on screen** — the app never loads a whole country. The
  map fetches imported events for the visible bounds (debounced), and
  Events → Nearby fetches the box around your radius. Joined events are
  always kept, wherever the map is pointing.

## One show, one event

`ingest_external_event` recognises an event by its link, without the
`/index.php/` some links carry. A show that is on sale under several links
is recognised by title, address, date and time, and stays one event. If an
event moves onto its own twin, the copy goes only when nobody has joined it,
saved it, been invited to it or written in its chat.

## Where an event lands on the map

Sources publish addresses, not coordinates, so every venue is looked up in
OpenStreetMap (`address.ts` reads the address, `geocode.ts` looks it up):

| tried in this order                            | `geo_precision` | card            |
| ---------------------------------------------- | --------------- | --------------- |
| house number + street, inside the city         | `venue`         | Directions      |
| the venue's name, if the city has just one     | `venue`         | Directions      |
| the street, when it's a square or a short lane | `venue`         | Directions      |
| the street, when it's long                     | `city`          | See venue above |
| the city's centre                              | `city`          | See venue above |
| not even the city                              | the event is skipped |            |
| the service didn't answer                      | it waits for the next run |       |

Every search stays inside the city's own boundary, and a hit counts only if
its street and house number match. Street names repeat all over the
country: asked without the city, "Театральна пл., 1" in Rivne is Moscow.

Results are kept in `geocode_cache`, one row per venue, under a key that
starts with `v2|`. Older rows come from the previous way of asking and are
no longer read. Anything less than `venue` is looked up again after 14
days. To place a venue by hand, set the row's coordinates and
`precision = 'venue'`; the next daily run moves its events.

**Which service answers.** A public Overpass server,
<https://ovp.dresel.systems> (rules: `/faq.html`). It needs no key and
allows commercial use, as long as the use is fair: small areas, answers
kept, nothing asked twice. It is run by one person and promises no
availability. If it goes away, new venues stop being placed (`failed` goes
up) while known ones carry on. Any other Overpass server works by changing
`OVERPASS` in `geocode.ts`.

Tried and ruled out: OpenStreetMap's own Nominatim forbids scheduled jobs and
blocked this one in September 2026; Photon (photon.komoot.io) doesn't accept
connections from where Supabase runs functions.

The data is © OpenStreetMap contributors, under the ODbL.

## Adding another country

1. Write `sources/<site>.ts` exporting an `EventSource` (see
   `karabas.ts`; check the site's robots.txt first and honour its
   crawl-delay).
2. Add it to `sources/registry.ts`.
3. Register it in the DB — the karabas block in the migration is the
   template:
   ```sql
   do $$
   declare v_bot uuid;
   begin
     v_bot := public.ensure_source_bot('<id>', '<Display Name>', '<username>');
     insert into public.event_sources (id, display_name, country, website, bot_profile_id)
     values ('<id>', '<Display Name>', '<CC>', 'https://…', v_bot)
     on conflict (id) do update set bot_profile_id = excluded.bot_profile_id;
   end$$;
   ```

Nothing else changes: the RPC, cron, client and UI are source-agnostic.

## Notes on karabas.com

- `robots.txt` (checked 2026-07-17) allows everything except `/ajax.php*`
  and asks for `Crawl-delay: 1`, which the source honours. Re-check it
  before widening what's fetched.
- We read the site's own schema.org JSON-LD (the metadata it publishes
  for search engines) rather than scraping CSS selectors: it carries
  name, description, poster, ticket URL and the venue's postal address, and
  it survives restyling. Only listing pages are fetched, never the
  per-event pages: about 20 requests a day.
- **Start times come from the visible card**, "5 січня 2027, 12:30". The
  metadata's `startDate` is two hours late in winter and three in summer,
  because the site converts its local time to local time once more.
- **Every event is in the metadata twice**, in full and as a bare list
  entry, and either may use the `/index.php/` link. They are merged.
- **Page 1 holds 20 events and page 2 starts at the 101st.** The ones in
  between are on no page, so the days they fall on are read from the
  site's one-day pages (`/concerts/02.01.2027-02.01.2027/`). Those hold 20
  events too, so on a very busy day a few can still be missed.
- Children's shows (`ChildrensEvent`) are not imported.
- Cancelled events (`eventStatus: EventCancelled`) are not imported. One
  that is cancelled after it was imported stays until its date has passed.
