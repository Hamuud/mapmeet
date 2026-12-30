import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Map,
  MapStyleSwitcher,
  type MapBounds,
  type MapRef,
  type MapStyle,
} from '@/components/map';
import { FilterBar } from '@/components/events/FilterBar';
import { SearchBar } from '@/components/events/SearchBar';
import { useTabBarInset } from '@/components/ui/FloatingTabBar';
import { GlassSurface } from '@/components/ui/GlassSurface';
import { IconButton } from '@/components/ui/IconButton';
import { Icon } from '@/components/ui/Icon';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { ClusterPickerSheet } from '@/features/events/ClusterPickerSheet';
import { CreateEventSheet } from '@/features/events/CreateEventSheet';
import { DirectionsSheet } from '@/features/events/DirectionsSheet';
import { EditEventSheet } from '@/features/events/EditEventSheet';
import { EventPreviewSheet } from '@/features/events/EventPreviewSheet';
import { DateRangeSheet } from '@/features/events/DateRangeSheet';
import { filterEvents } from '@/features/events/filterEvents';
import { EventSuggestions } from '@/features/map/EventSuggestions';
import { suggestEvents } from '@/features/map/matchEvents';
import { PickPlacePanel } from '@/features/map/PickPlacePanel';
import { FALLBACK_CENTER } from '@/features/map/mapDefaults';
import { MapEventPanel } from '@/features/map/MapEventPanel';
import { MapSidebar } from '@/features/map/MapSidebar';
import { MapZoomStack } from '@/features/map/MapZoomStack';
import { useAuth } from '@/hooks/useAuth';
import { useT } from '@/i18n';
import { useIsDesktop } from '@/hooks/useIsDesktop';
import { useLocation } from '@/hooks/useLocation';
import { useAuthWallStore } from '@/store/authWall.store';
import { useEventsStore } from '@/store/events.store';
import { useOverlayStore } from '@/store/overlay.store';
import { useFiltersStore } from '@/store/filters.store';
import { usePreferencesStore } from '@/store/preferences.store';
import type { EventWithCreator, LatLng } from '@/types';

/** Is this event's pin inside the camera box? `minLng > maxLng` means the
 *  view straddles the antimeridian, where the longitude test flips to an
 *  OR of the two halves. */
function withinBounds(
  event: { latitude: number; longitude: number },
  b: MapBounds,
): boolean {
  const latOk = event.latitude >= b.minLat && event.latitude <= b.maxLat;
  if (!latOk) return false;
  return b.minLng <= b.maxLng
    ? event.longitude >= b.minLng && event.longitude <= b.maxLng
    : event.longitude >= b.minLng || event.longitude <= b.maxLng;
}

/** The Map tab.
 *
 *  Wrapped in an ErrorBoundary like Events and Chat. It matters more
 *  here than anywhere else: this screen is where every "view on map"
 *  path lands, and without a boundary a single render throw unmounts
 *  the whole tree — which reads to the user as the app going black and
 *  dying, with nothing on screen to say what happened. */
export default function MapScreen() {
  const t = useT();
  return (
    <ErrorBoundary where={t('boundary.map')}>
      <MapScreenBody />
    </ErrorBoundary>
  );
}

