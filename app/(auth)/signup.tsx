import { zodResolver } from '@hookform/resolvers/zod';
import { Link, router } from 'expo-router';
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
import { DateTimeField } from '@/components/ui/DateTimeField';
import { Input } from '@/components/ui/Input';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { useToast } from '@/components/ui/Toast';
import { CheckInbox } from '@/features/auth/CheckInbox';
import { useLocale, useT, useTMaybe } from '@/i18n';
import { authService } from '@/services/auth.service';
import { useAuthStore } from '@/store/auth.store';
import { signUpSchema, type SignUpInput } from '@/utils/validators';

export default function SignUpScreen() {
  const t = useT();
  const te = useTMaybe();
  const toast = useToast();
  const setSession = useAuthStore((s) => s.setSession);
  const locale = useLocale();
  const [showPassword, setShowPassword] = useState(false);
  // Set once the account exists and the confirmation email is on its way.
  // The form stays mounted underneath, so "use a different email" finds
  // everything else still filled in.
  const [sent, setSent] = useState<{ email: string; password: string } | null>(null);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { email: '', password: '', username: '', displayName: '' },
  });

  const onSubmit = async (values: SignUpInput) => {
    try {
      const { session } = await authService.signUp({ ...values, locale });
      if (session) {
        // No navigation here: the layout guard redirects on the session
        // itself, and doing it again from this screen after the profile
        // fetch resolves re-enters the tabs navigator. See login.tsx.
        await setSession(session);
      } else {
        setSent({ email: values.email, password: values.password });
      }
    } catch (e) {
      toast.show(e instanceof Error ? e.message : t('auth.signUpFailed'), 'error');
    }
  };

  if (sent) return <CheckInbox {...sent} justSent onBack={() => setSent(null)} />;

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
                onPress={() => router.canGoBack() && router.back()}
                accessibilityLabel={t('common.back')}
              />
            </View>

            <View>
              <Text className="text-[32px] font-bold leading-[38px] text-text-light dark:text-text-dark">
                {t('auth.setUpProfile')}
              </Text>
              <Text className="mt-2 text-[16px] leading-[22px] text-ink2-light dark:text-ink2-dark">
                {t('auth.setUpSubtitle')}
              </Text>
            </View>

            <View className="gap-4">
              <Controller
                control={control}
                name="displayName"
                render={({ field: { value, onChange, onBlur } }) => (
                  <Input
                    label={t('auth.displayName')}
                    placeholder={t('auth.displayNamePlaceholder')}
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={te(errors.displayName?.message)}
                  />
                )}
              />
              <Controller
                control={control}
                name="username"
                render={({ field: { value, onChange, onBlur } }) => (
                  <Input
                    label={t('auth.username')}
                    autoCapitalize="none"
                    autoCorrect={false}
                    placeholder={t('auth.usernamePlaceholder')}
                    leftAdornment={
                      <Text className="text-sm text-muted-light dark:text-muted-dark">@</Text>
                    }
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={te(errors.username?.message)}
                  />
                )}
              />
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
                    placeholder={t('auth.emailPlaceholder')}
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={te(errors.email?.message)}
                  />
                )}
              />
              <Controller
                control={control}
                name="password"
                render={({ field: { value, onChange, onBlur } }) => (
                  <Input
                    label={t('auth.password')}
                    secureTextEntry={!showPassword}
                    placeholder={t('auth.passwordPlaceholder')}
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={te(errors.password?.message)}
                    rightAdornment={
                      <Pressable onPress={() => setShowPassword((v) => !v)} hitSlop={6}>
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
              {/* Date of birth. Asked here so someone too young is turned
                  away before an account exists — but the form is not the
                  enforcement: set_date_of_birth() is, and the answer
                  reaches it through the one-time age screen, because
                  signup returns no session when email confirmation is
                  on. */}
              <Controller
                control={control}
                name="dateOfBirth"
                render={({ field: { value, onChange } }) => (
                  <DateTimeField
                    mode="date"
                    label={t('auth.dateOfBirth')}
                    value={value ?? ''}
                    onChange={onChange}
                    error={te(errors.dateOfBirth?.message)}
                  />
                )}
              />
            </View>

            <PrimaryButton
              label={t('common.continue')}
              onPress={handleSubmit(onSubmit)}
              loading={isSubmitting}
              fullWidth
              size="lg"
            />

            <View className="mt-2 flex-row justify-center gap-1">
              <Text className="text-sm text-muted-light dark:text-muted-dark">{t('auth.haveAccount')}</Text>
              <Link
                href="/(auth)/login"
                className="text-sm font-semibold text-text-light dark:text-text-dark"
              >
                {t('auth.signInArrow')}
              </Link>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </ScreenColumn>
    </SafeAreaView>
  );
}
