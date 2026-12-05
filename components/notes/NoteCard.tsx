import {
    Archive,
    ArrowUpRight,
    Check,
    FileText,
    Globe,
    Lock,
    Pin,
} from 'lucide-react-native';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, StyleSheet, TouchableOpacity, View } from 'react-native';
import TextMalet from '@/components/TextMalet/TextMalet';
import VerificationBadge from '@/components/shared/VerificationBadge';
import {
    formatNoteDate,
    noteTitle,
    NoteSummary,
} from '@/shared/entities/Note';
import { UserPrimitives } from '@/shared/entities/User';

const PLACEHOLDER_AVATAR = require('@/assets/images/placeholders/placeholder_avatar.png');

interface NoteCardProps {
    note: NoteSummary;
    author: UserPrimitives | null;
    onOpen: (note: NoteSummary) => void;
    onTogglePin: (note: NoteSummary) => void;
    onArchive: (note: NoteSummary) => void;
    /** Modo selección múltiple: el press selecciona en vez de abrir. */
    selectionMode?: boolean;
    selected?: boolean;
    onToggleSelect?: (note: NoteSummary) => void;
    /** Long-press fuera del modo selección (entra en selección). */
    onLongPress?: (note: NoteSummary) => void;
}

/**
 * Post del feed de notas: autor (avatar + verificado), título/extracto y
 * acciones de la app (fijar, palabras, archivar, abrir).
 */
const NoteCard = memo(function NoteCard({
    note,
    author,
    onOpen,
    onTogglePin,
    onArchive,
    selectionMode = false,
    selected = false,
    onToggleSelect,
    onLongPress,
}: NoteCardProps) {
    const { t } = useTranslation('notes');
    const displayName = author?.name?.trim() || t('card.you');
    const handle = author?.username ? `@${author.username}` : t('card.youHandle');
    const avatarSource = author?.avatar_url
        ? { uri: author.avatar_url }
        : PLACEHOLDER_AVATAR;

    const bodyContent = (
        <>
            <TextMalet style={styles.title} numberOfLines={2}>
                {noteTitle(note)}
            </TextMalet>
            <TextMalet style={styles.excerpt} numberOfLines={4}>
                {note.excerpt?.trim() || t('labels.emptyNote')}
            </TextMalet>
        </>
    );

    const content = (
        <>
            <Image source={avatarSource} style={styles.avatar} />

            <View
                style={[styles.content, selectionMode && styles.contentSelecting]}
            >
                <View style={styles.authorRow}>
                    <View style={styles.nameGroup}>
                        <TextMalet style={styles.name} numberOfLines={1}>
                            {displayName}
                        </TextMalet>
                        <VerificationBadge user={author} size={16} />
                    </View>
                </View>

                <View style={styles.metaRow}>
                    <TextMalet style={styles.handle} numberOfLines={1}>
                        {handle}
                    </TextMalet>
                    <TextMalet style={styles.date}>
                        · {formatNoteDate(note.updated_at)}
                    </TextMalet>
                    <View style={styles.visibilityRow}>
                        {note.is_public ? (
                            <Globe size={12} color="#2f8f5b" />
                        ) : (
                            <Lock size={12} color="#8a8a8a" />
                        )}
                        <TextMalet
                            style={[
                                styles.visibilityText,
                                note.is_public &&
                                    styles.visibilityTextPublic,
                            ]}
                        >
                            {note.is_public ? t('labels.public') : t('labels.private')}
                        </TextMalet>
                    </View>
                </View>

                {selectionMode ? (
                    <View style={styles.body}>{bodyContent}</View>
                ) : (
                    <TouchableOpacity
                        style={styles.body}
                        activeOpacity={0.8}
                        onPress={() => onOpen(note)}
                        onLongPress={() => onLongPress?.(note)}
                        accessibilityRole="button"
                        accessibilityLabel={t('card.openAccessibility')}
                    >
                        {bodyContent}
                    </TouchableOpacity>
                )}

                <View
                    style={styles.actions}
                    // En selección las acciones no deben robar el tap: el
                    // press cae en la tarjeta y alterna la selección.
                    pointerEvents={selectionMode ? 'none' : 'auto'}
                >
                    <TouchableOpacity
                        style={styles.action}
                        onPress={() => onTogglePin(note)}
                        activeOpacity={0.7}
                        accessibilityLabel={
                            note.pinned
                                ? t('card.unpinAccessibility')
                                : t('card.pinAccessibility')
                        }
                    >
                        <Pin
                            size={16}
                            color={note.pinned ? '#b45309' : '#536471'}
                            fill={note.pinned ? '#b45309' : 'transparent'}
                        />
                    </TouchableOpacity>

                    <View
                        style={styles.metric}
                        accessible
                        accessibilityLabel={t('labels.words', {
                            count: note.word_count ?? 0,
                        })}
                    >
                        <FileText size={15} color="#536471" />
                        <TextMalet style={styles.wordCount}>
                            {note.word_count ?? 0}
                        </TextMalet>
                    </View>

                    <View style={styles.spacer} />

                    <TouchableOpacity
                        style={styles.action}
                        onPress={() => onArchive(note)}
                        activeOpacity={0.7}
                        accessibilityLabel={t('archive.accessibility')}
                    >
                        <Archive size={16} color="#536471" />
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={styles.openButton}
                        onPress={() => onOpen(note)}
                        activeOpacity={0.8}
                        accessibilityLabel={t('card.openAccessibility')}
                    >
                        <ArrowUpRight size={15} color="#fff" />
                    </TouchableOpacity>
                </View>
            </View>

            {selectionMode ? (
                <View
                    style={[styles.check, selected && styles.checkSelected]}
                    pointerEvents="none"
                >
                    {selected ? <Check size={13} color="#fff" /> : null}
                </View>
            ) : null}
        </>
    );

    if (selectionMode) {
        return (
            <TouchableOpacity
                style={[styles.post, selected && styles.postSelected]}
                activeOpacity={0.75}
                onPress={() => onToggleSelect?.(note)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: selected }}
                accessibilityLabel={t('selection.selectNoteAccessibility', {
                    title: noteTitle(note),
                })}
            >
                {content}
            </TouchableOpacity>
        );
    }

    return (
        <TouchableOpacity
            style={styles.post}
            activeOpacity={0.85}
            onPress={() => onOpen(note)}
            onLongPress={() => onLongPress?.(note)}
            // El cuerpo y las acciones mantienen su propia accesibilidad.
            accessible={false}
        >
            {content}
        </TouchableOpacity>
    );
});

