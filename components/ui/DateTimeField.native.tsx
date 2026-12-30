import DateTimePicker from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';

import { currentBcp47, useT } from '@/i18n';
import { useThemeColors } from '@/hooks/useThemeColors';
import { Icon } from '@/components/ui/Icon';

export type DateTimeFieldProps = {
  mode: 'date' | 'time';
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Earliest day that can be picked, `YYYY-MM-DD`. Dates only. */
  min?: string;
  error?: string;
};

function toDate(mode: 'date' | 'time', value: string): Date {
  if (mode === 'date') {
    const [y, m, d] = value.split('-').map(Number);
    if (!y || !m || !d) return new Date();
    return new Date(y, m - 1, d);
  }
  const [h, mi] = value.split(':').map(Number);
  const d = new Date();
  d.setHours(h ?? 0, mi ?? 0, 0, 0);
  return d;
}

function serialize(mode: 'date' | 'time', d: Date): string {
  if (mode === 'date') {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate(),
    ).padStart(2, '0')}`;
  }
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function display(mode: 'date' | 'time', value: string): string {
  const d = toDate(mode, value);
  return mode === 'date'
    ? d.toLocaleDateString(currentBcp47(), { weekday: 'short', month: 'short', day: 'numeric' })
    : d.toLocaleTimeString(currentBcp47(), { hour: 'numeric', minute: '2-digit' });
}

/** iOS draws its own compact control, so there the control is the field.
 *  Android shows the value and opens the system dialog on tap. */
export function DateTimeField({ mode, label, value, onChange, min, error }: DateTimeFieldProps) {
  const [open, setOpen] = useState(false);
  const { isDark } = useThemeColors();
  const ios = Platform.OS === 'ios';
  const t = useT();
  const empty = t(mode === 'date' ? 'date.pickDate' : 'date.pickTime');

  const picker = (
    <DateTimePicker
      value={toDate(mode, value || serialize(mode, new Date()))}
      mode={mode}
      minimumDate={mode === 'date' && min ? toDate('date', min) : undefined}
      display={ios ? 'compact' : 'default'}
      themeVariant={isDark ? 'dark' : 'light'}
      accessibilityLabel={label}
      onChange={(_, d) => {
        if (!ios) setOpen(false);
        if (d) onChange(serialize(mode, d));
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
            {value ? display(mode, value) : empty}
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
