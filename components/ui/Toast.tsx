import { useSegments } from 'expo-router';
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTabBarInset } from './FloatingTabBar';
import { GlassSurface } from './GlassSurface';
import { Icon } from './Icon';

type Variant = 'info' | 'success' | 'error';

/** Bottom is for a small confirmation of what was just tapped. */
type Placement = 'top' | 'bottom';

type Toast = {
  id: number;
  message: string;
  variant: Variant;
  placement: Placement;
};

type Ctx = {
  show: (message: string, variant?: Variant, placement?: Placement) => void;
};

const ToastContext = createContext<Ctx | null>(null);

const ICON: Record<Variant, React.ComponentProps<typeof Icon>> = {
  info: { name: 'information-circle', tone: 'brand' },
  success: { name: 'checkmark-circle', tone: 'success' },
  error: { name: 'alert-circle', tone: 'danger' },
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const tabBar = useTabBarInset();
  const onTab = useSegments()[0] === '(tabs)';
  const [toast, setToast] = useState<Toast | null>(null);
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(-20);
  const nextId = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismiss = useCallback(
    (id: number, away: number) => {
      opacity.value = withTiming(0, { duration: 180 });
      translateY.value = withTiming(away, { duration: 180 });
      // Only this one: another may have been shown while it faded.
      setTimeout(() => setToast((cur) => (cur?.id === id ? null : cur)), 200);
    },
    [opacity, translateY],
  );

  const show = useCallback(
    (message: string, variant: Variant = 'info', placement: Placement = 'top') => {
      if (timer.current) clearTimeout(timer.current);
      const id = ++nextId.current;
      // Slides in from, and back out to, the edge it's near.
      const away = placement === 'top' ? -20 : 20;
      setToast({ id, message, variant, placement });
      if (opacity.value === 0) translateY.value = away;
      opacity.value = withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) });
      translateY.value = withTiming(0, { duration: 220, easing: Easing.out(Easing.cubic) });
      timer.current = setTimeout(() => dismiss(id, away), 2600);
    },
    [dismiss, opacity, translateY],
  );

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  const ctxValue = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={ctxValue}>
      {children}
      {toast ? (
        <View
          pointerEvents="none"
          className="absolute inset-x-0 items-center px-4"
          style={[
            { zIndex: 9999 },
            toast.placement === 'top'
              ? { top: insets.top + 60 }
              : { bottom: onTab ? tabBar : insets.bottom + 16 },
          ]}
        >
          <Animated.View style={style} accessibilityLiveRegion="polite">
            <GlassSurface
              level="thick"
              radius={22}
              className="max-w-md flex-row items-center gap-2.5 px-4 py-3"
            >
              <Icon {...ICON[toast.variant]} size={20} />
              <Text className="shrink text-[15px] font-semibold text-text-light dark:text-text-dark">
                {toast.message}
              </Text>
            </GlassSurface>
          </Animated.View>
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast(): Ctx {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}
