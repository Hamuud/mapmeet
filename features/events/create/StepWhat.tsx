import { useEffect, useRef, useState } from 'react';
import { Controller } from 'react-hook-form';
import { Text, type TextInput, View } from 'react-native';

import { EmojiPicker } from '@/components/events/EmojiPicker';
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
 *  thing to do here, so it starts already doing it. */
export function StepWhat({ form, onNext }: Props) {
  const t = useT();
  const te = useTMaybe();
  const {
    control,
    getValues,
    setValue,
    trigger,
    watch,
    formState: { errors },
  } = form;
  const titleRef = useRef<TextInput>(null);
  // The field keeps its own text and only reports it. Writing every
  // keystroke back into it can drop a letter when somebody types faster
  // than the round trip.
  const [startTitle] = useState(() => getValues('title'));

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

  return (
    <View className="gap-5">
      <StepHeading title={t('createEvent.whatTitle')} />

      <Controller
        control={control}
        name="title"
        render={({ field: { onChange, onBlur } }) => (
          <Input
            ref={titleRef}
            label={t('createEvent.eventTitle')}
            placeholder={t('createEvent.titlePlaceholder')}
            defaultValue={startTitle}
            onChangeText={(v) => {
              onChange(v);
              // Red only for as long as it is still wrong.
              if (titleError) void trigger('title');
            }}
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
    </View>
  );
}
