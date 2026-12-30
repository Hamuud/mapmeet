import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EventCard } from '@/components/events/EventCard';
import { ScreenColumn } from '@/components/ui/ScreenColumn';
import { useTabBarInset } from '@/components/ui/FloatingTabBar';
import { Chip } from '@/components/ui/Chip';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Icon, type IconName } from '@/components/ui/Icon';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { GuestGate } from '@/features/auth/GuestGate';
import { useToast } from '@/components/ui/Toast';
import { DirectionsSheet } from '@/features/events/DirectionsSheet';
import { EditEventSheet } from '@/features/events/EditEventSheet';
import { EventPreviewSheet } from '@/features/events/EventPreviewSheet';
import { InviteSheet } from '@/features/events/InviteSheet';
import { PastEventSheet } from '@/features/events/PastEventSheet';
import { useT } from '@/i18n';
import { useAuth } from '@/hooks/useAuth';
import { inviteeNames, useInviteesByEvent } from '@/hooks/useInvitees';
import { useIsDesktop } from '@/hooks/useIsDesktop';
import { useLocation } from '@/hooks/useLocation';
import { eventsService } from '@/services/events.service';
import { useEventsStore } from '@/store/events.store';
import { useSavedStore } from '@/store/saved.store';
import { distanceKm, formatDistance } from '@/utils/distance';
import { isEventPast } from '@/utils/eventTime';
import type { EventWithCreator } from '@/types';

type Tab = 'created' | 'joined' | 'saved' | 'nearby' | 'past';

const RADII_KM = [1, 5, 10, 25, 50] as const;
type Radius = (typeof RADII_KM)[number];

/** How long a new event is marked as new. */
const NEW_FOR_MS = 10 * 60_000;

/** Switch to the Map tab and fly to a pin.
 *
 *  `navigate`, not `push`: pushing a tab route stacks a second copy of
 *  the whole tab navigator — and with it a second live MapView — on top
 *  of the one already mounted. */
function openMapWithEvent(id: string) {
  useEventsStore.getState().focusEvent(id);
  router.navigate('/(tabs)/map');
}

/** The pin on the map, with its card open. */
function openEventOnMap(id: string) {
  useEventsStore.getState().selectEvent(id);
  openMapWithEvent(id);
}

function soonestFirst(a: EventWithCreator, b: EventWithCreator): number {
  return `${a.event_date}T${a.event_time}`.localeCompare(
    `${b.event_date}T${b.event_time}`,
  );
}

function openChat(id: string) {
  router.navigate({ pathname: '/chat/[id]', params: { id } });
}

function goToMap() {
  router.navigate('/(tabs)/map');
}

export default function MyEventsScreen() {
  const t = useT();

  return (
    <ErrorBoundary where={t('boundary.myEvents')}>
      <MyEventsBody />
    </ErrorBoundary>
  );
}

