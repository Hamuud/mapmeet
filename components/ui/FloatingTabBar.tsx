import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useThemeColors } from '@/hooks/useThemeColors';
import { GlassSurface } from './GlassSurface';
import { Icon, type IconName } from './Icon';

const BAR_HEIGHT = 62;
const BAR_PADDING = 4;
const SIDE_MARGIN = 16;
const MAX_WIDTH = 420;

/** Gap under the bar. It may dip into the home-indicator area, which is
 *  what makes it read as floating rather than docked. */
function barBottom(insetBottom: number): number {
  return Math.max(insetBottom - 12, 12);
}

/** Space the bar takes up at the bottom of a tab screen. The bar floats
 *  over the content, so lists need this much padding for their last row
 *  to clear it, and fixed buttons need to sit this far up. */
export function useTabBarInset(): number {
  const insets = useSafeAreaInsets();
  return barBottom(insets.bottom) + BAR_HEIGHT + 16;
}

export type TabItem = {
  key: string;
  label: string;
  icon: IconName;
  activeIcon: IconName;
  badge?: string | number;
};

type Props = {
  items: TabItem[];
  activeIndex: number;
  onPress: (index: number) => void;
  onLongPress?: (index: number) => void;
  /** Slides the bar out of the way, e.g. while a sheet is open. */
  hidden?: boolean;
};

/** Floating glass navigation capsule.
 *
 *  The current tab is marked three ways — a capsule behind it, a filled
 *  icon and the brand colour — so it never rests on colour alone. The
 *  capsule slides between tabs; with Reduce Motion on it jumps, because
 *  Reanimated honours that setting for us.
 *
 *  Knows nothing about routing: the tabs layout passes items in and
 *  hears presses back. */
export function FloatingTabBar({
  items,
  activeIndex,
  onPress,
  onLongPress,
  hidden = false,
}: Props) {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const bottom = barBottom(insets.bottom);
  const [width, setWidth] = useState(0);
  const slot = items.length > 0 ? (width - BAR_PADDING * 2) / items.length : 0;

  const position = useSharedValue(activeIndex);
  useEffect(() => {
    position.value = withSpring(activeIndex, { damping: 20, stiffness: 220, mass: 0.8 });
  }, [activeIndex, position]);

  const away = useSharedValue(hidden ? 1 : 0);
  useEffect(() => {
    away.value = withTiming(hidden ? 1 : 0, {
      duration: 220,
      easing: Easing.out(Easing.cubic),
    });
  }, [hidden, away]);

  const travel = BAR_HEIGHT + bottom + 24;
  const barStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: away.value * travel }],
  }));
  const capsuleStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: position.value * slot }],
  }));

  return (
    <Animated.View
      pointerEvents={hidden ? 'none' : 'box-none'}
      // Off screen is not the same as gone to a screen reader.
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
      style={[styles.dock, { bottom }, barStyle]}
    >
      {/* Thick, because the map behind can be any colour: satellite in
          light mode, or the web's light tiles in dark mode. */}
      <GlassSurface level="thick" style={styles.bar}>
        <View
          accessibilityRole="tablist"
          style={styles.row}
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        >
          {slot > 0 ? (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.capsule,
                { width: slot, backgroundColor: c.glassSelected },
                capsuleStyle,
              ]}
            />
          ) : null}
          {items.map((item, index) => {
            const selected = index === activeIndex;
            return (
              <Pressable
                key={item.key}
                onPress={() => onPress(index)}
                onLongPress={onLongPress ? () => onLongPress(index) : undefined}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                accessibilityLabel={
                  item.badge != null ? `${item.label}, ${item.badge}` : item.label
                }
                style={styles.tab}
                className="active:opacity-60"
              >
                <View>
                  <Icon
                    name={selected ? item.activeIcon : item.icon}
                    size={24}
                    tone={selected ? 'brand' : 'text'}
                  />
                  {item.badge != null ? (
                    <View style={[styles.badge, { backgroundColor: c.accentStrong }]}>
                      <Text style={styles.badgeText}>{item.badge}</Text>
                    </View>
                  ) : null}
                </View>
                <Text
                  numberOfLines={1}
                  // The bar has a fixed height, so very large text sizes
                  // stop growing here instead of being cut off.
                  maxFontSizeMultiplier={1.2}
                  style={[styles.label, { color: selected ? c.brandText : c.text }]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </GlassSurface>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  dock: {
    position: 'absolute',
    left: SIDE_MARGIN,
    right: SIDE_MARGIN,
    alignItems: 'center',
  },
  bar: { width: '100%', maxWidth: MAX_WIDTH, height: BAR_HEIGHT },
  row: { flex: 1, flexDirection: 'row', padding: BAR_PADDING },
  capsule: {
    position: 'absolute',
    top: BAR_PADDING,
    bottom: BAR_PADDING,
    left: BAR_PADDING,
    borderRadius: 999,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { fontSize: 11, lineHeight: 13, fontWeight: '600' },
  badge: {
    position: 'absolute',
    top: -5,
    left: 14,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: '#FFFFFF', fontSize: 11, lineHeight: 13, fontWeight: '700' },
});
