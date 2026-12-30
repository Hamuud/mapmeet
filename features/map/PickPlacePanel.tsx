import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassSurface } from '@/components/ui/GlassSurface';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { useT } from '@/i18n';
import { geocodingService } from '@/services/geocoding.service';
import type { LatLng } from '@/types';

type Props = {
  /** Where the pin is now, or null before the first tap. */
  coords: LatLng | null;
  /** Bring the map back to the viewer; omitted when we don't know where
   *  they are, and on desktop, which has its own button for it. */
  onLocate?: () => void;
  onCancel: () => void;
  onConfirm: () => void;
};

/** Choosing a place by pointing at it: what to do at the top, what you
 *  have pointed at and the button that accepts it at the bottom.
 *
 *  A tap on the map only moves the pin. It used to be the final answer,
 *  which left no way to see that you had hit the wrong side of the road. */
export function PickPlacePanel({ coords, onLocate, onCancel, onConfirm }: Props) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState<string | null>(null);
  const [naming, setNaming] = useState(false);

  useEffect(() => {
    setName(null);
    if (!coords) return;
    const controller = new AbortController();
    setNaming(true);
    // The geocoder allows about one question a second; somebody nudging
    // the pin shouldn't ask one per tap.
    const timer = setTimeout(() => {
      geocodingService
        .reverse(coords, controller.signal)
        .then((label) => !controller.signal.aborted && setName(label))
        .catch(() => {})
        .finally(() => !controller.signal.aborted && setNaming(false));
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [coords]);

  return (
    <>
      <View
        pointerEvents="box-none"
        style={{ paddingTop: insets.top + 8 }}
        className="absolute inset-x-0 top-0 items-center px-4"
      >
        <GlassSurface
          level="thick"
          className="h-[52px] w-full max-w-md flex-row items-center gap-3 pl-4 pr-2"
        >
          <Icon name="location" size={20} tone="brand" />
          <Text
            accessibilityRole="header"
            className="flex-1 text-[15px] font-semibold text-text-light dark:text-text-dark"
            numberOfLines={2}
          >
            {t('map.tapToPin')}
          </Text>
          <PrimaryButton
            label={t('common.cancel')}
            variant="secondary"
            size="sm"
            onPress={onCancel}
          />
        </GlassSurface>
      </View>

      <View
        pointerEvents="box-none"
        style={{ paddingBottom: Math.max(insets.bottom, 16) }}
        className="absolute inset-x-0 bottom-0 items-center gap-3 px-4"
      >
        {onLocate ? (
          <View className="self-end">
            <IconButton
              icon="navigate-outline"
              material="glass"
              onPress={onLocate}
              accessibilityLabel={t('map.recenter')}
            />
          </View>
        ) : null}
        {coords ? (
          <View className="w-full max-w-md gap-3 rounded-3xl bg-panel-light p-4 shadow-lg shadow-black/30 dark:bg-panel-dark">
            <View accessibilityLiveRegion="polite" className="gap-0.5">
              <Text className="text-[13px] text-ink2-light dark:text-ink2-dark">
                {t('createEvent.placeChosen')}
              </Text>
              <Text
                className="text-[17px] font-semibold leading-[22px] text-text-light dark:text-text-dark"
                numberOfLines={2}
              >
                {name ??
                  t(naming ? 'createEvent.findingAddress' : 'createEvent.pointOnMap')}
              </Text>
              <Text className="text-[13px] text-ink2-light dark:text-ink2-dark">
                {t('map.tapToMove')}
              </Text>
            </View>
            <PrimaryButton
              label={t('map.useThisPlace')}
              variant="accent"
              size="lg"
              onPress={onConfirm}
              fullWidth
            />
          </View>
        ) : null}
      </View>
    </>
  );
}