function MapScreenBody() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const tabBarInset = useTabBarInset();
  const isDesktop = useIsDesktop();
  const { session } = useAuth();
  const viewerId = session?.user.id ?? null;

  const events = useEventsStore((s) => s.events);
  const selectedEventId = useEventsStore((s) => s.selectedEventId);
  const selectEvent = useEventsStore((s) => s.selectEvent);
  const focusedEventId = useEventsStore((s) => s.focusedEventId);
  const focusEvent = useEventsStore((s) => s.focusEvent);

  const query = useFiltersStore((s) => s.query);
  const setQuery = useFiltersStore((s) => s.setQuery);
  const filter = useFiltersStore((s) => s.filter);
  const setFilter = useFiltersStore((s) => s.setFilter);
  const dateRange = useFiltersStore((s) => s.dateRange);
  const setDateRange = useFiltersStore((s) => s.setDateRange);
  const nearbyRadiusKm = usePreferencesStore((s) => s.searchRadiusKm);

  const { coords } = useLocation();
  const mapRef = useRef<MapRef | null>(null);

  // Auto-recenter on the user's location as soon as we get it. Ref-guarded
  // so we only do this on the first fix per session — after that we
  // respect any manual panning the user has done. Also fires only when
  // the user hasn't already selected an event (a marker tap will fly the
  // camera to that pin, and we shouldn't wrestle it back).
  const hasCenteredOnUser = useRef(false);
  useEffect(() => {
    // Skip the auto-recenter if the user just tapped a marker or asked
    // for a focused fly-to from My Events — both drive the camera to
    // somewhere specific, and we shouldn't wrestle it back.
    if (!coords || hasCenteredOnUser.current || selectedEventId || focusedEventId) {
      return;
    }
    // Small timeout so the map has committed its initial region first —
    // animating during the same tick as mount is a no-op on iOS.
    const t = setTimeout(() => {
      mapRef.current?.animateTo(coords, 14);
      hasCenteredOnUser.current = true;
    }, 250);
    return () => clearTimeout(t);
  }, [coords, selectedEventId, focusedEventId]);

  // "View on map" from My Events sets focusedEventId. Fly the camera to
  // it without opening the preview sheet, then clear the focus so the
  // next tab visit doesn't refocus.
  useEffect(() => {
    if (!focusedEventId) return;
    const target = events.find((e) => e.id === focusedEventId);
    // Nothing to fly to — the event was deleted, or it has aged out of
    // the map. Drop the focus rather than holding it: a focus that
    // never clears also suppresses the auto-recenter (below) for the
    // rest of the session, so the map stops following the user.
    if (!target) {
      focusEvent(null);
      return;
    }
    const t = setTimeout(() => {
      // With its card open, the lower part of a phone's map is covered:
      // aim below the pin, so the pin ends up in the part you can see.
      const covered = !isDesktop && selectedEventId === target.id;
      const shift = covered ? 0.0036 * Math.cos((target.latitude * Math.PI) / 180) : 0;
      mapRef.current?.animateTo(
        { latitude: target.latitude - shift, longitude: target.longitude },
        15,
      );
      focusEvent(null);
    }, 250);
    return () => clearTimeout(t);
  }, [focusedEventId, events, focusEvent, selectedEventId, isDesktop]);

  // Hosting needs an identity; browsing does not. Guests get the map
  // and the previews, and meet the wall here.
  const authGuard = useAuthWallStore((s) => s.guard);

  const [createOpen, setCreateOpen] = useState(false);
  const [pendingCoords, setPendingCoords] = useState<LatLng | null>(null);
  const [pickMode, setPickMode] = useState(false);
  // Where the pin was before picking started, for Cancel.
  const beforePick = useRef<LatLng | null>(null);
  // A new event keeps its own named pin after its sheet closes, even where
  // others share the spot. Until you open something else.
  const [newEventId, setNewEventId] = useState<string | null>(null);

  // Picking a place is a screen of its own: nothing on it leads elsewhere.
  useEffect(() => {
    if (!pickMode) return;
    const { push, pop } = useOverlayStore.getState();
    push();
    return pop;
  }, [pickMode]);
  const [editEvent, setEditEvent] = useState<EventWithCreator | null>(null);
  const [mapStyle, setMapStyle] = useState<MapStyle>('streets');
  const [clusterEvents, setClusterEvents] = useState<EventWithCreator[] | null>(null);
  const [directionsTarget, setDirectionsTarget] = useState<EventWithCreator | null>(null);
  const [datesOpen, setDatesOpen] = useState(false);

  /** Events whose name looks like what's being typed.
   *
   *  Ranked over everything loaded rather than over `visibleEvents`, so a
   *  filter chip set to Today can't hide the thing you are explicitly
   *  searching for by name. Suppressed once a suggestion is taken, so the
   *  list doesn't hang around over the pin it just flew you to. */
  const [pickedSuggestion, setPickedSuggestion] = useState(false);
  const suggestions = useMemo(
    () => (pickedSuggestion ? [] : suggestEvents(events, query)),
    [events, query, pickedSuggestion],
  );
  useEffect(() => setPickedSuggestion(false), [query]);

  /** Go to the event they meant: fly the camera there and open its peek,
   *  which is the whole point of having searched for it by name. */
  const handlePickSuggestion = useCallback(
    (event: EventWithCreator) => {
      setPickedSuggestion(true);
      mapRef.current?.animateTo(
        { latitude: event.latitude, longitude: event.longitude },
        15,
      );
      selectEvent(event.id);
    },
    [selectEvent],
  );

  /** "20 Aug – 23 Aug", in the viewer's locale, for the filter chip. */
  const dateChipLabel = useMemo(() => {
    if (!dateRange) return null;
    const short = (iso: string) => {
      const [y, m, d] = iso.split('-').map(Number);
      if (!y || !m || !d) return iso;
      return new Date(y, m - 1, d).toLocaleDateString(undefined, {
        day: 'numeric',
        month: 'short',
      });
    };
    return dateRange.from === dateRange.to
      ? short(dateRange.from)
      : `${short(dateRange.from)} – ${short(dateRange.to)}`;
  }, [dateRange]);

  const visibleEvents = useMemo(
    // Events whose exact venue never resolved only carry their city's
    // centroid (geo_precision === 'city'). We still pin them — at the
    // city center — so there's a marker to tap and join; the peek shows
    // the venue text and swaps Directions for "See venue above" so no one
    // is routed to a town square. Co-located city pins cluster together.
    () =>
      filterEvents({
        events,
        viewerId,
        filter,
        query,
        coords,
        nearbyRadiusKm,
        dateRange,
      }),
    [events, viewerId, filter, query, coords, nearbyRadiusKm, dateRange],
  );

  // Current camera box, tracked so the rail can say "this area" and mean
  // it. Imported events are already fetched per-viewport; user-pinned
  // ones are loaded globally, so without this the rail listed events from
  // anywhere in the world.
  const [viewBounds, setViewBounds] = useState<MapBounds | null>(null);

  const sidebarEvents = useMemo(() => {
    if (!viewBounds) return visibleEvents; // pre-first-frame: don't hide anything
    return visibleEvents.filter(
      (e) => e.source !== 'user' || withinBounds(e, viewBounds),
    );
  }, [visibleEvents, viewBounds]);

  // Imported events load for the region on screen, not the whole
  // country. Debounced so a pan fires one request when it settles, and
  // skipped in pickMode (the camera is being used to place a pin).
  const syncViewport = useEventsStore((s) => s.syncViewport);
  const viewportTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleRegionChange = useCallback(
    (bounds: MapBounds) => {
      // Track the box immediately so the rail re-scopes as you pan; only
      // the network fetch is debounced.
      setViewBounds(bounds);
      if (viewportTimer.current) clearTimeout(viewportTimer.current);
      viewportTimer.current = setTimeout(() => {
        void syncViewport(bounds, viewerId);
      }, 400);
    },
    [syncViewport, viewerId],
  );
  useEffect(
    () => () => {
      if (viewportTimer.current) clearTimeout(viewportTimer.current);
    },
    [],
  );

  // Seed the first fetch from the initial camera rather than waiting for
  // the user to pan: the web map emits bounds on `load`, but native's
  // onRegionChangeComplete isn't guaranteed to fire before the first
  // interaction. Runs once per center — syncViewport is idempotent, so
  // overlapping with the first real region change is harmless.
  const seededCenter = useRef<string | null>(null);
  useEffect(() => {
    const center = coords ?? FALLBACK_CENTER;
    const key = `${center.latitude.toFixed(3)},${center.longitude.toFixed(3)}`;
    if (seededCenter.current === key) return;
    seededCenter.current = key;
    void syncViewport(
      {
        minLat: center.latitude - 0.25,
        maxLat: center.latitude + 0.25,
        minLng: center.longitude - 0.25,
        maxLng: center.longitude + 0.25,
      },
      viewerId,
    );
  }, [coords, syncViewport, viewerId]);

  const selectedEvent = events.find((e) => e.id === selectedEventId) ?? null;

  const handlePickLocation = useCallback((c: LatLng) => {
    if (!authGuard('create')) {
      setPickMode(false);
      return;
    }
    setPendingCoords(c);
    // While picking, a tap only moves the pin: people tap twice, and miss.
    if (pickMode) return;
    setCreateOpen(true);
    mapRef.current?.animateTo(c);
  }, [authGuard, pickMode]);

  const armPickMode = () => {
    beforePick.current = pendingCoords;
    setCreateOpen(false);
    setPickMode(true);
    if (pendingCoords) mapRef.current?.animateTo(pendingCoords, 15);
  };

  const endPickMode = (keep: boolean) => {
    if (!keep) setPendingCoords(beforePick.current);
    setPickMode(false);
    setCreateOpen(true);
  };

  // Started from the + on My events, so that is where it ends as well.
  const fromList = useRef(false);

  const openCreate = () => {
    fromList.current = false;
    // Close any other overlay first so we never end up with two sheets
    // fighting for the same bottom position.
    selectEvent(null);
    if (!authGuard('create')) return;
    setNewEventId(null);
    setClusterEvents(null);
    setEditEvent(null);
    setDirectionsTarget(null);
    setPendingCoords((prev) => prev ?? coords ?? null);
    setCreateOpen(true);
  };

  // The + on My events. The sheet needs the map behind it for "Choose on
  // the map", so it opens here rather than there.
  const createRequested = useEventsStore((s) => s.createRequested);
  useEffect(() => {
    if (!createRequested) return;
    useEventsStore.getState().requestCreate(false);
    openCreate();
    fromList.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [createRequested]);

  const closeCreate = () => {
    setCreateOpen(false);
    setPendingCoords(null);
    setPickMode(false);
  };

  const cancelCreate = () => {
    closeCreate();
    if (fromList.current) router.navigate('/(tabs)/events');
  };

  /** From the finish screen: back to wherever creating was started. */
  const leaveCreated = (id: string, openCard: boolean) => {
    if (!fromList.current) {
      showCreated(id, openCard);
      return;
    }
    closeCreate();
    setNewEventId(id);
    useEventsStore.getState().showInList({ id, open: openCard });
    router.navigate('/(tabs)/events');
  };

  /** From the finish screen: close, and fly to the new pin. A filter or a
   *  search that would hide it is cleared, because "see it on the map"
   *  must not end on a map without it. */
  const showCreated = (id: string, openCard: boolean) => {
    closeCreate();
    if (!visibleEvents.some((e) => e.id === id)) {
      setQuery('');
      setFilter('all');
    }
    // Its card says which event this is, even where several share a spot.
    if (openCard) selectEvent(id);
    setNewEventId(id);
    focusEvent(id);
  };

  const handleDirections = useCallback(
    (target: EventWithCreator) => {
      selectEvent(null);
      setDirectionsTarget(target);
    },
    [selectEvent],
  );

  return (
    <View className="flex-1 bg-surface-light dark:bg-surface-dark">
      <Map
        ref={mapRef}
        events={visibleEvents}
        initialCenter={coords ?? FALLBACK_CENTER}
        userLocation={coords}
        selectedEventId={selectedEventId ?? newEventId}
        pendingCoords={pendingCoords}
        pickMode={pickMode}
        mapStyle={mapStyle}
        onMarkerPress={(id) => {
          if (pickMode) {
            // "Here, where that one is."
            const there = events.find((e) => e.id === id);
            if (there) {
              handlePickLocation({
                latitude: there.latitude,
                longitude: there.longitude,
              });
            }
            return;
          }
          setNewEventId(null);
          // Close any other sheet before opening the preview — two
          // overlapping sheets rendered fragments in weird positions.
          setCreateOpen(false);
          setEditEvent(null);
          setClusterEvents(null);
          setDirectionsTarget(null);
          selectEvent(id);
        }}
        onClusterTap={(list) => {
          if (pickMode) {
            const there = list[0];
            if (there) {
              handlePickLocation({
                latitude: there.latitude,
                longitude: there.longitude,
              });
            }
            return;
          }
          setCreateOpen(false);
          setEditEvent(null);
          selectEvent(null);
          setClusterEvents(list);
        }}
        onPickLocation={handlePickLocation}
        onRegionChange={handleRegionChange}
      />

      {/* Desktop left rail — either the events list (default) or the
          event details panel (when a pin is picked). Swapping in place
          keeps the rail from doubling up with an overlay sheet, which
          is what the pre-change layout did. */}
      {isDesktop && !pickMode && selectedEvent ? (
        <MapEventPanel
          event={selectedEvent}
          viewerLocation={coords}
          onClose={() => selectEvent(null)}
          onEdit={(e) => {
            selectEvent(null);
            setEditEvent(e);
          }}
          onDirections={handleDirections}
          onViewHost={(e) => {
            router.navigate({ pathname: '/user/[username]', params: { username: e.creator.username } });
          }}
          onOpenChat={(e) => {
            router.navigate({ pathname: '/chat/[id]', params: { id: e.id } });
          }}
        />
      ) : isDesktop && !pickMode ? (
        <MapSidebar
          query={query}
          onQuery={setQuery}
          filter={filter}
          onFilter={setFilter}
          events={sidebarEvents}
          selectedEventId={selectedEventId}
          onEventPress={selectEvent}
          dateLabel={dateChipLabel}
          onPickDates={() => setDatesOpen(true)}
        />
      ) : null}

      {/* Mobile top overlay: search + filters (hidden during pickMode). */}
      {!isDesktop && !pickMode ? (
        <View
          pointerEvents="box-none"
          // Above the floating buttons: a long list of suggestions can
          // reach down over them.
          style={{ paddingTop: insets.top + 8, zIndex: 20 }}
          className="absolute inset-x-0 top-0"
        >
          <View className="px-4">
            <SearchBar glass value={query} onChangeText={setQuery} />
            <EventSuggestions
              events={suggestions}
              viewerLocation={coords}
              onPick={handlePickSuggestion}
            />
          </View>
          <View className="mt-0.5">
            <FilterBar
              value={filter}
              onChange={setFilter}
              dateLabel={dateChipLabel}
              onPickDates={() => setDatesOpen(true)}
            />
          </View>
        </View>
      ) : null}

      {pickMode ? (
        <PickPlacePanel
          coords={pendingCoords}
          onLocate={
            coords && !isDesktop
              ? () => mapRef.current?.animateTo(coords, 15)
              : undefined
          }
          onCancel={() => endPickMode(false)}
          onConfirm={() => endPickMode(true)}
        />
      ) : null}

      {/* Desktop: style picker and zoom top right, create bottom right. */}
      {isDesktop ? (
        <>
          <View
            pointerEvents="box-none"
            className="absolute right-5 top-5 items-end gap-2"
          >
            <MapStyleSwitcher value={mapStyle} onChange={setMapStyle} />
            <MapZoomStack
              onZoomIn={() => mapRef.current?.zoomIn()}
              onZoomOut={() => mapRef.current?.zoomOut()}
              onLocate={() => coords && mapRef.current?.animateTo(coords, 14)}
            />
          </View>

          {pickMode ? null : (
            <View
              pointerEvents="box-none"
              className="absolute right-5 flex-row items-center gap-3"
              style={{ bottom: tabBarInset }}
            >
              <GlassSurface level="thick" className="h-9 justify-center px-4">
                <Text className="text-[13px] font-medium text-text-light dark:text-text-dark">
                  {t('map.dropPinHint')}
                </Text>
              </GlassSurface>
              <CreateFab onPress={openCreate} label={t('events.new')} />
            </View>
          )}
        </>
      ) : pickMode ? null : (
        // Mobile: one column in thumb reach — style, locate, create.
        <View
          pointerEvents="box-none"
          className="absolute right-4 items-end gap-3"
          style={{ bottom: tabBarInset }}
        >
          <MapStyleSwitcher value={mapStyle} onChange={setMapStyle} />
          <IconButton
            icon="navigate-outline"
            material="glass"
            onPress={() => {
              if (coords) mapRef.current?.animateTo(coords, 14);
            }}
            accessibilityLabel={t('map.recenter')}
          />
          <CreateFab onPress={openCreate} label={t('events.new')} />
        </View>
      )}

      {/* Mobile / narrow-desktop bottom peek. On wide desktop the
          left-rail MapEventPanel above owns the preview instead, so
          we suppress the bottom sheet to avoid double render. */}
      <EventPreviewSheet
        event={isDesktop ? null : selectedEvent}
        viewerLocation={coords}
        onClose={() => selectEvent(null)}
        onEdit={(e) => {
          selectEvent(null);
          setEditEvent(e);
        }}
        onDirections={handleDirections}
        onViewHost={(e) => {
          router.navigate({ pathname: '/user/[username]', params: { username: e.creator.username } });
        }}
        // The card stays open underneath, so Back returns to it.
        onOpenChat={(e) => {
          router.navigate({ pathname: '/chat/[id]', params: { id: e.id } });
        }}
      />

      <CreateEventSheet
        open={createOpen}
        onClose={cancelCreate}
        pendingCoords={pendingCoords}
        onCoordsChange={setPendingCoords}
        onRequestPickLocation={armPickMode}
        onViewEvent={(id) => showCreated(id, true)}
        onDone={(id) => leaveCreated(id, false)}
        onOpenChat={(id) => {
          // Back from the chat lands on the event, not on a bare map.
          leaveCreated(id, true);
          router.navigate({ pathname: '/chat/[id]', params: { id } });
        }}
        onOpenInvitation={(id, username) => {
          leaveCreated(id, true);
          router.navigate({ pathname: '/dm/[username]', params: { username } });
        }}
      />

      <EditEventSheet
        event={editEvent}
        open={!!editEvent}
        onClose={() => setEditEvent(null)}
      />

      <ClusterPickerSheet
        events={clusterEvents}
        onClose={() => setClusterEvents(null)}
        onPick={(id) => {
          setClusterEvents(null);
          selectEvent(id);
        }}
      />

      <DirectionsSheet
        event={directionsTarget}
        onClose={() => setDirectionsTarget(null)}
      />

      {/* Pick a span of days. Applying switches the filter to 'dates';
          clearing it drops back to All, so the map is never left in a
          mode with nothing to filter by. */}
      <DateRangeSheet
        open={datesOpen}
        value={dateRange}
        onClose={() => setDatesOpen(false)}
        onApply={(range) => {
          setDateRange(range);
          setFilter(range ? 'dates' : 'all');
        }}
      />
    </View>
  );
}

/** The app's one orange button. It has words because a bare + didn't tell
 *  first-time users what it adds. */
function CreateFab({ onPress, label }: { onPress: () => void; label: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="h-[56px] flex-row items-center justify-center gap-1.5 rounded-full bg-accent-500 pl-4 pr-5 shadow-lg shadow-black/30 active:opacity-80"
    >
      <Icon name="add" size={26} tone="white" />
      <Text className="text-[17px] font-semibold text-white">{label}</Text>
    </Pressable>
  );
}
