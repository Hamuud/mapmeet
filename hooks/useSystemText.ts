import { useCallback } from 'react';

import { useAuth } from '@/hooks/useAuth';
import { useT, type TranslationKey } from '@/i18n';

/** What the database writes into a chat, always in English and always
 *  starting with the person's name, and the wording to show instead. */
const LINES: Array<{ ends: string; other: TranslationKey; you?: TranslationKey }> = [
  {
    ends: ' created this event',
    other: 'system.eventCreated',
    you: 'system.eventCreatedYou',
  },
  {
    ends: ' joined the event',
    other: 'system.eventJoined',
    you: 'system.eventJoinedYou',
  },
  { ends: ' left the event', other: 'system.eventLeft' },
  { ends: ' was removed from the event', other: 'system.eventRemoved' },
  {
    ends: ' created the group',
    other: 'system.groupCreated',
    you: 'system.groupCreatedYou',
  },
  {
    ends: ' joined via invite',
    other: 'system.groupJoined',
    you: 'system.groupJoinedYou',
  },
  { ends: ' left the group', other: 'system.groupLeft' },
  { ends: ' was removed from the group', other: 'system.groupRemoved' },
];

const RENAMED = ' renamed the group to ';
const CLOSING = '⏳ This chat moves to Archive';
const BLOCKED = 'You have been blocked by a user';

/** Turns those lines into the viewer's language, and their own name into
 *  "You". Anything it doesn't know is returned as it came. */
export function useSystemText() {
  const t = useT();
  const { session, profile } = useAuth();
  const viewerId = session?.user.id ?? null;
  const ownName = profile?.display_name ?? null;

  return useCallback(
    (text: string, senderId: string | null) => {
      if (text.startsWith(CLOSING)) return t('system.closing');
      // Both people see this one, the one who blocked included.
      if (text === BLOCKED) return t('system.blocked');
      const renamed = text.indexOf(RENAMED);
      if (renamed > 0) {
        return t('system.groupRenamed', {
          name: text.slice(0, renamed),
          title: text.slice(renamed + RENAMED.length),
        });
      }
      const line = LINES.find((l) => text.endsWith(l.ends));
      if (!line) return text;
      const name = text.slice(0, -line.ends.length);
      // Group lines carry no sender, only the name.
      const mine = senderId ? senderId === viewerId : name === ownName;
      return mine && line.you ? t(line.you) : t(line.other, { name });
    },
    [t, viewerId, ownName],
  );
}
