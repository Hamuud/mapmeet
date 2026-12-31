import { GlassSurface } from '@/components/ui/GlassSurface';
import { Icon } from '@/components/ui/Icon';
import { TextField } from '@/components/ui/TextField';
import { useT } from '@/i18n';
import { Pressable, View } from 'react-native';

type Props = {
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  onSubmit?: () => void;
  /** Over the map. Elsewhere it is a plain recessed field. */
  glass?: boolean;
  autoFocus?: boolean;
};

export function SearchBar({
  value,
  onChangeText,
  placeholder,
  onSubmit,
  glass = false,
  autoFocus,
}: Props) {
  const t = useT();
  const field = (
    <>
      <Icon name="search" size={18} tone="muted" />
      <TextField
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder ?? t('sidebar.searchPlaceholder')}
        returnKeyType="search"
        autoFocus={autoFocus}
        onSubmitEditing={onSubmit}
        className="ml-2 h-full flex-1 text-[16px] text-text-light outline-none dark:text-text-dark"
      />
      {value.length > 0 ? (
        <Pressable
          onPress={() => onChangeText('')}
          accessibilityLabel={t('a11y.clear')}
          hitSlop={12}
        >
          <Icon name="close-circle" size={18} tone="muted" />
        </Pressable>
      ) : null}
    </>
  );
  return glass ? (
    <GlassSurface level="thick" className="h-12 flex-row items-center px-4">
      {field}
    </GlassSurface>
  ) : (
    <View className="h-11 flex-row items-center rounded-full bg-elevated-light px-4 dark:bg-elevated-dark">
      {field}
    </View>
  );
}
