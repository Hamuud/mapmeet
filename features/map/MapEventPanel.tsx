import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { useT } from '@/i18n';
import { useTabBarInset } from '@/components/ui/FloatingTabBar';
import { Icon } from '@/components/ui/Icon';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { useToast } from '@/components/ui/Toast';
import { EventPreviewBody } from '@/features/events/EventPreviewBody';
import { eventsService } from '@/services/events.service';
import { useEventsStore } from '@/store/events.store';
import type { EventWithCreator, LatLng } from '@/types';

type Props = {
  event: EventWithCreator;
  viewerLocation?: LatLng | null;
  onClose: () => void;
  onEdit?: (event: EventWithCreator) => void;
  onDirections?: (event: EventWithCreator) => void;
  onViewHost?: (event: EventWithCreator) => void;
  onOpenChat?: (event: EventWithCreator) => void;
};

/** Desktop-only replacement for the MapSidebar when a pin is picked.
 *  Occupies the same left-rail slot (`left-5 top-5 bottom-5 w-[330px]`)
 *  as MapSidebar, so the map screen just swaps one for the other in
 *  place — no overlapping panels, no camera-shifting bottom sheet. A
 *  close chip in the header returns to the events list. */
export function MapEventPanel({
  event,
  viewerLocation,
  onClose,
  onEdit,
  onDirections,
  onViewHost,
  onOpenChat,
}: Props) {
  const t = useT();
  const tabBarInset = useTabBarInset();
  const toast = useToast();
  const removeEvent = useEventsStore((s) => s.removeEvent);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleDelete = async () => {
    setConfirmDelete(false);
    try {
      await eventsService.remove(event.id);
      removeEvent(event.id);
      toast.show(t('events.deleted'), 'success');
      onClose();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : t('events.couldNotDelete'), 'error');
    }
  };

  return (
    <>
      <View
        className="absolute left-5 top-5 w-[330px] flex-col overflow-hidden rounded-3xl bg-panel-light shadow-lg shadow-black/25 dark:bg-panel-dark"
        pointerEvents="box-none"
        style={{ bottom: tabBarInset }}
      >
        {/* Header row — close chip returns to the events list. */}
        <View className="flex-row items-center justify-between px-5 pt-5 pb-3">
          <Text className="text-[13px] font-semibold text-muted-light dark:text-muted-dark">
            {t('sidebar.eventDetails')}
          </Text>
          <Pressable
            onPress={onClose}
            accessibilityLabel={t('sidebar.closeDetails')}
            hitSlop={8}
            className="h-8 w-8 items-center justify-center rounded-full bg-elevated-light dark:bg-elevated-dark"
          >
            <Icon name="close" size={14} />
          </Pressable>
        </View>

        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 20, gap: 4 }}
          showsVerticalScrollIndicator={false}
        >
          <EventPreviewBody
            event={event}
            viewerLocation={viewerLocation}
            onEdit={onEdit}
            onDirections={onDirections}
            onDelete={() => setConfirmDelete(true)}
            onViewHost={onViewHost}
            onOpenChat={onOpenChat}
          />
        </ScrollView>
      </View>

      <ConfirmationDialog
        open={confirmDelete}
        title={t('preview.deleteTitle')}
        message={t('preview.deleteMessage')}
        confirmLabel={t('common.delete')}
        destructive
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  );
}
