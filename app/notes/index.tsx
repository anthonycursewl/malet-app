import { FlashList } from '@shopify/flash-list';
import { router, useFocusEffect } from 'expo-router';
import { BookOpen, CircleHelp, Network, Plus, Trash2, Users } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
    ActivityIndicator,
    Alert,
    InteractionManager,
    StyleSheet,
    TouchableOpacity,
    View,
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
    const author = useAuthStore((s) => s.user);

    const [creatingTutorial, setCreatingTutorial] = useState(false);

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

        const task = InteractionManager.runAfterInteractions(() => {
            router.prefetch('/notes/help' as any);
            router.prefetch('/notes/graph' as any);
            router.prefetch('/notes/shared' as any);
            router.prefetch('/notes/trash' as any);
        });

        return () => task.cancel();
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
            Alert.alert(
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
            />
        ),
        [author, openNote, handleTogglePin, handleArchive]
    );

    return (
        <LayoutAuthenticated>
            <View style={styles.container}>
                <NotesHeader
                    title={t('list.title')}
                    subtitle={t('list.subtitle')}
                    right={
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
                                accessibilityLabel={t('tutorial.createAccessibility')}
                            >
                                {creatingTutorial ? (
                                    <ActivityIndicator size="small" color="#555" />
                                ) : (
                                    <>
                                        <BookOpen size={16} color="#555" />
                                        <TextMalet style={styles.tutorialText}>
                                            {t('tutorial.label')}
                                        </TextMalet>
                                    </>
                                )}
                            </TouchableOpacity>
                        </View>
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

                <TouchableOpacity
                    style={styles.fab}
                    activeOpacity={0.85}
                    onPress={() => router.push('/notes/note' as any)}
                    accessibilityLabel={t('editor.newNoteAccessibility')}
                >
                    <Plus size={24} color="#fff" />
                </TouchableOpacity>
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
        paddingHorizontal: 6,
    },
    headerActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 2,
    },
    mapButton: {
        padding: 8,
    },
    tutorialText: {
        fontSize: 12.5,
        fontWeight: '600',
        color: '#555',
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
