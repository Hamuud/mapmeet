import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { TextField } from '@/components/ui/TextField';
import { useT } from '@/i18n';
import { firstEmoji } from '@/utils/emoji';

/** One row, always on screen. */
const QUICK_PICKS = ['🎉', '☕', '🍕', '🍺', '⚽'];

/** Behind "More": what people actually plan. */
const MORE_PICKS = [
  '🎂',
  '🎸',
  '🎤',
  '🎮',
  '🎬',
  '🎨',
  '📚',
  '🏃',
  '🚴',
  '🏀',
  '🏐',
  '🧘',
  '🏖️',
  '⛺',
  '🥾',
  '🐶',
  '🍷',
  '🍔',
  '🍣',
  '💃',
  '💻',
  '🎲',
  '🛍️',
  '✈️',
];

type Props = {
  value: string;
  onChange: (emoji: string) => void;
};

/** Emoji for an event: five suggestions, a longer list behind "More", and
 *  a field in there for anything else. */
export function EmojiPicker({ value, onChange }: Props) {
  const t = useT();
  const [open, setOpen] = useState(false);

  // A choice from outside the row takes its first place, so the selected
  // emoji is always one of the tiles you can see.
  const row =
    !value || QUICK_PICKS.includes(value)
      ? QUICK_PICKS
      : [value, ...QUICK_PICKS.slice(0, QUICK_PICKS.length - 1)];

  // Picking one is the end of it: left open, the same emoji stood in the
  // row and in the list, both marked.
  const pick = (item: string) => {
    onChange(item);
    setOpen(false);
  };

  const tile = (item: string) => {
    const active = item === value;
    return (
      <Pressable
        key={item}
        onPress={() => pick(item)}
        className={[
          'h-12 flex-1 items-center justify-center rounded-xl border',
          active
            ? 'border-brand-500 bg-brand-500/10 dark:border-brand-300 dark:bg-brand-300/20'
            : 'border-transparent bg-elevated-light dark:bg-elevated-dark',
        ].join(' ')}
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
        accessibilityLabel={t('emoji.pick', { emoji: item })}
      >
        <Text style={{ fontSize: 22 }}>{item}</Text>
      </Pressable>
    );
  };

  return (
    <View className="gap-2">
      <View className="flex-row gap-2">
        {row.map(tile)}
        <Pressable
          onPress={() => setOpen((v) => !v)}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel={t('emoji.more')}
          className="h-12 flex-1 items-center justify-center rounded-xl bg-elevated-light dark:bg-elevated-dark"
        >
          <Icon
            name={open ? 'chevron-up' : 'ellipsis-horizontal'}
            size={20}
            tone="brand"
          />
        </Pressable>
      </View>

      {open ? (
        <>
          {[0, 1, 2, 3].map((r) => (
            <View key={r} className="flex-row gap-2">
              {MORE_PICKS.slice(r * 6, r * 6 + 6).map(tile)}
            </View>
          ))}
          <TextField
            value=""
            // One emoji or nothing: a typed letter simply doesn't take.
            onChangeText={(next) => {
              const one = firstEmoji(next);
              if (one) pick(one);
            }}
            placeholder={t('emoji.typeOwn')}
            accessibilityLabel={t('emoji.typeOwn')}
            // Long enough for any single cluster to arrive whole; cutting
            // a paste here could sever a family or a flag mid-pair.
            maxLength={64}
            autoCapitalize="none"
            autoCorrect={false}
            className="h-12 rounded-xl border border-border-light bg-panel-light px-4 text-[16px] text-text-light outline-none dark:border-border-dark dark:bg-panel-dark dark:text-text-dark"
          />
        </>
      ) : null}
    </View>
  );
}
