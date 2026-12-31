import {
  useEffect,
  useRef,
  useState,
  type MutableRefObject,
  type RefObject,
} from 'react';
import { Controller } from 'react-hook-form';
import { Pressable, Text, View, type ScrollView } from 'react-native';

import { PinStyleField } from '@/components/events/PinStyleField';
import { TagsField } from '@/components/events/TagsField';
import { MapMarker } from '@/components/map/MapMarker';
import { Icon, type IconName } from '@/components/ui/Icon';
import { Input } from '@/components/ui/Input';
import { resolveColorValue } from '@/features/events/pinStyle';
import { useT, useTMaybe } from '@/i18n';
import { useModerationStore } from '@/store/moderation.store';
import { formatEventTime, formatEventWhen } from '@/utils/format';
import { canStylePin, canStylePinFreeform } from '@/utils/roles';
import type { ProfileRef } from '@/types';

import { friendlyDate } from './dates';
import { StepHeading } from './StepHeading';
import { stepIndex, type StepId, type StepProps } from './types';

type Props = StepProps & {
  invited: ProfileRef[];
  /** A tag typed but not added yet; see TagsField. */
  pendingTag: MutableRefObject<string>;
  /** The sheet's scroll area, so an extra opened near its bottom edge
   *  can be brought into view. */
  scrollRef: RefObject<ScrollView>;
  /** Jump back to the step that owns a row. */
  onJump: (step: number) => void;
};

/** Step 5 — the whole event read back before it goes live, and the
 *  extras nobody has to fill in.
 *
 *  The extras open one at a time in place, so the default view is just
 *  "is this right?" and the button. */
