import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { authService } from '@/services/auth.service';
import { useAuthLinkStore } from '@/store/authLink.store';
import { useAuthStore } from '@/store/auth.store';
import { parseAuthLink } from './authLink';

/** The address the website was opened at, before anything rewrites it. */
const webHashAtLaunch =
  Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.hash : '';

/** Codes being traded, or already traded. iOS can deliver one link twice
 *  on a cold start — as the initial URL and again as an event — and a
 *  code only works once, so the second attempt would report a failure
 *  over a sign-in that had just succeeded. */
const handled = new Set<string>();

/** Resolves once the stored session has been read, so "is somebody
 *  signed in?" has an answer even when the link is what opened the app. */
function sessionIsKnown(): Promise<void> {
  if (useAuthStore.getState().status === 'ready') return Promise.resolve();
  return new Promise((resolve) => {
    const stop = useAuthStore.subscribe((s) => {
      if (s.status !== 'ready') return;
      stop();
      resolve();
    });
  });
}

async function openAuthLink(url: string | null) {
  const link = parseAuthLink(url);
  if (!link) return;
  const { set } = useAuthLinkStore.getState();

  if (link.kind === 'error') {
    await sessionIsKnown();
    // Tapping the button a second time lands here: the link is spent
    // because it already worked. Being signed in is the whole answer.
    if (!link.recovery && useAuthStore.getState().session) {
      set('idle');
      router.replace('/(tabs)/map');
      return;
    }
    set('expired', link.recovery);
    return;
  }

  const secret = link.kind === 'code' ? link.code : link.tokenHash;
  if (handled.has(secret)) return;
  handled.add(secret);
  const { recovery } = link;
  set('working', recovery);

  try {
    if (link.kind === 'token') {
      // Already in: leave the account alone rather than swap it for
      // whichever one the link belongs to.
      await sessionIsKnown();
      if (!useAuthStore.getState().session) {
        await useAuthStore
          .getState()
          .setSession(await authService.confirmWithTokenHash(link.tokenHash, link.type));
      } else if (recovery) {
        // The form would change the password of whoever is signed in,
        // which may not be whose link this is. That screen explains.
        set('expired', true);
        router.replace('/reset');
        return;
      }
    } else {
      await useAuthStore
        .getState()
        .setSession(await authService.exchangeLinkCode(link.code));
    }
    set('idle', recovery);
    if (!recovery) router.replace('/(tabs)/map');
    // A recovery button already points at the new-password screen.
    else if (link.kind === 'token') router.replace('/reset');
  } catch (e) {
    handled.delete(secret);
    await sessionIsKnown();
    if (!recovery && useAuthStore.getState().session) {
      set('idle');
      router.replace('/(tabs)/map');
      return;
    }
    if (link.kind === 'code') {
      // Supabase only issues a code after accepting the link, so the
      // email IS confirmed even though the code is no use here — most
      // often because a different phone or a fresh install opened it.
      set(recovery ? 'expired' : 'confirmed', recovery);
      return;
    }
    const expired = authService.isExpiredLink(e);
    set(expired ? 'expired' : 'failed', recovery && expired);
    router.replace(recovery && expired ? '/reset' : '/(auth)/login');
  }
}

/** Turns the links in our emails into a session.
 *
 *  On the phone this does all of it. On the web supabase-js reads the
 *  `?code=` itself, and all that is left is noticing a link that failed. */
export function useDeepLinkSession() {
  // Decided during the first render, not in the effect: the sign-in
  // screen is what the link points at, and one frame of it would ask
  // somebody to sign in who is about to be signed in.
  const [launchUrl] = useState(() => {
    if (Platform.OS === 'web') return null;
    const url = Linking.getLinkingURL();
    const link = parseAuthLink(url);
    if (link && link.kind !== 'error') {
      useAuthLinkStore.setState({
        status: 'working',
        recovery: link.recovery,
      });
    }
    return url;
  });

  useEffect(() => {
    if (Platform.OS === 'web') {
      const path = window.location.pathname.endsWith('/reset') ? 'reset' : 'login';
      if (parseAuthLink(`web://${path}${webHashAtLaunch}`)?.kind === 'error') {
        useAuthLinkStore.getState().set('expired', path === 'reset');
      }
      return;
    }
    void openAuthLink(launchUrl);
    const sub = Linking.addEventListener('url', ({ url }) => void openAuthLink(url));
    return () => sub.remove();
  }, [launchUrl]);
}
