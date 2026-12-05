import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Lock } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
    ActivityIndicator,
    Image,
    ScrollView,
    StyleSheet,
    TouchableOpacity,
    View,
} from 'react-native';
import Button from '@/components/Button/Button';
import LayoutAuthenticated from '@/components/Layout/LayoutAuthenticated';
import TextMalet from '@/components/TextMalet/TextMalet';
import MarkdownView from '@/components/notes/MarkdownView';
import NotesHeader from '@/components/notes/NotesHeader';
import VerificationBadge from '@/components/shared/VerificationBadge';
import { PublicNote } from '@/shared/entities/PublicNote';
import { formatNoteDate } from '@/shared/i18n/format';
import { notesService } from '@/shared/services/notes/notes.service';

const PLACEHOLDER_AVATAR = require('@/assets/images/placeholders/placeholder_avatar.png');

/**
 * Lector de una nota pública (`https://app.malet.app/n/:slug`).
 *
 * Es una vista de solo lectura: no registra visitas, no pide Turnstile y no
 * envía eventos de analytics. El contenido del autor se muestra tal cual.
 */
export default function PublicNoteScreen() {
    const { t } = useTranslation('publicNotes');
    const params = useLocalSearchParams<{ ref?: string | string[] }>();
    const ref = Array.isArray(params.ref) ? params.ref[0] : params.ref;

    const [note, setNote] = useState<PublicNote | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        if (!ref) {
            setError(t('errorNotFound'));
            setLoading(false);
            return;
        }

        setLoading(true);
        setError(null);
        const { error: loadError, response, httpError } =
            await notesService.getPublicNote(ref);

        setLoading(false);

        if (httpError?.code === 'NOT_FOUND') {
            setError(t('errorNotFound'));
            return;
        }
        if (loadError || !response) {
            setError(loadError ?? t('errorFallback'));
            return;
        }

        setNote(response);
    }, [ref, t]);

    useFocusEffect(
        useCallback(() => {
            void load();
        }, [load])
    );

    const goBack = () =>
        router.canGoBack() ? router.back() : router.replace('/' as any);

    const author = note?.show_author === false ? null : note?.author ?? null;
    const authorName = author?.name?.trim() || t('authorFallback');
    const username = author?.username?.trim() || t('usernameFallback');
    const updatedAt = formatNoteDate(note?.updated_at ?? note?.created_at);
    const dateLabel = updatedAt ? t('updatedAt', { date: updatedAt }) : '';

    return (
        <LayoutAuthenticated>
            <View style={styles.container}>
                <NotesHeader
                    title={t('headerTitle')}
                    subtitle={t('subtitle')}
                    onBack={goBack}
                />

                {loading ? (
                    <View style={styles.center}>
                        <ActivityIndicator size="small" color="#999" />
                        <TextMalet style={styles.centerText}>
                            {t('loading')}
                        </TextMalet>
                    </View>
                ) : error || !note ? (
                    <View style={styles.center}>
                        <Lock size={30} color="#c4c4c4" />
                        <TextMalet style={styles.emptyTitle}>
                            {t('errorTitle')}
                        </TextMalet>
                        <TextMalet style={styles.emptyText}>
                            {error ?? t('errorFallback')}
                        </TextMalet>
                        <View style={styles.actions}>
                            <Button text={t('retry')} onPress={() => void load()} />
                            <Button
                                text={t('back')}
                                variant="pill"
                                onPress={goBack}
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
                            {note.title?.trim() || t('untitled')}
                        </TextMalet>

                        {author ? (
                            <View style={styles.authorRow}>
                                <Image
                                    source={
                                        author.avatar_url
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
                                            {authorName}
                                        </TextMalet>
                                        <VerificationBadge
                                            user={author}
                                            size={14}
                                        />
                                    </View>
                                    <TextMalet style={styles.meta}>
                                        @{username}
                                        {dateLabel ? ` · ${dateLabel}` : ''}
                                    </TextMalet>
                                </View>
                            </View>
                        ) : dateLabel ? (
                            <TextMalet style={styles.standaloneMeta}>
                                {dateLabel}
                            </TextMalet>
                        ) : null}

                        <View style={styles.readOnlyPill}>
                            <Lock size={12} color="#6b6b6b" />
                            <TextMalet style={styles.readOnlyText}>
                                {t('readOnly')}
                            </TextMalet>
                        </View>

                        <View style={styles.rule} />

                        {note.content?.trim() ? (
                            <MarkdownView
                                content={note.content}
                                linkMap={note.linkMap}
                            />
                        ) : (
                            <TextMalet style={styles.emptyNote}>
                                {t('empty')}
                            </TextMalet>
                        )}

                        {note.backlinks && note.backlinks.length > 0 ? (
                            <View style={styles.section}>
                                <TextMalet style={styles.sectionTitle}>
                                    {t('backlinks')}
                                </TextMalet>
                                {note.backlinks.slice(0, 6).map((backlink) => {
                                    const title =
                                        backlink.title?.trim() || t('untitled');
                                    return (
                                        <TouchableOpacity
                                            key={backlink.id}
                                            style={styles.backlinkRow}
                                            activeOpacity={0.75}
                                            accessibilityRole="link"
                                            accessibilityLabel={t(
                                                'backlinkAccessibility',
                                                { title }
                                            )}
                                            onPress={() =>
                                                router.push(
                                                    `/n/${encodeURIComponent(
                                                        backlink.slug ||
                                                            backlink.id
                                                    )}` as any
                                                )
                                            }
                                        >
                                            <TextMalet
                                                style={styles.backlinkTitle}
                                                numberOfLines={1}
                                            >
                                                {title}
                                            </TextMalet>
                                            <TextMalet
                                                style={styles.backlinkExcerpt}
                                                numberOfLines={1}
                                            >
                                                {formatNoteDate(
                                                    backlink.updated_at
                                                ) || t('publicNoteFallback')}
                                            </TextMalet>
                                        </TouchableOpacity>
                                    );
                                })}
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
    standaloneMeta: {
        fontSize: 11.5,
        color: '#9a9a9a',
        marginTop: 10,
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
