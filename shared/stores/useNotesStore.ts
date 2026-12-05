import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { Note, NoteDetail, NoteInput, NoteSummary } from '../entities/Note';
import { notesService } from '../services/notes/notes.service';
import { sessionEpoch } from '../session/epoch';
import { useAuthStore } from './useAuthStore';

interface NotesPagination {
  cursor: string | null;
  take: number;
  isEnd: boolean;
}

// Página inicial más liviana: el feed carga el resto al hacer scroll.
const freshPagination = (take = 12): NotesPagination => ({
  cursor: null,
  take,
  isEnd: false,
});

/** Descarta respuestas viejas cuando cambia la búsqueda. */
let notesRequestSeq = 0;

interface SearchCacheEntry {
  data: NoteSummary[];
  nextCursor: string | null;
  timestamp: number;
}

/**
 * Caché en memoria de la **primera página** por búsqueda. Evita repetir la
 * petición al alternar entre búsquedas dentro de la misma sesión. No usa Redis:
 * es un dato personal y la fuente de verdad sigue siendo PostgreSQL.
 */
const SEARCH_CACHE_TTL_MS = 30_000;
const SEARCH_CACHE_MAX = 20;
const searchCache = new Map<string, SearchCacheEntry>();

/**
 * Primera página persistida por usuario. Permite pintar el feed al instante
 * tras cerrar/abrir la app mientras la red refresca en segundo plano.
 * Solo se guarda la búsqueda vacía; las búsquedas usan la caché en memoria.
 */
const NOTES_PERSISTED_CACHE_TTL_MS = 15 * 60_000;
const NOTES_FRESH_MS = 10_000;

/** El backend acepta como máximo 100 IDs por petición masiva. */
const NOTES_BULK_BATCH = 100;

/** Deduplica y parte los IDs en lotes de 100 para `bulk-delete` / `bulk-restore`. */
const chunkNoteIds = (ids: string[]): string[][] => {
  const unique = Array.from(
    new Set(ids.filter((id) => typeof id === 'string' && id.trim().length > 0))
  );
  const batches: string[][] = [];
  for (let i = 0; i < unique.length; i += NOTES_BULK_BATCH) {
    batches.push(unique.slice(i, i + NOTES_BULK_BATCH));
  }
  return batches;
};

interface PersistedNotesPage {
  data: NoteSummary[];
  nextCursor: string | null;
  savedAt: number;
}

const persistedNotesKey = (userId: string) => `@malet_notes_first_page_${userId}`;

