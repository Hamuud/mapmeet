import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

/** iOS "Reduce Transparency". Glass turns solid when it is on. Always
 *  false elsewhere: the setting has no equivalent there. */
export function useReduceTransparency(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    let live = true;
    void AccessibilityInfo.isReduceTransparencyEnabled().then((on) => {
      if (live) setReduced(on);
    });
    const sub = AccessibilityInfo.addEventListener(
      'reduceTransparencyChanged',
      setReduced,
    );
    return () => {
      live = false;
      sub.remove();
    };
  }, []);
  return reduced;
}
