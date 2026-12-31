// MapMeet — address → coordinates for imported events.
//
// Sources publish addresses, not coordinates, so every venue needs a
// lookup. Three rules shape this file:
//
//   1. ASK WITH THE CITY, CHECK THE ANSWER. Every second town has a вул.
//      Театральна. The importer used to send the street alone and take
//      the first answer: "Театральна пл., 1" in Rivne came back as
//      Moscow, was thrown out for being far away, and the event ended up
//      on the city's centre. Now a search stays inside the city's own
//      boundary and a hit counts only when the house number and the
//      street agree with it.
//
//   2. PRECISION DECIDES WHAT THE APP PROMISES. 'venue' is the building
//      itself, and the card offers directions. 'city' is anything less:
//      the right street when only that is known, else the city's centre.
//      The card then says to go by the address.
//
//   3. ASK RARELY, IN ONE GO. Lookups go to a public Overpass server (a
//      way to query OpenStreetMap) that is open to any project that uses
//      it fairly: https://ovp.dresel.systems/faq.html. So a venue costs
//      one or two small questions, everything that could match comes back
//      at once, and the choice is made here. Venues repeat, one hall for
//      twenty concerts, so each is looked up once and kept in
//      public.geocode_cache; a day brings a handful of new ones.
//      Don't go back to OpenStreetMap's own Nominatim: it doesn't want
//      scheduled jobs, and shut this one out in September 2026. For three
//      months events at new venues went missing without a word. Hence: no
//      answer is never "not found", and it counts as a failure.

import { restGet, restPost } from './db.ts';
import {
  baseHouse,
  isTelling,
  normalizeHouse,
  parseStreets,
  sameKindOfStreet,
  sharedWords,
  stems,
  type Street,
  streetWords,
  tidy,
  venueKind,
  venueNames,
} from './address.ts';

export type Precision = 'venue' | 'city' | 'none';

export type GeoResult = {
  latitude: number;
  longitude: number;
  precision: Exclude<Precision, 'none'>;
} | null;

const OVERPASS = 'https://ovp.dresel.systems/api/interpreter';
const UA = 'EventMapGeocoder/1.0';
const PAUSE_MS = 1100;
const PATIENCE_MS = 22_000;
/** After this many questions in a row without an answer, leave the
 *  service alone until the next run. */
const GIVE_UP_AFTER = 2;
const RETRY_AFTER_DAYS = 14;
const HOME = 'UA';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let lastCallAt = 0;
async function throttle() {
  const wait = lastCallAt + PAUSE_MS - Date.now();
  if (wait > 0) await sleep(wait);
  lastCallAt = Date.now();
}

/** [south, west, north, east], the way Overpass writes it. */
type Box = [number, number, number, number];

type Row = {
  /** How to ask for this very thing again: "rel(421866)". */
  ref: string;
  latitude: number;
  longitude: number;
  name: string;
  /** What is mapped there: "amenity"/"theatre", "highway"/"residential". */
  key: string;
  value: string;
  road: string;
  door: string;
  box: Box;
  /** Whether it's an outline on the map rather than a single point. */
  outlined: boolean;
};

type Element = {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  bounds?: { minlat: number; minlon: number; maxlat: number; maxlon: number };
  tags?: Record<string, string>;
};

/** Things people go to, as opposed to the bus stop named after one. */
const PLACES = [
  'amenity',
  'tourism',
  'leisure',
  'club',
  'historic',
  'office',
  'building',
];

function toRow({ type, id, lat = 0, lon = 0, bounds: b, tags = {} }: Element): Row {
  const box: Box = b ? [b.minlat, b.minlon, b.maxlat, b.maxlon] : [lat, lon, lat, lon];
  const key = [...PLACES, 'highway', 'place'].find((k) => tags[k]) ?? '';
  return {
    ref: `${type === 'relation' ? 'rel' : type}(${id})`,
    latitude: (box[0] + box[2]) / 2,
    longitude: (box[1] + box[3]) / 2,
    name: tags.name ?? '',
    key,
    value: tags[key] ?? '',
    road: tags['addr:street'] ?? tags.name ?? '',
    door: tags['addr:housenumber'] ?? '',
    box,
    outlined: !!b,
  };
}

