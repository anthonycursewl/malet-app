import * as Clipboard from 'expo-clipboard';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect, useLocalSearchParams, useNavigation } from 'expo-router';
import {
    BookOpen,
    Check,
    Copy,
    Globe,
    Lock,
    Pencil,
    Pin,
    Plus,
    Share2,
    Trash2,
    UserCheck,
    UserRound,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Keyboard,
    KeyboardAvoidingView,
    LayoutChangeEvent,
    Platform,
    ScrollView,
    StyleSheet,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from '@/components/Button/Button';
import LayoutAuthenticated from '@/components/Layout/LayoutAuthenticated';
import TextMalet from '@/components/TextMalet/TextMalet';
import { SkeletonBlock, SkeletonShimmer } from '@/components/cuaderno/Skeletons';
import { notify, notifyUndo } from '@/components/cuaderno/format';
import CodeLanguagePicker from '@/components/notes/CodeLanguagePicker';
import MarkdownToolbar, { MarkdownAction } from '@/components/notes/MarkdownToolbar';
import MarkdownView from '@/components/notes/MarkdownView';
import NotesHeader from '@/components/notes/NotesHeader';
import LocalGraph, { LocalGraphNode } from '@/components/notes/LocalGraph';
import NoteLinkPickerModal from '@/components/notes/NoteLinkPickerModal';
import ShareNoteModal from '@/components/notes/ShareNoteModal';
import NoteAnalyticsButton from '@/components/notes/analytics/NoteAnalyticsButton';
import {
    TUTORIAL_NOTE_CONTENT,
    TUTORIAL_NOTE_TITLE,
} from '@/components/notes/tutorialNote';
import { MALET_WEB_URL } from '@/shared/config/malet.config';
import {
    formatNoteDate,
    NoteDetail,
    noteRef,
    noteTitle,
    noteWordCount,
} from '@/shared/entities/Note';
import { notesService } from '@/shared/services/notes/notes.service';
import { useNotesStore } from '@/shared/stores/useNotesStore';

const MONO = Platform.select({
    ios: 'Menlo',
    android: 'monospace',
    default: 'monospace',
});

/** Cercado de código, con backticks o tildes, como acepta Markdown. */
const isFence = (line: string) => /^\s*(```|~~~)/.test(line);
const isTable = (line: string) => /^\s*\|/.test(line);
const isMultilineBlock = (block: string) => isFence(block) || isTable(block);

const ORDERED_ITEM = /^(\s*)\d+\.\s+/;

type FenceInfo = {
    indent: string;
    marker: string;
    language: string;
};

/** Primer token/información del fence de apertura de un bloque. */
function fenceInfo(block: string): FenceInfo | null {
    const firstLine = block.split('\n')[0] ?? '';
    const match = firstLine.match(/^(\s*)(`{3,}|~{3,})(.*)$/);
    if (!match) return null;
    return {
        indent: match[1],
        marker: match[2],
        language: match[3].trim(),
    };
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_MIME_BY_EXT: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    gif: 'image/gif',
};
const ALLOWED_IMAGE_MIME = new Set(Object.values(IMAGE_MIME_BY_EXT));

const imageExtension = (uri: string, fallback = 'jpg'): string => {
    const clean = uri.split('?')[0]?.split('#')[0] ?? '';
    const ext = clean.split('.').pop()?.toLowerCase() ?? '';
    return IMAGE_MIME_BY_EXT[ext] ? ext : fallback;
};

/** Alt seguro para `![alt](url)`: sin corchetes ni saltos de línea. */
const sanitizeImageAlt = (value?: string | null): string =>
    (value ?? '')
        .replace(/[[\]\r\n]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 120) || 'Imagen';

const imageMarkdown = (alt: string, url: string): string =>
    `![${sanitizeImageAlt(alt)}](${url
        .trim()
        .replace(/\s/g, '%20')
        .replace(/\(/g, '%28')
        .replace(/\)/g, '%29')})`;

const publicNoteUrl = (ref: string): string => `${MALET_WEB_URL}/n/${ref}`;

/** Nombre de archivo cuando el picker no lo proporciona. */
const fallbackImageName = (extension: string): string =>
    `nota-${Date.now()}.${extension}`;

/**
 * Divide el Markdown en bloques editables. Los cercados de código y las tablas
 * se mantienen como un solo bloque para que el render no los rompa.
 */
function parseBlocks(content: string): string[] {
    const lines = content.split('\n');
    const blocks: string[] = [];
    let index = 0;

    while (index < lines.length) {
        const line = lines[index];

        if (isFence(line)) {
            let block = line;
            index += 1;
            while (index < lines.length) {
                block += `\n${lines[index]}`;
                const closes = isFence(lines[index]);
                index += 1;
                if (closes) break;
            }
            blocks.push(block);
            continue;
        }

        if (isTable(line)) {
            let block = line;
            index += 1;
            while (index < lines.length && isTable(lines[index])) {
                block += `\n${lines[index]}`;
                index += 1;
            }
            blocks.push(block);
            continue;
        }

        blocks.push(line);
        index += 1;
    }

    return blocks.length ? blocks : [''];
}

