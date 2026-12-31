import type { MessageWithSender, ProfileRef } from '@/types';

const PENDING = 'pending:';

/** On screen but not confirmed by the server yet, so it has no real id to
 *  react to, delete or reply to. */
export function isPending(m: { id: string }): boolean {
  return m.id.startsWith(PENDING);
}

/** What somebody just sent, to show straight away. The box empties the
 *  moment they press send, so a message that only appears once the server
 *  has answered looks lost, and gets sent twice. */
export function pendingMessage(
  roomId: string,
  text: string,
  sender: ProfileRef,
  replyTo: string | null,
): MessageWithSender {
  return {
    id: `${PENDING}${Date.now()}`,
    event_id: roomId,
    sender_id: sender.id,
    sender,
    type: 'text',
    text,
    media_url: null,
    latitude: null,
    longitude: null,
    reply_to: replyTo,
    reactions: {},
    duration_ms: null,
    waveform: null,
    poll: null,
    read_by: [],
    deleted_for: [],
    hidden: false,
    created_at: new Date().toISOString(),
  };
}
