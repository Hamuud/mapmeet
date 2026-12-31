import type { RealtimeChannel } from '@supabase/supabase-js';

import { withSignedMedia } from './media.service';
import { openChannel } from './realtime';
import { supabase } from './supabase';
import { likePattern } from '@/utils/search';
import type { Message, MessageWithSender } from '@/types';

/** PostgREST embed for the sender profile. Kept identical between the
 *  list fetch and the single-row refetch the realtime handler does, so
 *  both paths produce the same MessageWithSender shape. */
const SELECT_MESSAGE = `
  *,
  sender:sender_id (id, username, display_name, avatar_url, role)
`;

/** A chat-list preview: the newest message per chat plus how many the
 *  viewer hasn't read yet. Computed from one bounded query — good
 *  enough until chats get long enough to need a server-side view. */
export type ChatPreview = {
  eventId: string;
  lastMessage: Message | null;
  /** Who wrote it; null for the app's own announcements. */
  lastSender: string | null;
  unreadCount: number;
};

export const messagesService = {
  /** Last `limit` messages for one chat, oldest → newest. */
  async list(eventId: string, limit = 100): Promise<MessageWithSender[]> {
    const { data, error } = await supabase
      .from('messages')
      .select(SELECT_MESSAGE)
      .eq('event_id', eventId)
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    // chat-media is private: swap stored paths for short-lived signed
    // URLs so the bubbles can render them directly.
    return withSignedMedia(
      ((data as unknown as MessageWithSender[]) ?? []).reverse(),
    );
  },

  /** Text search inside one event's chat.
   *
   *  Goes to the database rather than filtering what the room happens to
   *  have loaded. `list` fetches the newest hundred, so a client-side
   *  filter would quietly only search the recent past and report
   *  "nothing found" for a message that is sitting right there in the
   *  history. Newest first, because the thing you are looking for is
   *  usually the thing you saw most recently.
   *
   *  RLS scopes this to chats the viewer belongs to; system messages are
   *  dropped because "X joined" is noise in a result list. */
  async search(
    eventId: string,
    query: string,
    limit = 50,
  ): Promise<MessageWithSender[]> {
    const q = query.trim();
    if (!q) return [];
    const { data, error } = await supabase
      .from('messages')
      .select(SELECT_MESSAGE)
      .eq('event_id', eventId)
      .neq('type', 'system')
      .ilike('text', likePattern(q))
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data as unknown as MessageWithSender[]) ?? [];
  },

  /** Single message with sender embed — used by the realtime handler,
   *  whose INSERT payload has no joined sender profile. */
  async getById(id: string): Promise<MessageWithSender | null> {
    const { data, error } = await supabase
      .from('messages')
      .select(SELECT_MESSAGE)
      .eq('id', id)
      .maybeSingle();
    if (error) throw error;
    const row = (data as unknown as MessageWithSender) ?? null;
    if (!row) return null;
    // Realtime inserts land here too — sign so incoming voice notes and
    // photos play without waiting for the next full refetch.
    return (await withSignedMedia([row]))[0] ?? row;
  },

  async sendText(
    eventId: string,
    senderId: string,
    text: string,
    replyTo?: string | null,
  ): Promise<Message> {
    const { data, error } = await supabase
      .from('messages')
      .insert({
        event_id: eventId,
        sender_id: senderId,
        type: 'text',
        text,
        reply_to: replyTo ?? null,
      })
      .select('*')
      .single();
    if (error) throw error;
    return data as Message;
  },

  /** Upload a recorded voice note and post it as an audio message.
   *  duration_ms lets the bubble render length without loading the
   *  file first. Web records webm; iOS records m4a — m4a plays
   *  everywhere, webm won't play on iOS (known MVP limitation). */
  async sendVoice(
    eventId: string,
    senderId: string,
    fileUri: string,
    durationMs: number,
    replyTo?: string | null,
    waveform?: number[] | null,
  ): Promise<Message> {
    const ext = fileUri.startsWith('blob:')
      ? 'webm'
      : (fileUri.split('.').pop()?.toLowerCase() ?? 'm4a');
    const path = `${eventId}/${Date.now()}_${senderId}.${ext}`;
    const response = await fetch(fileUri);
    const blob = await response.arrayBuffer();
    const { error: uploadError } = await supabase.storage
      .from('chat-media')
      .upload(path, blob, {
        contentType: ext === 'webm' ? 'audio/webm' : 'audio/mp4',
      });
    if (uploadError) throw uploadError;
    // Store the object PATH, not a URL — the bucket is private, so reads
    // go through a signed URL minted at render time.
    const base = {
      event_id: eventId,
      sender_id: senderId,
      type: 'audio' as const,
      media_url: path,
      duration_ms: Math.max(1, Math.round(durationMs)),
      reply_to: replyTo ?? null,
    };
    let { data, error } = await supabase
      .from('messages')
      .insert({ ...base, waveform: waveform ?? null })
      .select('*')
      .single();
    // Waveform column not migrated yet (42703) → send without the wave
    // rather than failing the whole voice message.
    if (error && /waveform/i.test(error.message)) {
      ({ data, error } = await supabase
        .from('messages')
        .insert(base)
        .select('*')
        .single());
    }
    if (error) throw error;
    return data as Message;
  },

  /** Toggle the caller's emoji reaction on a message (whitelisted
   *  palette, enforced server-side). The resulting UPDATE flows back
   *  through the realtime subscription. */
  async toggleReaction(messageId: string, emoji: string): Promise<void> {
    const { error } = await supabase.rpc('toggle_reaction', {
      p_message_id: messageId,
      p_emoji: emoji,
    });
    if (error) throw error;
  },

  async sendLocation(
    eventId: string,
    senderId: string,
    latitude: number,
    longitude: number,
  ): Promise<Message> {
    const { data, error } = await supabase
      .from('messages')
      .insert({
        event_id: eventId,
        sender_id: senderId,
        type: 'location',
        latitude,
        longitude,
      })
      .select('*')
      .single();
    if (error) throw error;
    return data as Message;
  },

  /** Upload a photo/video to the chat-media bucket, then post the
   *  message. Path: `<event_id>/<timestamp>_<user_id>.<ext>`. */
  async sendMedia(
    eventId: string,
    senderId: string,
    fileUri: string,
    type: 'image' | 'video',
  ): Promise<Message> {
    const ext = fileUri.split('.').pop()?.toLowerCase() ?? (type === 'image' ? 'jpg' : 'mp4');
    const path = `${eventId}/${Date.now()}_${senderId}.${ext}`;
    const response = await fetch(fileUri);
    const blob = await response.arrayBuffer();
    const { error: uploadError } = await supabase.storage
      .from('chat-media')
      .upload(path, blob, {
        contentType: type === 'image' ? `image/${ext === 'jpg' ? 'jpeg' : ext}` : `video/${ext}`,
      });
    if (uploadError) throw uploadError;
    const { data, error } = await supabase
      .from('messages')
      .insert({
        event_id: eventId,
        sender_id: senderId,
        type,
        media_url: path, // private bucket → store the path, sign on read
      })
      .select('*')
      .single();
    if (error) throw error;
    return data as Message;
  },

  /** Mark everything in the chat read by the current user (RPC —
   *  clients have no UPDATE grant on messages). */
  async markRead(eventId: string): Promise<void> {
    const { error } = await supabase.rpc('mark_messages_read', {
      p_event_id: eventId,
    });
    if (error) throw error;
  },

  /** Soft "delete for me". */
  async deleteForMe(messageId: string): Promise<void> {
    const { error } = await supabase.rpc('delete_message_for_me', {
      p_message_id: messageId,
    });
    if (error) throw error;
  },

  /** Host-only: hide a message for everyone. */
  async hide(messageId: string): Promise<void> {
    const { error } = await supabase.rpc('hide_message', { p_message_id: messageId });
    if (error) throw error;
  },

  /** Post the one-time "this chat will be archived soon" system message.
   *  The RPC dedups via `events.archive_warned`, so calling it from
   *  multiple clients (or repeatedly) posts at most once. */
  async postArchiveWarning(eventId: string): Promise<void> {
    const { error } = await supabase.rpc('post_archive_warning', {
      p_event_id: eventId,
    });
    if (error) throw error;
  },

  /** Post the one-time automatic "Who's coming?" poll (fires in the hour
   *  before start). Dedups via `events.coming_poll_created`, so repeated
   *  or concurrent calls post at most once. */
  async ensureComingPoll(eventId: string): Promise<void> {
    const { error } = await supabase.rpc('ensure_coming_poll', {
      p_event_id: eventId,
    });
    if (error) throw error;
  },

  /** Host-only: kick a member out of the event + chat. The DB trigger
   *  posts the "<name> was removed from the event" system message. */
  async removeParticipant(eventId: string, userId: string): Promise<void> {
    const { error } = await supabase.rpc('remove_participant', {
      p_event_id: eventId,
      p_user_id: userId,
    });
    if (error) throw error;
  },

  /** Chat-list previews for a set of chats in one query: newest message
   *  and unread count per event. Bounded at `scanLimit` recent rows
   *  across all chats — the badge saturates rather than the query
   *  growing with history. */
  async previews(
    eventIds: string[],
    viewerId: string,
    scanLimit = 400,
  ): Promise<Map<string, ChatPreview>> {
    const out = new Map<string, ChatPreview>();
    if (eventIds.length === 0) return out;
    const { data, error } = await supabase
      .from('messages')
      .select(
        'id, event_id, sender_id, type, text, media_url, read_by, hidden, created_at, sender:sender_id (display_name)',
      )
      // (reactions / reply_to intentionally omitted — previews don't render them)
      .in('event_id', eventIds)
      .order('created_at', { ascending: false })
      .limit(scanLimit);
    if (error) throw error;
    for (const row of (data ?? []) as unknown as Array<
      Message & { sender: { display_name: string } | null }
    >) {
      const existing = out.get(row.event_id) ?? {
        eventId: row.event_id,
        lastMessage: null,
        lastSender: null,
        unreadCount: 0,
      };
      if (!existing.lastMessage && !row.hidden) {
        existing.lastMessage = row;
        existing.lastSender = row.sender?.display_name ?? null;
      }
      if (
        !row.hidden &&
        row.type !== 'system' &&
        row.sender_id !== viewerId &&
        !row.read_by.includes(viewerId)
      ) {
        existing.unreadCount += 1;
      }
      out.set(row.event_id, existing);
    }
    return out;
  },

  /** Realtime feed for one chat. INSERTs arrive without the sender
   *  embed, so the handler refetches the row by id before invoking the
   *  callback — same enrichment pattern the events store uses. UPDATEs
   *  (read receipts, hides, soft deletes) are forwarded raw.
   *  postgres_changes respects RLS, so non-members receive nothing. */
  subscribe(
    eventId: string,
    handlers: {
      onInsert: (message: MessageWithSender) => void;
      onUpdate?: (message: Message) => void;
    },
  ): RealtimeChannel {
    const channel = openChannel(`mapmeet:chat:${eventId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `event_id=eq.${eventId}`,
        },
        async (payload) => {
          const enriched = await messagesService.getById(
            (payload.new as { id: string }).id,
          );
          if (enriched) handlers.onInsert(enriched);
        },
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
          filter: `event_id=eq.${eventId}`,
        },
        (payload) => {
          handlers.onUpdate?.(payload.new as Message);
        },
      )
      .subscribe();
    return channel;
  },

  /** Realtime feed across ALL chats the viewer can see (RLS-scoped) —
   *  powers the chat list's live previews + unread badges. */
  subscribeAll(onInsert: (message: Message) => void): RealtimeChannel {
    const channel = openChannel('mapmeet:chat:all')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        (payload) => onInsert(payload.new as Message),
      )
      .subscribe();
    return channel;
  },

  unsubscribe(channel: RealtimeChannel): void {
    void supabase.removeChannel(channel);
  },
};
