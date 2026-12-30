import type { LatLng } from '@/types';
import { distanceKm } from '@/utils/distance';

/** One match from the place search. */
export type GeocodeResult = {
  /** Short enough to read on a card: "The Fillmore, Geary Boulevard". */
  label: string;
  /** The place itself, for the first line of a result. */
  name: string;
  /** Where that place is, for the second line. */
  detail: string;
  coords: LatLng;
};

/** OpenStreetMap's public geocoder. No API key required — but usage is
 *  capped at ~1 req/sec and the Referer header MUST identify the app
 *  (browsers set this automatically). If we outgrow this we'll swap in
 *  Mapbox or MapTiler, both of which take a drop-in API key. */
const NOMINATIM = 'https://nominatim.openstreetmap.org/search';
const NOMINATIM_REVERSE = 'https://nominatim.openstreetmap.org/reverse';

/** Points already named this session: the map, the form and the event ask
 *  about the same one within seconds of each other. */
const nameByPoint = new Map<string, string>();

/** events.address holds 200 characters at most. */
const MAX_LABEL = 200;

/** Nominatim answers with the whole hierarchy, house number first and on
 *  its own: "1805, Geary Boulevard, Western Addition, San Francisco,
 *  California, 94115, United States". Split it the way people write it. */
function splitDisplayName(displayName: string): { name: string; rest: string[] } {
  const parts = displayName
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  const startsWithNumber = parts.length > 1 && /^\d+\S{0,4}$/.test(parts[0]!);
  return startsWithNumber
    ? { name: `${parts[0]} ${parts[1]}`, rest: parts.slice(2) }
    : { name: parts[0] ?? displayName, rest: parts.slice(1) };
}

function shortLabel(displayName: string): string {
  const { name, rest } = splitDisplayName(displayName);
  return [name, ...rest.slice(0, 1)].join(', ').slice(0, MAX_LABEL);
}

type ReverseRow = {
  display_name?: string;
  name?: string;
  address?: Record<string, string | undefined>;
};

/** "899 Market Street, South of Market". The street address wins over the
 *  name of whatever shop is nearest, which may not be what was meant; a
 *  place without a number, such as a park, goes by its name. */
function pointLabel({ name, address: a }: ReverseRow): string | null {
  if (!a) return null;
  const main =
    a.house_number && a.road ? `${a.house_number} ${a.road}` : name || a.road || null;
  if (!main) return null;
  const area = [a.neighbourhood, a.suburb, a.quarter, a.city, a.town, a.village].find(
    (x) => x && x !== main,
  );
  return [main, area].filter(Boolean).join(', ').slice(0, MAX_LABEL);
}

/** The map data often holds a place twice, as a park and as a district,
 *  say. Two rows that read the same leave nothing to choose by. */
function withoutTwins(rows: GeocodeResult[]): GeocodeResult[] {
  return rows.filter(
    (row, i) =>
      !rows
        .slice(0, i)
        .some(
          (prev) => prev.label === row.label && distanceKm(prev.coords, row.coords) < 1,
        ),
  );
}

export const geocodingService = {
  /** Coords → short venue label. zoom=18 answers with the
   *  building; one step out it is only the nearest big street. */
  async reverse(coords: LatLng, signal?: AbortSignal): Promise<string | null> {
    const key = `${coords.latitude.toFixed(5)},${coords.longitude.toFixed(5)}`;
    const known = nameByPoint.get(key);
    if (known) return known;
    const url =
      `${NOMINATIM_REVERSE}?format=json&zoom=18&addressdetails=1` +
      `&lat=${coords.latitude}&lon=${coords.longitude}`;
    const res = await fetch(url, {
      headers: { Accept: 'application/json', 'Accept-Language': 'en' },
      signal,
    });
    if (!res.ok) return null;
    const row = (await res.json()) as ReverseRow;
    if (!row.display_name) return null;
    const label = pointLabel(row) ?? shortLabel(row.display_name);
    nameByPoint.set(key, label);
    return label;
  },

  /** `near` only ranks: places around it come first, but a search for
   *  another city still finds it. */
  async search(
    query: string,
    near?: LatLng | null,
    signal?: AbortSignal,
  ): Promise<GeocodeResult[]> {
    const q = query.trim();
    if (q.length < 3) return [];
    const box = near
      ? `&viewbox=${near.longitude - 0.4},${near.latitude + 0.3},${near.longitude + 0.4},${near.latitude - 0.3}`
      : '';
    const url = `${NOMINATIM}?format=json&limit=5&addressdetails=0${box}&q=${encodeURIComponent(q)}`;
    const res = await fetch(url, {
      headers: {
        // Nominatim asks for a descriptive User-Agent, but browsers refuse
        // to let us set it — Accept-Language is the best we can offer.
        Accept: 'application/json',
        'Accept-Language': 'en',
      },
      signal,
    });
    if (!res.ok) throw new Error(`Geocoder responded ${res.status}`);
    const rows = (await res.json()) as Array<{
      display_name: string;
      lat: string;
      lon: string;
    }>;
    const hits = rows.map((row) => {
      const { name, rest } = splitDisplayName(row.display_name);
      return {
        label: shortLabel(row.display_name),
        name,
        detail: rest.slice(0, 4).join(', '),
        coords: { latitude: Number(row.lat), longitude: Number(row.lon) },
      };
    });
    return withoutTwins(hits);
  },
};
