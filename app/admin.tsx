import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { currentBcp47, useT, type TranslationKey } from '@/i18n';
import { fixed } from '@/theme/palette';
import { ScreenColumn } from '@/components/ui/ScreenColumn';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { IconButton } from '@/components/ui/IconButton';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Icon } from '@/components/ui/Icon';
import { TextField } from '@/components/ui/TextField';
import { Avatar } from '@/components/ui/Avatar';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Chip as FilterChip } from '@/components/ui/Chip';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { useToast } from '@/components/ui/Toast';
import {
  ASSIGNABLE_ROLES,
  type AssignableRole,
  ROLE_LABEL,
  MUTE_OPTIONS,
  reasonLabelKey,
  reportsService,
  type AdminReport,
  type ReportStatus,
  type StaffMember,
} from '@/services/reports.service';
import { formatRelativeTime } from '@/utils/format';
import { goBack } from '@/utils/nav';

type Filter = ReportStatus | 'all';
const FILTERS: { key: Filter; labelKey: TranslationKey }[] = [
  { key: 'open', labelKey: 'admin.tabOpen' },
  { key: 'resolved', labelKey: 'admin.tabResolved' },
  { key: 'dismissed', labelKey: 'admin.tabDismissed' },
  { key: 'all', labelKey: 'filter.all' },
];
type Tab = 'reports' | 'roles';

/** Complaints & reports — the moderation queue. Admin-only: the screen
 *  gates on my_moderation_state().isAdmin, and every RPC it calls
 *  re-checks is_admin() server-side, so this is UI convenience, not the
 *  security boundary. */
