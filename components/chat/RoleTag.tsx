import { Text, View } from 'react-native';

/** Says in a word who runs a group or an event. It was a star, which
 *  people had to guess at. */
export function RoleTag({ label }: { label: string }) {
  return (
    <View className="rounded-full bg-brand-500/10 px-2 py-0.5 dark:bg-brand-300/20">
      <Text className="text-[11px] font-semibold text-brand-500 dark:text-brand-300">
        {label}
      </Text>
    </View>
  );
}
