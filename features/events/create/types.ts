import type { UseFormReturn } from 'react-hook-form';

import type { TranslationKey } from '@/i18n';
import type { EventInput } from '@/utils/validators';

/** Every step gets the whole form object. They each touch two or three
 *  fields, but `control`, `watch` and `setValue` are needed together and
 *  threading them individually was noisier than passing the handle. */
export type StepProps = {
  form: UseFormReturn<EventInput>;
};

export type StepId = 'what' | 'when' | 'where' | 'who' | 'review';

export type StepDef = {
  id: StepId;
  /** Short name, shown in the progress header. */
  name: TranslationKey;
  /** The previous step's button, so it says where it leads. */
  next: TranslationKey;
  /** Validated by `trigger()` before the step will let you continue. */
  fields: readonly (keyof EventInput)[];
};

/** The wizard, in order: one question per screen.
 *
 *  Only two things are truly needed, a title and a place, and the place
 *  starts as where you are. Everything that can be skipped (description,
 *  tags, a guest limit, pin style) sits folded away on the last screen
 *  instead of taking a step of its own. */
export const STEPS: readonly StepDef[] = [
  {
    id: 'what',
    name: 'createEvent.stepWhat',
    next: 'createEvent.stepWhat',
    fields: ['title', 'emoji'],
  },
  {
    id: 'when',
    name: 'createEvent.stepWhen',
    next: 'createEvent.nextWhen',
    fields: ['event_date', 'event_time'],
  },
  {
    id: 'where',
    name: 'createEvent.stepWhere',
    next: 'createEvent.nextWhere',
    fields: ['latitude', 'longitude', 'address'],
  },
  {
    id: 'who',
    name: 'createEvent.stepWho',
    next: 'createEvent.nextWho',
    fields: ['visibility'],
  },
  {
    id: 'review',
    name: 'createEvent.stepReview',
    next: 'createEvent.nextReview',
    fields: ['description', 'tags', 'max_participants', 'pin_color', 'pin_effect'],
  },
];

export function stepIndex(id: StepId): number {
  return STEPS.findIndex((s) => s.id === id);
}
