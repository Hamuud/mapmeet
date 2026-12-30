import { useState } from 'react';
import { Controller } from 'react-hook-form';
import { Pressable, Text, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { DateTimeField } from '@/components/ui/DateTimeField';
import { currentBcp47, useT, useTMaybe } from '@/i18n';
import { formatEventTime } from '@/utils/format';
import { isEventPast } from '@/utils/eventTime';

import { useModerationStore } from '@/store/moderation.store';
import { canRepeatEvents } from '@/utils/roles';
import { REPEAT_OPTIONS, type RepeatOption } from '@/utils/validators';

import { StepHeading } from './StepHeading';
import { friendlyDate, isoDate } from './dates';
import type { StepProps } from './types';

const REPEAT_LABEL: Record<
  RepeatOption,
  | 'createEvent.repeatNone'
  | 'createEvent.repeatWeekly'
  | 'createEvent.repeatFortnightly'
  | 'createEvent.repeatMonthly'
> = {
  none: 'createEvent.repeatNone',
  weekly: 'createEvent.repeatWeekly',
  fortnightly: 'createEvent.repeatFortnightly',
  monthly: 'createEvent.repeatMonthly',
};

/** Days from now to the next Saturday, never today or tomorrow: those
 *  have buttons of their own. */
function daysToSaturday(): number {
  const n = (6 - new Date().getDay() + 7) % 7;
  return n < 2 ? n + 7 : n;
}

/** Step 2 — when it starts. Three likely days, the two pickers, and the
 *  answer read back in words. */
export function StepWhen({ form }: StepProps) {
  const t = useT();
  const te = useTMaybe();
  const role = useModerationStore((st) => st.role);
  const canRepeat = canRepeatEvents(role);
  const [repeatOpen, setRepeatOpen] = useState(false);
  const {
    control,
    setValue,
    watch,
    formState: { errors },
  } = form;

  const date = watch('event_date');
  const time = watch('event_time');
  const isPast = isEventPast({ event_date: date, event_time: time });

  const saturday = daysToSaturday();
  const quickDates: { label: string; value: string }[] = [
    { label: t('createEvent.today'), value: isoDate(0) },
    { label: t('createEvent.tomorrow'), value: isoDate(1) },
    {
      label: new Date(Date.now() + saturday * 86_400_000).toLocaleDateString(
        currentBcp47(),
        { weekday: 'short', day: 'numeric', month: 'short' },
      ),
      value: isoDate(saturday),
    },
  ];

  return (
    <View className="gap-5">
      <StepHeading title={t('createEvent.whenTitle')} />

      <View className="flex-row gap-2">
        {quickDates.map((q) => {
          const active = date === q.value;
          return (
            <Pressable
              key={q.value}
              onPress={() => setValue('event_date', q.value, { shouldValidate: true })}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              className={[
                'h-11 flex-1 items-center justify-center rounded-full border px-2',
                active
                  ? 'border-brand-500 bg-brand-500/10 dark:border-brand-300 dark:bg-brand-300/20'
                  : 'border-transparent bg-elevated-light dark:bg-elevated-dark',
              ].join(' ')}
            >
              <Text
                numberOfLines={1}
                className={[
                  'text-[15px] font-semibold',
                  active
                    ? 'text-brand-500 dark:text-brand-300'
                    : 'text-text-light dark:text-text-dark',
                ].join(' ')}
              >
                {q.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View className="flex-row gap-3">
        <View className="flex-1">
          <Controller
            control={control}
            name="event_date"
            render={({ field: { value, onChange } }) => (
              <DateTimeField
                mode="date"
                min={isoDate(0)}
                label={t('createEvent.dateOther')}
                value={value}
                onChange={onChange}
                error={te(errors.event_date?.message)}
              />
            )}
          />
        </View>
        <View className="flex-1">
          <Controller
            control={control}
            name="event_time"
            render={({ field: { value, onChange } }) => (
              <DateTimeField
                mode="time"
                label={t('createEvent.startTime')}
                value={value}
                onChange={onChange}
                error={te(errors.event_time?.message)}
              />
            )}
          />
        </View>
      </View>

      <View
        accessibilityLiveRegion="polite"
        className={[
          'flex-row items-center gap-3 rounded-2xl border p-4',
          isPast
            ? 'border-danger-light bg-danger-light/10 dark:border-danger-dark dark:bg-danger-dark/15'
            : 'border-transparent bg-elevated-light dark:bg-elevated-dark',
        ].join(' ')}
      >
        <Icon
          name={isPast ? 'alert-circle' : 'checkmark-circle'}
          size={22}
          tone={isPast ? 'danger' : 'success'}
        />
        <View className="flex-1 gap-0.5">
          <Text className="text-[15px] font-semibold text-text-light dark:text-text-dark">
            {t('createEvent.startsAt', {
              date: friendlyDate(date, t),
              time: formatEventTime(time),
            })}
          </Text>
          {isPast ? (
            <Text className="text-[13px] leading-[18px] text-danger-light dark:text-danger-dark">
              {t('createEvent.pastBlocked')}
            </Text>
          ) : null}
        </View>
      </View>

      {/* Repeat — premium only; set_event_repeat re-checks on the server.
          Lives here because "every Wednesday" is part of "when?". */}
      {canRepeat ? (
        <Controller
          control={control}
          name="repeat"
          render={({ field: { value, onChange } }) => (
            <View className="gap-3">
              {/* Nearly every event happens once, so this is one quiet
                  line and not four more things to read. */}
              <Pressable
                onPress={() => setRepeatOpen((o) => !o)}
                accessibilityRole="button"
                accessibilityState={{ expanded: repeatOpen }}
                className="min-h-[52px] flex-row items-center gap-3 rounded-2xl bg-elevated-light px-4 active:opacity-70 dark:bg-elevated-dark"
              >
                <Icon name="repeat" size={20} tone="muted" />
                <Text className="flex-1 text-[15px] text-text-light dark:text-text-dark">
                  {t(REPEAT_LABEL[value])}
                </Text>
                {repeatOpen ? (
                  <Icon name="chevron-up" size={18} tone="muted" />
                ) : (
                  <Text className="text-[13px] font-semibold text-brand-500 dark:text-brand-300">
                    {t('createEvent.change')}
                  </Text>
                )}
              </Pressable>
              {repeatOpen ? (
                <View className="flex-row flex-wrap gap-2">
                  {REPEAT_OPTIONS.map((opt) => {
                    const on = value === opt;
                    return (
                      <Pressable
                        key={opt}
                        onPress={() => onChange(opt)}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: on }}
                        className={[
                          'h-9 justify-center rounded-full border px-3.5',
                          on
                            ? 'border-brand-500 bg-brand-500/10 dark:border-brand-300 dark:bg-brand-300/20'
                            : 'border-transparent bg-elevated-light dark:bg-elevated-dark',
                        ].join(' ')}
                      >
                        <Text
                          className={[
                            'text-[13px] font-semibold',
                            on
                              ? 'text-brand-500 dark:text-brand-300'
                              : 'text-text-light dark:text-text-dark',
                          ].join(' ')}
                        >
                          {t(REPEAT_LABEL[opt])}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
              {value !== 'none' ? (
                <Text className="text-[13px] leading-[18px] text-muted-light dark:text-muted-dark">
                  {t('createEvent.repeatHint')}
                </Text>
              ) : null}
            </View>
          )}
        />
      ) : null}
    </View>
  );
}
