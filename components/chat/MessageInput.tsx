import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  Text,
  View,
} from 'react-native';

import { useT, type TFunction } from '@/i18n';
import { fixed } from '@/theme/palette';
import { Icon, type IconName } from '@/components/ui/Icon';
import { TextField } from '@/components/ui/TextField';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { useToast } from '@/components/ui/Toast';
import { CHAT_MEDIA_ATTACHMENTS } from '@/config/features';
import type { MessageWithSender } from '@/types';

type Props = {
  /** Rejects when the message didn't go; resolves to false when it was
   *  never tried and the person has already been told why. Either way the
   *  text goes back in the box. */
  onSend: (text: string) => Promise<boolean>;
  onAttach?: () => void;
  /** When provided, the [+] offers a poll. While media attachments are
   *  disabled it is the only entry, so [+] opens the composer directly
   *  rather than a one-item menu. */
  onCreatePoll?: () => void;
  /** Reply context — renders the quoted strip above the input. */
  replyingTo?: MessageWithSender | null;
  onCancelReply?: () => void;
  /** Called on each keystroke so the room can tell the others somebody
   *  is writing. Throttled by `useTyping`, not here — the composer
   *  should not have to know how often is too often. */
  onTyping?: () => void;
  /** Voice recording controls (wired to useVoiceRecorder in the room). */
  recording?: boolean;
  recordingMs?: number;
  onStartVoice?: () => void;
  onFinishVoice?: () => void;
  onCancelVoice?: () => void;
};

