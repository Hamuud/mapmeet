// MapMeet — karabas.com source (Ukraine).
//
// HOW IT READS THE SITE
//   karabas.com publishes schema.org JSON-LD for every listed event —
//   name, description, image, url, the venue Place and its
//   PostalAddress, and the ticket Offer. We read that instead of
//   scraping CSS selectors: it's the site's own machine-readable
//   metadata, and it doesn't break when they restyle a card.
//
//   THE ONE EXCEPTION IS THE START TIME. The site stores the local time
//   as if it were UTC and converts it once more for `startDate`: a show
//   at 18:00 says "20:00+02:00", and in summer it would say 21:00. The
//   card shows people the right time, so we read it there.
//
//   Listings (/concerts/, /festivals/, /theatres/, /stand-up/) are
//   ordered by start date ascending, so we walk ?page=N until we pass
//   the end of the window and stop.
//
//   PAGES 1 AND 2 DON'T MEET. Page 1 has 20 events and page 2 starts at
//   event 101, also behind the site's own "load more" button. The days
//   in between are asked for one by one: /concerts/02.01.2027-02.01.2027/.
//   Such a page holds that day's first 20; a busier day was already read
//   from page 2 and up on the runs before.
//
// POLITENESS
//   robots.txt (checked 2026-07-17) allows everything except /ajax.php*
//   and asks for Crawl-delay: 1. We only fetch listing pages (never the
//   per-event pages — JSON-LD already has the detail) and sleep 1s
//   between requests.
//
// NOT PUBLISHED BY THE SITE: coordinates. Every event carries a street
// address instead, which is why geocoding (and the venue/city precision
// split) exists a layer up.

import {
  type DateWindow,
  type EventCategory,
  type EventSource,
  type ScrapedEvent,
} from './types.ts';

const BASE = 'https://karabas.com';
const UA =
  'MapMeetBot/1.0 (+https://github.com/Hamuud/mapmeet; community event map; contact via repo)';

/** The site's own taxonomy → our categories. */
const LISTINGS: Array<{ path: string; category: EventCategory }> = [
  { path: '/concerts/', category: 'concert' },
  { path: '/festivals/', category: 'festival' },
  { path: '/theatres/', category: 'theatre' },
  { path: '/stand-up/', category: 'standup' },
];

/** Stop runaway pagination if the site ever reorders results. A week
 *  never needs more than a handful of pages (~100 events each). */
const MAX_PAGES = 12;
/** How many events a listing's first page holds. */
const FIRST_PAGE = 20;
const CRAWL_DELAY_MS = 1000;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// deno-lint-ignore no-explicit-any
type Json = any;

/** Pull every JSON-LD object out of a page, flattening @graph/arrays. */
function extractJsonLd(html: string): Json[] {
  const out: Json[] = [];
  const re = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const raw = (m[1] ?? '').trim();
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw);
      for (const item of Array.isArray(parsed) ? parsed : [parsed]) {
        if (item && Array.isArray(item['@graph'])) out.push(...item['@graph']);
        else out.push(item);
      }
    } catch {
      // A single malformed block must not kill the whole run.
    }
  }
  return out;
}

const EVENT_TYPES = new Set([
  'Event',
  'MusicEvent',
  'Festival',
  'TheaterEvent',
  'ScreeningEvent',
  'ComedyEvent',
  'SportsEvent',
]);

function isEventNode(node: Json): boolean {
  const t = node?.['@type'];
  const types = Array.isArray(t) ? t : [t];
  return types.some((x) => typeof x === 'string' && EVENT_TYPES.has(x));
}

