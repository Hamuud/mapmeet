import { memo, useCallback, useRef, useState } from 'react';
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

/** Enough rows that the wheel goes round and round, like the system's. */
const MIN_ROWS = 60;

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
  const count = options.length;
  // An odd number of copies, so there is a middle one to rest in.
  const copies = Math.ceil(MIN_ROWS / count) | 1;
  const total = count * copies;
  const home = count * ((copies - 1) / 2);

  /** The row in the band. The wheel leads and the value follows. */
  const [row, setRow] = useState(() => home + Math.max(0, options.indexOf(value)));
  const [start] = useState({ x: 0, y: row * WHEEL_ROW });
  /** The row the wheel is on its way to; rows it passes don't count. */
  const target = useRef<number | null>(null);

  const rowAt = (y: number) =>
    Math.min(total - 1, Math.max(0, Math.round(y / WHEEL_ROW)));

  const choose = (next: number) => {
    setRow(next);
    const option = options[next % count];
    if (option !== undefined && option !== value) onChange(option);
  };

  const goTo = (next: number) => {
    if (next < 0 || next >= total) return;
    target.current = next;
    choose(next);
    scroll.current?.scrollTo({ y: next * WHEEL_ROW, animated: true });
  };
  const goToRef = useRef(goTo);
  goToRef.current = goTo;
  const onRow = useCallback((next: number) => goToRef.current(next), []);

  const onRelease = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { targetContentOffset, contentOffset } = e.nativeEvent;
    const next = rowAt((targetContentOffset ?? contentOffset).y);
    target.current = next;
    choose(next);
  };

  // Back to the middle copy once it stands still, so it never runs out.
  const onRest = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const at = rowAt(e.nativeEvent.contentOffset.y);
    const middle = home + (at % count);
    if (at === middle) return;
    target.current = middle;
    setRow(middle);
    scroll.current?.scrollTo({ y: middle * WHEEL_ROW, animated: false });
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
        goTo(row + (e.nativeEvent.actionName === 'increment' ? 1 : -1))
      }
    >
      <ScrollView
        ref={scroll}
        contentOffset={start}
        contentContainerStyle={{ paddingVertical: WHEEL_ROW * ((WHEEL_ROWS - 1) / 2) }}
        snapToInterval={WHEEL_ROW}
        decelerationRate={0.994}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        nestedScrollEnabled
        onScrollBeginDrag={() => {
          target.current = null;
        }}
        onScroll={(e) => {
          if (target.current === null) choose(rowAt(e.nativeEvent.contentOffset.y));
        }}
        onScrollEndDrag={onRelease}
        onMomentumScrollEnd={onRest}
      >
        {Array.from({ length: total }, (_, i) => (
          <WheelRow
            key={i}
            row={i}
            label={options[i % count] ?? ''}
            away={Math.min(2, Math.abs(i - row))}
            onPress={onRow}
          />
        ))}
      </ScrollView>
    </View>
  );
}

/** Memoised: turning the wheel redraws the few rows whose distance
 *  changed, not all of them. */
const WheelRow = memo(function WheelRow({
  row,
  label,
  away,
  onPress,
}: {
  row: number;
  label: string;
  away: number;
  onPress: (row: number) => void;
}) {
  return (
    <Pressable
      onPress={() => onPress(row)}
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
        {label}
      </Text>
    </Pressable>
  );
});