function MyEventsBody() {
  const t = useT();
  const toast = useToast();
  const { profile } = useAuth();
  const { session } = useAuth();
  const isGuest = !session;
  const { coords, status: locStatus, request: requestLocation } = useLocation();
  const events = useEventsStore((s) => s.events);
  const savedIds = useSavedStore((s) => s.ids);
  const toggleSaved = useSavedStore((s) => s.toggle);
  const removeEvent = useEventsStore((s) => s.removeEvent);
  const patchEvent = useEventsStore((s) => s.patchEvent);
  const syncViewport = useEventsStore((s) => s.syncViewport);
  const tabBarInset = useTabBarInset();
  const [tab, setTab] = useState<Tab>('created');
  const [radius, setRadius] = useState<Radius>(5);
  const [editEvent, setEditEvent] = useState<EventWithCreator | null>(null);
  const [openedId, setOpenedId] = useState<string | null>(null);
  const [inviteTo, setInviteTo] = useState<EventWithCreator | null>(null);
  const [directionsTo, setDirectionsTo] = useState<EventWithCreator | null>(null);
  const isDesktop = useIsDesktop();
  const [pastEvent, setPastEvent] = useState<EventWithCreator | null>(null);
  const [pendingDelete, setPendingDelete] = useState<EventWithCreator | null>(null);

  // Ticks every minute so the "past" bucket re-partitions without
  // requiring a full re-fetch — an event that crosses the 1h grace
  // cutoff while the tab is open moves into Past within a minute.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  // Imported events live in the store per-viewport, which the map fills
  // in. Nearby has to work on its own too (open the app → Events →
  // Nearby, never touching the map), so it loads the box around the
  // chosen radius itself. 1° lat ≈ 111 km; longitude degrees shrink
  // toward the poles, hence the cos(lat) correction.
  useEffect(() => {
    if (tab !== 'nearby' || !coords) return;
    const dLat = radius / 111;
    const dLng =
      radius / (111 * Math.max(0.01, Math.cos((coords.latitude * Math.PI) / 180)));
    void syncViewport(
      {
        minLat: coords.latitude - dLat,
        maxLat: coords.latitude + dLat,
        minLng: coords.longitude - dLng,
        maxLng: coords.longitude + dLng,
      },
      profile?.id ?? null,
    );
  }, [tab, coords, radius, syncViewport, profile?.id]);

  const valid = useMemo(
    () => events.filter((e): e is EventWithCreator => !!e && !!e.id),
    [events],
  );

  /** For nearby: pair every event with its distance so we can sort +
   *  filter + render distance labels off the same pass. Past events
   *  are dropped here too — they're only useful in the Past bucket. */
  const nearby = useMemo(() => {
    if (!coords) return [];
    return valid
      .filter((e) => !isEventPast(e, now))
      .map((event) => ({
        event,
        km: distanceKm(coords, {
          latitude: event.latitude,
          longitude: event.longitude,
        }),
      }))
      .filter(({ km }) => km <= radius)
      .sort((a, b) => a.km - b.km);
  }, [valid, coords, radius, now]);

  // Tapping an event opens it right here, so closing it leaves you in the
  // list you were reading. A wide screen has the map's side panel for it.
  const openEvent = (id: string) => {
    if (isDesktop) openEventOnMap(id);
    else setOpenedId(id);
  };
  const opened = valid.find((e) => e.id === openedId) ?? null;

  const created = useMemo(() => {
    if (!profile) return [];
    return valid
      .filter((e) => e.creator_id === profile.id)
      .filter((e) => !isEventPast(e, now))
      .sort(soonestFirst);
  }, [valid, profile, now]);

  // Just created: bring it into view. The list is in date order, so a new
  // event is rarely at the top.
  const listRef = useRef<FlatList<EventWithCreator>>(null);
  const listTarget = useEventsStore((s) => s.listTarget);
  useEffect(() => {
    if (!listTarget) return;
    if (tab !== 'created') {
      setTab('created');
      return;
    }
    const index = created.findIndex((e) => e.id === listTarget.id);
    if (index < 0) return;
    useEventsStore.getState().showInList(null);
    if (listTarget.open && !isDesktop) setOpenedId(listTarget.id);
    listRef.current?.scrollToIndex({ index, animated: false, viewOffset: 4 });
  }, [listTarget, tab, created, isDesktop]);

  // Not your own: hosting counts as joining in the data, but nobody would
  // look for their own event here.
  const joined = useMemo(() => {
    return valid
      .filter((e) => e.is_joined === true && e.creator_id !== profile?.id)
      .filter((e) => !isEventPast(e, now))
      .sort(soonestFirst);
  }, [valid, profile, now]);

  const { waiting, reload: reloadInvitees } = useInviteesByEvent(
    created,
    profile?.id ?? null,
  );
  // Friends are also invited from the map and from chats.
  useFocusEffect(
    useCallback(() => {
      void reloadInvitees();
    }, [reloadInvitees]),
  );

  /** Bookmarks. Past ones drop out on their own — a saved event that has
   *  already happened is a missed one, and leaving it at the top of the
   *  list to be scrolled past every day is a small daily reproach. */
  const saved = useMemo(() => {
    return valid
      .filter((e) => !!savedIds[e.id])
      .filter((e) => !isEventPast(e, now))
      .sort(soonestFirst);
  }, [valid, savedIds, now]);

  /** Past bucket = anything the viewer created OR joined that's now
   *  past the 1h grace. `valid` is already unique by id, so filtering
   *  on the OR predicate can't produce duplicates — earlier versions
   *  built this from `[...mine, ...joined]`, which double-counted the
   *  creator's own events (they auto-join at create time) and blew up
   *  the FlatList with two children under the same key. Sorted
   *  newest-first so the last thing that ended sits at the top. */
  const past = useMemo(() => {
    if (!profile) return [];
    return valid
      .filter((e) => (e.creator_id === profile.id || e.is_joined) && isEventPast(e, now))
      .sort((a, b) =>
        `${b.event_date}T${b.event_time}`.localeCompare(
          `${a.event_date}T${a.event_time}`,
        ),
      );
  }, [valid, profile, now]);

  /** Join / leave straight from the list — no map round-trip needed.
   *  Optimistic (patchEvent flips is_joined + count immediately); rolls
   *  back and surfaces a friendly message if the DB rejects it (e.g. the
   *  event filled up between render and tap). Mirrors the peek sheet. */
  const handleJoinToggle = useCallback(
    async (event: EventWithCreator) => {
      if (!profile) return;
      const wasJoined = !!event.is_joined;
      const isFull =
        event.max_participants != null &&
        event.participant_count >= event.max_participants;
      if (!wasJoined && isFull) {
        toast.show(t('events.full'), 'info');
        return;
      }
      patchEvent(event.id, {
        is_joined: !wasJoined,
        participant_count: Math.max(0, event.participant_count + (wasJoined ? -1 : 1)),
      });
      try {
        if (wasJoined) await eventsService.leave(event.id, profile.id);
        else await eventsService.join(event.id, profile.id);
      } catch (e) {
        patchEvent(event.id, {
          is_joined: wasJoined,
          participant_count: event.participant_count,
        });
        const raw = e instanceof Error ? e.message : '';
        toast.show(
          /is full/i.test(raw)
            ? t('events.justFilled')
            : raw || t('events.couldNotUpdate'),
          'error',
        );
      }
    },
    [profile, patchEvent, toast],
  );

  /** Un-bookmark from the Saved list. No confirmation: it is one tap to
   *  put back, and a dialog for "never mind" is heavier than the act. */
  const handleUnsave = useCallback(
    async (event: EventWithCreator) => {
      if (!profile) return;
      try {
        await toggleSaved(event.id, profile.id);
      } catch {
        toast.show(t('saved.failed'), 'error');
      }
    },
    [profile, toggleSaved, toast, t],
  );

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const target = pendingDelete;
    setPendingDelete(null);
    try {
      await eventsService.remove(target.id);
      removeEvent(target.id);
      toast.show(t('events.deleted'), 'success');
    } catch (e) {
      toast.show(e instanceof Error ? e.message : t('events.couldNotDelete'), 'error');
    }
  };

  const tabs: { key: Tab; label: string; count: number | null }[] = [
    { key: 'created', label: t('events.tabCreated'), count: created.length },
    { key: 'joined', label: t('events.tabJoined'), count: joined.length },
    { key: 'saved', label: t('events.tabSaved'), count: saved.length },
    { key: 'nearby', label: t('events.tabNearby'), count: coords ? nearby.length : null },
    { key: 'past', label: t('events.tabPast'), count: past.length },
  ];

  // Every hook above has already run: this refusal has to sit
  // below them or the screen would break the rules of hooks the
  // first time a guest opens it.
  if (isGuest) return <GuestGate reason="events" />;

  return (
    <SafeAreaView
      className="flex-1 bg-surface-light dark:bg-surface-dark"
      edges={['top']}
    >
      <ScreenColumn>
        <View className="flex-row items-center justify-between px-5 pt-2">
          <Text
            accessibilityRole="header"
            className="text-[32px] font-bold leading-[38px] text-text-light dark:text-text-dark"
          >
            {t('events.title')}
          </Text>
          <PrimaryButton
            label={t('events.new')}
            variant="accent"
            size="sm"
            leftIcon={<Icon name="add" size={18} tone="white" />}
            onPress={() => {
              useEventsStore.getState().requestCreate(true);
              goToMap();
            }}
          />
        </View>
        {/* Chips, not a segmented control: five labels don't fit equal
            fifths of a phone, least of all in Ukrainian. */}
        <View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 12, gap: 8 }}
          >
            {tabs.map(({ key, label, count }) => (
              <Chip
                key={key}
                label={tab === key && count != null ? `${label}  ${count}` : label}
                selected={tab === key}
                onPress={() => setTab(key)}
              />
            ))}
          </ScrollView>
        </View>

        {/* Nearby subheader — radius chips + status. */}
        {tab === 'nearby' ? (
          <View className="px-5 pb-2 pt-1">
            <View className="mb-2 flex-row items-center justify-between">
              <Text className="text-[13px] font-semibold text-muted-light dark:text-muted-dark">
                {t('events.radius')}
              </Text>
              <Text className="text-[13px] font-semibold text-muted-light dark:text-muted-dark">
                {coords
                  ? t('events.withinRadius', { n: nearby.length, km: radius })
                  : locStatus === 'requesting'
                    ? t('events.locating')
                    : t('events.noLocation')}
              </Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 6, paddingRight: 8 }}
            >
              {RADII_KM.map((r) => (
                <Chip
                  key={r}
                  label={`${r} km`}
                  selected={r === radius}
                  onPress={() => setRadius(r)}
                />
              ))}
            </ScrollView>
          </View>
        ) : null}

        {/* List */}
        {tab === 'nearby' ? (
          <FlatList
            data={nearby}
            keyExtractor={({ event }) => event.id}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: 20,
              paddingTop: 4,
              paddingBottom: tabBarInset,
              gap: 16,
              flexGrow: 1,
            }}
            ListEmptyComponent={
              !coords ? (
                <EmptyState
                  emoji="📍"
                  title={t('events.enableLocationTitle')}
                  description={
                    locStatus === 'denied'
                      ? t('events.locationDenied')
                      : t('events.locationNeeded')
                  }
                  actionLabel={t('events.tryAgain')}
                  onAction={() => void requestLocation()}
                />
              ) : (
                <EmptyState
                  emoji="🌍"
                  title={t('events.noneWithin', { km: radius })}
                  description={t('events.widenRadius')}
                  actionLabel={t('events.openMap')}
                  onAction={goToMap}
                />
              )
            }
            renderItem={({ item }) => (
              <EventCard
                event={item.event}
                distanceLabel={formatDistance(item.km)}
                onPress={() => openEvent(item.event.id)}
                footer={
                  <>
                    <JoinButton
                      event={item.event}
                      viewerId={profile?.id ?? null}
                      onToggle={() => void handleJoinToggle(item.event)}
                    />
                    <ActionChip
                      icon="location"
                      label={t('events.viewOnMap')}
                      onPress={() => openMapWithEvent(item.event.id)}
                    />
                  </>
                }
              />
            )}
          />
        ) : (
          <FlatList
            ref={listRef}
            // Rows further down haven't been measured yet: get close, let
            // them render, then land on the right one.
            onScrollToIndexFailed={({ index, averageItemLength }) => {
              listRef.current?.scrollToOffset({
                offset: index * averageItemLength,
                animated: false,
              });
              setTimeout(
                () =>
                  listRef.current?.scrollToIndex({
                    index,
                    animated: false,
                    viewOffset: 4,
                  }),
                120,
              );
            }}
            data={
              tab === 'created'
                ? created
                : tab === 'joined'
                  ? joined
                  : tab === 'saved'
                    ? saved
                    : past
            }
            keyExtractor={(e) => e.id}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: 20,
              paddingTop: 4,
              paddingBottom: tabBarInset,
              gap: 16,
              flexGrow: 1,
            }}
            ListEmptyComponent={
              <EmptyState
                emoji={
                  tab === 'created'
                    ? '📍'
                    : tab === 'joined'
                      ? '🙋'
                      : tab === 'saved'
                        ? '🔖'
                        : '🕰️'
                }
                title={
                  tab === 'created'
                    ? t('events.emptyCreated')
                    : tab === 'joined'
                      ? t('events.emptyJoined')
                      : tab === 'saved'
                        ? t('events.emptySaved')
                        : t('events.emptyPast')
                }
                description={
                  tab === 'created'
                    ? t('events.emptyCreatedHint')
                    : tab === 'joined'
                      ? t('events.emptyJoinedHint')
                      : tab === 'saved'
                        ? t('events.emptySavedHint')
                        : t('events.emptyPastHint')
                }
                actionLabel={tab === 'past' ? undefined : t('events.openMap')}
                onAction={tab === 'past' ? undefined : goToMap}
              />
            }
            renderItem={({ item }) => (
              <EventCard
                event={item}
                // A finished event has nothing to show on the map — its
                // pin is gone — so it opens a recap instead of flying
                // the camera to an empty spot. The trailing glyph says
                // which of the two a tap will do.
                onPress={() => (tab === 'past' ? setPastEvent(item) : openEvent(item.id))}
                trailing={tab === 'past' ? <PastAffordance /> : undefined}
                status={
                  tab === 'past'
                    ? t('events.ended')
                    : tab === 'created' &&
                        now.getTime() - Date.parse(item.created_at) < NEW_FOR_MS
                      ? t('events.justCreated')
                      : undefined
                }
                note={
                  tab === 'created' && waiting[item.id]?.length
                    ? t('invite.waiting', { names: inviteeNames(waiting[item.id]!) })
                    : undefined
                }
                footer={
                  tab === 'created' ? (
                    <>
                      <ActionChip
                        icon="person-add-outline"
                        label={t('invite.add')}
                        onPress={() => setInviteTo(item)}
                      />
                      <ActionChip
                        icon="chatbubbles-outline"
                        label={t('sheet.chat')}
                        onPress={() => openChat(item.id)}
                      />
                      {/* Delete is inside the event: a bin on every row
                          is a worry, and an accident waiting. */}
                      <View className="ml-auto">
                        <ActionChip
                          icon="create-outline"
                          label={t('events.edit')}
                          iconOnly
                          onPress={() => setEditEvent(item)}
                        />
                      </View>
                    </>
                  ) : tab === 'past' ? (
                    // Only your own can be deleted; the rest need no row.
                    profile && item.creator_id === profile.id ? (
                      <>
                        <ActionChip
                          icon="trash-outline"
                          label={t('common.delete')}
                          tone="danger"
                          onPress={() => setPendingDelete(item)}
                        />
                      </>
                    ) : null
                  ) : tab === 'saved' ? (
                    // The saved list is where someone finally decides, so the
                    // Join button belongs here rather than a map trip away.
                    <>
                      <JoinButton
                        event={item}
                        viewerId={profile?.id ?? null}
                        onToggle={() => void handleJoinToggle(item)}
                      />
                      <ActionChip
                        icon="bookmark"
                        label={t('saved.remove')}
                        onPress={() => void handleUnsave(item)}
                      />
                    </>
                  ) : (
                    <>
                      <ActionChip
                        icon="chatbubbles-outline"
                        label={t('sheet.chat')}
                        onPress={() => openChat(item.id)}
                      />
                    </>
                  )
                }
              />
            )}
          />
        )}
      </ScreenColumn>

      <EditEventSheet
        event={editEvent}
        open={!!editEvent}
        onClose={() => setEditEvent(null)}
      />

      <EventPreviewSheet
        event={opened}
        viewerLocation={coords}
        onClose={() => setOpenedId(null)}
        onEdit={(e) => {
          setOpenedId(null);
          setEditEvent(e);
        }}
        onDirections={(e) => {
          setOpenedId(null);
          setDirectionsTo(e);
        }}
        onViewHost={(e) =>
          router.navigate({
            pathname: '/user/[username]',
            params: { username: e.creator.username },
          })
        }
        onOpenChat={(e) => openChat(e.id)}
        onShowOnMap={(e) => {
          setOpenedId(null);
          openEventOnMap(e.id);
        }}
      />

      <InviteSheet
        open={!!inviteTo}
        event={inviteTo}
        viewerId={profile?.id ?? null}
        onClose={() => setInviteTo(null)}
        onInvited={() => void reloadInvitees()}
      />

      <DirectionsSheet event={directionsTo} onClose={() => setDirectionsTo(null)} />

      <PastEventSheet event={pastEvent} onClose={() => setPastEvent(null)} />

      <ConfirmationDialog
        open={!!pendingDelete}
        title={t('events.deleteTitle')}
        message={t('events.deleteMessage')}
        confirmLabel={t('common.delete')}
        destructive
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </SafeAreaView>
  );
}

