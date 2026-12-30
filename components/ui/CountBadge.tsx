import { Text, View } from 'react-native';

/** Unread count. The one place besides Create where orange appears. */
export function CountBadge({ count }: { count: number }) {
  return (
    <View className="h-5 min-w-[20px] items-center justify-center rounded-full bg-accent-500 px-1.5">
      <Text className="text-[12px] font-bold leading-4 text-white">
        {count > 99 ? '99+' : count}
      </Text>
    </View>
  );
}
