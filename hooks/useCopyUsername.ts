import { useToast } from '@/components/ui/Toast';
import { useT } from '@/i18n';
import { copyText } from '@/utils/clipboard';

/** Copies a username the way it's written on screen, "@" included, and
 *  says so at the bottom. Every people search accepts the "@". */
export function useCopyUsername() {
  const t = useT();
  const toast = useToast();
  return async (username: string) => {
    const copied = await copyText(`@${username}`);
    if (copied) toast.show(t('profile.usernameCopied'), 'success', 'bottom');
    else toast.show(t('room.couldNotCopy'), 'error', 'bottom');
  };
}
