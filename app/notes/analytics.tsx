import DateTimePicker from '@react-native-community/datetimepicker';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import {
  AlertCircle,
  BarChart3,
  CalendarRange,
  ChevronLeft,
  Clock3,
  Eye,
  Globe2,
  Layers,
  Lock,
  MousePointerClick,
  RefreshCw,
  Timer,
  Users,
} from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import LayoutAuthenticated from '@/components/Layout/LayoutAuthenticated';
import TextMalet from '@/components/TextMalet/TextMalet';
import { SkeletonBlock, SkeletonShimmer } from '@/components/cuaderno/Skeletons';
import NotesHeader from '@/components/notes/NotesHeader';
import BreakdownCard from '@/components/notes/analytics/BreakdownCard';
import RecentVisitsCard from '@/components/notes/analytics/RecentVisitsCard';
import TrafficQualityCard from '@/components/notes/analytics/TrafficQualityCard';
import VisitsBarChart from '@/components/notes/analytics/VisitsBarChart';
import {
  formatCount,
  formatDevice,
  formatDuration,
  formatEventLabel,
  formatRangeLabel,
  formatReferrer,
} from '@/components/notes/analytics/format';
import {
  AnalyticsRange,
  NOTE_ANALYTICS_DEFAULT_DAYS,
  NOTE_ANALYTICS_MAX_DAYS,
  NOTE_ANALYTICS_PRESETS,
  NoteAnalyticsPreset,
  fillDailySeries,
  parseDateKey,
  presetRange,
  rangeDayCount,
  toDateKey,
  validateAnalyticsRange,
} from '@/components/notes/analytics/range';
import { NoteDetail, noteTitle } from '@/shared/entities/Note';
import { formatDate } from '@/shared/i18n/format';import {
  NoteAnalytics,
  NoteAnalyticsBreakdownItem,
  NoteAnalyticsCount,
  NoteAnalyticsEventCount,
  NoteAnalyticsTotals,
} from '@/shared/entities/NoteAnalytics';
import { noteAnalyticsService } from '@/shared/services/notes/note-analytics.service';
import { notesService } from '@/shared/services/notes/notes.service';

const DEFAULT_RANGE = presetRange(NOTE_ANALYTICS_DEFAULT_DAYS);

