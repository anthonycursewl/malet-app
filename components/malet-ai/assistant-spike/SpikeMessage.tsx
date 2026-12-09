import TextMalet from '@/components/TextMalet/TextMalet';
import {
  SkeletonBlock,
  SkeletonShimmer,
} from '@/components/cuaderno/Skeletons';
import type {
  MessageState,
  ReasoningMessagePart,
  ToolCallMessagePart,
} from '@assistant-ui/react-native';
import { MessagePrimitive } from '@assistant-ui/react-native';
import { Feather } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import Markdown from 'react-native-markdown-display';

type DemoItem =
  | string
  | {
      name?: string;
      amount?: number;
      currency?: string;
      next?: string;
    };

type ToolResult = {
  items?: DemoItem[];
  accounts?: number;
  subscriptions?: number;
  balance?: string;
  note?: string;
};

type ConfirmationData = {
  title: string;
  detail: string;
  confirmLabel: string;
  cancelLabel: string;
};

const TOOL_LABELS: Record<string, string> = {
  read_context: 'Leyendo contexto',
  list_subscriptions: 'Listando suscripciones',
  check_upcoming: 'Revisando próximos cobros',
  check_subscriptions: 'Consultando suscripciones',
  search_notes: 'Buscando notas',
  list_tags: 'Leyendo etiquetas',
};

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
      paragraph: {
        marginTop: 0,
        marginBottom: 7,
      },
      strong: {
        fontWeight: '700' as const,
        color: '#0f172a',
      },
      bullet_list: { marginVertical: 3 },
      ordered_list: { marginVertical: 3 },
      list_item: { marginVertical: 2 },
      bullet_list_icon: { color: '#71717a', marginRight: 6 },
      ordered_list_icon: { color: '#71717a', marginRight: 6 },
      code_inline: {
        backgroundColor: '#f4f4f5',
        color: '#18181b',
        paddingHorizontal: 5,
        paddingVertical: 1,
        borderRadius: 3,
        fontFamily: 'monospace',
        fontSize: 12.5,
      },
    }),
    []
  );
}

function summarizeTool(part: ToolCallMessagePart): string {
  const result = part.result as ToolResult | undefined;
  if (part.isError) return result?.note ?? 'No respondió';
  if (!result) return 'Ejecutando…';
  if (result.items?.length) return `${result.items.length} resultados`;
  if (result.subscriptions !== undefined) {
    return `${result.subscriptions} suscripciones`;
  }
  if (result.accounts !== undefined) {
    return `${result.accounts} cuentas · ${result.balance ?? ''}`;
  }
  return 'Listo';
}

function ReasoningRow({ part }: { part: ReasoningMessagePart }) {
  const running = part.status?.type === 'running';

  return (
    <View style={styles.traceRow}>
      <View style={styles.traceRail}>
        <View
          style={[styles.traceDot, running && styles.traceDotRunning]}
        />
      </View>
      <View style={styles.traceBody}>
        <TextMalet style={styles.traceLabel}>{part.text}</TextMalet>
        {running ? (
          <SkeletonShimmer style={styles.traceShimmer}>
            <SkeletonBlock h={4} w="64%" r={2} />
          </SkeletonShimmer>
        ) : null}
      </View>
    </View>
  );
}

