import { View } from 'react-native';

type Props = {
  children: React.ReactNode;
  /** For forms and prompts, where a wide field or button reads worse. */
  narrow?: boolean;
};

/** Holds a screen's content in a readable column on tablets and desktop;
 *  on a phone it changes nothing. Sheets and dialogs go outside it, so
 *  their scrims still cover the whole window. */
export function ScreenColumn({ children, narrow }: Props) {
  return (
    <View
      className={`w-full flex-1 self-center ${narrow ? 'max-w-[480px]' : 'max-w-[720px]'}`}
    >
      {children}
    </View>
  );
}
