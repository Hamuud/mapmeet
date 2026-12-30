import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useT } from '@/i18n';

import { Icon } from '@/components/ui/Icon';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/Toast';
import { appendTag, normalizeTag } from '@/utils/tags';

type Props = {
  value: string[];
  onChange: (tags: string[]) => void;
  error?: string;
  /** False where the row that opens the field already names it. */
  labelled?: boolean;
  /** Holds a word that has been typed but not added yet, so the form can
   *  include it on submit instead of dropping what the person can see. */
  pendingRef?: MutableRefObject<string>;
};

/** Chip-style multi-tag input. Enter, space, or comma commits the
 *  current draft; Backspace on an empty draft removes the previous chip.
 *  We normalize (lowercase + dash) inside `appendTag` so what the user
 *  sees is what actually lands in Postgres. */
export function TagsField({ value, onChange, error, labelled = true, pendingRef }: Props) {
  const t = useT();
  const toast = useToast();
  const [draft, setDraftState] = useState('');
  const setDraft = (text: string) => {
    setDraftState(text);
    if (pendingRef) pendingRef.current = text;
  };

  // Folding the field away keeps the word too.
  const latest = useRef({ value, draft, onChange });
  latest.current = { value, draft, onChange };
  useEffect(
    () => () => {
      const l = latest.current;
      const next = appendTag(l.value, l.draft);
      if (next !== l.value) l.onChange(next);
      if (pendingRef) pendingRef.current = '';
    },
    [pendingRef],
  );
  const atMax = value.length >= 5;

  const commit = (raw: string) => {
    // Explain to the user why a tag wasn't added instead of silently
    // eating the input. Silent-fail was the root cause of the
    // "mixed-language tags don't add" reports — the user typed the
    // second tag, hit space, and nothing visible happened, so it
    // looked broken. Now they get a toast explaining the constraint
    // (too short, duplicate, hit the 5-cap, wrong shape).
    const normalized = normalizeTag(raw);
    if (!normalized) {
      // Only show the "too short" toast if the user actually typed
      // something — a bare separator press with an empty draft is a
      // no-op, not an error.
      if (raw.trim().length > 0) {
        toast.show(t('tags.minChars'), 'info');
      }
      setDraft('');
      return;
    }
    if (value.includes(normalized)) {
      toast.show(t('tags.duplicate', { tag: normalized }), 'info');
      setDraft('');
      return;
    }
    if (value.length >= 5) {
      toast.show(t('tags.max'), 'info');
      return;
    }
    const next = appendTag(value, raw);
    if (next !== value) onChange(next);
    setDraft('');
  };

  const remove = (tag: string) => {
    onChange(value.filter((t) => t !== tag));
  };

  return (
    <View className="w-full">
      {labelled ? (
      <View className="mb-1.5 flex-row items-center justify-between">
        <Text className="text-[13px] font-semibold text-ink2-light dark:text-ink2-dark">
          {t('tags.label')}
        </Text>
        <Text className="text-[11px] text-muted-light dark:text-muted-dark">
          {t('tags.count', { n: value.length })}
        </Text>
      </View>
      ) : null}

      <View
        className={[
          'min-h-[48px] flex-row flex-wrap content-center items-center gap-2 rounded-xl border px-4 py-2',
          'bg-panel-light dark:bg-panel-dark',
          error ? 'border-danger-light dark:border-danger-dark' : 'border-border-light dark:border-border-dark',
        ].join(' ')}
      >
        {value.map((tag) => (
          <View
            key={tag}
            className="flex-row items-center gap-1 rounded-full bg-brand-500/10 dark:bg-brand-300/20 px-2.5 py-1"
          >
            <Text className="text-xs font-semibold text-brand-500 dark:text-brand-300">#{tag}</Text>
            <Pressable
              onPress={() => remove(tag)}
              accessibilityLabel={t('tags.remove', { tag })}
              hitSlop={6}
            >
              <Icon name="close" size={12} tone="brand" />
            </Pressable>
          </View>
        ))}

        {!atMax ? (
          <TextField
            value={draft}
            onChangeText={(t) => {
              // Commit as soon as the user types a separator so they can
              // rattle off "coffee, study, chill" naturally.
              if (/[\s,]$/.test(t)) commit(t);
              else setDraft(t);
            }}
            onSubmitEditing={() => commit(draft)}
            onKeyPress={(e) => {
              if (e.nativeEvent.key === 'Backspace' && draft.length === 0 && value.length > 0) {
                onChange(value.slice(0, -1));
              }
            }}
            placeholder={value.length === 0 ? t('tags.placeholderEmpty') : t('tags.placeholderMore')}
            accessibilityLabel={t('tags.label')}
            autoCapitalize="none"
            autoCorrect={false}
            className="min-w-[80px] flex-1 text-[15px] text-text-light outline-none dark:text-text-dark"
          />
        ) : null}
      </View>

      {error ? (
        <Text className="mt-1.5 text-xs text-danger-light dark:text-danger-dark">{error}</Text>
      ) : (
        <Text className="mt-1.5 text-[11px] text-muted-light dark:text-muted-dark">
          {t('tags.hint')}
        </Text>
      )}
    </View>
  );
}
