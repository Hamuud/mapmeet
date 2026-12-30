export type WhenPickerProps = {
  date: string;
  time: string;
  onDate: (value: string) => void;
  onTime: (value: string) => void;
  /** Earliest day that can be picked, `YYYY-MM-DD`. */
  min?: string;
  dateError?: string;
  timeError?: string;
};
