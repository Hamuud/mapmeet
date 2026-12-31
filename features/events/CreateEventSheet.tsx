import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { BottomSheet, sheetKeyboardOffset } from '@/components/ui/BottomSheet';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { IconButton } from '@/components/ui/IconButton';
import { StepProgress } from '@/components/ui/StepProgress';
import { useToast } from '@/components/ui/Toast';
import { currentBcp47, useT } from '@/i18n';
import { useAuth } from '@/hooks/useAuth';
import { useFocusedFieldVisible } from '@/hooks/useFocusedFieldVisible';
import {
  eventsService,
  parseDailyLimitError,
  type EventQuota,
} from '@/services/events.service';
import { friendshipsService } from '@/services/friendships.service';
import { invitesService } from '@/services/invites.service';
import { useEventsStore } from '@/store/events.store';
import { useModerationStore } from '@/store/moderation.store';
import { useScrollLockStore } from '@/store/scrollLock.store';
import { isEventPast } from '@/utils/eventTime';
import { canRepeatEvents, dailyEventLimit } from '@/utils/roles';
import { appendTag } from '@/utils/tags';
import { eventSchema, type EventInput } from '@/utils/validators';
import type { EventWithCreator, LatLng, ProfileRef } from '@/types';

import { CreatedPanel, type SentInvite } from './create/CreatedPanel';
import { isoDate } from './create/dates';
import { StepReview } from './create/StepReview';
import { StepWhat } from './create/StepWhat';
import { StepWhen } from './create/StepWhen';
import { StepWhere } from './create/StepWhere';
import { StepWho } from './create/StepWho';
import { STEPS, stepIndex } from './create/types';
import { InviteSheet } from './InviteSheet';

const HEIGHT_PCT = 0.92;

type Props = {
  open: boolean;
  onClose: () => void;
  /** Wherever the pending marker currently sits on the map. */
  pendingCoords: LatLng | null;
  /** Bubble up an updated coord (from address search, current location, etc.)
   *  so the map's pending marker moves in sync. */
  onCoordsChange: (coords: LatLng | null) => void;
  /** Close the sheet and put the map in "next tap places the pin" mode. */
  onRequestPickLocation: () => void;
  /** From the finish screen: open the new event on the map. */
  onViewEvent: (eventId: string) => void;
  /** The finish screen was closed: just leave the map at the new pin. */
  onDone: (eventId: string) => void;
  /** From the finish screen: go to the new event's chat. */
  onOpenChat: (eventId: string) => void;
  /** From the finish screen: the private chat an invitation went to. */
  onOpenInvitation: (eventId: string, username: string) => void;
};

/** Today, or tomorrow once today is nearly over. */
function defaultDate(): string {
  return isoDate(new Date().getHours() + 2 > 22 ? 1 : 0);
}

/** Built fresh on every reset rather than frozen at module load — the
 *  app can sit open past midnight, and a default date of "yesterday"
 *  produces an event that is filtered off the map the moment it exists. */
function makeDefaults(): EventInput {
  return {
    title: '',
    description: '',
    emoji: '🎉',
    latitude: 0,
    longitude: 0,
    address: null,
    event_date: defaultDate(),
    // Asked for, never assumed; see StepWhen.
    event_time: '',
    max_participants: null,
    visibility: 'public',
    pin_color: null,
    pin_effect: 'none',
    pin_effect_emoji: null,
    tags: [],
    repeat: 'none',
  };
}

/** When the next marker slot opens up. Day + time rather than a
 *  countdown: a rolling window can free up 23 hours from now, and
 *  "in 23 hours" is harder to act on than "tomorrow, 09:14". */
