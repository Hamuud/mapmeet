import { useEffect, useState } from 'react';

import { friendshipsService } from '@/services/friendships.service';
import type { ProfileRef } from '@/types';

/** The viewer's friends, null until they arrive. Asks again each time
 *  `wanted` turns on, so somebody added a minute ago is there. */
export function useFriends(viewerId: string | null, wanted: boolean) {
  const [friends, setFriends] = useState<ProfileRef[] | null>(null);
  useEffect(() => {
    if (!wanted || !viewerId) return;
    let alive = true;
    friendshipsService
      .listFriends(viewerId)
      .then((rows) => alive && setFriends(rows.map((r) => r.other)))
      .catch(() => alive && setFriends((prev) => prev ?? []));
    return () => {
      alive = false;
    };
  }, [wanted, viewerId]);
  return friends;
}
