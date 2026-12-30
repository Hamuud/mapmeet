import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Children, Fragment, useEffect, useState } from 'react';
import {
  AppState,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenColumn } from '@/components/ui/ScreenColumn';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Icon, type IconName } from '@/components/ui/Icon';
import { Toggle } from '@/components/ui/Toggle';
import { Avatar } from '@/components/ui/Avatar';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { useToast } from '@/components/ui/Toast';
import { DeleteAccountSheet } from '@/features/settings/DeleteAccountSheet';
import { FeedbackSheet } from '@/features/settings/FeedbackSheet';
import { useAuth } from '@/hooks/useAuth';
import { useLocation } from '@/hooks/useLocation';
import {
  calendarSupported,
  requestCalendarAccess,
} from '@/services/calendar.service';
import { LOCALE_LABEL, LOCALES, useT, type Locale } from '@/i18n';
import { usePreferencesStore, type Appearance } from '@/store/preferences.store';
import { useSubscriptionStore } from '@/store/subscription.store';
import { goBack } from '@/utils/nav';

const APPEARANCE_OPTIONS: readonly Appearance[] = ['light', 'dark', 'auto'] as const;
const APPEARANCE_LABEL = {
  light: 'settings.appearanceLight',
  dark: 'settings.appearanceDark',
  auto: 'settings.appearanceAuto',
} as const;
const RADII_KM = [1, 3, 5, 10, 25, 50] as const;

/** MapMeet Settings screen. Reachable from the "You" tab. Groups:
 *  Account (profile + privacy + location), Preferences (notifications,
 *  appearance, language, search radius), and Support (help/feedback/
 *  legal). Sign-out at the bottom, version footer. */
