import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { z } from 'zod';

import { ScreenColumn } from '@/components/ui/ScreenColumn';
import { EmptyState } from '@/components/ui/EmptyState';
import { Icon } from '@/components/ui/Icon';
import { Input } from '@/components/ui/Input';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { useToast } from '@/components/ui/Toast';
import { useT, useTMaybe } from '@/i18n';
import { authService } from '@/services/auth.service';
import { useAuthLinkStore } from '@/store/authLink.store';
import { useAuthStore } from '@/store/auth.store';

const schema = z
  .object({
    password: z.string().min(8, 'validation.passwordMinShort'),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, {
    message: 'validation.passwordsMatch',
    path: ['confirm'],
  });

type Form = z.infer<typeof schema>;

/** Reached from the Supabase recovery email. The link signs the person in
 *  (useDeepLinkSession in the app, supabase-js on the web) while this
 *  waits, and then all that is left is picking a new password. A link
 *  that is spent or came from another phone gets a way to a new one,
 *  rather than a form that can't be submitted. */
export default function ResetScreen() {
  const t = useT();
  const te = useTMaybe();
  const toast = useToast();
  const authStatus = useAuthStore((s) => s.status);
  const session = useAuthStore((s) => s.session);
  const link = useAuthLinkStore();
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: { password: '', confirm: '' },
  });

  const onSubmit = async ({ password }: Form) => {
    try {
      await authService.updatePassword(password);
      toast.show(t('auth.passwordUpdated'), 'success');
      router.replace('/(tabs)/map');
    } catch (e) {
      toast.show(e instanceof Error ? e.message : t('auth.passwordUpdateFailed'), 'error');
    }
  };

  if (authStatus !== 'ready' || link.status === 'working') {
    return <LoadingSpinner fullScreen />;
  }
  const spent = link.recovery && link.status === 'expired';
  if (session && spent) {
    // The form for a new link is only for people who are signed out, so
    // offering it here would lead back to where they came from.
    return (
      <SafeAreaView className="flex-1 bg-surface-light dark:bg-surface-dark">
        <EmptyState
          title={t('auth.resetSignedInTitle')}
          description={t('auth.resetSignedInText')}
          actionLabel={t('auth.resetSignedInAction')}
          onAction={() => {
            link.set('idle');
            router.replace('/(tabs)/map');
          }}
        />
      </SafeAreaView>
    );
  }
  if (!session) {
    return (
      <SafeAreaView className="flex-1 bg-surface-light dark:bg-surface-dark">
        <EmptyState
          title={t('auth.resetExpiredTitle')}
          description={t('auth.resetExpiredText')}
          actionLabel={t('auth.resetExpiredAction')}
          onAction={() => {
            link.set('idle');
            router.replace('/(auth)/forgot-password');
          }}
        />
      </SafeAreaView>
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
            contentContainerStyle={{ flexGrow: 1, padding: 24, gap: 20 }}
          >
            <View className="mt-6">
              <Text className="text-4xl font-bold text-text-light dark:text-text-dark">
                {t('auth.newPasswordTitle')}
              </Text>
              <Text className="mt-2 text-base text-muted-light dark:text-muted-dark">
                {t('auth.newPasswordSubtitle')}
              </Text>
            </View>

            <Controller
              control={control}
              name="password"
              render={({ field: { value, onChange, onBlur } }) => (
                <Input
                  label={t('auth.newPassword')}
                  secureTextEntry
                  placeholder={t('auth.passwordPlaceholder')}
                  leftAdornment={
                    <Icon name="lock-closed-outline" size={16} tone="muted" />
                  }
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={te(errors.password?.message)}
                />
              )}
            />
            <Controller
              control={control}
              name="confirm"
              render={({ field: { value, onChange, onBlur } }) => (
                <Input
                  label={t('auth.confirmPassword')}
                  secureTextEntry
                  placeholder={t('auth.retypePassword')}
                  leftAdornment={
                    <Icon name="lock-closed-outline" size={16} tone="muted" />
                  }
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={te(errors.confirm?.message)}
                />
              )}
            />

            <PrimaryButton
              label={t('auth.updatePassword')}
              onPress={handleSubmit(onSubmit)}
              loading={isSubmitting}
              fullWidth
              size="lg"
            />
          </ScrollView>
        </KeyboardAvoidingView>
      </ScreenColumn>
    </SafeAreaView>
  );
}
