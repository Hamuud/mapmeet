// MapMeet — address → coordinates for imported events.
//
// Sources publish addresses, not coordinates, so every venue needs a
// lookup. Three rules shape this file:
//
//   1. ASK WITH THE CITY, CHECK THE ANSWER. Every second town has a вул.
//      Театральна. The importer used to send the street alone and take
//      the first answer: "Театральна пл., 1" in Rivne came back as
//      Moscow, was thrown out for being far away, and the event ended up
//      on the city's centre. Now a search stays inside the city and a hit
//      counts only when the house number and the street agree with it.
//
//   2. PRECISION DECIDES WHAT THE APP PROMISES. 'venue' is the building
//      itself, and the card offers directions. 'city' is anything less:
//      the right street when only that is known, else the city's centre.
//      The card then says to go by the address.
//
//   3. BE CHEAP AND POLITE. Nominatim allows about one request a second.
//      Venues repeat (one hall, twenty concerts), so each is looked up
//      once and kept in public.geocode_cache. A request that failed is
//      never stored as "not found", and a poor answer is retried after
//      two weeks, since the map keeps improving.

import { restGet, restPost } from './db.ts';
import {
  baseHouse,
  normalizeHouse,
  parseStreets,
  sharedWords,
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

const NOMINATIM = 'https://nominatim.openstreetmap.org/search';
const UA =
  'MapMeetBot/1.0 (+https://github.com/Hamuud/mapmeet; community event map; contact via repo)';
const RATE_LIMIT_MS = 1100; // Nominatim: max ~1 req/s
const RETRY_AFTER_DAYS = 14;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let lastCallAt = 0;
async function throttle() {
  const wait = lastCallAt + RATE_LIMIT_MS - Date.now();
  if (wait > 0) await sleep(wait);
  lastCallAt = Date.now();
}

type Row = {
  name?: string;
  lat: string;
  lon: string;
  category?: string;
  type?: string;
  addresstype?: string;
  /** [south, north, west, east] */
  boundingbox?: string[];
  address?: Record<string, string | undefined>;
};

/** The service didn't answer. Says nothing about the place, so it must
 *  not be remembered as "not found". */
class NoAnswer extends Error {}

async function ask(params: Record<string, string>): Promise<Row[]> {
  const url = `${NOMINATIM}?${new URLSearchParams({
    format: 'jsonv2',
    addressdetails: '1',
    limit: '10',
    ...params,
  })}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt > 0) await sleep(4000);
    await throttle();
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': UA,
          Accept: 'application/json',
          'Accept-Language': 'uk',
        },
      });
      if (res.ok) return (await res.json()) as Row[];
    } catch {
      // Network trouble: same as a bad status, try once more.
    }
  }
  throw new NoAnswer(url);
}

type Box = { south: number; north: number; west: number; east: number };
type City = { latitude: number; longitude: number; box: Box };

const point = (row: Row) => ({ latitude: Number(row.lat), longitude: Number(row.lon) });

function boxOf(row: Row): Box | null {
  const [south, north, west, east] = (row.boundingbox ?? []).map(Number);
  return [south, north, west, east].every((n) => Number.isFinite(n))
    ? { south: south!, north: north!, west: west!, east: east! }
    : null;
}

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
  distanceKm(Number(a.lat), Number(a.lon), Number(b.lat), Number(b.lon));

/** Closer than this, two hits are one place mapped twice. */
const NEXT_DOOR_KM = 0.2;

/** Suburban venues are listed under the city, up to about this far. */
const SUBURBS_KM = 25;

function around(city: City): Box {
  const dLat = SUBURBS_KM / 111;
  const dLng = dLat / Math.cos((city.latitude * Math.PI) / 180);
  return {
    south: city.latitude - dLat,
    north: city.latitude + dLat,
    west: city.longitude - dLng,
    east: city.longitude + dLng,
  };
}

const within = (box: Box) => ({
  viewbox: `${box.west},${box.north},${box.east},${box.south}`,
  bounded: '1',
});

// Cache ---------------------------------------------------------------------

/** Bumped when the lookup changes, so answers from the old way of asking
 *  are left alone and never read again. */
const CACHE = 'v2';

type Cached = { latitude: number | null; longitude: number | null; precision: Precision };

// On top of the table: the same venue shows up many times in one run and
// shouldn't cost even a SELECT.
const memo = new Map<string, Cached>();

async function cacheGet(key: string): Promise<Cached | undefined> {
  const known = memo.get(key);
  if (known) return known;
  const rows = await restGet<Array<Cached & { created_at: string }>>(
    `geocode_cache?query=eq.${encodeURIComponent(key)}&select=latitude,longitude,precision,created_at`,
  );
  const hit = rows?.[0];
  if (!hit) return undefined;
  const age = (Date.now() - Date.parse(hit.created_at)) / 86_400_000;
  if (hit.precision !== 'venue' && age > RETRY_AFTER_DAYS) return undefined;
  memo.set(key, hit);
  return hit;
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

const SETTLEMENTS = new Set([
  'city',
  'town',
  'village',
  'hamlet',
  'municipality',
  'borough',
]);

const cities = new Map<string, City | null>();

/** Asked as a city, never as free text: "Дніпро, Україна" is first of
 *  all a river, 400 km upstream from the city. */
async function findCity(name: string, country: string): Promise<City | null> {
  const key = `${country}|${name}`;
  const known = cities.get(key);
  if (known !== undefined) return known;
  // "Рокитне (Рівненська обл.)" — the region tells two towns apart.
  const [, bare = name, region] = /^([^(]+?)\s*(?:\(([^)]*)\))?$/.exec(tidy(name)) ?? [];
  const state: Record<string, string> = region
    ? { state: region.replace(/обл\.?$/iu, 'область') }
    : {};
  const rows = await ask({ city: bare, ...state, countrycodes: country.toLowerCase() });
  const row = rows.find((r) => SETTLEMENTS.has(r.addresstype ?? ''));
  const box = row && boxOf(row);
  const city = row && box ? { ...point(row), box } : null;
  cities.set(key, city);
  return city;
}

// Venue ---------------------------------------------------------------------

/** 0 for a hit on the street that was asked for, 1 for one on a longer
 *  name that contains it: Kyiv has both Васильківська and Велика
 *  Васильківська. */
function otherStreet(row: Row, street: Street): number {
  const road = streetWords(row.address?.road ?? row.address?.square ?? '');
  const wanted = streetWords(street.name);
  return road.length === wanted.length && road.every((w) => wanted.includes(w)) ? 0 : 1;
}

/** How a mapped house number answers the one asked for. Slovakia and
 *  Czechia number a house twice: 21 is "1308/21". */
function otherDoor(row: Row, door: string): number {
  const raw = row.address?.house_number;
  if (!raw) return Infinity;
  const number = normalizeHouse(raw);
  if (number === door) return 0;
  if (baseHouse(number) === door) return 1;
  return number.split('/').includes(door) ? 2 : Infinity;
}

/** One number can hold a philharmonic, a puppet theatre and a café: the
 *  more the names have in common the better, and a venue of another kind
 *  is worse than a building nobody named. */
function likeness(row: Row, venueName: string, cityName: string): number {
  const name = row.name ?? '';
  const [kind, wanted] = [venueKind(name), venueKind(venueName)];
  if (kind && wanted && kind !== wanted) return -1;
  return sharedWords(name, venueName, cityName);
}

async function findHouse(
  street: Street,
  door: string,
  city: City,
  cityName: string,
  venueName: string,
): Promise<Row | null> {
  const rows = await ask({
    q: `${street.name} ${door}, ${cityName}`,
    ...within(around(city)),
  });
  const hits = rows
    .map((row) => ({
      row,
      street: otherStreet(row, street),
      like: likeness(row, venueName, cityName),
      door: otherDoor(row, door),
    }))
    .filter((h) => h.door < Infinity)
    .sort((a, b) => a.street - b.street || b.like - a.like || a.door - b.door);
  return hits[0]?.row ?? null;
}

/** Things people go to, as opposed to the bus stop named after one. */
const PLACES = new Set([
  'amenity',
  'building',
  'tourism',
  'leisure',
  'historic',
  'club',
  'office',
]);

/** A venue by its name or kind ("драматичний театр"). Only when the city
 *  has one, or one of them is at the right number: otherwise the words
 *  don't tell which, and a wrong building is worse than an honest
 *  "somewhere in this city". */
async function findNamed(
  name: string,
  doors: string[],
  city: City,
  cityName: string,
): Promise<Row | null> {
  const rows = (await ask({ q: `${name}, ${cityName}`, ...within(city.box) })).filter(
    (r) => PLACES.has(r.category ?? ''),
  );
  const first = rows[0];
  if (first && rows.every((r) => apartKm(first, r) < NEXT_DOOR_KM)) return first;
  return rows.find((r) => doors.some((d) => otherDoor(r, d) === 0)) ?? null;
}

/** A square or a lane is as good as the building; the middle of a long
 *  avenue isn't. */
const SHORT_STREET_KM = 0.4;

async function findStreet(
  street: Street,
  city: City,
  cityName: string,
): Promise<{ row: Row; short: boolean } | null> {
  const rows = await ask({ q: `${street.name}, ${cityName}`, ...within(city.box) });
  const row = rows
    .filter((r) => r.category === 'highway' || r.addresstype === 'square')
    .sort((a, b) => otherStreet(a, street) - otherStreet(b, street))[0];
  const box = row && boxOf(row);
  if (!row || !box) return null;
  const length = distanceKm(box.south, box.west, box.north, box.east);
  return { row, short: length <= SHORT_STREET_KM };
}

export type VenueInput = {
  streetAddress: string | null;
  venueName: string;
  city: string | null;
  /** ISO-3166-1 alpha-2. Shows on tour are listed next to local ones, so
   *  this is the event's country, not the source's. */
  country: string;
};

async function locate(input: VenueInput, city: City, cityName: string): Promise<Cached> {
  const streets = input.streetAddress
    ? parseStreets(input.streetAddress, input.city)
    : [];
  const exact = (row: Row): Cached => ({ ...point(row), precision: 'venue' });

  const kind = venueKind(input.venueName);
  const doors = streets.flatMap((s) => (s.house ? [s.house] : []));

  for (const street of streets) {
    const door =
      street.house &&
      (await findHouse(street, street.house, city, cityName, input.venueName));
    if (!door) continue;
    // The address may be the office next door. If the theatre itself is
    // mapped a few steps away, that's where people are going.
    if (kind && door.category !== 'amenity') {
      const itself = await findNamed(kind, doors, city, cityName);
      if (itself && apartKm(door, itself) < NEXT_DOOR_KM) return exact(itself);
    }
    return exact(door);
  }
  for (const name of [...venueNames(input.venueName), ...(kind ? [kind] : [])]) {
    const hit = await findNamed(name, doors, city, cityName);
    if (hit) return exact(hit);
  }
  // "118-а" isn't mapped, but 118 is: the same corner or courtyard.
  for (const street of streets) {
    const base = street.house && baseHouse(street.house);
    const hit =
      base &&
      base !== street.house &&
      (await findHouse(street, base, city, cityName, input.venueName));
    if (hit) return exact(hit);
  }
  for (const street of streets) {
    const hit = await findStreet(street, city, cityName);
    if (hit) return { ...point(hit.row), precision: hit.short ? 'venue' : 'city' };
  }
  return { latitude: city.latitude, longitude: city.longitude, precision: 'city' };
}

/** Best-effort coordinates for one event's venue: the house, the venue by
 *  name, the house without its letter, the street, then the city. Null when even the city
 *  isn't known, in which case the caller skips the event: it could be
 *  neither put on the map nor answered for in Nearby. */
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

  let found = await cacheGet(key);
  if (!found) {
    const cityName = tidy(input.city.replace(/\([^)]*\)/g, ''));
    let city: City | null = null;
    try {
      city = await findCity(input.city, input.country);
      found = city
        ? await locate(input, city, cityName)
        : { latitude: null, longitude: null, precision: 'none' };
      await cachePut(key, found);
    } catch (e) {
      if (!(e instanceof NoAnswer)) throw e;
      // Tomorrow's run asks again. Until then, the city will do.
      if (!city) return null;
      found = { latitude: city.latitude, longitude: city.longitude, precision: 'city' };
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