/** Analítica de una nota pública: rango, KPIs, calidad y visitas. */
export default function NoteAnalyticsScreen() {
  const { t } = useTranslation('notes');
  const { id } = useLocalSearchParams<{ id?: string }>();

  const [note, setNote] = useState<NoteDetail | null>(null);
  /** UUID real de la nota; la analítica siempre consulta por id. */
  const noteId = note?.id;
  const [noteLoading, setNoteLoading] = useState(true);
  const [noteError, setNoteError] = useState<string | null>(null);

  const [analytics, setAnalytics] = useState<NoteAnalytics | null>(null);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [preset, setPreset] =
    useState<NoteAnalyticsPreset>(NOTE_ANALYTICS_DEFAULT_DAYS);
  const [range, setRange] = useState<AnalyticsRange>(DEFAULT_RANGE);
  const [customOpen, setCustomOpen] = useState(false);
  const [draftFrom, setDraftFrom] = useState<Date>(
    () => parseDateKey(DEFAULT_RANGE.from) ?? new Date()
  );
  const [draftTo, setDraftTo] = useState<Date>(
    () => parseDateKey(DEFAULT_RANGE.to) ?? new Date()
  );
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [showFromPicker, setShowFromPicker] = useState(false);
  const [showToPicker, setShowToPicker] = useState(false);

  const requestRef = useRef(0);

  const loadNote = useCallback(async () => {
    if (!id) {
      setNoteLoading(false);
      setNoteError(t('analytics.noNoteId'));
      return;
    }

    setNoteLoading(true);
    setNoteError(null);
    const { response, error } = await notesService.getNote(id);

    if (response) {
      setNote(response);
    } else {
      setNote(null);
      setNoteError(error ?? t('analytics.noteLoadError'));
    }
    setNoteLoading(false);
  }, [id, t]);

  const loadAnalytics = useCallback(
    async (target: AnalyticsRange) => {
      if (!noteId) return;

      const requestId = requestRef.current + 1;
      requestRef.current = requestId;
      setLoadingAnalytics(true);
      setAnalyticsError(null);

      const result = await noteAnalyticsService.getNoteAnalytics(
        noteId,
        target.from,
        target.to
      );

      if (requestRef.current !== requestId) return;

      if (result.data) {
        setAnalytics(result.data);
        setAnalyticsError(null);
      } else {
        setAnalytics(null);
        setAnalyticsError(result.error);
      }
      setLoadingAnalytics(false);
    },
    [noteId]
  );

  useEffect(() => {
    // La carga inicial vive en un callback async que toca la red.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadNote();
  }, [loadNote]);

  useFocusEffect(
    useCallback(() => {
      if (note?.is_public && noteId) {
        void loadAnalytics(range);
      } else {
        requestRef.current += 1;
        setAnalytics(null);
        setAnalyticsError(null);
        setLoadingAnalytics(false);
      }
    }, [noteId, note?.is_public, range, loadAnalytics])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadNote();
    if (note?.is_public) {
      await loadAnalytics(range);
    }
    setRefreshing(false);
  }, [loadNote, loadAnalytics, note?.is_public, range]);

  const applyPreset = (days: (typeof NOTE_ANALYTICS_PRESETS)[number]) => {
    const next = presetRange(days);
    setPreset(days);
    setAnalytics(null);
    setRange(next);
    setDraftFrom(parseDateKey(next.from) ?? new Date());
    setDraftTo(parseDateKey(next.to) ?? new Date());
    setRangeError(null);
    setCustomOpen(false);
    setShowFromPicker(false);
    setShowToPicker(false);
  };

  const toggleCustom = () => {
    if (!customOpen) {
      setDraftFrom(parseDateKey(range.from) ?? new Date());
      setDraftTo(parseDateKey(range.to) ?? new Date());
    }
    setRangeError(null);
    setShowFromPicker(false);
    setShowToPicker(false);
    setCustomOpen((value) => !value);
  };

  const applyCustomRange = () => {
    const result = validateAnalyticsRange(
      toDateKey(draftFrom),
      toDateKey(draftTo)
    );

    if (!result.ok) {
      setRangeError(result.message);
      return;
    }

    setPreset('custom');
    setAnalytics(null);
    setRange(result.range);
    setRangeError(null);
    setCustomOpen(false);
    setShowFromPicker(false);
    setShowToPicker(false);
  };

  const dayCount = rangeDayCount(range);
  const title = note ? noteTitle(note) : t('analytics.fallbackTitle');
  const isPublic = note?.is_public === true;
  const initialLoading = !analytics && !analyticsError;
  const daily = analytics ? fillDailySeries(analytics.byDay, range) : [];

  return (
    <LayoutAuthenticated>
      <View style={styles.screen}>
        <NotesHeader
          title={t('analytics.title')}
          subtitle={noteLoading ? t('analytics.loadingNote') : title}
          right={
            <TouchableOpacity
              style={styles.refreshButton}
              onPress={() => void onRefresh()}
              disabled={refreshing || loadingAnalytics || noteLoading}
              activeOpacity={0.6}
              accessibilityRole="button"
              accessibilityLabel={t('analytics.refreshAccessibility')}
            >
              {refreshing || loadingAnalytics ? (
                <ActivityIndicator size="small" color="#555555" />
              ) : (
                <RefreshCw size={18} color="#555555" />
              )}
            </TouchableOpacity>
          }
        />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void onRefresh()}
              tintColor="#111111"
            />
          }
        >
          {noteError ? (
            <ErrorPanel
              title={t('analytics.noteErrorTitle')}
              message={noteError}
              onRetry={() => void loadNote()}
              onBack={() => router.back()}
            />
          ) : noteLoading && !note ? (
            <AnalyticsSkeleton withToolbar />
          ) : note && !isPublic ? (
            <PrivateState />
          ) : (
            <>
              <RangeToolbar
                range={range}
                dayCount={dayCount}
                preset={preset}
                customOpen={customOpen}
                loading={loadingAnalytics && !initialLoading}
                onPreset={applyPreset}
                onToggleCustom={toggleCustom}
              />

              {customOpen ? (
                <CustomRangeForm
                  draftFrom={draftFrom}
                  draftTo={draftTo}
                  rangeError={rangeError}
                  showFromPicker={showFromPicker}
                  showToPicker={showToPicker}
                  onOpenFrom={() => {
                    setShowFromPicker(true);
                    setShowToPicker(false);
                  }}
                  onOpenTo={() => {
                    setShowToPicker(true);
                    setShowFromPicker(false);
                  }}
                  onChangeFrom={(date) => {
                    setDraftFrom(date);
                    setRangeError(null);
                    if (Platform.OS !== 'ios') setShowFromPicker(false);
                  }}
                  onChangeTo={(date) => {
                    setDraftTo(date);
                    setRangeError(null);
                    if (Platform.OS !== 'ios') setShowToPicker(false);
                  }}
                  onDismissFrom={() => setShowFromPicker(false)}
                  onDismissTo={() => setShowToPicker(false)}
                  onApply={applyCustomRange}
                  onCancel={() => {
                    setCustomOpen(false);
                    setRangeError(null);
                    setShowFromPicker(false);
                    setShowToPicker(false);
                  }}
                />
              ) : null}

              {note && isPublic ? (
                initialLoading ? (
                  <AnalyticsSkeleton />
                ) : analyticsError && !analytics ? (
                  <ErrorPanel
                    title={t('analytics.errorTitle')}
                    message={analyticsError}
                    onRetry={() => void loadAnalytics(range)}
                  />
                ) : analytics ? (
                  <>
                    {analyticsError ? (
                      <InlineError
                        message={analyticsError}
                        onRetry={() => void loadAnalytics(range)}
                      />
                    ) : null}

                    {analytics.totals.views === 0 ? (
                      <EmptyVisits
                        canShow90={preset !== 90}
                        onShow90={() => applyPreset(90)}
                        onCustomRange={() => {
                          setDraftFrom(parseDateKey(range.from) ?? new Date());
                          setDraftTo(parseDateKey(range.to) ?? new Date());
                          setRangeError(null);
                          setCustomOpen(true);
                        }}
                      />
                    ) : (
                      <>
                        <TotalsGrid totals={analytics.totals} />

                        <TrafficQualityCard quality={analytics.quality} />

                        <View style={styles.card}>
                          <View style={styles.cardHeader}>
                            <View>
                              <TextMalet style={styles.cardTitle}>
                                {t('analytics.byDayTitle')}
                              </TextMalet>
                              <TextMalet style={styles.cardSubtitle}>
                                {t('analytics.byDaySubtitle')}
                              </TextMalet>
                            </View>
                            <TextMalet style={styles.cardChip}>
                              {t('analytics.viewsCount', {
                                count: analytics.totals.views,
                              })}
                            </TextMalet>
                          </View>
                          <VisitsBarChart data={daily} />
                        </View>

                        <View style={styles.breakdownGrid}>
                          <View style={styles.breakdownItem}>
                            <BreakdownCard
                              title={t('analytics.breakdown.devices')}
                              icon={<Globe2 size={13} color="#555555" />}
                              items={toBreakdownItems(
                                analytics.devices,
                                'device',
                                formatDevice
                              )}
                            />
                          </View>
                          <View style={styles.breakdownItem}>
                            <BreakdownCard
                              title={t('analytics.breakdown.browsers')}
                              icon={<Globe2 size={13} color="#555555" />}
                              items={toBreakdownItems(
                                analytics.browsers,
                                'browser'
                              )}
                            />
                          </View>
                          <View style={styles.breakdownItem}>
                            <BreakdownCard
                              title={t('analytics.breakdown.os')}
                              icon={<Layers size={13} color="#555555" />}
                              items={toBreakdownItems(analytics.os, 'os')}
                            />
                          </View>
                          <View style={styles.breakdownItem}>
                            <BreakdownCard
                              title={t('analytics.breakdown.countries')}
                              icon={<Globe2 size={13} color="#555555" />}
                              items={toBreakdownItems(
                                analytics.countries,
                                'country'
                              )}
                            />
                          </View>
                          <View style={styles.breakdownItem}>
                            <BreakdownCard
                              title={t('analytics.breakdown.isps')}
                              icon={<Globe2 size={13} color="#555555" />}
                              items={toBreakdownItems(analytics.isps, 'isp')}
                            />
                          </View>
                          <View style={styles.breakdownItem}>
                            <BreakdownCard
                              title={t('analytics.breakdown.asn')}
                              icon={<Layers size={13} color="#555555" />}
                              items={toBreakdownItems(analytics.asns, 'asn')}
                            />
                          </View>
                          <View style={styles.breakdownItemWide}>
                            <BreakdownCard
                              title={t('analytics.breakdown.referrers')}
                              icon={<Globe2 size={13} color="#555555" />}
                              items={toBreakdownItems(
                                analytics.referrers,
                                'referrer',
                                formatReferrer
                              )}
                            />
                          </View>
                          <View style={styles.breakdownItemWide}>
                            <BreakdownCard
                              title={t('analytics.breakdown.topEvents')}
                              icon={
                                <MousePointerClick size={13} color="#555555" />
                              }
                              items={toEventItems(analytics.topEvents)}
                            />
                          </View>
                        </View>

                        <RecentVisitsCard visits={analytics.recent} />
                      </>
                    )}
                  </>
                ) : null
              ) : null}

              <View style={styles.privacy}>
                <Lock size={12} color="#9a9a9a" />
                <TextMalet style={styles.privacyText}>
                  {t('analytics.privacy')}
                </TextMalet>
              </View>
            </>
          )}
        </ScrollView>
      </View>
    </LayoutAuthenticated>
  );
}

