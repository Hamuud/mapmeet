import { useCallback, useEffect, useState } from 'react';

import { eventsService } from '@/services/events.service';
import { invitesService, type Invitee } from '@/services/invites.service';
import type { EventWithCreator } from '@/types';

/** Friends the viewer invited who haven't joined yet. Empty while loading,
 *  when nobody was asked, and when the lookup fails: the event itself
 *  matters more than this line of it. */
export function useInvitees(event: EventWithCreator | null, viewerId: string | null) {
  const [waiting, setWaiting] = useState<Invitee[]>([]);
  const eventId = event?.id ?? null;
  const since = event?.created_at ?? null;
  // Somebody accepting changes the count, which is the cue to look again.
  const going = event?.participant_count ?? 0;
  // Only people already in the event can invite to it.
  const canInvite =
    !!event && !!viewerId && (event.is_joined || event.creator_id === viewerId);

  const reload = useCallback(async () => {
    if (!eventId || !since || !viewerId || !canInvite) {
      setWaiting([]);
      return;
    }
    try {
      const invited = await invitesService.listInvitees(eventId, viewerId, since);
      if (invited.length === 0) {
        setWaiting([]);
        return;
      }
      const joined = new Set(
        (await eventsService.listAttendees(eventId, 200)).map((a) => a.id),
      );
      setWaiting(invited.filter((i) => !joined.has(i.id)));
    } catch {
      setWaiting([]);
    }
  }, [eventId, since, viewerId, canInvite]);

  useEffect(() => {
    void reload();
  }, [reload, going]);

  return { waiting, reload };
}

/** "@anna, @ben, @cleo +2": short enough for one line. */
export function inviteeNames(people: { username: string }[]): string {
  const names = people
    .slice(0, 3)
    .map((p) => `@${p.username}`)
    .join(', ');
  return people.length > 3 ? `${names} +${people.length - 3}` : names;
}
