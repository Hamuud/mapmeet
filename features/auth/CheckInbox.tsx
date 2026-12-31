import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { Input } from '@/components/ui/Input';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenColumn } from '@/components/ui/ScreenColumn';
import { useToast } from '@/components/ui/Toast';
import { useT } from '@/i18n';
import { authService } from '@/services/auth.service';
import { useAuthLinkStore } from '@/store/authLink.store';
import { useAuthStore } from '@/store/auth.store';

/** Supabase refuses a second email within a minute of the first. */
const RESEND_SECONDS = 60;

type Props = {
  email: string;
  /** Kept in memory only, and only while this screen is open. */
  password: string;
  /** False when the person got here by signing in with an address they
   *  never confirmed, so no email has just been sent. */
  justSent: boolean;
  onBack: () => void;
};

/** What comes after creating an account: go to your inbox.
 *
 *  Three ways on, because emails get opened in all sorts of places:
 *  the button brings people back signed in; the code can be typed here;
 *  and if the email was confirmed somewhere else, coming back to the app
 *  is enough. Nobody has to fill in the sign-in form they just saw. */
export function CheckInbox({ email, password, justSent, onBack }: Props) {
  const t = useT();
  const toast = useToast();
  const setSession = useAuthStore((s) => s.setSession);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string>();
  const [checking, setChecking] = useState(false);
  const [sending, setSending] = useState(false);
  const [wait, setWait] = useState(justSent ? RESEND_SECONDS : 0);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  // Confirmed on a computer, or in a mail app that wouldn't open us?
  // Then signing in simply works now, so try it when they return.
  const trying = useRef(false);
  const trySignIn = useCallback(async () => {
    if (trying.current) return;
    if (useAuthStore.getState().session) return;
    if (useAuthLinkStore.getState().status === 'working') return;
    trying.current = true;
    try {
      await setSession(await authService.signIn({ email, password }));
    } catch {
      // Not confirmed yet. That is the normal case, not a problem.
    } finally {
      trying.current = false;
    }
  }, [email, password, setSession]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      // A moment's grace: when the email's button is what brought them
      // back, the link itself is about to sign them in.
      clearTimeout(timer);
      timer = setTimeout(() => void trySignIn(), 1200);
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [trySignIn]);

  const confirm = async () => {
    const digits = code.replace(/\s/g, '');
    if (digits.length < 6) {
      setCodeError(t('auth.inboxCodeShort'));
      return;
    }
    setChecking(true);
    try {
      await setSession(await authService.confirmWithCode(email, digits));
    } catch (e) {
      setCodeError(
        authService.isExpiredLink(e) ? t('auth.inboxCodeWrong') : t('auth.linkFailed'),
      );
    } finally {
      setChecking(false);
    }
  };

  const resend = async () => {
    setSending(true);
    try {
      await authService.resendConfirmation(email);
      setCode('');
      setCodeError(undefined);
      toast.show(t('auth.inboxResent'), 'success');
    } catch {
      toast.show(t('auth.inboxResendFailed'), 'error');
    } finally {
      setSending(false);
      setWait(RESEND_SECONDS);
    }
  };

  // The address in bold wherever the sentence puts it.
  const [before, after] = t(
    justSent
      ? Platform.OS === 'web'
        ? 'auth.inboxSentWeb'
        : 'auth.inboxSent'
      : 'auth.inboxNotConfirmed',
    { email: '\n' },
  ).split('\n');

  return (
    <SafeAreaView className="flex-1 bg-surface-light dark:bg-surface-dark">
      <ScreenColumn narrow>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          className="flex-1"
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ flexGrow: 1, padding: 24, gap: 24 }}
          >
            <View className="flex-row items-center">
              <IconButton
                icon="chevron-back"
                onPress={onBack}
                accessibilityLabel={t('common.back')}
              />
            </View>

            <View className="h-14 w-14 items-center justify-center rounded-2xl bg-brand-500/10 dark:bg-brand-300/20">
              <Icon name="mail-outline" size={26} tone="brand" />
            </View>

            <View>
              <Text
                accessibilityRole="header"
                className="text-[32px] font-bold leading-[38px] text-text-light dark:text-text-dark"
              >
                {t('auth.inboxTitle')}
              </Text>
              <Text className="mt-2 text-[16px] leading-[23px] text-ink2-light dark:text-ink2-dark">
                {before}
                <Text className="font-semibold text-text-light dark:text-text-dark">
                  {email}
                </Text>
                {after}
              </Text>
            </View>

            <View className="gap-3">
              <Input
                label={t('auth.inboxCode')}
                placeholder="123456"
                keyboardType="number-pad"
                autoComplete="one-time-code"
                textContentType="oneTimeCode"
                maxLength={12}
                value={code}
                onChangeText={(v) => {
                  // Codes get copied with a space in the middle.
                  setCode(v.replace(/\D/g, ''));
                  setCodeError(undefined);
                }}
                onSubmitEditing={confirm}
                error={codeError}
              />
              <PrimaryButton
                label={t('auth.inboxConfirm')}
                onPress={confirm}
                loading={checking}
                fullWidth
                size="lg"
              />
            </View>

            <View className="items-center gap-1">
              <Text className="text-center text-sm text-muted-light dark:text-muted-dark">
                {t('auth.inboxSpam')}
              </Text>
              <PrimaryButton
                label={
                  wait > 0
                    ? t('auth.inboxResendIn', { n: wait })
                    : t(justSent ? 'auth.inboxResend' : 'auth.inboxSendNew')
                }
                variant="ghost"
                onPress={resend}
                loading={sending}
                disabled={wait > 0}
              />
              {justSent ? (
                <Pressable
                  onPress={onBack}
                  accessibilityRole="button"
                  hitSlop={8}
                  className="py-2"
                >
                  <Text className="text-sm font-semibold text-brand-500 dark:text-brand-300">
                    {t('auth.inboxChangeEmail')}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </ScreenColumn>
    </SafeAreaView>
  );
}
