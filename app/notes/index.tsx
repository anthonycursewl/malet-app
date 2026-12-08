import { appAlert } from '@/shared/services/alerts/appAlert';
import {
  FlashList } from '@shopify/flash-list';
import { router,
  useFocusEffect } from 'expo-router';
import { BookOpen,
  CircleHelp,
  Network,
  Plus,
  Trash2,
  Users } from 'lucide-react-native';
import { useCallback,
  useEffect,
  useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
    ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
  View
} from 'react-native';
import Button from '@/components/Button/Button';
import LayoutAuthenticated, {
    LAYOUT_HORIZONTAL_PADDING,
} from '@/components/Layout/LayoutAuthenticated';
import TextMalet from '@/components/TextMalet/TextMalet';
import NoteFeedSkeleton from '@/components/notes/NoteFeedSkeleton';
import { notify, notifyUndo } from '@/components/cuaderno/format';
import NoteCard from '@/components/notes/NoteCard';
import NotesHeader from '@/components/notes/NotesHeader';
import NotesSearchBar from '@/components/notes/NotesSearchBar';
import {
    TUTORIAL_NOTE_CONTENT,
    TUTORIAL_NOTE_TITLE,
} from '@/components/notes/tutorialNote';
import { noteRef, noteTitle, NoteSummary } from '@/shared/entities/Note';
import { useAuthStore } from '@/shared/stores/useAuthStore';
import { useNotesStore } from '@/shared/stores/useNotesStore';

