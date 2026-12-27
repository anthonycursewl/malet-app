import {
  SkeletonBlock,
  SkeletonShimmer,
} from '@/components/cuaderno/Skeletons';
import TextMalet from '@/components/TextMalet/TextMalet';
import {
  formatArgumentValue,
  formatStepPayload,
  humanizeKey,
  toolLabel,
} from '@/shared/services/ai/ai-steps';
import { Feather } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import React, { memo, useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import Markdown from 'react-native-markdown-display';
import { StreamingCaret, ThinkingDots } from './AgentLoading';
import type {
  AgentApproval,
  AgentStep,
  ChatMessage,
} from '@/shared/services/ai/ai.types';

function useMarkdownStyles() {
  return useMemo(
    () => ({
      body: {
        color: '#18181b',
        fontSize: 14.5,
        lineHeight: 22,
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

const STEP_ICONS: Record<AgentStep['kind'], keyof typeof Feather.glyphMap> = {
  thinking: 'zap',
  tool: 'tool',
  context: 'database',
  action: 'shield',
};

const STEP_KIND_LABEL: Record<AgentStep['kind'], string | null> = {
  thinking: null,
  tool: 'TOOL',
  context: 'CTX',
  action: 'ACTION',
};

function formatDuration(durationMs: number): string {
  if (durationMs < 1000) return `${Math.round(durationMs)}ms`;
  return `${(durationMs / 1000).toFixed(1)}s`;
}

function HarnessStep({ step, last }: { step: AgentStep; last: boolean }) {
  const { t } = useTranslation('ai');
  const isThinking = step.kind === 'thinking';
  const running = step.status === 'running';
  const done = step.status === 'done';
  const pending = step.status === 'pending';
  const failed = step.status === 'error';

  const inputText = formatStepPayload(step.input);
  const outputText = formatStepPayload(step.output);
  const hasPayload = Boolean(inputText || outputText);

  const [expanded, setExpanded] = useState(isThinking && running);
  const [showPayload, setShowPayload] = useState(false);

  const canExpandReasoning = isThinking && Boolean(step.detail);
  const canExpand = canExpandReasoning || hasPayload;

  const handleHeaderPress = useCallback(() => {
    if (!canExpand) return;
    if (canExpandReasoning) setExpanded((value) => !value);
    if (hasPayload) setShowPayload((value) => !value);
  }, [canExpand, canExpandReasoning, hasPayload]);

  const showDetail =
    !isThinking &&
    Boolean(step.detail) &&
    (failed || step.kind === 'action' || step.kind === 'context');

  const showResult =
    !pending &&
    ((step.result?.rows?.length ?? 0) > 0 ||
      (step.result?.chips?.length ?? 0) > 0 ||
      Boolean(step.result?.note));

  return (
    <View style={[styles.stepRow, pending && styles.stepPending]}>
      <View style={styles.stepRail}>
        <View
          style={[
            styles.stepDot,
            !isThinking && styles.stepDotCard,
            running && styles.stepDotRunning,
            done && styles.stepDotDone,
            failed && styles.stepDotError,
          ]}
        >
          {done ? (
            <Feather name="check" size={8} color="#ffffff" />
          ) : failed ? (
            <Feather name="alert-triangle" size={7} color="#dc2626" />
          ) : running ? (
            <View style={styles.stepDotPulse} />
          ) : null}
        </View>
        {!last ? <View style={styles.stepLine} /> : null}
      </View>

      <View style={[styles.stepBody, !isThinking && styles.stepCard]}>
        <TouchableOpacity
          style={styles.stepHeader}
          onPress={handleHeaderPress}
          activeOpacity={canExpand ? 0.65 : 1}
          disabled={!canExpand}
          accessibilityRole={canExpand ? 'button' : undefined}
          accessibilityLabel={canExpand ? step.label : undefined}
        >
          <Feather
            name={STEP_ICONS[step.kind]}
            size={11}
            color={failed ? '#dc2626' : '#71717a'}
          />
          <TextMalet
            style={[styles.stepLabel, failed && styles.stepLabelError]}
            numberOfLines={1}
          >
            {step.label}
          </TextMalet>
          {STEP_KIND_LABEL[step.kind] ? (
            <TextMalet style={styles.stepKind}>
              {STEP_KIND_LABEL[step.kind]}
            </TextMalet>
          ) : null}
          <View style={styles.stepHeaderSpacer} />
          {running ? (
            <SkeletonShimmer style={styles.stepStatusShimmer}>
              <SkeletonBlock h={5} w={30} r={3} />
            </SkeletonShimmer>
          ) : done && step.durationMs ? (
            <TextMalet style={styles.stepDuration}>
              {formatDuration(step.durationMs)}
            </TextMalet>
          ) : failed ? (
            <TextMalet style={styles.stepErrorTag}>ERROR</TextMalet>
          ) : null}
          {canExpand ? (
            <Feather
              name={expanded || showPayload ? 'chevron-up' : 'chevron-down'}
              size={11}
              color="#a1a1aa"
            />
          ) : null}
        </TouchableOpacity>

        {isThinking && step.detail ? (
          <TextMalet
            style={styles.reasoningText}
            numberOfLines={expanded ? undefined : 2}
          >
            {step.detail}
          </TextMalet>
        ) : null}

        {showDetail ? (
          <TextMalet
            style={[styles.stepDetail, failed && styles.stepDetailError]}
          >
            {step.detail}
          </TextMalet>
        ) : null}

        {showResult ? (
          <View style={styles.stepResult}>
            {step.result?.rows?.map((row, rowIndex) => (
              <View
                key={`${row.label}-${rowIndex}`}
                style={[
                  styles.stepResultRow,
                  rowIndex > 0 && styles.stepResultRowDivider,
                ]}
              >
                <TextMalet style={styles.stepResultLabel} numberOfLines={1}>
                  {row.label}
                </TextMalet>
                <TextMalet
                  style={[
                    styles.stepResultValue,
                    row.tone === 'muted' && styles.stepResultValueMuted,
                    row.tone === 'positive' && styles.stepResultValuePositive,
                    row.tone === 'warning' && styles.stepResultValueWarning,
                  ]}
                  numberOfLines={1}
                >
                  {row.value}
                </TextMalet>
              </View>
            ))}

            {step.result?.chips && step.result.chips.length > 0 ? (
              <View style={styles.stepChips}>
                {step.result.chips.map((chip) => (
                  <View key={chip} style={styles.stepChip}>
                    <TextMalet style={styles.stepChipText}>{chip}</TextMalet>
                  </View>
                ))}
              </View>
            ) : null}

            {step.result?.note ? (
              <TextMalet style={styles.stepNote}>{step.result.note}</TextMalet>
            ) : null}
          </View>
        ) : null}

        {hasPayload ? (
          <TouchableOpacity
            style={styles.payloadToggle}
            onPress={() => setShowPayload((value) => !value)}
            activeOpacity={0.65}
            accessibilityRole="button"
            accessibilityLabel={
              showPayload ? t('steps.hideDetail') : t('steps.detail')
            }
          >
            <Feather name="code" size={10} color="#71717a" />
            <TextMalet style={styles.payloadToggleText}>
              {showPayload ? t('steps.hideDetail') : t('steps.detail')}
            </TextMalet>
          </TouchableOpacity>
        ) : null}

        {showPayload ? (
          <View style={styles.payloadBox}>
            {inputText ? (
              <View>
                <TextMalet style={styles.payloadLabel}>
                  {t('steps.input')}
                </TextMalet>
                <TextMalet style={styles.payloadText}>{inputText}</TextMalet>
              </View>
            ) : null}
            {outputText ? (
              <View style={inputText ? styles.payloadSectionGap : undefined}>
                <TextMalet style={styles.payloadLabel}>
                  {t('steps.output')}
                </TextMalet>
                <TextMalet style={styles.payloadText}>{outputText}</TextMalet>
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}

function ApprovalCard({
  approval,
  onDecide,
}: {
  approval: AgentApproval;
  onDecide: (choice: 'approve' | 'reject') => Promise<boolean>;
}) {
  const { t, i18n } = useTranslation('ai');
  const locale = i18n.language.startsWith('en') ? 'en' : 'es';
  const [busy, setBusy] = useState<'approve' | 'reject' | null>(null);
  const [failed, setFailed] = useState(false);

  const entries = useMemo(
    () => Object.entries(approval.arguments ?? {}).slice(0, 8),
    [approval.arguments]
  );

  const decide = useCallback(
    async (choice: 'approve' | 'reject') => {
      if (busy) return;
      setBusy(choice);
      setFailed(false);
      const ok = await onDecide(choice);
      if (!ok) {
        setFailed(true);
        setBusy(null);
      }
    },
    [busy, onDecide]
  );

  return (
    <View style={styles.approvalCard}>
      <View style={styles.approvalHeader}>
        <View style={styles.approvalIcon}>
          <Feather name="shield" size={12} color="#7c3aed" />
        </View>
        <TextMalet style={styles.approvalTitle}>
          {t('approvals.title')}
        </TextMalet>
      </View>

      <TextMalet style={styles.approvalTool}>
        {toolLabel(approval.toolName, locale)}
      </TextMalet>

      {entries.length > 0 ? (
        <View style={styles.approvalArgs}>
          <TextMalet style={styles.approvalArgsLabel}>
            {t('approvals.arguments')}
          </TextMalet>
          {entries.map(([key, value]) => (
            <View key={key} style={styles.approvalArgRow}>
              <TextMalet style={styles.approvalArgKey} numberOfLines={1}>
                {humanizeKey(key)}
              </TextMalet>
              <TextMalet style={styles.approvalArgValue} numberOfLines={2}>
                {formatArgumentValue(value, locale)}
              </TextMalet>
            </View>
          ))}
        </View>
      ) : null}

      {failed ? (
        <TextMalet style={styles.approvalError}>
          {t('approvals.error')}
        </TextMalet>
      ) : null}

      <View style={styles.approvalActions}>
        <TouchableOpacity
          style={[
            styles.approvalReject,
            Boolean(busy) && styles.approvalButtonDisabled,
          ]}
          onPress={() => void decide('reject')}
          disabled={Boolean(busy)}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={t('approvals.reject')}
        >
          {busy === 'reject' ? (
            <ActivityIndicator size="small" color="#52525b" />
          ) : (
            <TextMalet style={styles.approvalRejectText}>
              {t('approvals.reject')}
            </TextMalet>
          )}
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.approvalApprove,
            Boolean(busy) && styles.approvalButtonDisabled,
          ]}
          onPress={() => void decide('approve')}
          disabled={Boolean(busy)}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel={t('approvals.approve')}
        >
          {busy === 'approve' ? (
            <ActivityIndicator size="small" color="#ffffff" />
          ) : (
            <>
              <Feather name="check" size={12} color="#ffffff" />
              <TextMalet style={styles.approvalApproveText}>
                {t('approvals.approve')}
              </TextMalet>
            </>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

function HarnessMessage({
  message,
  onRetry,
  onFeedback,
  onApproval,
}: {
  message: ChatMessage;
  onRetry?: (id: string) => void;
  onFeedback?: (id: string, type: 'like' | 'dislike') => void;
  onApproval?: (
    approvalId: string,
    decision: 'approve' | 'reject'
  ) => Promise<void> | void;
}) {
  const { t, i18n } = useTranslation('ai');
  const locale = i18n.language.startsWith('en') ? 'en' : 'es';
  const markdownStyles = useMarkdownStyles();
  const [feedback, setFeedback] = useState<'like' | 'dislike' | null>(null);
  const [copied, setCopied] = useState(false);
  const [proposalDecision, setProposalDecision] = useState<
    'pending' | 'applied' | 'dismissed'
  >('pending');
  const [receipts, setReceipts] = useState<
    Record<string, { decision: 'approved' | 'rejected'; toolName: string }>
  >({});

  const handleCopy = useCallback(async () => {
    await Clipboard.setStringAsync(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }, [message.content]);

  const handleFeedback = useCallback(
    (type: 'like' | 'dislike') => {
      setFeedback(type);
      onFeedback?.(message.id, type);
    },
    [message.id, onFeedback]
  );

  const handleDecide = useCallback(
    async (approval: AgentApproval, choice: 'approve' | 'reject') => {
      try {
        await onApproval?.(approval.id, choice);
        setReceipts((current) => ({
          ...current,
          [approval.id]: {
            decision: choice === 'approve' ? 'approved' : 'rejected',
            toolName: approval.toolName,
          },
        }));
        return true;
      } catch {
        return false;
      }
    },
    [onApproval]
  );

  if (message.role === 'user') {
    return (
      <View style={styles.userRow}>
        <View
          style={[
            styles.userBubble,
            message.status === 'error' && styles.userBubbleError,
          ]}
        >
          <TextMalet style={styles.userText}>{message.content}</TextMalet>
        </View>
        {message.status === 'error' && onRetry ? (
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => onRetry(message.id)}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={t('actions.retry')}
          >
            <Feather name="refresh-cw" size={12} color="#71717a" />
            <TextMalet style={styles.retryText}>{t('actions.retry')}</TextMalet>
          </TouchableOpacity>
        ) : null}
      </View>
    );
  }

  const pendingApprovals = (message.approvals ?? []).filter(
    (approval) => approval.status === 'pending'
  );
  const decidedReceipts = Object.entries(receipts);

  return (
    <View style={styles.agentRow}>
      {message.steps && message.steps.length > 0 ? (
        <View style={styles.timeline}>
          {message.steps.map((step, index) => (
            <HarnessStep
              key={step.id}
              step={step}
              last={index === message.steps!.length - 1}
            />
          ))}
        </View>
      ) : null}

      {message.content ? (
        <View style={styles.agentBody}>
          <Markdown style={markdownStyles}>{message.content}</Markdown>
          {message.isRunning ? (
            <View style={styles.streamingRow}>
              <StreamingCaret />
            </View>
          ) : null}
        </View>
      ) : message.isRunning ? (
        <ThinkingDots label={t('thinking')} />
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

      {pendingApprovals.length > 0 || decidedReceipts.length > 0 ? (
        <View style={styles.approvals}>
          {pendingApprovals.map((approval) => (
            <ApprovalCard
              key={approval.id}
              approval={approval}
              onDecide={(choice) => handleDecide(approval, choice)}
            />
          ))}
          {decidedReceipts.map(([id, receipt]) => (
            <View key={id} style={styles.receipt}>
              <Feather
                name={
                  receipt.decision === 'approved' ? 'check-circle' : 'x-circle'
                }
                size={12}
                color={
                  receipt.decision === 'approved' ? '#15803d' : '#71717a'
                }
              />
              <TextMalet style={styles.receiptText}>
                {toolLabel(receipt.toolName, locale)} ·{' '}
                {receipt.decision === 'approved'
                  ? t('approvals.approved')
                  : t('approvals.rejected')}
              </TextMalet>
            </View>
          ))}
        </View>
      ) : null}

      {message.content && !message.isRunning ? (
        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.action}
            onPress={() => void handleCopy()}
            activeOpacity={0.65}
            accessibilityRole="button"
            accessibilityLabel={copied ? t('actions.copied') : t('actions.copy')}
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
            accessibilityLabel={t('actions.helpful')}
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
            accessibilityLabel={t('actions.notHelpful')}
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

export default memo(HarnessMessage);

const styles = StyleSheet.create({
  userRow: {
    alignItems: 'flex-end',
    marginBottom: 20,
  },
  userBubble: {
    maxWidth: '86%',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 18,
    borderBottomRightRadius: 6,
    backgroundColor: '#f4f4f5',
  },
  userBubbleError: {
    backgroundColor: '#fef2f2',
  },
  userText: {
    color: '#18181b',
    fontSize: 14.5,
    lineHeight: 21,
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
    marginBottom: 26,
  },
  agentBody: {
    paddingLeft: 0,
  },
  streamingRow: {
    alignItems: 'flex-start',
    marginTop: 1,
  },
  timeline: {
    marginBottom: 14,
    gap: 0,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
  },
  stepPending: {
    opacity: 0.4,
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
  stepDotCard: {
    marginTop: 9,
  },
  stepDotRunning: {
    borderColor: '#8b5cf6',
    backgroundColor: '#f5f3ff',
  },
  stepDotPulse: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#8b5cf6',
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
    minHeight: 18,
    marginTop: 2,
    backgroundColor: '#e8e8eb',
  },
  stepBody: {
    flex: 1,
    minWidth: 0,
    paddingBottom: 10,
  },
  stepCard: {
    marginBottom: 7,
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#ececef',
    borderRadius: 10,
    backgroundColor: '#fafafa',
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 16,
  },
  stepHeaderSpacer: {
    flex: 1,
  },
  stepLabel: {
    flexShrink: 1,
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
  stepStatusShimmer: {
    width: 30,
  },
  stepDuration: {
    color: '#b4b4bb',
    fontFamily: 'monospace',
    fontSize: 8.5,
  },
  stepErrorTag: {
    color: '#dc2626',
    fontFamily: 'monospace',
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  reasoningText: {
    marginTop: 3,
    color: '#71717a',
    fontSize: 12,
    lineHeight: 18,
  },
  stepDetail: {
    marginTop: 2,
    color: '#71717a',
    fontSize: 10.5,
    lineHeight: 15,
  },
  stepDetailError: {
    color: '#b91c1c',
  },
  stepResult: {
    marginTop: 7,
    overflow: 'hidden',
    borderRadius: 8,
    backgroundColor: '#f2f2f4',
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
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#e4e4e7',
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
  payloadToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    marginTop: 6,
    paddingVertical: 2,
  },
  payloadToggleText: {
    color: '#71717a',
    fontSize: 9.5,
    fontWeight: '600',
  },
  payloadBox: {
    marginTop: 6,
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#ffffff',
  },
  payloadSectionGap: {
    marginTop: 8,
  },
  payloadLabel: {
    color: '#a1a1aa',
    fontFamily: 'monospace',
    fontSize: 8.5,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  payloadText: {
    marginTop: 3,
    color: '#3f3f46',
    fontFamily: 'monospace',
    fontSize: 9.5,
    lineHeight: 14,
  },
  proposal: {
    marginTop: 12,
    padding: 13,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#e4e4e7',
    borderRadius: 12,
    backgroundColor: '#fafafa',
  },
  approvals: {
    marginTop: 12,
    gap: 8,
  },
  approvalCard: {
    padding: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#e6e2f5',
    borderRadius: 12,
    backgroundColor: '#fbfaff',
  },
  approvalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  approvalIcon: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    backgroundColor: '#f1edff',
  },
  approvalTitle: {
    color: '#6d28d9',
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  approvalTool: {
    marginTop: 7,
    color: '#18181b',
    fontSize: 13,
    fontWeight: '700',
  },
  approvalArgs: {
    marginTop: 8,
    overflow: 'hidden',
    borderRadius: 8,
    backgroundColor: '#ffffff',
  },
  approvalArgsLabel: {
    paddingHorizontal: 9,
    paddingTop: 7,
    color: '#a1a1aa',
    fontFamily: 'monospace',
    fontSize: 8.5,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  approvalArgRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  approvalArgKey: {
    flex: 1,
    color: '#71717a',
    fontSize: 10.5,
  },
  approvalArgValue: {
    maxWidth: '58%',
    color: '#18181b',
    fontSize: 10.5,
    fontWeight: '600',
    textAlign: 'right',
  },
  approvalError: {
    marginTop: 8,
    color: '#b91c1c',
    fontSize: 10.5,
  },
  approvalActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 11,
  },
  approvalReject: {
    flex: 1,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#dedee2',
    borderRadius: 9,
    backgroundColor: '#ffffff',
  },
  approvalRejectText: {
    color: '#52525b',
    fontSize: 12,
    fontWeight: '600',
  },
  approvalApprove: {
    flex: 1,
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 9,
    backgroundColor: '#18181b',
  },
  approvalApproveText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  approvalButtonDisabled: {
    opacity: 0.6,
  },
  receipt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 2,
    paddingVertical: 2,
  },
  receiptText: {
    color: '#71717a',
    fontSize: 11,
    fontWeight: '500',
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
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#dedee2',
    borderRadius: 9,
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
    borderRadius: 9,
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
