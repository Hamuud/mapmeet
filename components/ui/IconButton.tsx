import { Pressable, View } from 'react-native';

import { GlassSurface } from './GlassSurface';
import { Icon, type IconName } from './Icon';

type Props = {
  icon: IconName;
  onPress?: () => void;
  accessibilityLabel: string;
  /** `glass` when it floats over content, `solid` on a card or sheet,
   *  `plain` inside something that is already a surface. */
  material?: 'glass' | 'solid' | 'plain';
  size?: 44 | 36;
  tone?: React.ComponentProps<typeof Icon>['tone'];
  disabled?: boolean;
  selected?: boolean;
};

/** Round icon button. The 36 size keeps a 44pt touch area. */
export function IconButton({
  icon,
  onPress,
  accessibilityLabel,
  material = 'solid',
  size = 44,
  tone = 'text',
  disabled,
  selected,
}: Props) {
  const box = { width: size, height: size };
  const glyph = <Icon name={icon} size={size === 44 ? 20 : 18} tone={tone} />;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled, selected }}
      hitSlop={size === 36 ? 4 : 0}
      className={`active:opacity-60 ${disabled ? 'opacity-40' : ''}`}
    >
      {material === 'glass' ? (
        <GlassSurface style={box} className="items-center justify-center">
          {glyph}
        </GlassSurface>
      ) : (
        <View
          style={box}
          className={[
            'items-center justify-center rounded-full',
            material === 'solid' ? 'bg-elevated-light dark:bg-elevated-dark' : '',
          ].join(' ')}
        >
          {glyph}
        </View>
      )}
    </Pressable>
  );
}
