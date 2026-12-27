import TextMalet from '@/components/TextMalet/TextMalet';
import ProviderLogo from '@/components/malet-ai/ProviderLogo';
import type {
  AiModelInfo,
  AiProviderConnection,
} from '@/shared/services/ai/ai-providers.service';
import { Feather } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';

export interface ModelSelection {
  providerConfigId: string;
  providerLabel: string;
  model: string;
}

interface ModelDropdownProps {
  visible: boolean;
  providers: AiProviderConnection[];
  selected: ModelSelection | null;
  models: Record<string, AiModelInfo[]>;
  loadingProviderId: string | null;
  onClose: () => void;
  onSelect: (selection: ModelSelection) => void;
  onExpand: (providerId: string) => void;
  onManage: () => void;
}

export default function ModelDropdown({
  visible,
  providers,
  selected,
  models,
  loadingProviderId,
  onClose,
  onSelect,
  onExpand,
  onManage,
}: ModelDropdownProps) {
  const { t } = useTranslation('ai');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setExpandedId(null);
    }
  }, [visible]);

  if (!visible) return null;

  const expanded = providers.find(
    (provider) => provider.id === expandedId
  ) ?? null;
  const expandedModels = expanded ? models[expanded.id] : undefined;
  const expandedLoading =
    expanded !== null && loadingProviderId === expanded.id;

  return (
    <View style={styles.root} pointerEvents="box-none">
      <Pressable style={styles.backdrop} onPress={onClose} />

      <View style={styles.panel}>
        <View style={styles.header}>
          <TextMalet style={styles.title}>
            {expanded ? expanded.label : t('modelSelector.title')}
          </TextMalet>
          <TouchableOpacity
            onPress={onClose}
            style={styles.closeButton}
            accessibilityRole="button"
            accessibilityLabel={t('providers.close')}
          >
            <Feather name="x" size={16} color="#71717a" />
          </TouchableOpacity>
        </View>

        {expanded ? (
          <>
            <TouchableOpacity
              style={styles.backRow}
              onPress={() => setExpandedId(null)}
              accessibilityRole="button"
            >
              <Feather name="chevron-left" size={14} color="#52525b" />
              <TextMalet style={styles.backText}>
                {t('modelSelector.providers')}
              </TextMalet>
            </TouchableOpacity>

            {expandedLoading ? (
              <View style={styles.loading}>
                <ActivityIndicator size="small" color="#18181b" />
                <TextMalet style={styles.loadingText}>
                  {t('modelSelector.loadingModels')}
                </TextMalet>
              </View>
            ) : expandedModels && expandedModels.length > 0 ? (
              <ScrollView
                style={styles.list}
                showsVerticalScrollIndicator={false}
              >
                {expandedModels.map((model) => {
                  const isSelected =
                    selected?.providerConfigId === expanded.id &&
                    selected.model === model.id;
                  return (
                    <TouchableOpacity
                      key={model.id}
                      style={[styles.modelRow, isSelected && styles.modelRowActive]}
                      onPress={() =>
                        onSelect({
                          providerConfigId: expanded.id,
                          providerLabel: expanded.label,
                          model: model.id,
                        })
                      }
                      activeOpacity={0.7}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                    >
                      <View style={styles.modelCopy}>
                        <TextMalet style={styles.modelText} numberOfLines={1}>
                          {model.id}
                        </TextMalet>
                        {model.name ? (
                          <TextMalet style={styles.modelName} numberOfLines={1}>
                            {model.name}
                          </TextMalet>
                        ) : null}
                      </View>
                      {isSelected ? (
                        <Feather name="check" size={14} color="#15803d" />
                      ) : null}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            ) : (
              <View style={styles.empty}>
                <TextMalet style={styles.emptyText}>
                  {t('modelSelector.noModels')}
                </TextMalet>
                <TouchableOpacity
                  style={styles.configuredOption}
                  onPress={() =>
                    onSelect({
                      providerConfigId: expanded.id,
                      providerLabel: expanded.label,
                      model: expanded.model,
                    })
                  }
                  activeOpacity={0.7}
                >
                  <Feather name="check" size={13} color="#18181b" />
                  <TextMalet style={styles.configuredText} numberOfLines={1}>
                    {t('modelSelector.useConfigured', {
                      model: expanded.model,
                    })}
                  </TextMalet>
                </TouchableOpacity>
              </View>
            )}
          </>
        ) : providers.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Feather name="cpu" size={20} color="#71717a" />
            </View>
            <TextMalet style={styles.emptyText}>
              {t('modelSelector.empty')}
            </TextMalet>
            <TouchableOpacity
              style={styles.connectButton}
              onPress={onManage}
              activeOpacity={0.75}
            >
              <Feather name="plus" size={13} color="#ffffff" />
              <TextMalet style={styles.connectText}>
                {t('modelSelector.connect')}
              </TextMalet>
            </TouchableOpacity>
          </View>
        ) : (
          <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
            {providers.map((provider) => {
              const isCurrent = selected?.providerConfigId === provider.id;
              return (
                <TouchableOpacity
                  key={provider.id}
                  style={styles.providerRow}
                  onPress={() => {
                    setExpandedId(provider.id);
                    onExpand(provider.id);
                  }}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                >
                  <View style={styles.providerIcon}>
                    <ProviderLogo kind={provider.provider} size={20} />
                  </View>
                  <View style={styles.providerCopy}>
                    <View style={styles.providerTitleRow}>
                      <TextMalet
                        style={styles.providerTitle}
                        numberOfLines={1}
                      >
                        {provider.label}
                      </TextMalet>
                      {provider.isDefault ? (
                        <View style={styles.badge}>
                          <TextMalet style={styles.badgeText}>
                            {t('modelSelector.default')}
                          </TextMalet>
                        </View>
                      ) : null}
                      {isCurrent ? (
                        <Feather name="check" size={13} color="#15803d" />
                      ) : null}
                    </View>
                    <TextMalet style={styles.providerMeta} numberOfLines={1}>
                      {provider.format === 'anthropic'
                        ? t('modelSelector.anthropic')
                        : t('modelSelector.openai')}
                      {' · '}
                      {isCurrent && selected ? selected.model : provider.model}
                    </TextMalet>
                  </View>
                  <Feather name="chevron-right" size={14} color="#a1a1aa" />
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        <TouchableOpacity
          style={styles.footer}
          onPress={onManage}
          activeOpacity={0.7}
          accessibilityRole="button"
        >
          <Feather name="settings" size={12} color="#71717a" />
          <TextMalet style={styles.footerText}>
            {t('modelSelector.manage')}
          </TextMalet>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 40,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(24, 24, 27, 0.08)',
  },
  panel: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 78,
    maxHeight: 430,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#ece9f6',
    borderRadius: 16,
    backgroundColor: '#ffffff',
    shadowColor: '#4c1d95',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 6,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingTop: 13,
    paddingBottom: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f1f2',
  },
  title: {
    color: '#18181b',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  closeButton: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    maxHeight: 330,
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 6,
  },
  backText: {
    color: '#71717a',
    fontSize: 10.5,
    fontWeight: '600',
  },
  providerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f6f6f7',
  },
  providerIcon: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#ececef',
    borderRadius: 9,
    backgroundColor: '#fafafa',
  },
  providerCopy: {
    flex: 1,
    minWidth: 0,
  },
  providerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  providerTitle: {
    flexShrink: 1,
    color: '#18181b',
    fontSize: 12.5,
    fontWeight: '600',
  },
  providerMeta: {
    marginTop: 2,
    color: '#a1a1aa',
    fontFamily: 'monospace',
    fontSize: 9.5,
  },
  badge: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 999,
    backgroundColor: '#f4f4f5',
  },
  badgeText: {
    color: '#52525b',
    fontFamily: 'monospace',
    fontSize: 7.5,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  modelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#f6f6f7',
  },
  modelRowActive: {
    backgroundColor: '#fafafa',
  },
  modelCopy: {
    flex: 1,
    minWidth: 0,
  },
  modelText: {
    color: '#18181b',
    fontFamily: 'monospace',
    fontSize: 11,
  },
  modelName: {
    marginTop: 1,
    color: '#a1a1aa',
    fontSize: 9.5,
  },
  loading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 16,
  },
  loadingText: {
    color: '#a1a1aa',
    fontSize: 10.5,
  },
  empty: {
    alignItems: 'center',
    padding: 20,
    gap: 10,
  },
  emptyIcon: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 14,
    backgroundColor: '#fafafa',
  },
  emptyText: {
    color: '#a1a1aa',
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
  },
  connectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#18181b',
  },
  connectText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '600',
  },
  configuredOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 9,
    backgroundColor: '#ffffff',
  },
  configuredText: {
    flexShrink: 1,
    color: '#18181b',
    fontFamily: 'monospace',
    fontSize: 9.5,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#f1f1f2',
    backgroundColor: '#fafafa',
  },
  footerText: {
    color: '#71717a',
    fontSize: 10,
    fontWeight: '600',
  },
});