/** Events also appear nested inside the CollectionPage's ItemList. */
function collectEventNodes(nodes: Json[]): Json[] {
  const found: Json[] = [];
  for (const node of nodes) {
    if (isEventNode(node)) found.push(node);
    const list = node?.mainEntity?.itemListElement;
    if (Array.isArray(list)) {
      for (const li of list) {
        const item = li?.item ?? li;
        if (isEventNode(item)) found.push(item);
      }
    }
  }
  // The same event is there twice: in full, and in the ItemList with
  // little more than its name. Either may carry the /index.php/ link, so
  // they are matched by the canonical one, and together they are complete.
  const byId = new Map<string, Json>();
  for (const e of found) {
    const id = e['@id'] ?? e.url;
    if (typeof id !== 'string') continue;
    const key = canonicalUrl(id);
    byId.set(key, { ...byId.get(key), ...e });
  }
  return [...byId.values()];
}

type WallClock = { date: string; time: string };

const MONTHS = [
  'січня',
  'лютого',
  'березня',
  'квітня',
  'травня',
  'червня',
  'липня',
  'серпня',
  'вересня',
  'жовтня',
  'листопада',
  'грудня',
];

/** The site links one event both as /name/ and as /index.php/name/. */
export function canonicalUrl(url: string): string {
  return url.replace('/index.php/', '/');
}

/** The start each card shows, "5 січня 2027, 12:30", by event URL. */
export function shownStarts(html: string): Map<string, WallClock> {
  const starts = new Map<string, WallClock>();
  const cards = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .split('<div class="title-row">')
    .slice(1);
  for (const card of cards) {
    const url = /<a\s[^>]*href="([^"]+)"/.exec(card)?.[1];
    const shown = /class="date-time"([\s\S]*?)<div/
      .exec(card)?.[1]
      ?.replace(/<[^>]*>/g, ' ');
    const m = /(\d{1,2})\s+(\p{L}+)\s+(\d{4}),\s*(\d{1,2}):(\d{2})/u.exec(shown ?? '');
    const month = m ? MONTHS.indexOf(m[2]!.toLowerCase()) + 1 : 0;
    if (!url || !m || !month) continue;
    const two = (n: string | number) => String(n).padStart(2, '0');
    starts.set(canonicalUrl(url), {
      date: `${m[3]}-${two(month)}-${two(m[1]!)}`,
      time: `${two(m[4]!)}:${m[5]}`,
    });
  }
  return starts;
}

/** `startDate` with the site's extra conversion undone: its UTC reading
 *  is the local time. Only for a card whose own time can't be read. */
function undoneStart(iso: unknown): WallClock | null {
  const at = typeof iso === 'string' ? new Date(iso) : null;
  if (!at || Number.isNaN(at.getTime())) return null;
  return { date: at.toISOString().slice(0, 10), time: at.toISOString().slice(11, 16) };
}

/** Every date from `from` to `to`, both included. */
function daysBetween(from: string, to: string): string[] {
  const days: string[] = [];
  for (let at = Date.parse(from); at <= Date.parse(to); at += 86_400_000) {
    days.push(new Date(at).toISOString().slice(0, 10));
  }
  return days;
}

/** One day's page of a listing: /concerts/02.01.2027-02.01.2027/ */
function dayPath(path: string, day: string): string {
  const shown = day.split('-').reverse().join('.');
  return `${path}${shown}-${shown}/`;
}

function firstOf(value: Json): Json {
  return Array.isArray(value) ? value[0] : value;
}

function text(value: Json): string | null {
  if (typeof value === 'string') return value.trim() || null;
  return null;
}

/** The site types some listings semantically (a Festival listed under
 *  /concerts/). Trust that over the page it appeared on, then fall back
 *  to the listing's own category. */
function categoryOf(node: Json, listing: EventCategory): EventCategory {
  const t = node?.['@type'];
  const types = (Array.isArray(t) ? t : [t]).filter(
    (x: unknown): x is string => typeof x === 'string',
  );
  if (types.includes('ComedyEvent')) return 'standup';
  if (types.includes('Festival')) return 'festival';
  if (types.includes('TheaterEvent')) return 'theatre';
  if (types.includes('MusicEvent')) return 'concert';
  return listing;
}