export default function SettingsScreen() {
  const t = useT();
  const toast = useToast();
  const { profile, signOut } = useAuth();
  const { status: locStatus, request: requestLocation } = useLocation();

  const pushNotifications = usePreferencesStore((s) => s.pushNotifications);
  const calendarSync = usePreferencesStore((s) => s.calendarSync);
  const setCalendarSync = usePreferencesStore((s) => s.setCalendarSync);
  // Hidden rather than disabled where the platform can't do it at all:
  // web, and any native build made before expo-calendar was added.
  const calendarAvailable = calendarSupported();

  /** Permission is asked for at the moment it becomes true, not on
   *  mount — a calendar prompt on first launch, before the user has
   *  joined anything, reads as an app grabbing what it can. */
  const onCalendarToggle = async (next: boolean) => {
    if (!next) {
      setCalendarSync(false);
      return;
    }
    const granted = await requestCalendarAccess();
    if (!granted) {
      toast.show(t('settings.calendarDenied'), 'info');
      return;
    }
    setCalendarSync(true);
  };
  const appearance = usePreferencesStore((s) => s.appearance);
  const setAppearance = usePreferencesStore((s) => s.setAppearance);
  const locale = usePreferencesStore((s) => s.locale);
  const setLocale = usePreferencesStore((s) => s.setLocale);
  const searchRadiusKm = usePreferencesStore((s) => s.searchRadiusKm);
  const setSearchRadiusKm = usePreferencesStore((s) => s.setSearchRadiusKm);
  const favoriteReaction = usePreferencesStore((s) => s.favoriteReaction);
  const setFavoriteReaction = usePreferencesStore((s) => s.setFavoriteReaction);

  const premiumActive = useSubscriptionStore((s) => s.active);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [radiusOpen, setRadiusOpen] = useState(false);
  const [reactionOpen, setReactionOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const version =
    (Constants.expoConfig?.version as string | undefined) ??
    (Constants.manifest2 as { extra?: { version?: string } } | undefined)?.extra?.version ??
    '0.1.0';

  const handleSignOut = async () => {
    setConfirmOpen(false);
    try {
      await signOut();
      router.replace('/(auth)/login');
    } catch (e) {
      toast.show(e instanceof Error ? e.message : t('settings.signOutFailed'), 'error');
    }
  };

  const openOSSettings = () => {
    Linking.openSettings().catch(() =>
      toast.show(t('settings.openSettingsFailed'), 'error'),
    );
  };

  // Re-read the permission whenever the app comes back to the front.
  //
  // iOS does not tell an app that a permission changed underneath it,
  // and nothing else on this screen re-checks. Without this, someone
  // taps the row, switches location on in Settings, comes back — and
  // the row still says Off. Which looks exactly like the change not
  // having worked, two taps after being sent there to make it.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void requestLocation();
    });
    return () => sub.remove();
  }, [requestLocation]);

  const locationStatusLabel = (() => {
    if (locStatus === 'granted') return t('settings.statusOn');
    if (locStatus === 'denied') return t('settings.statusOff');
    if (locStatus === 'requesting') return '…';
    return t('settings.statusAsk');
  })();

  const emailFallback = profile?.phone ?? '';

  return (
    <SafeAreaView className="flex-1 bg-surface-light dark:bg-surface-dark" edges={['top']}>
      <ScreenColumn>
        {/* Header */}
        <ScreenHeader title={t('settings.title')} onBack={() => goBack('/(tabs)/profile')} />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: 20, gap: 24, paddingBottom: 80 }}
        >
          {/* Profile row */}
          {profile ? (
            <View className="flex-row items-center gap-3 rounded-2xl bg-panel-light p-3 dark:bg-panel-dark">
              <Avatar name={profile.display_name} uri={profile.avatar_url} size="md" />
              <View className="flex-1">
                <Text
                  className="text-base font-semibold text-text-light dark:text-text-dark"
                  numberOfLines={1}
                >
                  {profile.display_name}
                </Text>
                <Text
                  className="text-xs text-muted-light dark:text-muted-dark"
                  numberOfLines={1}
                >
                  @{profile.username}
                  {emailFallback ? ` · ${emailFallback}` : ''}
                </Text>
              </View>
              <Pressable
                onPress={() => router.navigate('/profile-edit')}
                accessibilityRole="button"
                hitSlop={8}
                className="rounded-full bg-elevated-light px-3 py-1.5 dark:bg-elevated-dark"
              >
                <Text className="text-xs font-semibold text-text-light dark:text-text-dark">
                  {t('settings.edit')}
                </Text>
              </Pressable>
            </View>
          ) : null}

          {/* ACCOUNT */}
          <Section title={t('settings.sectionAccount')}>
            <SettingsRow
              icon="person-outline"
              label={t('settings.personalInfo')}
              onPress={() => router.navigate('/profile-edit')}
            />
            <SettingsRow
              icon="star-outline"
              label={t('settings.premium')}
              hint={premiumActive ? t('settings.premiumOn') : t('settings.premiumHint')}
              onPress={() => router.navigate('/premium')}
            />
            <SettingsRow
              icon="lock-closed-outline"
              label={t('settings.privacy')}
              hint={t('settings.privacyHint')}
              onPress={() => router.navigate('/privacy')}
            />
            <SettingsRow
              icon="location-outline"
              label={t('settings.location')}
              hint={
                locStatus === 'granted'
                  ? t('settings.locationWhileUsing')
                  : locStatus === 'denied'
                    ? t('settings.locationOff')
                    : t('settings.locationAsk')
              }
              rightText={locationStatusLabel}
              // Always iOS Settings, whatever the current answer is.
              //
              // This used to open Settings only when permission was
              // already denied and otherwise call requestLocation() —
              // which, once permission has been granted, resolves
              // instantly with no dialog and nothing on screen. Tapping
              // the row did nothing at all, which is the state most
              // people are in. And it could not have worked anyway:
              // iOS asks once, so re-requesting after a denial is
              // silently ignored too. The only place the answer can
              // actually be changed is Settings, so that is where the
              // row goes.
              onPress={openOSSettings}
            />
            <SettingsRow
              icon="trash-outline"
              label={t('account.delete')}
              hint={t('account.deleteHint')}
              destructive
              onPress={() => setDeleteOpen(true)}
            />
          </Section>

          {/* PREFERENCES */}
          <Section title={t('settings.sectionPreferences')}>
            <SettingsRow
              icon="notifications-outline"
              label={t('settings.pushNotifications')}
              hint={t(pushNotifications ? 'settings.pushOn' : 'settings.pushOff')}
              onPress={() => router.navigate('/notifications')}
            />
            {calendarAvailable ? (
              <SettingsRow
                icon="calendar-outline"
                label={t('settings.calendarSync')}
                hint={t('settings.calendarSyncHint')}
                rightSlot={
                  <Toggle
                    value={calendarSync}
                    onValueChange={onCalendarToggle}
                  />
                }
              />
            ) : null}
            <SettingsRow
              icon="sunny-outline"
              label={t('settings.appearance')}
              rightSlot={
                <View className="flex-row rounded-full bg-elevated-light p-0.5 dark:bg-elevated-dark">
                  {APPEARANCE_OPTIONS.map((opt) => (
                    <Pressable
                      key={opt}
                      onPress={() => setAppearance(opt)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: appearance === opt }}
                      className={[
                        'h-8 justify-center rounded-full px-3',
                        appearance === opt
                          ? 'bg-thumb-light dark:bg-thumb-dark'
                          : '',
                      ].join(' ')}
                    >
                      <Text
                        className={[
                          'text-[13px] font-semibold',
                          appearance === opt
                            ? 'text-text-light dark:text-text-dark'
                            : 'text-muted-light dark:text-muted-dark',
                        ].join(' ')}
                      >
                        {t(APPEARANCE_LABEL[opt])}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              }
            />
            <SettingsRow
              icon="globe-outline"
              label={t('settings.language')}
              hint={t('settings.languageHint')}
              rightText={LOCALE_LABEL[locale]}
              onPress={() => setLangOpen(true)}
            />
            <SettingsRow
              icon="pin-outline"
              label={t('settings.searchRadius')}
              hint={t('settings.searchRadiusHint', { km: searchRadiusKm })}
              onPress={() => setRadiusOpen(true)}
            />
            <SettingsRow
              icon="happy-outline"
              label={t('settings.favouriteReaction')}
              hint={t('settings.favouriteReactionHint')}
              rightText={favoriteReaction}
              onPress={() => setReactionOpen(true)}
            />
          </Section>

          {/* MODERATION — only rendered for admins. The screen and every
              RPC behind it re-check is_admin() server-side. */}
          {profile?.is_admin ? (
            <Section title={t('settings.sectionModeration')}>
              <SettingsRow
                icon="shield-checkmark-outline"
                label={t('settings.complaints')}
                hint={t('settings.complaintsHint')}
                onPress={() => router.navigate('/admin')}
              />
            </Section>
          ) : null}

          {/* SUPPORT */}
          <Section title={t('settings.sectionSupport')}>
            <SettingsRow
              icon="help-circle-outline"
              label={t('settings.helpCenter')}
              onPress={() =>
                Linking.openURL('https://hamuud.github.io/mapmeet/').catch(() =>
                  toast.show(t('settings.helpCenterFailed'), 'error'),
                )
              }
            />
            <SettingsRow
              icon="chatbubble-outline"
              label={t('settings.sendFeedback')}
              hint={t('settings.sendFeedbackHint')}
              onPress={() => setFeedbackOpen(true)}
            />
            <SettingsRow
              icon="document-text-outline"
              label={t('settings.legal')}
              onPress={() =>
                Linking.openURL('https://hamuud.github.io/mapmeet/legal/').catch(() =>
                  toast.show(t('settings.legalFailed'), 'error'),
                )
              }
            />
          </Section>

          {/* Sign out */}
          <PrimaryButton
            label={t('settings.signOut')}
            variant="destructive-outline"
            onPress={() => setConfirmOpen(true)}
            fullWidth
          />

          <Text className="text-center text-[12px] text-muted-light dark:text-muted-dark">
            MapMeet · v{version}
          </Text>
        </ScrollView>
      </ScreenColumn>

      <DeleteAccountSheet open={deleteOpen} onClose={() => setDeleteOpen(false)} />

      <FeedbackSheet
        open={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        userId={profile?.id ?? null}
      />

      <ConfirmationDialog
        open={confirmOpen}
        title={t('settings.signOutTitle')}
        message={t('settings.signOutMessage')}
        confirmLabel={t('settings.signOut')}
        destructive
        onConfirm={handleSignOut}
        onCancel={() => setConfirmOpen(false)}
      />

      {/* Language picker. Each option is written in its own language —
          someone who can't read the current UI still recognises theirs. */}
      <BottomSheet open={langOpen} onClose={() => setLangOpen(false)} autoHeight>
        <View className="gap-1 pb-2">
          <Text className="text-[22px] font-bold leading-7 text-text-light dark:text-text-dark">
            {t('settings.language')}
          </Text>
          <Text className="mt-1 text-[15px] leading-5 text-ink2-light dark:text-ink2-dark">
            {t('settings.languageHint')}
          </Text>
        </View>
        <View className="mt-3 gap-2">
          {LOCALES.map((code: Locale) => {
            const active = code === locale;
            return (
              <Pressable
                key={code}
                onPress={() => {
                  setLocale(code);
                  setLangOpen(false);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={LOCALE_LABEL[code]}
                className={[
                  'flex-row items-center justify-between rounded-2xl border px-4 py-3',
                  active
                    ? 'border-brand-500 bg-brand-500/10 dark:border-brand-300 dark:bg-brand-300/20'
                    : 'border-transparent bg-elevated-light dark:bg-elevated-dark',
                ].join(' ')}
              >
                <Text className="text-[15px] font-semibold text-text-light dark:text-text-dark">
                  {LOCALE_LABEL[code]}
                </Text>
                {active ? (
                  <Icon name="checkmark" size={18} />
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </BottomSheet>

      {/* Favourite reaction picker — the palette mirrors the
          toggle_reaction RPC whitelist. */}
      <BottomSheet open={reactionOpen} onClose={() => setReactionOpen(false)} autoHeight>
        <View className="gap-1 pb-2">
          <Text className="text-[22px] font-bold leading-7 text-text-light dark:text-text-dark">
            {t('settings.favouriteReaction')}
          </Text>
          <Text className="mt-1 text-[15px] leading-5 text-ink2-light dark:text-ink2-dark">
            {t('settings.favouriteReactionSheetHint')}
          </Text>
        </View>
        <View className="mt-3 flex-row justify-between px-1">
          {['❤️', '👍', '😂', '😮', '😢', '🔥'].map((emoji) => {
            const active = emoji === favoriteReaction;
            return (
              <Pressable
                key={emoji}
                onPress={() => {
                  setFavoriteReaction(emoji);
                  setReactionOpen(false);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: emoji === favoriteReaction }}
                className={[
                  'h-12 w-12 items-center justify-center rounded-full border',
                  active
                    ? 'border-brand-500 bg-brand-500/10 dark:border-brand-300 dark:bg-brand-300/20'
                    : 'border-transparent bg-elevated-light dark:bg-elevated-dark',
                ].join(' ')}
                accessibilityLabel={t('settings.setAsFavourite', { emoji })}
              >
                <Text style={{ fontSize: 24 }}>{emoji}</Text>
              </Pressable>
            );
          })}
        </View>
      </BottomSheet>

      {/* Radius picker — same BottomSheet component the rest of the
          app uses, so it slides up from the bottom, dims the backdrop,
          and closes on outside tap / swipe-down / value pick. */}
      <BottomSheet open={radiusOpen} onClose={() => setRadiusOpen(false)} autoHeight>
        <View className="gap-1 pb-2">
          <Text className="text-[22px] font-bold leading-7 text-text-light dark:text-text-dark">
            {t('settings.searchRadius')}
          </Text>
          <Text className="mt-1 text-[15px] leading-5 text-ink2-light dark:text-ink2-dark">
            {t('settings.searchRadiusSheetHint')}
          </Text>
        </View>
        <View className="mt-3 flex-row flex-wrap gap-2">
          {RADII_KM.map((r) => {
            const active = r === searchRadiusKm;
            return (
              <Pressable
                key={r}
                onPress={() => {
                  setSearchRadiusKm(r);
                  setRadiusOpen(false);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                className={[
                  'rounded-full border px-4 py-2',
                  active
                    ? 'border-transparent bg-text-light dark:bg-text-dark'
                    : 'border-transparent bg-elevated-light dark:bg-elevated-dark',
                ].join(' ')}
              >
                <Text
                  className={[
                    'text-xs font-semibold',
                    active
                      ? 'text-surface-light dark:text-surface-dark'
                      : 'text-text-light dark:text-text-dark',
                  ].join(' ')}
                >
                  {r} {t('common.km')}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </BottomSheet>
    </SafeAreaView>
  );
}

// ── Building blocks ──────────────────────────────────────────────────

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View className="gap-2">
      <Text className="ml-1 text-[13px] font-semibold text-muted-light dark:text-muted-dark">
        {title}
      </Text>
      <View className="overflow-hidden rounded-2xl bg-panel-light dark:bg-panel-dark">
        {/* Rows can be conditional, so the dividers go between whatever
            actually rendered. Inset to the label, past the icon tile. */}
        {Children.toArray(children).map((row, i) => (
          <Fragment key={i}>
            {i > 0 ? (
              <View className="ml-16 h-px bg-border-light dark:bg-border-dark" />
            ) : null}
            {row}
          </Fragment>
        ))}
      </View>
    </View>
  );
}

type SettingsRowProps = {
  icon: IconName;
  label: string;
  hint?: string;
  rightText?: string;
  rightSlot?: React.ReactNode;
  onPress?: () => void;
  /** Red icon + label, for the one row that destroys something. */
  destructive?: boolean;
};

function SettingsRow({
  icon,
  label,
  hint,
  rightText,
  rightSlot,
  onPress,
  destructive = false,
}: SettingsRowProps) {
  const content = (
    <View className="flex-row items-center min-h-[60px] gap-3 px-4 py-3">
      <View
        className={[
          'h-9 w-9 items-center justify-center rounded-lg',
          destructive ? 'bg-danger-light/10 dark:bg-danger-dark/15' : 'bg-elevated-light dark:bg-elevated-dark',
        ].join(' ')}
      >
        <Icon name={icon} size={20} tone={destructive ? 'danger' : 'text'} />
      </View>
      <View className="flex-1">
        <Text
          className={[
            'text-[15px] font-semibold',
            destructive ? 'text-danger-light dark:text-danger-dark' : 'text-text-light dark:text-text-dark',
          ].join(' ')}
        >
          {label}
        </Text>
        {hint ? (
          <Text className="text-[13px] leading-[17px] text-muted-light dark:text-muted-dark">
            {hint}
          </Text>
        ) : null}
      </View>
      {rightSlot ? (
        rightSlot
      ) : rightText ? (
        <Text className="mr-1 text-[13px] font-semibold text-muted-light dark:text-muted-dark">
          {rightText}
        </Text>
      ) : null}
      {onPress ? (
        <Icon name="chevron-forward" size={16} tone="muted" />
      ) : null}
    </View>
  );

  if (!onPress) return content;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      android_ripple={{ color: 'rgba(0,0,0,0.05)' }}
      style={({ pressed }) => (Platform.OS === 'ios' && pressed ? { opacity: 0.7 } : null)}
    >
      {content}
    </Pressable>
  );
}