// ── Local building blocks ────────────────────────────────────────────

/** Nearby-list join affordance. Reflects the four states the peek does —
 *  hosting, joined, full, joinable — so the list can join without a map
 *  detour. Joinable is a filled brand pill; the rest are quiet status
 *  chips (joined stays tappable to leave). */
function JoinButton({
  event,
  viewerId,
  onToggle,
}: {
  event: EventWithCreator;
  viewerId: string | null;
  onToggle: () => void;
}) {
  const t = useT();
  const isCreator = !!viewerId && event.creator_id === viewerId;
  const isFull =
    event.max_participants != null && event.participant_count >= event.max_participants;

  if (isCreator) {
    return <StatusChip icon="star" label={t('events.hosting')} />;
  }
  if (event.is_joined) {
    return (
      <ActionChip icon="checkmark-circle" label={t('events.joined')} onPress={onToggle} />
    );
  }
  if (isFull) {
    return <StatusChip icon="lock-closed" label={t('events.fullShort')} />;
  }
  return (
    <PrimaryButton
      label={t('events.joinEvent')}
      size="sm"
      leftIcon={<Icon name="add" size={16} tone="inverse" />}
      onPress={onToggle}
    />
  );
}

type ActionChipProps = {
  icon: IconName;
  label: string;
  onPress: () => void;
  tone?: 'default' | 'danger';
  /** Just the glyph, for controls that shouldn't compete with the main
   *  ones. The label is still read out. */
  iconOnly?: boolean;
};