/** Listado de notas con búsqueda, paginación cursor y acceso rápido al editor. */
export default function NotesListScreen() {
    const { t } = useTranslation('notes');
    const notes = useNotesStore((s) => s.notes);
    const notesLoading = useNotesStore((s) => s.notesLoading);
    const notesLoaded = useNotesStore((s) => s.notesLoaded);
    const notesLoadingMore = useNotesStore((s) => s.notesLoadingMore);
    const notesError = useNotesStore((s) => s.notesError);
    const search = useNotesStore((s) => s.search);
    const loadNotes = useNotesStore((s) => s.loadNotes);
    const setSearch = useNotesStore((s) => s.setSearch);
    const clearNotesError = useNotesStore((s) => s.clearNotesError);
    const createNote = useNotesStore((s) => s.createNote);
    const togglePin = useNotesStore((s) => s.togglePin);
    const deleteNote = useNotesStore((s) => s.deleteNote);
    const restoreNote = useNotesStore((s) => s.restoreNote);
    const bulkDeleteNotes = useNotesStore((s) => s.bulkDeleteNotes);
    const bulkRestoreNotes = useNotesStore((s) => s.bulkRestoreNotes);
    const author = useAuthStore((s) => s.user);

    const [creatingTutorial, setCreatingTutorial] = useState(false);
    const [selectionMode, setSelectionMode] = useState(false);
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [bulkDeleting, setBulkDeleting] = useState(false);

    // Al volver del editor, la lista se refresca (título/extracto/orden).
    useFocusEffect(
        useCallback(() => {
            // Si el prefetch desde dashboard sigue en curso, no dupliques la
            // petición: el store ya está cargando la primera página.
            if (!useNotesStore.getState().notesLoading) {
                void loadNotes({ refresh: true });
            }
        }, [loadNotes])
    );

    // Deja listas las rutas secundarias después de que el feed ya pintó.
    // Prefetcharlas al montar competía con la primera petición y el render.
    useEffect(() => {
        if (!notesLoaded) return;

        let cancelled = false;
        const run = () => {
            if (cancelled) return;
            router.prefetch('/notes/help' as any);
            router.prefetch('/notes/graph' as any);
            router.prefetch('/notes/shared' as any);
            router.prefetch('/notes/trash' as any);
        };

        const idleGlobal = globalThis as typeof globalThis & {
            requestIdleCallback?: (
                callback: () => void,
                options?: { timeout?: number },
            ) => number;
            cancelIdleCallback?: (handle: number) => void;
        };

        let cancel: () => void;
        if (typeof idleGlobal.requestIdleCallback === 'function') {
            const handle = idleGlobal.requestIdleCallback(run, {
                timeout: 800,
            });
            cancel = () => idleGlobal.cancelIdleCallback?.(handle);
        } else {
            const handle = setTimeout(run, 0);
            cancel = () => clearTimeout(handle);
        }

        return () => {
            cancelled = true;
            cancel();
        };
    }, [notesLoaded]);

    useEffect(() => {
        if (!notesError) return;
        notify('error', notesError);
        clearNotesError();
    }, [notesError, clearNotesError]);

    const openNote = useCallback((note: NoteSummary) => {
        router.push({
            pathname: '/notes/note',
            params: { id: noteRef(note) },
        } as any);
    }, []);

    const handleTogglePin = useCallback(
        async (note: NoteSummary) => {
            const error = await togglePin(note);
            if (error) notify('error', error);
        },
        [togglePin]
    );

    const handleArchive = useCallback(
        (note: NoteSummary) => {
            appAlert.alert(
                t('archive.title'),
                t('archive.message', { title: noteTitle(note) }),
                [
                    { text: t('common:actions.cancel'), style: 'cancel' },
                    {
                        text: t('archive.confirm'),
                        style: 'destructive',
                        onPress: async () => {
                            const error = await deleteNote(note.id);
                            if (error) {
                                notify('error', error);
                                return;
                            }
                            notifyUndo(t('archive.done'), () => {
                                void restoreNote(note.id);
                            });
                        },
                    },
                ]
            );
        },
        [deleteNote, restoreNote, t]
    );

    const exitSelection = useCallback(() => {
        setSelectionMode(false);
        setSelectedIds(new Set());
    }, []);

    const enterSelection = useCallback((note: NoteSummary) => {
        setSelectionMode(true);
        setSelectedIds(new Set([note.id]));
    }, []);

    const toggleSelect = useCallback((note: NoteSummary) => {
        setSelectedIds((prev) => {
            const next = new Set(prev);
            if (next.has(note.id)) next.delete(note.id);
            else next.add(note.id);
            return next;
        });
    }, []);

    // Solo cuentan las notas cargadas: si el feed cambia (refresh/paginación)
    // los IDs que ya no están simplemente dejan de contar para el borrado.
    const selectedNotes = notes.filter((note) => selectedIds.has(note.id));
    const selectedCount = selectedNotes.length;
    const allSelected = notes.length > 0 && selectedCount === notes.length;

    const toggleSelectAll = useCallback(() => {
        setSelectedIds(
            allSelected ? new Set() : new Set(notes.map((note) => note.id))
        );
    }, [allSelected, notes]);

    const performBulkDelete = useCallback(
        async (ids: string[]) => {
            setBulkDeleting(true);
            const { deleted, error } = await bulkDeleteNotes(ids);
            setBulkDeleting(false);

            if (deleted > 0) {
                exitSelection();
                notifyUndo(
                    t('selection.deleteSuccess', { count: deleted }),
                    () => {
                        void (async () => {
                            const { error: restoreError } =
                                await bulkRestoreNotes(ids);
                            if (restoreError) notify('error', restoreError);
                        })();
                    }
                );
            }

            if (error) notify('error', error);
        },
        [bulkDeleteNotes, bulkRestoreNotes, exitSelection, t]
    );

    const handleBulkDelete = () => {
        if (bulkDeleting) return;
        const ids = selectedNotes.map((note) => note.id);
        if (ids.length === 0) return;

        appAlert.alert(
            t('selection.deleteTitle'),
            t('selection.deleteMessage', { count: ids.length }),
            [
                { text: t('common:actions.cancel'), style: 'cancel' },
                {
                    text: t('selection.deleteConfirm', { count: ids.length }),
                    style: 'destructive',
                    onPress: () => {
                        void performBulkDelete(ids);
                    },
                },
            ]
        );
    };

    /** Crea la nota tutorial una vez; si ya existe, la abre. */
    const openTutorial = async () => {
        if (creatingTutorial) return;

        const existing = useNotesStore
            .getState()
            .notes.find((note) => note.title === TUTORIAL_NOTE_TITLE);
        if (existing) {
            openNote(existing);
            return;
        }

        setCreatingTutorial(true);
        const { note, error } = await createNote({
            title: TUTORIAL_NOTE_TITLE,
            content: TUTORIAL_NOTE_CONTENT,
            pinned: true,
        });
        setCreatingTutorial(false);

        if (error || !note) {
            notify('error', error ?? t('tutorial.createError'));
            return;
        }

        notify('success', t('tutorial.created'));
        router.push({
            pathname: '/notes/note',
            params: { id: noteRef(note) },
        } as any);
    };

    const handleSearch = useCallback(
        (value: string) => {
            // Cambiar la búsqueda reorganiza el feed: salir de selección evita
            // borrar notas que el usuario ya no está viendo.
            setSelectionMode(false);
            setSelectedIds(new Set());
            void setSearch(value);
        },
        [setSearch]
    );

    const renderItem = useCallback(
        ({ item }: { item: NoteSummary }) => (
            <NoteCard
                note={item}
                author={author}
                onOpen={openNote}
                onTogglePin={handleTogglePin}
                onArchive={handleArchive}
                selectionMode={selectionMode}
                selected={selectedIds.has(item.id)}
                onToggleSelect={toggleSelect}
                onLongPress={enterSelection}
            />
        ),
        [
            author,
            openNote,
            handleTogglePin,
            handleArchive,
            selectionMode,
            selectedIds,
            toggleSelect,
            enterSelection,
        ]
    );

    return (
        <LayoutAuthenticated>
            <View style={styles.container}>
                <NotesHeader
                    title={t('list.title')}
                    subtitle={
                        selectionMode
                            ? t('selection.hint')
                            : t('list.subtitle')
                    }
                    right={
                        selectionMode ? (
                            <View style={styles.headerActions}>
                                <TouchableOpacity
                                    style={styles.headerTextButton}
                                    onPress={toggleSelectAll}
                                    activeOpacity={0.7}
                                    accessibilityRole="button"
                                    accessibilityLabel={
                                        allSelected
                                            ? t('selection.deselectAll')
                                            : t('selection.selectAll')
                                    }
                                >
                                    <TextMalet
                                        style={styles.headerTextLabel}
                                        numberOfLines={1}
                                    >
                                        {allSelected
                                            ? t('selection.deselectAll')
                                            : t('selection.selectAll')}
                                    </TextMalet>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={styles.headerTextButton}
                                    onPress={exitSelection}
                                    activeOpacity={0.7}
                                    accessibilityRole="button"
                                    accessibilityLabel={t('selection.cancel')}
                                >
                                    <TextMalet
                                        style={styles.headerTextLabel}
                                        numberOfLines={1}
                                    >
                                        {t('selection.cancel')}
                                    </TextMalet>
                                </TouchableOpacity>
                            </View>
                        ) : (
                            <View style={styles.headerActions}>
                                <TouchableOpacity
                                    style={styles.mapButton}
                                    onPress={() =>
                                        router.push('/notes/shared' as any)
                                    }
                                    activeOpacity={0.7}
                                    accessibilityLabel={t('sharedNotes.title')}
                                >
                                    <Users size={17} color="#555" />
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={styles.mapButton}
                                    onPress={() =>
                                        router.push('/notes/trash' as any)
                                    }
                                    activeOpacity={0.7}
                                    accessibilityLabel={t('trash.title')}
                                >
                                    <Trash2 size={17} color="#555" />
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={styles.mapButton}
                                    onPress={() =>
                                        router.push('/notes/help' as any)
                                    }
                                    activeOpacity={0.7}
                                    accessibilityLabel={t('help.title')}
                                >
                                    <CircleHelp size={17} color="#555" />
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={styles.mapButton}
                                    onPress={() =>
                                        router.push('/notes/graph' as any)
                                    }
                                    activeOpacity={0.7}
                                    accessibilityLabel={t('graph.title')}
                                >
                                    <Network size={17} color="#555" />
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={styles.tutorialButton}
                                    onPress={openTutorial}
                                    disabled={creatingTutorial || notesLoading}
                                    activeOpacity={0.7}
                                    accessibilityLabel={t(
                                        'tutorial.createAccessibility'
                                    )}
                                >
                                    {creatingTutorial ? (
                                        <ActivityIndicator
                                            size="small"
                                            color="#555"
                                        />
                                    ) : (
                                        <>
                                            <BookOpen size={16} color="#555" />
                                            <TextMalet
                                                style={styles.tutorialText}
                                            >
                                                {t('tutorial.label')}
                                            </TextMalet>
                                        </>
                                    )}
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={styles.headerTextButton}
                                    onPress={() => setSelectionMode(true)}
                                    disabled={notes.length === 0}
                                    activeOpacity={0.7}
                                    accessibilityRole="button"
                                    accessibilityState={{
                                        disabled: notes.length === 0,
                                    }}
                                    accessibilityLabel={t(
                                        'selection.enterAccessibility'
                                    )}
                                >
                                    <TextMalet
                                        style={[
                                            styles.headerTextLabel,
                                            notes.length === 0 &&
                                                styles.headerTextLabelDisabled,
                                        ]}
                                        numberOfLines={1}
                                    >
                                        {t('selection.select')}
                                    </TextMalet>
                                </TouchableOpacity>
                            </View>
                        )
                    }
                />

                <View style={styles.searchBlock}>
                    <NotesSearchBar
                        initialValue={search}
                        onSearch={handleSearch}
                    />
                </View>

                {!notesLoaded || (notesLoading && notes.length === 0) ? (
                    <View style={styles.skeletonWrap}>
                        <NoteFeedSkeleton rows={6} />
                    </View>
                ) : (
                    <FlashList
                        style={styles.list}
                        data={notes}
                        keyExtractor={(item) => item.id}
                        renderItem={renderItem}
                        contentContainerStyle={styles.listContent}
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                        keyboardDismissMode="on-drag"
                        onEndReachedThreshold={0.4}
                        drawDistance={320}
                        maxItemsInRecyclePool={16}
                        onEndReached={() => {
                            if (
                                notes.length > 0 &&
                                !notesLoadingMore &&
                                !notesLoading
                            ) {
                                void loadNotes({ refresh: false });
                            }
                        }}
                        onRefresh={() =>
                            loadNotes({ refresh: true, useCache: false })
                        }
                        refreshing={notesLoading && notes.length > 0}
                        ListFooterComponent={
                            notesLoadingMore ? (
                                <View
                                    accessible
                                    accessibilityLabel={t('list.loadingMore')}
                                >
                                    <NoteFeedSkeleton rows={2} />
                                </View>
                            ) : null
                        }
                        ListEmptyComponent={
                            search ? (
                                <View style={styles.empty}>
                                    <TextMalet style={styles.emptyTitle}>
                                        {t('list.emptySearchTitle')}
                                    </TextMalet>
                                    <TextMalet style={styles.emptyText}>
                                        {t('list.emptySearchText', {
                                            query: search,
                                        })}
                                    </TextMalet>
                                </View>
                            ) : (
                                <View style={styles.empty}>
                                    <TextMalet style={styles.emptyTitle}>
                                        {t('list.emptyTitle')}
                                    </TextMalet>
                                    <TextMalet style={styles.emptyText}>
                                        {t('list.emptyText')}
                                    </TextMalet>
                                    <Button
                                        text={t('list.createFirst')}
                                        onPress={() =>
                                            router.push('/notes/note' as any)
                                        }
                                        style={styles.emptyButton}
                                    />
                                </View>
                            )
                        }
                    />
                )}

                {selectionMode ? (
                    <View style={styles.selectionBar}>
                        <View style={styles.selectionInfo}>
                            <TextMalet style={styles.selectionCount}>
                                {t('selection.selectedCount', {
                                    count: selectedCount,
                                })}
                            </TextMalet>
                            {selectedCount === 0 ? (
                                <TextMalet
                                    style={styles.selectionHint}
                                    numberOfLines={1}
                                >
                                    {t('selection.emptyHint')}
                                </TextMalet>
                            ) : null}
                        </View>

                        <TouchableOpacity
                            style={[
                                styles.deleteButton,
                                (selectedCount === 0 || bulkDeleting) &&
                                    styles.deleteButtonDisabled,
                            ]}
                            onPress={handleBulkDelete}
                            disabled={selectedCount === 0 || bulkDeleting}
                            activeOpacity={0.8}
                            accessibilityRole="button"
                            accessibilityState={{
                                disabled: selectedCount === 0 || bulkDeleting,
                                busy: bulkDeleting,
                            }}
                            accessibilityLabel={t('selection.deleteCount', {
                                count: selectedCount,
                            })}
                        >
                            {bulkDeleting ? (
                                <ActivityIndicator size="small" color="#fff" />
                            ) : (
                                <Trash2 size={16} color="#fff" />
                            )}
                            <TextMalet style={styles.deleteButtonLabel}>
                                {t('selection.delete', {
                                    count: selectedCount,
                                })}
                            </TextMalet>
                        </TouchableOpacity>
                    </View>
                ) : (
                    <TouchableOpacity
                        style={styles.fab}
                        activeOpacity={0.85}
                        onPress={() => router.push('/notes/note' as any)}
                        accessibilityLabel={t('editor.newNoteAccessibility')}
                    >
                        <Plus size={24} color="#fff" />
                    </TouchableOpacity>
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
        // Compensa el padding horizontal de LayoutAuthenticated: el feed
        // ocupa todo el ancho y el padding queda dentro de cada post.
        marginHorizontal: -LAYOUT_HORIZONTAL_PADDING,
    },
    searchBlock: {
        paddingHorizontal: 6,
        paddingBottom: 10,
    },
    tutorialButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingVertical: 8,
        paddingHorizontal: 4,
    },
    headerActions: {
        flexDirection: 'row',
        alignItems: 'center',
        flexShrink: 1,
    },
    mapButton: {
        // Compacto para que la cabecera admita el botón "Seleccionar".
        padding: 6,
    },
    tutorialText: {
        fontSize: 12.5,
        fontWeight: '600',
        color: '#555',
    },
    headerTextButton: {
        paddingHorizontal: 4,
        paddingVertical: 8,
    },
    headerTextLabel: {
        fontSize: 12,
        fontWeight: '600',
        color: '#111',
    },
    headerTextLabelDisabled: {
        color: '#b6bfc9',
    },
    selectionBar: {
        position: 'absolute',
        left: -LAYOUT_HORIZONTAL_PADDING,
        right: -LAYOUT_HORIZONTAL_PADDING,
        bottom: 0,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 18,
        paddingTop: 12,
        paddingBottom: 16,
        backgroundColor: '#fff',
        borderTopWidth: 1,
        borderTopColor: '#e1e1e1',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -2 },
        shadowOpacity: 0.06,
        shadowRadius: 6,
        elevation: 8,
    },
    selectionInfo: {
        flex: 1,
        gap: 2,
    },
    selectionCount: {
        fontSize: 14,
        fontWeight: '700',
        color: '#111',
    },
    selectionHint: {
        fontSize: 11.5,
        color: '#8a8a8a',
    },
    deleteButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 999,
        backgroundColor: '#b91c1c',
    },
    deleteButtonDisabled: {
        opacity: 0.45,
    },
    deleteButtonLabel: {
        fontSize: 13,
        fontWeight: '700',
        color: '#fff',
    },
    listContent: {
        paddingBottom: 110,
    },
    skeletonWrap: {
        flex: 1,
        paddingTop: 4,
    },
    empty: {
        alignItems: 'center',
        marginTop: 56,
        gap: 8,
        paddingHorizontal: 30,
    },
    emptyTitle: {
        fontSize: 17,
        fontWeight: '700',
        color: '#1f1f1f',
    },
    emptyText: {
        fontSize: 13,
        color: '#8a8a8a',
        textAlign: 'center',
        lineHeight: 19,
    },
    emptyButton: {
        marginTop: 8,
    },
    fab: {
        position: 'absolute',
        right: 18,
        bottom: 24,
        width: 54,
        height: 54,
        borderRadius: 27,
        backgroundColor: '#111',
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 6,
    },
});