export function StepReview({ form, invited, pendingTag, scrollRef, onJump }: Props) {
  const t = useT();
  const te = useTMaybe();
  const role = useModerationStore((s) => s.role);
  const freeform = canStylePinFreeform(role);
  const {
    control,
    setValue,
    watch,
    formState: { errors },
  } = form;
  const [open, setOpen] = useState<string | null>(null);
  const toggle = (id: string) => setOpen((cur) => (cur === id ? null : id));

  const v = watch();
  const isPrivate = v.visibility === 'private';
  const jump = (id: StepId) => () => onJump(stepIndex(id));

  const names = invited.map((f) => `@${f.username}`).join(', ');
  const effect = v.pin_effect ?? 'none';
  const styled = !!v.pin_color || effect !== 'none';

  // The pin exactly as it will be: private events carry a lock, and a
  // chosen style shows. Drawn again beside the style controls, because
  // the one at the top has scrolled away by then.
  const pin = (
    <MapMarker
      emoji={v.emoji || '❓'}
      title={v.title.trim() || t('createEvent.untitled')}
      when={formatEventWhen(v.event_date, v.event_time)}
      isPrivate={isPrivate}
      pinColor={resolveColorValue(v.pin_color, freeform)}
      pinEffect={effect}
      pinGlyphs={v.pin_effect_emoji ?? null}
    />
  );

  return (
    <View className="gap-6">
      <StepHeading
        title={t('createEvent.reviewTitle')}
        hint={t('createEvent.reviewHint')}
      />

      <Pressable
        onPress={jump('what')}
        accessibilityRole="button"
        accessibilityLabel={t('createEvent.titleAndEmoji')}
        accessibilityHint={t('createEvent.change')}
        className="items-center gap-2 rounded-2xl bg-elevated-light py-4 active:opacity-60 dark:bg-elevated-dark"
      >
        <View style={{ maxWidth: 240 }} pointerEvents="none">
          {pin}
        </View>
        <Text className="text-[13px] text-ink2-light dark:text-ink2-dark">
          {t(isPrivate ? 'createEvent.pinPreviewPrivate' : 'createEvent.pinPreview')}
        </Text>
      </Pressable>

      <View className="overflow-hidden rounded-2xl bg-elevated-light dark:bg-elevated-dark">
        <Row
          emoji={v.emoji}
          label={t('createEvent.titleAndEmoji')}
          value={v.title.trim()}
          onPress={jump('what')}
        />
        <Row
          icon="calendar-outline"
          label={t('createEvent.stepWhen')}
          value={t('createEvent.startsAt', {
            date: friendlyDate(v.event_date, t),
            time: formatEventTime(v.event_time),
          })}
          onPress={jump('when')}
          divided
        />
        <Row
          icon="location-outline"
          label={t('createEvent.stepWhere')}
          value={v.address ?? t('createEvent.pointOnMap')}
          onPress={jump('where')}
          divided
        />
        <Row
          icon={isPrivate ? 'lock-closed-outline' : 'earth-outline'}
          label={t('createEvent.whoCanSee')}
          value={t(isPrivate ? 'createEvent.privateTitle' : 'createEvent.publicTitle')}
          onPress={jump('who')}
          divided
        />
        <Row
          icon="people-outline"
          label={t(names ? 'createEvent.invitedOnCreate' : 'createEvent.willInvite')}
          value={names || t('createEvent.nobodyYet')}
          onPress={jump('who')}
          divided
        />
      </View>

      <View className="gap-2.5">
        <Text className="text-[13px] font-semibold text-ink2-light dark:text-ink2-dark">
          {t('createEvent.extras')}
        </Text>
        <View className="overflow-hidden rounded-2xl bg-elevated-light dark:bg-elevated-dark">
          <Extra
            icon="document-text-outline"
            title={t('createEvent.description')}
            value={v.description?.trim() || null}
            open={open === 'description'}
            scrollRef={scrollRef}
            onToggle={() => toggle('description')}
          >
            <Controller
              control={control}
              name="description"
              render={({ field: { value, onChange, onBlur } }) => (
                <Input
                  placeholder={t('createEvent.descriptionPlaceholder')}
                  accessibilityLabel={t('createEvent.description')}
                  value={value ?? ''}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  autoFocus
                  multiline
                  maxLength={500}
                  error={te(errors.description?.message)}
                />
              )}
            />
          </Extra>

          {/* Tags are for being found, and nobody can find a private event. */}
          {isPrivate && v.tags.length === 0 ? null : (
            <Extra
              icon="pricetag-outline"
              title={t('tags.label')}
              value={v.tags.length > 0 ? v.tags.map((tag) => `#${tag}`).join(' ') : null}
              open={open === 'tags'}
              scrollRef={scrollRef}
              onToggle={() => toggle('tags')}
              divided
            >
              <TagsField
                value={v.tags}
                onChange={(next) => setValue('tags', next, { shouldValidate: true })}
                error={te(errors.tags?.message)}
                pendingRef={pendingTag}
                labelled={false}
              />
            </Extra>
          )}

          <Extra
            icon="people-outline"
            title={t('createEvent.guestLimit')}
            value={v.max_participants == null ? null : String(v.max_participants)}
            open={open === 'limit'}
            scrollRef={scrollRef}
            onToggle={() => toggle('limit')}
            divided
          >
            <Controller
              control={control}
              name="max_participants"
              render={({ field: { value, onChange } }) => (
                <Input
                  keyboardType="number-pad"
                  placeholder={t('createEvent.noLimit')}
                  accessibilityLabel={t('createEvent.guestLimit')}
                  helperText={t('createEvent.guestLimitHint')}
                  value={value == null ? '' : String(value)}
                  onChangeText={(raw) => {
                    const n = Number(raw.replace(/[^0-9]/g, ''));
                    onChange(Number.isFinite(n) && n > 0 ? n : null);
                  }}
                  autoFocus
                  error={te(errors.max_participants?.message)}
                />
              )}
            />
          </Extra>

          {/* Premium and staff; the database drops it from anyone else. */}
          {canStylePin(role) ? (
            <Extra
              icon="color-palette-outline"
              title={t('pinStyle.title')}
              value={styled ? t('createEvent.styleCustom') : null}
              open={open === 'style'}
              scrollRef={scrollRef}
              onToggle={() => toggle('style')}
              divided
            >
              <View className="gap-5">
                <View className="items-center">
                  <View style={{ maxWidth: 240 }}>{pin}</View>
                </View>
                <PinStyleField
                  color={v.pin_color}
                  effect={effect}
                  glyphs={v.pin_effect_emoji ?? null}
                  freeform={freeform}
                  onColorChange={(x) => setValue('pin_color', x, { shouldDirty: true })}
                  onEffectChange={(x) => setValue('pin_effect', x, { shouldDirty: true })}
                  onGlyphsChange={(x) =>
                    setValue('pin_effect_emoji', x, { shouldDirty: true })
                  }
                />
              </View>
            </Extra>
          ) : null}
        </View>
      </View>
    </View>
  );
}

