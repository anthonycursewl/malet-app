import { InputField } from '@/components/AddWallet/InputField';
import Button from '@/components/Button/Button';
import LayoutAuthenticated from '@/components/Layout/LayoutAuthenticated';
import TextMalet from '@/components/TextMalet/TextMalet';
import ModalOptions from '@/components/shared/ModalOptions';
import {
  connectAiProvider,
  deleteAiProvider,
  getAiProviderModels,
  getAiProviders,
  testAiProvider,
  updateAiProvider,
  type AiApiFormat,
  type AiModelInfo,
  type AiProviderCatalogItem,
  type AiProviderConnection,
  type AiProviderKind,
} from '@/shared/services/ai/ai-providers.service';
import { appAlert } from '@/shared/services/alerts/appAlert';
import { useToastStore } from '@/shared/stores/useToastStore';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Linking,
  ScrollView,
  StyleSheet,
  Switch,
  TouchableOpacity,
  View,
} from 'react-native';

type FeatherName = React.ComponentProps<typeof Feather>['name'];

const PROVIDER_ICONS: Record<AiProviderKind, FeatherName> = {
  openai: 'cpu',
  gemini: 'star',
  anthropic: 'aperture',
  openrouter: 'shuffle',
  opencode: 'terminal',
  groq: 'zap',
  ollama: 'hard-drive',
  'openai-compatible': 'server',
};

interface ProviderForm {
  provider: AiProviderKind;
  format: AiApiFormat;
  label: string;
  apiKey: string;
  model: string;
  baseUrl: string;
  isDefault: boolean;
}

const FALLBACK_CATALOG: AiProviderCatalogItem = {
  kind: 'openai',
  label: 'OpenAI',
  description: 'Modelos GPT con tool calling.',
  formats: ['openai'],
  defaultFormat: 'openai',
  baseUrls: { openai: 'https://api.openai.com/v1' },
  defaultBaseUrl: 'https://api.openai.com/v1',
  defaultModel: 'gpt-4.1-mini',
  docsUrl: 'https://platform.openai.com/api-keys',
  supportsTools: true,
};

function emptyForm(item: AiProviderCatalogItem): ProviderForm {
  const format = item.defaultFormat;
  return {
    provider: item.kind,
    format,
    label: '',
    apiKey: '',
    model: item.defaultModels?.[format] ?? item.defaultModel,
    baseUrl: item.baseUrls?.[format] ?? item.defaultBaseUrl,
    isDefault: false,
  };
}

function formFromConnection(
  connection: AiProviderConnection
): ProviderForm {
  return {
    provider: connection.provider,
    format: connection.format,
    label: connection.label,
    apiKey: '',
    model: connection.model,
    baseUrl: connection.baseUrl ?? '',
    isDefault: connection.isDefault,
  };
}