function formatSlotTime(iso: string): string {
  return new Date(iso).toLocaleString(currentBcp47(), {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Create an event: five screens with one question each, then a finish
 *  screen that says it worked and offers what people do next.
 *
 *  Two bits of state deserve the explanation:
 *
 *  - `step` survives the sheet closing, because the location step can
 *    close it deliberately: "Choose on the map" hands the map a tap
 *    handler and the map reopens us afterwards. `pickingRef` is how we
 *    tell that round trip apart from a real dismissal, which does reset.
 *  - The form is reset on genuine close, so closing asks first once there
 *    is something to lose. */
export function CreateEventSheet({
  open,
  onClose,
  pendingCoords,
  onCoordsChange,
  onRequestPickLocation,
  onViewEvent,
  onDone,
  onOpenChat,
  onOpenInvitation,
}: Props) {
  const t = useT();
  const toast = useToast();
  const { session } = useAuth();
  const upsertEvent = useEventsStore((s) => s.upsertEvent);
  const role = useModerationStore((s) => s.role);
  const viewerId = session?.user.id ?? null;

  const [step, setStep] = useState(0);
  // Friends to ask. They are picked before the event exists, so this is a
  // plain list until the event is created and the invitations go out.
  const [friends, setFriends] = useState<ProfileRef[] | null>(null);
  const [invited, setInvited] = useState<ProfileRef[]>([]);
  const [created, setCreated] = useState<{
    event: EventWithCreator;
    invites: SentInvite[];
  } | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  // Fixing one answer from the review: the next tap returns there instead
  // of walking through every step again.
  const [fixing, setFixing] = useState(false);
  const [audience, setAudience] = useState<'none' | 'missing' | 'chosen'>('none');
  const [quota, setQuota] = useState<EventQuota | null>(null);
  const pickingRef = useRef(false);
  const pendingTag = useRef('');
  const placeSearching = useRef(false);
  const [askTime, setAskTime] = useState(0);
  const scrollRef = useRef<ScrollView>(null);
  const { height: winHeight } = useWindowDimensions();
  const keepFieldVisible = useFocusedFieldVisible(scrollRef);
  const scrollLocked = useScrollLockStore((s) => s.locked);

  const form = useForm<EventInput>({
    resolver: zodResolver(eventSchema),
    defaultValues: makeDefaults(),
  });
  const {
    handleSubmit,
    reset,
    setValue,
    getValues,
    trigger,
    formState: { isSubmitting },
  } = form;

  // Sync the form's lat/lng with whatever pendingCoords the parent owns.
  useEffect(() => {
    if (!open) return;
    if (pendingCoords) {
      // If the parent moved the pin somewhere the form didn't already
      // point (map long-press / pick mode), the searched-address label
      // no longer describes the pin — drop it. When the sync comes from
      // the address search itself, coords are equal and the label stays.
      const moved =
        Math.abs((getValues('latitude') ?? 0) - pendingCoords.latitude) > 1e-9 ||
        Math.abs((getValues('longitude') ?? 0) - pendingCoords.longitude) > 1e-9;
      setValue('latitude', pendingCoords.latitude);
      setValue('longitude', pendingCoords.longitude);
      if (moved) setValue('address', null);
    }
  }, [open, pendingCoords, setValue, getValues]);

  // Clear the draft on a real dismissal, but not on the pick-on-map
  // round trip — see the component doc.
  useEffect(() => {
    if (open) {
      pickingRef.current = false;
      return;
    }
    if (pickingRef.current) return;
    reset(makeDefaults());
    setStep(0);
    setFixing(false);
    setAudience('none');
    setInvited([]);
    setCreated(null);
    setInviteOpen(false);
  }, [open, reset]);

  // Ready before the step that needs it. An empty list on failure: the
  // step then points to the invite link, which still works.
  useEffect(() => {
    if (!open || !viewerId) return;
    let alive = true;
    friendshipsService
      .listFriends(viewerId)
      .then((rows) => {
        if (alive) setFriends(rows.map((r) => r.other));
      })
      .catch(() => {
        if (alive) setFriends((prev) => prev ?? []);
      });
    return () => {
      alive = false;
    };
  }, [open, viewerId]);

  // How many markers are left in the rolling 24h window. Re-read on
  // every open rather than cached: the window slides, and the account
  // may have pinned from another device since.
  //
  // A failed call leaves `quota` null, which shows no counter and blocks
  // nothing — the DB trigger is the actual cap, so an offline device
  // should be refused by the server rather than by a fetch that didn't
  // land.
  useEffect(() => {
    if (!open) return;
    let alive = true;
    void eventsService.myQuota().then((q) => {
      if (alive) setQuota(q);
    });
    return () => {
      alive = false;
    };
  }, [open]);

  const goToStep = (next: number) => {
    Keyboard.dismiss();
    setStep(next);
    // A step change is a new screen, not a scroll — jump, don't glide.
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  const current = STEPS[step] ?? STEPS[0]!;
  const following = STEPS[step + 1];

  // null for staff (no cap) and while the quota call is in flight.
  const remaining =
    quota && quota.max !== null ? Math.max(0, quota.max - quota.used) : null;
  const atLimit = remaining === 0;

  const goNext = async () => {
    const ok = await trigger([...current.fields]);
    if (!ok) {
      if (current.id === 'when' && !getValues('event_time')) setAskTime((n) => n + 1);
      return;
    }
    // zod can't catch this: (0, 0) is a perfectly valid coordinate, so
    // "never picked a location" has to be checked by hand.
    if (current.id === 'where') {
      if (placeSearching.current) {
        toast.show(t('createEvent.finishSearch'), 'info');
        return;
      }
      const { latitude, longitude } = getValues();
      if (!latitude || !longitude) {
        toast.show(t('createEvent.pickLocationFirst'), 'error');
        return;
      }
    }
    // The map hides an event an hour after it starts, so one in the past
    // would be created and never seen. The step says why in red.
    if (current.id === 'when' && isEventPast(getValues())) {
      toast.show(t('createEvent.pastBlocked'), 'error');
      return;
    }
    if (current.id === 'who' && audience !== 'chosen') {
      setAudience('missing');
      scrollRef.current?.scrollTo({ y: 0, animated: true });
      return;
    }
    if (fixing) {
      setFixing(false);
      goToStep(STEPS.length - 1);
      return;
    }
    goToStep(Math.min(step + 1, STEPS.length - 1));
  };

  const goBack = () => goToStep(Math.max(step - 1, 0));

  const requestPickLocation = () => {
    // Tell the close effect this dismissal is ours, so the draft and the
    // current step survive the trip out to the map.
    pickingRef.current = true;
    Keyboard.dismiss();
    onRequestPickLocation();
  };

  const toggleFriend = (friend: ProfileRef) =>
    setInvited((prev) =>
      prev.some((f) => f.id === friend.id)
        ? prev.filter((f) => f.id !== friend.id)
        : [...prev, friend],
    );

  /** Every way out of the sheet: the ×, the backdrop, a swipe down, the
   *  Android back button. */
  const requestClose = () => {
    if (isSubmitting) return;
    Keyboard.dismiss();
    if (created) {
      onDone(created.event.id);
      return;
    }
    if (getValues('title').trim()) {
      setConfirmDiscard(true);
      return;
    }
    onClose();
  };

  const onSubmit = async (values: EventInput) => {
    if (!session) return;
    if (!values.latitude || !values.longitude) {
      toast.show(t('createEvent.pickLocationFirst'), 'error');
      goToStep(stepIndex('where'));
      return;
    }
    const tags = appendTag(values.tags, pendingTag.current);
    try {
      const inserted = await eventsService.create({
        creator_id: session.user.id,
        title: values.title,
        description: values.description || null,
        emoji: values.emoji,
        latitude: values.latitude,
        longitude: values.longitude,
        address: values.address ?? null,
        event_date: values.event_date,
        event_time: values.event_time,
        max_participants: values.max_participants ?? null,
        visibility: values.visibility,
        pin_color: values.pin_color,
        pin_effect: values.pin_effect,
        pin_effect_emoji: values.pin_effect_emoji,
        // Left out when empty, so the row takes the table's default.
        ...(tags.length > 0 ? { tags } : null),
      });
      // Auto-join the creator — they're always attending their own event, and
      // seeing an active "Join" button for it in the preview was confusing.
      await eventsService.join(inserted.id, session.user.id);

      // Repeating is a second step on purpose: the event above is an
      // ordinary event in every respect, and this turns it into the
      // first of a series. Failing here must not lose the event they
      // just created, so it is reported and swallowed rather than
      // thrown — they still have their Wednesday, just not the rest.
      if (values.repeat !== 'none' && canRepeatEvents(role)) {
        try {
          await eventsService.setRepeat(inserted.id, values.repeat);
        } catch {
          toast.show(t('createEvent.repeatFailed'), 'error');
        }
      }

      const event: EventWithCreator = {
        ...inserted,
        creator: {
          id: session.user.id,
          username: (session.user.user_metadata?.username as string | undefined) ?? 'you',
          display_name:
            (session.user.user_metadata?.display_name as string | undefined) ?? 'You',
          avatar_url:
            (session.user.user_metadata?.avatar_url as string | undefined) ?? null,
          // Carry the viewer's own role onto the optimistic stub, or
          // resolvePinStyle treats the creator as unentitled and the new
          // pin flashes plain until the realtime row arrives.
          role,
        },
        participant_count: 1,
        is_joined: true,
      };
      upsertEvent(event);

      // The event is safe by now. An invitation that doesn't go through is
      // shown next to that friend on the finish screen, not as a failure.
      const { sent } = await invitesService.sendToFriends(
        event.id,
        invited.map((f) => f.id),
      );
      setCreated({
        event,
        invites: invited.map((friend) => ({ friend, ok: sent.includes(friend.id) })),
      });
    } catch (e) {
      // The cap is enforced by a DB trigger, so it can fire even when the
      // pre-flight said there was room — two devices, or a window that
      // slid between the check and the insert. Swap the wizard for the
      // limit panel so the refusal is explained rather than just refused.
      const capped = parseDailyLimitError(e);
      if (capped) {
        setQuota({
          used: capped.limit,
          max: capped.limit,
          resetsAt: capped.resetsAt,
        });
        toast.show(
          t('createEvent.limitToast', { when: formatSlotTime(capped.resetsAt) }),
          'error',
        );
        return;
      }
      toast.show(e instanceof Error ? e.message : t('createEvent.failed'), 'error');
    }
  };

  const isLast = !following;

  return (
    <>
      <BottomSheet open={open} onClose={requestClose} heightPct={HEIGHT_PCT} desktopRail>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={sheetKeyboardOffset(winHeight, HEIGHT_PCT)}
          className="flex-1"
        >
          {/* Always visible, however far the step scrolls: where you are,
            and the way out. */}
          <View className="gap-3 pb-3">
            <View className="flex-row items-center justify-between">
              <Text className="text-[17px] font-semibold text-text-light dark:text-text-dark">
                {created ? '' : t('createEvent.title')}
              </Text>
              {created ? (
                <PrimaryButton
                  label={t('common.done')}
                  variant="ghost"
                  onPress={requestClose}
                />
              ) : (
                <IconButton
                  icon="close"
                  onPress={requestClose}
                  accessibilityLabel={t('common.close')}
                />
              )}
            </View>

            {atLimit || created ? null : (
              <StepProgress
                index={step}
                total={STEPS.length}
                label={t('createEvent.stepOf', { n: step + 1, total: STEPS.length })}
                stepName={t(current.name)}
                onJump={goToStep}
                jumpLabel={(n) => t('createEvent.goToStep', { n })}
              />
            )}

            {/* Only for a capped account, and only once it is about to
              matter. A counter on every event is one more thing to read. */}
            {remaining === 1 && !created && quota?.max != null ? (
              <Text className="text-[13px] text-muted-light dark:text-muted-dark">
                {t('createEvent.quotaLeft', {
                  count: remaining,
                  total: quota.max,
                })}
              </Text>
            ) : null}
          </View>

          {created ? (
            <CreatedPanel
              event={created.event}
              invites={created.invites}
              onOpenChat={() => onOpenChat(created.event.id)}
              onOpenInvitation={(username) =>
                onOpenInvitation(created.event.id, username)
              }
              onInvite={() => setInviteOpen(true)}
              onViewOnMap={() => onViewEvent(created.event.id)}
            />
          ) : atLimit ? (
            <LimitPanel
              limit={quota?.max ?? 0}
              resetsAt={quota?.resetsAt ?? null}
              // Driven by the cap the server actually returned rather than
              // by the local role: the moderation store may not have
              // refreshed yet, and telling a subscriber to subscribe is
              // worse than saying nothing.
              showPremiumHint={
                quota?.max != null && quota.max < (dailyEventLimit('premium') ?? 0)
              }
              onClose={onClose}
            />
          ) : (
            <>
              <ScrollView
                ref={scrollRef}
                {...keepFieldVisible}
                className="flex-1"
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ paddingTop: 18, paddingBottom: 24 }}
                showsVerticalScrollIndicator={false}
                // Frozen while the Style step's colour picker is being
                // dragged. Its square is a vertical drag too, and iOS
                // scrolls natively without asking the responder system
                // first, so the sheet used to slide away under the finger
                // choosing a brightness.
                scrollEnabled={!scrollLocked}
              >
                {current.id === 'what' ? (
                  <StepWhat form={form} onNext={() => void goNext()} />
                ) : null}
                {current.id === 'when' ? (
                  <StepWhen form={form} askTime={askTime} />
                ) : null}
                {current.id === 'where' ? (
                  <StepWhere
                    form={form}
                    onCoordsChange={onCoordsChange}
                    onRequestPickLocation={requestPickLocation}
                    searchingRef={placeSearching}
                  />
                ) : null}
                {current.id === 'who' ? (
                  <StepWho
                    form={form}
                    audienceChosen={audience === 'chosen'}
                    audienceMissing={audience === 'missing'}
                    onChooseAudience={(v) => {
                      setValue('visibility', v);
                      setAudience('chosen');
                    }}
                    friends={friends}
                    invited={invited}
                    onToggleFriend={toggleFriend}
                  />
                ) : null}
                {current.id === 'review' ? (
                  <StepReview
                    form={form}
                    invited={invited}
                    pendingTag={pendingTag}
                    scrollRef={scrollRef}
                    onJump={(n) => {
                      setFixing(true);
                      goToStep(n);
                    }}
                  />
                ) : null}
              </ScrollView>

              {/* Docked footer: one big button that says where it leads. The
                first step has nothing to go back to, so it stands alone. */}
              <View
                className={[
                  'flex-row gap-3 pt-3',
                  // The last step scrolls, so its cut needs an edge.
                  isLast ? 'border-t border-border-light dark:border-border-dark' : '',
                ].join(' ')}
              >
                {step > 0 && !fixing ? (
                  <PrimaryButton
                    label={t('common.back')}
                    variant="secondary"
                    size="lg"
                    onPress={goBack}
                    disabled={isSubmitting}
                  />
                ) : null}
                <View className="flex-1">
                  <PrimaryButton
                    label={
                      fixing
                        ? t('createEvent.saveChange')
                        : following
                          ? t('createEvent.next', { step: t(following.next) })
                          : t(
                              invited.length > 0
                                ? 'createEvent.submitInvite'
                                : 'createEvent.submit',
                            )
                    }
                    variant="accent"
                    size="lg"
                    onPress={isLast ? handleSubmit(onSubmit) : () => void goNext()}
                    loading={isSubmitting}
                    fullWidth
                  />
                </View>
              </View>
            </>
          )}
        </KeyboardAvoidingView>

        <ConfirmationDialog
          open={confirmDiscard}
          title={t('createEvent.discardTitle')}
          message={t('createEvent.discardMessage')}
          confirmLabel={t('createEvent.discard')}
          cancelLabel={t('createEvent.keepEditing')}
          destructive
          onConfirm={() => {
            setConfirmDiscard(false);
            onClose();
          }}
          onCancel={() => setConfirmDiscard(false)}
        />
      </BottomSheet>

      <InviteSheet
        open={open && inviteOpen}
        event={created?.event ?? null}
        viewerId={viewerId}
        onClose={() => setInviteOpen(false)}
        onInvited={(friend) =>
          setCreated(
            (prev) =>
              prev && {
                ...prev,
                invites: [
                  ...prev.invites.filter((i) => i.friend.id !== friend.id),
                  { friend, ok: true },
                ],
              },
          )
        }
      />
    </>
  );
}

/** What the wizard turns into once the account has spent its markers for
 *  the window. It replaces the steps rather than sitting in front of
 *  them: there is nothing useful to fill in, and letting someone write a
 *  whole event only to be refused on the last screen is the version of
 *  this that generates support mail. */
function LimitPanel({
  limit,
  resetsAt,
  showPremiumHint,
  onClose,
}: {
  limit: number;
  resetsAt: string | null;
  showPremiumHint: boolean;
  onClose: () => void;
}) {
  const t = useT();
  const premiumLimit = dailyEventLimit('premium');

  return (
    <View className="flex-1 justify-center gap-3 px-1 pb-4">
      <View className="h-12 w-12 items-center justify-center rounded-2xl bg-warning-light/10 dark:bg-warning-dark/15">
        <Icon name="time-outline" size={24} tone="warning" />
      </View>

      <Text className="text-[22px] font-bold leading-7 text-text-light dark:text-text-dark">
        {t('createEvent.limitTitle')}
      </Text>

      <Text className="text-[15px] leading-snug text-ink2-light dark:text-ink2-dark">
        {t('createEvent.limitBody', { count: limit })}
      </Text>

      {resetsAt ? (
        <View className="gap-0.5 rounded-2xl bg-elevated-light px-4 py-3 dark:bg-elevated-dark">
          <Text className="text-[13px] font-semibold text-muted-light dark:text-muted-dark">
            {t('createEvent.limitAgainAt')}
          </Text>
          <Text className="text-[15px] font-semibold text-text-light dark:text-text-dark">
            {formatSlotTime(resetsAt)}
          </Text>
        </View>
      ) : null}

      {showPremiumHint && premiumLimit !== null ? (
        <Text className="text-[13px] leading-snug text-muted-light dark:text-muted-dark">
          {t('createEvent.limitPremium', { count: premiumLimit })}
        </Text>
      ) : null}

      <PrimaryButton
        label={t('common.close')}
        variant="secondary"
        onPress={onClose}
        fullWidth
        className="mt-2"
      />
    </View>
  );
}
