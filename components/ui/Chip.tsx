import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CountBadge } from './CountBadge';
import { GlassSurface } from './GlassSurface';

type Props = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  /** Over the map or a photo. On a page, leave it off. */
  glass?: boolean;
  leading?: React.ReactNode;
  /** Unread items behind this filter. */
  badge?: number;
};

const LAYOUT = 'h-9 flex-row items-center justify-center gap-1.5 rounded-full px-4';

/** Filter or tag. Ink-filled when selected, in every context. */
export function Chip({
  label,
  selected = false,
  onPress,
  glass = false,
  leading,
  badge = 0,
}: Props) {
  const content = (
    <>
      {leading}
      <Text
        numberOfLines={1}
        className={[
          'text-[13px] font-semibold',
          selected
            ? 'text-surface-light dark:text-surface-dark'
            : 'text-text-light dark:text-text-dark',
        ].join(' ')}
      >
        {label}
      </Text>
      {badge > 0 ? <CountBadge count={badge} /> : null}
    </>
  );
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={{ selected }}
      // 36pt tall to look at, 44pt to touch.
      hitSlop={{ top: 4, bottom: 4 }}
      className="active:opacity-70"
    >
      {glass && !selected ? (
        <GlassSurface
          level="thick"
          blur={false}
          // A tighter shadow than the big pieces: the row scrolls, and
          // the full one is cut off at its edge. Spelled out in full
          // because web builds one box-shadow per style object, and a
          // partial one comes out solid black.
          shadow={false}
          style={styles.shadow}
          className={LAYOUT}
        >
          {content}
        </GlassSurface>
      ) : (
        <View
          className={[
            LAYOUT,
            selected
              ? 'bg-text-light dark:bg-text-dark'
              : 'bg-elevated-light dark:bg-elevated-dark',
          ].join(' ')}
        >
          {content}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shadow: {
    shadowColor: '#14141A',
    shadowOpacity: 0.14,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
});