export default function AiProvidersScreen() {
  const { t } = useTranslation('ai');
  const addToast = useToastStore((state) => state.add);

  const [catalog, setCatalog] = useState<AiProviderCatalogItem[]>([
    FALLBACK_CATALOG,
  ]);
  const [connections, setConnections] = useState<AiProviderConnection[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<AiProviderConnection | null>(null);
  const [form, setForm] = useState<ProviderForm>(() =>
    emptyForm(FALLBACK_CATALOG)
  );
  const [saving, setSaving] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [models, setModels] = useState<AiModelInfo[]>([]);
  const [modelsLoading, setModelsLoading] = useState(false);

  const selectedCatalog = useMemo(
    () =>
      catalog.find((item) => item.kind === form.provider) ?? FALLBACK_CATALOG,
    [catalog, form.provider]
  );

  const load = useCallback(
    async (showSpinner = true) => {
      if (showSpinner) setLoading(true);
      setLoadError(null);
      try {
        const data = await getAiProviders();
        setCatalog(data.catalog.length > 0 ? data.catalog : [FALLBACK_CATALOG]);
        setConnections(data.connections);
      } catch (error) {
        setLoadError(
          error instanceof Error
            ? error.message
            : t('providers.errorLoad')
        );
      } finally {
        setLoading(false);
      }
    },
    [t]
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const openCreate = useCallback(() => {
    setEditing(null);
    setModels([]);
    setForm(emptyForm(catalog[0] ?? FALLBACK_CATALOG));
    setSheetOpen(true);
  }, [catalog]);

  const loadModels = useCallback(
    async (id: string, silent = false) => {
      setModelsLoading(true);
      try {
        const response = await getAiProviderModels(id);
        setModels(response.data);
      } catch (error) {
        if (!silent) {
          addToast({
            type: 'error',
            message:
              error instanceof Error
                ? error.message
                : t('providers.errorModels'),
          });
        }
      } finally {
        setModelsLoading(false);
      }
    },
    [addToast, t]
  );

  const openEdit = useCallback(
    (connection: AiProviderConnection) => {
      setEditing(connection);
      setForm(formFromConnection(connection));
      setModels([]);
      setSheetOpen(true);
      void loadModels(connection.id, true);
    },
    [loadModels]
  );

  const selectProvider = useCallback((item: AiProviderCatalogItem) => {
    const format = item.defaultFormat;
    setModels([]);
    setForm((prev) => ({
      ...prev,
      provider: item.kind,
      format,
      model: item.defaultModels?.[format] ?? item.defaultModel,
      baseUrl: item.baseUrls?.[format] ?? item.defaultBaseUrl,
    }));
  }, []);

  const selectFormat = useCallback(
    (format: AiApiFormat) => {
      const item = selectedCatalog;
      setModels([]);
      setForm((prev) => ({
        ...prev,
        format,
        model: item.defaultModels?.[format] ?? prev.model,
        baseUrl: item.baseUrls?.[format] ?? prev.baseUrl,
      }));
    },
    [selectedCatalog]
  );

  const handleSave = useCallback(async () => {
    if (!form.model.trim()) {
      addToast({ type: 'error', message: t('providers.modelRequired') });
      return;
    }
    if (!form.baseUrl.trim()) {
      addToast({ type: 'error', message: t('providers.baseUrlRequired') });
      return;
    }
    if (!editing && !form.apiKey.trim()) {
      addToast({ type: 'error', message: t('providers.apiKeyRequired') });
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await updateAiProvider(editing.id, {
          format: form.format,
          label: form.label.trim() || undefined,
          apiKey: form.apiKey.trim() || undefined,
          model: form.model.trim(),
          baseUrl: form.baseUrl.trim(),
          isDefault: form.isDefault,
        });
      } else {
        await connectAiProvider({
          provider: form.provider,
          format: form.format,
          label: form.label.trim(),
          apiKey: form.apiKey.trim(),
          model: form.model.trim(),
          baseUrl: form.baseUrl.trim(),
          isDefault: form.isDefault,
        });
      }

      addToast({ type: 'success', message: t('providers.saved') });
      setSheetOpen(false);
      await load(false);
    } catch (error) {
      addToast({
        type: 'error',
        message:
          error instanceof Error ? error.message : t('providers.errorSave'),
      });
    } finally {
      setSaving(false);
    }
  }, [addToast, editing, form, load, t]);

  const handleDelete = useCallback(() => {
    if (!editing) return;
    appAlert.confirm({
      title: t('providers.deleteTitle'),
      message: t('providers.deleteMessage'),
      confirmText: t('providers.delete'),
      destructive: true,
      onConfirm: async () => {
        await deleteAiProvider(editing.id);
        setSheetOpen(false);
        await load(false);
      },
      successText: t('providers.deleted'),
      errorText: t('providers.errorDelete'),
    });
  }, [editing, load, t]);

  const handleSetDefault = useCallback(
    async (connection: AiProviderConnection) => {
      try {
        await updateAiProvider(connection.id, { isDefault: true });
        addToast({ type: 'success', message: t('providers.defaultUpdated') });
        await load(false);
      } catch (error) {
        addToast({
          type: 'error',
          message:
            error instanceof Error ? error.message : t('providers.errorSave'),
        });
      }
    },
    [addToast, load, t]
  );

  const handleTest = useCallback(
    async (connection: AiProviderConnection) => {
      setTestingId(connection.id);
      try {
        const result = await testAiProvider(connection.id);
        if (result.ok) {
          addToast({
            type: 'success',
            message: `${t('providers.testOk')}${
              result.models?.length
                ? ` · ${result.models.length} ${t('providers.models')}`
                : ''
            }`,
          });
        } else {
          addToast({
            type: 'error',
            message: result.error ?? t('providers.testError'),
          });
        }
      } catch (error) {
        addToast({
          type: 'error',
          message:
            error instanceof Error ? error.message : t('providers.testError'),
        });
      } finally {
        setTestingId(null);
      }
    },
    [addToast, t]
  );

  const openDocs = useCallback(() => {
    if (selectedCatalog.docsUrl) {
      void Linking.openURL(selectedCatalog.docsUrl);
    }
  }, [selectedCatalog.docsUrl]);

  return (
    <LayoutAuthenticated>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel={t('header.back')}
          >
            <Feather name="arrow-left" size={20} color="#18181b" />
          </TouchableOpacity>
          <View style={styles.headerCopy}>
            <TextMalet style={styles.title}>{t('providers.title')}</TextMalet>
            <TextMalet style={styles.subtitle}>
              {t('providers.subtitle')}
            </TextMalet>
          </View>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={openCreate}
            accessibilityRole="button"
            accessibilityLabel={t('providers.add')}
          >
            <Feather name="plus" size={20} color="#18181b" />
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="small" color="#18181b" />
          </View>
        ) : (
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {loadError ? (
              <View style={styles.errorCard}>
                <TextMalet style={styles.errorText}>{loadError}</TextMalet>
                <TouchableOpacity
                  onPress={() => void load()}
                  style={styles.retryButton}
                  accessibilityRole="button"
                >
                  <TextMalet style={styles.retryText}>
                    {t('providers.retry')}
                  </TextMalet>
                </TouchableOpacity>
              </View>
            ) : null}

            {connections.length === 0 ? (
              <View style={styles.empty}>
                <View style={styles.emptyIcon}>
                  <Feather name="cpu" size={22} color="#52525b" />
                </View>
                <TextMalet style={styles.emptyTitle}>
                  {t('providers.emptyTitle')}
                </TextMalet>
                <TextMalet style={styles.emptyText}>
                  {t('providers.emptyText')}
                </TextMalet>
                <Button
                  text={t('providers.add')}
                  onPress={openCreate}
                  icon={<Feather name="plus" size={14} color="#f4f4f5" />}
                  style={styles.emptyButton}
                />
              </View>
            ) : (
              <View style={styles.list}>
                {connections.map((connection) => {
                  const item = catalog.find(
                    (candidate) => candidate.kind === connection.provider
                  );
                  const testing = testingId === connection.id;
                  return (
                    <View
                      key={connection.id}
                      style={[
                        styles.card,
                        connection.isDefault && styles.cardDefault,
                      ]}
                    >
                      <TouchableOpacity
                        style={styles.cardMain}
                        onPress={() => openEdit(connection)}
                        activeOpacity={0.7}
                        accessibilityRole="button"
                      >
                        <View style={styles.cardIcon}>
                          <Feather
                            name={
                              PROVIDER_ICONS[connection.provider] ?? 'cpu'
                            }
                            size={16}
                            color="#18181b"
                          />
                        </View>
                        <View style={styles.cardCopy}>
                          <View style={styles.cardTitleRow}>
                            <TextMalet style={styles.cardTitle} numberOfLines={1}>
                              {connection.label}
                            </TextMalet>
                            {connection.isDefault ? (
                              <View style={styles.defaultBadge}>
                                <TextMalet style={styles.defaultBadgeText}>
                                  {t('providers.default')}
                                </TextMalet>
                              </View>
                            ) : null}
                          </View>
                          <TextMalet style={styles.cardMeta}>
                            {item?.label ?? connection.provider} ·{' '}
                            {connection.format === 'anthropic'
                              ? t('providers.formatAnthropic')
                              : t('providers.formatOpenai')}
                          </TextMalet>
                          <TextMalet style={styles.cardModel} numberOfLines={1}>
                            {connection.model}
                          </TextMalet>
                          <TextMalet style={styles.cardKey}>
                            •••• {connection.apiKeyLast4}
                          </TextMalet>
                        </View>
                      </TouchableOpacity>

                      <View style={styles.cardActions}>
                        {!connection.isDefault ? (
                          <TouchableOpacity
                            style={styles.iconAction}
                            onPress={() => void handleSetDefault(connection)}
                            accessibilityRole="button"
                            accessibilityLabel={t('providers.setDefault')}
                          >
                            <Feather name="star" size={14} color="#71717a" />
                          </TouchableOpacity>
                        ) : null}
                        <TouchableOpacity
                          style={styles.iconAction}
                          onPress={() => void handleTest(connection)}
                          disabled={testing}
                          accessibilityRole="button"
                          accessibilityLabel={t('providers.test')}
                        >
                          {testing ? (
                            <ActivityIndicator size="small" color="#71717a" />
                          ) : (
                            <Feather name="zap" size={14} color="#71717a" />
                          )}
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.iconAction}
                          onPress={() => openEdit(connection)}
                          accessibilityRole="button"
                          accessibilityLabel={t('providers.edit')}
                        >
                          <Feather name="edit-2" size={14} color="#71717a" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}

            {connections.length > 0 ? (
              <Button
                text={t('providers.add')}
                onPress={openCreate}
                icon={<Feather name="plus" size={14} color="#f4f4f5" />}
                style={styles.addButton}
              />
            ) : null}
          </ScrollView>
        )}
      </View>

      <ModalOptions
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        heightRatio={0.92}
      >
        <ScrollView
          style={styles.sheetScroll}
          contentContainerStyle={styles.sheetContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.sheetHeader}>
            <TextMalet style={styles.sheetTitle}>
              {editing ? t('providers.editTitle') : t('providers.newTitle')}
            </TextMalet>
            <TouchableOpacity
              onPress={() => setSheetOpen(false)}
              accessibilityRole="button"
              accessibilityLabel={t('providers.close')}
            >
              <Feather name="x" size={18} color="#71717a" />
            </TouchableOpacity>
          </View>

          <TextMalet style={styles.fieldLabel}>
            {t('providers.provider')}
          </TextMalet>
          <View style={styles.providerGrid}>
            {catalog.map((item) => {
              const selected = form.provider === item.kind;
              return (
                <TouchableOpacity
                  key={item.kind}
                  style={[
                    styles.providerOption,
                    selected && styles.providerOptionActive,
                    editing && !selected && styles.providerOptionDisabled,
                  ]}
                  onPress={() => selectProvider(item)}
                  disabled={Boolean(editing)}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityState={{ selected, disabled: Boolean(editing) }}
                >
                  <Feather
                    name={PROVIDER_ICONS[item.kind] ?? 'cpu'}
                    size={14}
                    color={selected ? '#18181b' : '#71717a'}
                  />
                  <TextMalet
                    style={[
                      styles.providerOptionText,
                      selected && styles.providerOptionTextActive,
                    ]}
                    numberOfLines={1}
                  >
                    {item.label}
                  </TextMalet>
                </TouchableOpacity>
              );
            })}
          </View>
          {editing ? (
            <TextMalet style={styles.hint}>
              {t('providers.providerLocked')}
            </TextMalet>
          ) : null}

          {selectedCatalog.docsUrl ? (
            <TouchableOpacity
              onPress={openDocs}
              style={styles.docsLink}
              accessibilityRole="link"
            >
              <TextMalet style={styles.docsLinkText}>
                {t('providers.getApiKey')}
              </TextMalet>
              <Feather name="external-link" size={11} color="#71717a" />
            </TouchableOpacity>
          ) : null}

          <TextMalet style={styles.fieldLabel}>
            {t('providers.format')}
          </TextMalet>
          <View style={styles.chipRow}>
            {(selectedCatalog.formats ?? ['openai']).map((format) => {
              const selected = form.format === format;
              return (
                <TouchableOpacity
                  key={format}
                  style={[styles.chip, selected && styles.chipActive]}
                  onPress={() => selectFormat(format)}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                >
                  <TextMalet
                    style={[
                      styles.chipText,
                      selected && styles.chipTextActive,
                    ]}
                  >
                    {format === 'anthropic'
                      ? t('providers.formatAnthropic')
                      : t('providers.formatOpenai')}
                  </TextMalet>
                </TouchableOpacity>
              );
            })}
          </View>

          <InputField
            label={t('providers.label')}
            placeholder={t('providers.labelPlaceholder')}
            value={form.label}
            onChangeText={(value) =>
              setForm((prev) => ({ ...prev, label: value }))
            }
            autoCapitalize="words"
          />

          <InputField
            label={t('providers.apiKey')}
            placeholder={
              editing
                ? t('providers.apiKeyKeep', { last4: editing.apiKeyLast4 })
                : t('providers.apiKeyPlaceholder')
            }
            value={form.apiKey}
            onChangeText={(value) =>
              setForm((prev) => ({ ...prev, apiKey: value }))
            }
            secureTextEntry
            autoCapitalize="none"
          />
          {editing ? (
            <TextMalet style={styles.hint}>
              {t('providers.apiKeyKeep', { last4: editing.apiKeyLast4 })}
            </TextMalet>
          ) : null}

          <InputField
            label={t('providers.baseUrl')}
            placeholder={t('providers.baseUrlPlaceholder')}
            value={form.baseUrl}
            onChangeText={(value) =>
              setForm((prev) => ({ ...prev, baseUrl: value }))
            }
            autoCapitalize="none"
          />

          <InputField
            label={t('providers.model')}
            placeholder={t('providers.modelPlaceholder')}
            value={form.model}
            onChangeText={(value) =>
              setForm((prev) => ({ ...prev, model: value }))
            }
            autoCapitalize="none"
          />

          {editing ? (
            <TouchableOpacity
              style={styles.modelsButton}
              onPress={() => void loadModels(editing.id)}
              disabled={modelsLoading}
              accessibilityRole="button"
            >
              {modelsLoading ? (
                <ActivityIndicator size="small" color="#18181b" />
              ) : (
                <Feather name="list" size={13} color="#18181b" />
              )}
              <TextMalet style={styles.modelsButtonText}>
                {t('providers.loadModels')}
              </TextMalet>
            </TouchableOpacity>
          ) : (
            <TextMalet style={styles.hint}>
              {t('providers.modelsHint')}
            </TextMalet>
          )}

          {models.length > 0 ? (
            <View style={styles.modelChips}>
              {models.slice(0, 16).map((model) => {
                const selected = form.model === model.id;
                return (
                  <TouchableOpacity
                    key={model.id}
                    style={[
                      styles.modelChip,
                      selected && styles.modelChipActive,
                    ]}
                    onPress={() =>
                      setForm((prev) => ({ ...prev, model: model.id }))
                    }
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                  >
                    <TextMalet
                      style={[
                        styles.modelChipText,
                        selected && styles.modelChipTextActive,
                      ]}
                      numberOfLines={1}
                    >
                      {model.id}
                    </TextMalet>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : null}

          <View style={styles.switchRow}>
            <View style={styles.switchCopy}>
              <TextMalet style={styles.switchLabel}>
                {t('providers.default')}
              </TextMalet>
              <TextMalet style={styles.hint}>
                {t('providers.defaultHint')}
              </TextMalet>
            </View>
            <Switch
              value={form.isDefault}
              onValueChange={(value) =>
                setForm((prev) => ({ ...prev, isDefault: value }))
              }
              trackColor={{ false: '#d4d4d8', true: '#18181b' }}
              thumbColor="#ffffff"
            />
          </View>

          <Button
            text={saving ? t('providers.saving') : t('providers.save')}
            onPress={() => void handleSave()}
            loading={saving}
            style={styles.submit}
          />

          {editing ? (
            <Button
              text={t('providers.delete')}
              onPress={handleDelete}
              variant="chip"
              style={styles.deleteButton}
              labelStyle={styles.deleteButtonLabel}
            />
          ) : null}
        </ScrollView>
      </ModalOptions>
    </LayoutAuthenticated>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 6,
    paddingBottom: 14,
  },
  headerButton: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCopy: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    color: '#18181b',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  subtitle: {
    marginTop: 2,
    color: '#a1a1aa',
    fontSize: 11,
    lineHeight: 15,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
    gap: 12,
  },
  errorCard: {
    padding: 12,
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 12,
    backgroundColor: '#fef2f2',
    gap: 8,
  },
  errorText: {
    color: '#b91c1c',
    fontSize: 12,
    lineHeight: 17,
  },
  retryButton: {
    alignSelf: 'flex-start',
  },
  retryText: {
    color: '#b91c1c',
    fontSize: 12,
    fontWeight: '600',
  },
  empty: {
    alignItems: 'center',
    paddingTop: 48,
    paddingHorizontal: 20,
  },
  emptyIcon: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 16,
    backgroundColor: '#fafafa',
  },
  emptyTitle: {
    marginTop: 16,
    color: '#18181b',
    fontSize: 15,
    fontWeight: '700',
  },
  emptyText: {
    marginTop: 6,
    color: '#a1a1aa',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  emptyButton: {
    marginTop: 20,
  },
  list: {
    gap: 10,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderWidth: 1,
    borderColor: '#ececef',
    borderRadius: 16,
    backgroundColor: '#ffffff',
  },
  cardDefault: {
    borderColor: '#18181b',
  },
  cardMain: {
    flex: 1,
    flexDirection: 'row',
    gap: 11,
    padding: 13,
    minWidth: 0,
  },
  cardIcon: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 10,
    backgroundColor: '#fafafa',
  },
  cardCopy: {
    flex: 1,
    minWidth: 0,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  cardTitle: {
    flexShrink: 1,
    color: '#18181b',
    fontSize: 13,
    fontWeight: '700',
  },
  defaultBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: '#f4f4f5',
  },
  defaultBadgeText: {
    color: '#52525b',
    fontFamily: 'monospace',
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  cardMeta: {
    marginTop: 2,
    color: '#a1a1aa',
    fontSize: 10,
  },
  cardModel: {
    marginTop: 5,
    color: '#3f3f46',
    fontFamily: 'monospace',
    fontSize: 10.5,
  },
  cardKey: {
    marginTop: 2,
    color: '#a1a1aa',
    fontFamily: 'monospace',
    fontSize: 9.5,
  },
  cardActions: {
    justifyContent: 'center',
    gap: 2,
    paddingRight: 8,
  },
  iconAction: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButton: {
    marginTop: 6,
  },
  sheetScroll: {
    flex: 1,
  },
  sheetContent: {
    paddingBottom: 28,
    gap: 10,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  sheetTitle: {
    color: '#18181b',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  fieldLabel: {
    marginTop: 4,
    color: '#71717a',
    fontSize: 11,
    fontWeight: '600',
  },
  providerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  providerOption: {
    flexBasis: '48%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 10,
    backgroundColor: '#ffffff',
  },
  providerOptionActive: {
    borderColor: '#18181b',
    backgroundColor: '#fafafa',
  },
  providerOptionDisabled: {
    opacity: 0.35,
  },
  providerOptionText: {
    flex: 1,
    color: '#52525b',
    fontSize: 11.5,
    fontWeight: '500',
  },
  providerOptionTextActive: {
    color: '#18181b',
    fontWeight: '600',
  },
  docsLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    paddingVertical: 2,
  },
  docsLinkText: {
    color: '#71717a',
    fontSize: 10.5,
    fontWeight: '600',
  },
  chipRow: {
    flexDirection: 'row',
    gap: 7,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 999,
    backgroundColor: '#ffffff',
  },
  chipActive: {
    borderColor: '#18181b',
    backgroundColor: '#18181b',
  },
  chipText: {
    color: '#52525b',
    fontSize: 11,
    fontWeight: '600',
  },
  chipTextActive: {
    color: '#ffffff',
  },
  hint: {
    color: '#a1a1aa',
    fontSize: 10,
    lineHeight: 14,
  },
  modelsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  modelsButtonText: {
    color: '#18181b',
    fontSize: 11,
    fontWeight: '600',
  },
  modelChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
  },
  modelChip: {
    maxWidth: '100%',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 999,
    backgroundColor: '#ffffff',
  },
  modelChipActive: {
    borderColor: '#18181b',
    backgroundColor: '#f4f4f5',
  },
  modelChipText: {
    color: '#52525b',
    fontFamily: 'monospace',
    fontSize: 9.5,
  },
  modelChipTextActive: {
    color: '#18181b',
    fontWeight: '600',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 6,
    paddingVertical: 4,
  },
  switchCopy: {
    flex: 1,
    minWidth: 0,
  },
  switchLabel: {
    color: '#18181b',
    fontSize: 12.5,
    fontWeight: '600',
  },
  submit: {
    marginTop: 8,
  },
  deleteButton: {
    backgroundColor: '#fef2f2',
  },
  deleteButtonLabel: {
    color: '#b91c1c',
  },
});
