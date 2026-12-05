import { InputField } from '@/components/AddWallet/InputField';
import Button from '@/components/Button/Button';
import LayoutAuthenticated from '@/components/Layout/LayoutAuthenticated';
import SubscriptionIcon from '@/components/subscriptions/SubscriptionIcon';
import TextMalet from '@/components/TextMalet/TextMalet';
import { currencies } from '@/shared/entities/Currencies';
import {
  BILLING_CYCLES,
  BillingCycle,
  SUBSCRIPTION_CATEGORIES,
  SUBSCRIPTION_MAX_ALERT_DAYS,
  SubscriptionCategory,
  SubscriptionInput,
  cycleLabelKey,
  normalizeCategory,
  parseDateOnly,
  suggestNextChargeDate,
  toDateOnly,
} from '@/shared/entities/Subscription';
import { formatDate } from '@/shared/i18n/format';
import { useSubscriptionsStore } from '@/shared/stores/useSubscriptionsStore';
import { Feather } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  TouchableOpacity,
  View,
} from 'react-native';

type DateField = 'activation' | 'next';

interface FormState {
  name: string;
  category: SubscriptionCategory;
  plan: string;
  amount: string;
  currency: string;
  cycle: BillingCycle;
  activation_date: string;
  billing_day: string;
  next_charge_date: string;
  auto_renew: boolean;
  alert_days_before: string;
  notes: string;
  icon_url: string | null;
}

type FieldErrors = Partial<
  Record<'name' | 'amount' | 'billingDay' | 'alertDays', string>
>;

function initialFormState(): FormState {
  const today = new Date();
  const billingDay = today.getDate();
  const next = suggestNextChargeDate({
    activationDate: today,
    cycle: 'monthly',
    billingDay,
  });
  return {
    name: '',
    category: 'entertainment',
    plan: '',
    amount: '',
    currency: 'USD',
    cycle: 'monthly',
    activation_date: toDateOnly(today),
    billing_day: String(billingDay),
    next_charge_date: toDateOnly(next),
    auto_renew: true,
    alert_days_before: '3',
    notes: '',
    icon_url: null,
  };
}

function parseAmount(raw: string): number {
  const normalized = raw.replace(',', '.').replace(/[^0-9.]/g, '');
  const value = Number.parseFloat(normalized);
  return Number.isFinite(value) ? value : 0;
}

