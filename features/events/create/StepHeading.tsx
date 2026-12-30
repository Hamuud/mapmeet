import { Text, View } from 'react-native';

type Props = {
  title: string;
  hint: string;
};

/** Every wizard step opens with the same two lines: a question in Title and
 *  one sentence of context. Splitting the form across screens only helps
 *  if each screen says plainly what it wants. */
export function StepHeading({ title, hint }: Props) {
  return (
    <View className="gap-1.5">
      <Text className="text-[22px] font-bold leading-7 text-text-light dark:text-text-dark">
        {title}
      </Text>
      <Text className="text-[15px] leading-5 text-ink2-light dark:text-ink2-dark">
        {hint}
      </Text>
    </View>
  );
}
