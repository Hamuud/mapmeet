import { Text, View } from 'react-native';
import { useThemeColors } from '@/hooks/useThemeColors';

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

/** Web uses the native HTML picker. Text color + colorScheme follow the
 *  app's effective theme (NativeWind's `useColorScheme`, driven by the
 *  Light/Dark/Auto toggle in Settings) instead of the raw OS setting,
 *  so a user who forced Light doesn't get white-on-white text just
 *  because their OS is in dark mode. */
export function DateTimeField({ mode, label, value, onChange, min, error }: DateTimeFieldProps) {
  const { text, isDark } = useThemeColors();

  return (
    <View className="w-full">
      {/* Same label as Input; the two sit side by side in forms. */}
      <Text className="mb-1.5 text-[13px] font-semibold text-ink2-light dark:text-ink2-dark">
        {label}
      </Text>
      <View
        className={[
          'h-12 justify-center rounded-xl border px-4',
          'bg-panel-light dark:bg-panel-dark',
          error ? 'border-danger-light dark:border-danger-dark' : 'border-border-light dark:border-border-dark',
        ].join(' ')}
      >
        <input
          type={mode}
          min={mode === 'date' ? min : undefined}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          style={{
            border: 'none',
            outline: 'none',
            background: 'transparent',
            color: text,
            colorScheme: isDark ? 'dark' : 'light',
            fontSize: 16,
            width: '100%',
            fontFamily: 'inherit',
          }}
        />
      </View>
      {error ? <Text className="mt-1.5 text-xs text-danger-light dark:text-danger-dark">{error}</Text> : null}
    </View>
  );
}
