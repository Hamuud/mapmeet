import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { messagesService } from '@/services/messages.service';
import type { Message, MessageWithSender, ProfileRef } from '@/types';

type Status = 'loading' | 'ready' | 'error';

const PENDING = 'pending:';

/** On screen but not confirmed by the server yet, so it has no real id to
 *  react to, delete or reply to. */
export function isPending(m: { id: string }): boolean {
  return m.id.startsWith(PENDING);
}

/** One chat room's live message feed.
 *
 *  - fetches the last 100 messages on mount
 *  - subscribes to realtime INSERT (enriched with sender) + UPDATE
 *    (read receipts / host hides / soft deletes)
 *  - marks the chat read on open and whenever a new message lands
 *    while the room is on screen
 *  - refetches on app foreground — same backup we use for events,
 *    because iOS drops realtime websockets in the background. */
export function useChat(eventId: string | null, viewerId: string | null) {
  const [messages, setMessages] = useState<MessageWithSender[]>([]);
  const [status, setStatus] = useState<Status>('loading');

  // Refs so the realtime callbacks never capture stale state.
  const eventIdRef = useRef(eventId);
  eventIdRef.current = eventId;

  const fetchAll = useCallback(async () => {
    if (!eventIdRef.current) return;
    try {
      const rows = await messagesService.list(eventIdRef.current);
      setMessages(rows);
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    if (!eventId) return;
    setStatus('loading');
    void fetchAll();
    // Opening the room clears the unread badge.
    void messagesService.markRead(eventId).catch(() => {});

    const channel = messagesService.subscribe(eventId, {
      onInsert: (message) => {
        setMessages((prev) =>
          prev.some((m) => m.id === message.id) ? prev : [...prev, message],
        );
        // The viewer is looking at the room — mark the incoming
        // message read right away so other clients' receipts update.
        if (message.sender_id !== viewerId) {
          void messagesService.markRead(eventId).catch(() => {});
        }
      },
      onUpdate: (row: Message) => {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === row.id
              ? {
                  ...m,
                  read_by: row.read_by,
                  deleted_for: row.deleted_for,
                  hidden: row.hidden,
                  reactions: row.reactions,
                  // Poll tallies change via UPDATE (vote_poll rewrites the
                  // poll jsonb) — carry it through or event-chat polls
                  // would never refresh live like group/DM do.
                  poll: row.poll,
                }
              : m,
          ),
        );
      },
    });

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void fetchAll();
    });

    return () => {
      messagesService.unsubscribe(channel);
      sub.remove();
    };
  }, [eventId, viewerId, fetchAll]);

  /** Send a text and show it straight away. The box empties the moment you
   *  press send, so a message that only appears once the server has echoed
   *  it back looks lost, and gets sent twice. */
  const sendText = useCallback(
    async (text: string, sender: ProfileRef, replyTo: string | null) => {
      const target = eventIdRef.current;
      if (!target) return;
      const id = `${PENDING}${Date.now()}`;
      const draft: MessageWithSender = {
        id,
        event_id: target,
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
      setMessages((prev) => [...prev, draft]);
      try {
        const row = await messagesService.sendText(target, sender.id, text, replyTo);
        setMessages((prev) =>
          // The echo may have won the race.
          prev.some((m) => m.id === row.id)
            ? prev.filter((m) => m.id !== id)
            : prev.map((m) => (m.id === id ? { ...row, sender } : m)),
        );
      } catch (e) {
        setMessages((prev) => prev.filter((m) => m.id !== id));
        throw e;
      }
    },
    [],
  );

  return { messages, status, refetch: fetchAll, sendText };
}