/** Trailing glyph on a past-event card. The default is a navigate arrow,
 *  which on a finished event promises a map trip that no longer leads
 *  anywhere; this promises what actually happens — the recap opens. */
function PastAffordance() {
  return <Icon name="chevron-forward" size={18} tone="muted" />;
}

/** Same shape as ActionChip but inert — "Ended" states a fact about the
 *  event, it isn't something you can do. Rendering it as a Pressable
 *  that swallowed the tap made it look like a broken button. */
function StatusChip({ icon, label }: { icon: IconName; label: string }) {
  return (
    <View className="h-9 flex-row items-center gap-1.5 px-2">
      <Icon name={icon} size={16} tone="muted" />
      <Text className="text-[13px] font-semibold text-muted-light dark:text-muted-dark">
        {label}
      </Text>
    </View>
  );
}

function ActionChip({
  icon,
  label,
  onPress,
  tone = 'default',
  iconOnly = false,
}: ActionChipProps) {
  const isDanger = tone === 'danger';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className={[
        'h-9 flex-row items-center gap-1.5 rounded-full active:opacity-60',
        iconOnly ? 'w-9 justify-center' : 'px-3.5',
        isDanger
          ? 'bg-danger-light/10 dark:bg-danger-dark/15'
          : 'bg-elevated-light dark:bg-elevated-dark',
      ].join(' ')}
      hitSlop={4}
    >
      <Icon name={icon} size={16} tone={isDanger ? 'danger' : 'text'} />
      {iconOnly ? null : (
        <Text
          className={[
            'text-[13px] font-semibold',
            isDanger
              ? 'text-danger-light dark:text-danger-dark'
              : 'text-text-light dark:text-text-dark',
          ].join(' ')}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}
