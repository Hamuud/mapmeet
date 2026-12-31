/** The shape of a map cluster: a few event pins huddled together with the
 *  number of events in front. Map.native.tsx draws it with views and
 *  Map.web.tsx with DOM; both read the numbers from here.
 *
 *  Points throughout. `x` and `y` are centres. Pins are listed back to
 *  front, and `emoji` is an index into `clusterEmojis()`. */
type ClusterPin = {
  emoji: number;
  x: number;
  y: number;
  size: number;
  /** Degrees. The emoji leans with its pin. */
  tilt: number;
  fontSize: number;
  /** Moves the emoji sideways, out from under the pin in front. */
  nudge: number;
};

type ClusterLayout = {
  /** Side of the square everything sits in. */
  box: number;
  pins: ClusterPin[];
  count: { y: number; height: number; fontSize: number };
};

/** Corners as on a single pin: three round, and a tight bottom left. */
export const CLUSTER_PIN_CORNER = 0.34;
export const CLUSTER_PIN_POINT = 4;
/** Ring around the number, drawn outside its height. */
export const CLUSTER_COUNT_RING = 2;

/** One kind of event: a small stack, its back pin blank, so the emoji
 *  isn't repeated and still sits near the middle. */
const STACK: ClusterLayout = {
  box: 60,
  pins: [
    { emoji: 1, x: 34, y: 25, size: 36, tilt: 13, fontSize: 20, nudge: 0 },
    { emoji: 0, x: 26, y: 27, size: 36, tilt: -4, fontSize: 20, nudge: 0 },
  ],
  count: { y: 48, height: 20, fontSize: 12 },
};

const PAIR: ClusterLayout = {
  box: 60,
  pins: [
    { emoji: 1, x: 41, y: 25, size: 34, tilt: 9, fontSize: 18, nudge: 3 },
    { emoji: 0, x: 20, y: 26, size: 34, tilt: -5, fontSize: 18, nudge: 0 },
  ],
  count: { y: 47, height: 20, fontSize: 12 },
};

const FAN: ClusterLayout = {
  box: 80,
  pins: [
    { emoji: 1, x: 19, y: 33, size: 34, tilt: -12, fontSize: 17, nudge: -5 },
    { emoji: 2, x: 61, y: 33, size: 34, tilt: 12, fontSize: 17, nudge: 5 },
    { emoji: 0, x: 40, y: 30, size: 38, tilt: 0, fontSize: 21, nudge: 0 },
  ],
  count: { y: 57, height: 24, fontSize: 14 },
};

/** `kinds` is how many different emojis there are to show. */
export function clusterLayout(kinds: number): ClusterLayout {
  if (kinds >= 3) return FAN;
  return kinds === 2 ? PAIR : STACK;
}
