import { zodResolver } from '@hookform/resolvers/zod';
import { Link, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenColumn } from '@/components/ui/ScreenColumn';
import { IconButton } from '@/components/ui/IconButton';
import { Icon } from '@/components/ui/Icon';
import { Input } from '@/components/ui/Input';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { useToast } from '@/components/ui/Toast';
import { APPLE_SIGN_IN, GOOGLE_SIGN_IN } from '@/config/features';
import { CheckInbox } from '@/features/auth/CheckInbox';
import { LinkNotice } from '@/features/auth/LinkNotice';
import { useT, useTMaybe } from '@/i18n';
import { authService } from '@/services/auth.service';
import { useAuthLinkStore } from '@/store/authLink.store';
import { useAuthStore } from '@/store/auth.store';
import { signInSchema, type SignInInput } from '@/utils/validators';

export default function LoginScreen() {
  const t = useT();
  const te = useTMaybe();
  const toast = useToast();
  const setSession = useAuthStore((s) => s.setSession);
  const [showPassword, setShowPassword] = useState(false);
  // Set when the user lands here from the confirm-email link
  // (emailRedirectTo → /login?confirmed=1). Drives the success banner —
  // on the web only. In the app the same link signs them in, and if it
  // can't, the link store says why.
  const { confirmed } = useLocalSearchParams<{ confirmed?: string }>();
  const justConfirmed = Platform.OS === 'web' && confirmed === '1';
  const clearLink = useAuthLinkStore((s) => s.set);
  // The right password for an address that was never confirmed.
  const [unconfirmed, setUnconfirmed] = useState<SignInInput | null>(null);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignInInput>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  });

  // No `router.replace` after this. The layout's own guard sends a
  // signed-in visitor to the map the moment the session lands, and it
  // gets there first: `setSession` stores the session synchronously and
  // only then waits on the profile fetch, so by the time this resolves
  // the redirect has already run and we are standing on /map. Replacing
  // the route again from a screen that has been unmounted re-entered the
  // tabs navigator — tearing down and rebuilding every layout effect,
  // realtime channels included, in the middle of signing in.
  const onSubmit = async (values: SignInInput) => {
    try {
      const session = await authService.signIn(values);
      clearLink('idle');
      await setSession(session);
    } catch (e) {
      if (authService.isEmailNotConfirmed(e)) {
        clearLink('idle');
        setUnconfirmed(values);
        return;
      }
      toast.show(e instanceof Error ? e.message : t('auth.signInFailed'), 'error');
    }
  };

  const oauthComingSoon = () =>
    toast.show(t('auth.oauthComingSoon'), 'info');

  const [googleBusy, setGoogleBusy] = useState(false);

  const onGoogle = async () => {
    if (googleBusy) return;
    setGoogleBusy(true);
    try {
      const session = await authService.signInWithGoogle();
      // Web returns null because the page is already navigating away to
      // Google; native returns null when the user dismisses the sheet.
      // Neither is an error, and neither should navigate.
      if (session) {
        // Same as onSubmit — the layout guard does the navigating.
        await setSession(session);
      }
    } catch (e) {
      toast.show(e instanceof Error ? e.message : t('auth.signInFailed'), 'error');
    } finally {
      setGoogleBusy(false);
    }
  };

  if (unconfirmed) {
    return (
      <CheckInbox {...unconfirmed} justSent={false} onBack={() => setUnconfirmed(null)} />
    );
  }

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
            {/* Back arrow — for symmetry with the redesign, even though the
                root layout swallows the pop when there's no history. */}
            <View className="flex-row items-center">
              <IconButton
                icon="chevron-back"
                onPress={() => router.canGoBack() && router.back()}
                accessibilityLabel={t('common.back')}
              />
            </View>

            {/* Monogram */}
            <View className="mt-2">
              <View className="h-12 w-12 items-center justify-center rounded-2xl bg-text-light dark:bg-text-dark">
                <Text className="text-[22px] font-bold leading-7 text-surface-light dark:text-surface-dark">
                  M
                </Text>
              </View>
            </View>

            {/* Display title */}
            <View>
              <Text className="text-[32px] font-bold leading-[38px] text-text-light dark:text-text-dark">
                {t('auth.welcomeBack')}
              </Text>
              <Text className="mt-2 text-[16px] leading-[22px] text-ink2-light dark:text-ink2-dark">
                {t('auth.signInSubtitle')}
              </Text>
            </View>

            <LinkNotice confirmed={justConfirmed} />

            {/* Form */}
            <View className="gap-4">
              <Controller
                control={control}
                name="email"
                render={({ field: { value, onChange, onBlur } }) => (
                  <Input
                    label={t('auth.email')}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    autoComplete="email"
                    textContentType="emailAddress"
                    placeholder={t('auth.emailPlaceholder')}
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={te(errors.email?.message)}
                  />
                )}
              />
              <View>
                <View className="mb-1.5 flex-row items-center justify-between">
                  <Text className="text-[13px] font-semibold text-ink2-light dark:text-ink2-dark">
                    {t('auth.password')}
                  </Text>
                  <Link href="/(auth)/forgot-password" className="text-xs text-text-light dark:text-text-dark">
                    {t('auth.forgot')}
                  </Link>
                </View>
                <Controller
                  control={control}
                  name="password"
                  render={({ field: { value, onChange, onBlur } }) => (
                    <Input
                      secureTextEntry={!showPassword}
                      autoComplete="password"
                      textContentType="password"
                      placeholder="••••••••"
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      error={te(errors.password?.message)}
                      rightAdornment={
                        <Pressable
                          onPress={() => setShowPassword((v) => !v)}
                          hitSlop={6}
                        >
                          <Icon
                            name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                            size={16}
                            tone="muted"
                          />
                        </Pressable>
                      }
                    />
                  )}
                />
              </View>
            </View>

            {/* Primary action */}
            <PrimaryButton
              label={t('auth.signIn')}
              onPress={handleSubmit(onSubmit)}
              loading={isSubmitting}
              fullWidth
              size="lg"
            />

            {/* Each provider has its own flag: Google is implemented and
                waiting on dashboard config, Apple is not built yet. App
                Review reads a "coming soon" button as an unfinished app,
                so neither ships until it actually works. */}
            {GOOGLE_SIGN_IN || APPLE_SIGN_IN ? (
              <>
                <View className="flex-row items-center gap-3">
                  <View className="h-px flex-1 bg-border-light dark:bg-border-dark" />
                  <Text className="text-[13px] font-semibold text-muted-light dark:text-muted-dark">
                    {t('common.or')}
                  </Text>
                  <View className="h-px flex-1 bg-border-light dark:bg-border-dark" />
                </View>

                <View className="gap-3">
                  {GOOGLE_SIGN_IN ? (
                    <PrimaryButton
                      label={t('auth.continueGoogle')}
                      variant="secondary"
                      onPress={onGoogle}
                      loading={googleBusy}
                      leftIcon={<Icon name="logo-google" size={14} />}
                      fullWidth
                    />
                  ) : null}
                  {APPLE_SIGN_IN ? (
                    <PrimaryButton
                      label={t('auth.continueApple')}
                      variant="secondary"
                      onPress={oauthComingSoon}
                      leftIcon={<Icon name="logo-apple" size={16} />}
                      fullWidth
                    />
                  ) : null}
                </View>
              </>
            ) : null}

            <View className="mt-2 flex-row justify-center gap-1">
              <Text className="text-sm text-muted-light dark:text-muted-dark">{t('auth.newHere')}</Text>
              <Link href="/(auth)/signup" className="text-sm font-semibold text-text-light dark:text-text-dark">
                {t('auth.createAccount')}
              </Link>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </ScreenColumn>
    </SafeAreaView>
  );
}
