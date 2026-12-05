import * as Clipboard from 'expo-clipboard';
import type { Root, RootContent } from 'hast';
import { createLowlight, common } from 'lowlight';
import { Check, Copy, FileCode2 } from 'lucide-react-native';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextStyle,
    TouchableOpacity,
    View,
} from 'react-native';
import TextMalet from '@/components/TextMalet/TextMalet';
import { notify } from '@/components/cuaderno/format';
import {
    languageFileName,
    languageHighlight,
    languageLabel,
} from './codeLanguages';

const MONO = Platform.select({
    ios: 'Menlo',
    android: 'monospace',
    default: 'monospace',
});

const CODE_FONT_SIZE = 13;
const CODE_LINE_HEIGHT = 21;

/** Instancia única: registra las gramáticas comunes de highlight.js. */
const lowlight = createLowlight(common);

const CACHE_MAX = 60;
const highlightCache = new Map<string, Root | null>();

const getHighlighted = (code: string, language: string): Root | null => {
    const key = `${language}:${code}`;
    if (highlightCache.has(key)) {
        const cached = highlightCache.get(key) ?? null;
        // LRU: refresca la posición de la entrada usada.
        highlightCache.delete(key);
        highlightCache.set(key, cached);
        return cached;
    }

    let result: Root | null = null;
    if (language && lowlight.registered(language)) {
        try {
            result = lowlight.highlight(language, code);
        } catch {
            result = null;
        }
    }

    if (highlightCache.size >= CACHE_MAX) {
        const oldest = highlightCache.keys().next().value;
        if (oldest) highlightCache.delete(oldest);
    }
    highlightCache.set(key, result);
    return result;
};

/**
 * Paleta clara alineada con la web: rojo para keywords, azul para strings,
 * violeta para funciones y verde para etiquetas. El resto hereda el texto.
 */
const TOKEN_COLORS: Record<string, TextStyle> = {
    'hljs-comment': { color: '#67676f', fontStyle: 'italic' },
    'hljs-quote': { color: '#67676f', fontStyle: 'italic' },
    'hljs-keyword': { color: '#cf222e' },
    'hljs-selector-tag': { color: '#cf222e' },
    'hljs-literal': { color: '#cf222e' },
    'hljs-type': { color: '#cf222e' },
    'hljs-built_in': { color: '#cf222e' },
    'hljs-doctag': { color: '#67676f' },
    'hljs-string': { color: '#0a3069' },
    'hljs-regexp': { color: '#0a3069' },
    'hljs-addition': { color: '#0a3069' },
    'hljs-number': { color: '#0550ae' },
    'hljs-symbol': { color: '#0550ae' },
    'hljs-bullet': { color: '#0550ae' },
    'hljs-title': { color: '#8250df' },
    'hljs-section': { color: '#8250df' },
    'hljs-function': { color: '#8250df' },
    'hljs-attr': { color: '#953800' },
    'hljs-attribute': { color: '#953800' },
    'hljs-variable': { color: '#953800' },
    'hljs-template-variable': { color: '#953800' },
    'hljs-params': { color: '#953800' },
    'hljs-tag': { color: '#116329' },
    'hljs-name': { color: '#116329' },
    'hljs-selector-id': { color: '#116329' },
    'hljs-selector-class': { color: '#116329' },
    'hljs-meta': { color: '#67676f' },
    'hljs-deletion': { color: '#cf222e' },
    'hljs-emphasis': { fontStyle: 'italic' },
    'hljs-strong': { fontWeight: '700' },
    'hljs-link': { textDecorationLine: 'underline' },
};

const tokenStyle = (classNames: string[]): TextStyle | undefined => {
    for (const name of classNames) {
        const style = TOKEN_COLORS[name];
        if (style) return style;
    }
    return undefined;
};

const renderNode = (node: RootContent, key: string): React.ReactNode => {
    if (node.type === 'text') return node.value;
    if (node.type !== 'element') return null;

    const classNames = Array.isArray(node.properties?.className)
        ? (node.properties.className as string[])
        : [];

    return (
        <Text key={key} style={tokenStyle(classNames)}>
            {node.children.map((child, index) =>
                renderNode(child, `${key}-${index}`)
            )}
        </Text>
    );
};

interface CodeBlockProps {
    code: string;
    language?: string | null;
}

