import {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import MapView, {
  Marker,
  PROVIDER_DEFAULT,
  PROVIDER_GOOGLE,
  type LongPressEvent,
  type MapPressEvent,
  type MapType,
  type Region,
} from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { clusterEmojis } from './clusterEmojis';
import {
  CLUSTER_COUNT_RING,
  CLUSTER_PIN_CORNER,
  CLUSTER_PIN_POINT,
  clusterLayout,
} from './clusterLayout';
import { MapMarker, PendingMarker, usePinPlacement } from './MapMarker';
import { useCluster } from './useCluster';
import type { MapProps, MapRef, MapStyle } from './Map.types';
import { isAnimatedEffect, resolvePinStyle } from '@/features/events/pinStyle';
import { useThemeColors } from '@/hooks/useThemeColors';
import { useToday } from '@/hooks/useToday';
import { useT } from '@/i18n';
import { useTabBarInset } from '@/components/ui/FloatingTabBar';
import { formatEventWhen } from '@/utils/format';
import type { EventWithCreator, LatLng } from '@/types';

const DEFAULT_DELTA = { latitudeDelta: 0.05, longitudeDelta: 0.05 };

function deltaFromZoom(zoom: number) {
  const longitudeDelta = 360 / Math.pow(2, zoom);
  return { latitudeDelta: longitudeDelta, longitudeDelta };
}

function toMapType(style: MapStyle | undefined): MapType {
  if (style === 'satellite') return 'satellite';
  if (style === 'terrain') return Platform.OS === 'android' ? 'hybrid' : 'terrain';
  return 'standard';
}

export const Map = forwardRef<MapRef, MapProps>(function Map(
  {
    events,
    initialCenter,
    // `userLocation` is deliberately not read here. Native gets the dot
    // from `showsUserLocation`; only the web map, which has no such
    // thing in MapLibre, draws one from the prop.
    selectedEventId,
    pendingCoords,
    pickMode,
    mapStyle = 'streets',
    onMarkerPress,
    onClusterTap,
    onPickLocation,
    onRegionChange,
  },
  ref,
) {
  const t = useT();
  const { isDark } = useThemeColors();
  const mapRef = useRef<MapView | null>(null);
  const bottomInset = useTabBarInset();
  const insets = useSafeAreaInsets();
  const [region, setRegion] = useState<Region>({
    ...initialCenter,
    ...DEFAULT_DELTA,
  });

  const onRegionChangeRef = useRef(onRegionChange);
  onRegionChangeRef.current = onRegionChange;

  /** Region → plain bounds for the viewport fetch. The deltas are the
   *  full span, so half of each reaches from the centre to an edge. */
  const handleRegionChangeComplete = useCallback((next: Region) => {
    setRegion(next);
    onRegionChangeRef.current?.({
      minLat: next.latitude - next.latitudeDelta / 2,
      maxLat: next.latitude + next.latitudeDelta / 2,
      minLng: next.longitude - next.longitudeDelta / 2,
      maxLng: next.longitude + next.longitudeDelta / 2,
    });
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      animateTo: (coords, zoom) => {
        const delta = zoom ? deltaFromZoom(zoom) : DEFAULT_DELTA;
        mapRef.current?.animateToRegion(
          { latitude: coords.latitude, longitude: coords.longitude, ...delta },
          400,
        );
      },
      // Native uses pinch — desktop-only stack doesn't call these on iOS.
      // Kept in the shape for MapRef type coherence.
      zoomIn: () => {
        mapRef.current?.getCamera().then((cam: { zoom?: number }) => {
          if (cam.zoom != null) mapRef.current?.animateCamera({ zoom: cam.zoom + 1 });
        });
      },
      zoomOut: () => {
        mapRef.current?.getCamera().then((cam: { zoom?: number }) => {
          if (cam.zoom != null) mapRef.current?.animateCamera({ zoom: cam.zoom - 1 });
        });
      },
    }),
    [],
  );

  const initialRegion: Region = useMemo(
    () => ({ ...initialCenter, ...DEFAULT_DELTA }),
    [initialCenter],
  );

  // The selected event is never folded into a cluster: whoever opened it
  // has to be able to see which pin it is.
  const selectedEvent = useMemo(
    () => events.find((e) => e.id === selectedEventId) ?? null,
    [events, selectedEventId],
  );
  const others = useMemo(
    () => (selectedEvent ? events.filter((e) => e !== selectedEvent) : events),
    [events, selectedEvent],
  );
  const clusters = useCluster(others, region);
  const today = useToday();
  const pinPlacement = usePinPlacement();

  return (
    <MapView
      ref={mapRef}
      style={StyleSheet.absoluteFillObject}
      provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : PROVIDER_DEFAULT}
      mapType={toMapType(mapStyle)}
      initialRegion={initialRegion}
      showsUserLocation
      showsMyLocationButton={false}
      showsCompass={false}
      toolbarEnabled={false}
      // Keeps the provider's logo clear of the floating tab bar, which the
      // map runs under. Apple Maps adds the home-indicator area by itself.
      mapPadding={{
        top: 0,
        right: 0,
        bottom: bottomInset - (Platform.OS === 'ios' ? insets.bottom : 0),
        left: 0,
      }}
      // Apple requires its Legal link to stay visible. Beside the logo and
      // on its baseline, the two read as one line.
      legalLabelInsets={{ top: 0, right: 0, bottom: bottomInset + 9, left: 68 }}
      onRegionChangeComplete={handleRegionChangeComplete}
      onLongPress={(e: LongPressEvent) => {
        const { latitude, longitude } = e.nativeEvent.coordinate;
        onPickLocation?.({ latitude, longitude });
      }}
      onPress={(e: MapPressEvent) => {
        if (!pickMode) return;
        const { latitude, longitude } = e.nativeEvent.coordinate;
        onPickLocation?.({ latitude, longitude });
      }}
    >
      {/* No marker for the user's own position. `showsUserLocation`
          above already draws the blue dot, and this used to add a second
          Marker on the same coordinate with no children — which
          react-native-maps renders as its default red pin. Two markers,
          one place, and the stock one on top. */}

      {pendingCoords ? (
        <Marker
          coordinate={pendingCoords}
          {...pinPlacement('pending')}
          tracksViewChanges={false}
          zIndex={999}
        >
          <PendingMarker label={t('map.newEventHere')} />
        </Marker>
      ) : null}

      {clusters.map((c) => {
        if (c.kind === 'point') {
          return (
            <EventMarker
              key={c.id}
              event={c.event}
              coordinate={c.coordinate}
              selected={false}
              today={today}
              onPress={onMarkerPress}
            />
          );
        }
        const emojis = clusterEmojis(c.leaves());
        return (
          <Marker
            // Everything drawn is in the key: Android draws the marker once,
            // as a bitmap, and cluster ids are reused for other events.
            key={`${c.id}|${emojis.join('')}|${c.count}|${isDark}`}
            coordinate={c.coordinate}
            // Centred: it stands for an area, so no part of it points.
            anchor={{ x: 0.5, y: 0.5 }}
            onPress={() => onClusterTap?.(c.leaves())}
            // Over the blue location dot, which would hide the front pin.
            zIndex={1}
            tracksViewChanges={false}
            accessibilityLabel={t('cluster.eventsHere', { count: c.count })}
          >
            <ClusterPins emojis={emojis} count={c.count} />
          </Marker>
        );
      })}

      {selectedEvent ? (
        <EventMarker
          key={`selected:${selectedEvent.id}`}
          event={selectedEvent}
          coordinate={{
            latitude: selectedEvent.latitude,
            longitude: selectedEvent.longitude,
          }}
          selected
          today={today}
          onPress={onMarkerPress}
        />
      ) : null}
    </MapView>
  );
});