/** The service didn't answer. Says nothing about the place, so it must
 *  not be remembered as "not found". */
class NoAnswer extends Error {}

let unanswered = 0;
let msLeft = 0;

/** Call once per run: how long all of its lookups may take together. The
 *  function has to answer within 150 seconds, and an event whose venue
 *  has to wait until tomorrow is better than a run that is cut short. */
export function allowLookups(ms: number) {
  msLeft = ms;
  unanswered = 0;
}

/** `what` selects the elements; everything else about the question is the
 *  same each time. */
async function ask(what: string): Promise<Row[]> {
  const host = new URL(OVERPASS).host;
  if (unanswered >= GIVE_UP_AFTER) throw new NoAnswer(`${host} isn't answering`);
  let reason = '';
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt > 0) await sleep(4000);
    await throttle();
    if (msLeft <= 0) throw new NoAnswer('no time left for lookups in this run');
    const startedAt = Date.now();
    try {
      const res = await fetch(OVERPASS, {
        method: 'POST',
        headers: { 'User-Agent': UA, Accept: 'application/json' },
        body: new URLSearchParams({
          data: `[out:json][timeout:20];${what}out tags bb 500;`,
        }),
        signal: AbortSignal.timeout(Math.min(PATIENCE_MS, msLeft)),
      });
      const text = await res.text();
      if (res.ok) {
        const { elements, remark } = JSON.parse(text) as {
          elements: Element[];
          remark?: string;
        };
        // Out of time or memory: still a 200, with whatever it had.
        if (!remark) {
          unanswered = 0;
          return elements.map(toRow);
        }
        reason = remark;
      } else {
        reason = `HTTP ${res.status}: ${text.replace(/<[^>]*>|\s+/g, ' ').trim()}`;
      }
    } catch (e) {
      // Network trouble: same as a bad status, try once more.
      reason = e instanceof Error ? e.message : String(e);
    } finally {
      msLeft -= Date.now() - startedAt;
    }
  }
  unanswered++;
  throw new NoAnswer(`${host} didn't answer (${reason.slice(0, 160)})`);
}

/** One word of a name, in either case. Anything but letters and digits
 *  matches any character: there are three apostrophes in use, and
 *  nothing of the source's can break out of the question. */
function anyCase(text: string): string {
  const [first = '', ...rest] = text.replace(/[^\p{L}\d-]/gu, '.');
  const [lower, upper] = [first.toLowerCase(), first.toUpperCase()];
  return (lower === upper ? first : `[${upper}${lower}]`) + rest.join('');
}

/** `["name"~"[Дд]рам"]["name"~"[Тт]еат"]`: every word, in any order. */
const withWords = (tag: string, words: string[]) =>
  words.map((w) => `["${tag}"~"${anyCase(w)}"]`).join('');

type City = {
  latitude: number;
  longitude: number;
  box: Box;
  /** Keeps what's in the city out of the set `.found`. */
  within: string;
};

const point = ({ latitude, longitude }: Row) => ({ latitude, longitude });

/** Great-circle distance in km (haversine). */
function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const rad = Math.PI / 180;
  const dLat = (bLat - aLat) * rad;
  const dLng = (bLng - aLng) * rad;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(s));
}

const apartKm = (a: Row, b: Row) =>
  distanceKm(a.latitude, a.longitude, b.latitude, b.longitude);

/** Closer than this, two hits are one place mapped twice. */
const NEXT_DOOR_KM = 0.2;

// Cache ---------------------------------------------------------------------

/** Bumped when the lookup changes, so answers from the old way of asking
 *  are left alone and never read again. */
const CACHE = 'v2';

type Cached = { latitude: number | null; longitude: number | null; precision: Precision };

// On top of the table: the same venue shows up many times in one run and
// shouldn't cost even a SELECT.
const memo = new Map<string, Cached>();

/** `stale` answers are worth asking about again, but beat having none. */
async function cacheGet(key: string): Promise<{ hit?: Cached; stale?: Cached }> {
  const known = memo.get(key);
  if (known) return { hit: known };
  const rows = await restGet<Array<Cached & { created_at: string }>>(
    `geocode_cache?query=eq.${encodeURIComponent(key)}&select=latitude,longitude,precision,created_at`,
  );
  const hit = rows?.[0];
  if (!hit) return {};
  const age = (Date.now() - Date.parse(hit.created_at)) / 86_400_000;
  if (hit.precision !== 'venue' && age > RETRY_AFTER_DAYS) return { stale: hit };
  memo.set(key, hit);
  return { hit };
}

