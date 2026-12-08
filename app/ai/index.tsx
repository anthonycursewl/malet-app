import { appAlert } from '@/shared/services/alerts/appAlert';
import HarnessMessage from '@/components/malet-ai/HarnessMessage';
import TextMalet from '@/components/TextMalet/TextMalet';
import { useAIChat } from '@/shared/hooks/useAIChat';
import { sendFeedback } from '@/shared/services/ai/ai.service';
import { useAccountStore } from '@/shared/stores/useAccountStore';
import { useAuthStore } from '@/shared/stores/useAuthStore';
import { useNotesStore } from '@/shared/stores/useNotesStore';
import { useSubscriptionsStore } from '@/shared/stores/useSubscriptionsStore';
import { useTagStore } from '@/shared/stores/useTagStore';
import { useToastStore } from '@/shared/stores/useToastStore';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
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
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type QuickAction = {
  id: 'finance' | 'subscriptions' | 'notes' | 'tags';
  title: string;
  description: string;
  prompt: string;
};

export default function AIAgentScreen() {
  const { t, i18n } = useTranslation('ai');
  const [inputText, setInputText] = React.useState('');
  const listRef = useRef<FlatList>(null);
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

  const contextPrompt = useMemo(() => {
    const balance = selectedAccount
      ? `${selectedAccount.balance.toFixed(2)} ${selectedAccount.currency}`
      : 'sin cuenta activa';
    const upcomingLines = upcoming
      .slice(0, 5)
      .map(
        (item) =>
          `${item.name}: ${item.amount} ${item.currency}, ${item.next_charge_date}`
      )
      .join('; ');

    return [
      'Eres Malet Agent, el agente operativo dentro de la app Malet.',
      'Ayudas al usuario con finanzas personales, suscripciones, notas y etiquetas.',
      `Responde en ${i18n.language === 'en' ? 'inglés' : 'español'}, de forma directa, sin relleno.`,
      'No inventes datos. Si falta información, dilo y pide el dato exacto.',
      'Cuando propongas una acción, da pasos concretos y verificables.',
      'Contexto actual del usuario:',
      `- Nombre: ${user?.name ?? 'Usuario'}.`,
      `- Cuenta activa: ${selectedAccount?.name ?? 'ninguna'}, saldo ${balance}.`,
      `- Cuentas cargadas: ${accounts.length}.`,
      `- Suscripciones activas: ${activeSubscriptions.length}.`,
      `- Próximos cobros: ${upcoming.length}${upcomingLines ? ` (${upcomingLines})` : ''}.`,
      `- Notas cargadas: ${notes.length}.`,
      `- Etiquetas cargadas: ${tags.length}.`,
      'Las secciones disponibles son Finanzas, Suscripciones, Notas, Etiquetas, Malet Sales y Garzón.',
    ].join('\n');
  }, [
    accounts.length,
    activeSubscriptions.length,
    i18n.language,
    notes.length,
    selectedAccount,
    tags.length,
    upcoming,
    user?.name,
  ]);

  const chatConfig = useMemo(
    () => ({
      systemPrompt: contextPrompt,
      model: 'gemini-2.5-flash',
      maxTokens: 4096,
      temperature: 0.5,
    }),
    [contextPrompt]
  );

  const {
    messages: aiMessages,
    isLoading: isTyping,
    error: aiError,
    isServiceAvailable,
    rateLimitCountdown,
    isRateLimited,
    canSendMessage,
    sendMessage: sendAIMessage,
    retryMessage,
    clearMessages,
  } = useAIChat({
    config: chatConfig,
    onError: (error) => {
      if (error.code === 'UNAUTHORIZED' || error.code === 'AI_AUTH_FAILED') {
        appAlert.alert(
          t('errors.sessionExpiredTitle'),
          t('errors.sessionExpiredMessage'),
          [{ text: 'OK', onPress: () => router.back() }]
        );
      }
    },
    onAuthError: () => router.back(),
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

  const messages = useMemo(
    () =>
      aiMessages.map((message) => ({
        id: message.id,
        text: message.content,
        isUser: message.role === 'user',
        timestamp: message.timestamp,
        status: message.status,
      })),
    [aiMessages]
  );

  const quickActions = useMemo<QuickAction[]>(
    () => [
      {
        id: 'finance',
        title: t('quick.finance.title'),
        description: t('quick.finance.description'),
        prompt: t('quick.finance.prompt'),
      },
      {
        id: 'subscriptions',
        title: t('quick.subscriptions.title'),
        description: t('quick.subscriptions.description'),
        prompt: t('quick.subscriptions.prompt'),
      },
      {
        id: 'notes',
        title: t('quick.notes.title'),
        description: t('quick.notes.description'),
        prompt: t('quick.notes.prompt'),
      },
      {
        id: 'tags',
        title: t('quick.tags.title'),
        description: t('quick.tags.description'),
        prompt: t('quick.tags.prompt'),
      },
    ],
    [t]
  );

  const contextItems = useMemo(
    () => [
      {
        key: 'balance',
        label: t('context.balance'),
        value: selectedAccount
          ? `${selectedAccount.balance.toFixed(2)} ${selectedAccount.currency}`
          : t('context.noAccount'),
      },
      {
        key: 'subscriptions',
        label: t('context.subscriptions'),
        value: String(activeSubscriptions.length),
      },
      {
        key: 'upcoming',
        label: t('context.upcoming'),
        value: String(upcoming.length),
      },
      {
        key: 'notes',
        label: t('context.notes'),
        value: String(notes.length),
      },
      {
        key: 'tags',
        label: t('context.tags'),
        value: String(tags.length),
      },
    ],
    [activeSubscriptions.length, notes.length, selectedAccount, t, tags.length, upcoming.length]
  );

  const sendPrompt = useCallback(
    async (text: string) => {
      const prompt = text.trim();
      if (!prompt || !canSendMessage) return;
      setInputText('');
      await sendAIMessage(prompt);
    },
    [canSendMessage, sendAIMessage]
  );

  const handleSend = useCallback(() => {
    void sendPrompt(inputText);
  }, [inputText, sendPrompt]);

  const handleQuickAction = useCallback(
    (prompt: string) => {
      void sendPrompt(prompt);
    },
    [sendPrompt]
  );

  const handleFeedback = useCallback(
    async (messageId: string, type: 'like' | 'dislike') => {
      try {
        await sendFeedback(messageId, type);
        addToast({
          type: 'success',
          message:
            type === 'like' ? t('feedback.thanksLike') : t('feedback.thanksReport'),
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
    [addToast, t]
  );

  const handleNewChat = useCallback(() => {
    clearMessages();
    setInputText('');
  }, [clearMessages]);

  useEffect(() => {
    if (messages.length === 0) return;
    const timer = setTimeout(() => {
      listRef.current?.scrollToEnd({ animated: true });
    }, 80);
    return () => clearTimeout(timer);
  }, [isTyping, messages.length]);

  const renderMessage = useCallback(
    ({ item }: { item: (typeof messages)[number] }) => (
      <HarnessMessage
        message={item}
        onRetry={retryMessage}
        onFeedback={handleFeedback}
      />
    ),
    [handleFeedback, retryMessage]
  );

  const renderFooter = useCallback(() => {
    if (!isTyping) return null;
    return (
      <View style={styles.thinking}>
        <ActivityIndicator size="small" color="#18181b" />
        <TextMalet style={styles.thinkingText}>{t('thinking')}</TextMalet>
      </View>
    );
  }, [isTyping, t]);

  return (
    <View style={styles.root}>
      <StatusBar backgroundColor="#ffffff" barStyle="dark-content" />
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.headerButton}
              onPress={() => router.back()}
              accessibilityRole="button"
              accessibilityLabel={t('header.back')}
            >
              <Feather name="arrow-left" size={18} color="#18181b" />
            </TouchableOpacity>

            <View style={styles.headerIdentity}>
              <View style={styles.brandMark}>
                <TextMalet style={styles.brandLetter}>M</TextMalet>
              </View>
              <View style={styles.headerText}>
                <TextMalet style={styles.title}>{t('header.title')}</TextMalet>
                <View style={styles.statusRow}>
                  <View
                    style={[
                      styles.statusDot,
                      isServiceAvailable
                        ? styles.statusDotOnline
                        : styles.statusDotOffline,
                    ]}
                  />
                  <TextMalet style={styles.statusText}>
                    {isServiceAvailable
                      ? t('header.agentMeta')
                      : t('header.offline')}
                  </TextMalet>
                </View>
              </View>
            </View>

            <TouchableOpacity
              style={styles.headerButton}
              onPress={handleNewChat}
              accessibilityRole="button"
              accessibilityLabel={t('header.newChat')}
            >
              <Feather name="rotate-ccw" size={16} color="#52525b" />
            </TouchableOpacity>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.contextRow}
            style={styles.contextScroll}
          >
            <TextMalet style={styles.contextHeading}>
              {t('context.title')}
            </TextMalet>
            {contextItems.map((item) => (
              <View key={item.key} style={styles.contextChip}>
                <TextMalet style={styles.contextLabel}>{item.label}</TextMalet>
                <TextMalet style={styles.contextValue}>{item.value}</TextMalet>
              </View>
            ))}
          </ScrollView>

          {messages.length === 0 ? (
            <ScrollView
              style={styles.flex}
              contentContainerStyle={styles.welcome}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <TextMalet style={styles.eyebrow}>
                {t('welcome.eyebrow')}
              </TextMalet>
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
                {quickActions.map((action, index) => (
                  <TouchableOpacity
                    key={action.id}
                    style={styles.quickCard}
                    onPress={() => handleQuickAction(action.prompt)}
                    activeOpacity={0.72}
                    disabled={!canSendMessage}
                    accessibilityRole="button"
                  >
                    <View style={styles.quickTop}>
                      <TextMalet style={styles.quickIndex}>
                        {String(index + 1).padStart(2, '0')}
                      </TextMalet>
                      <Feather
                        name="arrow-up-right"
                        size={12}
                        color="#a1a1aa"
                      />
                    </View>
                    <TextMalet style={styles.quickTitle}>
                      {action.title}
                    </TextMalet>
                    <TextMalet style={styles.quickText}>
                      {action.description}
                    </TextMalet>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.capabilityNote}>
                <Feather name="database" size={12} color="#a1a1aa" />
                <TextMalet style={styles.capabilityText}>
                  {t('welcome.contextNote')}
                </TextMalet>
              </View>
            </ScrollView>
          ) : (
            <FlatList
              ref={listRef}
              style={styles.flex}
              data={messages}
              renderItem={renderMessage}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.messages}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              ListFooterComponent={renderFooter}
            />
          )}

          {isRateLimited && rateLimitCountdown !== null ? (
            <View style={styles.rateLimit}>
              <TextMalet style={styles.rateLimitText}>
                {t('rateLimit.messagePrefix')} {rateLimitCountdown}s
              </TextMalet>
            </View>
          ) : aiError ? (
            <View style={styles.errorStrip}>
              <TextMalet style={styles.errorText}>{aiError.message}</TextMalet>
            </View>
          ) : null}

          <View style={styles.composerWrap}>
            <View style={styles.composer}>
              <TextInput
                style={styles.input}
                value={inputText}
                onChangeText={setInputText}
                placeholder={
                  isRateLimited
                    ? t('input.wait', { seconds: rateLimitCountdown })
                    : t('input.placeholder')
                }
                placeholderTextColor="#a1a1aa"
                editable={!isRateLimited}
                multiline
                maxLength={2000}
              />
              <TouchableOpacity
                style={[
                  styles.sendButton,
                  (!inputText.trim() || !canSendMessage) &&
                    styles.sendButtonDisabled,
                ]}
                onPress={handleSend}
                disabled={!inputText.trim() || !canSendMessage}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel={t('input.send')}
              >
                <Feather
                  name="arrow-up"
                  size={17}
                  color={
                    inputText.trim() && canSendMessage ? '#ffffff' : '#a1a1aa'
                  }
                />
              </TouchableOpacity>
            </View>
            <TextMalet style={styles.disclaimer}>{t('disclaimer')}</TextMalet>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#fafafa',
  },
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#ececef',
    backgroundColor: '#ffffff',
  },
  headerButton: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#ececef',
  },
  headerIdentity: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minWidth: 0,
  },
  brandMark: {
    width: 27,
    height: 27,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#111113',
  },
  brandLetter: {
    color: '#ffffff',
    fontFamily: 'monospace',
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 17,
  },
  headerText: {
    alignItems: 'flex-start',
    minWidth: 0,
  },
  title: {
    color: '#0f172a',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  statusDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  statusDotOnline: {
    backgroundColor: '#16a34a',
  },
  statusDotOffline: {
    backgroundColor: '#d97706',
  },
  statusText: {
    color: '#a1a1aa',
    fontFamily: 'monospace',
    fontSize: 9,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  contextScroll: {
    flexGrow: 0,
    borderBottomWidth: 1,
    borderBottomColor: '#ececef',
    backgroundColor: '#ffffff',
  },
  contextRow: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  contextHeading: {
    marginRight: 2,
    color: '#a1a1aa',
    fontFamily: 'monospace',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  contextChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#ececef',
    borderRadius: 8,
    backgroundColor: '#fafafa',
  },
  contextLabel: {
    color: '#a1a1aa',
    fontSize: 10,
    fontWeight: '500',
  },
  contextValue: {
    color: '#18181b',
    fontFamily: 'monospace',
    fontSize: 10,
    fontWeight: '600',
  },
  welcome: {
    paddingHorizontal: 20,
    paddingTop: 28,
    paddingBottom: 28,
  },
  eyebrow: {
    color: '#a1a1aa',
    fontFamily: 'monospace',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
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
  thinking: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  thinkingText: {
    color: '#a1a1aa',
    fontFamily: 'monospace',
    fontSize: 10,
    letterSpacing: 0.3,
  },
  rateLimit: {
    marginHorizontal: 16,
    marginBottom: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#fde68a',
    borderRadius: 8,
    backgroundColor: '#fffbeb',
  },
  rateLimitText: {
    color: '#92400e',
    fontSize: 11,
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
  composerWrap: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 6,
    borderTopWidth: 1,
    borderTopColor: '#ececef',
    backgroundColor: '#ffffff',
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingLeft: 12,
    paddingRight: 6,
    paddingVertical: 6,
    minHeight: 52,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 16,
    backgroundColor: '#fafafa',
  },
  input: {
    flex: 1,
    maxHeight: 120,
    paddingTop: 8,
    paddingBottom: 8,
    color: '#18181b',
    fontSize: 14,
    lineHeight: 20,
  },
  sendButton: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#18181b',
  },
  sendButtonDisabled: {
    backgroundColor: '#f1f1f2',
  },
  disclaimer: {
    marginTop: 6,
    color: '#b4b4bb',
    fontSize: 9.5,
    lineHeight: 13,
    textAlign: 'center',
  },
});
