// MapMeet — reading a venue's address the way ticketing sites write it.
//
// "м. Львів, проспект Свободи 28", "Театральна пл., 1", "вул. Лаврська,
// 9, копр. 9 (територія лаври)": the street, the house and the city come
// in any order, abbreviated, with directions for visitors mixed in.
// OpenStreetMap wants "проспект Свободи 28". Pure functions, no I/O.

export type Street = {
  /** "вулиця Миру" — type word spelled out, initials dropped. */
  name: string;
  /** "24А", "13/5", or null when the source gives only a street. */
  house: string | null;
};

const word = (alternatives: string) =>
  new RegExp(`(?<!\\p{L})(?:${alternatives})(?!\\p{L})\\.?\\s*`, 'iu');

const STREET_TYPES: Array<[RegExp, string]> = [
  [word('вулиця|вул|улица|ул'), 'вулиця '],
  [word('проспект|просп|пр-т|п-т|пр'), 'проспект '],
  [word('бульвар|бульв|бул|б-р'), 'бульвар '],
  [word('площа|пл'), 'площа '],
  [word('провулок|пров'), 'провулок '],
  [word('набережна|наб'), 'набережна '],
];
/** Already in full whenever a site uses them. */
const OTHER_TYPES = word('майдан|узвіз|шосе|алея|дорога|проїзд|тупик');

/** Misspellings the source repeats in every listing for a street. */
const TYPOS: Array<[RegExp, string]> = [
  [/калін[іи](?!\p{L})/giu, 'Калини'],
  [/петлюрі(?!\p{L})/giu, 'Петлюри'],
];

const HOUSE =
  /\d+(?:\s*-?\s*[а-яіїєґa-z](?!\p{L}))?(?:\s*[/-]\s*\d+\s*-?(?:[а-яіїєґa-z](?!\p{L}))?)?/iu;

const LATIN_TWINS: Record<string, string> = {
  A: 'А',
  B: 'В',
  C: 'С',
  E: 'Е',
  H: 'Н',
  I: 'І',
  K: 'К',
  M: 'М',
  O: 'О',
  P: 'Р',
  T: 'Т',
  X: 'Х',
};

/** "10 а", "10-А" and a Latin "10A" are all the same door. */
export function normalizeHouse(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/\s+/g, '')
    .replace(/(\d)-(?=\p{L})/gu, '$1')
    .replace(/[A-Z]/g, (c) => LATIN_TWINS[c] ?? c);
}

/** "13/5" → "13": the corner or block, when the exact door isn't mapped. */
export function baseHouse(house: string): string {
  return /^\d+/.exec(house)?.[0] ?? house;
}

