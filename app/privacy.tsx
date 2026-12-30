import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useT, type TranslationKey } from '@/i18n';
import { ScreenColumn } from '@/components/ui/ScreenColumn';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/hooks/useAuth';
import { profilesService } from '@/services/profiles.service';
import { useAuthStore } from '@/store/auth.store';
import { goBack } from '@/utils/nav';

type AttendingVisibility = 'nobody' | 'friends' | 'everyone';
const ATTENDING_VIS: { value: AttendingVisibility; labelKey: TranslationKey; hintKey: TranslationKey }[] = [
  { value: 'nobody', labelKey: 'privacy.nobody', hintKey: 'privacy.nobodyHint' },
  { value: 'friends', labelKey: 'privacy.friends', hintKey: 'privacy.friendsHint' },
  { value: 'everyone', labelKey: 'privacy.everyone', hintKey: 'privacy.everyoneHint' },
];

/** Privacy settings. For now just the "who can see the events I'm
 *  attending" control; more toggles land here over time. */
export default function PrivacyScreen() {
  const t = useT();
  const toast = useToast();
  const { profile } = useAuth();
  const setProfile = useAuthStore((s) => s.setProfile);
  const attendingVisibility: AttendingVisibility =
    profile?.attending_visibility ?? 'everyone';

  const setAttendingVisibility = async (value: AttendingVisibility) => {
    if (!profile || value === attendingVisibility) return;
    const previous = profile;
    setProfile({ ...profile, attending_visibility: value }); // optimistic
    try {
      await profilesService.setAttendingVisibility(value);
    } catch (e) {
      setProfile(previous);
      toast.show(e instanceof Error ? e.message : t('privacy.updateFailed'), 'error');
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-surface-light dark:bg-surface-dark" edges={['top']}>
      <ScreenColumn>
        {/* Header */}
        <ScreenHeader title={t('privacy.title')} onBack={() => goBack('/settings')} />

        <ScrollView contentContainerStyle={{ padding: 20, gap: 20 }} showsVerticalScrollIndicator={false}>
          <View className="gap-3">
            <View>
              <Text className="text-[15px] font-semibold text-text-light dark:text-text-dark">
                {t('privacy.attendingQuestion')}
              </Text>
              <Text className="mt-0.5 text-xs text-muted-light dark:text-muted-dark">
                {t('privacy.attendingHint')}
              </Text>
            </View>

            <View className="gap-2">
              {ATTENDING_VIS.map((opt) => {
                const active = attendingVisibility === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => void setAttendingVisibility(opt.value)}
                    className={[
                      'flex-row items-center gap-3 rounded-2xl border px-4 py-3',
                      active
                        ? 'border-brand-500 bg-brand-500/10 dark:border-brand-300 dark:bg-brand-300/20'
                        : 'border-transparent bg-panel-light dark:bg-panel-dark',
                    ].join(' ')}
                  >
                    <View className="flex-1">
                      <Text className="text-[15px] font-semibold text-text-light dark:text-text-dark">
                        {t(opt.labelKey)}
                      </Text>
                      <Text className="text-xs text-muted-light dark:text-muted-dark">
                        {t(opt.hintKey)}
                      </Text>
                    </View>
                    <View
                      className={[
                        'h-5 w-5 items-center justify-center rounded-full border-2',
                        active ? 'border-brand-500' : 'border-muted-light',
                      ].join(' ')}
                    >
                      {active ? <View className="h-2.5 w-2.5 rounded-full bg-brand-500" /> : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </ScrollView>
      </ScreenColumn>
    </SafeAreaView>
  );
}
