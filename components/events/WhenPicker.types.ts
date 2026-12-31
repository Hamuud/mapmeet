export type WhenPickerProps = {
  date: string;
  /** `HH:MM`, or empty while nobody has chosen one. */
  time: string;
  onDate: (value: string) => void;
  onTime: (value: string) => void;
  /** Earliest day that can be picked, `YYYY-MM-DD`. */
  min?: string;
  /** Where to start from when there is no time yet. An offer: it counts
   *  once the picker has been opened on it. */
  suggestedTime: string;
  /** Goes up when somebody tries to go on without a time. */
  askTime?: number;
  dateError?: string;
  timeError?: string;
};
