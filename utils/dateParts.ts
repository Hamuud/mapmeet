import { currentBcp47 } from '@/i18n';

export type DatePart = 'date' | 'time';

/** Forms keep `YYYY-MM-DD` and `HH:MM`; the system pickers want a Date. */
export function toDate(part: DatePart, value: string): Date {
  if (part === 'date') {
    const [y, m, d] = value.split('-').map(Number);
    if (!y || !m || !d) return new Date();
    return new Date(y, m - 1, d);
  }
  const [h, mi] = value.split(':').map(Number);
  const d = new Date();
  d.setHours(h ?? 0, mi ?? 0, 0, 0);
  return d;
}

export function fromDate(part: DatePart, d: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return part === 'date'
    ? `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
    : `${two(d.getHours())}:${two(d.getMinutes())}`;
}

export function displayPart(part: DatePart, value: string): string {
  const d = toDate(part, value);
  return part === 'date'
    ? d.toLocaleDateString(currentBcp47(), {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      })
    : d.toLocaleTimeString(currentBcp47(), { hour: 'numeric', minute: '2-digit' });
}
