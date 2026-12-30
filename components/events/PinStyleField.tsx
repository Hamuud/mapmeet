import { Pressable, Text, View } from 'react-native';

import { PIN_EFFECTS } from '@/features/events/pinStyle';
import { useT } from '@/i18n';
import type { PinColor, PinEffect } from '@/types/database';

import { PinColorField } from './PinColorField';
import { PinGlyphField } from './PinGlyphField';

type Props = {
  color: PinColor | null;
  effect: PinEffect;
  glyphs: string[] | null;
  onColorChange: (color: PinColor | null) => void;
  onEffectChange: (effect: PinEffect) => void;
  onGlyphsChange: (glyphs: string[] | null) => void;
  /** Designer (or owner): unlocks free hex and custom falling emoji. */
  freeform: boolean;
};

/** Colour + effect controls for a styled pin.
 *
 *  Shared by the create wizard's Style step and the edit sheet, so a
 *  subscriber changes their pin the same way whichever door they came
 *  in through. Neither caller should render it without checking
 *  `canStylePin` first — this component is presentation only, and
 *  `freeform` likewise mirrors `canStylePinFreeform`. */
export function PinStyleField({
  color,
  effect,
  glyphs,
  onColorChange,
  onEffectChange,
  onGlyphsChange,
  freeform,
}: Props) {
  const t = useT();

  return (
    <View className="gap-5">
      <PinColorField value={color} onChange={onColorChange} freeform={freeform} />

      <View className="gap-2">
        <Text className="text-[13px] font-semibold text-ink2-light dark:text-ink2-dark">
          {t('pinStyle.effect')}
        </Text>
        <View className="flex-row flex-wrap gap-2">
          {PIN_EFFECTS.map((e) => {
            const on = effect === e.key;
            return (
              <Pressable
                key={e.key}
                onPress={() => onEffectChange(e.key)}
                className={[
                  'rounded-xl border px-3.5 py-2.5',
                  on
                    ? 'border-brand-500 bg-brand-500/10 dark:border-brand-300 dark:bg-brand-300/20'
                    : 'border-transparent bg-elevated-light dark:bg-elevated-dark',
                ].join(' ')}
              >
                <Text
                  className={[
                    'text-[13px] font-semibold',
                    on ? 'text-brand-500 dark:text-brand-300' : 'text-text-light dark:text-text-dark',
                  ].join(' ')}
                >
                  {t(e.labelKey)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Custom particles only mean anything under the falling effect,
          and the DB clears them if the effect moves elsewhere — so the
          picker appears exactly when it applies. */}
      {freeform && effect === 'stars' ? (
        <PinGlyphField value={glyphs} onChange={onGlyphsChange} />
      ) : null}
    </View>
  );
}