const APOSTROPHES = /[’ʼ`′]/g;

export function tidy(raw: string): string {
  return raw.replace(APOSTROPHES, "'").replace(/\s+/g, ' ').trim();
}

function streetType(segment: string): { name: string; typed: boolean } {
  for (const [re, full] of STREET_TYPES) {
    if (re.test(segment)) return { name: segment.replace(re, full), typed: true };
  }
  return { name: segment, typed: OTHER_TYPES.test(segment) };
}

function cleanName(raw: string): string {
  let name = raw;
  for (const [re, to] of TYPOS) name = name.replace(re, to);
  return name
    .replace(/(?<!\p{L})\p{Lu}\.\s*/gu, '') // "Т. Г. Шевченка" → "Шевченка"
    .replace(/[«»"“”]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseOne(text: string, city: string | null): Street[] {
  const segments = tidy(text)
    .split(/[,;]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .filter((s) => {
      const bare = s.replace(/^(?:м|місто|г)\.\s*/iu, '');
      if (city && bare.toLowerCase() === city.toLowerCase()) return false;
      return (
        !/(?<!\p{L})(?:область|обл|україна|вхід|метро)(?!\p{L})/iu.test(s) &&
        !/^\d{5}$/.test(s)
      );
    });

  let at = segments.findIndex((s) => streetType(s).typed);
  if (at < 0) at = segments.findIndex((s) => /\p{L}{3}/u.test(s));
  if (at < 0) return [];

  const typed = streetType(segments[at]!);
  let name = typed.name;
  let house: string | null = null;

  // "проспект Свободи 28" carries its own number; "площа 250-річчя
  // міста" does not, so only one at the end counts.
  const own = new RegExp(`\\s(${HOUSE.source})$`, 'iu').exec(name);
  if (own) {
    house = own[1]!;
    name = name.slice(0, own.index);
  } else {
    const next = segments[at + 1];
    const m = next
      ? new RegExp(`^(?:буд\\.?\\s*)?(${HOUSE.source})`, 'iu').exec(next)
      : null;
    if (m) house = m[1]!;
  }

  // A corner is written "вул. Ігорівська / Набережно-Хрещатицька".
  return name
    .split('/')
    .map(cleanName)
    .filter((n) => n.length >= 3)
    .map((n) => ({ name: n, house: house ? normalizeHouse(house) : null }));
}

/** Every reading of an address worth looking up, likeliest first. A note
 *  in brackets comes last: it is usually for visitors, but sometimes it
 *  is the street's previous name, which the map may still go by. */
export function parseStreets(address: string, city: string | null): Street[] {
  const notes = [...address.matchAll(/\(([^)]*)\)/g)].map((m) => m[1]!);
  const main = address.replace(/\([^)]*\)/g, ' ');
  const streets = parseOne(main, city);
  for (const note of notes) {
    if (!/(?:колишн|кол\.|бувш)/iu.test(note)) continue;
    streets.push(
      ...parseOne(note.replace(/колишн\p{L}*|кол\.|бувш\p{L}*/giu, ' '), city),
    );
  }
  return streets;
}

/** The words that identify a street, without its type or case. */
export function streetWords(name: string): string[] {
  return tidy(name)
    .toLowerCase()
    .split(/[^\p{L}\d'-]+/u)
    .filter(
      (w) =>
        w &&
        !/^(?:вулиця|проспект|бульвар|площа|провулок|набережна|майдан|узвіз|шосе|алея|дорога|проїзд|тупик)$/.test(
          w,
        ),
    );
}

const IN_HONOUR_OF = /(?<!\p{L})(?:ім|імені)(?!\p{L})\.?\s*/iu;
const NOUN = /(?<!\p{L})(?:театр|філармонія|(?:палац|будинок) культури)(?!\p{L})/iu;
/** "МБК", "КЗ", "ККЗ": the kind of institution, which maps leave out. */
const INITIALISM = /^(?:\p{Lu}{2,6}\s+)+(?=\p{L})/u;

/** Names a venue may be mapped under, most telling first. "Театр
 *  музкомедії (ОАТМК ім. М. Водяного)" is "Театр Водяного": the noun and
 *  the surname survive every rewording in between. Then the name as it
 *  is, then what's in quotes («Березіль»). */
export function venueNames(raw: string): string[] {
  const name = tidy(raw).replace(/^Місце проведення:\s*/iu, '');
  const quoted = [...name.matchAll(/[«"“]([^»"”]{3,})[»"”]/gu)].map((m) => m[1]!);
  const [, honoured] = name.split(IN_HONOUR_OF);
  // The surname comes last: "Т. Г. Шевченка", "Марії Заньковецької".
  const surname = honoured
    ? cleanName(honoured.replace(/[()].*$/, ''))
        .split(' ')
        .at(-1)
    : undefined;
  const plain = cleanName(name.replace(/\([^)]*\)/g, ' ').split(IN_HONOUR_OF)[0]!);
  const seen = new Set<string>();
  return [
    ...(surname ? [`${NOUN.exec(name)?.[0] ?? plain} ${surname}`] : []),
    plain,
    plain.replace(INITIALISM, ''),
    ...quoted.map(cleanName),
  ].filter(
    (n) => n.length >= 4 && !seen.has(n.toLowerCase()) && seen.add(n.toLowerCase()),
  );
}

/** On every second sign, so sharing them means nothing. */
const OFFICIAL = /^(?:націон|академ|обласн|міськ|держав|україн|районн|муніцип)/;

/** How many telling words two names share. By their first letters, since
 *  endings change ("опера", "опери"), and never by the city's name: a
 *  "Львівські Круасани" is not the Львівська опера next door. */
export function sharedWords(a: string, b: string, city: string): number {
  const town = tidy(city).toLowerCase();
  const root = town.slice(0, Math.max(3, Math.min(4, town.length - 1)));
  const stems = (name: string) =>
    new Set(
      (
        tidy(name)
          .toLowerCase()
          .match(/\p{L}{4,}/gu) ?? []
      )
        .filter((w) => !OFFICIAL.test(w) && !w.startsWith(root))
        .map((w) => w.slice(0, 4)),
    );
  const other = stems(b);
  return [...stems(a)].filter((w) => other.has(w)).length;
}

/** What kind of place it is, for towns that have just one of them. */
export function venueKind(raw: string): string | null {
  const n = tidy(raw).toLowerCase();
  if (/філармоні/.test(n)) return 'філармонія';
  if (/театр/.test(n)) {
    if (/ляльок|лялько|кукол/.test(n)) return 'театр ляльок';
    if (/музкомеді|музичної комедії/.test(n)) return 'театр музичної комедії';
    if (/опер[иа]/.test(n)) return 'театр опери та балету';
    if (/драм/.test(n)) return 'драматичний театр';
  }
  return null;
}
