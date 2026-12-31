import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { GlassSurface } from '@/components/ui/GlassSurface';
import { Icon, type IconName } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { useT } from '@/i18n';

type Action = {
  icon: IconName;
  label: string;
  onPress: () => void;
};

type Props = {
  onBack: () => void;
  avatar: React.ReactNode;
  title: string;
  /** After the name: the verified tick. */
  titleBadge?: React.ReactNode;
  subtitle: string;
  /** Green, for "online". */
  subtitleLive?: boolean;
  /** Notifications are off. The switch is in the room's own panel. */
  muted?: boolean;
  onPressTitle: () => void;
  titleLabel?: string;
  /** The title leads to another page, not to a panel over this one. */
  titleOpensPage?: boolean;
  actions: Action[];
  /** Reports where the messages have to start. */
  onHeight: (height: number) => void;
};

/** Height before the first layout pass, so the list doesn't jump. */
const INITIAL_HEIGHT = 56;

/** The list's top margin, and the setter `RoomHeader` reports to. */
export function useRoomHeaderHeight() {
  return useState(INITIAL_HEIGHT);
}

/** Header for all three kinds of chat room: back, who or what this is,
 *  and the room's actions, as three pieces of glass. Messages stop below
 *  it: passing underneath, scraps of them showed between the pieces, and
 *  the date label named a message nobody could see. */
export function RoomHeader({
  onBack,
  avatar,
  title,
  titleBadge,
  subtitle,
  subtitleLive,
  muted,
  onPressTitle,
  titleLabel,
  titleOpensPage,
  actions,
  onHeight,
}: Props) {
  const t = useT();
  return (
    <View
      pointerEvents="box-none"
      onLayout={(e) => onHeight(e.nativeEvent.layout.height)}
      className="absolute inset-x-0 top-0 z-10 flex-row items-start gap-2 px-3 pb-2 pt-1"
    >
      <IconButton
        icon="chevron-back"
        material="glass"
        onPress={onBack}
        accessibilityLabel={t('common.back')}
      />

      <Pressable
        onPress={onPressTitle}
        accessibilityRole="button"
        accessibilityLabel={titleLabel}
        className="flex-1 active:opacity-70"
      >
        <GlassSurface
          level="thick"
          radius={22}
          className="min-h-[44px] flex-row items-center gap-2 py-1 pl-1.5 pr-3"
        >
          {avatar}
          <View className="flex-1">
            <View className="flex-row items-center gap-1">
              <Text
                className="shrink text-[15px] font-semibold leading-[18px] text-text-light dark:text-text-dark"
                numberOfLines={1}
              >
                {title}
              </Text>
              {titleBadge}
              {muted ? <Icon name="notifications-off" size={12} tone="muted" /> : null}
              {/* The title opens something; nothing else says so. */}
              <Icon
                name={titleOpensPage ? 'chevron-forward' : 'chevron-down'}
                size={12}
                tone="muted"
              />
            </View>
            <Text
              className={[
                'text-[12px] leading-[15px]',
                subtitleLive
                  ? 'font-semibold text-success-light dark:text-success-dark'
                  : 'text-ink2-light dark:text-ink2-dark',
              ].join(' ')}
              numberOfLines={1}
            >
              {subtitle}
            </Text>
          </View>
        </GlassSurface>
      </Pressable>

      <GlassSurface level="thick" className="h-11 flex-row items-center px-1">
        {actions.map((a) => (
          <Pressable
            key={a.label}
            onPress={a.onPress}
            accessibilityRole="button"
            accessibilityLabel={a.label}
            className="h-11 w-10 items-center justify-center active:opacity-50"
          >
            <Icon name={a.icon} size={20} tone="text" />
          </Pressable>
        ))}
      </GlassSurface>
    </View>
  );
}
