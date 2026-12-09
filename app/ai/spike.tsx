import SpikeMessage from '@/components/malet-ai/assistant-spike/SpikeMessage';
import {
  spikeAdapter,
  spikeInitialMessages,
} from '@/components/malet-ai/assistant-spike/spikeAdapter';
import TextMalet from '@/components/TextMalet/TextMalet';
import { Feather } from '@expo/vector-icons';
import {
  AssistantRuntimeProvider,
  ComposerPrimitive,
  ThreadPrimitive,
  useLocalRuntime,
} from '@assistant-ui/react-native';
import { router } from 'expo-router';
import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function AssistantSpikeScreen() {
  const runtime = useLocalRuntime(spikeAdapter, {
    initialMessages: spikeInitialMessages,
  });

  return (
    <View style={styles.root}>
      <StatusBar backgroundColor="#efeff1" barStyle="dark-content" />
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.shell}>
          <AssistantRuntimeProvider runtime={runtime}>
            <KeyboardAvoidingView
              style={styles.flex}
              behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
              keyboardVerticalOffset={16}
            >
              <View style={styles.header}>
                <TouchableOpacity
                  style={styles.backButton}
                  onPress={() => router.back()}
                  accessibilityRole="button"
                  accessibilityLabel="Volver"
                >
                  <Feather name="arrow-left" size={20} color="#18181b" />
                </TouchableOpacity>

                <View style={styles.headerCopy}>
                  <TextMalet style={styles.title}>assistant-ui</TextMalet>
                  <TextMalet style={styles.subtitle}>
                    Spike local · datos de ejemplo
                  </TextMalet>
                </View>

                <View style={styles.headerBadge}>
                  <TextMalet style={styles.headerBadgeText}>PRIMITIVES</TextMalet>
                </View>
              </View>

              <ThreadPrimitive.Root style={styles.flex}>
                <ThreadPrimitive.MessagesFlatList
                  style={styles.flex}
                  contentContainerStyle={styles.messages}
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  autoScroll
                >
                  {({ message }) => <SpikeMessage message={message} />}
                </ThreadPrimitive.MessagesFlatList>
              </ThreadPrimitive.Root>

              <View style={styles.composerWrap}>
                <ComposerPrimitive.Root style={styles.composer}>
                  <ComposerPrimitive.Input
                    placeholder="Pregunta, planifica o pide una acción…"
                    placeholderTextColor="#a1a1aa"
                    multiline
                    style={styles.input}
                  />
                  <ComposerPrimitive.Send style={styles.sendButton}>
                    <Feather name="arrow-up" size={16} color="#ffffff" />
                  </ComposerPrimitive.Send>
                </ComposerPrimitive.Root>
              </View>
            </KeyboardAvoidingView>
          </AssistantRuntimeProvider>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#efeff1',
  },
  safe: {
    flex: 1,
    padding: 7,
  },
  shell: {
    flex: 1,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 26,
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.14,
    shadowRadius: 34,
    elevation: 12,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#ececef',
    backgroundColor: '#ffffff',
  },
  backButton: {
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
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  subtitle: {
    marginTop: 1,
    color: '#a1a1aa',
    fontSize: 10,
  },
  headerBadge: {
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 6,
    backgroundColor: '#fafafa',
  },
  headerBadgeText: {
    color: '#71717a',
    fontFamily: 'monospace',
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  messages: {
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 14,
  },
  composerWrap: {
    paddingHorizontal: 12,
    paddingTop: 4,
    paddingBottom: 10,
    backgroundColor: '#ffffff',
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 13,
    paddingTop: 10,
    paddingBottom: 8,
    borderWidth: 1,
    borderColor: '#dedee2',
    borderRadius: 18,
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 4,
  },
  input: {
    flex: 1,
    minHeight: 36,
    maxHeight: 120,
    paddingTop: 2,
    paddingBottom: 4,
    color: '#18181b',
    fontSize: 14,
    lineHeight: 20,
  },
  sendButton: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#18181b',
  },
});
