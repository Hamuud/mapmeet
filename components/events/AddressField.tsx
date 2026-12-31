import { useEffect, useRef, useState } from 'react';
import { Keyboard, Pressable, Text, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { SearchField } from '@/components/ui/SearchField';
import { useT } from '@/i18n';
import type { LatLng } from '@/types';

import { geocodingService, type GeocodeResult } from '@/services/geocoding.service';

type Props = {
  onSelect: (result: GeocodeResult) => void;
  /** Rank places around here first. */
  near?: LatLng | null;
  /** How the search is going while there is text in the field, and null
   *  once there isn't: until then nothing has been chosen. */
  onSearching?: (search: PlaceSearch | null) => void;
};

export type PlaceSearch = 'looking' | 'found' | 'none';

type Status = 'idle' | 'searching' | 'found' | 'none' | 'failed';

/** Place search. Type three letters, tap a match, and it bubbles up;
 *  the form owns the chosen place, so the field empties itself. */
export function AddressField({ onSelect, near, onSearching }: Props) {
  const t = useT();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [status, setStatus] = useState<Status>('idle');
  const nearRef = useRef(near);
  nearRef.current = near;

  const search: PlaceSearch | null =
    query.trim().length === 0
      ? null
      : status === 'found'
        ? 'found'
        : status === 'none' || status === 'failed'
          ? 'none'
          : 'looking';
  const onSearchingRef = useRef(onSearching);
  onSearchingRef.current = onSearching;
  useEffect(() => {
    onSearchingRef.current?.(search);
    return () => onSearchingRef.current?.(null);
  }, [search]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 3) {
      setResults([]);
      setStatus('idle');
      return;
    }
    const controller = new AbortController();
    setStatus('searching');
    const timer = setTimeout(async () => {
      try {
        const hits = await geocodingService.search(
          trimmed,
          nearRef.current,
          controller.signal,
        );
        if (controller.signal.aborted) return;
        setResults(hits);
        setStatus(hits.length > 0 ? 'found' : 'none');
      } catch {
        if (controller.signal.aborted) return;
        setResults([]);
        setStatus('failed');
      }
    }, 400);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return (
    <View>
      <SearchField
        value={query}
        onChangeText={setQuery}
        placeholder={t('address.searchPlaceholder')}
        busy={status === 'searching'}
      />

      {status === 'none' || status === 'failed' ? (
        <Text className="mt-2 px-1 text-[13px] leading-[18px] text-ink2-light dark:text-ink2-dark">
          {t(status === 'none' ? 'address.noResults' : 'address.failed')}
        </Text>
      ) : null}

      {results.length > 0 ? (
        // Plain stacked rows, not a FlatList: this sits inside the sheet's
        // own vertical ScrollView, and there are never more than five.
        <View className="mt-2 overflow-hidden rounded-xl bg-elevated-light dark:bg-elevated-dark">
          {results.map((item, idx) => (
            <Pressable
              key={`${item.coords.latitude}-${item.coords.longitude}-${idx}`}
              accessibilityRole="button"
              onPress={() => {
                onSelect(item);
                setQuery('');
                Keyboard.dismiss();
              }}
              className={[
                'flex-row items-center gap-3 px-4 py-3 active:opacity-70',
                idx > 0 ? 'border-t border-border-light dark:border-border-dark' : '',
              ].join(' ')}
            >
              <Icon name="location-outline" size={18} tone="brand" />
              <View className="flex-1">
                <Text
                  className="text-[15px] font-semibold text-text-light dark:text-text-dark"
                  numberOfLines={1}
                >
                  {item.name}
                </Text>
                {item.detail ? (
                  <Text
                    className="text-[13px] text-ink2-light dark:text-ink2-dark"
                    numberOfLines={1}
                  >
                    {item.detail}
                  </Text>
                ) : null}
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}
