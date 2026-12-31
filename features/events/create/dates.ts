import type { TFunction } from '@/i18n';
import { formatEventDate } from '@/utils/format';

/** `YYYY-MM-DD` for today plus `offsetDays`, in local time — the same
 *  interpretation `eventStart` uses when it reads the field back. */
export function isoDate(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
}

/** "Tomorrow, Fri, Jan 1": the word people think in, and the date that
 *  proves it is the right one. */
export function friendlyDate(iso: string, t: TFunction): string {
  const date = formatEventDate(iso);
  if (iso === isoDate(0)) return `${t('createEvent.today')}, ${date}`;
  if (iso === isoDate(1)) return `${t('createEvent.tomorrow')}, ${date}`;
  return date;
}

/** Where the time picker opens. Early evening is when most people meet;
 *  later than that today, a couple of hours from now. */
export function suggestedTime(iso: string): string {
  const soon = new Date().getHours() + 2;
  const hour = iso === isoDate(0) ? Math.min(23, Math.max(18, soon)) : 18;
  return `${hour}:00`;
}
