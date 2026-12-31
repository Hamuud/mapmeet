import Supercluster from 'supercluster';
import { useMemo } from 'react';

import type { EventWithCreator, LatLng } from '@/types';

export type ClusterPoint =
  | {
      kind: 'point';
      id: string;
      event: EventWithCreator;
      coordinate: LatLng;
    }
  | {
      kind: 'cluster';
      id: string;
      count: number;
      coordinate: LatLng;
      /** supercluster expansion pass-through so tapping a cluster can zoom in. */
      leaves: () => EventWithCreator[];
      expansionZoom: number;
    };

export type Region = {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
};

function zoomFromRegion(region: Region): number {
  const zoom = Math.round(Math.log2(360 / region.longitudeDelta));
  return Math.max(1, Math.min(20, zoom));
}

type BBox = [number, number, number, number];

const WORLD: BBox = [-180, -85, 180, 85];

function regionBBox(region: Region): BBox {
  const minLng = region.longitude - region.longitudeDelta;
  const maxLng = region.longitude + region.longitudeDelta;
  const minLat = region.latitude - region.latitudeDelta;
  const maxLat = region.latitude + region.latitudeDelta;
  return [minLng, minLat, maxLng, maxLat];
}

type EventFeature = {
  type: 'Feature';
  properties: { eventId: string };
  geometry: { type: 'Point'; coordinates: [number, number] };
};

/** Groups for the region on screen, and nothing outside it: native mounts a
 *  <Marker> per point, so the number has to stay small. */
export function useCluster(
  events: EventWithCreator[],
  region: Region,
): ClusterPoint[] {
  const view = useMemo(
    () => ({ zoom: zoomFromRegion(region), bbox: regionBBox(region) }),
    [region],
  );
  return useGroups(events, view);
}

/** Groups for every event there is, wherever the camera points. For the web
 *  map: it keeps its markers in the page, and leaving out the ones off
 *  screen once made far-away events flash up on opening and vanish.
 *
 *  `zoom` is MapLibre's own, rounded. */
export function useWorldClusters(
  events: EventWithCreator[],
  zoom: number,
): ClusterPoint[] {
  const view = useMemo(() => ({ zoom, bbox: WORLD }), [zoom]);
  return useGroups(events, view);
}

/** The grouping behind both maps, so the same events group the same way.
 *
 *  The supercluster index and the id→event lookup are built inside
 *  useMemo (synchronously) rather than a useEffect. The effect-based
 *  version created a subtle bug: on the very first render with real
 *  events, useMemo ran before the new index was ready and returned
 *  clusters from the stale (empty) index. React doesn't re-render on
 *  ref updates, so markers stayed invisible until an unrelated state
 *  change (e.g. tapping a filter) forced another render pass. */
function useGroups(
  events: EventWithCreator[],
  view: { zoom: number; bbox: BBox },
): ClusterPoint[] {
  const index = useMemo(() => {
    const idx = new Supercluster<EventFeature['properties']>({
      // Bigger grouping radius + minPoints 2 so even TWO nearby events
      // merge into one cluster marker instead of rendering as two
      // overlapping pins (which is what "two microphones stacked on
      // Brovary" was).
      radius: 80,
      // As far in as either map goes. Events at one address never separate,
      // so past a lower limit they would pile up with only the top one
      // tappable.
      maxZoom: 22,
      minPoints: 2,
    });
    const features: EventFeature[] = events.map((e) => ({
      type: 'Feature',
      properties: { eventId: e.id },
      geometry: { type: 'Point', coordinates: [e.longitude, e.latitude] },
    }));
    idx.load(features);
    return idx;
  }, [events]);

  const eventsById = useMemo(() => {
    const m = new Map<string, EventWithCreator>();
    for (const e of events) m.set(e.id, e);
    return m;
  }, [events]);

  return useMemo(() => {
    const clusters = index.getClusters(view.bbox, view.zoom);

    return clusters.flatMap<ClusterPoint>((c) => {
      const [lng, lat] = c.geometry.coordinates;
      const props = c.properties as {
        cluster?: boolean;
        cluster_id?: number;
        point_count?: number;
        eventId?: string;
      };
      if (props.cluster && props.cluster_id != null) {
        const clusterId = props.cluster_id;
        return [{
          kind: 'cluster' as const,
          id: `cluster-${clusterId}`,
          count: props.point_count ?? 0,
          coordinate: { latitude: lat!, longitude: lng! },
          expansionZoom: Math.min(index.getClusterExpansionZoom(clusterId), 18),
          leaves: () =>
            index
              .getLeaves(clusterId, Infinity)
              .map((leaf) => eventsById.get(leaf.properties.eventId)!)
              .filter(Boolean),
        }];
      }
      const eventId = props.eventId!;
      const event = eventsById.get(eventId);
      // If the id vanished between index build and cluster fetch
      // (extremely unlikely, but possible), drop the point entirely.
      // The previous version returned a stub carrying only an id and a
      // coordinate — and the marker renderer reads `event.creator.role`
      // to resolve the pin style, so that stub threw on render. A throw
      // here takes the whole map screen down, which is a steep price for
      // one missing pin.
      if (!event) return [];
      return [{
        kind: 'point' as const,
        id: eventId,
        event,
        coordinate: { latitude: lat!, longitude: lng! },
      }];
    });
  }, [view, index, eventsById]);
}
