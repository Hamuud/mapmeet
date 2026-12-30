import { Text, View } from 'react-native';

type Props = {
  title: string;
  hint?: string;
};

/** Every wizard step opens the same way: the question in Title, and one
 *  sentence only where the question needs it. */
export function StepHeading({ title, hint }: Props) {
  return (
    <View className="gap-1.5">
      <Text
        accessibilityRole="header"
        className="text-[22px] font-bold leading-7 text-text-light dark:text-text-dark"
      >
        {title}
      </Text>
      {hint ? (
        <Text className="text-[15px] leading-5 text-ink2-light dark:text-ink2-dark">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}