/** Vista y editor por bloques al estilo Notion. */
export default function NoteScreen() {
    const { id } = useLocalSearchParams<{ id?: string }>();
    const navigation = useNavigation();
    const insets = useSafeAreaInsets();
    const [keyboardVisible, setKeyboardVisible] = useState(false);

    const fetchNote = useNotesStore((s) => s.fetchNote);
    const createNote = useNotesStore((s) => s.createNote);
    const updateNote = useNotesStore((s) => s.updateNote);
    const deleteNote = useNotesStore((s) => s.deleteNote);
    const restoreNote = useNotesStore((s) => s.restoreNote);
    const hardDeleteNote = useNotesStore((s) => s.hardDeleteNote);
    const setNoteVisibility = useNotesStore((s) => s.setNoteVisibility);

    const [note, setNote] = useState<NoteDetail | null>(null);
    /** UUID real de la nota cargada; obligatorio para mutaciones. */
    const noteId = note?.id;
    const [loading, setLoading] = useState(!!id);
    const [mode, setMode] = useState<'view' | 'edit'>(id ? 'view' : 'edit');
    const [title, setTitle] = useState('');
    const [blocks, setBlocks] = useState<string[]>(['']);
    const [activeBlock, setActiveBlock] = useState(0);
    const [blockSelection, setBlockSelection] = useState({ start: 0, end: 0 });
    const [pinned, setPinned] = useState(false);
    const [isPublic, setIsPublic] = useState(false);
    const [showAuthor, setShowAuthor] = useState(false);
    const [authorStatus, setAuthorStatus] = useState<'idle' | 'saving'>(
        'idle'
    );
    const [shareOpen, setShareOpen] = useState(false);
    const [visibilityStatus, setVisibilityStatus] = useState<
        'idle' | 'pending' | 'saving'
    >('idle');
    const [backlinksPage, setBacklinksPage] = useState({
        noteId: id,
        limit: 10,
    });
    const backlinksLimit = backlinksPage.noteId === id ? backlinksPage.limit : 10;
    const [dirty, setDirty] = useState(false);
    const [saving, setSaving] = useState(false);
    const [savedAt, setSavedAt] = useState<Date | null>(null);
    const [linkPickerOpen, setLinkPickerOpen] = useState(false);
    const [linkQuery, setLinkQuery] = useState('');
    const [imageUploading, setImageUploading] = useState(false);

    const inputsRef = useRef<Record<number, TextInput | null>>({});
    const scrollRef = useRef<ScrollView | null>(null);
    const blockLayoutsRef = useRef<
        Record<number, { y: number; height: number }>
    >({});
    const pendingRevealRef = useRef<number | null>(null);
    const imageBusyRef = useRef(false);
    const savingRef = useRef(false);
    const pendingRef = useRef(false);
    const versionRef = useRef(0);
    const allowExit = useRef(false);
    const persistRef = useRef<() => Promise<boolean>>(async () => false);
    const firstFocus = useRef(true);
    const linkInsertRef = useRef<{ blockIndex: number; start: number } | null>(
        null
    );
    const desiredPublicRef = useRef(false);
    const savedPublicRef = useRef(false);
    const publishDialogRef = useRef(false);
    const visibilityTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
        null
    );

    const content = blocks.join('\n');
    const activeFence = useMemo(
        () => fenceInfo(blocks[activeBlock] ?? ''),
        [blocks, activeBlock]
    );

    /**
     * Número visual de cada item de lista ordenada. El Markdown guardado sigue
     * diciendo `1. `; solo cambia lo que se pinta en los bloques no activos.
     */
    const orderedListNumbers = useMemo(
        () =>
            blocks.reduce<{ numbers: number[]; current: number }>(
                (acc, block) => {
                    const current = ORDERED_ITEM.test(block)
                        ? acc.current + 1
                        : 0;
                    return {
                        numbers: [...acc.numbers, current],
                        current,
                    };
                },
                { numbers: [], current: 0 }
            ).numbers,
        [blocks]
    );

    const revealBlock = useCallback((index: number) => {
        const layout = blockLayoutsRef.current[index];
        if (!layout) {
            pendingRevealRef.current = index;
            return;
        }
        pendingRevealRef.current = null;
        scrollRef.current?.scrollTo({
            y: Math.max(0, layout.y - 120),
            animated: true,
        });
    }, []);

    /** Enfoca un bloque recién creado y lo deja visible en notas largas. */
    const focusBlock = useCallback(
        (index: number, position = 0) => {
            setActiveBlock(index);
            setBlockSelection({ start: position, end: position });
            pendingRevealRef.current = index;
            setTimeout(() => {
                inputsRef.current[index]?.focus();
                revealBlock(index);
            }, 30);
        },
        [revealBlock]
    );

    const registerBlockLayout = useCallback(
        (index: number, event: LayoutChangeEvent) => {
            const { y, height } = event.nativeEvent.layout;
            blockLayoutsRef.current[index] = { y, height };
            if (pendingRevealRef.current === index) {
                pendingRevealRef.current = null;
                requestAnimationFrame(() => {
                    scrollRef.current?.scrollTo({
                        y: Math.max(0, y - 120),
                        animated: true,
                    });
                });
            }
        },
        []
    );

    /** El tutorial solo se puede cargar en una nota nueva y vacía. */
    const canFillTutorial = !id && !title.trim() && !content.trim();

    /** Título (minúsculas) → id, para resolver `[[...]]` en el render. */
    const linkMap = useMemo(() => {
        const map: Record<string, string> = {};
        for (const link of note?.links ?? []) {
            if (link.target_note_id) {
                map[link.raw_title.trim().toLowerCase()] = link.target_note_id;
            }
        }
        return map;
    }, [note?.links]);

    const graphNodes = useMemo<LocalGraphNode[]>(() => {
        const map = new Map<string, LocalGraphNode>();

        for (const link of note?.links ?? []) {
            if (!link.target_note_id || link.target_note_id === note?.id) {
                continue;
            }
            map.set(link.target_note_id, {
                id: link.target_note_id,
                title: link.alias || link.raw_title,
                kind: 'out',
            });
        }

        for (const backlink of note?.backlinks ?? []) {
            if (map.has(backlink.id) || backlink.id === note?.id) continue;
            map.set(backlink.id, {
                id: backlink.id,
                title: noteTitle(backlink),
                kind: 'in',
            });
        }

        return [...map.values()];
    }, [note?.links, note?.backlinks, note?.id]);

    // Carga de la nota existente.
    useEffect(() => {
        if (!id) return;
        let mounted = true;
        (async () => {
            const { note: fetched, error } = await fetchNote(id);
            if (!mounted) return;
            if (error || !fetched) {
                notify('error', error ?? 'Nota no encontrada.');
                if (router.canGoBack()) router.back();
                return;
            }
            const parsed = parseBlocks(fetched.content);
            setNote(fetched);
            setTitle(fetched.title);
            setBlocks(parsed);
            setActiveBlock(Math.max(parsed.length - 1, 0));
            setPinned(fetched.pinned);
            setIsPublic(fetched.is_public);
            setShowAuthor(fetched.show_author ?? false);
            desiredPublicRef.current = fetched.is_public;
            savedPublicRef.current = fetched.is_public;
            setVisibilityStatus('idle');
            setAuthorStatus('idle');
            setLoading(false);
            setMode('view');
        })();
        return () => {
            mounted = false;
        };
    }, [id, fetchNote]);

    useEffect(() => {
        const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
        const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
        return () => {
            show.remove();
            hide.remove();
        };
    }, []);

    const markDirty = () => {
        versionRef.current += 1;
        setDirty(true);
        setSavedAt(null);
    };

    const persist = useCallback(async (): Promise<boolean> => {
        if (!title.trim() && !content.trim()) {
            notify('error', 'Escribe un título o algo de contenido.');
            return false;
        }
        if (savingRef.current) {
            pendingRef.current = true;
            return false;
        }

        savingRef.current = true;
        setSaving(true);
        const version = versionRef.current;

        try {
            if (noteId) {
                const { note: updated, error } = await updateNote(noteId, {
                    title,
                    content,
                    pinned,
                    is_public: isPublic,
                    show_author: showAuthor,
                });
                if (error || !updated) {
                    notify('error', error ?? 'No se pudo guardar la nota.');
                    return false;
                }
                setNote((prev) =>
                    prev
                        ? { ...prev, ...updated }
                        : { ...updated, links: [], backlinks: [] }
                );
                desiredPublicRef.current = isPublic;
                savedPublicRef.current = isPublic;
                if (versionRef.current === version) setDirty(false);
                setSavedAt(new Date());
                return true;
            }

            const { note: created, error } = await createNote({
                title,
                content,
                pinned,
                is_public: isPublic,
                show_author: showAuthor,
            });
            if (error || !created) {
                notify('error', error ?? 'No se pudo crear la nota.');
                return false;
            }
            setNote({ ...created, links: [], backlinks: [] });
            desiredPublicRef.current = isPublic;
            savedPublicRef.current = isPublic;
            setDirty(false);
            setSavedAt(new Date());
            router.replace({
                pathname: '/notes/note',
                params: { id: noteRef(created) },
            } as any);
            return true;
        } finally {
            savingRef.current = false;
            setSaving(false);
            if (pendingRef.current) {
                pendingRef.current = false;
                setTimeout(() => {
                    void persistRef.current();
                }, 0);
            }
        }
    }, [
        noteId,
        title,
        content,
        pinned,
        isPublic,
        showAuthor,
        updateNote,
        createNote,
    ]);

    useEffect(() => {
        persistRef.current = persist;
    }, [persist]);

    // Autosave para notas existentes mientras se edita.
    useEffect(() => {
        if (!noteId || mode !== 'edit' || !dirty) return;
        const timer = setTimeout(() => {
            void persist();
        }, 900);
        return () => clearTimeout(timer);
    }, [
        noteId,
        mode,
        dirty,
        title,
        content,
        pinned,
        isPublic,
        showAuthor,
        persist,
    ]);

    // Refresca enlaces/backlinks al volver de una nota enlazada o al guardar.
    useFocusEffect(
        useCallback(() => {
            if (firstFocus.current) {
                firstFocus.current = false;
                return;
            }
            if (!noteId || mode !== 'view') return;

            void (async () => {
                // Refresca por UUID para no depender de un slug que pudo
                // cambiar al renombrar la nota.
                const { note: refreshed } = await fetchNote(noteId);
                if (!refreshed) return;

                const parsed = parseBlocks(refreshed.content);
                setNote(refreshed);
                setTitle(refreshed.title);
                setBlocks(parsed);
                setPinned(refreshed.pinned);
                setIsPublic(refreshed.is_public);
                setShowAuthor(refreshed.show_author ?? false);
                desiredPublicRef.current = refreshed.is_public;
                savedPublicRef.current = refreshed.is_public;
                setActiveBlock((current) =>
                    Math.min(current, Math.max(parsed.length - 1, 0))
                );
            })();
        }, [noteId, mode, fetchNote])
    );

    // Guardia al salir con cambios sin guardar.
    useFocusEffect(
        useCallback(() => {
            const unsubscribe = navigation.addListener('beforeRemove', (event: any) => {
                if (allowExit.current) return;
                if (mode !== 'edit' || !dirty) return;

                event.preventDefault();
                Alert.alert(
                    'Cambios sin guardar',
                    '¿Quieres salir sin guardar esta nota?',
                    [
                        { text: 'Seguir editando', style: 'cancel' },
                        {
                            text: 'Salir sin guardar',
                            style: 'destructive',
                            onPress: () => {
                                allowExit.current = true;
                                navigation.dispatch(event.data.action);
                            },
                        },
                    ]
                );
            });
            return unsubscribe;
        }, [navigation, mode, dirty])
    );

    const saveNow = async () => {
        const ok = await persist();
        if (ok && id) setMode('view');
    };

    const togglePin = async () => {
        const next = !pinned;
        setPinned(next);
        if (!noteId) {
            markDirty();
            return;
        }
        const { note: updated, error } = await updateNote(noteId, { pinned: next });
        if (error) {
            setPinned(!next);
            notify('error', error);
            return;
        }
        if (updated) {
            setNote((prev) => (prev ? { ...prev, ...updated } : prev));
        }
        notify('success', next ? 'Nota fijada.' : 'Nota desfijada.');
    };

    /** Persiste el último estado elegido; solo se llama tras el debounce. */
    const commitVisibility = useCallback(async () => {
        if (!noteId) return;

        const target = desiredPublicRef.current;
        if (target === savedPublicRef.current) {
            setVisibilityStatus('idle');
            return;
        }

        setVisibilityStatus('saving');
        const { note: updated, error } = await updateNote(noteId, {
            is_public: target,
        });

        if (error) {
            desiredPublicRef.current = savedPublicRef.current;
            setIsPublic(savedPublicRef.current);
            setNoteVisibility(noteId, savedPublicRef.current);
            setVisibilityStatus('idle');
            notify('error', error);
            return;
        }

        savedPublicRef.current = target;
        desiredPublicRef.current = target;
        setVisibilityStatus('idle');
        if (updated) {
            setNote((prev) => (prev ? { ...prev, ...updated } : prev));
        }
        notify('success', target ? 'Nota pública.' : 'Nota privada.');
    }, [noteId, updateNote, setNoteVisibility]);

    /**
     * Publicar es una acción con consecuencias: se confirma antes de cambiar
     * el estado. Cancelar no marca sucio ni dispara el autosave.
     */
    const confirmPublish = (onConfirm: () => void) => {
        if (publishDialogRef.current) return;
        publishDialogRef.current = true;

        const message = showAuthor
            ? '¿Publicar esta nota? Cualquiera con el enlace podrá leerla y ver tu perfil de autor.'
            : '¿Publicar esta nota? Cualquiera con el enlace podrá leerla.';

        Alert.alert(
            'Publicar nota',
            message,
            [
                {
                    text: 'Cancelar',
                    style: 'cancel',
                    onPress: () => {
                        publishDialogRef.current = false;
                    },
                },
                {
                    text: 'Publicar',
                    onPress: () => {
                        publishDialogRef.current = false;
                        onConfirm();
                    },
                },
            ],
            {
                cancelable: true,
                onDismiss: () => {
                    publishDialogRef.current = false;
                },
            }
        );
    };

    /**
     * Lectura: los taps se agrupan 650 ms para no saturar la API. Edición:
     * el cambio se guarda con el autosave/check para no pisar el contenido.
     */
    const toggleVisibility = () => {
        if (visibilityStatus === 'saving') return;

        const next = !isPublic;

        const applyVisibility = () => {
            setIsPublic(next);
            desiredPublicRef.current = next;
            if (noteId && mode !== 'edit') {
                setNoteVisibility(noteId, next);
            }

            if (!noteId || mode === 'edit') {
                markDirty();
                return;
            }

            setVisibilityStatus('pending');
            if (visibilityTimerRef.current) {
                clearTimeout(visibilityTimerRef.current);
            }
            visibilityTimerRef.current = setTimeout(() => {
                visibilityTimerRef.current = null;
                void commitVisibility();
            }, 650);
        };

        // Solo se confirma al publicar; despublicar es inmediato.
        if (next) {
            confirmPublish(applyVisibility);
            return;
        }
        applyVisibility();
    };

    // Si se sale de la nota durante el debounce, guarda el último estado.
    useEffect(() => {
        return () => {
            if (!visibilityTimerRef.current) return;
            clearTimeout(visibilityTimerRef.current);
            visibilityTimerRef.current = null;
            const target = desiredPublicRef.current;
            if (noteId && target !== savedPublicRef.current) {
                void updateNote(noteId, { is_public: target }).then(
                    ({ error }) => {
                        if (error) {
                            setNoteVisibility(
                                noteId,
                                savedPublicRef.current
                            );
                        }
                    }
                );
            }
        };
    }, [noteId, updateNote, setNoteVisibility]);

    /**
     * Visibilidad del perfil del autor. En lectura se guarda al momento; en
     * edición se marca sucio para que viaje con el autosave.
     */
    const toggleShowAuthor = async () => {
        if (!isPublic || authorStatus === 'saving') return;

        const next = !showAuthor;
        setShowAuthor(next);

        if (!noteId || mode === 'edit') {
            markDirty();
            return;
        }

        setAuthorStatus('saving');
        const { note: updated, error } = await updateNote(noteId, {
            show_author: next,
        });
        setAuthorStatus('idle');

        if (error) {
            setShowAuthor(!next);
            notify('error', error);
            return;
        }
        if (updated) {
            setNote((prev) => (prev ? { ...prev, ...updated } : prev));
        }
        notify(
            'success',
            next
                ? 'Tu perfil se mostrará en la nota pública.'
                : 'Tu perfil quedará oculto en la nota pública.'
        );
    };

    const confirmDelete = () => {
        if (!note) return;

        const archive = () => {
            void (async () => {
                const error = await deleteNote(note.id);
                if (error) {
                    notify('error', error);
                    return;
                }
                allowExit.current = true;
                notifyUndo('Nota eliminada.', () => {
                    void restoreNote(note.id);
                });
                router.back();
            })();
        };

        const hardDelete = () => {
            void (async () => {
                const error = await hardDeleteNote(note.id);
                if (error) {
                    notify('error', error);
                    return;
                }
                allowExit.current = true;
                notify('success', 'Nota eliminada definitivamente.');
                router.back();
            })();
        };

        Alert.alert(
            'Eliminar nota',
            'Puedes archivarla (con opción de deshacer) o eliminarla definitivamente.',
            [
                { text: 'Cancelar', style: 'cancel' },
                { text: 'Archivar', onPress: archive },
                {
                    text: 'Eliminar definitivamente',
                    style: 'destructive',
                    onPress: () =>
                        Alert.alert(
                            'Eliminar definitivamente',
                            'Esta acción borra la nota para siempre y no se puede deshacer.',
                            [
                                { text: 'Cancelar', style: 'cancel' },
                                {
                                    text: 'Eliminar',
                                    style: 'destructive',
                                    onPress: hardDelete,
                                },
                            ]
                        ),
                },
            ]
        );
    };

    const startEditing = (index: number) => {
        const block = blocks[index] ?? '';
        setMode('edit');
        setActiveBlock(index);
        setBlockSelection({ start: block.length, end: block.length });
        setTimeout(() => inputsRef.current[index]?.focus(), 0);
    };

    const openLinkedNote = (targetId: string) => {
        if (!targetId || targetId === note?.id) return;
        router.push({
            pathname: '/notes/note',
            params: { id: targetId },
        } as any);
    };

    const createLinkedNote = (rawTitle: string) => {
        const clean = rawTitle.trim();
        if (!clean) return;

        Alert.alert(
            'Crear nota',
            `¿Quieres crear la nota «${clean}» y enlazarla?`,
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: 'Crear',
                    onPress: async () => {
                        const { note: created, error } = await createNote({
                            title: clean,
                        });
                        if (error || !created) {
                            notify(
                                'error',
                                error ?? 'No se pudo crear la nota.'
                            );
                            return;
                        }
                        openLinkedNote(noteRef(created));
                    },
                },
            ]
        );
    };

    const openLinkPicker = (initialQuery = '') => {
        linkInsertRef.current = {
            blockIndex: activeBlock,
            start: blockSelection.start,
        };
        setLinkQuery(initialQuery);
        setLinkPickerOpen(true);
    };

    const insertWikiLink = (rawTitle: string) => {
        const context = linkInsertRef.current;
        if (!context) {
            setLinkPickerOpen(false);
            return;
        }

        const title = rawTitle.trim();
        if (!title) {
            setLinkPickerOpen(false);
            return;
        }

        const block = blocks[context.blockIndex] ?? '';
        const tail = block.slice(context.start);
        // Si venimos de escribir `[[`, reemplaza el parcial.
        const cleanedTail = tail.startsWith('[[')
            ? tail.replace(/^\[\[[^\]\n]*$/, '')
            : tail;

        const insertion = `[[${title}]]`;
        const next = block.slice(0, context.start) + insertion + cleanedTail;
        setBlocks((prev) =>
            prev.map((value, index) =>
                index === context.blockIndex ? next : value
            )
        );
        markDirty();
        linkInsertRef.current = null;
        setLinkPickerOpen(false);

        const cursor = context.start + insertion.length;
        setActiveBlock(context.blockIndex);
        setBlockSelection({ start: cursor, end: cursor });
        setTimeout(
            () => inputsRef.current[context.blockIndex]?.focus(),
            0
        );
    };

    const createAndInsertLink = async (rawTitle: string) => {
        const clean = rawTitle.trim();
        if (!clean) return;

        const { note: created, error } = await createNote({ title: clean });
        if (error || !created) {
            notify('error', error ?? 'No se pudo crear la nota.');
            return;
        }

        insertWikiLink(created.title);
    };

    /**
     * Rellena la nota **solo si está nueva y vacía**. Nunca sobrescribe una
     * nota existente ni una que ya tenga contenido.
     */
    const applyTutorial = () => {
        if (!canFillTutorial) {
            notify(
                'error',
                'El tutorial solo está disponible en una nota nueva y vacía.'
            );
            return;
        }

        const parsed = parseBlocks(TUTORIAL_NOTE_CONTENT);
        setTitle(TUTORIAL_NOTE_TITLE);
        setBlocks(parsed);
        setActiveBlock(0);
        setBlockSelection({ start: 0, end: 0 });
        markDirty();
        notify('info', 'Tutorial cargado. Edítalo o guárdalo como nota.');
    };

    const updateBlock = (index: number, text: string) => {
        setBlocks((prev) => prev.map((block, i) => (i === index ? text : block)));
        markDirty();
    };

    /** Cambia solo la primera línea del fence y conserva el código intacto. */
    const applyCodeLanguage = (language: string) => {
        const block = blocks[activeBlock] ?? '';
        const info = fenceInfo(block);
        if (!info) return;

        const lines = block.split('\n');
        const firstLine = lines[0] ?? '';
        lines[0] = firstLine.replace(
            /^(\s*(?:`{3,}|~{3,}))[^\n]*/,
            `$1${language}`
        );

        const next = lines.join('\n');
        setBlocks((prev) =>
            prev.map((value, index) => (index === activeBlock ? next : value))
        );
        markDirty();
        requestAnimationFrame(() => inputsRef.current[activeBlock]?.focus());
    };

    /**
     * Añade un párrafo editable justo debajo. Si ya hay uno vacío se reutiliza
     * para no acumular bloques al pulsar el botón varias veces.
     */
    const addBlockAfter = (index: number) => {
        const nextIndex = index + 1;
        if ((blocks[nextIndex] ?? '') !== '') {
            setBlocks((prev) => {
                const next = [...prev];
                next.splice(index + 1, 0, '');
                return next;
            });
            markDirty();
        }
        focusBlock(nextIndex, 0);
    };

    const insertImageBlock = (targetBlock: number, url: string, alt: string) => {
        const block = imageMarkdown(alt, url);

        setBlocks((prev) => {
            const at = Math.min(
                Math.max(targetBlock, 0),
                Math.max(prev.length - 1, 0)
            );
            const next = [...prev];
            if (!(next[at] ?? '').trim()) next[at] = block;
            else next.splice(at + 1, 0, block);
            return next;
        });
        markDirty();
        pendingRevealRef.current = targetBlock;
    };

    /**
     * Elige una imagen de la galería, valida tipo/tamaño y la sube al backend.
     * La imagen se inserta como un bloque Markdown propio.
     */
    const pickAndUploadImage = async () => {
        if (imageBusyRef.current) return;
        imageBusyRef.current = true;
        const targetBlock = activeBlock;

        try {
            const permission =
                await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (!permission.granted) {
                Alert.alert(
                    'Permiso de fotos',
                    'Malet necesita acceso a tus fotos para insertar imágenes en la nota. Puedes concederlo desde los ajustes del sistema.'
                );
                return;
            }

            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ['images'],
                allowsMultipleSelection: false,
                quality: 0.9,
                exif: false,
            });
            if (result.canceled || !result.assets?.length) return;

            const asset = result.assets[0];
            const extension = imageExtension(asset.uri);
            const mimeType = (
                asset.mimeType ??
                IMAGE_MIME_BY_EXT[extension] ??
                'image/jpeg'
            ).toLowerCase();

            if (!ALLOWED_IMAGE_MIME.has(mimeType)) {
                notify(
                    'error',
                    'Usa una imagen JPG, PNG, WEBP o GIF. El backend la convertirá a JPEG.'
                );
                return;
            }

            let size = asset.fileSize ?? 0;
            if (!size) {
                try {
                    size = new File(asset.uri).size ?? 0;
                } catch {
                    size = 0;
                }
            }
            if (size > MAX_IMAGE_BYTES) {
                notify('error', 'La imagen no puede superar 5 MB.');
                return;
            }

            const rawName = asset.fileName?.trim();
            const name =
                rawName && /\.[a-z0-9]+$/i.test(rawName)
                    ? rawName
                    : fallbackImageName(extension);

            setImageUploading(true);
            const { response, error } = await notesService.uploadNoteImage({
                uri: asset.uri,
                name,
                type: mimeType,
                file: asset.file,
            });
            if (error || !response?.url) {
                notify('error', error ?? 'No se pudo subir la imagen.');
                return;
            }

            const alt = rawName
                ? rawName.replace(/\.[a-z0-9]+$/i, '')
                : 'Imagen';
            insertImageBlock(targetBlock, response.url, alt);
            notify('success', 'Imagen insertada.');
        } catch {
            notify('error', 'No se pudo subir la imagen.');
        } finally {
            setImageUploading(false);
            imageBusyRef.current = false;
        }
    };

    const copyPublicLink = async (ref: string) => {
        try {
            await Clipboard.setStringAsync(publicNoteUrl(ref));
            notify('success', 'Enlace público copiado.');
        } catch {
            notify('error', 'No se pudo copiar el enlace.');
        }
    };

    /**
     * Copia `/n/:slug` (o `/n/:id` si la nota aún no tiene slug); si la nota
     * es privada primero ofrece publicarla, igual que el flujo de la web.
     */
    const handleCopyPublicLink = () => {
        if (!note) return;
        if (isPublic) {
            void copyPublicLink(noteRef(note));
            return;
        }

        Alert.alert(
            'Publicar y copiar',
            'El enlace público solo funciona con la nota publicada. ¿Quieres publicarla y copiar el enlace?'.concat(
                showAuthor ? ' Se mostrará tu perfil de autor.' : ''
            ),
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: 'Publicar y copiar',
                    onPress: () => {
                        void (async () => {
                            setVisibilityStatus('saving');
                            const { note: updated, error } = await updateNote(
                                note.id,
                                { is_public: true }
                            );
                            setVisibilityStatus('idle');
                            if (error) {
                                notify('error', error);
                                return;
                            }

                            setIsPublic(true);
                            desiredPublicRef.current = true;
                            savedPublicRef.current = true;
                            setNoteVisibility(note.id, true);
                            if (updated) {
                                setNote((prev) =>
                                    prev ? { ...prev, ...updated } : prev
                                );
                            }
                            await copyPublicLink(
                                updated ? noteRef(updated) : noteRef(note)
                            );
                        })();
                    },
                },
            ]
        );
    };

    const handleBlockChange = (index: number, text: string) => {
        const current = blocks[index] ?? '';

        // Código/tabla: los saltos de línea forman parte del mismo bloque.
        if (isMultilineBlock(current)) {
            updateBlock(index, text);
            return;
        }

        // Al cambiar de línea, el bloque anterior se renderiza y nace uno nuevo.
        if (text.includes('\n')) {
            const [first, ...rest] = text.split('\n');
            // Continúa listas y checklists automáticamente, como Notion.
            const listPrefix =
                first.match(/^(\s*(?:[-*+]|\d+\.)\s+(?:\[[ xX]\]\s+)?)/)?.[1] ?? '';
            const newBlock = `${listPrefix}${rest[0] ?? ''}`;
            setBlocks((prev) => {
                const next = [...prev];
                next.splice(index, 1, first, newBlock, ...rest.slice(1));
                return next;
            });
            markDirty();
            setActiveBlock(index + 1);
            setBlockSelection({
                start: listPrefix.length,
                end: listPrefix.length,
            });
            focusBlock(index + 1, listPrefix.length);
            return;
        }

        updateBlock(index, text);

        // Al escribir exactamente `[[`, abre el buscador de notas. Si el
        // usuario cierra el picker, no se vuelve a abrir hasta otro `[[`.
        if (text.endsWith('[[')) {
            linkInsertRef.current = {
                blockIndex: index,
                start: text.length - 2,
            };
            setLinkQuery('');
            setLinkPickerOpen(true);
        }
    };

    const mergeWithPrevious = (index: number) => {
        if (index <= 0 || (blocks[index] ?? '') !== '') return;
        const previousLength = (blocks[index - 1] ?? '').length;
        setBlocks((prev) => {
            const next = [...prev];
            next.splice(index, 1);
            return next;
        });
        markDirty();
        setActiveBlock(index - 1);
        setBlockSelection({ start: previousLength, end: previousLength });
        setTimeout(() => inputsRef.current[index - 1]?.focus(), 0);
    };

    const replaceActiveBlock = (
        next: string,
        nextSelection?: { start: number; end: number }
    ) => {
        setBlocks((prev) => prev.map((block, i) => (i === activeBlock ? next : block)));
        markDirty();
        if (nextSelection) setBlockSelection(nextSelection);
        requestAnimationFrame(() => inputsRef.current[activeBlock]?.focus());
    };

    const wrapSelection = (before: string, after: string) => {
        const current = blocks[activeBlock] ?? '';
        const { start, end } = blockSelection;
        const selected = current.slice(start, end);
        const next = current.slice(0, start) + before + selected + after + current.slice(end);
        const cursor = start + before.length;
        replaceActiveBlock(next, { start: cursor, end: cursor + selected.length });
    };

    const togglePrefix = (prefix: string, heading = false) => {
        const current = blocks[activeBlock] ?? '';
        const existing = heading ? current.match(/^#{1,6}\s+/) : null;

        if (existing && existing[0] === prefix) {
            const existingLength = existing[0].length;
            replaceActiveBlock(current.slice(existingLength), {
                start: 0,
                end: Math.max(0, blockSelection.end - existingLength),
            });
            return;
        }
        if (!existing && current.startsWith(prefix)) {
            replaceActiveBlock(current.slice(prefix.length), {
                start: Math.max(0, blockSelection.start - prefix.length),
                end: Math.max(0, blockSelection.end - prefix.length),
            });
            return;
        }

        const existingLength = existing ? existing[0].length : 0;
        const base = existing ? current.slice(existingLength) : current;
        replaceActiveBlock(prefix + base, {
            start: blockSelection.start + prefix.length - existingLength,
            end: blockSelection.end + prefix.length - existingLength,
        });
    };

    /** Alterna una lista numerada sin importar el número con el que empiece. */
    const toggleOrderedList = () => {
        const current = blocks[activeBlock] ?? '';
        const existing = current.match(/^(\s*)\d+\.\s+/);
        if (!existing) {
            togglePrefix('1. ');
            return;
        }

        const existingLength = existing[0].length;
        replaceActiveBlock(current.slice(existingLength), {
            start: Math.max(0, blockSelection.start - existingLength),
            end: Math.max(0, blockSelection.end - existingLength),
        });
    };

    const applyFormat = (action: MarkdownAction) => {
        const current = blocks[activeBlock] ?? '';

        switch (action) {
            case 'bold':
                return wrapSelection('**', '**');
            case 'italic':
                return wrapSelection('_', '_');
            case 'strike':
                return wrapSelection('~~', '~~');
            case 'inlinecode':
                return wrapSelection('`', '`');
            case 'h1':
                return togglePrefix('# ', true);
            case 'h2':
                return togglePrefix('## ', true);
            case 'h3':
                return togglePrefix('### ', true);
            case 'bullet':
                return togglePrefix('- ');
            case 'ordered':
                return toggleOrderedList();
            case 'check':
                return togglePrefix('- [ ] ');
            case 'quote':
                return togglePrefix('> ');
            case 'link': {
                const { start, end } = blockSelection;
                const label = current.slice(start, end) || 'texto';
                const insert = `[${label}](https://)`;
                const urlOffset = insert.indexOf('https://');
                const next = current.slice(0, start) + insert + current.slice(end);
                return replaceActiveBlock(next, {
                    start: start + urlOffset,
                    end: start + urlOffset + 8,
                });
            }
            case 'wikilink':
                openLinkPicker('');
                return;
            case 'codeblock': {
                if (isFence(current)) {
                    const next = current
                        .replace(/^\s*(?:`{3,}|~{3,})[^\n]*\n?/, '')
                        .replace(/\n?\s*(?:`{3,}|~{3,})\s*$/, '');
                    return replaceActiveBlock(next, { start: 0, end: 0 });
                }

                // Bloque vacío: se convierte en un fence vacío con el cursor
                // dentro. Con texto, se inserta el fence debajo para no perder
                // lo escrito.
                if (!current.trim()) {
                    return replaceActiveBlock('```\n\n```', {
                        start: 4,
                        end: 4,
                    });
                }

                const nextIndex = activeBlock + 1;
                const reuseNext = (blocks[nextIndex] ?? null) === '';
                setBlocks((prev) => {
                    const next = [...prev];
                    if (reuseNext) next[nextIndex] = '```\n\n```';
                    else next.splice(nextIndex, 0, '```\n\n```');
                    return next;
                });
                markDirty();
                focusBlock(nextIndex, 4);
                return;
            }
            case 'image':
                void pickAndUploadImage();
                return;
            case 'divider': {
                const nextActive = activeBlock + 2;
                setBlocks((prev) => {
                    const next = [...prev];
                    next.splice(activeBlock + 1, 0, '---', '');
                    return next;
                });
                markDirty();
                setActiveBlock(nextActive);
                setBlockSelection({ start: 0, end: 0 });
                focusBlock(nextActive, 0);
                return;
            }
            default:
                return;
        }
    };

    const headerSubtitle =
        mode === 'edit'
            ? saving
                ? 'Guardando…'
                : dirty
                  ? 'Sin guardar'
                  : savedAt
                    ? 'Guardado'
                    : undefined
            : note
              ? `${formatNoteDate(note.updated_at)} · ${noteWordCount(content)} palabras`
              : undefined;

    const headerRight =
        mode === 'edit' ? (
            <View style={styles.editHeaderActions}>
                <TouchableOpacity
                    style={styles.tutorialAction}
                    onPress={toggleVisibility}
                    activeOpacity={0.6}
                    accessibilityLabel={
                        isPublic
                            ? 'Nota pública, tocar para hacerla privada'
                            : 'Nota privada, tocar para hacerla pública'
                    }
                >
                    {isPublic ? (
                        <Globe size={18} color="#2f8f5b" />
                    ) : (
                        <Lock size={18} color="#555" />
                    )}
                </TouchableOpacity>
                <TouchableOpacity
                    style={[
                        styles.tutorialAction,
                        !isPublic && styles.authorActionDisabled,
                    ]}
                    onPress={() => void toggleShowAuthor()}
                    disabled={!isPublic}
                    activeOpacity={0.6}
                    accessibilityLabel={
                        !isPublic
                            ? 'Haz la nota pública para mostrar tu perfil'
                            : showAuthor
                              ? 'Ocultar perfil del autor'
                              : 'Mostrar perfil del autor'
                    }
                >
                    {showAuthor ? (
                        <UserCheck
                            size={18}
                            color={isPublic ? '#2f8f5b' : '#b5b5b5'}
                        />
                    ) : (
                        <UserRound
                            size={18}
                            color={isPublic ? '#555' : '#b5b5b5'}
                        />
                    )}
                </TouchableOpacity>
                {canFillTutorial && (
                    <TouchableOpacity
                        style={styles.tutorialAction}
                        onPress={applyTutorial}
                        activeOpacity={0.6}
                        accessibilityLabel="Rellenar con el tutorial"
                    >
                        <BookOpen size={18} color="#555" />
                    </TouchableOpacity>
                )}
                <TouchableOpacity
                    style={[styles.saveButton, saving && styles.saveButtonDisabled]}
                    onPress={saveNow}
                    disabled={saving}
                    activeOpacity={0.6}
                    accessibilityLabel="Guardar nota"
                >
                    <Check size={20} color="#111" />
                </TouchableOpacity>
            </View>
        ) : (
            <View style={styles.actions}>
                <TouchableOpacity
                    style={styles.actionBtn}
                    onPress={toggleVisibility}
                    disabled={visibilityStatus === 'saving'}
                    activeOpacity={0.6}
                    accessibilityLabel={
                        visibilityStatus === 'saving'
                            ? 'Guardando visibilidad'
                            : isPublic
                              ? 'Nota pública, tocar para hacerla privada'
                              : 'Nota privada, tocar para hacerla pública'
                    }
                >
                    {visibilityStatus !== 'idle' ? (
                        <ActivityIndicator
                            size={18}
                            color={isPublic ? '#2f8f5b' : '#555'}
                        />
                    ) : isPublic ? (
                        <Globe size={18} color="#2f8f5b" />
                    ) : (
                        <Lock size={18} color="#555" />
                    )}
                </TouchableOpacity>
                <TouchableOpacity style={styles.actionBtn} onPress={togglePin}>
                    <Pin
                        size={18}
                        color={pinned ? '#b45309' : '#555'}
                        fill={pinned ? '#b45309' : 'transparent'}
                    />
                </TouchableOpacity>
                <TouchableOpacity style={styles.actionBtn} onPress={() => startEditing(blocks.length - 1)}>
                    <Pencil size={18} color="#555" />
                </TouchableOpacity>
                <TouchableOpacity style={styles.actionBtn} onPress={confirmDelete}>
                    <Trash2 size={18} color="#dc2626" />
                </TouchableOpacity>
            </View>
        );

    if (loading) {
        return (
            <LayoutAuthenticated>
                <View style={styles.container}>
                    <NotesHeader title="Nota" subtitle="Cargando…" />
                    <SkeletonShimmer>
                        <View style={styles.skeleton}>
                            <SkeletonBlock w="72%" h={30} />
                            <SkeletonBlock w="45%" h={12} />
                            <SkeletonBlock w="100%" h={14} />
                            <SkeletonBlock w="96%" h={14} />
                            <SkeletonBlock w="88%" h={14} />
                        </View>
                    </SkeletonShimmer>
                </View>
            </LayoutAuthenticated>
        );
    }

    return (
        <LayoutAuthenticated>
            <KeyboardAvoidingView
                style={styles.container}
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
            >
                <NotesHeader
                    title={mode === 'edit' ? (note ? 'Editar nota' : 'Nueva nota') : noteTitle({ title })}
                    subtitle={headerSubtitle}
                    right={headerRight}
                />

                {mode === 'view' && note ? (
                    <ScrollView
                        style={styles.scroll}
                        contentContainerStyle={styles.viewContent}
                        showsVerticalScrollIndicator={false}
                    >
                        <TextMalet style={styles.noteTitle}>{noteTitle({ title })}</TextMalet>
                        <TextMalet style={styles.meta}>
                            {formatNoteDate(note.updated_at)} · {noteWordCount(content)}{' '}
                            palabras
                        </TextMalet>
                        <View style={styles.pillRow}>
                            <TouchableOpacity
                                style={[
                                    styles.visibilityPill,
                                    isPublic &&
                                        styles.visibilityPillPublic,
                                ]}
                                onPress={toggleVisibility}
                                disabled={visibilityStatus === 'saving'}
                                activeOpacity={0.75}
                                accessibilityLabel={
                                    visibilityStatus === 'saving'
                                        ? 'Guardando visibilidad'
                                        : isPublic
                                          ? 'Nota pública, tocar para hacerla privada'
                                          : 'Nota privada, tocar para hacerla pública'
                                }
                            >
                                {visibilityStatus !== 'idle' ? (
                                    <ActivityIndicator
                                        size={13}
                                        color={
                                            isPublic ? '#2f8f5b' : '#6b6b6b'
                                        }
                                    />
                                ) : isPublic ? (
                                    <Globe size={13} color="#2f8f5b" />
                                ) : (
                                    <Lock size={13} color="#6b6b6b" />
                                )}
                                <TextMalet
                                    style={[
                                        styles.visibilityPillText,
                                        isPublic &&
                                            styles.visibilityPillTextPublic,
                                    ]}
                                >
                                    {visibilityStatus === 'pending'
                                        ? isPublic
                                            ? 'Guardando pública…'
                                            : 'Guardando privada…'
                                        : visibilityStatus === 'saving'
                                          ? 'Guardando…'
                                          : isPublic
                                            ? 'Pública · visible en la web'
                                            : 'Privada · solo tú puedes verla'}
                                </TextMalet>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={styles.visibilityPill}
                                onPress={() => setShareOpen(true)}
                                activeOpacity={0.75}
                                accessibilityLabel="Compartir nota"
                            >
                                <Share2 size={13} color="#6b6b6b" />
                                <TextMalet style={styles.visibilityPillText}>
                                    Compartir
                                </TextMalet>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={styles.visibilityPill}
                                onPress={handleCopyPublicLink}
                                activeOpacity={0.75}
                                accessibilityLabel={
                                    isPublic
                                        ? 'Copiar enlace público'
                                        : 'Publicar y copiar enlace'
                                }
                            >
                                <Copy size={13} color="#6b6b6b" />
                                <TextMalet style={styles.visibilityPillText}>
                                    {isPublic
                                        ? 'Copiar enlace'
                                        : 'Publicar y copiar'}
                                </TextMalet>
                            </TouchableOpacity>

                            {isPublic ? (
                                <TouchableOpacity
                                    style={[
                                        styles.visibilityPill,
                                        showAuthor &&
                                            styles.authorPillOn,
                                    ]}
                                    onPress={() => void toggleShowAuthor()}
                                    disabled={authorStatus === 'saving'}
                                    activeOpacity={0.75}
                                    accessibilityLabel={
                                        showAuthor
                                            ? 'Ocultar perfil del autor'
                                            : 'Mostrar perfil del autor'
                                    }
                                >
                                    {authorStatus === 'saving' ? (
                                        <ActivityIndicator
                                            size={13}
                                            color="#2f8f5b"
                                        />
                                    ) : showAuthor ? (
                                        <UserCheck
                                            size={13}
                                            color="#2f8f5b"
                                        />
                                    ) : (
                                        <UserRound
                                            size={13}
                                            color="#6b6b6b"
                                        />
                                    )}
                                    <TextMalet
                                        style={[
                                            styles.visibilityPillText,
                                            showAuthor &&
                                                styles.visibilityPillTextPublic,
                                        ]}
                                    >
                                        {showAuthor
                                            ? 'Autor visible'
                                            : 'Autor oculto'}
                                    </TextMalet>
                                </TouchableOpacity>
                            ) : null}
                        </View>

                        {isPublic && note ? (
                            <View style={styles.analyticsRow}>
                                <NoteAnalyticsButton
                                    noteId={note.id}
                                    isPublic
                                    label="Analítica"
                                    style={styles.analyticsButton}
                                />
                            </View>
                        ) : null}

                        <View style={styles.rule} />

                        {content.trim() ? (
                            <MarkdownView
                                content={content}
                                linkMap={linkMap}
                                onOpenNote={openLinkedNote}
                                onCreateNote={createLinkedNote}
                            />
                        ) : (
                            <TextMalet style={styles.emptyNote}>
                                Esta nota está vacía. Toca el lápiz para empezar a escribir.
                            </TextMalet>
                        )}

                        {note.links.length > 0 && (
                            <View style={styles.section}>
                                <TextMalet style={styles.sectionTitle}>
                                    Enlaces
                                </TextMalet>
                                <View style={styles.chips}>
                                    {note.links.map((link) => {
                                        const resolved = !!link.target_note_id;
                                        return (
                                            <TouchableOpacity
                                                key={`${link.raw_title}-${link.alias ?? ''}`}
                                                style={[
                                                    styles.chip,
                                                    !resolved && styles.chipPending,
                                                ]}
                                                onPress={() => {
                                                    if (link.target_note_id) {
                                                        openLinkedNote(
                                                            link.target_note_id
                                                        );
                                                    } else {
                                                        createLinkedNote(
                                                            link.raw_title
                                                        );
                                                    }
                                                }}
                                                activeOpacity={0.75}
                                            >
                                                <TextMalet
                                                    style={[
                                                        styles.chipText,
                                                        !resolved &&
                                                            styles.chipTextPending,
                                                    ]}
                                                >
                                                    {link.alias || link.raw_title}
                                                </TextMalet>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>
                            </View>
                        )}

                        {note.backlinks.length > 0 && (
                            <View style={styles.section}>
                                <TextMalet style={styles.sectionTitle}>
                                    Mencionada en
                                </TextMalet>
                                {note.backlinks
                                    .slice(0, backlinksLimit)
                                    .map((backlink) => (
                                        <TouchableOpacity
                                            key={backlink.id}
                                            style={styles.backlinkRow}
                                            onPress={() =>
                                                openLinkedNote(noteRef(backlink))
                                            }
                                            activeOpacity={0.75}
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
                                                {backlink.excerpt ||
                                                    'Sin contenido'}
                                            </TextMalet>
                                        </TouchableOpacity>
                                    ))}
                                {note.backlinks.length > backlinksLimit && (
                                    <TouchableOpacity
                                        style={styles.moreBacklinks}
                                        onPress={() =>
                                            setBacklinksPage({
                                                noteId: id,
                                                limit: Math.min(
                                                    backlinksLimit + 10,
                                                    note.backlinks.length
                                                ),
                                            })
                                        }
                                        activeOpacity={0.7}
                                    >
                                        <TextMalet
                                            style={styles.moreBacklinksText}
                                        >
                                            Ver{' '}
                                            {Math.min(
                                                10,
                                                note.backlinks.length -
                                                    backlinksLimit
                                            )}{' '}
                                            más · quedan{' '}
                                            {note.backlinks.length -
                                                backlinksLimit}
                                        </TextMalet>
                                    </TouchableOpacity>
                                )}
                            </View>
                        )}

                        {graphNodes.length > 0 && (
                            <View style={styles.section}>
                                <TextMalet style={styles.sectionTitle}>
                                    Mapa local
                                </TextMalet>
                                <LocalGraph
                                    nodes={graphNodes}
                                    onOpen={openLinkedNote}
                                />
                            </View>
                        )}

                        <Button
                            text="Editar nota"
                            onPress={() => startEditing(blocks.length - 1)}
                            style={styles.editButton}
                        />
                    </ScrollView>
                ) : (
                    <ScrollView
                        ref={scrollRef}
                        style={styles.scroll}
                        contentContainerStyle={styles.editContent}
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                    >
                        <TextInput
                            style={styles.titleInput}
                            value={title}
                            onChangeText={(text) => {
                                setTitle(text);
                                markDirty();
                            }}
                            placeholder="Sin título"
                            placeholderTextColor="#c4c4c4"
                            autoFocus={!id}
                            maxLength={255}
                            selectionColor="#2383e2"
                            onSubmitEditing={() => startEditing(0)}
                            returnKeyType="next"
                            blurOnSubmit={false}
                        />

                        {blocks.map((block, index) => {
                            // Solo cambia el número pintado; el Markdown guardado
                            // conserva el prefijo original.
                            const visualBlock = orderedListNumbers[index]
                                ? block.replace(
                                      ORDERED_ITEM,
                                      `$1${orderedListNumbers[index]}. `
                                  )
                                : block;

                            return (
                                <View
                                    key={`block-${index}`}
                                    onLayout={(event) =>
                                        registerBlockLayout(index, event)
                                    }
                                >
                                    {index === activeBlock ? (
                                        <TextInput
                                            ref={(ref) => {
                                                inputsRef.current[index] = ref;
                                            }}
                                            style={[
                                                styles.blockInput,
                                                isMultilineBlock(block) &&
                                                    styles.multilineInput,
                                            ]}
                                            value={block}
                                            onChangeText={(text) =>
                                                handleBlockChange(index, text)
                                            }
                                            multiline
                                            scrollEnabled={false}
                                            textAlignVertical="top"
                                            selection={blockSelection}
                                            onSelectionChange={(event) =>
                                                setBlockSelection(
                                                    event.nativeEvent.selection
                                                )
                                            }
                                            onKeyPress={(event) => {
                                                if (
                                                    event.nativeEvent.key ===
                                                        'Backspace' &&
                                                    block === ''
                                                ) {
                                                    mergeWithPrevious(index);
                                                }
                                            }}
                                            placeholder={
                                                blocks.length === 1 && !title
                                                    ? 'Escribe algo…'
                                                    : ''
                                            }
                                            placeholderTextColor="#b0b0b0"
                                            maxLength={100000}
                                            selectionColor="#2383e2"
                                        />
                                    ) : (
                                        <TouchableOpacity
                                            activeOpacity={0.75}
                                            onPress={() => startEditing(index)}
                                        >
                                            {visualBlock.trim() ? (
                                                <MarkdownView
                                                    content={visualBlock}
                                                    linkMap={linkMap}
                                                    onOpenNote={openLinkedNote}
                                                    onCreateNote={
                                                        createLinkedNote
                                                    }
                                                />
                                            ) : (
                                                <View
                                                    style={styles.emptyBlock}
                                                />
                                            )}
                                        </TouchableOpacity>
                                    )}
                                </View>
                            );
                        })}
                    </ScrollView>
                )}

                {mode === 'edit' && (
                    <View
                        style={[
                            styles.bottomBar,
                            {
                                // Con el teclado abierto no hace falta el inset;
                                // cerrado, respeta la barra de navegación del sistema.
                                paddingBottom: keyboardVisible
                                    ? Platform.OS === 'ios'
                                        ? 8
                                        : 6
                                    : Platform.OS === 'android'
                                      ? Math.max(insets.bottom, 6)
                                      : 8,
                            },
                        ]}
                    >
                        {activeFence ? (
                            <View style={styles.codeTools}>
                                <View style={styles.codeToolsHeader}>
                                    <TextMalet style={styles.codeToolsLabel}>
                                        Lenguaje del código
                                    </TextMalet>
                                    <TouchableOpacity
                                        style={styles.addBlockButton}
                                        onPress={() =>
                                            addBlockAfter(activeBlock)
                                        }
                                        activeOpacity={0.6}
                                        accessibilityLabel="Añadir bloque debajo del código"
                                    >
                                        <Plus size={13} color="#333333" />
                                        <TextMalet
                                            style={styles.addBlockText}
                                        >
                                            Añadir bloque
                                        </TextMalet>
                                    </TouchableOpacity>
                                </View>
                                <CodeLanguagePicker
                                    value={activeFence.language}
                                    onChange={applyCodeLanguage}
                                />
                            </View>
                        ) : null}

                        {imageUploading ? (
                            <View style={styles.uploadRow}>
                                <ActivityIndicator size={12} color="#555555" />
                                <TextMalet style={styles.uploadText}>
                                    Subiendo imagen…
                                </TextMalet>
                            </View>
                        ) : null}

                        <MarkdownToolbar onAction={applyFormat} />
                    </View>
                )}
            </KeyboardAvoidingView>

            {linkPickerOpen && (
                <NoteLinkPickerModal
                    visible
                    initialQuery={linkQuery}
                    excludeId={noteId}
                    onClose={() => setLinkPickerOpen(false)}
                    onSelect={(target) => insertWikiLink(target.title)}
                    onCreate={(title) => void createAndInsertLink(title)}
                />
            )}

            {shareOpen && note && (
                <ShareNoteModal
                    visible
                    noteId={note.id}
                    noteTitleValue={noteTitle({ title })}
                    onClose={() => setShareOpen(false)}
                />
            )}
        </LayoutAuthenticated>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: 'white',
        paddingHorizontal: 5,
    },
    actions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    actionBtn: {
        padding: 8,
    },
    saveButton: {
        padding: 8,
        marginRight: 2,
    },
    editHeaderActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 2,
    },
    tutorialAction: {
        padding: 8,
    },
    saveButtonDisabled: {
        opacity: 0.35,
    },
    scroll: {
        flex: 1,
    },
    bottomBar: {
        borderTopWidth: 1,
        borderTopColor: '#f0f0ef',
        backgroundColor: '#fff',
        paddingTop: 5,
        paddingBottom: Platform.OS === 'ios' ? 8 : 6,
        paddingHorizontal: 2,
    },
    codeTools: {
        paddingHorizontal: 2,
        paddingBottom: 8,
        marginBottom: 6,
        gap: 6,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0ef',
    },
    codeToolsHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    codeToolsLabel: {
        fontSize: 11,
        fontWeight: '700',
        color: 'rgba(0,0,0,0.45)',
        textTransform: 'uppercase',
        letterSpacing: 0.6,
    },
    addBlockButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 10,
        backgroundColor: '#f4f4f3',
    },
    addBlockText: {
        fontSize: 11,
        fontWeight: '600',
        color: '#333333',
    },
    uploadRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingBottom: 6,
        paddingHorizontal: 2,
    },
    uploadText: {
        fontSize: 11.5,
        color: '#666666',
    },
    analyticsRow: {
        marginTop: 8,
        alignItems: 'flex-start',
    },
    analyticsButton: {
        alignSelf: 'flex-start',
    },
    viewContent: {
        paddingBottom: 48,
        paddingTop: 10,
    },
    noteTitle: {
        fontSize: 28,
        lineHeight: 35,
        fontWeight: '700',
        color: '#1f1f1f',
        letterSpacing: -0.6,
    },
    meta: {
        fontSize: 11.5,
        color: '#9a9a9a',
        marginTop: 6,
    },
    pillRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 6,
        marginTop: 8,
    },
    visibilityPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 9,
        paddingVertical: 5,
        borderRadius: 12,
        backgroundColor: '#f4f4f3',
    },
    visibilityPillPublic: {
        backgroundColor: '#eef7f1',
    },
    authorPillOn: {
        backgroundColor: '#eef7f1',
    },
    authorActionDisabled: {
        opacity: 0.45,
    },
    visibilityPillText: {
        fontSize: 11.5,
        fontWeight: '600',
        color: '#6b6b6b',
    },
    visibilityPillTextPublic: {
        color: '#2f8f5b',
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
    editButton: {
        marginTop: 28,
        alignSelf: 'flex-start',
    },
    section: {
        marginTop: 24,
        gap: 8,
    },
    sectionTitle: {
        fontSize: 11.5,
        fontWeight: '700',
        color: 'rgba(0,0,0,0.45)',
        textTransform: 'uppercase',
        letterSpacing: 0.7,
    },
    chips: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6,
    },
    chip: {
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 14,
        backgroundColor: '#f7f6f3',
        borderWidth: 1,
        borderColor: '#e9e9e7',
    },
    chipPending: {
        borderStyle: 'dashed',
        borderColor: '#cfcfcf',
        backgroundColor: '#fafafa',
    },
    chipText: {
        fontSize: 12,
        fontWeight: '600',
        color: '#0b6e99',
    },
    chipTextPending: {
        color: '#8a8a8a',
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
    moreBacklinks: {
        alignSelf: 'flex-start',
        paddingVertical: 4,
    },
    moreBacklinksText: {
        fontSize: 12.5,
        fontWeight: '600',
        color: '#0b6e99',
    },
    backlinkExcerpt: {
        fontSize: 11.5,
        color: '#8a8a8a',
    },
    editContent: {
        paddingBottom: 24,
        paddingTop: 12,
    },
    titleInput: {
        fontSize: 28,
        lineHeight: 35,
        fontWeight: '700',
        color: '#1f1f1f',
        letterSpacing: -0.6,
        padding: 0,
        paddingTop: 4,
        marginBottom: 12,
    },
    blockInput: {
        minHeight: 24,
        fontSize: 15,
        lineHeight: 24,
        color: '#37352f',
        padding: 0,
        marginBottom: 10,
    },
    multilineInput: {
        fontFamily: MONO,
        fontSize: 13,
        lineHeight: 20,
        color: '#1f1f1f',
        backgroundColor: '#f7f6f3',
        borderRadius: 8,
        padding: 10,
    },
    emptyBlock: {
        height: 22,
    },
    skeleton: {
        gap: 12,
        paddingTop: 12,
    },
});