export default function SubscriptionFormScreen() {
  const { t } = useTranslation('subscriptions');
  const params = useLocalSearchParams<{ id?: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;

  const subscriptions = useSubscriptionsStore((state) => state.subscriptions);
  const loaded = useSubscriptionsStore((state) => state.loaded);
  const loading = useSubscriptionsStore((state) => state.loading);
  const loadSubscriptions = useSubscriptionsStore(
    (state) => state.loadSubscriptions
  );
  const storeError = useSubscriptionsStore((state) => state.error);
  const createSubscription = useSubscriptionsStore(
    (state) => state.createSubscription
  );
  const updateSubscription = useSubscriptionsStore(
    (state) => state.updateSubscription
  );
  const uploadIcon = useSubscriptionsStore((state) => state.uploadIcon);

  const existing = useMemo(
    () => (id ? subscriptions.find((item) => item.id === id) ?? null : null),
    [id, subscriptions]
  );

  const [form, setForm] = useState<FormState>(initialFormState);
  const [localIcon, setLocalIcon] = useState<string | null>(null);
  const [dateField, setDateField] = useState<DateField | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingIcon, setUploadingIcon] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const initializedRef = useRef(false);
  const requestedRef = useRef(false);

  useEffect(() => {
    if (id && !loaded && !loading && !requestedRef.current) {
      requestedRef.current = true;
      void loadSubscriptions();
    }
  }, [id, loaded, loading, loadSubscriptions]);

  useEffect(() => {
    if (!existing || initializedRef.current) return;
    initializedRef.current = true;
    setForm({
      name: existing.name ?? '',
      category: normalizeCategory(existing.category),
      plan: existing.plan ?? '',
      amount: String(existing.amount ?? ''),
      currency: existing.currency || 'USD',
      cycle: existing.billing_cycle,
      activation_date: existing.activation_date,
      billing_day: String(existing.billing_day ?? ''),
      next_charge_date: existing.next_charge_date,
      auto_renew: existing.auto_renew,
      alert_days_before: String(existing.alert_days_before ?? 0),
      notes: existing.notes ?? '',
      icon_url: existing.icon_url,
    });
  }, [existing]);

  const updateField = useCallback(
    <K extends keyof FormState>(key: K, value: FormState[K]) => {
      setForm((prev) => ({ ...prev, [key]: value }));
      setError(null);
    },
    []
  );

  /** Recalcula el próximo cobro a partir de activación/ciclo/día de corte. */
  const recomputeNextCharge = useCallback(
    (patch: Partial<FormState>) => {
      setForm((prev) => {
        const next = { ...prev, ...patch };
        const activation = parseDateOnly(next.activation_date);
        const billingDay = Number.parseInt(next.billing_day, 10);
        if (!activation) return next;
        const suggested = suggestNextChargeDate({
          activationDate: activation,
          cycle: next.cycle,
          billingDay:
            Number.isFinite(billingDay) && billingDay >= 1 && billingDay <= 31
              ? billingDay
              : undefined,
        });
        return { ...next, next_charge_date: toDateOnly(suggested) };
      });
    },
    []
  );

  const setCycle = useCallback(
    (cycle: BillingCycle) => {
      recomputeNextCharge({ cycle });
    },
    [recomputeNextCharge]
  );

  const onActivationDateChange = useCallback(
    (date: Date | undefined) => {
      if (!date) return;
      recomputeNextCharge({ activation_date: toDateOnly(date) });
    },
    [recomputeNextCharge]
  );

  const onNextChargeDateChange = useCallback((date: Date | undefined) => {
    if (!date) return;
    setForm((prev) => ({ ...prev, next_charge_date: toDateOnly(date) }));
    setError(null);
  }, []);

  const errors = useMemo<FieldErrors>(() => {
    const next: FieldErrors = {};
    if (!form.name.trim()) next.name = t('form.errors.nameRequired');
    if (parseAmount(form.amount) <= 0) {
      next.amount = t('form.errors.amountInvalid');
    }
    const billingDay = Number.parseInt(form.billing_day, 10);
    if (!Number.isFinite(billingDay) || billingDay < 1 || billingDay > 31) {
      next.billingDay = t('form.errors.billingDayInvalid');
    }
    const alertDays = Number.parseInt(form.alert_days_before, 10);
    if (
      !Number.isFinite(alertDays) ||
      alertDays < 0 ||
      alertDays > SUBSCRIPTION_MAX_ALERT_DAYS
    ) {
      next.alertDays = t('form.errors.alertDaysInvalid');
    }
    return next;
  }, [form, t]);

  const isValid = Object.keys(errors).length === 0;

  const pickIcon = useCallback(async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          t('form.alerts.permissionTitle'),
          t('form.alerts.permissionMessage')
        );
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (!result.canceled && result.assets[0]?.uri) {
        setLocalIcon(result.assets[0].uri);
      }
    } catch {
      Alert.alert(t('form.alerts.errorTitle'), t('form.errors.saveFailed'));
    }
  }, [t]);

  const removeIcon = useCallback(() => {
    setLocalIcon(null);
    updateField('icon_url', null);
  }, [updateField]);

  const submit = useCallback(async () => {
    setAttempted(true);
    if (!isValid) {
      const firstError = Object.values(errors)[0];
      if (firstError) {
        Alert.alert(t('form.alerts.errorTitle'), firstError);
      }
      return;
    }

    setSaving(true);
    setError(null);
    try {
      let iconUrl = form.icon_url;
      if (localIcon) {
        setUploadingIcon(true);
        const fileName =
          localIcon.split('/').pop() ?? `subscription-${Date.now()}.jpg`;
        const extension = /\.(\w+)$/.exec(fileName)?.[1]?.toLowerCase();
        const type =
          extension && extension !== 'jpg'
            ? `image/${extension}`
            : 'image/jpeg';
        const name = /\.[a-z0-9]+$/i.test(fileName)
          ? fileName
          : `${fileName}.jpg`;
        const uploaded = await uploadIcon({
          uri: localIcon,
          name,
          type,
        });
        setUploadingIcon(false);
        if (uploaded.error || !uploaded.url) {
          setSaving(false);
          Alert.alert(
            t('form.alerts.errorTitle'),
            uploaded.error ?? t('form.errors.saveFailed')
          );
          return;
        }
        iconUrl = uploaded.url;
      }

      const payload: SubscriptionInput = {
        name: form.name.trim(),
        category: form.category,
        plan: form.plan.trim() ? form.plan.trim() : null,
        icon_url: iconUrl,
        amount: parseAmount(form.amount),
        currency: form.currency,
        billing_cycle: form.cycle,
        billing_day: Number.parseInt(form.billing_day, 10),
        activation_date: form.activation_date,
        next_charge_date: form.next_charge_date,
        auto_renew: form.auto_renew,
        alert_days_before: Number.parseInt(form.alert_days_before, 10),
        status: existing?.status ?? 'active',
        notes: form.notes.trim() ? form.notes.trim() : null,
      };

      const result = id
        ? await updateSubscription(id, payload)
        : await createSubscription(payload);

      if (result.error) {
        setError(result.error);
        Alert.alert(t('form.alerts.errorTitle'), result.error);
        setSaving(false);
        return;
      }

      router.back();
    } catch {
      setSaving(false);
      setUploadingIcon(false);
      setError(t('form.errors.saveFailed'));
      Alert.alert(t('form.alerts.errorTitle'), t('form.errors.saveFailed'));
    }
  }, [
    createSubscription,
    errors,
    existing,
    form,
    id,
    isValid,
    localIcon,
    t,
    updateSubscription,
    uploadIcon,
  ]);

  const activationDate = parseDateOnly(form.activation_date);
  const nextChargeDate = parseDateOnly(form.next_charge_date);
  const iconPreview = localIcon ?? form.icon_url;

  // Si el backend devuelve una moneda fuera del catálogo, se muestra igual.
  const currencyOptions = useMemo<{ name: string; label: string }[]>(() => {
    if (currencies.some((currency) => currency.name === form.currency)) {
      return currencies;
    }
    return [{ name: form.currency, label: form.currency }, ...currencies];
  }, [form.currency]);

  if (id && !existing && !loaded) {
    return (
      <LayoutAuthenticated>
        <View style={styles.center}>
          {loading ? (
            <ActivityIndicator size="small" color="#0f172a" />
          ) : (
            <View style={styles.notFoundIcon}>
              <Feather name="wifi-off" size={24} color="#52525b" />
            </View>
          )}
          <TextMalet style={styles.centerText}>
            {loading
              ? t('common:states.loading')
              : storeError ?? t('form.errors.loadFailed')}
          </TextMalet>
          {!loading && (
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={() => void loadSubscriptions({ refresh: true })}
              accessibilityRole="button"
              accessibilityLabel={t('common:actions.retry')}
            >
              <TextMalet style={styles.primaryButtonText}>
                {t('common:actions.retry')}
              </TextMalet>
            </TouchableOpacity>
          )}
        </View>
      </LayoutAuthenticated>
    );
  }

  if (id && loaded && !existing) {
    return (
      <LayoutAuthenticated>
        <View style={styles.center}>
          <View style={styles.notFoundIcon}>
            <Feather name="search" size={24} color="#52525b" />
          </View>
          <TextMalet style={styles.notFoundTitle}>
            {t('form.alerts.notFoundTitle')}
          </TextMalet>
          <TextMalet style={styles.centerText}>
            {t('form.alerts.notFoundMessage')}
          </TextMalet>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel={t('common:actions.back')}
          >
            <TextMalet style={styles.primaryButtonText}>
              {t('common:actions.back')}
            </TextMalet>
          </TouchableOpacity>
        </View>
      </LayoutAuthenticated>
    );
  }

  return (
    <LayoutAuthenticated>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel={t('common:actions.back')}
          >
            <Feather name="arrow-left" size={19} color="#0f172a" />
          </TouchableOpacity>
          <TextMalet accessibilityRole="header" style={styles.title}>
            {id ? t('form.editTitle') : t('form.createTitle')}
          </TextMalet>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <TextMalet style={styles.sectionTitle}>
            {t('form.sectionGeneral')}
          </TextMalet>

          <InputField
            label={t('form.name.label')}
            placeholder={t('form.name.placeholder')}
            value={form.name}
            onChangeText={(value) => updateField('name', value)}
            error={attempted ? errors.name : undefined}
            autoCapitalize="sentences"
          />

          <TextMalet style={styles.fieldLabel}>{t('form.category.label')}</TextMalet>
          <View style={styles.chipGrid}>
            {SUBSCRIPTION_CATEGORIES.map((option) => {
              const selected = form.category === option.value;
              return (
                <TouchableOpacity
                  key={option.value}
                  style={[styles.chip, selected && styles.chipActive]}
                  onPress={() => updateField('category', option.value)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={t(`category.${option.value}`)}
                >
                  <Feather
                    name={
                      option.icon as React.ComponentProps<typeof Feather>['name']
                    }
                    size={13}
                    color={selected ? '#ffffff' : '#52525b'}
                  />
                  <TextMalet
                    style={[styles.chipText, selected && styles.chipTextActive]}
                  >
                    {t(`category.${option.value}`)}
                  </TextMalet>
                </TouchableOpacity>
              );
            })}
          </View>

          <InputField
            label={`${t('form.plan.label')} · ${t('form.plan.optional')}`}
            placeholder={t('form.plan.placeholder')}
            value={form.plan}
            onChangeText={(value) => updateField('plan', value)}
          />

          <View style={styles.iconRow}>
            <View style={styles.iconPreview}>
              {localIcon ? (
                <Image source={{ uri: localIcon }} style={styles.iconImage} />
              ) : (
                <SubscriptionIcon
                  uri={form.icon_url}
                  category={form.category}
                  size={66}
                />
              )}
              {uploadingIcon && (
                <View style={styles.iconOverlay}>
                  <ActivityIndicator size="small" color="#ffffff" />
                </View>
              )}
            </View>
            <View style={styles.iconActions}>
              <TextMalet style={styles.fieldLabel}>{t('form.icon.label')}</TextMalet>
              <View style={styles.iconButtons}>
                <TouchableOpacity
                  style={styles.secondaryButton}
                  onPress={pickIcon}
                  disabled={saving}
                  accessibilityRole="button"
                  accessibilityLabel={
                    iconPreview ? t('form.icon.change') : t('form.icon.pick')
                  }
                >
                  <Feather name="image" size={14} color="#18181b" />
                  <TextMalet style={styles.secondaryButtonText}>
                    {iconPreview ? t('form.icon.change') : t('form.icon.pick')}
                  </TextMalet>
                </TouchableOpacity>
                {iconPreview && (
                  <TouchableOpacity
                    style={styles.ghostButton}
                    onPress={removeIcon}
                    disabled={saving}
                    accessibilityRole="button"
                    accessibilityLabel={t('form.icon.remove')}
                  >
                    <TextMalet style={styles.ghostButtonText}>
                      {t('form.icon.remove')}
                    </TextMalet>
                  </TouchableOpacity>
                )}
              </View>
              {uploadingIcon && (
                <TextMalet style={styles.hint}>{t('form.icon.uploading')}</TextMalet>
              )}
            </View>
          </View>

          <TextMalet style={[styles.sectionTitle, styles.sectionSpacing]}>
            {t('form.sectionBilling')}
          </TextMalet>

          <View style={styles.row}>
            <View style={styles.rowField}>
              <InputField
                label={t('form.amount.label')}
                placeholder={t('form.amount.placeholder')}
                value={form.amount}
                onChangeText={(value) => updateField('amount', value)}
                keyboardType="decimal-pad"
                error={attempted ? errors.amount : undefined}
              />
            </View>
            <View style={styles.rowFieldWide}>
              <TextMalet style={styles.fieldLabel}>
                {t('form.currency.label')}
              </TextMalet>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
                keyboardShouldPersistTaps="handled"
              >
                {currencyOptions.map((currency) => {
                  const selected = form.currency === currency.name;
                  return (
                    <TouchableOpacity
                      key={currency.name}
                      style={[styles.chip, selected && styles.chipActive]}
                      onPress={() => updateField('currency', currency.name)}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      accessibilityLabel={currency.label}
                    >
                      <TextMalet
                        style={[
                          styles.chipText,
                          selected && styles.chipTextActive,
                        ]}
                      >
                        {currency.name}
                      </TextMalet>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          </View>

          <TextMalet style={styles.fieldLabel}>{t('form.cycle.label')}</TextMalet>
          <View style={styles.chipRow}>
            {BILLING_CYCLES.map((cycle) => {
              const selected = form.cycle === cycle;
              return (
                <TouchableOpacity
                  key={cycle}
                  style={[styles.chip, selected && styles.chipActive]}
                  onPress={() => setCycle(cycle)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={t(cycleLabelKey(cycle))}
                >
                  <TextMalet
                    style={[styles.chipText, selected && styles.chipTextActive]}
                  >
                    {t(cycleLabelKey(cycle))}
                  </TextMalet>
                </TouchableOpacity>
              );
            })}
          </View>

          <InputField
            label={t('form.activationDate.label')}
            placeholder={t('form.activationDate.label')}
            value={activationDate ? formatDate(activationDate) : ''}
            onPress={() => setDateField('activation')}
            rightIcon={<Feather name="calendar" size={15} color="#52525b" />}
            onRightIconPress={() => setDateField('activation')}
          />

          <View style={styles.row}>
            <View style={styles.rowField}>
              <InputField
                label={t('form.billingDay.label')}
                placeholder={t('form.billingDay.placeholder')}
                value={form.billing_day}
                onChangeText={(value) => {
                  const cleaned = value.replace(/[^0-9]/g, '').slice(0, 2);
                  if (cleaned === '') {
                    updateField('billing_day', '');
                    return;
                  }
                  const parsed = Number.parseInt(cleaned, 10);
                  recomputeNextCharge({
                    billing_day: parsed > 31 ? '31' : cleaned,
                  });
                }}
                keyboardType="number-pad"
                error={attempted ? errors.billingDay : undefined}
              />
            </View>
            <View style={styles.rowField}>
              <InputField
                label={t('form.alertDays.label')}
                placeholder="3"
                value={form.alert_days_before}
                onChangeText={(value) =>
                  updateField(
                    'alert_days_before',
                    value.replace(/[^0-9]/g, '').slice(0, 2)
                  )
                }
                keyboardType="number-pad"
                error={attempted ? errors.alertDays : undefined}
              />
            </View>
          </View>
          <TextMalet style={styles.hint}>{t('form.billingDay.hint')}</TextMalet>
          <TextMalet style={styles.hint}>{t('form.alertDays.hint')}</TextMalet>

          <InputField
            label={t('form.nextChargeDate.label')}
            placeholder={t('form.nextChargeDate.label')}
            value={nextChargeDate ? formatDate(nextChargeDate) : ''}
            onPress={() => setDateField('next')}
            rightIcon={<Feather name="calendar" size={15} color="#52525b" />}
            onRightIconPress={() => setDateField('next')}
          />
          <TextMalet style={styles.hint}>{t('form.nextChargeDate.hint')}</TextMalet>

          <View style={styles.switchRow}>
            <View style={styles.switchText}>
              <TextMalet style={styles.switchLabel}>
                {t('form.autoRenew.label')}
              </TextMalet>
              <TextMalet style={styles.hint}>{t('form.autoRenew.hint')}</TextMalet>
            </View>
            <Switch
              value={form.auto_renew}
              onValueChange={(value) => updateField('auto_renew', value)}
              trackColor={{ false: '#d4d4d8', true: '#111111' }}
              thumbColor="#ffffff"
              accessibilityLabel={t('form.autoRenew.label')}
            />
          </View>

          <TextMalet style={[styles.sectionTitle, styles.sectionSpacing]}>
            {t('form.sectionAlerts')}
          </TextMalet>

          <InputField
            label={`${t('form.notes.label')} · ${t('form.notes.optional')}`}
            placeholder={t('form.notes.placeholder')}
            value={form.notes}
            onChangeText={(value) => updateField('notes', value)}
            autoCapitalize="sentences"
          />

          {error && <TextMalet style={styles.errorText}>{error}</TextMalet>}

          <Button
            text={id ? t('form.submitSave') : t('form.submitCreate')}
            onPress={submit}
            loading={saving}
            style={styles.submit}
          />

          {dateField && (
            <DateTimePicker
              value={
                dateField === 'activation'
                  ? activationDate ?? new Date()
                  : nextChargeDate ?? activationDate ?? new Date()
              }
              mode="date"
              onValueChange={(_, date) => {
                setDateField(null);
                if (dateField === 'activation') {
                  onActivationDateChange(date);
                } else {
                  onNextChargeDateChange(date);
                }
              }}
              onDismiss={() => setDateField(null)}
            />
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </LayoutAuthenticated>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    marginBottom: 4,
  },
  headerButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSpacer: {
    width: 38,
    height: 38,
  },
  title: {
    flex: 1,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 24,
  },
  centerText: {
    fontSize: 13,
    color: '#71717a',
    textAlign: 'center',
  },
  notFoundIcon: {
    width: 54,
    height: 54,
    borderRadius: 18,
    backgroundColor: '#f4f4f5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  notFoundTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#27272a',
    textAlign: 'center',
  },
  sectionTitle: {
    marginTop: 10,
    marginBottom: 10,
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: '#71717a',
  },
  sectionSpacing: {
    marginTop: 24,
  },
  fieldLabel: {
    marginBottom: 6,
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(0,0,0,0.6)',
    letterSpacing: 0.3,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginBottom: 14,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginBottom: 14,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    paddingHorizontal: 11,
    paddingVertical: 7,
    backgroundColor: '#ffffff',
  },
  chipActive: {
    backgroundColor: '#111111',
    borderColor: '#111111',
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#52525b',
  },
  chipTextActive: {
    color: '#ffffff',
  },
  iconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 2,
    marginBottom: 16,
  },
  iconPreview: {
    width: 66,
    height: 66,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#f4f4f5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconImage: {
    width: '100%',
    height: '100%',
  },
  iconOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  iconActions: {
    flex: 1,
  },
  iconButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#d4d4d8',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  secondaryButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#18181b',
  },
  ghostButton: {
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  ghostButtonText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#71717a',
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  rowField: {
    flex: 1,
  },
  rowFieldWide: {
    flex: 1.35,
  },
  hint: {
    marginTop: -6,
    marginBottom: 12,
    fontSize: 11,
    lineHeight: 15,
    color: '#8b8b93',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 4,
    marginBottom: 4,
  },
  switchText: {
    flex: 1,
  },
  switchLabel: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#27272a',
  },
  errorText: {
    marginTop: 4,
    marginBottom: 4,
    fontSize: 12.5,
    color: '#b91c1c',
  },
  submit: {
    marginTop: 24,
    paddingVertical: 12,
  },
  primaryButton: {
    marginTop: 8,
    borderRadius: 999,
    backgroundColor: '#111111',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  primaryButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#ffffff',
  },
});
