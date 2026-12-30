import { BlurView } from 'expo-blur';
import type { StyleProp, ViewStyle } from 'react-native';
import { Platform, StyleSheet, View } from 'react-native';

import { useReduceTransparency } from '@/hooks/useReduceTransparency';
import { useThemeColors } from '@/hooks/useThemeColors';

type Props = {
  children?: React.ReactNode;
  /** `regular` for bars and buttons, `thick` where text must win. */
  level?: 'regular' | 'thick';
  radius?: number;
  /** Off for small repeated pieces such as map chips: at that size the
   *  blur can't be seen, and eight live ones over a map can be felt. */
  blur?: boolean;
  /** Lift off the page. Off for glass that sits inside other glass. */
  shadow?: boolean;
  style?: StyleProp<ViewStyle>;
  className?: string;
};

/** The app's one glass material: blur, tint, a lit edge, a soft shadow.
 *
 *  For controls that float over content and nothing else. Lists, cards
 *  and messages stay opaque; that contrast is what makes this read as
 *  glass rather than as fog.
 *
 *  Falls back to a solid surface where blur is unavailable or unwanted:
 *  Android, where a live blur over the map costs frames, and iOS with
 *  Reduce Transparency switched on. */
export function GlassSurface({
  children,
  level = 'regular',
  radius = 999,
  blur = true,
  shadow = true,
  style,
  className,
}: Props) {
  const c = useThemeColors();
  const reduced = useReduceTransparency();
  const opaque = Platform.OS === 'android' || reduced || !blur;
  const tint = level === 'thick' ? c.glassThick : c.glass;

  return (
    <View
      className={className}
      style={[
        { borderRadius: radius },
        // iOS draws a shadow cheaply only behind an opaque view, so the
        // pieces that can be opaque are.
        opaque ? { backgroundColor: c.raised } : null,
        shadow ? styles.shadow : null,
        style,
      ]}
    >
      {opaque ? null : (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { borderRadius: radius, overflow: 'hidden' },
            Platform.OS === 'web' ? (WEB_BLUR as ViewStyle) : null,
          ]}
        >
          {Platform.OS === 'ios' ? (
            <BlurView
              intensity={level === 'thick' ? 50 : 36}
              tint={c.isDark ? 'dark' : 'light'}
              style={StyleSheet.absoluteFill}
            />
          ) : null}
          <View style={[StyleSheet.absoluteFill, { backgroundColor: tint }]} />
        </View>
      )}
      {children}
      {/* The lit edge, drawn last so content can't cover it. */}
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            borderRadius: radius,
            borderWidth: Platform.OS === 'web' ? 1 : StyleSheet.hairlineWidth * 2,
            borderColor: opaque ? c.hairline : c.glassEdge,
          },
        ]}
      />
    </View>
  );
}

const WEB_BLUR = {
  // Below siblings the browser leaves unpositioned, such as <input>.
  zIndex: -1,
  backdropFilter: 'blur(20px) saturate(1.6)',
  WebkitBackdropFilter: 'blur(20px) saturate(1.6)',
};

const styles = StyleSheet.create({
  shadow: {
    shadowColor: '#14141A',
    shadowOpacity: 0.14,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
});