/** Bloque de código con highlight claro, números de línea y copiar. */
const CodeBlock = memo(function CodeBlock({ code, language }: CodeBlockProps) {
    const { t } = useTranslation('notes');
    const [copied, setCopied] = useState(false);
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(
        () => () => {
            if (timerRef.current) clearTimeout(timerRef.current);
        },
        []
    );

    const cleanCode = code.replace(/\n$/, '');
    const highlightLanguage = languageHighlight(language);
    const highlighted = useMemo(
        () => getHighlighted(cleanCode, highlightLanguage),
        [cleanCode, highlightLanguage]
    );

    const lineCount = cleanCode.length === 0 ? 1 : cleanCode.split('\n').length;
    const lineNumbers = Array.from({ length: lineCount }, (_, i) => i + 1).join('\n');
    const gutterWidth = Math.max(38, String(lineCount).length * 8 + 20);
    const label = languageLabel(language);
    const fileName = languageFileName(language);

    const copy = async () => {
        try {
            await Clipboard.setStringAsync(cleanCode);
            setCopied(true);
            if (timerRef.current) clearTimeout(timerRef.current);
            timerRef.current = setTimeout(() => setCopied(false), 1600);
        } catch {
            notify('error', t('code.copyError'));
        }
    };

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <View style={styles.file}>
                    <FileCode2 size={14} color="#67676f" strokeWidth={1.9} />
                    <TextMalet style={styles.fileName} numberOfLines={1}>
                        {fileName}
                    </TextMalet>
                </View>

                <View style={styles.actions}>
                    <TextMalet style={styles.language} numberOfLines={1}>
                        {label}
                    </TextMalet>

                    <TouchableOpacity
                        style={[styles.copyButton, copied && styles.copyButtonDone]}
                        onPress={copy}
                        activeOpacity={0.65}
                        accessibilityRole="button"
                        accessibilityLabel={
                            copied ? t('code.copied') : t('code.copy')
                        }
                        accessibilityHint={
                            copied
                                ? t('code.copiedHint')
                                : t('code.copyHint')
                        }
                        hitSlop={8}
                    >
                        {copied ? (
                            <Check size={14} color="#15803d" strokeWidth={2.2} />
                        ) : (
                            <Copy size={14} color="#67676f" strokeWidth={1.9} />
                        )}
                        <TextMalet
                            style={[styles.copyText, copied && styles.copyTextDone]}
                            accessibilityLiveRegion="polite"
                        >
                            {copied
                                ? t('common:actions.copied')
                                : t('common:actions.copy')}
                        </TextMalet>
                    </TouchableOpacity>
                </View>
            </View>

            <View style={styles.body}>
                <View
                    style={[styles.gutter, { width: gutterWidth }]}
                    accessible={false}
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                >
                    <Text style={styles.lineNumbers}>{lineNumbers}</Text>
                </View>

                <ScrollView
                    horizontal
                    bounces={false}
                    showsHorizontalScrollIndicator={false}
                    style={styles.codeScroll}
                    contentContainerStyle={styles.codeContent}
                >
                    <Text style={styles.codeText} selectable>
                        {highlighted
                            ? highlighted.children.map((child, index) =>
                                  renderNode(child, String(index))
                              )
                            : cleanCode}
                    </Text>
                </ScrollView>
            </View>
        </View>
    );
});

export default CodeBlock;

const styles = StyleSheet.create({
    container: {
        backgroundColor: '#f2f2f4',
        borderWidth: 1,
        borderColor: '#d8d8de',
        borderRadius: 12,
        marginVertical: 12,
        overflow: 'hidden',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        paddingHorizontal: 12,
        paddingVertical: 8,
        backgroundColor: '#e9e9ec',
        borderBottomWidth: 1,
        borderBottomColor: '#d8d8de',
    },
    file: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        flexShrink: 1,
        minWidth: 0,
    },
    fileName: {
        fontFamily: MONO,
        fontSize: 11.5,
        lineHeight: 15,
        color: '#67676f',
        letterSpacing: -0.1,
        flexShrink: 1,
    },
    actions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        flexShrink: 0,
    },
    language: {
        fontFamily: MONO,
        fontSize: 11,
        lineHeight: 15,
        color: '#67676f',
    },
    copyButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
        minWidth: 74,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 7,
        borderWidth: 1,
        borderColor: 'transparent',
    },
    copyButtonDone: {
        backgroundColor: 'rgba(22, 163, 74, 0.10)',
        borderColor: 'rgba(22, 163, 74, 0.22)',
    },
    copyText: {
        fontSize: 11,
        fontWeight: '600',
        color: '#67676f',
    },
    copyTextDone: {
        color: '#15803d',
    },
    body: {
        flexDirection: 'row',
        backgroundColor: '#f2f2f4',
    },
    gutter: {
        paddingTop: 12,
        paddingBottom: 12,
        paddingHorizontal: 10,
        borderRightWidth: 1,
        borderRightColor: '#dedee3',
        backgroundColor: '#ededf0',
    },
    lineNumbers: {
        fontFamily: MONO,
        fontSize: CODE_FONT_SIZE,
        lineHeight: CODE_LINE_HEIGHT,
        color: '#9a9aa3',
        textAlign: 'right',
    },
    codeScroll: {
        flex: 1,
    },
    codeContent: {
        paddingTop: 12,
        paddingBottom: 12,
        paddingHorizontal: 12,
    },
    codeText: {
        fontFamily: MONO,
        fontSize: CODE_FONT_SIZE,
        lineHeight: CODE_LINE_HEIGHT,
        color: '#18181b',
        flexShrink: 0,
    },
});
