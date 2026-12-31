/** The card under an event pin: its title on one line, and when it starts.
 *  MapMarker.tsx draws it with views and Map.web.tsx with DOM; both read
 *  the numbers from here. Points throughout. */
export const TITLE_CARD = {
  /** Room between the pin's dot and the card. */
  gap: 4,
  /** Longer titles are cut with an ellipsis. Without a limit, one of them
   *  could cross the whole screen. */
  maxWidth: 150,
  padX: 9,
  padY: 5,
  radius: 9,
  title: { fontSize: 12, lineHeight: 14 },
  when: { fontSize: 11, lineHeight: 13 },
};
