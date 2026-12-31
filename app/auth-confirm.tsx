import * as Linking from 'expo-linking';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { parseAuthLink, type TokenType } from '@/features/auth/authLink';
import { Icon } from '@/components/ui/Icon';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenColumn } from '@/components/ui/ScreenColumn';
import { useT, type TranslationKey } from '@/i18n';
import { authService } from '@/services/auth.service';
import { useAuthLinkStore } from '@/store/authLink.store';
import { useAuthStore } from '@/store/auth.store';

/** The fallback link at the bottom of our sign-in emails, and the button in
 *  an invitation.
 *
 *  For when Supabase's own link can't open the app signed in: the phone
 *  wouldn't open it, or nobody asked for the email from the app. On the
 *  web it offers the app first and this browser second, and does nothing
 *  until one is chosen: some mail services open every link in a message to
 *  scan it, and a page that confirmed by itself would be used up before
 *  the person ever saw it.
 *
 *  In the app there is nothing to choose — useDeepLinkSession is already
 *  signing them in, and this holds the screen meanwhile. */
export default function AuthConfirm() {
  return Platform.OS === 'web' ? <ConfirmOnWeb /> : <ConfirmInApp />;
}

function ConfirmInApp() {
  const t = useT();
  const status = useAuthLinkStore((s) => s.status);
  const recovery = useAuthLinkStore((s) => s.recovery);
  if (status !== 'working') return <Redirect href={recovery ? '/reset' : '/'} />;
  return <LoadingSpinner fullScreen label={t('auth.signingIn')} />;
}

type Stage = 'ask' | 'busy' | 'done' | 'expired' | 'failed';

/** What the page says, by the email that led to it. `phone` is the text on
 *  a phone, where the button above it opens the app. */
const COPY: Record<
  TokenType,
  {
    title: TranslationKey;
    text: TranslationKey;
    phone: TranslationKey;
    button: TranslationKey;
    expired: TranslationKey;
  }
> = {
  email: {
    title: 'auth.confirmTitle',
    text: 'auth.confirmText',
    phone: 'auth.confirmTextPhone',
    button: 'auth.confirmButton',
    expired: 'auth.linkExpired',
  },
  invite: {
    title: 'auth.inviteTitle',
    text: 'auth.inviteText',
    phone: 'auth.confirmTextPhone',
    button: 'auth.inviteButton',
    expired: 'auth.inviteExpired',
  },
  magiclink: {
    title: 'auth.magicTitle',
    text: 'auth.magicText',
    phone: 'auth.confirmTextPhone',
    button: 'auth.signIn',
    expired: 'auth.magicExpired',
  },
  recovery: {
    title: 'auth.recoverTitle',
    text: 'auth.recoverText',
    phone: 'auth.recoverTextPhone',
    button: 'auth.recoverButton',
    expired: 'auth.recoverExpired',
  },
};

function ConfirmOnWeb() {
  const t = useT();
  const setSession = useAuthStore((s) => s.setSession);
  // The token travels after the `#`, which browsers keep to themselves:
  // it never reaches the server that hosts this page.
  const [link] = useState(() =>
    parseAuthLink(`web://auth-confirm${window.location.search}${window.location.hash}`),
  );
  const token = link?.kind === 'token' ? link.tokenHash : null;
  const type = link?.kind === 'token' ? link.type : 'email';
  const copy = COPY[type];
  const [stage, setStage] = useState<Stage>(token ? 'ask' : 'expired');
  const onPhone = /iPhone|iPad|Android/i.test(navigator.userAgent);

  const confirmHere = async () => {
    if (!token) return;
    setStage('busy');
    try {
      await setSession(await authService.confirmWithTokenHash(token, type));
      // A confirmed email is news for the phone as well. The others only
      // have one place to go, so there is nothing to stop and read.
      if (type === 'email') setStage('done');
      else router.replace(type === 'recovery' ? '/reset' : '/(tabs)/map');
    } catch (e) {
      setStage(authService.isExpiredLink(e) ? 'expired' : 'failed');
    }
  };

  const openApp = () =>
    void Linking.openURL(
      token
        ? `mapmeet:///auth-confirm?token_hash=${encodeURIComponent(token)}&type=${type}`
        : 'mapmeet:///login',
    ).catch(() => {});

  const good = stage === 'done';
  const bad = stage === 'expired' || stage === 'failed';

  return (
    <SafeAreaView className="flex-1 bg-surface-light dark:bg-surface-dark">
      <ScreenColumn narrow>
        <View className="flex-1 justify-center gap-6 p-6">
          <View className="h-14 w-14 items-center justify-center rounded-2xl bg-elevated-light dark:bg-elevated-dark">
            <Icon
              name={good ? 'checkmark' : bad ? 'time-outline' : 'mail-outline'}
              size={26}
              tone={good ? 'success' : 'brand'}
            />
          </View>
          <View>
            <Text
              accessibilityRole="header"
              className="text-[32px] font-bold leading-[38px] text-text-light dark:text-text-dark"
            >
              {t(
                good
                  ? 'auth.confirmDoneTitle'
                  : bad
                    ? 'auth.confirmBadTitle'
                    : copy.title,
              )}
            </Text>
            <Text className="mt-2 text-[16px] leading-[23px] text-ink2-light dark:text-ink2-dark">
              {t(
                good
                  ? 'auth.confirmDoneText'
                  : stage === 'failed'
                    ? 'auth.linkFailed'
                    : bad
                      ? copy.expired
                      : onPhone
                        ? copy.phone
                        : copy.text,
              )}
            </Text>
          </View>

          <View className="gap-3">
            {good ? (
              <PrimaryButton
                label={t('auth.confirmContinue')}
                onPress={() => router.replace('/(tabs)/map')}
                fullWidth
                size="lg"
              />
            ) : (
              <>
                {onPhone && (type === 'email' || stage !== 'expired') ? (
                  <PrimaryButton
                    label={t('auth.confirmInApp')}
                    onPress={openApp}
                    fullWidth
                    size="lg"
                  />
                ) : null}
                {stage === 'expired' ? (
                  <PrimaryButton
                    label={t(
                      type === 'recovery' ? 'auth.resetExpiredAction' : 'auth.signIn',
                    )}
                    variant={onPhone && type === 'email' ? 'secondary' : 'primary'}
                    onPress={() =>
                      router.replace(
                        type === 'recovery' ? '/(auth)/forgot-password' : '/(auth)/login',
                      )
                    }
                    fullWidth
                    size="lg"
                  />
                ) : (
                  <PrimaryButton
                    label={t(onPhone ? 'auth.confirmHere' : copy.button)}
                    variant={onPhone ? 'secondary' : 'primary'}
                    onPress={confirmHere}
                    loading={stage === 'busy'}
                    fullWidth
                    size="lg"
                  />
                )}
              </>
            )}
          </View>
        </View>
      </ScreenColumn>
    </SafeAreaView>
  );
}
