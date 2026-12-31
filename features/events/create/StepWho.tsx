import { Pressable, Text, View } from 'react-native';

import { FriendPicker } from '@/components/events/FriendPicker';
import { Icon, type IconName } from '@/components/ui/Icon';
import { useT } from '@/i18n';
import type { ProfileRef } from '@/types';

import { StepHeading } from './StepHeading';
import type { StepProps } from './types';

type Props = StepProps & {
  /** Nothing is ticked until the person picks. Publishing a time and a
   *  place to strangers must never be what happens if you don't notice. */
  audienceChosen: boolean;
  onChooseAudience: (visibility: 'public' | 'private') => void;
  /** They tried to go on without choosing. */
  audienceMissing: boolean;
  friends: ProfileRef[] | null;
  invited: ProfileRef[];
  onToggleFriend: (friend: ProfileRef) => void;
};

/** Step 4 — who it is for: who can find it, and which friends to ask.
 *
 *  Nothing is sent from here. The event doesn't exist yet, so picking a
 *  friend is a choice you can still undo; the invitations go out with it,
 *  and the line above the list says so before the first tap. */
export function StepWho({
  form,
  audienceChosen,
  onChooseAudience,
  audienceMissing,
  friends,
  invited,
  onToggleFriend,
}: Props) {
  const t = useT();
  const visibility = audienceChosen ? form.watch('visibility') : null;
  const invitedIds = new Set(invited.map((f) => f.id));

  return (
    <View className="gap-6">
      <StepHeading title={t('createEvent.whoTitle')} />

      <View className="gap-2.5" accessibilityRole="radiogroup">
        <Text className="text-[13px] font-semibold text-ink2-light dark:text-ink2-dark">
          {t('createEvent.whoCanSee')}
        </Text>
        <Option
          icon="earth-outline"
          title={t('createEvent.publicTitle')}
          body={t('createEvent.publicBody')}
          selected={visibility === 'public'}
          onPress={() => onChooseAudience('public')}
        />
        <Option
          icon="lock-closed-outline"
          title={t('createEvent.privateTitle')}
          body={t('createEvent.privateBody')}
          selected={visibility === 'private'}
          onPress={() => onChooseAudience('private')}
        />
        {audienceMissing ? (
          <Text
            accessibilityLiveRegion="polite"
            className="text-[13px] text-danger-light dark:text-danger-dark"
          >
            {t('createEvent.chooseAudience')}
          </Text>
        ) : null}
      </View>

      <View className="gap-2.5">
        <Text className="text-[13px] font-semibold text-ink2-light dark:text-ink2-dark">
          {t('createEvent.inviteFriends')}
        </Text>
        {/* Above the buttons, because it answers "does this send now?". */}
        {friends && friends.length > 0 ? (
          <Text className="-mt-1 min-h-[36px] text-[13px] leading-[18px] text-ink2-light dark:text-ink2-dark">
            {t(invited.length > 0 ? 'createEvent.inviteWhen' : 'createEvent.inviteLater')}
          </Text>
        ) : null}

        <FriendPicker
          friends={friends}
          stateOf={(f) => (invitedIds.has(f.id) ? 'selected' : 'idle')}
          onPress={onToggleFriend}
        />

        {/* Below the list: above it, adding somebody pushed the next
            row under the finger that had just tapped. */}
        {invited.length > 0 ? (
          <View className="flex-row flex-wrap gap-2">
            {invited.map((f) => (
              <Pressable
                key={f.id}
                onPress={() => onToggleFriend(f)}
                hitSlop={4}
                accessibilityRole="button"
                accessibilityLabel={t('invite.removeNamed', { name: f.display_name })}
                className="h-9 flex-row items-center gap-1.5 rounded-full bg-brand-500/10 px-3 active:opacity-70 dark:bg-brand-300/20"
              >
                <Text className="text-[13px] font-semibold text-brand-500 dark:text-brand-300">
                  @{f.username}
                </Text>
                <Icon name="close" size={14} tone="brand" />
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}

function Option({
  icon,
  title,
  body,
  selected,
  onPress,
}: {
  icon: IconName;
  title: string;
  body: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      className={[
        'flex-row items-center gap-3 rounded-2xl border p-4 active:opacity-70',
        selected
          ? 'border-brand-500 bg-brand-500/10 dark:border-brand-300 dark:bg-brand-300/20'
          : 'border-transparent bg-elevated-light dark:bg-elevated-dark',
      ].join(' ')}
    >
      <Icon name={icon} size={22} tone={selected ? 'brand' : 'muted'} />
      <View className="flex-1 gap-0.5">
        <Text className="text-[15px] font-semibold text-text-light dark:text-text-dark">
          {title}
        </Text>
        <Text className="text-[13px] leading-[18px] text-ink2-light dark:text-ink2-dark">
          {body}
        </Text>
      </View>
      <Icon
        name={selected ? 'checkmark-circle' : 'ellipse-outline'}
        size={22}
        tone={selected ? 'brand' : 'muted'}
      />
    </Pressable>
  );
}
