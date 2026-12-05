import {
    Bold,
    Code,
    CodeXml,
    Heading1,
    Heading2,
    Heading3,
    ImagePlus,
    Italic,
    Link,
    Link2,
    List,
    ListChecks,
    ListOrdered,
    Minus,
    Quote,
    Strikethrough,
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';

export type MarkdownAction =
    | 'h1'
    | 'h2'
    | 'h3'
    | 'bold'
    | 'italic'
    | 'strike'
    | 'bullet'
    | 'ordered'
    | 'check'
    | 'quote'
    | 'inlinecode'
    | 'codeblock'
    | 'link'
    | 'wikilink'
    | 'image'
    | 'divider';

interface ToolAction {
    action: MarkdownAction;
    Icon: typeof Bold;
    labelKey: string;
}

/** Grupos separados por una línea fina, como la barra de Notion. */
const GROUPS: ToolAction[][] = [
    [
        { action: 'h1', Icon: Heading1, labelKey: 'toolbar.h1' },
        { action: 'h2', Icon: Heading2, labelKey: 'toolbar.h2' },
        { action: 'h3', Icon: Heading3, labelKey: 'toolbar.h3' },
    ],
    [
        { action: 'bold', Icon: Bold, labelKey: 'toolbar.bold' },
        { action: 'italic', Icon: Italic, labelKey: 'toolbar.italic' },
        { action: 'strike', Icon: Strikethrough, labelKey: 'toolbar.strike' },
    ],
    [
        { action: 'bullet', Icon: List, labelKey: 'toolbar.bullet' },
        { action: 'ordered', Icon: ListOrdered, labelKey: 'toolbar.ordered' },
        { action: 'check', Icon: ListChecks, labelKey: 'toolbar.check' },
        { action: 'quote', Icon: Quote, labelKey: 'toolbar.quote' },
    ],
    [
        { action: 'inlinecode', Icon: CodeXml, labelKey: 'toolbar.inlinecode' },
        { action: 'codeblock', Icon: Code, labelKey: 'toolbar.codeblock' },
        { action: 'link', Icon: Link, labelKey: 'toolbar.link' },
        { action: 'wikilink', Icon: Link2, labelKey: 'toolbar.wikilink' },
        { action: 'image', Icon: ImagePlus, labelKey: 'toolbar.image' },
        { action: 'divider', Icon: Minus, labelKey: 'toolbar.divider' },
    ],
];

/**
 * Barra minimalista de formato: iconos sin cajas, agrupados y fija en la parte
 * inferior (se mantiene sobre el teclado).
 */
export default function MarkdownToolbar({
    onAction,
}: {
    onAction: (action: MarkdownAction) => void;
}) {
    const { t } = useTranslation('notes');
    return (
        <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.row}
        >
            {GROUPS.map((group, groupIndex) => (
                <View key={group[0].action} style={styles.group}>
                    {group.map(({ action, Icon, labelKey }) => (
                        <TouchableOpacity
                            key={action}
                            style={styles.button}
                            onPress={() => onAction(action)}
                            activeOpacity={0.5}
                            accessibilityRole="button"
                            accessibilityLabel={t(labelKey)}
                        >
                            <Icon size={17} color="#5f5e5b" strokeWidth={1.8} />
                        </TouchableOpacity>
                    ))}
                    {groupIndex < GROUPS.length - 1 && <View style={styles.separator} />}
                </View>
            ))}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 2,
        paddingRight: 2,
    },
    group: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 2,
    },
    button: {
        width: 32,
        height: 32,
        borderRadius: 6,
        alignItems: 'center',
        justifyContent: 'center',
    },
    separator: {
        width: 1,
        height: 15,
        backgroundColor: '#e9e9e7',
        marginHorizontal: 4,
    },
});
