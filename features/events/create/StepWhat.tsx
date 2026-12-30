import { useEffect, useRef } from 'react';
import { Controller } from 'react-hook-form';
import { Text, type TextInput, View } from 'react-native';

import { EmojiPicker } from '@/components/events/EmojiPicker';
import { MapMarker } from '@/components/map/MapMarker';
import { Input } from '@/components/ui/Input';
import { useT, useTMaybe } from '@/i18n';

import { StepHeading } from './StepHeading';
import type { StepProps } from './types';

type Props = StepProps & {
  /** The keyboard's own "next" key does what the button does. */
  onNext: () => void;
};

/** Step 1 — what it is called, and the emoji that marks it.
 *
 *  Opens with the keyboard up and the cursor in the title: there is one
 *  thing to do here, so it starts already doing it. The pin preview comes
 *  last because it is a result, not a question. */
export function StepWhat({ form, onNext }: Props) {
  const t = useT();
  const te = useTMaybe();
  const {
    control,
    getValues,
    setValue,
    watch,
    formState: { errors },
  } = form;
  const titleRef = useRef<TextInput>(null);

  useEffect(() => {
    // Not when coming back to fix something else. The wait lets the sheet
    // finish sliding up, so the two animations don't fight.
    if (getValues('title')) return;
    const timer = setTimeout(() => titleRef.current?.focus(), 350);
    return () => clearTimeout(timer);
  }, [getValues]);

  // An error is only useful with the cursor where it can be fixed.
  const titleError = errors.title?.message;
  useEffect(() => {
    if (titleError) titleRef.current?.focus();
  }, [titleError]);

  const emoji = watch('emoji');
  const title = watch('title');
  const visibility = watch('visibility');

  return (
    <View className="gap-5">
      <StepHeading title={t('createEvent.whatTitle')} />

      <Controller
        control={control}
        name="title"
        render={({ field: { value, onChange, onBlur } }) => (
          <Input
            ref={titleRef}
            label={t('createEvent.eventTitle')}
            placeholder={t('createEvent.titlePlaceholder')}
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            maxLength={80}
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={onNext}
            error={te(titleError)}
          />
        )}
      />

      <View>
        <Text className="mb-2 text-[13px] font-semibold text-ink2-light dark:text-ink2-dark">
          {t('createEvent.pickEmoji')}
        </Text>
        <EmojiPicker
          value={emoji}
          onChange={(v) => setValue('emoji', v, { shouldValidate: true })}
        />
      </View>

      <View className="items-center gap-2 rounded-2xl bg-elevated-light py-5 dark:bg-elevated-dark">
        {/* Capped, so a long title doesn't stretch the label pill. */}
        <View style={{ maxWidth: 240 }}>
          <MapMarker
            emoji={emoji || '❓'}
            title={title.trim() || t('createEvent.untitled')}
            isPrivate={visibility === 'private'}
            hosted
          />
        </View>
        <Text className="text-[13px] font-semibold text-muted-light dark:text-muted-dark">
          {t('createEvent.pinPreview')}
        </Text>
      </View>
    </View>
  );
}
