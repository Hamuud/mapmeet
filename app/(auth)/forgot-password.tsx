import { zodResolver } from '@hookform/resolvers/zod';
import { Link, router } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenColumn } from '@/components/ui/ScreenColumn';
import { IconButton } from '@/components/ui/IconButton';
import { Icon } from '@/components/ui/Icon';
import { Input } from '@/components/ui/Input';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { useToast } from '@/components/ui/Toast';
import { useT, useTMaybe } from '@/i18n';
import { authService } from '@/services/auth.service';
import { forgotPasswordSchema, type ForgotPasswordInput } from '@/utils/validators';

export default function ForgotPasswordScreen() {
  const t = useT();
  const te = useTMaybe();
  const toast = useToast();
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async ({ email }: ForgotPasswordInput) => {
    try {
      await authService.requestPasswordReset(email);
      toast.show(t('auth.resetLinkSent'), 'success');
      reset();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : t('auth.resetLinkFailed'), 'error');
    }
  };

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
            <View className="flex-row items-center">
              <IconButton
                icon="chevron-back"
                onPress={() => router.canGoBack() && router.back()}
                accessibilityLabel={t('common.back')}
              />
            </View>
            <View>
              <Text className="text-[32px] font-bold leading-[38px] text-text-light dark:text-text-dark">
                {t('auth.resetTitle')}
              </Text>
              <Text className="mt-2 text-[16px] leading-[22px] text-ink2-light dark:text-ink2-dark">
                {t('auth.resetSubtitle')}
              </Text>
            </View>

            <Controller
              control={control}
              name="email"
              render={({ field: { value, onChange, onBlur } }) => (
                <Input
                  label={t('auth.email')}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  placeholder={t('auth.emailPlaceholder')}
                  leftAdornment={<Icon name="mail-outline" size={16} tone="muted" />}
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={te(errors.email?.message)}
                />
              )}
            />

            <PrimaryButton
              label={t('auth.sendResetLink')}
              onPress={handleSubmit(onSubmit)}
              loading={isSubmitting}
              fullWidth
              size="lg"
            />

            <View className="flex-row justify-center gap-1 pt-2">
              <Text className="text-sm text-muted-light dark:text-muted-dark">
                {t('auth.rememberedIt')}
              </Text>
              <Link href="/(auth)/login" className="text-sm font-semibold text-brand-500 dark:text-brand-300">
                {t('auth.backToSignIn')}
              </Link>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </ScreenColumn>
    </SafeAreaView>
  );
}