export default NoteCard;

const styles = StyleSheet.create({
    post: {
        width: '100%',
        flexDirection: 'row',
        gap: 10,
        paddingHorizontal: 12,
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#d4d4d4',
        backgroundColor: '#fff',
    },
    postSelected: {
        backgroundColor: '#f2f6fa',
    },
    contentSelecting: {
        // Deja hueco al check absoluto sin mover el resto del layout.
        paddingRight: 24,
    },
    check: {
        position: 'absolute',
        top: 10,
        right: 12,
        width: 22,
        height: 22,
        borderRadius: 11,
        borderWidth: 1.5,
        borderColor: '#b6bfc9',
        backgroundColor: '#fff',
        alignItems: 'center',
        justifyContent: 'center',
    },
    checkSelected: {
        borderColor: '#111',
        backgroundColor: '#111',
    },
    avatar: {
        width: 42,
        height: 42,
        borderRadius: 21,
        backgroundColor: '#f1f1ef',
    },
    content: {
        flex: 1,
        gap: 3,
    },
    authorRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 4,
    },
    nameGroup: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        flexShrink: 1,
    },
    name: {
        fontSize: 14.5,
        fontWeight: '700',
        color: '#1f1f1f',
        letterSpacing: -0.2,
        flexShrink: 1,
    },
    metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        flexWrap: 'wrap',
    },
    handle: {
        fontSize: 12.5,
        color: '#536471',
        flexShrink: 1,
    },
    date: {
        fontSize: 12.5,
        color: '#536471',
    },
    visibilityRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
        marginLeft: 2,
    },
    visibilityText: {
        fontSize: 11,
        fontWeight: '600',
        color: '#8a8a8a',
    },
    visibilityTextPublic: {
        color: '#2f8f5b',
    },
    body: {
        marginTop: 3,
        gap: 3,
    },
    title: {
        fontSize: 15,
        fontWeight: '700',
        color: '#1f1f1f',
        letterSpacing: -0.2,
    },
    excerpt: {
        fontSize: 13.5,
        lineHeight: 19,
        color: '#536471',
    },
    actions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginTop: 7,
    },
    action: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 2,
    },
    wordCount: {
        fontSize: 11.5,
        fontWeight: '600',
        color: '#536471',
    },
    metric: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    spacer: {
        flex: 1,
    },
    openButton: {
        width: 30,
        height: 30,
        borderRadius: 15,
        backgroundColor: '#111',
        alignItems: 'center',
        justifyContent: 'center',
    },
});
