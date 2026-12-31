import { useEffect, useState } from 'react';
import { ScrollView, Text, useWindowDimensions, View } from 'react-native';

import { FriendPicker, PickedFriends } from '@/components/events/FriendPicker';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { IconButton } from '@/components/ui/IconButton';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { useToast } from '@/components/ui/Toast';
import { useFriends } from '@/hooks/useFriends';
import { useT } from '@/i18n';
import { groupsService } from '@/services/groups.service';
import type { ProfileRef } from '@/types';

type Props = {
  open: boolean;
  viewerId: string | null;
  groupId: string;
  /** Already in the group: listed as such, and can't be picked again. */
  existingIds: string[];
  onClose: () => void;
  /** Called after members are added so the room refreshes its list. */
  onAdded: () => void;
};

/** Add friends to a group that already exists. The same list, and the same
 *  friends-only rule, as when making one. */
export function AddGroupMembersSheet({
  open,
  viewerId,
  groupId,
  existingIds,
  onClose,
  onAdded,
}: Props) {
  const t = useT();
  const toast = useToast();
  const { height } = useWindowDimensions();
  const friends = useFriends(viewerId, open);
  const [picked, setPicked] = useState<ProfileRef[]>([]);
  const [adding, setAdding] = useState(false);
  const [tried, setTried] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPicked([]);
    setTried(false);
  }, [open]);

  const toggle = (friend: ProfileRef) =>
    setPicked((prev) =>
      prev.some((f) => f.id === friend.id)
        ? prev.filter((f) => f.id !== friend.id)
        : [...prev, friend],
    );

  const allIn =
    !!friends && friends.length > 0 && friends.every((f) => existingIds.includes(f.id));

  const handleAdd = async () => {
    setTried(true);
    if (picked.length === 0) return;
    setAdding(true);
    try {
      await groupsService.addMembers(
        groupId,
        picked.map((f) => f.id),
      );
      toast.show(t('addMembers.added', { count: picked.length }), 'success');
      onAdded();
      onClose();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : t('addMembers.failed'), 'error');
    } finally {
      setAdding(false);
    }
  };

  return (
    <BottomSheet open={open} onClose={onClose} heightPct={0.85} autoHeight>
      <View className="gap-4 pb-1">
        <View className="flex-row items-center gap-3">
          <Text className="flex-1 text-[22px] font-bold leading-7 text-text-light dark:text-text-dark">
            {t('addMembers.title')}
          </Text>
          <IconButton
            icon="close"
            onPress={onClose}
            accessibilityLabel={t('common.close')}
          />
        </View>

        <ScrollView
          style={{ maxHeight: Math.round(height * 0.5) }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text className="mb-3 text-[13px] leading-[18px] text-ink2-light dark:text-ink2-dark">
            {t(allIn ? 'addMembers.allInHint' : 'newGroup.addedAtOnce')}
          </Text>
          <FriendPicker
            friends={friends}
            stateOf={(f) =>
              existingIds.includes(f.id)
                ? 'member'
                : picked.some((p) => p.id === f.id)
                  ? 'selected'
                  : 'idle'
            }
            onPress={toggle}
          />
        </ScrollView>

        {allIn ? null : (
          <>
            <PickedFriends
              friends={picked}
              onRemove={toggle}
              hint={t(
                tried && picked.length === 0
                  ? 'newGroup.needFriend'
                  : 'newGroup.nobodyYet',
              )}
              problem={tried && picked.length === 0}
            />
            <PrimaryButton
              label={t('addMembers.submit')}
              loading={adding}
              className={picked.length > 0 ? '' : 'opacity-50'}
              onPress={() => void handleAdd()}
              fullWidth
            />
          </>
        )}
      </View>
    </BottomSheet>
  );
}
