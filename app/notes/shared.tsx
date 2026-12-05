import { FlashList } from '@shopify/flash-list';
import { router, useFocusEffect } from 'expo-router';
import { ChevronRight, Inbox, RefreshCw, Users } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
    ActivityIndicator,
    Image,
    StyleSheet,
    TouchableOpacity,
    View,
} from 'react-native';
import Button from '@/components/Button/Button';
import LayoutAuthenticated from '@/components/Layout/LayoutAuthenticated';
import TextMalet from '@/components/TextMalet/TextMalet';
import NotesHeader from '@/components/notes/NotesHeader';
import { sharedNoteExpiryLabel } from '@/components/notes/shareUtils';
import VerificationBadge from '@/components/shared/VerificationBadge';
import {
    noteRef,
    noteTitle,
    SharedNoteSummary,
} from '@/shared/entities/Note';
import { formatNoteDate } from '@/shared/i18n/format';
import { notesService } from '@/shared/services/notes/notes.service';

const PLACEHOLDER_AVATAR = require('@/assets/images/placeholders/placeholder_avatar.png');

/** Notas que otros usuarios han compartido conmigo (solo lectura). */
export default function SharedNotesScreen() {
    const { t } = useTranslation('notes');
    const [notes, setNotes] = useState<SharedNoteSummary[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async (isRefresh = false) => {
        if (isRefresh) setRefreshing(true);
        else setLoading(true);
        setError(null);

        const { error: loadError, response } =
            await notesService.getSharedWithMe();

        if (isRefresh) setRefreshing(false);
        else setLoading(false);

        if (loadError) {
            setError(loadError);
            return;
        }
        setNotes(response?.data ?? []);
    }, []);

    useFocusEffect(
        useCallback(() => {
            void load();
        }, [load])
    );

    const openNote = useCallback((note: SharedNoteSummary) => {
        router.push({
            pathname: '/notes/shared-note',
            params: { id: noteRef(note) },
        } as any);
    }, []);

    const renderItem = useCallback(
        ({ item }: { item: SharedNoteSummary }) => (
            <TouchableOpacity
                style={styles.row}
                onPress={() => openNote(item)}
                activeOpacity={0.75}
                accessibilityLabel={t('common:accessibility.open', {
                    name: noteTitle(item),
                })}
            >
                <Image
                    source={
                        item.owner?.avatar_url
                            ? { uri: item.owner.avatar_url }
                            : PLACEHOLDER_AVATAR
                    }
                    style={styles.avatar}
                />

                <View style={styles.content}>
                    <View style={styles.ownerRow}>
                        <TextMalet style={styles.owner} numberOfLines={1}>
                            {item.owner?.name?.trim() || t('common:states.userFallbackLong')}
                        </TextMalet>
                        <VerificationBadge user={item.owner} size={14} />
                        <TextMalet style={styles.handle} numberOfLines={1}>
                            @{item.owner?.username ?? t('common:states.accountFallback')}
                        </TextMalet>
                    </View>

                    <TextMalet style={styles.title} numberOfLines={2}>
                        {noteTitle(item)}
                    </TextMalet>
                    <TextMalet style={styles.excerpt} numberOfLines={2}>
                        {item.excerpt?.trim() || t('sharedNotes.emptyExcerpt')}
                    </TextMalet>

                    <View style={styles.metaRow}>
                        <TextMalet style={styles.meta}>
                            {formatNoteDate(item.updated_at)}
                        </TextMalet>
                        <TextMalet style={styles.metaDot}>·</TextMalet>
                        <TextMalet style={styles.meta}>
                            {sharedNoteExpiryLabel(item.expires_at)}
                        </TextMalet>
                    </View>
                </View>

                <ChevronRight size={18} color="#b0b0b0" />
            </TouchableOpacity>
        ),
        [openNote, t]
    );

    return (
        <LayoutAuthenticated>
            <View style={styles.container}>
                <NotesHeader
                    title={t('sharedNotes.title')}
                    subtitle={
                        notes.length > 0
                            ? t('sharedNotes.subtitleCount', {
                                  count: notes.length,
                              })
                            : t('sharedNotes.subtitleEmpty')
                    }
                    right={
                        <TouchableOpacity
                            style={styles.refresh}
                            onPress={() => void load(true)}
                            disabled={loading || refreshing}
                            activeOpacity={0.6}
                            accessibilityLabel={t('sharedNotes.refreshAccessibility')}
                        >
                            <RefreshCw size={18} color="#555" />
                        </TouchableOpacity>
                    }
                />

                {loading ? (
                    <View style={styles.center}>
                        <ActivityIndicator size="small" color="#999" />
                        <TextMalet style={styles.centerText}>
                            {t('sharedNotes.loading')}
                        </TextMalet>
                    </View>
                ) : error ? (
                    <View style={styles.center}>
                        <Inbox size={30} color="#c4c4c4" />
                        <TextMalet style={styles.emptyTitle}>
                            {t('sharedNotes.errorTitle')}
                        </TextMalet>
                        <TextMalet style={styles.emptyText}>{error}</TextMalet>
                        <Button
                            text={t('sharedNotes.retry')}
                            onPress={() => void load()}
                            style={styles.retryButton}
                        />
                    </View>
                ) : notes.length === 0 ? (
                    <View style={styles.center}>
                        <Users size={30} color="#c4c4c4" />
                        <TextMalet style={styles.emptyTitle}>
                            {t('sharedNotes.emptyTitle')}
                        </TextMalet>
                        <TextMalet style={styles.emptyText}>
                            {t('sharedNotes.emptyText')}
                        </TextMalet>
                    </View>
                ) : (
                    <FlashList
                        style={styles.list}
                        data={notes}
                        keyExtractor={(item) => item.id}
                        renderItem={renderItem}
                        contentContainerStyle={styles.listContent}
                        showsVerticalScrollIndicator={false}
                        refreshing={refreshing}
                        onRefresh={() => void load(true)}
                        ItemSeparatorComponent={() => (
                            <View style={styles.separator} />
                        )}
                    />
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
    refresh: {
        padding: 8,
    },
    list: {
        flex: 1,
    },
    listContent: {
        paddingBottom: 32,
        paddingTop: 2,
    },
    separator: {
        height: 1,
        backgroundColor: '#ececeb',
        marginLeft: 52,
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingVertical: 12,
        paddingHorizontal: 2,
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
    ownerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    owner: {
        fontSize: 13.5,
        fontWeight: '700',
        color: '#1f1f1f',
        flexShrink: 1,
    },
    handle: {
        fontSize: 12,
        color: '#8a8a8a',
        flexShrink: 1,
    },
    title: {
        fontSize: 15,
        fontWeight: '700',
        color: '#1f1f1f',
        letterSpacing: -0.2,
        marginTop: 2,
    },
    excerpt: {
        fontSize: 13,
        lineHeight: 18,
        color: '#536471',
    },
    metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        marginTop: 3,
    },
    meta: {
        fontSize: 11.5,
        color: '#9a9a9a',
    },
    metaDot: {
        fontSize: 11.5,
        color: '#c4c4c4',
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
    retryButton: {
        marginTop: 8,
    },
});
