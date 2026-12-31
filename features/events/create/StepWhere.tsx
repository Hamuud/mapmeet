import { useEffect, useState, type MutableRefObject } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { AddressField, type PlaceSearch } from '@/components/events/AddressField';
import { Icon } from '@/components/ui/Icon';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { useToast } from '@/components/ui/Toast';
import { useLocation } from '@/hooks/useLocation';
import { useThemeColors } from '@/hooks/useThemeColors';
import { useT } from '@/i18n';
import { geocodingService } from '@/services/geocoding.service';
import { distanceKm } from '@/utils/distance';
import type { LatLng } from '@/types';

import { StepHeading } from './StepHeading';
import type { StepProps } from './types';

type Props = StepProps & {
  /** Keep the map's pending marker in sync with the form. */
  onCoordsChange: (coords: LatLng | null) => void;
  /** Close the sheet and let the next map tap place the pin. */
  onRequestPickLocation: () => void;
  /** Set while a search is unfinished; the sheet won't move on then, or
   *  the event would quietly keep the earlier place. */
  searchingRef: MutableRefObject<boolean>;
};

const SEARCH_LABEL = {
  looking: 'createEvent.placeLooking',
  found: 'createEvent.placePickOne',
  none: 'createEvent.placeNone',
} as const;

/** Close enough to call it "where you are now". */
const HERE_KM = 0.05;

/** Step 3 — where it happens.
 *
 *  The chosen place comes first, named rather than given as coordinates,
 *  then the three ways to change it. "Choose on the map" is the one thing
 *  here that leaves the sheet; the map brings you back to this step. */
export function StepWhere({
  form,
  onCoordsChange,
  onRequestPickLocation,
  searchingRef,
}: Props) {
  const c = useThemeColors();
  const t = useT();
  const toast = useToast();
  const { coords: here, request } = useLocation();
  const { getValues, setValue, watch } = form;
  const [locating, setLocating] = useState(false);
  const [naming, setNaming] = useState(false);
  const [searching, setSearching] = useState<PlaceSearch | null>(null);

  const latitude = watch('latitude');
  const longitude = watch('longitude');
  const address = watch('address');
  const hasPin = !!latitude && !!longitude;
  const isHere = hasPin && !!here && distanceKm(here, { latitude, longitude }) < HERE_KM;

  // A pin from the map or from GPS has no name yet. Saving the one we
  // find means guests get "Dolores Park" too, not just this screen.
  useEffect(() => {
    if (!hasPin || address) return;
    const controller = new AbortController();
    setNaming(true);
    geocodingService
      .reverse({ latitude, longitude }, controller.signal)
      .then((label) => {
        if (controller.signal.aborted) return;
        if (label && !getValues('address')) setValue('address', label);
        setNaming(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) setNaming(false);
      });
    return () => controller.abort();
  }, [hasPin, latitude, longitude, address, getValues, setValue]);

  const place = (coords: LatLng, label: string | null) => {
    setValue('latitude', coords.latitude);
    setValue('longitude', coords.longitude);
    setValue('address', label);
    onCoordsChange(coords);
  };

  const useMyLocation = async () => {
    setLocating(true);
    const found = await request();
    setLocating(false);
    if (found) place(found, null);
    else toast.show(t('createEvent.locationUnavailable'), 'error');
  };

  return (
    <View className="gap-5">
      <StepHeading title={t('createEvent.whereTitle')} />

      <View
        accessibilityLiveRegion="polite"
        className="min-h-[96px] flex-row items-center gap-3 rounded-2xl bg-elevated-light p-4 dark:bg-elevated-dark"
      >
        <Icon
          name={searching ? 'search' : hasPin ? 'location' : 'location-outline'}
          size={24}
          tone={hasPin && !searching ? 'accent' : 'muted'}
        />
        <View className="flex-1 gap-0.5">
          <Text className="text-[13px] text-ink2-light dark:text-ink2-dark">
            {t(
              searching
                ? 'createEvent.placeSearching'
                : hasPin
                  ? 'createEvent.placeChosen'
                  : 'createEvent.noPlaceHint',
            )}
          </Text>
          <Text
            className="text-[17px] font-semibold leading-[22px] text-text-light dark:text-text-dark"
            numberOfLines={2}
          >
            {searching
              ? t(SEARCH_LABEL[searching])
              : !hasPin
                ? t('createEvent.noPlace')
                : (address ??
                  t(naming ? 'createEvent.findingAddress' : 'createEvent.pointOnMap'))}
          </Text>
          {isHere && !searching ? (
            <Text className="text-[13px] leading-[18px] text-ink2-light dark:text-ink2-dark">
              {t('createEvent.placeIsHere')}
            </Text>
          ) : null}
        </View>
        {naming && !address ? (
          <ActivityIndicator size="small" color={c.brandText} />
        ) : null}
      </View>

      <View className="gap-2.5">
        <Text className="text-[13px] font-semibold text-ink2-light dark:text-ink2-dark">
          {t(hasPin ? 'createEvent.changePlace' : 'createEvent.choosePlace')}
        </Text>
        <AddressField
          near={here}
          onSelect={(hit) => place(hit.coords, hit.label)}
          onSearching={(search) => {
            searchingRef.current = search !== null;
            setSearching(search);
          }}
        />
        <PrimaryButton
          label={t('createEvent.pickOnMap')}
          variant="secondary"
          leftIcon={<Icon name="map-outline" size={18} tone="brand" />}
          onPress={onRequestPickLocation}
          fullWidth
        />
        {/* Nothing to offer when that is already the answer. */}
        {isHere ? null : (
          <PrimaryButton
            label={t('createEvent.useMyLocation')}
            variant="secondary"
            leftIcon={<Icon name="navigate-outline" size={18} tone="brand" />}
            onPress={useMyLocation}
            loading={locating}
            fullWidth
          />
        )}
      </View>
    </View>
  );
}
