import TextMalet from '@/components/TextMalet/TextMalet';
import * as Clipboard from 'expo-clipboard';
import { Feather } from '@expo/vector-icons';
import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import Markdown from 'react-native-markdown-display';
import type { Message } from './types';

function useMarkdownStyles() {
  return useMemo(
    () => ({
      body: {
        color: '#18181b',
        fontSize: 14,
        lineHeight: 21,
      },
      heading1: {
        color: '#0f172a',
        fontSize: 18,
        fontWeight: '700' as const,
        marginTop: 10,
        marginBottom: 6,
      },
      heading2: {
        color: '#0f172a',
        fontSize: 16,
        fontWeight: '700' as const,
        marginTop: 8,
        marginBottom: 4,
      },
      heading3: {
        color: '#18181b',
        fontSize: 14.5,
        fontWeight: '600' as const,
        marginTop: 6,
        marginBottom: 3,
      },
      paragraph: {
        marginTop: 0,
        marginBottom: 7,
      },
      strong: {
        fontWeight: '700' as const,
        color: '#0f172a',
      },
      em: {
        fontStyle: 'italic' as const,
      },
      link: {
        color: '#0f172a',
        textDecorationLine: 'underline' as const,
      },
      blockquote: {
        backgroundColor: '#f6f6f7',
        borderLeftColor: '#d4d4d8',
        borderLeftWidth: 2,
        paddingHorizontal: 10,
        paddingVertical: 6,
        marginVertical: 6,
        borderRadius: 4,
      },
      code_inline: {
        backgroundColor: '#f4f4f5',
        color: '#18181b',
        paddingHorizontal: 5,
        paddingVertical: 1,
        borderRadius: 3,
        fontFamily: 'monospace',
        fontSize: 12.5,
      },
      code_block: {
        backgroundColor: '#18181b',
        color: '#fafafa',
        padding: 10,
        borderRadius: 8,
        marginVertical: 6,
        fontFamily: 'monospace',
        fontSize: 12.5,
        lineHeight: 19,
      },
      fence: {
        backgroundColor: '#18181b',
        color: '#fafafa',
        padding: 10,
        borderRadius: 8,
        marginVertical: 6,
        fontFamily: 'monospace',
        fontSize: 12.5,
        lineHeight: 19,
      },
      bullet_list: { marginVertical: 3 },
      ordered_list: { marginVertical: 3 },
      list_item: { marginVertical: 2 },
      bullet_list_icon: { color: '#71717a', marginRight: 6 },
      ordered_list_icon: { color: '#71717a', marginRight: 6 },
      hr: {
        backgroundColor: '#e4e4e7',
        height: 1,
        marginVertical: 10,
      },
    }),
    []
  );
}

export default function HarnessMessage({
  message,
  onRetry,
  onFeedback,
}: {
  message: Message;
  onRetry?: (id: string) => void;
  onFeedback?: (id: string, type: 'like' | 'dislike') => void;
}) {
  const markdownStyles = useMarkdownStyles();
  const [feedback, setFeedback] = useState<'like' | 'dislike' | null>(null);
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    await Clipboard.setStringAsync(message.text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }, [message.text]);

  const handleFeedback = useCallback(
    (type: 'like' | 'dislike') => {
      setFeedback((current) => (current === type ? null : type));
      onFeedback?.(message.id, type);
    },
    [message.id, onFeedback]
  );

  if (message.isUser) {
    return (
      <View style={styles.userRow}>
        <View
          style={[
            styles.userBubble,
            message.status === 'error' && styles.userBubbleError,
          ]}
        >
          <TextMalet style={styles.userText}>{message.text}</TextMalet>
        </View>
        {message.status === 'error' && onRetry ? (
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => onRetry(message.id)}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Reintentar mensaje"
          >
            <Feather name="refresh-cw" size={12} color="#71717a" />
            <TextMalet style={styles.retryText}>Reintentar</TextMalet>
          </TouchableOpacity>
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.agentRow}>
      <View style={styles.agentLabelRow}>
        <View style={styles.agentDot} />
        <TextMalet style={styles.agentLabel}>MALET AGENT</TextMalet>
      </View>

      <View style={styles.agentBody}>
        <Markdown style={markdownStyles}>{message.text}</Markdown>
      </View>

      <View style={styles.actions}>
        <TouchableOpacity
          style={styles.action}
          onPress={() => void handleCopy()}
          activeOpacity={0.65}
          accessibilityRole="button"
          accessibilityLabel={copied ? 'Copiado' : 'Copiar respuesta'}
        >
          <Feather
            name={copied ? 'check' : 'copy'}
            size={12}
            color={copied ? '#15803d' : '#a1a1aa'}
          />
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.action,
            feedback === 'like' && styles.actionPositive,
          ]}
          onPress={() => handleFeedback('like')}
          activeOpacity={0.65}
          accessibilityRole="button"
          accessibilityLabel="Respuesta útil"
        >
          <Feather
            name="thumbs-up"
            size={12}
            color={feedback === 'like' ? '#15803d' : '#a1a1aa'}
          />
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.action,
            feedback === 'dislike' && styles.actionNegative,
          ]}
          onPress={() => handleFeedback('dislike')}
          activeOpacity={0.65}
          accessibilityRole="button"
          accessibilityLabel="Respuesta poco útil"
        >
          <Feather
            name="thumbs-down"
            size={12}
            color={feedback === 'dislike' ? '#b91c1c' : '#a1a1aa'}
          />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  userRow: {
    alignItems: 'flex-end',
    marginBottom: 18,
  },
  userBubble: {
    maxWidth: '88%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    borderBottomRightRadius: 5,
    backgroundColor: '#18181b',
  },
  userBubbleError: {
    backgroundColor: '#7f1d1d',
  },
  userText: {
    color: '#ffffff',
    fontSize: 14,
    lineHeight: 20,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 6,
    paddingHorizontal: 4,
  },
  retryText: {
    color: '#71717a',
    fontSize: 11,
    fontWeight: '500',
  },
  agentRow: {
    marginBottom: 22,
  },
  agentLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 7,
  },
  agentDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#18181b',
  },
  agentLabel: {
    color: '#a1a1aa',
    fontFamily: 'monospace',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  agentBody: {
    paddingLeft: 11,
    borderLeftWidth: 1,
    borderLeftColor: '#e4e4e7',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginTop: 7,
    paddingLeft: 6,
  },
  action: {
    width: 28,
    height: 26,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionPositive: {
    backgroundColor: '#f0fdf4',
  },
  actionNegative: {
    backgroundColor: '#fef2f2',
  },
});
