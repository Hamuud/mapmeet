import DateTimePicker from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';

import { useT } from '@/i18n';
import { useThemeColors } from '@/hooks/useThemeColors';
import { Icon } from '@/components/ui/Icon';
import { displayPart, fromDate, toDate } from '@/utils/dateParts';

export type DateTimeFieldProps = {
  mode: 'date' | 'time';
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Earliest day that can be picked, `YYYY-MM-DD`. Dates only. */
  min?: string;
  /** Where the dialog opens while the field is empty. Android only: the
   *  browser's own field starts blank. */
  suggested?: string;
  error?: string;
};

/** iOS draws its own compact control, so there the control is the field.
 *  Android shows the value and opens the system dialog on tap. */
export function DateTimeField({
  mode,
  label,
  value,
  onChange,
  min,
  suggested,
  error,
}: DateTimeFieldProps) {
  const [open, setOpen] = useState(false);
  const { isDark } = useThemeColors();
  const ios = Platform.OS === 'ios';
  const t = useT();
  const empty = t(mode === 'date' ? 'date.pickDate' : 'date.pickTime');

  const picker = (
    <DateTimePicker
      value={toDate(mode, value || suggested || fromDate(mode, new Date()))}
      mode={mode}
      minimumDate={mode === 'date' && min ? toDate('date', min) : undefined}
      display={ios ? 'compact' : 'default'}
      themeVariant={isDark ? 'dark' : 'light'}
      accessibilityLabel={label}
      onChange={(_, d) => {
        if (!ios) setOpen(false);
        if (d) onChange(fromDate(mode, d));
      }}
    />
  );
  const box = [
    'h-12 flex-row items-center rounded-xl border bg-panel-light dark:bg-panel-dark',
    error
      ? 'border-danger-light dark:border-danger-dark'
      : 'border-border-light dark:border-border-dark',
  ].join(' ');

  return (
    <View className="w-full">
      {/* Same label as Input; the two sit side by side in forms. */}
      <Text className="mb-1.5 text-[13px] font-semibold text-ink2-light dark:text-ink2-dark">
        {label}
      </Text>
      {ios ? (
        <View className={`${box} justify-between gap-2 pl-3.5 pr-1.5`}>
          <Icon name={mode === 'date' ? 'calendar-outline' : 'time-outline'} size={18} tone="muted" />
          {/* The control always shows a date, so an empty field has to
              say that nothing has been picked yet. */}
          {value ? null : (
            <Text className="flex-1 text-base text-muted-light dark:text-muted-dark" numberOfLines={1}>
              {empty}
            </Text>
          )}
          {picker}
        </View>
      ) : (
        <Pressable onPress={() => setOpen(true)} className={`${box} px-4`}>
          <Text className="text-base text-text-light dark:text-text-dark">
            {value ? displayPart(mode, value) : empty}
          </Text>
        </Pressable>
      )}
      {!ios && open ? picker : null}

      {error ? (
        <Text className="mt-1.5 text-xs text-danger-light dark:text-danger-dark">{error}</Text>
      ) : null}
    </View>
  );
}