/** One event pin.
 *
 *  Split out purely for `tracksViewChanges`. Leaving that on turns every
 *  marker into a live view instead of a one-off bitmap, which is the
 *  single biggest map perf lever on Android — but an animated premium
 *  effect draws nothing at all without it. So it is enabled per pin, for
 *  the few that actually move, and stays off for everything else. */
function EventMarker({
  event,
  coordinate,
  selected,
  today,
  onPress,
}: {
  event: EventWithCreator;
  coordinate: LatLng;
  selected: boolean;
  today: Date;
  onPress?: (eventId: string) => void;
}) {
  // `creator?.` — resolvePinStyle already takes a missing role to mean
  // "no styling", and a pin is not worth taking the map down for.
  const style = resolvePinStyle(event, event.creator?.role);
  const animated = isAnimatedEffect(style.effect);
  const { isDark } = useThemeColors();
  const pinPlacement = usePinPlacement();
  const when = formatEventWhen(event.event_date, event.event_time, today);
  return (
    <Marker
      // What the card says is in the key: Android draws the marker once, as
      // a bitmap, and "Tomorrow" has to become "Today".
      key={`${event.title}|${when}|${isDark}`}
      coordinate={coordinate}
      {...pinPlacement(event.title ? 'card' : 'none', selected)}
      onPress={() => onPress?.(event.id)}
      zIndex={selected ? 998 : undefined}
      tracksViewChanges={animated}
    >
      <MapMarker
        emoji={event.emoji}
        title={event.title}
        when={when}
        selected={selected}
        isPrivate={event.visibility === 'private'}
        pinColor={style.color}
        pinEffect={style.effect}
        pinGlyphs={style.glyphs}
        pinSeed={event.id}
      />
    </Marker>
  );
}

