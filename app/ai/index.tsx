import {
  SkeletonBlock,
  SkeletonShimmer,
} from '@/components/cuaderno/Skeletons';
import { ThinkingDots } from '@/components/malet-ai/AgentLoading';
import ConversationHistorySheet from '@/components/malet-ai/ConversationHistorySheet';
import HarnessMessage from '@/components/malet-ai/HarnessMessage';
import ModelDropdown, {
  type ModelSelection,
} from '@/components/malet-ai/ModelDropdown';
import ModalOptions from '@/components/shared/ModalOptions';
import TextMalet from '@/components/TextMalet/TextMalet';
import { useAgentRun } from '@/shared/hooks/useAgentRun';
import { useMockAgent, type MockScenarioId } from '@/shared/hooks/useMockAgent';
import { mapConversationToChat } from '@/shared/services/ai/ai-conversation.mapper';
import {
  createAiConversation,
  getAiConversation,
  updateAiConversation,
  type AiConversation,
} from '@/shared/services/ai/ai-conversations.service';
import {
  getAiProviderModels,
  getAiProviders,
  type AiModelInfo,
  type AiProviderConnection,
} from '@/shared/services/ai/ai-providers.service';
import { getRun, toAgentApprovals } from '@/shared/services/ai/ai-runs.service';
import { sendFeedback } from '@/shared/services/ai/ai.service';
import type { AgentApproval } from '@/shared/services/ai/ai.types';
import { useAccountStore } from '@/shared/stores/useAccountStore';
import { useAuthStore } from '@/shared/stores/useAuthStore';
import { useNotesStore } from '@/shared/stores/useNotesStore';
import { useSubscriptionsStore } from '@/shared/stores/useSubscriptionsStore';
import { useTagStore } from '@/shared/stores/useTagStore';
import { useToastStore } from '@/shared/stores/useToastStore';
import IconAt from '@/svgs/dashboard/IconAt';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
} from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function AIAgentScreen() {
  const { t, i18n } = useTranslation('ai');
  const [inputText, setInputText] = React.useState('');
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const [keyboardVisible, setKeyboardVisible] = React.useState(false);
  const [mockMode, setMockMode] = React.useState(false);
  const [modelDropdownOpen, setModelDropdownOpen] = React.useState(false);
  const [historyOpen, setHistoryOpen] = React.useState(false);
  const [activeConversationId, setActiveConversationId] = React.useState<
    string | null
  >(null);
  const [isPreparingChat, setIsPreparingChat] = React.useState(false);
  const [providers, setProviders] = React.useState<AiProviderConnection[]>([]);
  const [providerModels, setProviderModels] = React.useState<
    Record<string, AiModelInfo[]>
  >({});
  const [loadingProviderId, setLoadingProviderId] = React.useState<
    string | null
  >(null);
  const [selection, setSelection] = React.useState<ModelSelection | null>(
    null
  );
  const listRef = useRef<FlatList>(null);
  const startingChatRef = useRef(false);
  const nearBottomRef = useRef(true);
  const addToast = useToastStore((state) => state.add);

  const user = useAuthStore((state) => state.user);
  const selectedAccount = useAccountStore((state) => state.selectedAccount);
  const accounts = useAccountStore((state) => state.accounts);
  const getAllAccounts = useAccountStore(
    (state) => state.getAllAccountsByUserId
  );
  const subscriptions = useSubscriptionsStore((state) => state.subscriptions);
  const upcoming = useSubscriptionsStore((state) => state.upcoming);
  const loadSubscriptions = useSubscriptionsStore(
    (state) => state.loadSubscriptions
  );
  const loadUpcoming = useSubscriptionsStore((state) => state.loadUpcoming);
  const notes = useNotesStore((state) => state.notes);
  const loadNotes = useNotesStore((state) => state.loadNotes);
  const tags = useTagStore((state) => state.tags);
  const loadTags = useTagStore((state) => state.loadTags);

  const activeSubscriptions = useMemo(
    () => subscriptions.filter((item) => item.status === 'active'),
    [subscriptions]
  );

  const mockContext = useMemo(
    () => ({
      language: i18n.language.startsWith('en')
        ? ('en' as const)
        : ('es' as const),
      userName: user?.name ?? null,
      accountName: selectedAccount?.name ?? null,
      balance: selectedAccount
        ? `${selectedAccount.balance.toFixed(2)} ${selectedAccount.currency}`
        : null,
      accounts: accounts.length,
      activeSubscriptions: activeSubscriptions.length,
      subscriptions: activeSubscriptions.map((item) => ({
        name: item.name,
        amount: item.amount,
        currency: item.currency,
        next_charge_date: item.next_charge_date,
      })),
      upcoming: upcoming.map((item) => ({
        name: item.name,
        amount: item.amount,
        currency: item.currency,
        next_charge_date: item.next_charge_date,
      })),
      notes: notes.length,
      noteTitles: notes.slice(0, 5).map((note) => note.title),
      tags: tags.length,
      tagNames: tags.slice(0, 8).map((tag) => tag.name),
    }),
    [
      accounts.length,
      activeSubscriptions,
      i18n.language,
      notes,
      selectedAccount,
      tags,
      upcoming,
      user?.name,
    ]
  );

  const agentRun = useAgentRun();
  const mockAgent = useMockAgent(mockContext);
  const demoEnabled = __DEV__ && mockMode;
  const chat = demoEnabled ? mockAgent : agentRun;

  const {
    messages: chatMessages,
    isLoading: isTyping,
    error: aiError,
    canSendMessage,
  } = chat;
  const canSubmit = canSendMessage && !isPreparingChat;
  const hasPendingApprovals = !demoEnabled && agentRun.approvals.length > 0;
  const composerPlaceholder = isTyping
    ? t('input.placeholderGenerating')
    : hasPendingApprovals
      ? t('input.placeholderApproval')
      : t('input.placeholder');

  // Referencias estables para que los mensajes memoizados no se re-rendericen
  // en cada delta de streaming.
  const chatMessagesRef = useRef(chatMessages);
  const agentRunRef = useRef(agentRun);
  const mockAgentRef = useRef(mockAgent);

  useEffect(() => {
    chatMessagesRef.current = chatMessages;
    agentRunRef.current = agentRun;
    mockAgentRef.current = mockAgent;
  });

  useEffect(() => {
    void getAllAccounts({ refresh: false });
    void loadSubscriptions();
    void loadUpcoming();
    void loadNotes({ useCache: true });
    void loadTags();
  }, [
    getAllAccounts,
    loadNotes,
    loadSubscriptions,
    loadTags,
    loadUpcoming,
  ]);

  useEffect(() => {
    const show = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      () => {
        setKeyboardVisible(true);
        setModelDropdownOpen(false);
      }
    );
    const hide = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setKeyboardVisible(false)
    );

    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const loadProviders = useCallback(async () => {
    try {
      const data = await getAiProviders();
      setProviders(data.connections);
      setSelection((current) => {
        if (current) {
          const still = data.connections.find(
            (provider) => provider.id === current.providerConfigId
          );
          if (still) {
            return { ...current, providerLabel: still.label };
          }
        }
        const fallback =
          data.connections.find((provider) => provider.isDefault) ??
          data.connections[0];
        return fallback
          ? {
              providerConfigId: fallback.id,
              providerLabel: fallback.label,
              model: fallback.model,
            }
          : null;
      });
    } catch {
      // El dropdown mostrará el estado vacío.
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadProviders();
    }, [loadProviders])
  );

  const handleExpandProvider = useCallback(
    async (providerId: string) => {
      if (providerModels[providerId]) return;
      setLoadingProviderId(providerId);
      try {
        const response = await getAiProviderModels(providerId);
        setProviderModels((current) => ({
          ...current,
          [providerId]: response.data,
        }));
      } catch {
        setProviderModels((current) => ({
          ...current,
          [providerId]: [],
        }));
      } finally {
        setLoadingProviderId(null);
      }
    },
    [providerModels]
  );

  const handleSelectModel = useCallback(
    (next: ModelSelection) => {
      setSelection(next);
      setModelDropdownOpen(false);
      if (activeConversationId && !demoEnabled) {
        void updateAiConversation(activeConversationId, {
          providerConfigId: next.providerConfigId,
          model: next.model,
        }).catch(() => {
          // El próximo run enviará igualmente el proveedor/modelo elegidos.
        });
      }
    },
    [activeConversationId, demoEnabled]
  );

  const handleOpenProviders = useCallback(() => {
    setModelDropdownOpen(false);
    router.push('/ai/providers');
  }, []);

  const sendPrompt = useCallback(
    async (text: string) => {
      const prompt = text.trim();
      if (
        !prompt ||
        !canSendMessage ||
        isPreparingChat ||
        startingChatRef.current
      ) {
        return;
      }
      setModelDropdownOpen(false);

      nearBottomRef.current = true;
      setModelDropdownOpen(false);

      if (demoEnabled) {
        setInputText('');
        await mockAgent.sendMessage(prompt);
        return;
      }

      startingChatRef.current = true;
      setIsPreparingChat(true);
      setInputText('');
      try {
        let conversationId = activeConversationId;
        if (!conversationId) {
          const created = await createAiConversation({
            providerConfigId: selection?.providerConfigId,
            model: selection?.model,
          });
          conversationId = created.id;
          setActiveConversationId(created.id);
        }

        await agentRun.sendMessage(prompt, {
          conversationId,
          providerConfigId: selection?.providerConfigId,
          model: selection?.model,
          locale: i18n.language.startsWith('en') ? 'en' : 'es',
          maxTokens: 4096,
          temperature: 0.5,
        });
      } catch (error) {
        setInputText((current) => (current.length === 0 ? prompt : current));
        addToast({
          type: 'error',
          message:
            error instanceof Error ? error.message : t('history.errorCreate'),
        });
      } finally {
        startingChatRef.current = false;
        setIsPreparingChat(false);
      }
    },
    [
      activeConversationId,
      addToast,
      agentRun,
      canSendMessage,
      demoEnabled,
      i18n.language,
      isPreparingChat,
      mockAgent,
      selection,
      t,
    ]
  );

  const handleSend = useCallback(() => {
    void sendPrompt(inputText);
  }, [inputText, sendPrompt]);

  const handleFeedback = useCallback(
    async (messageId: string, type: 'like' | 'dislike') => {
      if (demoEnabled) {
        addToast({
          type: 'success',
          message:
            type === 'like'
              ? t('feedback.thanksLike')
              : t('feedback.thanksReport'),
          duration: 2200,
        });
        return;
      }

      const target = chatMessagesRef.current.find(
        (message) => message.id === messageId
      );
      const stableId = target?.runId ?? messageId;
      try {
        await sendFeedback(stableId, type, target?.runId);
        addToast({
          type: 'success',
          message:
            type === 'like'
              ? t('feedback.thanksLike')
              : t('feedback.thanksReport'),
          duration: 2200,
        });
      } catch {
        addToast({
          type: 'error',
          message: t('feedback.error'),
          duration: 2200,
        });
      }
    },
    [addToast, demoEnabled, t]
  );

  const handleRetry = useCallback(
    (messageId: string) => {
      const runner = demoEnabled
        ? mockAgentRef.current
        : agentRunRef.current;
      void runner.retryMessage(messageId);
    },
    [demoEnabled]
  );

  const handleApproval = useCallback(
    (approvalId: string, decision: 'approve' | 'reject') =>
      agentRunRef.current.decideApproval(approvalId, decision),
    []
  );

  const handleStop = useCallback(() => {
    if (demoEnabled) {
      mockAgentRef.current.clearMessages();
      return;
    }
    void agentRunRef.current.cancel();
  }, [demoEnabled]);

  const handleOpenHistory = useCallback(() => {
    setModelDropdownOpen(false);
    setSettingsOpen(false);
    setHistoryOpen(true);
  }, []);

  const handleNewChat = useCallback(() => {
    agentRun.clearMessages();
    mockAgent.clearMessages();
    setActiveConversationId(null);
    setInputText('');
    setModelDropdownOpen(false);
  }, [agentRun, mockAgent]);

  const handleOpenConversation = useCallback(
    async (conversation: AiConversation) => {
      if (startingChatRef.current) return;
      if (agentRun.isLoading) {
        await agentRun.cancel();
      }

      try {
        const detail = await getAiConversation(conversation.id);
        const pendingByRun: Record<string, AgentApproval[]> = {};
        const awaitingRuns = detail.runs.filter(
          (entry) => entry.run.status === 'awaiting_approval'
        );

        await Promise.all(
          awaitingRuns.map(async (entry) => {
            try {
              const run = await getRun(entry.run.id);
              pendingByRun[entry.run.id] = toAgentApprovals(
                run.pendingApprovals
              );
            } catch {
              // La conversación se restaura igualmente sin la aprobación.
            }
          })
        );

        const locale = i18n.language.startsWith('en') ? 'en' : 'es';
        const restored = mapConversationToChat(
          detail,
          pendingByRun,
          locale
        );
        agentRun.restoreChat(restored.messages, {
          runId: restored.activeRunId,
          assistantId: restored.activeAssistantId,
          approvals: restored.approvals,
          locale,
        });
        setActiveConversationId(detail.conversation.id);
        setMockMode(false);
        setInputText('');
        setModelDropdownOpen(false);
        setSettingsOpen(false);
        setHistoryOpen(false);

        const providerConfigId = detail.conversation.providerConfigId;
        const providerModel =
          detail.conversation.model ??
          providers.find((item) => item.id === providerConfigId)?.model;
        if (providerConfigId && providerModel) {
          const provider = providers.find(
            (item) => item.id === providerConfigId
          );
          setSelection({
            providerConfigId,
            providerLabel: provider?.label ?? providerConfigId,
            model: providerModel,
          });
        }
      } catch (error) {
        addToast({
          type: 'error',
          message:
            error instanceof Error ? error.message : t('history.errorOpen'),
        });
      }
    },
    [addToast, agentRun, i18n.language, providers, t]
  );

  const handleConversationDeleted = useCallback(
    (conversationId: string) => {
      if (conversationId !== activeConversationId) return;
      setActiveConversationId(null);
      agentRun.clearMessages();
    },
    [activeConversationId, agentRun]
  );

  const handleRunScenario = (id: MockScenarioId) => {
    setSettingsOpen(false);
    setInputText('');
    void mockAgent.sendScenario(id);
  };

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { layoutMeasurement, contentOffset, contentSize } =
        event.nativeEvent;
      nearBottomRef.current =
        contentSize.height - (contentOffset.y + layoutMeasurement.height) < 96;
    },
    []
  );

  const handleContentSizeChange = useCallback(() => {
    if (!nearBottomRef.current) return;
    listRef.current?.scrollToEnd({ animated: false });
  }, []);

  useEffect(() => {
    if (chatMessages.length === 0) return;
    nearBottomRef.current = true;
    const timer = setTimeout(() => {
      listRef.current?.scrollToEnd({ animated: true });
    }, 60);
    return () => clearTimeout(timer);
  }, [chatMessages.length]);

  const renderMessage = useCallback(
    ({ item }: { item: (typeof chatMessages)[number] }) => (
      <HarnessMessage
        message={item}
        onRetry={handleRetry}
        onFeedback={handleFeedback}
        onApproval={handleApproval}
      />
    ),
    [handleApproval, handleFeedback, handleRetry]
  );

  const renderFooter = useCallback(() => {
    if (!isPreparingChat) return null;
    return (
      <View style={styles.preparing}>
        <ThinkingDots label={t('preparing')} />
        <SkeletonShimmer style={styles.preparingShimmer}>
          <SkeletonBlock h={8} w="88%" r={4} />
          <SkeletonBlock h={8} w="72%" r={4} />
          <SkeletonBlock h={8} w="54%" r={4} />
        </SkeletonShimmer>
      </View>
    );
  }, [isPreparingChat, t]);

  return (
    <LinearGradient
      colors={['#f7f4ff', '#ffffff', '#ffffff']}
      locations={[0, 0.22, 1]}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
      style={styles.root}
    >
      <StatusBar backgroundColor="#f7f4ff" barStyle="dark-content" />
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.shell}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={16}
        >
          <View style={styles.header}>
            <View style={styles.headerSide}>
              <TouchableOpacity
                style={styles.backButton}
                onPress={() => router.back()}
                accessibilityRole="button"
                accessibilityLabel={t('header.back')}
              >
                <Feather name="arrow-left" size={20} color="#18181b" />
              </TouchableOpacity>
            </View>

            <View style={styles.headerLogo}>
              <LinearGradient
                colors={['#ede9fe', '#f5f3ff']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.logoBadge}
              >
                <IconAt width={21} height={21} fill="#18181b" />
              </LinearGradient>
            </View>

            <View style={[styles.headerSide, styles.headerActions]}>
              <TouchableOpacity
                style={styles.historyButton}
                onPress={handleOpenHistory}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={t('history.open')}
              >
                <Feather name="clock" size={17} color="#52525b" />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.avatarButton}
                onPress={() => {
                  setModelDropdownOpen(false);
                  setSettingsOpen(true);
                }}
                accessibilityRole="button"
                accessibilityLabel={t('settings.title')}
              >
                <Image
                  source={
                    user?.avatar_url
                      ? { uri: user.avatar_url }
                      : require('@/assets/images/placeholders/placeholder_avatar.png')
                  }
                  style={styles.avatar}
                />
              </TouchableOpacity>
            </View>
          </View>

          {chatMessages.length === 0 ? (
            <ScrollView
              style={styles.flex}
              contentContainerStyle={styles.welcome}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <TextMalet style={styles.heroTitle}>
                {t('welcome.title')}
              </TextMalet>
              <TextMalet style={styles.heroText}>
                {t('welcome.subtitle')}
              </TextMalet>

              <TextMalet style={styles.sectionLabel}>
                {t('welcome.quickTitle')}
              </TextMalet>
              <View style={styles.quickGrid}>
                {(
                  [
                    ['finance', 'credit-card'],
                    ['subscriptions', 'repeat'],
                    ['notes', 'file-text'],
                    ['tags', 'tag'],
                  ] as const
                ).map(([key, icon]) => (
                  <TouchableOpacity
                    key={key}
                    style={styles.quickCard}
                    onPress={() => void sendPrompt(t(`quick.${key}.prompt`))}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel={t(`quick.${key}.title`)}
                  >
                    <View style={styles.quickTop}>
                      <Feather name={icon} size={13} color="#8b5cf6" />
                      <Feather name="arrow-up-right" size={12} color="#a1a1aa" />
                    </View>
                    <TextMalet style={styles.quickTitle}>
                      {t(`quick.${key}.title`)}
                    </TextMalet>
                    <TextMalet style={styles.quickText} numberOfLines={2}>
                      {t(`quick.${key}.description`)}
                    </TextMalet>
                  </TouchableOpacity>
                ))}
              </View>

              {isPreparingChat ? (
                <View style={styles.preparing}>
                  <ThinkingDots label={t('preparing')} />
                  <SkeletonShimmer style={styles.preparingShimmer}>
                    <SkeletonBlock h={8} w="88%" r={4} />
                    <SkeletonBlock h={8} w="72%" r={4} />
                    <SkeletonBlock h={8} w="54%" r={4} />
                  </SkeletonShimmer>
                </View>
              ) : (
                <View style={styles.capabilityNote}>
                  <Feather name="database" size={12} color="#a1a1aa" />
                  <TextMalet style={styles.capabilityText}>
                    {t('welcome.contextNote')}
                  </TextMalet>
                </View>
              )}
            </ScrollView>
          ) : (
            <FlatList
              ref={listRef}
              style={styles.flex}
              data={chatMessages}
              renderItem={renderMessage}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.messages}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              onScroll={handleScroll}
              scrollEventThrottle={16}
              onContentSizeChange={handleContentSizeChange}
              ListFooterComponent={renderFooter}
            />
          )}

          {aiError ? (
            <View style={styles.errorStrip}>
              <TextMalet style={styles.errorText}>{aiError}</TextMalet>
            </View>
          ) : null}

          <View
            style={[
              styles.composerWrap,
              keyboardVisible && styles.composerWrapKeyboard,
            ]}
          >
            <View style={styles.composer}>
              <TextInput
                style={styles.input}
                value={inputText}
                onChangeText={setInputText}
                placeholder={composerPlaceholder}
                placeholderTextColor="#a1a1aa"
                multiline
                maxLength={2000}
              />
              <View style={styles.composerFooter}>
                <TouchableOpacity
                  style={styles.modelChip}
                  onPress={() => {
                    setModelDropdownOpen((open) => !open);
                    void loadProviders();
                  }}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={t('modelSelector.title')}
                >
                  <View style={styles.modelDot} />
                  <TextMalet style={styles.modelText} numberOfLines={1}>
                    {demoEnabled
                      ? t('modelSelector.demo')
                      : selection
                        ? `${selection.providerLabel} · ${selection.model}`
                        : t('modelSelector.title')}
                  </TextMalet>
                  <Feather
                    name={modelDropdownOpen ? 'chevron-up' : 'chevron-down'}
                    size={10}
                    color="#52525b"
                  />
                </TouchableOpacity>
                {isTyping ? (
                  <TouchableOpacity
                    style={styles.stopButton}
                    onPress={handleStop}
                    activeOpacity={0.75}
                    accessibilityRole="button"
                    accessibilityLabel={t('input.stop')}
                  >
                    <View style={styles.stopIcon} />
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    style={[
                      styles.sendButton,
                      (!inputText.trim() || !canSubmit) &&
                        styles.sendButtonDisabled,
                    ]}
                    onPress={handleSend}
                    disabled={!inputText.trim() || !canSubmit}
                    activeOpacity={0.75}
                    accessibilityRole="button"
                    accessibilityLabel={t('input.send')}
                  >
                    {isPreparingChat ? (
                      <ActivityIndicator size="small" color="#a1a1aa" />
                    ) : (
                      <Feather
                        name="arrow-up"
                        size={16}
                        color={
                          inputText.trim() && canSubmit ? '#ffffff' : '#a1a1aa'
                        }
                      />
                    )}
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>

        <ModelDropdown
          visible={modelDropdownOpen}
          providers={providers}
          selected={selection}
          models={providerModels}
          loadingProviderId={loadingProviderId}
          onClose={() => setModelDropdownOpen(false)}
          onSelect={handleSelectModel}
          onExpand={(providerId) => void handleExpandProvider(providerId)}
          onManage={handleOpenProviders}
        />

        <ConversationHistorySheet
          visible={historyOpen}
          activeConversationId={activeConversationId}
          onClose={() => setHistoryOpen(false)}
          onSelect={handleOpenConversation}
          onDeleted={handleConversationDeleted}
        />

        <ModalOptions
          visible={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          heightRatio={0.78}
        >
          <ScrollView
            style={styles.settingsScroll}
            contentContainerStyle={styles.modelSheet}
            showsVerticalScrollIndicator={false}
          >
            <TextMalet style={styles.modelSheetTitle}>
              {t('settings.title')}
            </TextMalet>

            {__DEV__ ? (
              <View style={styles.settingsToggleRow}>
                <View style={styles.settingsToggleCopy}>
                  <TextMalet style={styles.settingsToggleTitle}>
                    {t('settings.demo')}
                  </TextMalet>
                  <TextMalet style={styles.settingsToggleHint}>
                    {t('settings.demoHint')}
                  </TextMalet>
                </View>
                <Switch
                  value={mockMode}
                  onValueChange={setMockMode}
                  trackColor={{ false: '#e4e4e7', true: '#18181b' }}
                  thumbColor="#ffffff"
                  ios_backgroundColor="#e4e4e7"
                />
              </View>
            ) : null}

            <TouchableOpacity
              style={styles.settingsAction}
              onPress={() => {
                setSettingsOpen(false);
                router.push('/ai/providers');
              }}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={t('providers.title')}
            >
              <Feather name="cpu" size={14} color="#52525b" />
              <TextMalet style={styles.settingsActionText}>
                {t('providers.title')}
              </TextMalet>
              <View style={styles.settingsActionSpacer} />
              <Feather name="chevron-right" size={14} color="#a1a1aa" />
            </TouchableOpacity>

            {demoEnabled ? (
              <>
                <TextMalet style={styles.settingsSection}>
                  {t('settings.scenarios')}
                </TextMalet>
                <View style={styles.scenarioGrid}>
                  {mockAgent.scenarios.map((scenario) => (
                    <TouchableOpacity
                      key={scenario.id}
                      style={styles.scenarioButton}
                      onPress={() => handleRunScenario(scenario.id)}
                      activeOpacity={0.7}
                      accessibilityRole="button"
                      accessibilityLabel={scenario.label}
                    >
                      <TextMalet style={styles.scenarioLabel}>
                        {scenario.label}
                      </TextMalet>
                      <TextMalet
                        style={styles.scenarioDescription}
                        numberOfLines={1}
                      >
                        {scenario.description}
                      </TextMalet>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            ) : null}

            <TouchableOpacity
              style={styles.settingsAction}
              onPress={handleOpenHistory}
              activeOpacity={0.7}
            >
              <Feather name="clock" size={14} color="#52525b" />
              <TextMalet style={styles.settingsActionText}>
                {t('history.title')}
              </TextMalet>
              <View style={styles.settingsActionSpacer} />
              <Feather name="chevron-right" size={14} color="#a1a1aa" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.settingsAction}
              onPress={() => {
                setSettingsOpen(false);
                handleNewChat();
              }}
              activeOpacity={0.7}
            >
              <Feather name="rotate-ccw" size={14} color="#52525b" />
              <TextMalet style={styles.settingsActionText}>
                {t('settings.newChat')}
              </TextMalet>
            </TouchableOpacity>

          </ScrollView>
        </ModalOptions>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  safe: {
    flex: 1,
  },
  shell: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: 'transparent',
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#eeeaf8',
    backgroundColor: 'transparent',
  },
  headerSide: {
    width: 76,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },
  backButton: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyButton: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 17,
  },
  headerLogo: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoBadge: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
  },
  avatarButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    overflow: 'hidden',
  },
  avatar: {
    width: '100%',
    height: '100%',
    backgroundColor: '#f4f4f5',
  },
  welcome: {
    paddingHorizontal: 20,
    paddingTop: 28,
    paddingBottom: 28,
  },
  heroTitle: {
    maxWidth: 320,
    marginTop: 10,
    color: '#0f172a',
    fontSize: 30,
    fontWeight: '700',
    letterSpacing: -1.1,
    lineHeight: 34,
  },
  heroText: {
    maxWidth: 330,
    marginTop: 10,
    color: '#71717a',
    fontSize: 13.5,
    lineHeight: 20,
  },
  sectionLabel: {
    marginTop: 28,
    marginBottom: 10,
    color: '#a1a1aa',
    fontFamily: 'monospace',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
  },
  quickCard: {
    flexBasis: '48%',
    flexGrow: 1,
    minHeight: 116,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e8e8eb',
    borderRadius: 12,
    backgroundColor: '#ffffff',
  },
  quickTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 17,
  },
  quickIndex: {
    color: '#a1a1aa',
    fontFamily: 'monospace',
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  quickTitle: {
    color: '#18181b',
    fontSize: 12.5,
    fontWeight: '700',
  },
  quickText: {
    marginTop: 4,
    color: '#71717a',
    fontSize: 11,
    lineHeight: 15,
  },
  capabilityNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 20,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#f1f1f2',
  },
  capabilityText: {
    color: '#a1a1aa',
    fontSize: 10.5,
  },
  messages: {
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 14,
  },
  preparing: {
    paddingTop: 2,
    paddingBottom: 8,
  },
  preparingShimmer: {
    gap: 8,
    paddingLeft: 22,
    paddingRight: 28,
    paddingTop: 6,
  },
  stopButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#18181b',
  },
  stopIcon: {
    width: 9,
    height: 9,
    borderRadius: 2,
    backgroundColor: '#ffffff',
  },
  errorStrip: {
    marginHorizontal: 16,
    marginBottom: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 8,
    backgroundColor: '#fef2f2',
  },
  errorText: {
    color: '#b91c1c',
    fontSize: 11,
  },
  followUps: {
    marginHorizontal: 12,
    marginBottom: 7,
    padding: 7,
    gap: 2,
    borderWidth: 1,
    borderColor: '#e8e8eb',
    borderRadius: 14,
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 9 },
    shadowOpacity: 0.07,
    shadowRadius: 18,
    elevation: 5,
  },
  followUpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 35,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  followUpText: {
    flex: 1,
    color: '#3f3f46',
    fontSize: 12,
    fontWeight: '500',
  },
  composerWrap: {
    paddingHorizontal: 12,
    paddingTop: 4,
    paddingBottom: 8,
    backgroundColor: '#ffffff',
  },
  composerWrapKeyboard: {
    paddingBottom: 32,
  },
  composer: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 8,
    borderWidth: 1,
    borderColor: '#ece9f6',
    borderRadius: 20,
    backgroundColor: '#ffffff',
    shadowColor: '#4c1d95',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 1,
  },
  input: {
    minHeight: 43,
    maxHeight: 120,
    paddingTop: 2,
    paddingBottom: 8,
    color: '#18181b',
    fontSize: 14,
    lineHeight: 20,
  },
  composerFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  modelChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 999,
    backgroundColor: '#f4f4f5',
  },
  modelDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#18181b',
  },
  modelText: {
    flexShrink: 1,
    color: '#18181b',
    fontFamily: 'monospace',
    fontSize: 9,
    fontWeight: '600',
  },
  modelSheet: {
    paddingTop: 4,
    paddingBottom: 10,
    gap: 8,
  },
  modelSheetTitle: {
    marginBottom: 8,
    color: '#a1a1aa',
    fontFamily: 'monospace',
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  settingsScroll: {
    flex: 1,
  },
  settingsToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 14,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 12,
    backgroundColor: '#fafafa',
  },
  settingsToggleCopy: {
    flex: 1,
    minWidth: 0,
  },
  settingsToggleTitle: {
    color: '#18181b',
    fontSize: 13,
    fontWeight: '600',
  },
  settingsToggleHint: {
    marginTop: 2,
    color: '#a1a1aa',
    fontSize: 10.5,
    lineHeight: 14,
  },
  settingsSection: {
    marginTop: 4,
    marginBottom: 6,
    color: '#71717a',
    fontSize: 11,
    fontWeight: '600',
  },
  scenarioGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginBottom: 10,
  },
  scenarioButton: {
    flexBasis: '48%',
    flexGrow: 1,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 10,
    backgroundColor: '#ffffff',
  },
  scenarioLabel: {
    color: '#18181b',
    fontSize: 11.5,
    fontWeight: '600',
  },
  scenarioDescription: {
    marginTop: 1,
    color: '#a1a1aa',
    fontSize: 9.5,
  },
  settingsAction: {
    minHeight: 48,
    marginTop: 8,
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 12,
    backgroundColor: '#ffffff',
  },
  settingsActionText: {
    color: '#18181b',
    fontSize: 13,
    fontWeight: '500',
  },
  settingsActionSpacer: {
    flex: 1,
  },
  sendButton: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#18181b',
  },
  sendButtonDisabled: {
    backgroundColor: '#f1f1f2',
  },
});
