import ModalOptions from '@/components/shared/ModalOptions';
import TextMalet from '@/components/TextMalet/TextMalet';
import { formatNoteDate } from '@/shared/i18n/format';
import {
  deleteAiConversation,
  listAiConversations,
  type AiConversation,
} from '@/shared/services/ai/ai-conversations.service';
import { appAlert } from '@/shared/services/alerts/appAlert';
import { Feather } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';

interface ConversationHistorySheetProps {
  visible: boolean;
  activeConversationId: string | null;
  onClose: () => void;
  onSelect: (conversation: AiConversation) => Promise<void> | void;
  onDeleted?: (conversationId: string) => void;
}

export default function ConversationHistorySheet({
  visible,
  activeConversationId,
  onClose,
  onSelect,
  onDeleted,
}: ConversationHistorySheetProps) {
  const { t } = useTranslation('ai');
  const [conversations, setConversations] = useState<AiConversation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listAiConversations({ limit: 50 });
      setConversations(data);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : t('history.errorLoad')
      );
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (!visible) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load, visible]);

  const handleOpen = useCallback(
    async (conversation: AiConversation) => {
      if (openingId) return;
      setOpeningId(conversation.id);
      try {
        await onSelect(conversation);
      } finally {
        setOpeningId(null);
      }
    },
    [onSelect, openingId]
  );

  const handleDelete = useCallback(
    (conversation: AiConversation) => {
      appAlert.confirm({
        title: t('history.deleteTitle'),
        message: t('history.deleteMessage'),
        confirmText: t('history.delete'),
        destructive: true,
        onConfirm: async () => {
          await deleteAiConversation(conversation.id);
          setConversations((current) =>
            current.filter((item) => item.id !== conversation.id)
          );
          onDeleted?.(conversation.id);
        },
        successText: t('history.deleted'),
        errorText: t('history.errorDelete'),
      });
    },
    [onDeleted, t]
  );

  return (
    <ModalOptions visible={visible} onClose={onClose} heightRatio={0.68}>
      <View style={styles.container}>
        <View style={styles.header}>
          <TextMalet style={styles.title}>{t('history.title')}</TextMalet>
          <TouchableOpacity
            style={styles.closeButton}
            onPress={onClose}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={t('providers.close')}
          >
            <Feather name="x" size={16} color="#52525b" />
          </TouchableOpacity>
        </View>

        {loading && conversations.length === 0 ? (
          <View style={styles.center}>
            <ActivityIndicator size="small" color="#18181b" />
            <TextMalet style={styles.centerText}>
              {t('history.loading')}
            </TextMalet>
          </View>
        ) : error && conversations.length === 0 ? (
          <View style={styles.center}>
            <Feather name="alert-circle" size={18} color="#a1a1aa" />
            <TextMalet style={styles.centerText}>{error}</TextMalet>
            <TouchableOpacity
              style={styles.retryButton}
              onPress={() => void load()}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={t('history.retry')}
            >
              <TextMalet style={styles.retryText}>
                {t('history.retry')}
              </TextMalet>
            </TouchableOpacity>
          </View>
        ) : conversations.length === 0 ? (
          <View style={styles.center}>
            <Feather name="message-square" size={20} color="#a1a1aa" />
            <TextMalet style={styles.centerText}>
              {t('history.empty')}
            </TextMalet>
            <TextMalet style={styles.emptyHint}>
              {t('history.emptyHint')}
            </TextMalet>
          </View>
        ) : (
          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          >
            {conversations.map((conversation) => {
              const isActive = conversation.id === activeConversationId;
              const isOpening = openingId === conversation.id;
              const stamp = conversation.lastMessageAt ?? conversation.updatedAt;
              const meta = [formatNoteDate(stamp), conversation.model]
                .filter((value): value is string => Boolean(value))
                .join(' · ');

              return (
                <View
                  key={conversation.id}
                  style={[
                    styles.row,
                    isActive && styles.rowActive,
                  ]}
                >
                  <TouchableOpacity
                    style={styles.rowMain}
                    onPress={() => void handleOpen(conversation)}
                    disabled={Boolean(openingId)}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel={conversation.title}
                  >
                    <TextMalet
                      style={styles.rowTitle}
                      numberOfLines={2}
                    >
                      {conversation.title || t('history.untitled')}
                    </TextMalet>
                    <TextMalet style={styles.rowMeta} numberOfLines={1}>
                      {meta}
                    </TextMalet>
                  </TouchableOpacity>

                  {isOpening ? (
                    <ActivityIndicator
                      style={styles.rowAction}
                      size="small"
                      color="#18181b"
                    />
                  ) : (
                    <TouchableOpacity
                      style={styles.rowAction}
                      onPress={() => handleDelete(conversation)}
                      disabled={Boolean(openingId)}
                      activeOpacity={0.7}
                      accessibilityRole="button"
                      accessibilityLabel={t('history.delete')}
                    >
                      <Feather name="trash-2" size={14} color="#a1a1aa" />
                    </TouchableOpacity>
                  )}
                </View>
              );
            })}
          </ScrollView>
        )}
      </View>
    </ModalOptions>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  title: {
    color: '#a1a1aa',
    fontFamily: 'monospace',
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  closeButton: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  centerText: {
    color: '#71717a',
    fontSize: 12,
    textAlign: 'center',
  },
  emptyHint: {
    color: '#a1a1aa',
    fontSize: 10.5,
    lineHeight: 15,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 999,
  },
  retryText: {
    color: '#18181b',
    fontSize: 11,
    fontWeight: '600',
  },
  list: {
    flex: 1,
  },
  listContent: {
    gap: 6,
    paddingBottom: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 12,
    backgroundColor: '#ffffff',
  },
  rowActive: {
    borderColor: '#d4d4d8',
    backgroundColor: '#fafafa',
  },
  rowMain: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  rowTitle: {
    color: '#18181b',
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 17,
  },
  rowMeta: {
    marginTop: 3,
    color: '#a1a1aa',
    fontFamily: 'monospace',
    fontSize: 9.5,
  },
  rowAction: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 2,
  },
});
