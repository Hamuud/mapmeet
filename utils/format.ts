/** Locale-aware formatting helpers used across cards & sheets.
 *
 *  These read the chosen language from the store at call time rather
 *  than taking it as an argument: they're called from dozens of render
 *  paths, and every screen that shows a date also shows translated text
 *  next to it, so a language switch repaints them along with everything
 *  else. */

import { currentBcp47, t } from '@/i18n';

export function formatEventDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  // Local, not UTC: west of Greenwich, midnight UTC is still the day before.
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString(currentBcp47(), {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatEventTime(time: string): string {
  // time comes in as "HH:MM" or "HH:MM:SS"
  const [hStr, mStr] = time.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return time;
  const date = new Date();
  date.setHours(h, m, 0, 0);
  return date.toLocaleTimeString(currentBcp47(), {
    hour: 'numeric',
    minute: '2-digit',
  });
}

/** Day and time in as few letters as possible, for the card under a map
 *  pin: "Today · 20:00", "Sat · 19:00", "14 Feb · 18:00".
 *
 *  A weekday only for the coming week. Further off it could be any of
 *  them, so those get the date. */
export function formatEventWhen(
  isoDate: string,
  time: string,
  now: Date = new Date(),
): string {
  const clock = formatEventTime(time);
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return clock;
  const date = new Date(y, m - 1, d);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  // Rounded, because a day is 23 or 25 hours when the clocks change.
  const days = Math.round((date.getTime() - today.getTime()) / 86_400_000);
  const day =
    days === 0
      ? t('time.today')
      : days === 1
        ? t('time.tomorrow')
        : date.toLocaleDateString(
            currentBcp47(),
            days > 1 && days < 7
              ? { weekday: 'short' }
              : { day: 'numeric', month: 'short' },
          );
  return `${day} · ${clock}`;
}

export function formatRelativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  const now = Date.now();
  const diff = Math.round((then - now) / 1000);
  const abs = Math.abs(diff);

  // Older than a week: the day itself, written like every other date here.
  // All in digits, 10/11 is two different days depending on the reader.
  if (abs >= 604_800) {
    const date = new Date(iso);
    return date.toLocaleDateString(currentBcp47(), {
      day: 'numeric',
      month: 'short',
      year: date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric',
    });
  }

  // Hermes on iOS ships without Intl.RelativeTimeFormat (only part of
  // Intl is compiled in) — constructing it crashes the whole screen.
  // Feature-detect and fall back to compact hand-rolled labels, which
  // is also closer to what a chat list wants ("5m ago" beats
  // "5 minutes ago" in a one-line preview row).
  const RTF = (Intl as { RelativeTimeFormat?: typeof Intl.RelativeTimeFormat })
    .RelativeTimeFormat;
  if (typeof RTF === 'function') {
    const rtf = new RTF(currentBcp47(), { numeric: 'auto' });
    if (abs < 60) return rtf.format(diff, 'second');
    if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute');
    if (abs < 86_400) return rtf.format(Math.round(diff / 3600), 'hour');
    return rtf.format(Math.round(diff / 86_400), 'day');
  }

  if (abs < 60) return t('time.now');
  const short =
    abs < 3600
      ? t('time.minutesShort', { n: Math.floor(abs / 60) })
      : abs < 86_400
        ? t('time.hoursShort', { n: Math.floor(abs / 3600) })
        : t('time.daysShort', { n: Math.floor(abs / 86_400) });
  return diff <= 0 ? t('time.agoSuffix', { v: short }) : short;
}
