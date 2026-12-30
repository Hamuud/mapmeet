import type { LatLng } from '@/types';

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

export const geocodingService = {
  /** Coords → short venue label. zoom=17 answers at building/POI
   *  granularity. */
  async reverse(coords: LatLng, signal?: AbortSignal): Promise<string | null> {
    const key = `${coords.latitude.toFixed(5)},${coords.longitude.toFixed(5)}`;
    const known = nameByPoint.get(key);
    if (known) return known;
    const url =
      `${NOMINATIM_REVERSE}?format=json&zoom=17` +
      `&lat=${coords.latitude}&lon=${coords.longitude}`;
    const res = await fetch(url, {
      headers: { Accept: 'application/json', 'Accept-Language': 'en' },
      signal,
    });
    if (!res.ok) return null;
    const row = (await res.json()) as { display_name?: string };
    if (!row.display_name) return null;
    const label = shortLabel(row.display_name);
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
    return rows.map((row) => {
      const { name, rest } = splitDisplayName(row.display_name);
      return {
        label: shortLabel(row.display_name),
        name,
        detail: rest.slice(0, 4).join(', '),
        coords: { latitude: Number(row.lat), longitude: Number(row.lon) },
      };
    });
  },
};