/** Cluster marker: the events' own pins huddled together, with how many
 *  there are in front. The number is always shown. */
function ClusterPins({ emojis, count }: { emojis: string[]; count: number }) {
  const colors = useThemeColors();
  const layout = clusterLayout(emojis.length);
  const countHeight = layout.count.height + CLUSTER_COUNT_RING * 2;

  return (
    <View style={{ width: layout.box, height: layout.box }}>
      {layout.pins.map((pin) => (
        <View
          key={pin.emoji}
          style={{
            position: 'absolute',
            left: pin.x - pin.size / 2,
            top: pin.y - pin.size / 2,
            width: pin.size,
            height: pin.size,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: pin.size * CLUSTER_PIN_CORNER,
            borderBottomLeftRadius: CLUSTER_PIN_POINT,
            borderWidth: 1,
            borderColor: colors.isDark ? colors.glassEdge : colors.hairline,
            backgroundColor: colors.raised,
            shadowColor: '#14141A',
            shadowOpacity: colors.isDark ? 0.45 : 0.18,
            shadowRadius: 4,
            shadowOffset: { width: 0, height: 3 },
            elevation: 3,
            transform: [{ rotate: `${pin.tilt}deg` }],
          }}
        >
          <Text
            allowFontScaling={false}
            style={{ fontSize: pin.fontSize, left: pin.nudge }}
          >
            {emojis[pin.emoji] ?? ''}
          </Text>
        </View>
      ))}
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: layout.count.y - countHeight / 2,
          alignItems: 'center',
          // Above the pins, whose elevation would cover it on Android.
          elevation: 4,
        }}
      >
        <View
          style={{
            height: countHeight,
            minWidth: countHeight,
            paddingHorizontal: 5,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: countHeight / 2,
            borderWidth: CLUSTER_COUNT_RING,
            borderColor: colors.raised,
            backgroundColor: colors.text,
          }}
        >
          <Text
            maxFontSizeMultiplier={1.2}
            style={{
              fontSize: layout.count.fontSize,
              fontWeight: '700',
              color: colors.textInverse,
            }}
          >
            {count}
          </Text>
        </View>
      </View>
    </View>
  );
}
