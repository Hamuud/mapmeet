import { Modal, Pressable, Text, View } from 'react-native';

import { PrimaryButton } from './PrimaryButton';
import { useT } from '@/i18n';

type Props = {
  open: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmationDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  destructive = false,
  onConfirm,
  onCancel,
}: Props) {
  const t = useT();
  return (
    <Modal transparent visible={open} animationType="fade" onRequestClose={onCancel}>
      <Pressable
        onPress={onCancel}
        className="flex-1 items-center justify-center bg-scrim-light dark:bg-scrim-dark px-6"
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          className="w-full max-w-sm rounded-3xl bg-panel-light p-6 dark:bg-panel-dark"
        >
          <Text className="text-center text-[17px] font-semibold text-text-light dark:text-text-dark">
            {title}
          </Text>
          {message ? (
            <Text className="mt-2 text-center text-[15px] leading-5 text-ink2-light dark:text-ink2-dark">
              {message}
            </Text>
          ) : null}
          <View className="mt-6 flex-row gap-3">
            <View className="flex-1">
              <PrimaryButton
                variant="secondary"
                label={cancelLabel ?? t('common.cancel')}
                onPress={onCancel}
                fullWidth
              />
            </View>
            <View className="flex-1">
              <PrimaryButton
                variant={destructive ? 'destructive' : 'primary'}
                label={confirmLabel ?? t('common.confirm')}
                onPress={onConfirm}
                fullWidth
              />
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
