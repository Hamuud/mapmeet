import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';

import { FriendPicker, PickedFriends } from '@/components/events/FriendPicker';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { IconButton } from '@/components/ui/IconButton';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/Toast';
import { useFriends } from '@/hooks/useFriends';
import { useT } from '@/i18n';
import { groupsService } from '@/services/groups.service';
import type { ProfileRef } from '@/types';

type Props = {
  open: boolean;
  viewerId: string | null;
  onClose: () => void;
  /** Called after a group is created, with its id — parent refreshes. */
  onCreated: (groupId: string) => void;
};

const EMOJI_CHOICES = ['💬', '🎉', '🍕', '⚽', '🎸', '🏔️', '🎮', '☕'];

/** Create a group: a name, a picture, and which friends. Only friends can
 *  be picked (the server enforces the same rule), with the same list used
 *  for inviting to an event. */
export function NewGroupSheet({ open, viewerId, onClose, onCreated }: Props) {
  const t = useT();
  const toast = useToast();
  const { height } = useWindowDimensions();
  const friends = useFriends(viewerId, open);
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState(EMOJI_CHOICES[0]!);
  const [picked, setPicked] = useState<ProfileRef[]>([]);
  const [creating, setCreating] = useState(false);
  // What is missing is only said once they have tried to go on. A button
  // that is simply grey never explains itself.
  const [tried, setTried] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName('');
    setEmoji(EMOJI_CHOICES[0]!);
    setPicked([]);
    setTried(false);
  }, [open]);

  const toggle = (friend: ProfileRef) =>
    setPicked((prev) =>
      prev.some((f) => f.id === friend.id)
        ? prev.filter((f) => f.id !== friend.id)
        : [...prev, friend],
    );

  const nameMissing = tried && !name.trim();
  const friendsMissing = tried && picked.length === 0;

  const handleCreate = async () => {
    const trimmed = name.trim();
    setTried(true);
    if (!trimmed || picked.length === 0) return;
    setCreating(true);
    try {
      const groupId = await groupsService.create(
        trimmed,
        emoji,
        picked.map((f) => f.id),
      );
      onCreated(groupId);
      onClose();
      router.navigate({ pathname: '/group/[id]', params: { id: groupId } });
    } catch (e) {
      toast.show(e instanceof Error ? e.message : t('newGroup.failed'), 'error');
    } finally {
      setCreating(false);
    }
  };

  return (
    <BottomSheet open={open} onClose={onClose} heightPct={0.9} autoHeight>
      <View className="gap-4 pb-1">
        <View className="flex-row items-center gap-3">
          <Text className="flex-1 text-[22px] font-bold leading-7 text-text-light dark:text-text-dark">
            {t('newGroup.title')}
          </Text>
          <IconButton
            icon="close"
            onPress={onClose}
            accessibilityLabel={t('common.close')}
          />
        </View>

        <ScrollView
          style={{ maxHeight: Math.round(height * 0.56) }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View className="gap-4">
            <View className="gap-1.5">
              <Text className="text-[13px] font-semibold text-ink2-light dark:text-ink2-dark">
                {t('newGroup.nameLabel')}
              </Text>
              <View className="flex-row items-center gap-2">
                <View className="h-12 w-12 items-center justify-center rounded-xl bg-elevated-light dark:bg-elevated-dark">
                  <Text style={{ fontSize: 24 }}>{emoji}</Text>
                </View>
                <View
                  className={[
                    'h-12 flex-1 justify-center rounded-xl border bg-panel-light px-4 dark:bg-panel-dark',
                    nameMissing
                      ? 'border-danger-light dark:border-danger-dark'
                      : 'border-border-light dark:border-border-dark',
                  ].join(' ')}
                >
                  <TextField
                    value={name}
                    onChangeText={setName}
                    placeholder={t('newGroup.namePlaceholder')}
                    accessibilityLabel={t('newGroup.nameLabel')}
                    maxLength={60}
                    returnKeyType="done"
                    className="text-[16px] text-text-light outline-none dark:text-text-dark"
                  />
                </View>
              </View>
              {nameMissing ? <Missing text={t('newGroup.needName')} /> : null}
            </View>

            <View className="gap-1.5">
              <Text className="text-[13px] font-semibold text-ink2-light dark:text-ink2-dark">
                {t('newGroup.picture')}
              </Text>
              <View className="flex-row gap-1.5">
                {EMOJI_CHOICES.map((e) => (
                  <Pressable
                    key={e}
                    onPress={() => setEmoji(e)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: e === emoji }}
                    accessibilityLabel={e}
                    className={[
                      'h-11 flex-1 items-center justify-center rounded-xl border',
                      e === emoji
                        ? 'border-brand-500 bg-brand-500/10 dark:border-brand-300 dark:bg-brand-300/20'
                        : 'border-transparent bg-elevated-light dark:bg-elevated-dark',
                    ].join(' ')}
                  >
                    <Text style={{ fontSize: 20 }}>{e}</Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View className="gap-1.5">
              <Text className="text-[13px] font-semibold text-ink2-light dark:text-ink2-dark">
                {t('newGroup.addFriends')}
              </Text>
              {/* Always here: it matters most once somebody is picked. Says
                  when, because "Add" sounds as if it happened at once. */}
              <Text className="mb-1 text-[13px] leading-[18px] text-ink2-light dark:text-ink2-dark">
                {t('newGroup.whenTold', { button: t('newGroup.create') })}
              </Text>
              <FriendPicker
                friends={friends}
                stateOf={(f) => (picked.some((p) => p.id === f.id) ? 'selected' : 'idle')}
                onPress={toggle}
              />
            </View>
          </View>
        </ScrollView>

        {/* Outside the scroll, so who is coming is on screen with the
            button that makes it final. */}
        <PickedFriends
          friends={picked}
          onRemove={toggle}
          hint={t(
            friendsMissing || name.trim() ? 'newGroup.needFriend' : 'newGroup.needBoth',
          )}
          problem={friendsMissing}
        />
        <PrimaryButton
          label={t('newGroup.create')}
          loading={creating}
          // Looks unfinished until it isn't, but still answers a tap with
          // what is missing.
          className={name.trim() && picked.length > 0 ? '' : 'opacity-50'}
          onPress={() => void handleCreate()}
          fullWidth
        />
      </View>
    </BottomSheet>
  );
}

function Missing({ text }: { text: string }) {
  return (
    <Text
      accessibilityLiveRegion="polite"
      className="text-[13px] text-danger-light dark:text-danger-dark"
    >
      {text}
    </Text>
  );
}
