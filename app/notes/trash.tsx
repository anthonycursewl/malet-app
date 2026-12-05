import { FlashList } from '@shopify/flash-list';
import { useFocusEffect } from 'expo-router';
import { Inbox, RotateCcw, Trash2 } from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
    ActivityIndicator,
    Alert,
    StyleSheet,
    TouchableOpacity,
    View,
} from 'react-native';
import Button from '@/components/Button/Button';
import LayoutAuthenticated from '@/components/Layout/LayoutAuthenticated';
import TextMalet from '@/components/TextMalet/TextMalet';
import { notify } from '@/components/cuaderno/format';
import NotesHeader from '@/components/notes/NotesHeader';
import {
    formatNoteDate,
    noteTitle,
    NoteSummary,
} from '@/shared/entities/Note';
import { notesService } from '@/shared/services/notes/notes.service';
import { useNotesStore } from '@/shared/stores/useNotesStore';

const TAKE = 20;

/**
 * Papelera de notas (`GET /notes/trash`). Restaurar y borrar definitivamente
 * usan siempre el UUID (`note.id`), nunca el slug.
 */
export default function TrashNotesScreen() {
    const { t } = useTranslation('notes');
    const restoreNote = useNotesStore((s) => s.restoreNote);
    const hardDeleteNote = useNotesStore((s) => s.hardDeleteNote);

    const [notes, setNotes] = useState<NoteSummary[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const [nextCursor, setNextCursor] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [busyId, setBusyId] = useState<string | null>(null);

    const requestRef = useRef(0);

    const load = useCallback(
        async (opts?: { refresh?: boolean; cursor?: string | null; append?: boolean }) => {
            const refresh = opts?.refresh ?? false;
            const append = opts?.append ?? false;
            const cursor = opts?.cursor ?? null;
            const requestId = ++requestRef.current;

            if (append) setLoadingMore(true);
            else {
                setLoadingMore(false);
                if (refresh) setRefreshing(true);
                else setLoading(true);
            }
            setError(null);

            const { error: loadError, response } =
                await notesService.getTrashNotes({
                    take: TAKE,
                    cursor: cursor ?? undefined,
                });

            if (requestId !== requestRef.current) return;

            if (append) setLoadingMore(false);
            else {
                setLoading(false);
                setRefreshing(false);
            }

            if (loadError) {
                // Un fallo de paginación no debe ocultar la papelera ya cargada.
                if (append) notify('error', loadError);
                else setError(loadError);
                return;
            }

            const data = response?.data ?? [];
            setNotes((prev) =>
                append
                    ? [
                          ...prev,
                          ...data.filter(
                              (item) => !prev.some((entry) => entry.id === item.id)
                          ),
                      ]
                    : data
            );
            setNextCursor(response?.nextCursor ?? null);
        },
        []
    );

    useFocusEffect(
        useCallback(() => {
            void load({ refresh: true });
        }, [load])
    );

    const removeFromList = useCallback((id: string) => {
        setNotes((prev) => prev.filter((note) => note.id !== id));
    }, []);

    const handleRestore = useCallback(
        (note: NoteSummary) => {
            if (busyId) return;

            Alert.alert(
                t('trash.restoreTitle'),
                t('trash.restoreMessage', { title: noteTitle(note) }),
                [
                    { text: t('common:actions.cancel'), style: 'cancel' },
                    {
                        text: t('trash.restore'),
                        onPress: () => {
                            void (async () => {
                                setBusyId(note.id);
                                const restoreError = await restoreNote(note.id);
                                setBusyId(null);

                                if (restoreError) {
                                    notify('error', restoreError);
                                    return;
                                }
                                removeFromList(note.id);
                                notify('success', t('trash.restored'));
                            })();
                        },
                    },
                ]
            );
        },
        [busyId, restoreNote, removeFromList, t]
    );

    const runHardDelete = useCallback(
        async (note: NoteSummary) => {
            setBusyId(note.id);
            const deleteError = await hardDeleteNote(note.id);
            setBusyId(null);

            if (deleteError) {
                notify('error', deleteError);
                return;
            }
            removeFromList(note.id);
            notify('success', t('trash.deletedForever'));
        },
        [hardDeleteNote, removeFromList, t]
    );

    const handleHardDelete = useCallback(
        (note: NoteSummary) => {
            if (busyId) return;

            Alert.alert(
                t('trash.deleteForeverTitle'),
                t('trash.deleteForeverMessage', { title: noteTitle(note) }),
                [
                    { text: t('common:actions.cancel'), style: 'cancel' },
                    {
                        text: t('common:actions.continue'),
                        style: 'destructive',
                        onPress: () => {
                            Alert.alert(
                                t('trash.confirmTitle'),
                                t('trash.confirmMessage'),
                                [
                                    {
                                        text: t('common:actions.cancel'),
                                        style: 'cancel',
                                    },
                                    {
                                        text: t('trash.deleteForeverAction'),
                                        style: 'destructive',
                                        onPress: () => void runHardDelete(note),
                                    },
                                ]
                            );
                        },
                    },
                ]
            );
        },
        [busyId, runHardDelete, t]
    );

    const renderItem = useCallback(
        ({ item }: { item: NoteSummary }) => {
            const isBusy = busyId === item.id;

            return (
                <View style={styles.row}>
                    <View style={styles.main}>
                        <TextMalet style={styles.title} numberOfLines={2}>
                            {noteTitle(item)}
                        </TextMalet>
                        <TextMalet style={styles.excerpt} numberOfLines={2}>
                            {item.excerpt?.trim() || t('labels.emptyNote')}
                        </TextMalet>
                        <TextMalet style={styles.meta}>
                            {t('trash.deletedAt', {
                                date: formatNoteDate(item.updated_at),
                            })}
                        </TextMalet>
                    </View>

                    <View style={styles.actions}>
                        <TouchableOpacity
                            style={[styles.action, isBusy && styles.actionBusy]}
                            onPress={() => handleRestore(item)}
                            disabled={isBusy}
                            activeOpacity={0.7}
                            accessibilityLabel={t('trash.restoreAccessibility', {
                                title: noteTitle(item),
                            })}
                        >
                            {isBusy ? (
                                <ActivityIndicator size="small" color="#555" />
                            ) : (
                                <RotateCcw size={17} color="#555" />
                            )}
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={[
                                styles.action,
                                styles.dangerAction,
                                isBusy && styles.actionBusy,
                            ]}
                            onPress={() => handleHardDelete(item)}
                            disabled={isBusy}
                            activeOpacity={0.7}
                            accessibilityLabel={t(
                                'trash.deleteForeverAccessibility',
                                { title: noteTitle(item) }
                            )}
                        >
                            <Trash2 size={17} color="#dc2626" />
                        </TouchableOpacity>
                    </View>
                </View>
            );
        },
        [busyId, handleRestore, handleHardDelete, t]
    );

    return (
        <LayoutAuthenticated>
            <View style={styles.container}>
                <NotesHeader
                    title={t('trash.title')}
                    subtitle={
                        notes.length > 0
                            ? t('trash.subtitleCount', { count: notes.length })
                            : t('trash.subtitleEmpty')
                    }
                />

                {loading ? (
                    <View style={styles.center}>
                        <ActivityIndicator size="small" color="#999" />
                        <TextMalet style={styles.centerText}>
                            {t('trash.loading')}
                        </TextMalet>
                    </View>
                ) : error ? (
                    <View style={styles.center}>
                        <Inbox size={30} color="#c4c4c4" />
                        <TextMalet style={styles.emptyTitle}>
                            {t('trash.errorTitle')}
                        </TextMalet>
                        <TextMalet style={styles.emptyText}>{error}</TextMalet>
                        <Button
                            text={t('common:actions.retry')}
                            onPress={() => void load()}
                            style={styles.retryButton}
                        />
                    </View>
                ) : notes.length === 0 ? (
                    <View style={styles.center}>
                        <Trash2 size={30} color="#c4c4c4" />
                        <TextMalet style={styles.emptyTitle}>
                            {t('trash.emptyTitle')}
                        </TextMalet>
                        <TextMalet style={styles.emptyText}>
                            {t('trash.emptyText')}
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
                        onRefresh={() => void load({ refresh: true })}
                        onEndReachedThreshold={0.4}
                        onEndReached={() => {
                            if (!nextCursor || loadingMore) return;
                            void load({
                                append: true,
                                cursor: nextCursor,
                            });
                        }}
                        ItemSeparatorComponent={() => (
                            <View style={styles.separator} />
                        )}
                        ListFooterComponent={
                            loadingMore ? (
                                <View style={styles.footer}>
                                    <ActivityIndicator
                                        size="small"
                                        color="#999"
                                    />
                                </View>
                            ) : null
                        }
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
        marginLeft: 2,
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingVertical: 12,
        paddingHorizontal: 2,
    },
    main: {
        flex: 1,
        gap: 3,
    },
    title: {
        fontSize: 15,
        fontWeight: '700',
        color: '#1f1f1f',
        letterSpacing: -0.2,
    },
    excerpt: {
        fontSize: 13,
        lineHeight: 18,
        color: '#536471',
    },
    meta: {
        fontSize: 11.5,
        color: '#9a9a9a',
        marginTop: 2,
    },
    actions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    action: {
        width: 36,
        height: 36,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: '#e3e3e1',
        alignItems: 'center',
        justifyContent: 'center',
    },
    dangerAction: {
        borderColor: '#f3d5d5',
        backgroundColor: '#fffafa',
    },
    actionBusy: {
        opacity: 0.6,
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
    footer: {
        paddingVertical: 16,
        alignItems: 'center',
    },
});
