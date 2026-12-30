import { Redirect, Tabs } from 'expo-router';
import { useEffect, type ComponentProps } from 'react';

import { FloatingTabBar } from '@/components/ui/FloatingTabBar';
import type { IconName } from '@/components/ui/Icon';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { AuthWallSheet } from '@/features/auth/AuthWallSheet';
import { RestrictionDialog } from '@/features/moderation/RestrictionDialog';
import { useEventsBootstrap } from '@/features/events/useEventsBootstrap';
import { useCalendarSync } from '@/hooks/useCalendarSync';
import { useChatSync } from '@/hooks/useChatSync';
import { useNotifications } from '@/hooks/useNotifications';
import { useT } from '@/i18n';
import { usePresence } from '@/hooks/usePresence';
import { useAuthStore } from '@/store/auth.store';
import { useAuthWallStore } from '@/store/authWall.store';
import { useChatStore } from '@/store/chat.store';
import { useModerationStore } from '@/store/moderation.store';
import { useOverlayStore } from '@/store/overlay.store';
import { useSubscriptionStore } from '@/store/subscription.store';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const ICONS: Record<string, { icon: IconName; activeIcon: IconName }> = {
  map: { icon: 'map-outline', activeIcon: 'map' },
  events: { icon: 'calendar-outline', activeIcon: 'calendar' },
  chat: { icon: 'chatbubbles-outline', activeIcon: 'chatbubbles' },
  profile: { icon: 'person-outline', activeIcon: 'person' },
};

/** Connects the floating bar to the navigator. Emits the same events the
 *  stock bar does, so the guest wall's `tabPress` listeners below can
 *  still cancel a press. */
function TabsBar({ state, descriptors, navigation }: TabBarProps) {
  const sheetOpen = useOverlayStore((s) => s.openSheets > 0);
  return (
    <FloatingTabBar
      hidden={sheetOpen}
      activeIndex={state.index}
      items={state.routes.map((route) => {
        const options = descriptors[route.key]!.options;
        return {
          key: route.key,
          label: options.title ?? route.name,
          badge: options.tabBarBadge,
          ...(ICONS[route.name] ?? ICONS.map!),
        };
      })}
      onPress={(index) => {
        const route = state.routes[index]!;
        const event = navigation.emit({
          type: 'tabPress',
          target: route.key,
          canPreventDefault: true,
        });
        if (index !== state.index && !event.defaultPrevented) {
          navigation.navigate(route.name, route.params);
        }
      }}
      onLongPress={(index) => {
        navigation.emit({ type: 'tabLongPress', target: state.routes[index]!.key });
      }}
    />
  );
}

/** Four tabs: Map · Events · Chat · You. */
export default function TabsLayout() {
  const t = useT();
  const status = useAuthStore((s) => s.status);
  const session = useAuthStore((s) => s.session);
  const profile = useAuthStore((s) => s.profile);
  const unreadTotal = useChatStore((s) => s.unreadTotal);
  const showWall = useAuthWallStore((s) => s.show);

  useEventsBootstrap();
  useChatSync();
  useCalendarSync();
  useNotifications();
  usePresence();

  // Both effects below key on the viewer's id, not the session object,
  // the way every hook above already does. Keyed on the object they
  // re-ran on any new reference for the same person — the duplicate
  // SIGNED_IN the store now swallows, and every hourly token refresh
  // after that. "Once per authed session" has to mean once per account,
  // or the word does no work.
  const viewerId = session?.user.id ?? null;

  // Load the viewer's mute/ban standing so the restriction dialog can
  // explain a block without a round trip.
  const refreshModeration = useModerationStore((s) => s.refresh);
  useEffect(() => {
    if (viewerId) void refreshModeration();
  }, [viewerId, refreshModeration]);

  // Bind the store SDK to this account and reconcile the entitlement
  // with RevenueCat. Done on every authed launch on purpose: it is what
  // repairs a webhook that never arrived, and the person it repairs it
  // for is a paying customer who would otherwise have to write in.
  const bootstrapSubscription = useSubscriptionStore((s) => s.bootstrap);
  useEffect(() => {
    if (viewerId) void bootstrapSubscription(viewerId);
  }, [viewerId, bootstrapSubscription]);

  if (status !== 'ready') return <LoadingSpinner fullScreen />;
  // No redirect for guests: the map is browsable signed-out, and the
  // wall goes up on the actions that need an identity instead. The two
  // gates below still apply, and both already require a profile — so a
  // guest, who has none, falls through them untouched.
  // An account created through Google has a handle we invented for it.
  // Ask once, here rather than at the call site, so every route into the
  // app goes through it — including a deep link straight to a chat.
  // `profile === null` means it is still loading, not that it is
  // unfinished; redirecting then would flash the screen at everyone.
  if (profile && !profile.onboarding_complete) {
    return <Redirect href="/(auth)/welcome" />;
  }
  // Then: how old are they? Asked once, of everybody — accounts made
  // before this shipped have never been asked, and Google never asks.
  // Unlike the handle above, this one has no skip.
  if (profile && !profile.age_confirmed) {
    return <Redirect href="/(auth)/age" />;
  }

  return (
    <>
    <Tabs
      tabBar={(props) => <TabsBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen
        name="map"
        options={{ title: t('tabs.map') }}
      />
      <Tabs.Screen
        name="events"
        listeners={{
          tabPress: (e) => {
            if (!session) {
              e.preventDefault();
              showWall('events');
            }
          },
        }}
        options={{ title: t('tabs.events') }}
      />
      <Tabs.Screen
        name="chat"
        listeners={{
          tabPress: (e) => {
            if (!session) {
              e.preventDefault();
              showWall('chat');
            }
          },
        }}
        options={{
          title: t('tabs.chat'),
          // Unread count across every chat the viewer belongs to.
          tabBarBadge:
            unreadTotal > 0 ? (unreadTotal > 99 ? '99+' : unreadTotal) : undefined,
        }}
      />
      <Tabs.Screen
        name="profile"
        listeners={{
          tabPress: (e) => {
            if (!session) {
              e.preventDefault();
              showWall('profile');
            }
          },
        }}
        options={{ title: t('tabs.you') }}
      />
    </Tabs>

    {/* Explains a mute/ban whenever a restricted action is attempted. */}
    <RestrictionDialog />

    {/* And the guest equivalent: raised whenever somebody signed out
        reaches for something that needs an account. */}
    <AuthWallSheet />
    </>
  );
}
