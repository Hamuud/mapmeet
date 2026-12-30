import { Text, View } from 'react-native';

/** Small status label: a date, a distance, Private, Host. Sentence case,
 *  tinted by meaning, readable in both themes. */
type Tone =
  | 'neutral'
  | 'primary'
  | 'accent'
  | 'private'
  | 'success'
  | 'warning'
  | 'brand'; // alias of `primary` — kept for backward compat

const bg: Record<Tone, string> = {
  neutral: 'bg-elevated-light dark:bg-elevated-dark',
  primary: 'bg-brand-500/10 dark:bg-brand-300/20',
  brand: 'bg-brand-500/10 dark:bg-brand-300/20',
  accent: 'bg-warning-light/10 dark:bg-warning-dark/20',
  private: 'bg-warning-light/10 dark:bg-warning-dark/20',
  success: 'bg-success-light/10 dark:bg-success-dark/20',
  warning: 'bg-warning-light/10 dark:bg-warning-dark/20',
};

const text: Record<Tone, string> = {
  neutral: 'text-ink2-light dark:text-ink2-dark',
  primary: 'text-brand-500 dark:text-brand-300',
  brand: 'text-brand-500 dark:text-brand-300',
  accent: 'text-warning-light dark:text-warning-dark',
  private: 'text-warning-light dark:text-warning-dark',
  success: 'text-success-light dark:text-success-dark',
  warning: 'text-warning-light dark:text-warning-dark',
};

type Props = {
  label: string;
  tone?: Tone;
  icon?: React.ReactNode;
};

export function Badge({ label, tone: t = 'neutral', icon }: Props) {
  return (
    <View
      className={[
        'flex-row items-center gap-1 rounded-full px-2.5 py-1',
        bg[t],
      ].join(' ')}
    >
      {icon}
      <Text
        className={[
          'text-[12px] font-semibold',
          text[t],
        ].join(' ')}
      >
        {label}
      </Text>
    </View>
  );
}
