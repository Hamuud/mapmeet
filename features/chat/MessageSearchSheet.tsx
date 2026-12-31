import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, Text, View } from 'react-native';

import { useThemeColors } from '@/hooks/useThemeColors';
import { Icon } from '@/components/ui/Icon';
import { TextField } from '@/components/ui/TextField';
import { Avatar } from '@/components/ui/Avatar';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { useT } from '@/i18n';
import { formatRelativeTime } from '@/utils/format';
import type { MessageWithSender } from '@/types';

const DEBOUNCE_MS = 300;

type Props = {
  open: boolean;
  onClose: () => void;
  /** Runs the query against whichever room opened this. */
  search: (query: string) => Promise<MessageWithSender[]>;
  /** Tapping a hit hands the message back so the room can reveal it. */
  onPick: (message: MessageWithSender) => void;
};

/** Find a message in this conversation.
 *
 *  One sheet for all three room kinds — event, DM and group — because
 *  the only thing that differs is which table the query hits, and that
 *  arrives as a function. Writing it three times is how the event chat
 *  would end up with a feature the group chat quietly lacks. */
export function MessageSearchSheet({ open, onClose, search, onPick }: Props) {
  const c = useThemeColors();
  const t = useT();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<MessageWithSender[]>([]);
  const [busy, setBusy] = useState(false);
  const [ran, setRan] = useState(false);
  // Not reaching the server is not the same as finding nothing.
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // Reset on open so the sheet never shows the last search's hits.
  useEffect(() => {
    if (!open) return;
    setQuery('');
    setResults([]);
    setRan(false);
  }, [open]);

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults([]);
      setRan(false);
      setBusy(false);
      return;
    }
    let cancelled = false;
    setBusy(true);
    setFailed(false);
    const timer = setTimeout(() => {
      search(q)
        .then((rows) => {
          if (!cancelled) {
            // The app's own lines ("… joined the event") aren't messages.
            setResults(rows.filter((m) => m.type !== 'system'));
            setRan(true);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setResults([]);
            setFailed(true);
          }
        })
        .finally(() => {
          if (!cancelled) setBusy(false);
        });
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // `search` is rebuilt on every render of the room; depending on it
    // would re-run the query continuously.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, attempt]);

  return (
    <BottomSheet open={open} onClose={onClose} heightPct={0.8}>
      <View className="flex-1 gap-3">
        <View className="flex-row items-center gap-3">
          <Text className="flex-1 text-[22px] font-bold leading-7 text-text-light dark:text-text-dark">
            {t('room.search')}
          </Text>
          <IconButton
            icon="close"
            onPress={onClose}
            accessibilityLabel={t('common.close')}
          />
        </View>
        <View className="h-11 flex-row items-center rounded-full bg-elevated-light px-4 dark:bg-elevated-dark">
          <Icon name="search" size={16} tone="muted" />
          <TextField
            value={query}
            onChangeText={setQuery}
            placeholder={t('room.searchPlaceholder')}
            autoFocus
            returnKeyType="search"
            className="ml-2 flex-1 text-[15px] text-text-light outline-none dark:text-text-dark"
          />
          {busy ? <ActivityIndicator size="small" color={c.textTertiary} /> : null}
          {query.length > 0 && !busy ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8} accessibilityLabel={t('a11y.clear')}>
              <Icon name="close-circle" size={16} tone="muted" />
            </Pressable>
          ) : null}
        </View>

        <FlatList
          data={results}
          keyExtractor={(m) => m.id}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingBottom: 12 }}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => onPick(item)}
              className="flex-row gap-3 rounded-2xl bg-elevated-light p-3 active:opacity-80 dark:bg-elevated-dark"
            >
              <Avatar
                name={item.sender?.display_name ?? '?'}
                uri={item.sender?.avatar_url ?? null}
                size="xs"
              />
              <View className="flex-1">
                <View className="flex-row items-center justify-between gap-2">
                  <Text
                    className="flex-1 text-[13px] font-semibold text-text-light dark:text-text-dark"
                    numberOfLines={1}
                  >
                    {item.sender?.display_name ?? t('input.aMessage')}
                  </Text>
                  <Text className="text-[11px] font-semibold text-muted-light dark:text-muted-dark">
                    {formatRelativeTime(item.created_at)}
                  </Text>
                </View>
                <Text
                  className="text-[14px] leading-snug text-ink2-light dark:text-ink2-dark"
                  numberOfLines={2}
                >
                  {item.text}
                </Text>
              </View>
            </Pressable>
          )}
          ListEmptyComponent={
            // Three states, not two: nothing typed yet is not the same
            // as searched-and-found-nothing, and saying "no results"
            // before anyone has searched is just wrong.
            // Kept to the top of the sheet: the keyboard is always up here.
            <View style={{ height: 260 }}>
              {!query.trim() ? (
                <EmptyState emoji="🔍" title={t('room.searchPrompt')} />
              ) : failed && !busy ? (
                <EmptyState
                  emoji="📡"
                  title={t('room.searchFailed')}
                  actionLabel={t('common.retry')}
                  onAction={() => setAttempt((n) => n + 1)}
                />
              ) : ran && !busy ? (
                <EmptyState
                  emoji="🕵️"
                  title={t('room.searchNoResults')}
                  description={t('room.searchNoResultsHint')}
                />
              ) : null}
            </View>
          }
        />
      </View>
    </BottomSheet>
  );
}