export default function AdminScreen() {
  const t = useT();
  // Reason codes come back from the DB; unknown ones (newer build) fall
  // through as the raw code rather than rendering blank.
  const tReason = (code: string) => {
    const key = reasonLabelKey(code);
    return key ? t(key) : code;
  };
  const toast = useToast();
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [tab, setTab] = useState<Tab>('reports');
  const [filter, setFilter] = useState<Filter>('open');
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [target, setTarget] = useState<AdminReport | null>(null);
  const [confirmBan, setConfirmBan] = useState<AdminReport | null>(null);
  const [confirmDeleteEvent, setConfirmDeleteEvent] = useState<AdminReport | null>(
    null,
  );
  /** Which tag is mid-flight, so only that chip shows a spinner. */
  const [removingTag, setRemovingTag] = useState<string | null>(null);

  useEffect(() => {
    reportsService
      .myState()
      .then((s) => {
        setIsAdmin(s.isAdmin);
        setIsOwner(s.isOwner);
      })
      .catch(() => setIsAdmin(false));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setReports(await reportsService.list(filter));
    } catch (e) {
      toast.show(e instanceof Error ? e.message : t('admin.loadFailed'), 'error');
    } finally {
      setLoading(false);
    }
  }, [filter, toast]);

  useEffect(() => {
    if (isAdmin) void load();
  }, [isAdmin, load]);

  const act = useCallback(
    async (fn: () => Promise<void>, okMessage: string) => {
      try {
        await fn();
        setTarget(null);
        toast.show(okMessage, 'success');
        await load();
      } catch (e) {
        toast.show(e instanceof Error ? e.message : t('admin.actionFailed'), 'error');
      }
    },
    [load, toast],
  );

  /** Take the reported event down.
   *
   *  Not routed through `act` for one reason: how many complaints this
   *  closed is only known once the RPC answers, and `act` takes its
   *  success message up front. Three people reporting the same event is
   *  the normal case and "3 reports resolved" is the part a moderator
   *  wants to read. */
  const deleteEvent = useCallback(
    async (report: AdminReport) => {
      if (!report.target_id) return;
      try {
        const closed = await reportsService.deleteEvent(report.target_id, report.id);
        setTarget(null);
        toast.show(t('admin.eventDeleted', { count: closed }), 'success');
        await load();
      } catch (e) {
        toast.show(e instanceof Error ? e.message : t('admin.actionFailed'), 'error');
      }
    },
    [load, toast],
  );

  /** Strip one tag off the reported event.
   *
   *  Deliberately NOT routed through `act`: that closes the sheet and
   *  re-fetches the whole queue, and a report with three bad tags on it
   *  would mean reopening the sheet twice. This repaints from the tags
   *  the RPC returns — which is also the only honest source, since the
   *  server substitutes 'general' when the last one goes. */
  const removeTag = useCallback(
    async (report: AdminReport, tag: string) => {
      if (!report.target_id) return;
      setRemovingTag(tag);
      try {
        const left = await reportsService.removeEventTags(
          report.target_id,
          [tag],
          report.id,
        );
        setTarget((cur) =>
          cur && cur.id === report.id ? { ...cur, target_event_tags: left } : cur,
        );
        // Every open report about the same event shows the same tags.
        setReports((rs) =>
          rs.map((r) =>
            r.target_type === 'event' && r.target_id === report.target_id
              ? { ...r, target_event_tags: left }
              : r,
          ),
        );
        toast.show(t('admin.tagRemoved', { tag }), 'success');
      } catch (e) {
        toast.show(e instanceof Error ? e.message : t('admin.actionFailed'), 'error');
      } finally {
        setRemovingTag(null);
      }
    },
    [toast],
  );

  if (isAdmin === false) {
    return (
      <SafeAreaView className="flex-1 bg-surface-light dark:bg-surface-dark">
        <EmptyState
          emoji="🔒"
          title={t('admin.adminsOnly')}
          description={t('admin.adminsOnlyHint')}
          actionLabel={t('user.goBack')}
          onAction={() => goBack('/settings')}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-surface-light dark:bg-surface-dark" edges={['top']}>
      <ScreenColumn>
        <ScreenHeader
          title={t('admin.title')}
          onBack={() => goBack('/settings')}
          trailing={
            <IconButton
              icon="refresh"
              onPress={() => void load()}
              accessibilityLabel={t('admin.refresh')}
            />
          }
        />

        {/* Reports / Roles. Any staff member sees the tab: admins need it
            to grant premium. What the panel offers inside is what differs
            — staff tiers stay owner-only, and assign_role re-checks. */}
        {isAdmin ? (
          <View className="px-5 py-3">
            <SegmentedControl
              value={tab}
              onChange={setTab}
              options={[
                { value: 'reports', label: 'Reports', count: reports.length },
                { value: 'roles', label: 'Roles' },
              ]}
            />
          </View>
        ) : null}

        {tab === 'roles' && isAdmin ? <RolesPanel isOwner={!!isOwner} /> : null}

        {/* Status filter */}
        {tab === 'reports' ? (
        <View className="px-5 pb-2">
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View className="flex-row gap-2">
              {FILTERS.map((f) => (
                <FilterChip
                  key={f.key}
                  label={t(f.labelKey)}
                  selected={filter === f.key}
                  onPress={() => setFilter(f.key)}
                />
              ))}
            </View>
          </ScrollView>
        </View>
        ) : null}

        {tab === 'reports' ? (
        <FlatList
          data={reports}
          keyExtractor={(r) => r.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: 16, gap: 10, flexGrow: 1 }}
          ListEmptyComponent={
            loading ? null : (
              <EmptyState
                emoji="✅"
                title={t('admin.nothingToReview')}
                description={
                  filter === 'open'
                    ? t('admin.noOpen')
                    : t('admin.noneInBucket')
                }
              />
            )
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => setTarget(item)}
              className="gap-2 rounded-2xl bg-panel-light p-4 active:opacity-80 dark:bg-panel-dark"
            >
              <View className="flex-row items-center gap-2.5">
                {item.target_user_id ? (
                  <Avatar
                    name={item.target_display_name ?? '?'}
                    uri={item.target_avatar_url}
                    size="sm"
                  />
                ) : (
                  <View className="h-9 w-9 items-center justify-center rounded-full bg-elevated-light dark:bg-elevated-dark">
                    <Icon name="pricetag-outline" size={15} tone="muted" />
                  </View>
                )}
                <View className="flex-1">
                  <Text
                    className="text-sm font-bold text-text-light dark:text-text-dark"
                    numberOfLines={1}
                  >
                    {item.target_display_name ?? item.target_text ?? t('admin.unknownTarget')}
                  </Text>
                  <Text className="text-[11px] text-muted-light dark:text-muted-dark" numberOfLines={1}>
                    {item.target_type}
                    {item.target_username ? ` · @${item.target_username}` : ''} · by @
                    {item.reporter_username} · {formatRelativeTime(item.created_at)}
                  </Text>
                </View>
                {item.status !== 'open' ? (
                  <View className="rounded-full bg-elevated-light px-2 py-0.5 dark:bg-elevated-dark">
                    <Text className="text-[11px] font-semibold text-muted-light dark:text-muted-dark">
                      {item.status}
                    </Text>
                  </View>
                ) : null}
              </View>

              <View className="flex-row flex-wrap gap-1">
                {item.reasons.map((r) => (
                  <View key={r} className="rounded-full bg-danger-light/10 dark:bg-danger-dark/15 px-2 py-0.5">
                    <Text className="text-[11px] font-semibold text-danger-light dark:text-danger-dark">
                      {tReason(r)}
                    </Text>
                  </View>
                ))}
              </View>

              {item.details ? (
                <Text
                  className="text-[13px] leading-snug text-ink2-light dark:text-ink2-dark"
                  numberOfLines={3}
                >
                  {item.details}
                </Text>
              ) : null}

              <StatusStrip report={item} />
            </Pressable>
          )}
        />
        ) : null}
      </ScreenColumn>

      {/* Action sheet */}
      <BottomSheet open={!!target} onClose={() => setTarget(null)} heightPct={0.9} autoHeight>
        {target ? (
          <View className="gap-3 pb-2">
            <View className="gap-0.5">
              <Text className="text-lg font-bold text-text-light dark:text-text-dark">
                {target.target_display_name ?? target.target_text ?? t('admin.report')}
              </Text>
              <Text className="text-xs text-muted-light dark:text-muted-dark">
                Reported by @{target.reporter_username} ·{' '}
                {target.reasons.map(tReason).join(', ')}
              </Text>
            </View>

            <StatusStrip report={target} />

            {/* Report outcome */}
            <Text className="mt-1 text-[13px] font-semibold text-muted-light dark:text-muted-dark">
              {t('admin.report')}
            </Text>
            <View className="flex-row gap-2">
              <View className="flex-1">
                <PrimaryButton
                  label={t('admin.dismissFalse')}
                  variant="secondary"
                  onPress={() =>
                    void act(
                      () => reportsService.resolve(target.id, 'dismissed'),
                      t('admin.dismissed'),
                    )
                  }
                  fullWidth
                />
              </View>
              <View className="flex-1">
                <PrimaryButton
                  label={t('admin.markResolved')}
                  variant="secondary"
                  onPress={() =>
                    void act(
                      () => reportsService.resolve(target.id, 'resolved'),
                      t('admin.resolved'),
                    )
                  }
                  fullWidth
                />
              </View>
            </View>

            {target.target_type === 'review' && target.target_id ? (
              <PrimaryButton
                label={t('admin.deleteReview')}
                variant="destructive-outline"
                leftIcon={<Icon name="trash-outline" size={14} tone="danger" />}
                onPress={() =>
                  void act(
                    () => reportsService.deleteReview(target.target_id!),
                    t('admin.reviewDeleted'),
                  )
                }
                fullWidth
              />
            ) : null}

            {/* Act on the content, not the account. A complaint about a
                hashtag is usually answered by taking the hashtag off —
                muting the host for it is the wrong size of hammer, and
                until now it was the only one in the queue. */}
            {target.target_type === 'event' &&
            target.target_id &&
            target.target_event_tags ? (
              <>
                <Text className="mt-1 text-[13px] font-semibold text-muted-light dark:text-muted-dark">
                  {t('admin.eventTags')}
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {target.target_event_tags.map((tag) => (
                    <Pressable
                      key={tag}
                      disabled={removingTag !== null}
                      onPress={() => void removeTag(target, tag)}
                      accessibilityRole="button"
                      accessibilityLabel={t('admin.removeTag', { tag })}
                      className="flex-row items-center gap-1.5 rounded-xl border border-danger-light dark:border-danger-dark bg-panel-light px-3 py-2 active:opacity-70 dark:bg-panel-dark"
                    >
                      <Text className="text-[13px] font-semibold text-text-light dark:text-text-dark">
                        #{tag}
                      </Text>
                      {removingTag === tag ? (
                        <ActivityIndicator size="small" color={fixed.danger} />
                      ) : (
                        <Icon name="close-circle" size={14} tone="danger" />
                      )}
                    </Pressable>
                  ))}
                </View>
                <Text className="text-[11px] leading-snug text-muted-light dark:text-muted-dark">
                  {t('admin.tagsHint')}
                </Text>

                {/* The bigger hammer for the same target: when the event
                    itself is the problem rather than one word on it. */}
                <PrimaryButton
                  label={t('admin.deleteEvent')}
                  variant="destructive-outline"
                  leftIcon={<Icon name="trash-outline" size={14} tone="danger" />}
                  onPress={() => setConfirmDeleteEvent(target)}
                  fullWidth
                />
              </>
            ) : null}

            {target.target_user_id ? (
              <>
                <Text className="mt-1 text-[13px] font-semibold text-muted-light dark:text-muted-dark">
                  {t('admin.actOnAccount')}
                </Text>
                <PrimaryButton
                  label={t('admin.issueWarning')}
                  variant="secondary"
                  leftIcon={<Icon name="alert-circle-outline" size={14} tone="brand" />}
                  onPress={() =>
                    void act(
                      () =>
                        reportsService.moderate({
                          userId: target.target_user_id!,
                          action: 'warn',
                          reportId: target.id,
                        }),
                      t('admin.warningIssued'),
                    )
                  }
                  fullWidth
                />

                <Text className="text-[13px] font-semibold text-muted-light dark:text-muted-dark">
                  {t('admin.mute')}
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {MUTE_OPTIONS.map((m) => (
                    <Pressable
                      key={m.minutes}
                      onPress={() =>
                        void act(
                          () =>
                            reportsService.moderate({
                              userId: target.target_user_id!,
                              action: 'mute',
                              minutes: m.minutes,
                              reportId: target.id,
                            }),
                          t('admin.mutedFor', { label: t(m.labelKey) }),
                        )
                      }
                      className="rounded-xl bg-elevated-light px-4 py-2 active:opacity-70 dark:bg-elevated-dark"
                    >
                      <Text className="text-[13px] font-semibold text-text-light dark:text-text-dark">
                        {t(m.labelKey)}
                      </Text>
                    </Pressable>
                  ))}
                  {target.target_muted_until ? (
                    <Pressable
                      onPress={() =>
                        void act(
                          () =>
                            reportsService.moderate({
                              userId: target.target_user_id!,
                              action: 'unmute',
                              reportId: target.id,
                            }),
                          t('admin.muteLifted'),
                        )
                      }
                      className="rounded-xl border border-brand-500 px-4 py-2 active:opacity-70"
                    >
                      <Text className="text-[13px] font-semibold text-brand-500 dark:text-brand-300">
                        {t('admin.unmute')}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>

                {target.target_banned ? (
                  <PrimaryButton
                    label={t('admin.liftBan')}
                    variant="secondary"
                    onPress={() =>
                      void act(
                        () =>
                          reportsService.moderate({
                            userId: target.target_user_id!,
                            action: 'unban',
                            reportId: target.id,
                          }),
                        t('admin.banLifted'),
                      )
                    }
                    fullWidth
                  />
                ) : (
                  <PrimaryButton
                    label={t('admin.banPermanently')}
                    variant="destructive"
                    onPress={() => setConfirmBan(target)}
                    fullWidth
                  />
                )}
              </>
            ) : null}
          </View>
        ) : null}
      </BottomSheet>

      <ConfirmationDialog
        open={!!confirmBan}
        title={t('admin.banTitle', { name: confirmBan?.target_display_name ?? t('admin.thisUser') })}
        message={t('admin.banMessage')}
        confirmLabel={t('admin.banConfirm')}
        destructive
        onConfirm={() => {
          const r = confirmBan;
          setConfirmBan(null);
          if (r?.target_user_id) {
            void act(
              () =>
                reportsService.moderate({
                  userId: r.target_user_id!,
                  action: 'ban',
                  reportId: r.id,
                }),
              t('admin.banned'),
            );
          }
        }}
        onCancel={() => setConfirmBan(null)}
      />

      {/* Confirmed, not one tap: the row is gone for good and everyone
          who joined gets told it was cancelled. */}
      <ConfirmationDialog
        open={!!confirmDeleteEvent}
        title={t('admin.deleteEventTitle', {
          title: confirmDeleteEvent?.target_text ?? t('admin.thisEvent'),
        })}
        message={t('admin.deleteEventMessage')}
        confirmLabel={t('common.delete')}
        destructive
        onConfirm={() => {
          const r = confirmDeleteEvent;
          setConfirmDeleteEvent(null);
          if (r?.target_id) void deleteEvent(r);
        }}
        onCancel={() => setConfirmDeleteEvent(null)}
      />
    </SafeAreaView>
  );
}