async function cachePut(key: string, value: Cached) {
  memo.set(key, value);
  await restPost(
    'geocode_cache?on_conflict=query',
    { query: key, ...value, created_at: new Date().toISOString() },
    { Prefer: 'resolution=merge-duplicates' },
  );
}

// City ----------------------------------------------------------------------

const cities = new Map<string, City | null>();

/** Biggest first: Черкаси is a city, and two villages far from it. */
const SETTLEMENTS = ['city', 'town', 'village', 'hamlet'];
const UKRAINE: Box = [44, 22, 52.5, 40.5];
/** For a village mapped as a point, without its boundary. */
const VILLAGE_M = 4000;

const size = ({ box: [south, west, north, east] }: Row) =>
  (north - south) * (east - west);

/** Asked as a settlement, never as free text: "Дніпро, Україна" is first
 *  of all a river, 400 km upstream from the city. */
async function findCity(name: string, country: string): Promise<City | null> {
  const key = `${country}|${name}`;
  const known = cities.get(key);
  if (known !== undefined) return known;
  // "Рокитне (Рівненська обл.)" — the region tells two towns apart.
  const [, bare = name, region] = /^([^(]+?)\s*(?:\(([^)]*)\))?$/.exec(tidy(name)) ?? [];
  const area = country === HOME ? `(${UKRAINE.join()})` : '';
  const spellings = new Set(["'", '’', 'ʼ'].map((a) => bare.replace(/'/g, a)));
  const named = [...spellings]
    .map((n) => `nwr["name"="${n.replace(/["\\]/g, '')}"]["place"]${area};`)
    .join('');
  const inRegion = region
    ? `->.found;area["name"="${region.replace(/["\\]/g, '').replace(/обл\.?$/iu, 'область')}"]->.r;nwr.found(area.r)`
    : '';
  const rows = (await ask(`(${named})${inRegion};`))
    .filter((r) => SETTLEMENTS.includes(r.value))
    .sort(
      (a, b) =>
        SETTLEMENTS.indexOf(a.value) - SETTLEMENTS.indexOf(b.value) || size(b) - size(a),
    );
  const [row] = rows;
  let city: City | null = null;
  if (row) {
    const [south, west, north, east] = row.box;
    // The point someone put on the main square, not the outline's middle.
    const centre = rows.find(
      (r) =>
        !r.outlined &&
        r.value === row.value &&
        r.latitude >= south &&
        r.latitude <= north &&
        r.longitude >= west &&
        r.longitude <= east,
    );
    const { latitude, longitude } = centre ?? row;
    const reach = row.outlined ? 0 : VILLAGE_M / 111_000;
    city = {
      latitude,
      longitude,
      box: [south - reach, west - reach * 1.6, north + reach, east + reach * 1.6],
      within: row.outlined
        ? `${row.ref};map_to_area->.city;nwr.found(area.city);`
        : `nwr.found(around:${VILLAGE_M},${latitude},${longitude});`,
    };
  }
  cities.set(key, city);
  return city;
}

/** Everything in the city that fits one of the filters. Its box comes
 *  first and the exact boundary last, on the few hits that are left: the
 *  other way round, Kyiv takes a minute. */
async function inCity(city: City, filters: string[]): Promise<Row[]> {
  if (filters.length === 0) return [];
  const box = `(${city.box.map((n) => n.toFixed(5)).join()})`;
  return ask(`(${filters.map((f) => `${f}${box};`).join('')})->.found;${city.within}`);
}

// Venue ---------------------------------------------------------------------

/** 0 for a hit on the street that was asked for, 1 for one on a longer
 *  name that contains it: Kyiv has both Васильківська and Велика
 *  Васильківська. Any other street is no hit. */
function otherStreet(row: Row, street: Street): number {
  const road = streetWords(row.road);
  const wanted = streetWords(street.name);
  if (wanted.length === 0 || !wanted.every((w) => road.includes(w))) return Infinity;
  if (!sameKindOfStreet(row.road, street.name)) return Infinity;
  return road.length === wanted.length ? 0 : 1;
}

/** How a mapped house number answers the one asked for. Slovakia and
 *  Czechia number a house twice: 21 is "1308/21". */
function otherDoor(row: Row, door: string): number {
  if (!row.door) return Infinity;
  const number = normalizeHouse(row.door);
  if (number === door) return 0;
  if (baseHouse(number) === door) return 1;
  return number.split('/').includes(door) ? 2 : Infinity;
}

/** One number can hold a philharmonic, a puppet theatre and a café: the
 *  more the names have in common the better, and a venue of another kind
 *  is worse than a building nobody named. */
function likeness(row: Row, venueName: string, cityName: string): number {
  const [kind, wanted] = [venueKind(row.name), venueKind(venueName)];
  if (kind && wanted && kind !== wanted) return -1;
  return sharedWords(row.name, venueName, cityName);
}

/** The city as asked for and as found. */
type Where = City & { name: string };

/** The street itself and the houses on it with this number, letters and
 *  all: "118", "118А", "1308/118". */
function onStreet({ name, house }: Street): string[] {
  const words = streetWords(name);
  if (words.length === 0) return [];
  const road = withWords('name', words);
  const number = house && `["addr:housenumber"~"(^|/)${baseHouse(house)}([^0-9]|$)"]`;
  return [
    ...(number ? [`nwr${withWords('addr:street', words)}${number}`] : []),
    `way["highway"]${road}`,
    `nwr["place"="square"]${road}`,
  ];
}

function pickHouse(
  rows: Row[],
  street: Street,
  door: string,
  city: Where,
  venueName: string,
): Row | null {
  const hits = rows
    .map((row) => ({
      row,
      street: otherStreet(row, street),
      like: likeness(row, venueName, city.name),
      door: otherDoor(row, door),
    }))
    .filter((h) => h.door < Infinity && h.street < Infinity)
    .sort((a, b) => a.street - b.street || b.like - a.like || a.door - b.door);
  return hits[0]?.row ?? null;
}

/** A venue by its name or kind ("драматичний театр"), with every telling
 *  word of it on the map too. Only when the city has one, or one of them
 *  is at the right number: otherwise the words don't tell which, and a
 *  wrong building is worse than an honest "somewhere in this city". */
function pickNamed(all: Row[], name: string, doors: string[], city: Where): Row | null {
  const words = stems(name, city.name).length;
  const rows = all.filter(
    (r) =>
      PLACES.includes(r.key) &&
      !/^колишн/iu.test(r.name) &&
      sharedWords(r.name, name, city.name) === words,
  );
  const first = rows[0];
  if (first && rows.every((r) => apartKm(first, r) < NEXT_DOOR_KM)) return first;
  return rows.find((r) => doors.some((d) => otherDoor(r, d) === 0)) ?? null;
}

/** A square or a lane is as good as the building; the middle of a long
 *  avenue isn't. */
const SHORT_STREET_KM = 0.4;

/** A street is mapped in pieces, one between every two crossings. */
function pickStreet(rows: Row[], street: Street): { row: Row; short: boolean } | null {
  const fits = rows
    .filter((r) => r.key === 'highway' || r.value === 'square')
    .map((row) => ({ row, other: otherStreet(row, street) }));
  const best = Math.min(...fits.map((f) => f.other));
  if (best === Infinity) return null;
  const pieces = fits.filter((f) => f.other === best).map((f) => f.row);
  const south = Math.min(...pieces.map((p) => p.box[0]));
  const west = Math.min(...pieces.map((p) => p.box[1]));
  const north = Math.max(...pieces.map((p) => p.box[2]));
  const east = Math.max(...pieces.map((p) => p.box[3]));
  const [lat, lng] = [(south + north) / 2, (west + east) / 2];
  const off = (p: Row) => distanceKm(p.latitude, p.longitude, lat, lng);
  return {
    row: pieces.reduce((a, b) => (off(b) < off(a) ? b : a)),
    short: distanceKm(south, west, north, east) <= SHORT_STREET_KM,
  };
}

export type VenueInput = {
  streetAddress: string | null;
  venueName: string;
  city: string | null;
  /** ISO-3166-1 alpha-2. Shows on tour are listed next to local ones, so
   *  this is the event's country, not the source's. */
  country: string;
};

async function locate(input: VenueInput, city: Where): Promise<Cached> {
  const streets = input.streetAddress
    ? parseStreets(input.streetAddress, input.city)
    : [];
  const exact = (row: Row): Cached => ({ ...point(row), precision: 'venue' });

  const kind = venueKind(input.venueName);
  const doors = streets.flatMap((s) => (s.house ? [s.house] : []));
  const mapped = await inCity(city, streets.flatMap(onStreet));

  for (const street of streets) {
    const door =
      street.house && pickHouse(mapped, street, street.house, city, input.venueName);
    if (!door) continue;
    // The address may be the office next door. If the theatre itself is
    // mapped a few steps away, that's where people are going.
    if (kind && door.key !== 'amenity') {
      const near = `${NEXT_DOOR_KM * 1000},${door.latitude},${door.longitude}`;
      const itself = pickNamed(
        await ask(`nwr["amenity"]["name"](around:${near});`),
        kind,
        doors,
        city,
      );
      if (itself) return exact(itself);
    }
    return exact(door);
  }
  const names = [
    ...venueNames(input.venueName).filter((n) => isTelling(n, city.name)),
    ...(kind ? [kind] : []),
  ];
  const namesakes = await inCity(
    city,
    names.map((n) => `nwr${withWords('name', stems(n, city.name))}`),
  );
  for (const name of names) {
    const hit = pickNamed(namesakes, name, doors, city);
    if (hit) return exact(hit);
  }
  // "118-а" isn't mapped, but 118 is: the same corner or courtyard.
  for (const street of streets) {
    const base = street.house && baseHouse(street.house);
    const hit =
      base &&
      base !== street.house &&
      pickHouse(mapped, street, base, city, input.venueName);
    if (hit) return exact(hit);
  }
  for (const street of streets) {
    const hit = pickStreet(mapped, street);
    if (hit) return { ...point(hit.row), precision: hit.short ? 'venue' : 'city' };
  }
  return { latitude: city.latitude, longitude: city.longitude, precision: 'city' };
}

/** The source writes a foreign city in Ukrainian ("Гаага"), but ends the
 *  address the local way: "Prinsestraat 42, 2513 CE Den Haag". Czechs add
 *  the district, "Brno-Město". */
const localTown = (address: string | null) =>
  /(?:^|,)\s*(?:\d[\d\s]*(?:[A-Z]{2}\s)?)?(\p{L}[^,\d]*?)\s*$/u
    .exec(address ?? '')?.[1]
    ?.replace(/-(?:město|střed)$/iu, '') ?? null;

/** Best-effort coordinates for one event's venue: the house, the venue by
 *  name, the house without its letter, the street, then the city. Null
 *  when even the city isn't on the map: the event could be neither shown
 *  nor answered for in Nearby. Throws when the service didn't answer: the
 *  event then waits for tomorrow's run instead of appearing somewhere it
 *  isn't. */
export async function geocodeVenue(input: VenueInput): Promise<GeoResult> {
  if (!input.city) return null;
  const key = [
    CACHE,
    input.country,
    input.city,
    input.streetAddress ?? '',
    input.venueName,
  ]
    .map(tidy)
    .join('|');

  const { hit, stale } = await cacheGet(key);
  let found = hit;
  if (!found) {
    try {
      const town = input.country === HOME ? input.city : localTown(input.streetAddress);
      const city = town ? await findCity(town, input.country) : null;
      const name = tidy((town ?? '').replace(/\([^)]*\)/g, ''));
      found = city
        ? await locate(input, { ...city, name })
        : { latitude: null, longitude: null, precision: 'none' };
      await cachePut(key, found);
    } catch (e) {
      if (!(e instanceof NoAnswer) || !stale) throw e;
      found = stale;
    }
  }
  return found.precision === 'none' || found.latitude == null || found.longitude == null
    ? null
    : {
        latitude: found.latitude,
        longitude: found.longitude,
        precision: found.precision,
      };
}