function ToolCard({ part }: { part: ToolCallMessagePart }) {
  const result = part.result as ToolResult | undefined;
  const done = part.result !== undefined;
  const failed = part.isError === true;
  const strings = result?.items?.filter(
    (item): item is string => typeof item === 'string'
  );
  const objects = result?.items?.filter(
    (item): item is Exclude<DemoItem, string> => typeof item !== 'string'
  );

  return (
    <View style={styles.traceRow}>
      <View style={styles.traceRail}>
        <View
          style={[
            styles.traceDot,
            done && !failed && styles.traceDotDone,
            failed && styles.traceDotError,
          ]}
        >
          {done && !failed ? (
            <Feather name="check" size={8} color="#ffffff" />
          ) : failed ? (
            <Feather name="alert-triangle" size={7} color="#dc2626" />
          ) : null}
        </View>
      </View>

      <View style={styles.traceBody}>
        <View style={styles.traceHeader}>
          <TextMalet
            style={[styles.traceLabel, failed && styles.traceLabelError]}
          >
            {TOOL_LABELS[part.toolName] ?? part.toolName}
          </TextMalet>
          <TextMalet style={styles.traceKind}>TOOL</TextMalet>
        </View>
        <TextMalet
          style={[styles.traceDetail, failed && styles.traceDetailError]}
        >
          {summarizeTool(part)}
        </TextMalet>

        {objects && objects.length > 0 ? (
          <View style={styles.toolRows}>
            {objects.slice(0, 3).map((item, index) => (
              <View
                key={`${item.name ?? 'item'}-${index}`}
                style={[styles.toolRow, index > 0 && styles.toolRowDivider]}
              >
                <TextMalet style={styles.toolRowLabel} numberOfLines={1}>
                  {item.name ?? '—'}
                </TextMalet>
                <TextMalet style={styles.toolRowValue} numberOfLines={1}>
                  {item.amount !== undefined
                    ? `${item.amount.toFixed(2)} ${item.currency ?? ''}`
                    : item.next ?? ''}
                </TextMalet>
              </View>
            ))}
          </View>
        ) : null}

        {strings && strings.length > 0 ? (
          <View style={styles.chips}>
            {strings.slice(0, 6).map((chip) => (
              <View key={chip} style={styles.chip}>
                <TextMalet style={styles.chipText}>{chip}</TextMalet>
              </View>
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}

function ConfirmationCard({ data }: { data: ConfirmationData }) {
  const [decision, setDecision] = useState<
    'pending' | 'applied' | 'dismissed'
  >('pending');

  return (
    <View style={styles.proposal}>
      <TextMalet style={styles.proposalTitle}>{data.title}</TextMalet>
      <TextMalet style={styles.proposalDetail}>{data.detail}</TextMalet>

      {decision === 'pending' ? (
        <View style={styles.proposalActions}>
          <TouchableOpacity
            style={styles.proposalCancel}
            onPress={() => setDecision('dismissed')}
            activeOpacity={0.7}
          >
            <TextMalet style={styles.proposalCancelText}>
              {data.cancelLabel}
            </TextMalet>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.proposalConfirm}
            onPress={() => setDecision('applied')}
            activeOpacity={0.75}
          >
            <Feather name="check" size={12} color="#ffffff" />
            <TextMalet style={styles.proposalConfirmText}>
              {data.confirmLabel}
            </TextMalet>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.proposalReceipt}>
          <Feather
            name={decision === 'applied' ? 'check' : 'x'}
            size={12}
            color={decision === 'applied' ? '#15803d' : '#71717a'}
          />
          <TextMalet
            style={[
              styles.proposalReceiptText,
              decision === 'applied' && styles.proposalReceiptTextApplied,
            ]}
          >
            {decision === 'applied'
              ? 'Pausadas'
              : 'Se mantienen activas'}
          </TextMalet>
        </View>
      )}
    </View>
  );
}

export default function SpikeMessage({ message }: { message: MessageState }) {
  const markdownStyles = useMarkdownStyles();

  if (message.role === 'user') {
    return (
      <MessagePrimitive.Root style={styles.userRow}>
        <View style={styles.userBubble}>
          <MessagePrimitive.Content
            renderText={({ part }) => (
              <TextMalet style={styles.userText}>{part.text}</TextMalet>
            )}
          />
        </View>
      </MessagePrimitive.Root>
    );
  }

  return (
    <MessagePrimitive.Root style={styles.agentRow}>
      <MessagePrimitive.Content
        renderReasoning={({ part }) => <ReasoningRow part={part} />}
        renderToolCall={({ part }) => <ToolCard part={part} />}
        renderData={({ part }) =>
          part.name === 'confirmation' ? (
            <ConfirmationCard data={part.data as ConfirmationData} />
          ) : (
            <View />
          )
        }
        renderText={({ part }) => (
          <View style={styles.agentBody}>
            <Markdown style={markdownStyles}>{part.text}</Markdown>
          </View>
        )}
      />
    </MessagePrimitive.Root>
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
  userText: {
    color: '#18181b',
    fontSize: 14,
    lineHeight: 20,
  },
  agentRow: {
    marginBottom: 22,
  },
  agentBody: {
    marginTop: 4,
  },
  traceRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    minHeight: 32,
  },
  traceRail: {
    width: 13,
    alignItems: 'center',
    alignSelf: 'stretch',
  },
  traceDot: {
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
  traceDotRunning: {
    borderColor: '#18181b',
    backgroundColor: '#f4f4f5',
  },
  traceDotDone: {
    borderColor: '#18181b',
    backgroundColor: '#18181b',
  },
  traceDotError: {
    borderColor: '#dc2626',
    backgroundColor: '#fef2f2',
  },
  traceBody: {
    flex: 1,
    minWidth: 0,
    paddingBottom: 9,
  },
  traceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  traceLabel: {
    color: '#3f3f46',
    fontSize: 11.5,
    fontWeight: '600',
    lineHeight: 16,
  },
  traceLabelError: {
    color: '#b91c1c',
  },
  traceKind: {
    color: '#a1a1aa',
    fontFamily: 'monospace',
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  traceDetail: {
    marginTop: 1,
    color: '#a1a1aa',
    fontSize: 10,
    lineHeight: 14,
  },
  traceDetailError: {
    color: '#b91c1c',
  },
  traceShimmer: {
    marginTop: 3,
    width: '72%',
  },
  toolRows: {
    marginTop: 7,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#ececef',
    borderRadius: 10,
    backgroundColor: '#fafafa',
  },
  toolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  toolRowDivider: {
    borderTopWidth: 1,
    borderTopColor: '#ececef',
  },
  toolRowLabel: {
    flex: 1,
    color: '#71717a',
    fontSize: 10.5,
  },
  toolRowValue: {
    maxWidth: '58%',
    color: '#18181b',
    fontSize: 10.5,
    fontWeight: '600',
    textAlign: 'right',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: 7,
  },
  chip: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 999,
    backgroundColor: '#ffffff',
  },
  chipText: {
    color: '#3f3f46',
    fontSize: 9.5,
  },
  proposal: {
    marginTop: 12,
    padding: 13,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 14,
    backgroundColor: '#fafafa',
  },
  proposalTitle: {
    color: '#18181b',
    fontSize: 13,
    fontWeight: '700',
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
});
