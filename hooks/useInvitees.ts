import { useCallback, useEffect, useRef, useState } from 'react';

import { eventsService } from '@/services/events.service';
import { invitesService, type Invitee } from '@/services/invites.service';
import type { EventWithCreator } from '@/types';

/** Friends the viewer invited who haven't joined yet. Empty while loading,
 *  when nobody was asked, and when the lookup fails: the event itself
 *  matters more than this line of it. */
export function useInvitees(event: EventWithCreator | null, viewerId: string | null) {
  const [waiting, setWaiting] = useState<Invitee[]>([]);
  // Until then "nobody was invited" is a guess, and looks like news.
  const [ready, setReady] = useState(false);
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
      setReady(!!eventId && !!viewerId);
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
    } finally {
      setReady(true);
    }
  }, [eventId, since, viewerId, canInvite]);

  useEffect(() => {
    void reload();
  }, [reload, going]);

  return { waiting, ready, reload };
}

/** The same answer for a list of the viewer's own events: who has been
 *  asked to each and hasn't joined. Call `reload` after inviting. */
export function useInviteesByEvent(events: EventWithCreator[], viewerId: string | null) {
  const [waiting, setWaiting] = useState<Record<string, Invitee[]>>({});
  const latest = useRef(events);
  latest.current = events;
  // Changes when an event is added or somebody joins one.
  const key = events.map((e) => `${e.id}:${e.participant_count}`).join(',');

  const reload = useCallback(async () => {
    const mine = latest.current;
    if (!viewerId || mine.length === 0) {
      setWaiting({});
      return;
    }
    try {
      const since = mine.map((e) => e.created_at).sort()[0]!;
      const invited = await invitesService.listInviteesByEvent(
        mine.map((e) => e.id),
        viewerId,
        since,
      );
      // With nobody but the host in it, everybody asked is still waiting.
      await Promise.all(
        mine
          .filter((e) => invited[e.id] && e.participant_count > 1)
          .map(async (e) => {
            const joined = new Set(
              (await eventsService.listAttendees(e.id, 200)).map((a) => a.id),
            );
            invited[e.id] = invited[e.id]!.filter((i) => !joined.has(i.id));
          }),
      );
      setWaiting(invited);
    } catch {
      // Keep what is on screen; the event itself matters more.
    }
  }, [viewerId]);

  useEffect(() => {
    void reload();
  }, [reload, key]);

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
