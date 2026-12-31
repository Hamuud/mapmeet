import { useEffect, useMemo, useState } from 'react';

import { fromDate, toDate } from '@/utils/dateParts';

/** Midnight at the start of today, replaced when the day changes. For
 *  screens left open overnight that say "Today" or "Tomorrow". */
export function useToday(): Date {
  const [day, setDay] = useState(() => fromDate('date', new Date()));
  useEffect(() => {
    // Setting the same day again doesn't re-render.
    const id = setInterval(() => setDay(fromDate('date', new Date())), 60_000);
    return () => clearInterval(id);
  }, []);
  return useMemo(() => toDate('date', day), [day]);
}
