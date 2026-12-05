import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Clock, Lock } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
    ActivityIndicator,
    Image,
    ScrollView,
    StyleSheet,
    View,
} from 'react-native';
import Button from '@/components/Button/Button';
import LayoutAuthenticated from '@/components/Layout/LayoutAuthenticated';
import TextMalet from '@/components/TextMalet/TextMalet';
import MarkdownView from '@/components/notes/MarkdownView';
import NotesHeader from '@/components/notes/NotesHeader';
import { expiryLabel } from '@/components/notes/shareUtils';
import VerificationBadge from '@/components/shared/VerificationBadge';
import {
    noteTitle,
    PrivateNoteDetail,
} from '@/shared/entities/Note';
import { formatNoteDate } from '@/shared/i18n/format';
import { notesService } from '@/shared/services/notes/notes.service';

const PLACEHOLDER_AVATAR = require('@/assets/images/placeholders/placeholder_avatar.png');

/** Lectura de una nota privada compartida: sin edición ni acciones de dueño. */
export default function SharedNoteScreen() {
    const { t } = useTranslation('notes');
    const { id } = useLocalSearchParams<{ id?: string }>();
    const [note, setNote] = useState<PrivateNoteDetail | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        if (!id) {
            setError(t('sharedNote.notFound'));
            setLoading(false);
            return;
        }

        setLoading(true);
        setError(null);
        const { error: loadError, response } =
            await notesService.getPrivateNoteById(id);
        setLoading(false);

        if (loadError || !response) {
            setError(loadError ?? t('sharedNote.notFound'));
            return;
        }
        setNote(response);
    }, [id, t]);

    useFocusEffect(
        useCallback(() => {
            void load();
        }, [load])
    );

    const author = note?.author ?? null;
    const share = note?.share ?? null;
    const shareLabel =
        share?.kind === 'link'
            ? t('sharedNote.shareLink')
            : t('sharedNote.shareDirect');

    return (
        <LayoutAuthenticated>
            <View style={styles.container}>
                <NotesHeader
                    title={t('sharedNote.title')}
                    subtitle={
                        note
                            ? t('sharedNote.subtitle', { label: shareLabel })
                            : undefined
                    }
                />

                {loading ? (
                    <View style={styles.center}>
                        <ActivityIndicator size="small" color="#999" />
                        <TextMalet style={styles.centerText}>
                            {t('sharedNote.loading')}
                        </TextMalet>
                    </View>
                ) : error || !note ? (
                    <View style={styles.center}>
                        <Lock size={30} color="#c4c4c4" />
                        <TextMalet style={styles.emptyTitle}>
                            {t('sharedNote.errorTitle')}
                        </TextMalet>
                        <TextMalet style={styles.emptyText}>
                            {error ?? t('sharedNote.errorFallback')}
                        </TextMalet>
                        <View style={styles.actions}>
                            <Button text={t('sharedNote.retry')} onPress={() => void load()} />
                            <Button
                                text={t('sharedNote.back')}
                                variant="pill"
                                onPress={() =>
                                    router.canGoBack()
                                        ? router.back()
                                        : router.replace('/notes' as any)
                                }
                                style={styles.secondaryButton}
                                labelStyle={styles.secondaryLabel}
                            />
                        </View>
                    </View>
                ) : (
                    <ScrollView
                        style={styles.scroll}
                        contentContainerStyle={styles.content}
                        showsVerticalScrollIndicator={false}
                    >
                        <TextMalet style={styles.noteTitle}>
                            {noteTitle(note)}
                        </TextMalet>

                        <View style={styles.authorRow}>
                            <Image
                                source={
                                    author?.avatar_url
                                        ? { uri: author.avatar_url }
                                        : PLACEHOLDER_AVATAR
                                }
                                style={styles.avatar}
                            />
                            <View style={styles.authorTexts}>
                                <View style={styles.authorNameRow}>
                                    <TextMalet
                                        style={styles.authorName}
                                        numberOfLines={1}
                                    >
                                        {author?.name?.trim() ||
                                            t('common:states.userFallbackLong')}
                                    </TextMalet>
                                    <VerificationBadge
                                        user={author}
                                        size={14}
                                    />
                                </View>
                                <TextMalet style={styles.meta}>
                                    @{author?.username ?? t('common:states.accountFallback')} ·{' '}
                                    {formatNoteDate(note.updated_at)}
                                </TextMalet>
                            </View>
                        </View>

                        <View style={styles.readOnlyPill}>
                            <Lock size={12} color="#6b6b6b" />
                            <TextMalet style={styles.readOnlyText}>
                                {t('sharedNote.readOnly')}
                            </TextMalet>
                            {share?.expiresAt ? (
                                <>
                                    <TextMalet style={styles.dot}>·</TextMalet>
                                    <Clock size={11} color="#9a9a9a" />
                                    <TextMalet style={styles.expiryText}>
                                        {expiryLabel(share.expiresAt)}
                                    </TextMalet>
                                </>
                            ) : null}
                        </View>

                        <View style={styles.rule} />

                        {note.content.trim() ? (
                            <MarkdownView
                                content={note.content}
                                linkMap={note.linkMap}
                            />
                        ) : (
                            <TextMalet style={styles.emptyNote}>
                                {t('sharedNote.empty')}
                            </TextMalet>
                        )}

                        {note.backlinks.length > 0 ? (
                            <View style={styles.section}>
                                <TextMalet style={styles.sectionTitle}>
                                    {t('sharedNote.backlinks')}
                                </TextMalet>
                                {note.backlinks.slice(0, 6).map((backlink) => (
                                    <View
                                        key={backlink.id}
                                        style={styles.backlinkRow}
                                    >
                                        <TextMalet
                                            style={styles.backlinkTitle}
                                            numberOfLines={1}
                                        >
                                            {noteTitle(backlink)}
                                        </TextMalet>
                                        <TextMalet
                                            style={styles.backlinkExcerpt}
                                            numberOfLines={1}
                                        >
                                            {formatNoteDate(
                                                backlink.updated_at
                                            ) || t('sharedNote.publicNote')}
                                        </TextMalet>
                                    </View>
                                ))}
                            </View>
                        ) : null}
                    </ScrollView>
                )}
            </View>
        </LayoutAuthenticated>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: 'white',
    },
    scroll: {
        flex: 1,
    },
    content: {
        paddingTop: 10,
        paddingBottom: 48,
    },
    noteTitle: {
        fontSize: 28,
        lineHeight: 35,
        fontWeight: '700',
        color: '#1f1f1f',
        letterSpacing: -0.6,
    },
    authorRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 9,
        marginTop: 12,
    },
    avatar: {
        width: 34,
        height: 34,
        borderRadius: 17,
        backgroundColor: '#f1f1ef',
    },
    authorTexts: {
        flex: 1,
        gap: 1,
    },
    authorNameRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    authorName: {
        fontSize: 13.5,
        fontWeight: '700',
        color: '#1f1f1f',
        flexShrink: 1,
    },
    meta: {
        fontSize: 11.5,
        color: '#9a9a9a',
    },
    readOnlyPill: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: 5,
        marginTop: 10,
        paddingHorizontal: 9,
        paddingVertical: 5,
        borderRadius: 12,
        backgroundColor: '#f4f4f3',
    },
    readOnlyText: {
        fontSize: 11.5,
        fontWeight: '600',
        color: '#6b6b6b',
    },
    dot: {
        fontSize: 11.5,
        color: '#c4c4c4',
    },
    expiryText: {
        fontSize: 11,
        color: '#9a9a9a',
    },
    rule: {
        height: 1,
        backgroundColor: '#ececeb',
        marginVertical: 16,
    },
    emptyNote: {
        fontSize: 14,
        color: '#9a9a9a',
        lineHeight: 21,
    },
    section: {
        marginTop: 26,
        gap: 8,
    },
    sectionTitle: {
        fontSize: 11.5,
        fontWeight: '700',
        color: 'rgba(0,0,0,0.45)',
        textTransform: 'uppercase',
        letterSpacing: 0.7,
    },
    backlinkRow: {
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.07)',
        borderRadius: 10,
        paddingHorizontal: 12,
        paddingVertical: 9,
        gap: 2,
    },
    backlinkTitle: {
        fontSize: 13,
        fontWeight: '600',
        color: '#1f1f1f',
    },
    backlinkExcerpt: {
        fontSize: 11.5,
        color: '#8a8a8a',
    },
    center: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingHorizontal: 30,
        paddingBottom: 60,
    },
    centerText: {
        fontSize: 12.5,
        color: '#8a8a8a',
        marginTop: 4,
    },
    emptyTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: '#1f1f1f',
        marginTop: 4,
    },
    emptyText: {
        fontSize: 13,
        color: '#8a8a8a',
        textAlign: 'center',
        lineHeight: 19,
    },
    actions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginTop: 8,
    },
    secondaryButton: {
        backgroundColor: '#f3f3f1',
    },
    secondaryLabel: {
        color: '#333',
    },
});
