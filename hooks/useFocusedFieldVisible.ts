import { useRef, type RefObject } from 'react';
import {
  Platform,
  TextInput,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollView,
  type View,
} from 'react-native';

// In React Native's ScrollView, but missing from its types.
type WithNativeRef = { getNativeScrollRef(): View | null };

/** Keeps the field being typed into on screen when the keyboard shrinks
 *  a form's scroll area. Spread the result onto the ScrollView. */
export function useFocusedFieldVisible(scrollRef: RefObject<ScrollView>) {
  const offset = useRef(0);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    offset.current = e.nativeEvent.contentOffset.y;
  };

  // The scroll area changes height as the keyboard opens and closes.
  const onLayout = () => {
    if (Platform.OS === 'web') return;
    const field = TextInput.State.currentlyFocusedInput();
    const area = scrollRef.current;
    if (!field || !area) return;
    const native = (area as unknown as WithNativeRef).getNativeScrollRef();
    native?.measureInWindow((_ax, areaY, _aw, areaH) => {
      field.measureInWindow((_x, y, _w, h) => {
        const hidden = y + h + 20 - (areaY + areaH);
        if (hidden > 0) area.scrollTo({ y: offset.current + hidden, animated: true });
      });
    });
  };

  return { onScroll, onLayout, scrollEventThrottle: 16 } as const;
}
