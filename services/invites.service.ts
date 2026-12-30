import { dmsService } from './dms.service';
import { supabase } from './supabase';
import type { ProfileRef } from '@/types';

/** Someone the viewer has invited to an event from inside the app. */
export type Invitee = ProfileRef & { invited_at: string };

/** Which event a token belongs to. Tokens never change hands, so each is
 *  looked up at most once per session. */
const eventByToken = new Map<string, string | null>();

export type InvitePreview = {
  event_id: string;
  event_title: string;
  event_emoji: string;
  event_date: string;
  event_time: string;
  event_address: string | null;
  event_image_url: string | null;
  inviter_display_name: string;
  inviter_username: string;
  expires_at: string;
  expired: boolean;
};

export const invitesService = {
  /** Mint a 24h invite token for an event. Only the host or a
   *  participant can. Server enforces this — the check here is only
   *  the resulting error message. */
  async create(eventId: string): Promise<string> {
    const { data, error } = await supabase.rpc('create_event_invite', {
      p_event_id: eventId,
    });
    if (error) throw error;
    const token = data as string;
    eventByToken.set(token, eventId);
    return token;
  },

  /** Invite friends to an event: each gets a card in their direct chat
   *  with you, with an Accept button on it. Returns who it reached, so
   *  the caller can say so — one blocked or failed send must not hide
   *  that the others went through. */
  async sendToFriends(
    eventId: string,
    friendIds: string[],
  ): Promise<{ sent: string[]; failed: string[] }> {
    const sent: string[] = [];
    const failed: string[] = [];
    if (friendIds.length === 0) return { sent, failed };
    let token: string;
    try {
      token = await this.create(eventId);
    } catch {
      return { sent, failed: [...friendIds] };
    }
    for (const id of friendIds) {
      try {
        await dmsService.sendInvite(id, token);
        sent.push(id);
      } catch {
        failed.push(id);
      }
    }
    return { sent, failed };
  },

  /** Friends the viewer has already invited to this event, newest first.
   *  `since` is when the event was created. */
  async listInvitees(
    eventId: string,
    viewerId: string,
    since: string,
  ): Promise<Invitee[]> {
    return (await this.listInviteesByEvent([eventId], viewerId, since))[eventId] ?? [];
  },

  /** The same for several events at once.
   *
   *  Read back from the invitation cards themselves: they are the only
   *  record of who was asked, and reading your own chats needs no extra
   *  access. */
  async listInviteesByEvent(
    eventIds: string[],
    viewerId: string,
    since: string,
  ): Promise<Record<string, Invitee[]>> {
    const { data, error } = await supabase
      .from('dm_messages')
      .select('dm_id, event_invite_token, created_at')
      .eq('sender_id', viewerId)
      .eq('type', 'invite')
      .gte('created_at', since)
      .order('created_at', { ascending: false })
      .limit(100);
    if (error) throw error;
    const rows = (data ?? []) as {
      dm_id: string;
      event_invite_token: string | null;
      created_at: string;
    }[];

    const unknown = [
      ...new Set(
        rows
          .map((r) => r.event_invite_token)
          .filter((tok): tok is string => !!tok && !eventByToken.has(tok)),
      ),
    ];
    await Promise.all(
      unknown.map(async (tok) => {
        const preview = await this.preview(tok);
        eventByToken.set(tok, preview?.event_id ?? null);
      }),
    );

    // event → chat → when. Newest first, so the first one seen wins.
    const wanted = new Set(eventIds);
    const invitedAt = new Map<string, Map<string, string>>();
    const roomIds = new Set<string>();
    for (const r of rows) {
      const eventId = r.event_invite_token && eventByToken.get(r.event_invite_token);
      if (!eventId || !wanted.has(eventId)) continue;
      const chats = invitedAt.get(eventId) ?? new Map<string, string>();
      if (!chats.has(r.dm_id)) chats.set(r.dm_id, r.created_at);
      invitedAt.set(eventId, chats);
      roomIds.add(r.dm_id);
    }
    if (roomIds.size === 0) return {};

    const { data: rooms, error: roomsError } = await supabase
      .from('dms')
      .select(
        `id,
         a:user_a (id, username, display_name, avatar_url, role),
         b:user_b (id, username, display_name, avatar_url, role)`,
      )
      .in('id', [...roomIds]);
    if (roomsError) throw roomsError;
    const friendIn = new Map(
      ((rooms ?? []) as unknown as { id: string; a: ProfileRef; b: ProfileRef }[]).map(
        (room) => [room.id, room.a.id === viewerId ? room.b : room.a],
      ),
    );
    const out: Record<string, Invitee[]> = {};
    for (const [eventId, chats] of invitedAt) {
      out[eventId] = [...chats].flatMap(([dmId, invited_at]) => {
        const friend = friendIn.get(dmId);
        return friend ? [{ ...friend, invited_at }] : [];
      });
    }
    return out;
  },

  /** Read the event details for an invite link (no auth needed beyond
   *  the token itself — the token IS the credential). Returns null if
   *  the token is bogus. */
  async preview(token: string): Promise<InvitePreview | null> {
    const { data, error } = await supabase.rpc('get_event_invite', {
      p_token: token,
    });
    if (error) throw error;
    return ((data as InvitePreview[] | null) ?? [])[0] ?? null;
  },

  /** Accept an invite — joins the event. Returns the event id so the
   *  caller can route to the event's chat. */
  async accept(token: string): Promise<string> {
    const { data, error } = await supabase.rpc('accept_event_invite', {
      p_token: token,
    });
    if (error) throw error;
    return data as string;
  },

  /** App origin including the /mapmeet base path on GitHub Pages. */
  baseUrl(): string {
    return typeof window !== 'undefined' && window.location
      ? `${window.location.origin}${
          window.location.pathname.startsWith('/mapmeet') ? '/mapmeet' : ''
        }`
      : 'https://hamuud.github.io/mapmeet';
  },

  /** Public share URL for an EVENT invite — mirrors `/invite/[token]`. */
  shareUrl(token: string): string {
    return `${this.baseUrl()}/invite/${token}`;
  },

  /** Public share URL for a GROUP invite — mirrors `/group-invite/[token]`. */
  groupShareUrl(token: string): string {
    return `${this.baseUrl()}/group-invite/${token}`;
  },
};
