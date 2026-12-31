import { useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

/** Height of one row, and how many are in view: the chosen one and two
 *  either side. */
export const WHEEL_ROW = 40;
export const WHEEL_ROWS = 5;

type Props = {
  /** What is being chosen, for VoiceOver. */
  label: string;
  options: readonly string[];
  value: string;
  onChange: (value: string) => void;
};

/** One turning column of a picker.
 *
 *  The system's own wheel says what was chosen only once it has stopped,
 *  two or three seconds after the finger lifts. Anyone who pressed Done
 *  before that kept the old time without being told. This one knows the
 *  row it will stop at as soon as it is let go. */
export function WheelColumn({ label, options, value, onChange }: Props) {
  const scroll = useRef<ScrollView>(null);
  const index = Math.max(0, options.indexOf(value));
  // Only the first position: after that the wheel leads and the value follows.
  const [start] = useState({ x: 0, y: index * WHEEL_ROW });
  /** The row the wheel is on its way to; rows it passes don't count. */
  const target = useRef<number | null>(null);

  const rowAt = (y: number) =>
    Math.min(options.length - 1, Math.max(0, Math.round(y / WHEEL_ROW)));

  const choose = (row: number) => {
    const next = options[row];
    if (next !== undefined && next !== value) onChange(next);
  };

  const goTo = (row: number) => {
    if (row < 0 || row >= options.length) return;
    target.current = row;
    choose(row);
    scroll.current?.scrollTo({ y: row * WHEEL_ROW, animated: true });
  };

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const row = rowAt(e.nativeEvent.contentOffset.y);
    if (target.current === null) choose(row);
  };

  const onRelease = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { targetContentOffset, contentOffset } = e.nativeEvent;
    const row = rowAt((targetContentOffset ?? contentOffset).y);
    target.current = row;
    choose(row);
  };

  return (
    <View
      style={{ height: WHEEL_ROW * WHEEL_ROWS }}
      className="flex-1"
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: value }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) =>
        goTo(index + (e.nativeEvent.actionName === 'increment' ? 1 : -1))
      }
    >
      <ScrollView
        ref={scroll}
        contentOffset={start}
        contentContainerStyle={{ paddingVertical: WHEEL_ROW * ((WHEEL_ROWS - 1) / 2) }}
        snapToInterval={WHEEL_ROW}
        decelerationRate="fast"
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        nestedScrollEnabled
        onScrollBeginDrag={() => {
          target.current = null;
        }}
        onScroll={onScroll}
        onScrollEndDrag={onRelease}
      >
        {options.map((option, row) => {
          const away = Math.abs(row - index);
          return (
            <Pressable
              key={option}
              onPress={() => goTo(row)}
              style={{ height: WHEEL_ROW }}
              className="items-center justify-center"
            >
              <Text
                style={{ opacity: away === 0 ? 1 : away === 1 ? 0.6 : 0.35 }}
                className={[
                  'text-text-light dark:text-text-dark',
                  away === 0 ? 'text-[24px] font-semibold' : 'text-[20px]',
                ].join(' ')}
              >
                {option}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
