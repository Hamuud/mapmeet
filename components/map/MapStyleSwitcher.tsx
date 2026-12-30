import { useState } from 'react';
import { Pressable, Text } from 'react-native';

import { GlassSurface } from '@/components/ui/GlassSurface';
import { IconButton } from '@/components/ui/IconButton';
import { Icon, type IconName } from '@/components/ui/Icon';
import { useT, type TranslationKey } from '@/i18n';
import type { MapStyle } from './Map.types';

type Option = {
  value: MapStyle;
  labelKey: TranslationKey;
  icon: IconName;
};

const OPTIONS: Option[] = [
  { value: 'streets', labelKey: 'mapStyle.streets', icon: 'map' },
  { value: 'satellite', labelKey: 'mapStyle.satellite', icon: 'globe' },
  { value: 'terrain', labelKey: 'mapStyle.terrain', icon: 'trail-sign' },
];

type Props = {
  value: MapStyle;
  onChange: (style: MapStyle) => void;
};

/** Floating layer picker. A single glass button until tapped, then the
 *  three styles in a row; picking one closes it again. */
export function MapStyleSwitcher({ value, onChange }: Props) {
  const t = useT();
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <IconButton
        icon="layers-outline"
        material="glass"
        onPress={() => setOpen(true)}
        accessibilityLabel={t('a11y.changeMapStyle')}
      />
    );
  }

  return (
    <GlassSurface level="thick" className="h-11 flex-row items-center p-1">
      {OPTIONS.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => {
              onChange(opt.value);
              setOpen(false);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            className={[
              'h-9 flex-row items-center gap-1.5 rounded-full px-3 active:opacity-60',
              active ? 'bg-brand-500/10 dark:bg-brand-300/20' : '',
            ].join(' ')}
          >
            <Icon name={opt.icon} size={16} tone={active ? 'brand' : 'text'} />
            <Text
              className={[
                'text-[13px] font-semibold',
                active
                  ? 'text-brand-500 dark:text-brand-300'
                  : 'text-text-light dark:text-text-dark',
              ].join(' ')}
            >
              {t(opt.labelKey)}
            </Text>
          </Pressable>
        );
      })}
    </GlassSurface>
  );
}
