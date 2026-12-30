import { useT } from '@/i18n';
import { View } from 'react-native';
import { IconButton } from '@/components/ui/IconButton';

type Props = {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onLocate: () => void;
};

/** Right-side desktop zoom stack — Zoom+ / Zoom− / My Location. */
export function MapZoomStack({ onZoomIn, onZoomOut, onLocate }: Props) {
  const t = useT();
  return (
    <View className="items-center gap-2" pointerEvents="box-none">
      <IconButton icon="add" material="glass" onPress={onZoomIn} accessibilityLabel={t('a11y.zoomIn')} />
      <IconButton icon="remove" material="glass" onPress={onZoomOut} accessibilityLabel={t('a11y.zoomOut')} />
      <IconButton icon="locate" material="glass" onPress={onLocate} accessibilityLabel={t('a11y.myLocation')} />
    </View>
  );
}
