/** Which emojis a map cluster shows, front pin first.
 *
 *  ALWAYS DISTINCT. Three concerts show one 🎤, not three; the number on
 *  the cluster carries the total. The most common kind goes in front, and
 *  ties are settled by the emoji itself, so the same events always give
 *  the same picks however the list is ordered. */
export const CLUSTER_EMOJI_MAX = 3;

export function clusterEmojis(
  events: Array<{ emoji: string }>,
  max = CLUSTER_EMOJI_MAX,
): string[] {
  const tally = new Map<string, number>();
  for (const { emoji } of events) tally.set(emoji, (tally.get(emoji) ?? 0) + 1);
  return [...tally]
    .sort(([a, n], [b, m]) => m - n || (a < b ? -1 : 1))
    .slice(0, max)
    .map(([emoji]) => emoji);
}