function RangeToolbar({
  range,
  dayCount,
  preset,
  customOpen,
  loading,
  onPreset,
  onToggleCustom,
}: {
  range: AnalyticsRange;
  dayCount: number;
  preset: NoteAnalyticsPreset;
  customOpen: boolean;
  loading: boolean;
  onPreset: (days: (typeof NOTE_ANALYTICS_PRESETS)[number]) => void;
  onToggleCustom: () => void;
}) {
  const { t } = useTranslation('notes');

  return (
    <View style={styles.rangeToolbar}>
      <View style={styles.presetGroup}>
        {NOTE_ANALYTICS_PRESETS.map((days) => {
          const active = preset === days;
          return (
            <TouchableOpacity
              key={days}
              style={[styles.presetChip, active && styles.presetChipActive]}
              onPress={() => onPreset(days)}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={t('analytics.lastNDays', { count: days })}
            >
              <TextMalet
                style={[
                  styles.presetChipText,
                  active && styles.presetChipTextActive,
                ]}
              >
                {days}d
              </TextMalet>
            </TouchableOpacity>
          );
        })}
        <TouchableOpacity
          style={[styles.presetChip, customOpen && styles.presetChipActive]}
          onPress={onToggleCustom}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityState={{ expanded: customOpen }}
          accessibilityLabel={t('analytics.customRange')}
        >
          <CalendarRange
            size={13}
            color={customOpen ? '#ffffff' : '#555555'}
          />
        </TouchableOpacity>
      </View>

      <View style={styles.rangeMeta}>
        <TextMalet style={styles.rangeLabel} numberOfLines={1}>
          {formatRangeLabel(range.from, range.to)}
        </TextMalet>
        <TextMalet style={styles.rangeDays}>
          {t('analytics.daysCount', { count: dayCount })}
          {loading ? t('analytics.updating') : ''}
        </TextMalet>
      </View>
    </View>
  );
}