function fmt(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function replySnippet(m: MessageWithSender, t: TFunction): string {
  switch (m.type) {
    case 'text':
      return m.text ?? '';
    case 'image':
      return t('chat.photo');
    case 'video':
      return t('chat.video');
    case 'location':
      return t('chat.locationMsg');
    case 'audio':
      return t('chat.voiceMessage');
    case 'poll':
      return `📊 ${m.poll?.question ?? t('chat.poll')}`;
    case 'invite':
      return t('chat.eventInvite');
    case 'system':
      return m.text ?? '';
  }
}

/** Bottom input bar: [+] attachment · text field · mic (empty draft) or
 *  coral send (has text). While recording, the bar swaps to a red-dot
 *  timer with cancel + send. A reply strip docks above when replying. */
export function MessageInput({
  onSend,
  onAttach,
  onCreatePoll,
  replyingTo,
  onCancelReply,
  onTyping,
  recording,
  recordingMs = 0,
  onStartVoice,
  onFinishVoice,
  onCancelVoice,
}: Props) {
  const t = useT();
  const toast = useToast();
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const sentAt = useRef(0);

  const hasText = draft.trim().length > 0;

  // What [+] does: the full menu when there's a real choice, otherwise
  // whichever single action is available, otherwise nothing at all —
  // no button is better than one that apologises.
  const canAttach = CHAT_MEDIA_ATTACHMENTS && !!onAttach;
  const plusAction =
    canAttach && onCreatePoll
      ? () => setMenuOpen(true)
      : (onCreatePoll ?? (canAttach ? onAttach : null));

  const handleSend = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    sentAt.current = Date.now();
    setDraft('');
    // Before anything typed since, not over it.
    const giveBack = () => setDraft((now) => (now ? `${text}\n${now}` : text));
    try {
      if (!(await onSend(text))) giveBack();
    } catch {
      giveBack();
      toast.show(t('room.couldNotSend'), 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <View className="bg-surface-light dark:bg-surface-dark">
      {/* Reply strip */}
      {replyingTo ? (
        <View className="flex-row items-center gap-3 px-5 pb-1 pt-2">
          <View className="h-9 w-[3px] rounded-full bg-brand-500 dark:bg-brand-300" />
          <View className="flex-1">
            <Text className="text-[13px] font-semibold text-brand-500 dark:text-brand-300" numberOfLines={1}>
              {t('input.replyingTo', { name: replyingTo.sender?.display_name ?? t('input.aMessage') })}
            </Text>
            <Text
              className="text-[13px] text-muted-light dark:text-muted-dark"
              numberOfLines={1}
            >
              {replySnippet(replyingTo, t)}
            </Text>
          </View>
          <Pressable onPress={onCancelReply} hitSlop={8} accessibilityLabel={t('input.cancelReply')}>
            <Icon name="close-circle" size={18} tone="muted" />
          </Pressable>
        </View>
      ) : null}

      {recording ? (
        // Recording bar: red dot + elapsed + cancel + send
        <View className="flex-row items-center gap-3 px-4 py-3">
          <View className="h-2.5 w-2.5 rounded-full bg-danger-fill" />
          <Text className="text-[17px] font-semibold text-text-light dark:text-text-dark">
            {fmt(recordingMs)}
          </Text>
          <Text className="flex-1 text-[13px] text-muted-light dark:text-muted-dark">
            {t('input.recording')}
          </Text>
          <Pressable
            onPress={onCancelVoice}
            accessibilityRole="button"
            accessibilityLabel={t('input.cancelRecording')}
            className="h-11 w-11 items-center justify-center rounded-full bg-panel-light active:opacity-60 dark:bg-panel-dark"
          >
            <Icon name="trash-outline" size={20} tone="danger" />
          </Pressable>
          <Pressable
            onPress={onFinishVoice}
            accessibilityRole="button"
            accessibilityLabel={t('input.sendVoice')}
            className="h-11 w-11 items-center justify-center rounded-full bg-brand-500 active:opacity-80 dark:bg-brand-450"
          >
            <Icon name="arrow-up" size={22} tone="white" />
          </Pressable>
        </View>
      ) : (
        <View className="flex-row items-end gap-2 px-3 py-2">
          {plusAction ? (
            <Pressable
              onPress={plusAction}
              accessibilityRole="button"
              accessibilityLabel={
                !canAttach && onCreatePoll
                  ? t('input.createPoll')
                  : t('input.addAttachment')
              }
              className="h-11 w-11 items-center justify-center rounded-full bg-panel-light active:opacity-60 dark:bg-panel-dark"
            >
              {/* A plus even while a poll is all it offers: drawn as a chart
                  nobody dared to touch it. The panel it opens says "New poll". */}
              <Icon name="add" size={24} />
            </Pressable>
          ) : null}

          <View className="max-h-28 min-h-[44px] flex-1 justify-center rounded-[22px] bg-panel-light px-4 py-2 dark:bg-panel-dark">
            <TextField
              value={draft}
              onChangeText={(v) => {
                setDraft(v);
                // Only on real input, never on the programmatic clear
                // after sending — otherwise every send would announce
                // that you had started typing again.
                if (v.length > 0) onTyping?.();
              }}
              placeholder={t('room.messagePlaceholder')}
              multiline
              // Desktop web: Enter sends, Shift+Enter makes a newline —
              // same contract as Telegram/Slack. RN-web fires onKeyPress
              // from keydown, so preventDefault stops the newline from
              // landing in the textarea before we send.
              onKeyPress={(e) => {
                if (Platform.OS !== 'web') return;
                const key = e.nativeEvent as unknown as {
                  key: string;
                  shiftKey?: boolean;
                };
                if (key.key === 'Enter' && !key.shiftKey) {
                  e.preventDefault();
                  void handleSend();
                }
              }}
              className="text-[16px] text-text-light outline-none dark:text-text-dark"
              style={{ maxHeight: 96 }}
            />
          </View>

          {hasText ? (
            <Pressable
              onPress={handleSend}
              disabled={sending}
              accessibilityRole="button"
              accessibilityLabel={t('input.sendMessage')}
              className="h-11 w-11 items-center justify-center rounded-full bg-brand-500 active:opacity-80 dark:bg-brand-450"
            >
              {sending ? (
                <ActivityIndicator size="small" color={fixed.white} />
              ) : (
                <Icon name="arrow-up" size={22} tone="white" />
              )}
            </Pressable>
          ) : (
            <Pressable
              // It takes the place of the arrow the moment a message goes, so
              // a second tap on the arrow would start a recording.
              onPress={() => {
                if (Date.now() - sentAt.current > 800) onStartVoice?.();
              }}
              accessibilityRole="button"
              accessibilityLabel={t('input.recordVoice')}
              className="h-11 w-11 items-center justify-center rounded-full bg-panel-light active:opacity-60 dark:bg-panel-dark"
            >
              <Icon name="mic-outline" size={22} />
            </Pressable>
          )}
        </View>
      )}

      {/* [+] menu — only reachable while there is more than one choice. */}
      <BottomSheet open={menuOpen} onClose={() => setMenuOpen(false)} autoHeight>
        <View className="gap-1 pb-1">
          {canAttach ? (
            <AttachMenuItem
              icon="image-outline"
              label={t('input.photoOrVideo')}
              onPress={() => {
                setMenuOpen(false);
                onAttach?.();
              }}
            />
          ) : null}
          <AttachMenuItem
            icon="stats-chart"
            label={t('input.createPoll')}
            onPress={() => {
              setMenuOpen(false);
              onCreatePoll?.();
            }}
          />
        </View>
      </BottomSheet>
    </View>
  );
}

function AttachMenuItem({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center gap-3 rounded-2xl px-2 py-3 active:opacity-70"
    >
      <View className="h-10 w-10 items-center justify-center rounded-full bg-brand-500/10 dark:bg-brand-300/20">
        <Icon name={icon} size={19} tone="brand" />
      </View>
      <Text className="text-[15px] font-semibold text-text-light dark:text-text-dark">
        {label}
      </Text>
    </Pressable>
  );
}