const readPersistedNotes = async (
  userId: string,
): Promise<PersistedNotesPage | null> => {
  if (!userId) return null;
  try {
    const raw = await AsyncStorage.getItem(persistedNotesKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedNotesPage;
    if (
      !Array.isArray(parsed?.data) ||
      typeof parsed.savedAt !== 'number' ||
      Date.now() - parsed.savedAt > NOTES_PERSISTED_CACHE_TTL_MS
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
};

const writePersistedNotes = (
  userId: string,
  data: NoteSummary[],
  nextCursor: string | null,
): void => {
  if (!userId) return;
  const payload: PersistedNotesPage = { data, nextCursor, savedAt: Date.now() };
  void AsyncStorage.setItem(persistedNotesKey(userId), JSON.stringify(payload)).catch(
    () => undefined,
  );
};

const searchCacheKey = (search: string): string => {
  const userId = useAuthStore.getState().user?.id ?? 'anon';
  return `${userId}:${search.trim().toLowerCase()}`;
};

const readSearchCache = (search: string): SearchCacheEntry | null => {
  const key = searchCacheKey(search);
  const entry = searchCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > SEARCH_CACHE_TTL_MS) {
    searchCache.delete(key);
    return null;
  }
  // LRU: la entrada usada pasa al final.
  searchCache.delete(key);
  searchCache.set(key, entry);
  return entry;
};

const writeSearchCache = (
  search: string,
  data: NoteSummary[],
  nextCursor: string | null
): void => {
  const key = searchCacheKey(search);
  if (searchCache.size >= SEARCH_CACHE_MAX) {
    const oldest = searchCache.keys().next().value;
    if (oldest) searchCache.delete(oldest);
  }
  searchCache.set(key, { data, nextCursor, timestamp: Date.now() });
};

/** Cualquier cambio en notas invalida las búsquedas cacheadas. */
const invalidateNotesCache = (): void => {
  searchCache.clear();
};

interface NotesStore {
  notes: NoteSummary[];
  notesLoading: boolean;
  /** Ya se intentó cargar al menos una página (evita el flash de "vacío"). */
  notesLoaded: boolean;
  /** Carga de una página siguiente (no es refresh ni carga inicial). */
  notesLoadingMore: boolean;
  notesPagination: NotesPagination;
  search: string;
  notesError: string | null;
  /** Última carga exitosa (para no repetirla al volver a enfocar). */
  notesLastFetchedAt: number;
  /** Dueño del feed actual; evita reutilizar datos al cambiar de cuenta. */
  notesOwnerId: string | null;

  loadNotes: (opts?: { refresh?: boolean; useCache?: boolean }) => Promise<void>;
  refreshNotes: () => Promise<void>;
  setSearch: (search: string) => Promise<void>;
  clearNotesError: () => void;

  fetchNote: (id: string) => Promise<{ note: NoteDetail | null; error: string | null }>;
  createNote: (body: NoteInput) => Promise<{ note: Note | null; error: string | null }>;
  updateNote: (
    id: string,
    body: NoteInput
  ) => Promise<{ note: Note | null; error: string | null }>;
  togglePin: (note: NoteSummary) => Promise<string | null>;
  /** Actualización optimista del feed al cambiar visibilidad. */
  setNoteVisibility: (id: string, is_public: boolean) => void;
  deleteNote: (id: string) => Promise<string | null>;
  restoreNote: (id: string) => Promise<string | null>;
  hardDeleteNote: (id: string) => Promise<string | null>;
  /** Borrado lógico masivo en lotes de 100, con actualización optimista del feed. */
  bulkDeleteNotes: (
    ids: string[]
  ) => Promise<{ deleted: number; error: string | null }>;
  /** Restaura varias notas de la papelera y refresca el feed. */
  bulkRestoreNotes: (
    ids: string[]
  ) => Promise<{ restored: number; error: string | null }>;
}

export const useNotesStore = create<NotesStore>((set, get) => ({
  notes: [],
  notesLoading: false,
  notesLoaded: false,
  notesLoadingMore: false,
  notesPagination: freshPagination(),
  search: '',
  notesError: null,
  notesLastFetchedAt: 0,
  notesOwnerId: null,

  loadNotes: async (opts) => {
    const refresh = opts?.refresh ?? false;
    const useCache = opts?.useCache !== false;
    let state = get();
    const requestEpoch = sessionEpoch.current();
    const requestUserId = useAuthStore.getState().user?.id ?? '';

    // Si cambió la cuenta, no reutilices el feed ni la caché de frescura del
    // usuario anterior.
    if (state.notesOwnerId !== null && state.notesOwnerId !== requestUserId) {
      set({
        notes: [],
        notesLoaded: false,
        notesLoading: false,
        notesLoadingMore: false,
        notesPagination: freshPagination(),
        notesLastFetchedAt: 0,
        notesOwnerId: requestUserId,
      });
      state = get();
    }

    const isPagination = !refresh && state.notes.length > 0;

    // Evita solapar la carga inicial/refresh con otra paginación. Un refresh
    // sí puede reemplazar una petición en curso (el seq descarta la vieja).
    if (state.notesLoading && !refresh) return;
    if (isPagination && state.notesLoadingMore) return;
    if (!refresh && state.notesPagination.isEnd) return;

    // Volver a enfocar la pantalla no debe repetir una carga recién hecha.
    // El pull-to-refresh explícito pasa `useCache: false`.
    if (
      refresh &&
      useCache &&
      state.notesLoaded &&
      state.notes.length > 0 &&
      state.notesLastFetchedAt > 0 &&
      Date.now() - state.notesLastFetchedAt < NOTES_FRESH_MS
    ) {
      return;
    }

    const requestId = ++notesRequestSeq;
    const search = state.search.trim();

    // Primera página desde caché (al volver a la lista o repetir una búsqueda).
    if (refresh && useCache) {
      const cached = readSearchCache(search);
      if (cached) {
        set({
          notes: cached.data,
          notesPagination: {
            ...state.notesPagination,
            cursor: cached.nextCursor,
            isEnd: cached.nextCursor === null || cached.data.length === 0,
          },
          notesLoading: false,
          notesLoaded: true,
          notesLoadingMore: false,
          notesError: null,
          notesLastFetchedAt: cached.timestamp,
          notesOwnerId: requestUserId,
        });
        return;
      }
    }

    // Arranque en frío: pinta la última primera página persistida mientras
    // la red refresca en segundo plano.
    let hasCachedPage = false;
    if (
      refresh &&
      useCache &&
      !search &&
      !state.notesLoaded &&
      state.notes.length === 0 &&
      !!requestUserId
    ) {
      const persisted = await readPersistedNotes(requestUserId);
      if (requestId !== notesRequestSeq) return;
      if (
        persisted &&
        requestEpoch === sessionEpoch.current() &&
        requestUserId === (useAuthStore.getState().user?.id ?? '')
      ) {
        hasCachedPage = true;
        set({
          notes: persisted.data,
          notesPagination: {
            ...state.notesPagination,
            cursor: persisted.nextCursor,
            isEnd: persisted.nextCursor === null || persisted.data.length === 0,
          },
          notesLoading: false,
          notesLoaded: true,
          notesLoadingMore: false,
          notesError: null,
          notesLastFetchedAt: persisted.savedAt,
          notesOwnerId: requestUserId,
        });
      }
    }

    set(
      isPagination
        ? { notesLoadingMore: true }
        : { notesLoading: !hasCachedPage, notesLoadingMore: false }
    );

    try {
      const cursor = refresh ? null : state.notesPagination.cursor;
      const { error, response } = await notesService.getNotes({
        search: search || undefined,
        take: state.notesPagination.take,
        cursor,
      });
      if (error) throw new Error(error);
      if (requestId !== notesRequestSeq) return;
      if (
        requestEpoch !== sessionEpoch.current() ||
        requestUserId !== (useAuthStore.getState().user?.id ?? '')
      ) {
        return;
      }

      const data = response?.data ?? [];
      const nextCursor = response?.nextCursor ?? null;
      if (refresh) {
        writeSearchCache(search, data, nextCursor);
        if (!search) writePersistedNotes(requestUserId, data, nextCursor);
      }

      set((s) => ({
        notes: refresh
          ? data
          : [...s.notes, ...data.filter((d) => !s.notes.some((x) => x.id === d.id))],
        notesPagination: {
          ...s.notesPagination,
          cursor: nextCursor,
          isEnd: nextCursor === null || data.length === 0,
        },
        notesLoading: false,
        notesLoaded: true,
        notesLoadingMore: false,
        notesError: null,
        notesLastFetchedAt: Date.now(),
        notesOwnerId: requestUserId,
      }));
    } catch (e: any) {
      if (requestId !== notesRequestSeq) return;
      if (
        requestEpoch !== sessionEpoch.current() ||
        requestUserId !== (useAuthStore.getState().user?.id ?? '')
      ) {
        return;
      }
      set((s) => ({
        notesLoading: false,
        notesLoaded: true,
        notesLoadingMore: false,
        notesPagination: { ...s.notesPagination },
        // Si había caché, el refresh falló en silencio: el usuario conserva
        // el feed y no ve un error por una recarga en segundo plano.
        notesError: hasCachedPage
          ? null
          : e?.message ?? 'Error al cargar las notas',
      }));
    }
  },

  clearNotesError: () => set({ notesError: null }),

  refreshNotes: async () => {
    await get().loadNotes({ refresh: true });
  },

  setSearch: async (search) => {
    set({
      search,
      notesLoadingMore: false,
      // Fuerza la carga de la nueva búsqueda aunque el feed anterior acabe de
      // cargarse (la comprobación de frescura es por lista actual).
      notesLastFetchedAt: 0,
      notesPagination: { ...get().notesPagination, cursor: null, isEnd: false },
    });
    await get().loadNotes({ refresh: true });
  },

  fetchNote: async (id) => {
    try {
      const { error, response } = await notesService.getNote(id);
      if (error || !response) {
        return { note: null, error: error ?? 'Nota no encontrada.' };
      }
      return { note: response, error: null };
    } catch (e: any) {
      return { note: null, error: e?.message ?? 'Nota no encontrada.' };
    }
  },

  createNote: async (body) => {
    try {
      const { error, response } = await notesService.createNote(body);
      if (error || !response) {
        return { note: null, error: error ?? 'Error al crear la nota' };
      }
      invalidateNotesCache();
      await get().refreshNotes();
      return { note: response, error: null };
    } catch (e: any) {
      return { note: null, error: e?.message ?? 'Error al crear la nota' };
    }
  },

  updateNote: async (id, body) => {
    try {
      const { error, response } = await notesService.updateNote(id, body);
      if (error || !response) {
        return { note: null, error: error ?? 'Error al guardar la nota' };
      }
      invalidateNotesCache();
      // Mantiene el listado coherente sin recargarlo en cada autosave.
      set((s) => ({
        notes: s.notes.map((n) =>
          n.id === id
            ? {
                  ...n,
                  slug: response.slug,
                  title: response.title,
                  pinned: response.pinned,
                  is_public: response.is_public,
                  updated_at: response.updated_at,
              }
            : n
        ),
      }));
      return { note: response, error: null };
    } catch (e: any) {
      return { note: null, error: e?.message ?? 'Error al guardar la nota' };
    }
  },

  togglePin: async (note) => {
    const next = !note.pinned;
    set((s) => ({
      notes: s.notes.map((n) => (n.id === note.id ? { ...n, pinned: next } : n)),
    }));

    try {
      const { error } = await notesService.updateNote(note.id, { pinned: next });
      if (error) {
        set((s) => ({
          notes: s.notes.map((n) =>
            n.id === note.id ? { ...n, pinned: note.pinned } : n
          ),
        }));
        return error;
      }
      // Reordena (fijadas primero) sin esperar a volver a la pantalla.
      invalidateNotesCache();
      await get().refreshNotes();
      return null;
    } catch (e: any) {
      set((s) => ({
        notes: s.notes.map((n) =>
          n.id === note.id ? { ...n, pinned: note.pinned } : n
        ),
      }));
      return e?.message ?? 'Error al fijar la nota';
    }
  },

  setNoteVisibility: (id, is_public) => {
    set((s) => ({
      notes: s.notes.map((n) =>
        n.id === id ? { ...n, is_public } : n
      ),
    }));
  },

  deleteNote: async (id) => {
    const previous = get().notes;
    set((s) => ({ notes: s.notes.filter((n) => n.id !== id) }));
    try {
      const { error } = await notesService.deleteNote(id);
      if (error) {
        set({ notes: previous });
        return error;
      }
      invalidateNotesCache();
      return null;
    } catch (e: any) {
      set({ notes: previous });
      return e?.message ?? 'Error al eliminar la nota';
    }
  },

  restoreNote: async (id) => {
    try {
      const { error } = await notesService.restoreNote(id);
      if (error) return error;
      invalidateNotesCache();
      await get().refreshNotes();
      return null;
    } catch (e: any) {
      return e?.message ?? 'Error al restaurar la nota';
    }
  },

  hardDeleteNote: async (id) => {
    try {
      const { error } = await notesService.hardDeleteNote(id);
      if (error) return error;
      invalidateNotesCache();
      await get().refreshNotes();
      return null;
    } catch (e: any) {
      return e?.message ?? 'Error al eliminar la nota';
    }
  },

  bulkDeleteNotes: async (ids) => {
    const batches = chunkNoteIds(ids);
    if (batches.length === 0) return { deleted: 0, error: null };

    const previousNotes = get().notes;
    const previousPagination = get().notesPagination;
    const idSet = new Set(batches.flat());

    // Optimista: las notas salen del feed antes de esperar a la red.
    set((s) => ({ notes: s.notes.filter((n) => !idSet.has(n.id)) }));

    let deleted = 0;
    let error: string | null = null;

    try {
      // No se corta en el primer fallo: el resto de lotes aún puede borrarse.
      for (const batch of batches) {
        const { error: batchError, response } =
          await notesService.bulkDeleteNotes(batch);
        if (batchError) {
          error = error ?? batchError;
          continue;
        }
        deleted +=
          typeof response?.deleted === 'number'
            ? response.deleted
            : batch.length;
      }
    } catch (e: any) {
      error = error ?? e?.message ?? 'Error al eliminar las notas';
    }

    if (deleted === 0 && error) {
      // Nada llegó a borrarse: restaura el feed que había.
      set({ notes: previousNotes, notesPagination: previousPagination });
      return { deleted: 0, error };
    }

    invalidateNotesCache();
    // Mantén fresca la primera página persistida tras el borrado optimista.
    const state = get();
    const ownerId =
      state.notesOwnerId ?? useAuthStore.getState().user?.id ?? '';
    if (ownerId && !state.search.trim()) {
      writePersistedNotes(ownerId, state.notes, state.notesPagination.cursor);
    }
    // `useCache: false` fuerza red: el refresh de frescura no debe devolver la
    // página vieja con las notas ya borradas.
    await get().loadNotes({ refresh: true, useCache: false });
    return { deleted, error };
  },

  bulkRestoreNotes: async (ids) => {
    const batches = chunkNoteIds(ids);
    if (batches.length === 0) return { restored: 0, error: null };

    let restored = 0;
    let error: string | null = null;

    try {
      for (const batch of batches) {
        const { error: batchError, response } =
          await notesService.bulkRestoreNotes(batch);
        if (batchError) {
          error = error ?? batchError;
          continue;
        }
        restored +=
          typeof response?.restored === 'number'
            ? response.restored
            : batch.length;
      }
    } catch (e: any) {
      error = error ?? e?.message ?? 'Error al restaurar las notas';
    }

    if (restored > 0 || !error) {
      invalidateNotesCache();
      // Al deshacer hay que volver a pedir la página: no hay copia optimista.
      await get().loadNotes({ refresh: true, useCache: false });
    }
    return { restored, error };
  },
}));

/** Al cambiar de usuario no debe quedar ninguna nota de la sesión anterior. */
useAuthStore.subscribe((state, previous) => {
  if (state.user?.id === previous.user?.id) return;

  notesRequestSeq += 1;
  searchCache.clear();
  useNotesStore.setState({
    notes: [],
    notesLoading: false,
    notesLoaded: false,
    notesLoadingMore: false,
    notesPagination: freshPagination(),
    search: '',
    notesError: null,
  });
});