/** Grant a role by username, and see who holds what.
 *
 *  Two audiences: the owner, who can hand out the staff tiers, and
 *  admins, who can only move people in and out of premium. The list is
 *  filtered to match, but the split is enforced in assign_role — this is
 *  presentation, not permission. */
function RolesPanel({ isOwner }: { isOwner: boolean }) {
  const t = useT();
  const toast = useToast();
  const options = ASSIGNABLE_ROLES.filter((r) => isOwner || !r.ownerOnly);
  const [username, setUsername] = useState('');
  const [role, setRole] = useState<AssignableRole>(
    isOwner ? 'support' : 'premium',
  );
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [busy, setBusy] = useState(false);

  const loadStaff = useCallback(async () => {
    try {
      setStaff(await reportsService.listStaff());
    } catch {
      /* non-fatal */
    }
  }, []);

  useEffect(() => {
    void loadStaff();
  }, [loadStaff]);

  const roleLabel =
    options.find((r) => r.key === role)?.labelKey ?? 'role.premium';

  const handleAssign = async () => {
    const handle = username.trim().replace(/^@/, '');
    if (!handle || busy) return;
    setBusy(true);
    try {
      await reportsService.assignRole(handle, role);
      toast.show(
        role === 'user'
          ? t('admin.roleRemoved', { handle })
          : t('admin.roleGranted', { handle, role: t(roleLabel) }),
        'success',
      );
      setUsername('');
      await loadStaff();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : t('admin.roleFailed'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }} showsVerticalScrollIndicator={false}>
      <View className="gap-2">
        <Text className="text-[13px] font-semibold text-muted-light dark:text-muted-dark">
          {t('admin.assignRole')}
        </Text>
        <View className="h-12 justify-center rounded-2xl bg-elevated-light px-4 dark:bg-elevated-dark">
          <TextField
            value={username}
            onChangeText={setUsername}
            placeholder={t('admin.usernamePlaceholder')}
            autoCapitalize="none"
            autoCorrect={false}
            className="text-[15px] text-text-light outline-none dark:text-text-dark"
          />
        </View>

        <View className="gap-2">
          {options.map((r) => {
            const on = role === r.key;
            return (
              <Pressable
                key={r.key}
                onPress={() => setRole(r.key)}
                className={[
                  'flex-row items-center gap-3 rounded-2xl border px-4 py-3',
                  on
                    ? 'border-brand-500 bg-brand-500/10 dark:border-brand-300 dark:bg-brand-300/20'
                    : 'border-transparent bg-panel-light dark:bg-panel-dark',
                ].join(' ')}
              >
                <View
                  className={[
                    'h-5 w-5 items-center justify-center rounded-full border-2',
                    on ? 'border-brand-500' : 'border-muted-light',
                  ].join(' ')}
                >
                  {on ? <View className="h-2.5 w-2.5 rounded-full bg-brand-500" /> : null}
                </View>
                <View className="flex-1">
                  <Text className="text-[15px] font-semibold text-text-light dark:text-text-dark">
                    {t(r.labelKey)}
                  </Text>
                  <Text className="text-xs text-muted-light dark:text-muted-dark">{t(r.hintKey)}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        <PrimaryButton
          label={t('admin.applyRole')}
          loading={busy}
          disabled={!username.trim()}
          onPress={handleAssign}
          fullWidth
        />
      </View>

      <View className="gap-2">
        <Text className="text-[13px] font-semibold text-muted-light dark:text-muted-dark">
          {t('admin.currentRoles', { n: staff.length })}
        </Text>
        {staff.map((m) => (
          <View
            key={m.id}
            className="flex-row items-center gap-3 rounded-2xl bg-panel-light p-3 dark:bg-panel-dark"
          >
            <Avatar name={m.display_name} uri={m.avatar_url} size="sm" />
            <View className="flex-1">
              <Text className="text-sm font-semibold text-text-light dark:text-text-dark">
                {m.display_name}
              </Text>
              <Text className="text-xs text-muted-light dark:text-muted-dark">@{m.username}</Text>
            </View>
            <View
              className={`rounded-full px-2.5 py-1 ${
                m.role === 'owner'
                  ? 'bg-brand-500/10 dark:bg-brand-300/20'
                  : m.role === 'premium'
                    ? 'bg-warning-light/10 dark:bg-warning-dark/20'
                    : m.role === 'designer'
                      ? 'bg-[#7C3AED]/15'
                      : 'bg-elevated-light dark:bg-elevated-dark'
              }`}
            >
              <Text
                className={`text-[11px] font-semibold ${
                  m.role === 'owner'
                    ? 'text-brand-500 dark:text-brand-300'
                    : m.role === 'premium'
                      ? 'text-warning-light dark:text-warning-dark'
                      : m.role === 'designer'
                        ? 'text-[#7C3AED] dark:text-[#C4B5FD]'
                        : 'text-muted-light dark:text-muted-dark'
                }`}
              >
                {t(ROLE_LABEL[m.role])}
              </Text>
            </View>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

/** Current standing of the reported account: bans, live mutes, warnings
 *  and how many complaints they've collected. */
function StatusStrip({ report }: { report: AdminReport }) {
  const t = useT();
  if (!report.target_user_id) return null;
  const muted =
    report.target_muted_until && new Date(report.target_muted_until) > new Date()
      ? report.target_muted_until
      : null;
  return (
    <View className="flex-row flex-wrap items-center gap-1.5">
      {report.target_banned ? (
        <Chip tone="danger" label={t('admin.chipBanned')} />
      ) : muted ? (
        <Chip
          tone="warn"
          label={t('admin.chipMutedUntil', {
            date: new Date(muted).toLocaleString(currentBcp47()),
          })}
        />
      ) : (
        <Chip tone="ok" label={t('admin.chipActive')} />
      )}
      {(report.target_warnings ?? 0) > 0 ? (
        <Chip tone="warn" label={t('admin.chipWarnings', { n: report.target_warnings ?? 0 })} />
      ) : null}
      <Chip tone="muted" label={t('admin.chipReports', { n: report.target_report_count ?? 0 })} />
    </View>
  );
}

const CHIP_BG: Record<'ok' | 'warn' | 'danger' | 'muted', string> = {
  ok: 'bg-success-light/10 dark:bg-success-dark/20',
  warn: 'bg-warning-light/10 dark:bg-warning-dark/20',
  danger: 'bg-danger-light/10 dark:bg-danger-dark/15',
  muted: 'bg-elevated-light dark:bg-elevated-dark',
};
const CHIP_TEXT: Record<'ok' | 'warn' | 'danger' | 'muted', string> = {
  ok: 'text-success-light dark:text-success-dark',
  warn: 'text-warning-light dark:text-warning-dark',
  danger: 'text-danger-light dark:text-danger-dark',
  muted: 'text-muted-light dark:text-muted-dark',
};

function Chip({
  label,
  tone,
}: {
  label: string;
  tone: 'ok' | 'warn' | 'danger' | 'muted';
}) {
  return (
    <View className={`rounded-full px-2 py-0.5 ${CHIP_BG[tone]}`}>
      <Text className={`text-[11px] font-semibold ${CHIP_TEXT[tone]}`}>{label}</Text>
    </View>
  );
}
