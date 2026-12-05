import { FlashList } from '@shopify/flash-list';
import {
    Archive,
    ArrowDown,
    ArrowUpRight,
    BadgeCheck,
    BarChart3,
    Bold,
    BookOpen,
    Check,
    ChevronLeft,
    CircleHelp,
    Code as CodeIcon,
    Copy,
    FileText,
    Globe,
    Heading1,
    Heading2,
    ImagePlus,
    Italic,
    Lightbulb,
    Link,
    Link2,
    List,
    ListChecks,
    LocateFixed,
    Lock,
    Minus,
    MousePointer2,
    Move,
    Network,
    Pencil,
    Pin,
    Plus,
    Quote,
    RefreshCw,
    Search,
    Share2,
    Trash2,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import LayoutAuthenticated from '@/components/Layout/LayoutAuthenticated';
import TextMalet from '@/components/TextMalet/TextMalet';
import NotesHeader from '@/components/notes/NotesHeader';

type HelpRow =
    | { kind: 'hero'; key: string }
    | { kind: 'section'; key: string; titleKey: string }
    | {
          kind: 'item';
          key: string;
          icon: LucideIcon;
          titleKey: string;
          bodyKey: string;
      }
    | { kind: 'footer'; key: string; textKey: string };

/**
 * Filas planas para que FlashList monte solo lo visible. El contenido es texto
 * con tramos entre backticks: así la pantalla no crea todo el árbol de una vez.
 */
const HELP_ROWS: HelpRow[] = [
    { kind: 'hero', key: 'hero' },

    { kind: 'section', key: 'sec-start', titleKey: 'help.sections.start' },
    {
        kind: 'item',
        key: 'create',
        icon: Plus,
        titleKey: 'help.items.create.title',
        bodyKey: 'help.items.create.body',
    },
    {
        kind: 'item',
        key: 'blocks',
        icon: Pencil,
        titleKey: 'help.items.blocks.title',
        bodyKey: 'help.items.blocks.body',
    },
    {
        kind: 'item',
        key: 'save',
        icon: Check,
        titleKey: 'help.items.save.title',
        bodyKey: 'help.items.save.body',
    },
    {
        kind: 'item',
        key: 'search',
        icon: Search,
        titleKey: 'help.items.search.title',
        bodyKey: 'help.items.search.body',
    },

    { kind: 'section', key: 'sec-header', titleKey: 'help.sections.header' },
    {
        kind: 'item',
        key: 'help',
        icon: CircleHelp,
        titleKey: 'help.items.help.title',
        bodyKey: 'help.items.help.body',
    },
    {
        kind: 'item',
        key: 'map-entry',
        icon: Network,
        titleKey: 'help.items.map-entry.title',
        bodyKey: 'help.items.map-entry.body',
    },
    {
        kind: 'item',
        key: 'tutorial',
        icon: BookOpen,
        titleKey: 'help.items.tutorial.title',
        bodyKey: 'help.items.tutorial.body',
    },

    { kind: 'section', key: 'sec-format', titleKey: 'help.sections.format' },
    {
        kind: 'item',
        key: 'h1',
        icon: Heading1,
        titleKey: 'help.items.h1.title',
        bodyKey: 'help.items.h1.body',
    },
    {
        kind: 'item',
        key: 'h2',
        icon: Heading2,
        titleKey: 'help.items.h2.title',
        bodyKey: 'help.items.h2.body',
    },
    {
        kind: 'item',
        key: 'bold',
        icon: Bold,
        titleKey: 'help.items.bold.title',
        bodyKey: 'help.items.bold.body',
    },
    {
        kind: 'item',
        key: 'italic',
        icon: Italic,
        titleKey: 'help.items.italic.title',
        bodyKey: 'help.items.italic.body',
    },
    {
        kind: 'item',
        key: 'list',
        icon: List,
        titleKey: 'help.items.list.title',
        bodyKey: 'help.items.list.body',
    },
    {
        kind: 'item',
        key: 'checklist',
        icon: ListChecks,
        titleKey: 'help.items.checklist.title',
        bodyKey: 'help.items.checklist.body',
    },
    {
        kind: 'item',
        key: 'quote',
        icon: Quote,
        titleKey: 'help.items.quote.title',
        bodyKey: 'help.items.quote.body',
    },
    {
        kind: 'item',
        key: 'code',
        icon: CodeIcon,
        titleKey: 'help.items.code.title',
        bodyKey: 'help.items.code.body',
    },
    {
        kind: 'item',
        key: 'code-add-block',
        icon: Plus,
        titleKey: 'help.items.code-add-block.title',
        bodyKey: 'help.items.code-add-block.body',
    },
    {
        kind: 'item',
        key: 'image',
        icon: ImagePlus,
        titleKey: 'help.items.image.title',
        bodyKey: 'help.items.image.body',
    },
    {
        kind: 'item',
        key: 'link',
        icon: Link,
        titleKey: 'help.items.link.title',
        bodyKey: 'help.items.link.body',
    },
    {
        kind: 'item',
        key: 'link-note',
        icon: Link2,
        titleKey: 'help.items.link-note.title',
        bodyKey: 'help.items.link-note.body',
    },
    {
        kind: 'item',
        key: 'divider',
        icon: Minus,
        titleKey: 'help.items.divider.title',
        bodyKey: 'help.items.divider.body',
    },

    { kind: 'section', key: 'sec-wiki', titleKey: 'help.sections.wiki' },
    {
        kind: 'item',
        key: 'wiki-link',
        icon: Link2,
        titleKey: 'help.items.wiki-link.title',
        bodyKey: 'help.items.wiki-link.body',
    },
    {
        kind: 'item',
        key: 'wiki-alias',
        icon: Link2,
        titleKey: 'help.items.wiki-alias.title',
        bodyKey: 'help.items.wiki-alias.body',
    },
    {
        kind: 'item',
        key: 'wiki-pending',
        icon: Plus,
        titleKey: 'help.items.wiki-pending.title',
        bodyKey: 'help.items.wiki-pending.body',
    },
    {
        kind: 'item',
        key: 'wiki-backlinks',
        icon: Network,
        titleKey: 'help.items.wiki-backlinks.title',
        bodyKey: 'help.items.wiki-backlinks.body',
    },
    {
        kind: 'item',
        key: 'wiki-backlinks-more',
        icon: ArrowDown,
        titleKey: 'help.items.wiki-backlinks-more.title',
        bodyKey: 'help.items.wiki-backlinks-more.body',
    },
    {
        kind: 'item',
        key: 'wiki-rename',
        icon: Pencil,
        titleKey: 'help.items.wiki-rename.title',
        bodyKey: 'help.items.wiki-rename.body',
    },
    {
        kind: 'item',
        key: 'wiki-code',
        icon: CodeIcon,
        titleKey: 'help.items.wiki-code.title',
        bodyKey: 'help.items.wiki-code.body',
    },

    { kind: 'section', key: 'sec-feed', titleKey: 'help.sections.feed' },
    {
        kind: 'item',
        key: 'feed-author',
        icon: BadgeCheck,
        titleKey: 'help.items.feed-author.title',
        bodyKey: 'help.items.feed-author.body',
    },
    {
        kind: 'item',
        key: 'feed-pin',
        icon: Pin,
        titleKey: 'help.items.feed-pin.title',
        bodyKey: 'help.items.feed-pin.body',
    },
    {
        kind: 'item',
        key: 'feed-words',
        icon: FileText,
        titleKey: 'help.items.feed-words.title',
        bodyKey: 'help.items.feed-words.body',
    },
    {
        kind: 'item',
        key: 'feed-archive',
        icon: Archive,
        titleKey: 'help.items.feed-archive.title',
        bodyKey: 'help.items.feed-archive.body',
    },
    {
        kind: 'item',
        key: 'feed-visibility',
        icon: Globe,
        titleKey: 'help.items.feed-visibility.title',
        bodyKey: 'help.items.feed-visibility.body',
    },
    {
        kind: 'item',
        key: 'feed-open',
        icon: ArrowUpRight,
        titleKey: 'help.items.feed-open.title',
        bodyKey: 'help.items.feed-open.body',
    },
    {
        kind: 'item',
        key: 'feed-more',
        icon: ArrowDown,
        titleKey: 'help.items.feed-more.title',
        bodyKey: 'help.items.feed-more.body',
    },

    { kind: 'section', key: 'sec-note', titleKey: 'help.sections.note' },
    {
        kind: 'item',
        key: 'note-pin',
        icon: Pin,
        titleKey: 'help.items.note-pin.title',
        bodyKey: 'help.items.note-pin.body',
    },
    {
        kind: 'item',
        key: 'note-edit',
        icon: Pencil,
        titleKey: 'help.items.note-edit.title',
        bodyKey: 'help.items.note-edit.body',
    },
    {
        kind: 'item',
        key: 'note-delete',
        icon: Trash2,
        titleKey: 'help.items.note-delete.title',
        bodyKey: 'help.items.note-delete.body',
    },
    {
        kind: 'item',
        key: 'note-save',
        icon: Check,
        titleKey: 'help.items.note-save.title',
        bodyKey: 'help.items.note-save.body',
    },
    {
        kind: 'item',
        key: 'note-tutorial',
        icon: BookOpen,
        titleKey: 'help.items.note-tutorial.title',
        bodyKey: 'help.items.note-tutorial.body',
    },
    {
        kind: 'item',
        key: 'note-private',
        icon: Lock,
        titleKey: 'help.items.note-private.title',
        bodyKey: 'help.items.note-private.body',
    },
    {
        kind: 'item',
        key: 'note-public',
        icon: Globe,
        titleKey: 'help.items.note-public.title',
        bodyKey: 'help.items.note-public.body',
    },
    {
        kind: 'item',
        key: 'note-copy',
        icon: Copy,
        titleKey: 'help.items.note-copy.title',
        bodyKey: 'help.items.note-copy.body',
    },
    {
        kind: 'item',
        key: 'note-back',
        icon: ChevronLeft,
        titleKey: 'help.items.note-back.title',
        bodyKey: 'help.items.note-back.body',
    },

    { kind: 'section', key: 'sec-share', titleKey: 'help.sections.share' },
    {
        kind: 'item',
        key: 'share-note',
        icon: Share2,
        titleKey: 'help.items.share-note.title',
        bodyKey: 'help.items.share-note.body',
    },
    {
        kind: 'item',
        key: 'share-private-link',
        icon: Link2,
        titleKey: 'help.items.share-private-link.title',
        bodyKey: 'help.items.share-private-link.body',
    },
    {
        kind: 'item',
        key: 'share-public-link',
        icon: Copy,
        titleKey: 'help.items.share-public-link.title',
        bodyKey: 'help.items.share-public-link.body',
    },
    {
        kind: 'item',
        key: 'share-analytics',
        icon: BarChart3,
        titleKey: 'help.items.share-analytics.title',
        bodyKey: 'help.items.share-analytics.body',
    },

    { kind: 'section', key: 'sec-map', titleKey: 'help.sections.map' },
    {
        kind: 'item',
        key: 'map-open',
        icon: Network,
        titleKey: 'help.items.map-open.title',
        bodyKey: 'help.items.map-open.body',
    },
    {
        kind: 'item',
        key: 'map-move',
        icon: Move,
        titleKey: 'help.items.map-move.title',
        bodyKey: 'help.items.map-move.body',
    },
    {
        kind: 'item',
        key: 'map-in',
        icon: Plus,
        titleKey: 'help.items.map-in.title',
        bodyKey: 'help.items.map-in.body',
    },
    {
        kind: 'item',
        key: 'map-out',
        icon: Minus,
        titleKey: 'help.items.map-out.title',
        bodyKey: 'help.items.map-out.body',
    },
    {
        kind: 'item',
        key: 'map-center',
        icon: LocateFixed,
        titleKey: 'help.items.map-center.title',
        bodyKey: 'help.items.map-center.body',
    },
    {
        kind: 'item',
        key: 'map-select',
        icon: MousePointer2,
        titleKey: 'help.items.map-select.title',
        bodyKey: 'help.items.map-select.body',
    },
    {
        kind: 'item',
        key: 'map-refresh',
        icon: RefreshCw,
        titleKey: 'help.items.map-refresh.title',
        bodyKey: 'help.items.map-refresh.body',
    },

    { kind: 'section', key: 'sec-best', titleKey: 'help.sections.best' },
    {
        kind: 'item',
        key: 'best-idea',
        icon: Lightbulb,
        titleKey: 'help.items.best-idea.title',
        bodyKey: 'help.items.best-idea.body',
    },
    {
        kind: 'item',
        key: 'best-pin',
        icon: Pin,
        titleKey: 'help.items.best-pin.title',
        bodyKey: 'help.items.best-pin.body',
    },
    {
        kind: 'item',
        key: 'best-link',
        icon: Link2,
        titleKey: 'help.items.best-link.title',
        bodyKey: 'help.items.best-link.body',
    },
    {
        kind: 'item',
        key: 'best-checklist',
        icon: ListChecks,
        titleKey: 'help.items.best-checklist.title',
        bodyKey: 'help.items.best-checklist.body',
    },

    {
        kind: 'footer',
        key: 'footer',
        textKey: 'help.footer',
    },
];

/** Texto con tramos `así` convertidos en código en línea. */
function RichText({ text }: { text: string }) {
    const parts = text.split('`');

    return (
        <TextMalet style={styles.itemText}>
            {parts.map((part, index) =>
                index % 2 === 1 ? (
                    <TextMalet key={index} style={styles.code}>
                        {part}
                    </TextMalet>
                ) : (
                    part
                )
            )}
        </TextMalet>
    );
}

function Hero() {
    const { t } = useTranslation('notes');
    return (
        <View style={styles.hero}>
            <BookOpen size={24} color="#111" />
            <View style={styles.heroTexts}>
                <TextMalet style={styles.heroTitle}>
                    {t('help.heroTitle')}
                </TextMalet>
                <TextMalet style={styles.heroText}>
                    {t('help.heroText')}
                </TextMalet>
            </View>
        </View>
    );
}

function HelpItem({
    icon: Icon,
    title,
    body,
}: {
    icon: LucideIcon;
    title: string;
    body: string;
}) {
    return (
        <View style={styles.item}>
            <View style={styles.itemIcon}>
                <Icon size={18} color="#4a4a4a" />
            </View>
            <View style={styles.itemTexts}>
                <TextMalet style={styles.itemTitle}>{title}</TextMalet>
                <RichText text={body} />
            </View>
        </View>
    );
}

/** Guía de Notas: virtualizada para abrir al instante. */
export default function NotesHelpScreen() {
    const { t } = useTranslation('notes');
    const renderItem = useCallback(
        ({ item }: { item: HelpRow }) => {
            if (item.kind === 'hero') return <Hero />;
            if (item.kind === 'section') {
                return (
                    <TextMalet style={styles.sectionTitle}>
                        {t(item.titleKey)}
                    </TextMalet>
                );
            }
            if (item.kind === 'item') {
                return (
                    <HelpItem
                        icon={item.icon}
                        title={t(item.titleKey)}
                        body={t(item.bodyKey)}
                    />
                );
            }
            return (
                <TextMalet style={styles.footer}>
                    {t(item.textKey)}
                </TextMalet>
            );
        },
        [t]
    );

    return (
        <LayoutAuthenticated>
            <View style={styles.container}>
                <NotesHeader
                    title={t('help.title')}
                    subtitle={t('help.subtitle')}
                />

                <FlashList
                    style={styles.list}
                    data={HELP_ROWS}
                    renderItem={renderItem}
                    keyExtractor={(item) => item.key}
                    getItemType={(item) => item.kind}
                    contentContainerStyle={styles.content}
                    showsVerticalScrollIndicator={false}
                    drawDistance={320}
                    maxItemsInRecyclePool={18}
                    overrideProps={{ initialDrawBatchSize: 8 }}
                />
            </View>
        </LayoutAuthenticated>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#fff',
    },
    list: {
        flex: 1,
    },
    content: {
        paddingHorizontal: 16,
        paddingTop: 6,
        paddingBottom: 56,
    },
    hero: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12,
        paddingTop: 4,
        paddingBottom: 8,
    },
    heroTexts: {
        flex: 1,
        gap: 3,
    },
    heroTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: '#1f1f1f',
    },
    heroText: {
        fontSize: 13,
        lineHeight: 19,
        color: '#666',
    },
    sectionTitle: {
        marginTop: 20,
        marginBottom: 4,
        fontSize: 11,
        fontWeight: '700',
        color: 'rgba(0,0,0,0.45)',
        textTransform: 'uppercase',
        letterSpacing: 0.7,
    },
    item: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 10,
        paddingVertical: 7,
    },
    itemIcon: {
        width: 20,
        alignItems: 'center',
        paddingTop: 1,
    },
    itemTexts: {
        flex: 1,
        gap: 2,
    },
    itemTitle: {
        fontSize: 13.5,
        fontWeight: '700',
        color: '#1f1f1f',
    },
    itemText: {
        fontSize: 13,
        lineHeight: 19,
        color: '#5f5f5f',
    },
    code: {
        fontSize: 11.5,
        fontFamily: 'monospace',
        color: '#eb5757',
        backgroundColor: '#f1f1ef',
        borderRadius: 3,
        paddingHorizontal: 3,
    },
    footer: {
        marginTop: 24,
        fontSize: 11.5,
        color: '#9a9a9a',
        lineHeight: 16,
    },
});