function toScraped(
  node: Json,
  listing: EventCategory,
  starts: Map<string, WallClock>,
): ScrapedEvent | null {
  const link = text(node.url) ?? text(node['@id']);
  const url = link ? canonicalUrl(link) : null;
  const title = text(node.name);
  const when = (url ? starts.get(url) : null) ?? undoneStart(node.startDate);
  if (!url || !title || !when) return null;

  // Cancelled/postponed events shouldn't send anyone to a venue.
  const status = text(node.eventStatus) ?? '';
  if (/Cancelled|Postponed/i.test(status)) return null;

  const place = firstOf(node.location) ?? {};
  const address = firstOf(place.address) ?? {};
  const offer = firstOf(node.offers) ?? {};
  const image = firstOf(node.image);

  return {
    sourceId: url,
    title,
    description: text(node.description) ?? '',
    category: categoryOf(node, listing),
    date: when.date,
    time: when.time,
    venueName: text(place.name) ?? '',
    streetAddress: text(address.streetAddress),
    city: text(address.addressLocality),
    country: text(address.addressCountry) ?? 'UA',
    ticketUrl: canonicalUrl(text(offer.url) ?? url),
    imageUrl: text(image?.url) ?? text(image),
  };
}

async function fetchPage(path: string): Promise<string | null> {
  try {
    const res = await fetch(`${BASE}${path}`, {
      headers: { 'User-Agent': UA, Accept: 'text/html', 'Accept-Language': 'uk' },
      signal: AbortSignal.timeout(20_000),
    });
    return res.ok ? await res.text() : null;
  } catch {
    return null; // One slow page must not cost the rest of the listing.
  }
}

export const karabasSource: EventSource = {
  id: 'karabas',
  country: 'UA',

  async fetchEvents(window: DateWindow, log): Promise<ScrapedEvent[]> {
    const byId = new Map<string, ScrapedEvent>();

    /** Reads one page, keeps what starts in the window, and says which
     *  dates the page covers. Null when there is nothing on it. */
    const read = async (path: string, category: EventCategory) => {
      const html = await fetchPage(path);
      await sleep(CRAWL_DELAY_MS); // robots.txt Crawl-delay: 1
      if (!html) {
        log(`${path}: fetch failed`);
        return null;
      }
      const starts = shownStarts(html);
      const events = collectEventNodes(extractJsonLd(html))
        .map((node) => toScraped(node, category, starts))
        .filter((ev): ev is ScrapedEvent => !!ev);
      // Every card counts here, also the ones we don't import.
      const dates = [...starts.values(), ...events].map((ev) => ev.date).sort();
      if (dates.length === 0) {
        log(`${path}: no events`);
        return null;
      }

      let kept = 0;
      for (const ev of events) {
        if (ev.date < window.from || ev.date > window.to) continue;
        if (byId.has(ev.sourceId)) continue;
        byId.set(ev.sourceId, ev);
        kept++;
      }
      const count = Math.max(starts.size, events.length);
      log(`${path}: ${count} listed, ${kept} new in window`);
      return { count, from: dates[0]!, to: dates.at(-1)! };
    };

    for (const { path, category } of LISTINGS) {
      const first = await read(path, category);
      if (!first || first.to > window.to) continue;

      // Listings are date-ascending: once a page reaches past the
      // window, everything after it is further out still.
      let secondFrom = window.to;
      for (let page = 2; page <= MAX_PAGES; page++) {
        const covered = await read(`${path}?page=${page}`, category);
        if (!covered) break;
        if (page === 2 && covered.from < secondFrom) secondFrom = covered.from;
        if (covered.to > window.to) break;
      }

      if (first.count < FIRST_PAGE) continue; // it all fitted on page 1
      const gapFrom = first.to < window.from ? window.from : first.to;
      for (const day of daysBetween(gapFrom, secondFrom)) {
        await read(dayPath(path, day), category);
      }
    }

    return [...byId.values()];
  },
};
