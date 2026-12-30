import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { useThemeColors } from '@/hooks/useThemeColors';
import { CountBadge } from './CountBadge';

const PADDING = 4;

export type Segment<T extends string> = {
  value: T;
  label: string;
  /** Shown beside the label; only on the selected one when there are
   *  four options, where the labels need the room. */
  count?: number;
  /** Unread items behind this segment. Replaces the count, since two
   *  bare numbers side by side can't be told apart. */
  badge?: number;
};

type Props<T extends string> = {
  options: Segment<T>[];
  value: T;
  onChange: (value: T) => void;
};

/** Two to four short, equal choices. One control for what used to be six
 *  different-looking tab strips. For more options, or long ones, use a
 *  scrolling row of `Chip`s instead. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: Props<T>) {
  const c = useThemeColors();
  const [width, setWidth] = useState(0);
  const slot = (width - PADDING * 2) / options.length;
  const index = Math.max(0, options.findIndex((o) => o.value === value));

  const position = useSharedValue(index);
  useEffect(() => {
    position.value = withSpring(index, { damping: 22, stiffness: 260, mass: 0.7 });
  }, [index, position]);
  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: position.value * slot }],
  }));

  return (
    <View
      accessibilityRole="tablist"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      className="h-11 flex-row rounded-full bg-elevated-light dark:bg-elevated-dark"
      style={{ padding: PADDING }}
    >
      {width > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: 'absolute',
              top: PADDING,
              bottom: PADDING,
              left: PADDING,
              width: slot,
              borderRadius: 999,
              backgroundColor: c.thumb,
              shadowColor: '#14141A',
              shadowOpacity: 0.1,
              shadowRadius: 4,
              shadowOffset: { width: 0, height: 1 },
            },
            thumbStyle,
          ]}
        />
      ) : null}
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            className="flex-1 flex-row items-center justify-center gap-1.5 px-1.5 active:opacity-60"
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              className={[
                'shrink text-[13px] font-semibold',
                selected
                  ? 'text-text-light dark:text-text-dark'
                  : 'text-ink2-light dark:text-ink2-dark',
              ].join(' ')}
            >
              {o.label}
              {o.count != null && !o.badge && (selected || options.length < 4) ? `  ${o.count}` : ''}
            </Text>
            {o.badge ? <CountBadge count={o.badge} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}
