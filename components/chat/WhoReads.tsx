import { Text, View } from 'react-native';

/** At the very start of a conversation: who it is between. People look for
 *  this before writing anything personal, and in a new chat it is right
 *  there with the first message. */
export function WhoReads({ text }: { text: string }) {
  return (
    // The top is where the date label floats while scrolling.
    <View className="items-center px-10 pb-3 pt-10">
      <Text className="text-center text-[12px] leading-4 text-muted-light dark:text-muted-dark">
        {text}
      </Text>
    </View>
  );
}
