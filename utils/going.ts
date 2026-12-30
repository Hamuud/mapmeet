import type { EventWithCreator } from '@/types';

/** The viewer is the only one going. "1 going" straight after inviting
 *  somebody had people wondering who the one was. */
export function isJustMe(event: EventWithCreator): boolean {
  return !!event.is_joined && event.participant_count <= 1;
}