function CustomRangeForm({
  draftFrom,
  draftTo,
  rangeError,
  showFromPicker,
  showToPicker,
  onOpenFrom,
  onOpenTo,
  onChangeFrom,
  onChangeTo,
  onDismissFrom,
  onDismissTo,
  onApply,
  onCancel,
}: {
  draftFrom: Date;
  draftTo: Date;
  rangeError: string | null;
  showFromPicker: boolean;
  showToPicker: boolean;
  onOpenFrom: () => void;
  onOpenTo: () => void;
  onChangeFrom: (date: Date) => void;
  onChangeTo: (date: Date) => void;
  onDismissFrom: () => void;
  onDismissTo: () => void;
  onApply: () => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation('notes');
  const today = new Date();

  return (
    <View style={styles.customCard}>
      <View style={styles.customDates}>
        <View style={styles.customField}>
          <TextMalet style={styles.customLabel}>{t('analytics.from')}</TextMalet>
          <TouchableOpacity
            style={styles.customDateButton}
            onPress={onOpenFrom}
            activeOpacity={0.7}
          >
            <TextMalet style={styles.customDateText}>
              {formatDate(draftFrom)}
            </TextMalet>
          </TouchableOpacity>
        </View>
        <View style={styles.customField}>
          <TextMalet style={styles.customLabel}>{t('analytics.to')}</TextMalet>
          <TouchableOpacity
            style={styles.customDateButton}
            onPress={onOpenTo}
            activeOpacity={0.7}
          >
            <TextMalet style={styles.customDateText}>
              {formatDate(draftTo)}
            </TextMalet>
          </TouchableOpacity>
        </View>
      </View>

      {showFromPicker ? (
        <View style={styles.pickerWrap}>
          <DateTimePicker
            value={draftFrom}
            mode="date"
            maximumDate={draftTo > today ? today : draftTo}
            onValueChange={(_, date) => onChangeFrom(date)}
            onDismiss={onDismissFrom}
          />
          {Platform.OS === 'ios' ? (
            <TouchableOpacity
              onPress={onDismissFrom}
              style={styles.pickerDone}
              activeOpacity={0.7}
            >
              <TextMalet style={styles.pickerDoneText}>
                {t('common:actions.done')}
              </TextMalet>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      {showToPicker ? (
        <View style={styles.pickerWrap}>
          <DateTimePicker
            value={draftTo}
            mode="date"
            minimumDate={draftFrom}
            maximumDate={today}
            onValueChange={(_, date) => onChangeTo(date)}
            onDismiss={onDismissTo}
          />
          {Platform.OS === 'ios' ? (
            <TouchableOpacity
              onPress={onDismissTo}
              style={styles.pickerDone}
              activeOpacity={0.7}
            >
              <TextMalet style={styles.pickerDoneText}>
                {t('common:actions.done')}
              </TextMalet>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      {rangeError ? (
        <TextMalet style={styles.customError}>{rangeError}</TextMalet>
      ) : null}

      <TextMalet style={styles.customHint}>
        {t('analytics.customHint', { max: NOTE_ANALYTICS_MAX_DAYS })}
      </TextMalet>

      <View style={styles.customActions}>
        <TouchableOpacity
          style={styles.applyButton}
          onPress={onApply}
          activeOpacity={0.7}
        >
          <TextMalet style={styles.applyButtonText}>{t('analytics.apply')}</TextMalet>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.cancelButton}
          onPress={onCancel}
          activeOpacity={0.7}
        >
          <TextMalet style={styles.cancelButtonText}>
            {t('common:actions.cancel')}
          </TextMalet>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function TotalsGrid({ totals }: { totals: NoteAnalyticsTotals }) {
  const { t } = useTranslation('notes');
  const entries = [
    {
      label: t('analytics.kpi.views'),
      value: formatCount(totals.views),
      hint: t('analytics.kpi.viewsHint'),
      icon: <Eye size={13} color="#555555" />,
    },
    {
      label: t('analytics.kpi.uniqueVisitors'),
      value: formatCount(totals.uniqueVisitors),
      hint: t('analytics.kpi.uniqueVisitorsHint'),
      icon: <Users size={13} color="#555555" />,
    },
    {
      label: t('analytics.kpi.sessions'),
      value: formatCount(totals.sessions),
      hint: t('analytics.kpi.sessionsHint'),
      icon: <Layers size={13} color="#555555" />,
    },
    {
      label: t('analytics.kpi.avgDuration'),
      value: formatDuration(totals.avgDurationMs),
      hint: t('analytics.kpi.avgDurationHint'),
      icon: <Clock3 size={13} color="#555555" />,
    },
    {
      label: t('analytics.kpi.median'),
      value: formatDuration(totals.medianDurationMs),
      hint: t('analytics.kpi.medianHint'),
      icon: <Timer size={13} color="#555555" />,
    },
    {
      label: t('analytics.kpi.events'),
      value: formatCount(totals.events),
      hint: t('analytics.kpi.eventsHint'),
      icon: <MousePointerClick size={13} color="#555555" />,
    },
  ];

  return (
    <View style={styles.kpiGrid}>
      {entries.map((entry) => (
        <View key={entry.label} style={styles.kpi}>
          <View style={styles.kpiLabelRow}>
            {entry.icon}
            <TextMalet style={styles.kpiLabel} numberOfLines={1}>
              {entry.label}
            </TextMalet>
          </View>
          <TextMalet style={styles.kpiValue}>{entry.value}</TextMalet>
          <TextMalet style={styles.kpiHint} numberOfLines={1}>
            {entry.hint}
          </TextMalet>
        </View>
      ))}
    </View>
  );
}

function PrivateState() {
  const { t } = useTranslation('notes');
  return (
    <View style={styles.notice}>
      <View style={styles.noticeIcon}>
        <Lock size={22} color="#555555" />
      </View>
      <TextMalet style={styles.noticeTitle}>{t('analytics.privateTitle')}</TextMalet>
      <TextMalet style={styles.noticeText}>
        {t('analytics.privateText')}
      </TextMalet>
      <TextMalet style={styles.noticeHint}>
        {t('analytics.privateHint')}
      </TextMalet>
    </View>
  );
}

function EmptyVisits({
  canShow90,
  onShow90,
  onCustomRange,
}: {
  canShow90: boolean;
  onShow90: () => void;
  onCustomRange: () => void;
}) {
  const { t } = useTranslation('notes');
  return (
    <View style={styles.notice}>
      <View style={styles.noticeIcon}>
        <BarChart3 size={22} color="#555555" />
      </View>
      <TextMalet style={styles.noticeTitle}>{t('analytics.emptyTitle')}</TextMalet>
      <TextMalet style={styles.noticeText}>
        {t('analytics.emptyText')}
      </TextMalet>
      <View style={styles.noticeActions}>
        {canShow90 ? (
          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={onShow90}
            activeOpacity={0.7}
          >
            <TextMalet style={styles.secondaryButtonText}>
              {t('analytics.show90')}
            </TextMalet>
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity
          style={styles.ghostButton}
          onPress={onCustomRange}
          activeOpacity={0.7}
        >
          <TextMalet style={styles.ghostButtonText}>
            {t('analytics.chooseRange')}
          </TextMalet>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function ErrorPanel({
  title,
  message,
  onRetry,
  onBack,
}: {
  title: string;
  message: string;
  onRetry: () => void;
  onBack?: () => void;
}) {
  const { t } = useTranslation('notes');
  return (
    <View style={styles.notice}>
      <View style={styles.noticeIcon}>
        <AlertCircle size={22} color="#b42318" />
      </View>
      <TextMalet style={styles.noticeTitle}>{title}</TextMalet>
      <TextMalet style={styles.noticeText}>{message}</TextMalet>
      <View style={styles.noticeActions}>
        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={onRetry}
          activeOpacity={0.7}
        >
          <RefreshCw size={13} color="#222222" />
          <TextMalet style={styles.secondaryButtonText}>
            {t('common:actions.retry')}
          </TextMalet>
        </TouchableOpacity>
        {onBack ? (
          <TouchableOpacity
            style={styles.ghostButton}
            onPress={onBack}
            activeOpacity={0.7}
          >
            <ChevronLeft size={13} color="#555555" />
            <TextMalet style={styles.ghostButtonText}>
              {t('common:actions.back')}
            </TextMalet>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

function InlineError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  const { t } = useTranslation('notes');
  return (
    <View style={styles.inlineError}>
      <TextMalet style={styles.inlineErrorText} numberOfLines={2}>
        {message}
      </TextMalet>
      <TouchableOpacity onPress={onRetry} activeOpacity={0.7}>
        <TextMalet style={styles.inlineErrorAction}>
          {t('common:actions.retry')}
        </TextMalet>
      </TouchableOpacity>
    </View>
  );
}

function AnalyticsSkeleton({ withToolbar = false }: { withToolbar?: boolean }) {
  return (
    <SkeletonShimmer>
      <View style={styles.skeleton}>
        {withToolbar ? <SkeletonBlock h={62} r={14} /> : null}

        <View style={styles.kpiGrid}>
          {[0, 1, 2, 3, 4, 5].map((index) => (
            <View key={index} style={styles.kpi}>
              <View style={styles.kpiLabelRow}>
                <SkeletonBlock w={13} h={13} r={7} />
                <SkeletonBlock w={64} h={9} r={4} />
              </View>
              <SkeletonBlock w={52} h={20} r={6} style={styles.skeletonKpi} />
              <SkeletonBlock w={82} h={8} r={4} style={styles.skeletonKpiHint} />
            </View>
          ))}
        </View>

        <SkeletonBlock h={154} r={14} />

        <View style={styles.skeletonCard}>
          <View style={styles.skeletonCardHeader}>
            <View style={styles.skeletonCardTexts}>
              <SkeletonBlock w={120} h={13} r={6} />
              <SkeletonBlock w={172} h={10} r={5} style={styles.skeletonKpiHint} />
            </View>
            <SkeletonBlock w={54} h={18} r={9} />
          </View>
          <SkeletonBlock h={168} r={10} style={styles.skeletonChart} />
        </View>

        <View style={styles.breakdownGrid}>
          {[0, 1, 2, 3, 4, 5].map((index) => (
            <View key={index} style={styles.breakdownItem}>
              <SkeletonBlock h={126} r={14} />
            </View>
          ))}
        </View>

        <SkeletonBlock h={240} r={14} />
      </View>
    </SkeletonShimmer>
  );
}

function toBreakdownItems(
  items: NoteAnalyticsCount[],
  prefix: string,
  labelFor: (key: string) => string = (key) => key || '—'
): NoteAnalyticsBreakdownItem[] {
  return [...items]
    .sort((left, right) => right.count - left.count)
    .map((item, index) => ({
      id: `${prefix}-${index}-${item.key}`,
      label: item.key ? labelFor(item.key) : '—',
      count: item.count,
    }));
}

function toEventItems(
  events: NoteAnalyticsEventCount[]
): NoteAnalyticsBreakdownItem[] {
  return [...events]
    .sort((left, right) => right.count - left.count)
    .map((event, index) => ({
      id: `event-${index}-${event.type}-${event.target ?? ''}`,
      label: formatEventLabel(event.type, event.target),
      count: event.count,
    }));
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingTop: 2,
    paddingBottom: 36,
    gap: 12,
  },
  refreshButton: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rangeToolbar: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    padding: 10,
    gap: 8,
  },
  presetGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  presetChip: {
    minWidth: 38,
    height: 30,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: '#f4f4f4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetChipActive: {
    backgroundColor: '#111111',
  },
  presetChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#555555',
  },
  presetChipTextActive: {
    color: '#ffffff',
  },
  rangeMeta: {
    gap: 1,
  },
  rangeLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#333333',
  },
  rangeDays: {
    fontSize: 10.5,
    color: '#8a8a8a',
  },
  customCard: {
    backgroundColor: '#fafafa',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    padding: 12,
    gap: 10,
  },
  customDates: {
    flexDirection: 'row',
    gap: 8,
  },
  customField: {
    flex: 1,
    gap: 4,
  },
  customLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#6b6b6b',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  customDateButton: {
    backgroundColor: '#ffffff',
    borderRadius: 9,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.12)',
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  customDateText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#222222',
  },
  pickerWrap: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
    padding: 6,
    alignItems: 'center',
  },
  pickerDone: {
    alignSelf: 'flex-end',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  pickerDoneText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#222222',
  },
  customError: {
    fontSize: 11.5,
    color: '#b42318',
    fontWeight: '600',
  },
  customHint: {
    fontSize: 10.5,
    lineHeight: 15,
    color: '#8a8a8a',
  },
  customActions: {
    flexDirection: 'row',
    gap: 8,
  },
  applyButton: {
    backgroundColor: '#111111',
    borderRadius: 9,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  applyButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
  cancelButton: {
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  cancelButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6b6b6b',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  kpi: {
    flexGrow: 1,
    flexBasis: '46%',
    minWidth: 140,
    backgroundColor: '#ffffff',
    borderRadius: 13,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    padding: 11,
    gap: 2,
  },
  kpiLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  kpiLabel: {
    flexShrink: 1,
    fontSize: 10.5,
    fontWeight: '600',
    color: '#6b6b6b',
  },
  kpiValue: {
    fontSize: 21,
    fontWeight: '700',
    color: '#111111',
    letterSpacing: -0.5,
  },
  kpiHint: {
    fontSize: 9.5,
    color: '#9a9a9a',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    padding: 14,
    gap: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111111',
  },
  cardSubtitle: {
    marginTop: 2,
    fontSize: 11.5,
    color: '#8a8a8a',
  },
  cardChip: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#555555',
    backgroundColor: '#f4f4f4',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
    overflow: 'hidden',
  },
  breakdownGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  breakdownItem: {
    flexGrow: 1,
    flexBasis: '46%',
    minWidth: 140,
  },
  breakdownItemWide: {
    flexGrow: 1,
    flexBasis: '100%',
  },
  privacy: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    paddingHorizontal: 4,
    paddingTop: 2,
  },
  privacyText: {
    flex: 1,
    fontSize: 10.5,
    lineHeight: 15,
    color: '#9a9a9a',
  },
  notice: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    padding: 22,
    alignItems: 'center',
    gap: 8,
  },
  noticeIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#f4f4f4',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  noticeTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111111',
    textAlign: 'center',
  },
  noticeText: {
    fontSize: 12.5,
    lineHeight: 18,
    color: '#6b6b6b',
    textAlign: 'center',
  },
  noticeHint: {
    fontSize: 11,
    lineHeight: 16,
    color: '#9a9a9a',
    textAlign: 'center',
  },
  noticeActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 6,
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#f2f2f2',
    borderRadius: 9,
    paddingHorizontal: 13,
    paddingVertical: 9,
  },
  secondaryButtonText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#222222',
  },
  ghostButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  ghostButtonText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#6b6b6b',
  },
  inlineError: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#fff7ed',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#fed7aa',
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  inlineErrorText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 15,
    color: '#9a3412',
  },
  inlineErrorAction: {
    fontSize: 11,
    fontWeight: '700',
    color: '#9a3412',
  },
  skeleton: {
    gap: 12,
  },
  skeletonKpi: {
    marginTop: 7,
  },
  skeletonKpiHint: {
    marginTop: 5,
  },
  skeletonCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    padding: 14,
    gap: 12,
  },
  skeletonCardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  skeletonCardTexts: {
    flex: 1,
  },
  skeletonChart: {
    marginTop: 2,
  },
});
