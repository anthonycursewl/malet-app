import {
  SkeletonBlock,
  SkeletonShimmer,
} from '@/components/cuaderno/Skeletons';
import TextMalet from '@/components/TextMalet/TextMalet';
import * as Clipboard from 'expo-clipboard';
import { Feather } from '@expo/vector-icons';
import React, { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import Markdown from 'react-native-markdown-display';
import type { Message } from './types';

const TOOL_LABELS: Record<string, string> = {
  get_accounts: 'Cuentas',
  get_subscriptions: 'Suscripciones',
  get_upcoming_charges: 'Próximos cobros',
  search_notes: 'Notas',
};

function toolLabel(name: string): string {
  return TOOL_LABELS[name] ?? name;
}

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
  onApproval,
}: {
  message: Message;
  onRetry?: (id: string) => void;
  onFeedback?: (id: string, type: 'like' | 'dislike') => void;
  onApproval?: (
    approvalId: string,
    decision: 'approve' | 'reject'
  ) => void;
}) {
  const { t } = useTranslation('ai');
  const markdownStyles = useMarkdownStyles();
  const [feedback, setFeedback] = useState<'like' | 'dislike' | null>(null);
  const [copied, setCopied] = useState(false);
  const [proposalDecision, setProposalDecision] = useState<
    'pending' | 'applied' | 'dismissed'
  >('pending');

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
      {message.steps && message.steps.length > 0 ? (
        <View style={styles.timeline}>
          {message.steps.map((step, index) => {
            const running = step.status === 'running';
            const done = step.status === 'done';
            const pending = step.status === 'pending';
            const failed = step.status === 'error';
            const last = index === message.steps!.length - 1;

            return (
              <View
                key={step.id}
                style={[styles.stepRow, pending && styles.stepPending]}
              >
                <View style={styles.stepRail}>
                  <View
                    style={[
                      styles.stepDot,
                      running && styles.stepDotRunning,
                      done && styles.stepDotDone,
                      failed && styles.stepDotError,
                    ]}
                  >
                    {done ? (
                      <Feather name="check" size={8} color="#ffffff" />
                    ) : failed ? (
                      <Feather name="alert-triangle" size={7} color="#dc2626" />
                    ) : null}
                  </View>
                  {!last ? <View style={styles.stepLine} /> : null}
                </View>

                <View style={styles.stepBody}>
                  <View style={styles.stepHeader}>
                    <TextMalet
                      style={[
                        styles.stepLabel,
                        failed && styles.stepLabelError,
                      ]}
                    >
                      {step.label}
                    </TextMalet>
                    {step.kind === 'tool' ? (
                      <TextMalet style={styles.stepKind}>TOOL</TextMalet>
                    ) : step.kind === 'context' ? (
                      <TextMalet style={styles.stepKind}>CTX</TextMalet>
                    ) : step.kind === 'action' ? (
                      <TextMalet style={styles.stepKind}>ACTION</TextMalet>
                    ) : null}
                  </View>
                  {running ? (
                    <SkeletonShimmer style={styles.stepShimmer}>
                      <SkeletonBlock h={4} w="68%" r={2} />
                    </SkeletonShimmer>
                  ) : step.detail && !pending ? (
                    <TextMalet
                      style={[
                        styles.stepDetail,
                        failed && styles.stepDetailError,
                      ]}
                    >
                      {step.detail}
                    </TextMalet>
                  ) : null}

                  {step.result &&
                  !pending &&
                  ((step.result.rows && step.result.rows.length > 0) ||
                    (step.result.chips && step.result.chips.length > 0) ||
                    step.result.note) ? (
                    <View style={styles.stepResult}>
                      {step.result.rows?.map((row, rowIndex) => (
                        <View
                          key={`${row.label}-${rowIndex}`}
                          style={[
                            styles.stepResultRow,
                            rowIndex > 0 && styles.stepResultRowDivider,
                          ]}
                        >
                          <TextMalet
                            style={styles.stepResultLabel}
                            numberOfLines={1}
                          >
                            {row.label}
                          </TextMalet>
                          <TextMalet
                            style={[
                              styles.stepResultValue,
                              row.tone === 'muted' &&
                                styles.stepResultValueMuted,
                              row.tone === 'positive' &&
                                styles.stepResultValuePositive,
                              row.tone === 'warning' &&
                                styles.stepResultValueWarning,
                            ]}
                            numberOfLines={1}
                          >
                            {row.value}
                          </TextMalet>
                        </View>
                      ))}

                      {step.result.chips && step.result.chips.length > 0 ? (
                        <View style={styles.stepChips}>
                          {step.result.chips.map((chip) => (
                            <View key={chip} style={styles.stepChip}>
                              <TextMalet style={styles.stepChipText}>
                                {chip}
                              </TextMalet>
                            </View>
                          ))}
                        </View>
                      ) : null}

                      {step.result.note ? (
                        <TextMalet style={styles.stepNote}>
                          {step.result.note}
                        </TextMalet>
                      ) : null}
                    </View>
                  ) : null}
                </View>

                {done && step.durationMs ? (
                  <TextMalet style={styles.stepDuration}>
                    {(step.durationMs / 1000).toFixed(1)}s
                  </TextMalet>
                ) : null}
              </View>
            );
          })}
        </View>
      ) : null}

      {message.text ? (
        <View style={styles.agentBody}>
          <Markdown style={markdownStyles}>{message.text}</Markdown>
        </View>
      ) : null}

      {message.proposal && !message.isRunning ? (
        <View style={styles.proposal}>
          <TextMalet style={styles.proposalTitle}>
            {message.proposal.title}
          </TextMalet>
          <TextMalet style={styles.proposalDetail}>
            {message.proposal.detail}
          </TextMalet>

          {proposalDecision === 'pending' ? (
            <View style={styles.proposalActions}>
              <TouchableOpacity
                style={styles.proposalCancel}
                onPress={() => setProposalDecision('dismissed')}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={message.proposal.cancelLabel}
              >
                <TextMalet style={styles.proposalCancelText}>
                  {message.proposal.cancelLabel}
                </TextMalet>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.proposalConfirm}
                onPress={() => setProposalDecision('applied')}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel={message.proposal.confirmLabel}
              >
                <Feather name="check" size={12} color="#ffffff" />
                <TextMalet style={styles.proposalConfirmText}>
                  {message.proposal.confirmLabel}
                </TextMalet>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.proposalReceipt}>
              <Feather
                name={proposalDecision === 'applied' ? 'check' : 'x'}
                size={12}
                color={proposalDecision === 'applied' ? '#15803d' : '#71717a'}
              />
              <TextMalet
                style={[
                  styles.proposalReceiptText,
                  proposalDecision === 'applied' &&
                    styles.proposalReceiptTextApplied,
                ]}
              >
                {proposalDecision === 'applied'
                  ? message.proposal.appliedLabel
                  : message.proposal.dismissedLabel}
              </TextMalet>
            </View>
          )}
        </View>
      ) : null}

      {message.approvals && message.approvals.length > 0 ? (
        <View style={styles.approvals}>
          {message.approvals
            .filter((approval) => approval.status === 'pending')
            .map((approval) => (
              <View key={approval.id} style={styles.approvalCard}>
                <View style={styles.approvalHeader}>
                  <Feather name="shield" size={13} color="#52525b" />
                  <TextMalet style={styles.approvalTitle}>
                    {t('approvals.title')}
                  </TextMalet>
                </View>
                <TextMalet style={styles.approvalTool}>
                  {toolLabel(approval.toolName)}
                </TextMalet>
                <TextMalet style={styles.approvalDetail} numberOfLines={3}>
                  {JSON.stringify(approval.arguments)}
                </TextMalet>
                <View style={styles.proposalActions}>
                  <TouchableOpacity
                    style={styles.proposalCancel}
                    onPress={() => onApproval?.(approval.id, 'reject')}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel={t('approvals.reject')}
                  >
                    <TextMalet style={styles.proposalCancelText}>
                      {t('approvals.reject')}
                    </TextMalet>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.proposalConfirm}
                    onPress={() => onApproval?.(approval.id, 'approve')}
                    activeOpacity={0.75}
                    accessibilityRole="button"
                    accessibilityLabel={t('approvals.approve')}
                  >
                    <Feather name="check" size={12} color="#ffffff" />
                    <TextMalet style={styles.proposalConfirmText}>
                      {t('approvals.approve')}
                    </TextMalet>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
        </View>
      ) : null}

      {message.text && !message.isRunning ? (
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
      ) : null}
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
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#ececef',
    borderRadius: 20,
    borderBottomRightRadius: 6,
    backgroundColor: '#f4f4f5',
  },
  userBubbleError: {
    borderColor: '#fecaca',
    backgroundColor: '#fef2f2',
  },
  userText: {
    color: '#18181b',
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
  agentBody: {
    paddingLeft: 0,
  },
  timeline: {
    marginBottom: 14,
    gap: 0,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    minHeight: 34,
  },
  stepPending: {
    opacity: 0.35,
  },
  stepRail: {
    width: 13,
    alignItems: 'center',
    alignSelf: 'stretch',
  },
  stepDot: {
    width: 13,
    height: 13,
    borderRadius: 4,
    marginTop: 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#d4d4d8',
    backgroundColor: '#ffffff',
  },
  stepDotRunning: {
    borderColor: '#18181b',
    backgroundColor: '#f4f4f5',
  },
  stepDotDone: {
    borderColor: '#18181b',
    backgroundColor: '#18181b',
  },
  stepDotError: {
    borderColor: '#dc2626',
    backgroundColor: '#fef2f2',
  },
  stepLine: {
    flex: 1,
    width: 1,
    minHeight: 20,
    backgroundColor: '#e4e4e7',
  },
  stepBody: {
    flex: 1,
    minWidth: 0,
    paddingBottom: 9,
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepLabel: {
    color: '#3f3f46',
    fontSize: 11.5,
    fontWeight: '600',
    lineHeight: 16,
  },
  stepLabelError: {
    color: '#b91c1c',
  },
  stepKind: {
    color: '#a1a1aa',
    fontFamily: 'monospace',
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  stepDetail: {
    marginTop: 1,
    color: '#a1a1aa',
    fontSize: 10,
    lineHeight: 14,
  },
  stepDetailError: {
    color: '#b91c1c',
  },
  stepResult: {
    marginTop: 7,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#ececef',
    borderRadius: 10,
    backgroundColor: '#fafafa',
  },
  stepResultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  stepResultRowDivider: {
    borderTopWidth: 1,
    borderTopColor: '#ececef',
  },
  stepResultLabel: {
    flex: 1,
    color: '#71717a',
    fontSize: 10.5,
  },
  stepResultValue: {
    maxWidth: '58%',
    color: '#18181b',
    fontSize: 10.5,
    fontWeight: '600',
    textAlign: 'right',
  },
  stepResultValueMuted: {
    color: '#a1a1aa',
    fontWeight: '500',
  },
  stepResultValuePositive: {
    color: '#15803d',
  },
  stepResultValueWarning: {
    color: '#b45309',
  },
  stepChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    padding: 8,
  },
  stepChip: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 999,
    backgroundColor: '#ffffff',
  },
  stepChipText: {
    color: '#3f3f46',
    fontSize: 9.5,
  },
  stepNote: {
    paddingHorizontal: 9,
    paddingTop: 2,
    paddingBottom: 7,
    color: '#a1a1aa',
    fontSize: 9.5,
    lineHeight: 13,
  },
  stepShimmer: {
    marginTop: 3,
    width: '72%',
  },
  stepDuration: {
    marginTop: 3,
    color: '#b4b4bb',
    fontFamily: 'monospace',
    fontSize: 8.5,
  },
  proposal: {
    marginTop: 12,
    padding: 13,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 14,
    backgroundColor: '#fafafa',
  },
  approvals: {
    marginTop: 12,
    gap: 8,
  },
  approvalCard: {
    padding: 13,
    borderWidth: 1,
    borderColor: '#fde68a',
    borderRadius: 14,
    backgroundColor: '#fffbeb',
  },
  approvalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  approvalTitle: {
    color: '#92400e',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  approvalTool: {
    marginTop: 6,
    color: '#18181b',
    fontSize: 12.5,
    fontWeight: '700',
  },
  approvalDetail: {
    marginTop: 3,
    color: '#71717a',
    fontFamily: 'monospace',
    fontSize: 9.5,
    lineHeight: 14,
  },
  proposalTitle: {
    color: '#18181b',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  proposalDetail: {
    marginTop: 4,
    color: '#71717a',
    fontSize: 11,
    lineHeight: 16,
  },
  proposalActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  proposalCancel: {
    flex: 1,
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#dedee2',
    borderRadius: 10,
    backgroundColor: '#ffffff',
  },
  proposalCancelText: {
    color: '#52525b',
    fontSize: 12,
    fontWeight: '600',
  },
  proposalConfirm: {
    flex: 1,
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 10,
    backgroundColor: '#18181b',
  },
  proposalConfirmText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  proposalReceipt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 10,
  },
  proposalReceiptText: {
    color: '#71717a',
    fontSize: 11,
    fontWeight: '600',
  },
  proposalReceiptTextApplied: {
    color: '#15803d',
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
