import { create } from 'zustand';

type OverlayState = {
  /** How many bottom sheets are open right now. */
  openSheets: number;
  push: () => void;
  pop: () => void;
};

/** Lets the floating tab bar step aside for a sheet.
 *
 *  Sheets live inside the screen that opens them, and the bar is painted
 *  over every screen, so an open sheet would otherwise have its buttons
 *  underneath the tabs. A count rather than a flag because one sheet can
 *  open another before the first has finished closing. */
export const useOverlayStore = create<OverlayState>((set) => ({
  openSheets: 0,
  push: () => set((s) => ({ openSheets: s.openSheets + 1 })),
  pop: () => set((s) => ({ openSheets: Math.max(0, s.openSheets - 1) })),
}));