/** One answer, and the way back to the question. */
function Row({
  icon,
  emoji,
  label,
  value,
  onPress,
  divided,
}: {
  icon?: IconName;
  emoji?: string;
  label: string;
  value: string;
  onPress: () => void;
  divided?: boolean;
}) {
  const t = useT();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
      accessibilityHint={t('createEvent.change')}
      className={[
        'min-h-[60px] flex-row items-center gap-3 px-4 py-2.5 active:opacity-60',
        divided ? 'border-t border-border-light dark:border-border-dark' : '',
      ].join(' ')}
    >
      <View className="w-6 items-center">
        {emoji ? (
          <Text style={{ fontSize: 20 }}>{emoji}</Text>
        ) : (
          <Icon name={icon ?? 'ellipse-outline'} size={20} tone="muted" />
        )}
      </View>
      <View className="flex-1">
        <Text className="text-[12px] text-ink2-light dark:text-ink2-dark">{label}</Text>
        <Text
          className="text-[15px] font-semibold text-text-light dark:text-text-dark"
          numberOfLines={2}
        >
          {value}
        </Text>
      </View>
      <Text className="text-[13px] font-semibold text-brand-500 dark:text-brand-300">
        {t('createEvent.change')}
      </Text>
    </Pressable>
  );
}

// In React Native's ScrollView, but missing from its types.
type WithInnerRef = { getInnerViewRef?: () => View | null };

/** An optional field, folded to one line until it is wanted. */
function Extra({
  icon,
  title,
  value,
  open,
  scrollRef,
  onToggle,
  divided,
  children,
}: {
  icon: IconName;
  title: string;
  /** What has been filled in, or null. */
  value: string | null;
  open: boolean;
  scrollRef: RefObject<ScrollView>;
  onToggle: () => void;
  divided?: boolean;
  children: React.ReactNode;
}) {
  const t = useT();
  const boxRef = useRef<View>(null);

  // Opened at the bottom of the screen, it used to unfold out of sight.
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      const area = scrollRef.current as unknown as WithInnerRef | null;
      const inner = area?.getInnerViewRef?.();
      if (!inner) return;
      boxRef.current?.measureLayout(
        inner,
        (_x, y) =>
          scrollRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: true }),
        () => {},
      );
    }, 80);
    return () => clearTimeout(timer);
  }, [open, scrollRef]);

  return (
    <View
      ref={boxRef}
      collapsable={false}
      className={divided ? 'border-t border-border-light dark:border-border-dark' : ''}
    >
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        className="min-h-[52px] flex-row items-center gap-3 px-4 py-2.5 active:opacity-60"
      >
        <View className="w-6 items-center">
          <Icon name={icon} size={20} tone="muted" />
        </View>
        <View className="flex-1">
          <Text className="text-[15px] text-text-light dark:text-text-dark">{title}</Text>
          {value && !open ? (
            <Text
              className="text-[13px] text-ink2-light dark:text-ink2-dark"
              numberOfLines={1}
            >
              {value}
            </Text>
          ) : null}
        </View>
        {open ? (
          <Icon name="chevron-up" size={18} tone="muted" />
        ) : (
          <Text className="text-[13px] font-semibold text-brand-500 dark:text-brand-300">
            {t(value ? 'createEvent.change' : 'createEvent.add')}
          </Text>
        )}
      </Pressable>
      {open ? <View className="px-4 pb-4">{children}</View> : null}
    </View>
  );
}
