import { Linking, Platform, Pressable, Share, Text, View } from 'react-native';

import { useT } from '@/i18n';
import { Icon, type IconName } from '@/components/ui/Icon';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { useToast } from '@/components/ui/Toast';

type LinkProps = {
  /** The 24h link to share. When null, a minting state is shown. */
  url: string | null;
  /** Human headline that precedes the link, e.g. `🎉 Join "Movie night"`. */
  text: string;
  /** Used as the OS-share sheet title on the "More" fallback. */
  title: string;
};

type Props = LinkProps & { open: boolean; onClose: () => void };

/** Open an http(s) link in a new tab (web) or the system browser
 *  (native); open a custom scheme (viber://) by navigating to it so the
 *  target app can intercept. Failures are swallowed — a missing app just
 *  means nothing happens, same as any share sheet. */
function openExternal(target: string) {
  const isHttp = /^https?:/i.test(target);
  if (Platform.OS === 'web') {
    if (isHttp) {
      const win = window.open(target, '_blank', 'noopener,noreferrer');
      if (!win) window.location.href = target;
    } else {
      window.location.href = target; // custom scheme (viber://)
    }
    return;
  }
  void Linking.openURL(target).catch(() => {});
}

/** Every way to send a link out of the app: Telegram, WhatsApp, Viber,
 *  copy, and the system sheet for the rest. The caller mints the token
 *  and hands us a ready URL, so this knows nothing about what it shares. */
export function ShareLinkOptions({
  url,
  text,
  title,
  onDone,
}: LinkProps & { onDone: () => void }) {
  const t = useT();
  const toast = useToast();
  const message = url ? `${text}\n${url}` : text;

  const channels: {
    key: string;
    label: string;
    icon: IconName;
    bg: string;
    href: (u: string) => string;
  }[] = [
    {
      key: 'telegram',
      label: 'Telegram',
      icon: 'paper-plane',
      bg: '#229ED9',
      href: (u) => `https://t.me/share/url?url=${encodeURIComponent(u)}&text=${encodeURIComponent(text)}`,
    },
    {
      key: 'whatsapp',
      label: 'WhatsApp',
      icon: 'logo-whatsapp',
      bg: '#25D366',
      href: (u) => `https://wa.me/?text=${encodeURIComponent(`${text}\n${u}`)}`,
    },
    {
      key: 'viber',
      label: 'Viber',
      icon: 'chatbubble-ellipses',
      bg: '#7360F2',
      href: (u) => `viber://forward?text=${encodeURIComponent(`${text}\n${u}`)}`,
    },
  ];

  const handleCopy = async () => {
    if (!url) return;
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        toast.show(t('share.copied'), 'success');
      } else {
        // Native (or a browser without the clipboard API): fall back to
        // the OS share sheet, which offers Copy among other targets.
        await Share.share({ message, url, title });
      }
    } catch {
      toast.show(url, 'info');
    }
    onDone();
  };

  const handleMore = async () => {
    if (!url) return;
    try {
      if (Platform.OS === 'web') {
        if (typeof navigator !== 'undefined' && (navigator as Navigator).share) {
          await (navigator as Navigator).share({ title, text: message, url });
        } else {
          await handleCopy();
          return;
        }
      } else {
        await Share.share({ message, url, title });
      }
    } catch {
      /* user dismissed the share sheet */
    }
    onDone();
  };

  return (
      <View className="gap-4">
        {/* Social channels */}
        <View className="flex-row justify-around">
          {channels.map((c) => (
            <Pressable
              key={c.key}
              disabled={!url}
              onPress={() => {
                if (!url) return;
                openExternal(c.href(url));
                onDone();
              }}
              accessibilityLabel={t('share.via', { app: c.label })}
              className="items-center gap-1.5 active:opacity-70"
              style={{ opacity: url ? 1 : 0.4 }}
            >
              <View
                className="h-14 w-14 items-center justify-center rounded-full"
                style={{ backgroundColor: c.bg }}
              >
                <Icon name={c.icon} size={26} tone="white" />
              </View>
              <Text className="text-xs font-medium text-text-light dark:text-text-dark">
                {c.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Copy + more */}
        <View className="gap-2">
          <PrimaryButton
            label={url ? t('share.copyLink') : t('share.creatingLink')}
            variant="secondary"
            loading={!url}
            leftIcon={<Icon name="copy-outline" size={15} tone="brand" />}
            onPress={handleCopy}
            fullWidth
          />
          <PrimaryButton
            label={t('share.moreOptions')}
            variant="ghost"
            disabled={!url}
            leftIcon={<Icon name="ellipsis-horizontal" size={15} tone="muted" />}
            onPress={handleMore}
            fullWidth
          />
        </View>
      </View>
  );
}

/** The same options as a sheet of their own, for a group's invite link. */
export function ShareSheet({ open, onClose, ...link }: Props) {
  const t = useT();
  return (
    <BottomSheet open={open} onClose={onClose} autoHeight>
      <View className="gap-4 pb-2">
        <View className="gap-1">
          <Text className="text-[22px] font-bold leading-7 text-text-light dark:text-text-dark">
            {t('share.title')}
          </Text>
          <Text className="text-[15px] leading-5 text-ink2-light dark:text-ink2-dark">
            {t('share.hint')}
          </Text>
        </View>
        <ShareLinkOptions {...link} onDone={onClose} />
      </View>
    </BottomSheet>
  );
}
