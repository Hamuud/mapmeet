import { useFocusEffect } from 'expo-router';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { LayoutChangeEvent } from 'react-native';

import { useThemeColors } from '@/hooks/useThemeColors';
import { useT } from '@/i18n';
import { useOverlayStore } from '@/store/overlay.store';
import {
  Animated,
  BackHandler,
  Easing,
  Keyboard,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Props = {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  /** Height as a fraction of the viewport. 0..1 */
  heightPct?: number;
  /** Shrink the sheet to its content, capped at `heightPct`. On web
   *  this uses `max-height` and content-flow sizing; on native we
   *  measure the content via `onLayout` and clamp the animated
   *  container's height to the measured value. Use on short peek-style
   *  sheets so the primary actions sit at the bottom
   *  without a huge empty gap below on tall viewports. */
  autoHeight?: boolean;
  /** On desktop web (≥ `desktopWidth`), render the sheet as a floating
   *  right-side rail (mirror of the left MapSidebar) that slides up
   *  from the bottom instead of docking to the bottom edge full-width.
   *  Falls back to the standard bottom sheet on narrower viewports and
   *  on native. Used by the Pin/Edit sheets to stay usable on a
   *  desktop map where a full-width bottom sheet would cover half the
   *  content. */
  desktopRail?: boolean;
  /** Width breakpoint (px) at which `desktopRail` kicks in. */
  desktopWidth?: number;
};

/** Stacking order for the sheet's root, above every fixed overlay a host
 *  screen paints over its own content.
 *
 *  Being in-tree rather than inside a `<Modal>` means this competes with
 *  its siblings on z-order like any other view — and on the map screen
 *  two of those siblings declare one: the search bar and filter chips at
 *  20, the map-style switcher at 10. React Native stacks siblings that
 *  declare a zIndex above those that don't, whatever the document order,
 *  so coming later in the tree bought these sheets nothing. Every sheet
 *  on the map opened underneath the search field, with the filter chips
 *  cutting across its heading.
 *
 *  Set here rather than at the call sites because it is a property of
 *  what a sheet IS — the thing in front — and there are ten of them.
 *  100 leaves room for map chrome to grow without anyone coming back. */
const SHEET_Z = 100;

/** Bottom sheet — in-tree, not inside `<Modal>`.
 *
 *  Native path uses RN's Animated for slide + backdrop fade and a
 *  PanResponder on the handle for swipe-to-dismiss.
 *
 *  Web path skips Animated entirely — react-native-web's Animated
 *  interpolation on `translateY` + `opacity` doesn't reliably run and
 *  we saw the peek rendering at translateY=initial with a 0-opacity
 *  backdrop (sheet stuck near the top of the viewport, backdrop
 *  transparent, layout showing through the map). Web gets a solid
 *  rgba backdrop and an explicit pixel-height sheet — visually identical,
 *  no animation drift. */
// Grab handle: 12 above, 5 tall, 8 below.
const HANDLE_PX = 25;

/** `keyboardVerticalOffset` for a KeyboardAvoidingView that fills a
 *  fixed-height sheet. It measures itself against its parent, so it has
 *  to be told how far down the window the sheet's content starts.
 *  Leaves a 12pt gap above the keys. */
export function sheetKeyboardOffset(winHeight: number, heightPct: number): number {
  return winHeight - Math.round(winHeight * heightPct) + HANDLE_PX + 12;
}

/** Where a sheet inside a sheet draws itself.
 *
 *  Sheets are in-tree and clip their content, so one opened from inside
 *  another used to be cut off at the first one's edges: the event's share
 *  sheet lost its whole top half. An inner sheet now hands itself to the
 *  outer one, which draws it beside its own panel, over the full screen. */
const SheetHost = createContext<((id: string, node: ReactNode) => void) | null>(null);

export function BottomSheet(props: Props) {
  const host = useContext(SheetHost);
  const id = useId();
  // Every render, so the hosted copy always has the latest children.
  useLayoutEffect(() => {
    host?.(id, <SheetView {...props} />);
  });
  useEffect(() => () => host?.(id, null), [host, id]);
  return host ? null : <SheetView {...props} />;
}

function SheetView({
  open,
  onClose,
  children,
  heightPct = 0.6,
  autoHeight = false,
  desktopRail = false,
  desktopWidth = 900,
}: Props) {
  const t = useT();
  const [inner, setInner] = useState<Record<string, ReactNode>>({});
  const hostInner = useCallback(
    (id: string, node: ReactNode) => setInner((prev) => ({ ...prev, [id]: node })),
    [],
  );
  const body = <SheetHost.Provider value={hostInner}>{children}</SheetHost.Provider>;
  const innerSheets = Object.entries(inner).map(([id, node]) => (
    <SheetHost.Provider key={id} value={null}>
      {node}
    </SheetHost.Provider>
  ));
  const isWeb = Platform.OS === 'web';
  const { height: winHeight, width: winWidth } = useWindowDimensions();
  const sheetHeightPx = Math.round(winHeight * heightPct);
  const useDesktopRail = isWeb && desktopRail && winWidth >= desktopWidth;
  const c = useThemeColors();

  // Clear the home indicator; the sheet now reaches the screen's edge.
  const insets = useSafeAreaInsets();
  const bottomPad = { paddingBottom: Math.max(insets.bottom, 12) + 12 };

  // Tell the floating tab bar to step aside while this is up. Tied to
  // focus, so a sheet left open on one tab can't take the bar away from
  // another one reached by a notification or a link.
  useFocusEffect(
    useCallback(() => {
      if (!open) return;
      const { push, pop } = useOverlayStore.getState();
      push();
      return pop;
    }, [open]),
  );

  // Web slide-in state. `mounted` controls presence in the tree,
  // `entered` controls the transform + opacity — flipping `entered`
  // one animation frame after mount is what actually triggers the
  // CSS transition to run instead of snapping.
  const [mounted, setMounted] = useState(open);
  const [entered, setEntered] = useState(false);
  useEffect(() => {
    if (!isWeb) return;
    if (open) {
      setMounted(true);
      const raf = requestAnimationFrame(() => setEntered(true));
      return () => cancelAnimationFrame(raf);
    }
    if (mounted) {
      setEntered(false);
      const t = setTimeout(() => setMounted(false), 260);
      return () => clearTimeout(t);
    }
    return;
  }, [open, isWeb, mounted]);

  // Native autoHeight: measured content height, capped at
  // sheetHeightPx. Start unset so the first frame doesn't flash a
  // stale value from a previous open; we render the sheet with
  // opacity: 0 until we have a measurement, then reveal it.
  const [measuredContentPx, setMeasuredContentPx] = useState<number | null>(null);
  useEffect(() => {
    // Reset when the sheet is reopened so a taller/shorter payload
    // (e.g. attendees now loaded) triggers a fresh measurement.
    if (!open) setMeasuredContentPx(null);
  }, [open]);
  const onContentLayout = (e: LayoutChangeEvent) => {
    const h = Math.ceil(e.nativeEvent.layout.height);
    if (h > 0 && h !== measuredContentPx) setMeasuredContentPx(h);
  };

  const progress = useRef(new Animated.Value(open ? 1 : 0)).current;
  const dragY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (isWeb) return; // web bypasses Animated entirely
    Animated.timing(progress, {
      toValue: open ? 1 : 0,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
    if (open) dragY.setValue(0);
  }, [open, progress, dragY, isWeb]);

  // Rise with the keyboard, or a field low in the sheet is typed into
  // blind. Takes the free room above the sheet first; a sheet too tall
  // for that goes only as far as the focused field needs, so its top
  // stays on screen as long as possible. Fixed-height sheets hold long
  // forms and avoid the keyboard themselves.
  const lift = useRef(new Animated.Value(0)).current;
  const lifted = useRef(0);
  const keyboardPx = useRef(0);
  const visiblePx = Math.min(measuredContentPx ?? sheetHeightPx, sheetHeightPx);
  const avoidKeyboard = (duration: number) => {
    const moveTo = (px: number) => {
      lifted.current = px;
      Animated.timing(lift, {
        toValue: -px,
        duration,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    };
    const keyboard = keyboardPx.current;
    if (keyboard === 0) return moveTo(0);
    // The home-indicator padding may slide under the keyboard.
    const most = keyboard - insets.bottom;
    const freeAbove = winHeight - insets.top - visiblePx;
    const settle = (needed: number) =>
      moveTo(Math.min(most, Math.max(freeAbove, needed, 0)));
    // One frame later the field that asked for the keyboard is known.
    requestAnimationFrame(() => {
      const field = TextInput.State.currentlyFocusedInput();
      if (!field) return settle(0);
      const before = lifted.current;
      field.measureInWindow((_x, y, _w, h) => {
        settle(y + h + before + 24 - (winHeight - keyboard));
      });
    });
  };
  // The listeners outlive renders, so they call the latest version.
  const avoidRef = useRef(avoidKeyboard);
  avoidRef.current = avoidKeyboard;
  const avoids = Platform.OS === 'ios' && !!autoHeight && open;
  useEffect(() => {
    if (!avoids) return;
    const show = Keyboard.addListener('keyboardWillShow', (e) => {
      keyboardPx.current = e.endCoordinates.height;
      avoidRef.current(e.duration || 250);
    });
    const hide = Keyboard.addListener('keyboardWillHide', (e) => {
      keyboardPx.current = 0;
      avoidRef.current(e.duration || 250);
    });
    return () => {
      show.remove();
      hide.remove();
      keyboardPx.current = 0;
      lifted.current = 0;
      lift.setValue(0);
    };
  }, [avoids, lift]);
  // Content that grows while typing (a new poll option, an error line)
  // changes how far the sheet can rise.
  useEffect(() => {
    if (keyboardPx.current > 0) avoidRef.current(200);
  }, [visiblePx]);

  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [open, onClose]);

  // The responder is created once, so it reaches onClose through a ref.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 4,
      onPanResponderMove: (_, g) => {
        if (g.dy > 0) dragY.setValue(g.dy);
      },
      onPanResponderRelease: (_, g) => {
        if (g.dy > 100 || g.vy > 0.6) onCloseRef.current();
        // Also after onClose: the screen may ask first and stay open.
        Animated.spring(dragY, {
          toValue: 0,
          useNativeDriver: true,
          bounciness: 0,
        }).start();
      },
    }),
  ).current;

  // Web keeps the sheet mounted through the exit transition so the
  // slide-out animation can run before unmount. Native still hard-
  // unmounts on !open.
  if (isWeb ? !mounted : !open) return null;

  // ── Web path — no RN Animated, CSS transition on transform + opacity ─
  if (isWeb) {
    // Desktop rail: floating right panel that mirrors MapSidebar's
    // left-rail geometry. On viewports < desktopWidth we fall through
    // to the standard bottom sheet.
    if (useDesktopRail) {
      // Slightly wider than the left rail (330px) because the sheet's
      // form fields need room, but capped so we don't crowd the map.
      const railWidth = 380;
      return (
        <View style={[StyleSheet.absoluteFillObject, { zIndex: SHEET_Z }]} pointerEvents="box-none">
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t('a11y.closeSheet')}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: c.scrim,
              opacity: entered ? 1 : 0,
              // `transition` is honored by react-native-web; RN-Animated's
              // opacity interpolation on web is what we already avoided.
              transition: 'opacity 260ms cubic-bezier(0.22, 0.9, 0.35, 1)',
            } as any}
          />
          <View
            className="bg-panel-light shadow-lg shadow-black/25 dark:bg-panel-dark"
            style={{
              position: 'absolute',
              right: 20,
              top: 20,
              bottom: 20,
              width: railWidth,
              borderRadius: 28,
              overflow: 'hidden',
              backgroundColor: c.card,
              transform: entered
                ? ([{ translateY: 0 }] as any)
                : ([{ translateY: winHeight }] as any),
              opacity: entered ? 1 : 0,
              transition:
                'transform 260ms cubic-bezier(0.22, 0.9, 0.35, 1), opacity 200ms ease',
            } as any}
          >
            <View className="flex-1 px-5 py-6">{body}</View>
          </View>
          {innerSheets}
        </View>
      );
    }

    // Standard web bottom sheet (mobile / narrow desktop).
    return (
      <View style={[StyleSheet.absoluteFillObject, { zIndex: SHEET_Z }]} pointerEvents="box-none">
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('a11y.closeSheet')}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: c.scrim,
            opacity: entered ? 1 : 0,
            transition: 'opacity 200ms ease',
          } as any}
        />
        <View
          className="bg-panel-light dark:bg-panel-dark"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            ...(autoHeight
              ? { maxHeight: sheetHeightPx }
              : { height: sheetHeightPx }),
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            overflow: 'hidden',
            backgroundColor: c.card,
            transform: entered
              ? ([{ translateY: 0 }] as any)
              : ([{ translateY: winHeight }] as any),
            transition:
              'transform 220ms cubic-bezier(0.22, 0.9, 0.35, 1)',
          } as any}
        >
          <View className="items-center pt-3 pb-2">
            <View className="h-[5px] w-9 rounded-full bg-text-light/20 dark:bg-text-dark/25" />
          </View>
          <View
            className={autoHeight ? 'px-5' : 'flex-1 px-5'}
            style={bottomPad}
          >
            {body}
          </View>
        </View>
        {innerSheets}
      </View>
    );
  }

  // ── Native path — Animated slide + fade + PanResponder ─────────────
  const backdropOpacity = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });
  const enterTranslate = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [80, 0],
  });
  const combinedTranslate = Animated.add(Animated.add(enterTranslate, dragY), lift);

  return (
    <View
      style={[StyleSheet.absoluteFillObject, { zIndex: SHEET_Z }]}
      pointerEvents="box-none"
      // Keeps VoiceOver inside the sheet instead of the screen behind it.
      accessibilityViewIsModal
    >
      <Animated.View
        style={[StyleSheet.absoluteFillObject, { opacity: backdropOpacity }]}
      >
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('a11y.closeSheet')}
          style={{ flex: 1, backgroundColor: c.scrim }}
        />
      </Animated.View>

      <Animated.View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          // autoHeight (native): once onLayout has reported the
          // intrinsic content height, snap the animated container to
          // that. Before we have a measurement, use the full slot but
          // render with opacity: 0 so the measurement pass isn't
          // visible (avoids a one-frame flash of the tall sheet).
          height:
            autoHeight && measuredContentPx != null
              ? Math.min(measuredContentPx, sheetHeightPx)
              : sheetHeightPx,
          transform: [{ translateY: combinedTranslate }],
          opacity: autoHeight && measuredContentPx == null ? 0 : 1,
        }}
        className="overflow-hidden rounded-t-3xl bg-panel-light dark:bg-panel-dark"
      >
        {autoHeight ? (
          // AutoHeight branch: wrap in an onLayout probe so we can
          // measure handle + content together and snap the animated
          // container to that height.
          <View onLayout={onContentLayout}>
            <View className="items-center pt-3 pb-2" {...panResponder.panHandlers}>
              <View className="h-[5px] w-9 rounded-full bg-text-light/20 dark:bg-text-dark/25" />
            </View>
            <View className="px-5" style={bottomPad}>
              {body}
            </View>
          </View>
        ) : (
          // Fixed-height branch: children are direct children of the
          // Animated.View so `flex-1` on the content wrapper actually
          // fills the sheet. Wrapping them in an extra <View> with no
          // flex-1 (as we do for autoHeight) collapses the child, and
          // the sheet ends up rendering blank — nothing but the close
          // button pokes through.
          <>
            <View className="items-center pt-3 pb-2" {...panResponder.panHandlers}>
              <View className="h-[5px] w-9 rounded-full bg-text-light/20 dark:bg-text-dark/25" />
            </View>
            <View className="flex-1 px-5" style={bottomPad}>
              {body}
            </View>
          </>
        )}
      </Animated.View>
      {innerSheets}
    </View>
  );
}
