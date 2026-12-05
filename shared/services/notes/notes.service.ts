import { MALET_API_URL, MALET_WEB_URL } from '../../config/malet.config';
import {
  CreatedNoteShare,
  Note,
  NoteDetail,
  NoteGraph,
  NoteInput,
  NoteLinkTarget,
  NoteShare,
  NoteShareInput,
  NoteShareTarget,
  NotesListResponse,
  PrivateNoteDetail,
  SharedNoteSummary,
} from '../../entities/Note';
import { PublicNote } from '../../entities/PublicNote';
import { secureFetch } from '../../http/secureFetch';

const NOTES = `${MALET_API_URL}/notes`;
const PRIVATE_NOTES = `${MALET_API_URL}/private/notes`;
const PUBLIC_NOTES = `${MALET_API_URL}/public/notes`;

interface NotesQuery {
  search?: string;
  take?: number;
  cursor?: string | null;
}

/** Respuesta de `POST /notes/images`. */
export interface NoteImageUpload {
  url: string;
  mime_type: string;
}

/** Resultado de una operación masiva sobre notas (`bulk-*`). */
export interface NotesBulkDeleteResult {
  requested: number;
  deleted: number;
}

/** Resultado de restaurar varias notas desde la papelera. */
export interface NotesBulkRestoreResult {
  requested: number;
  restored: number;
}

/** Archivo local (o web) listo para enviar como multipart. */
export interface NoteImageFile {
  uri: string;
  name: string;
  type: string;
  /** En web, el `File` real del picker (en RN basta con `uri/name/type`). */
  file?: Blob;
}

function qs(params: NotesQuery): string {
  const search = new URLSearchParams();
  if (params.search) search.append('search', params.search);
  if (params.take) search.append('take', String(params.take));
  if (params.cursor) search.append('cursor', params.cursor);
  const str = search.toString();
  return str ? `?${str}` : '';
}

export const notesService = {
  /** Lista liviana: extracto, sin contenido completo. */
  getNotes: (query?: NotesQuery) =>
    secureFetch<NotesListResponse>({
      url: `${NOTES}${qs(query ?? {})}`,
      method: 'GET',
    }),

  /** Papelera: solo notas eliminadas, misma paginación keyset que el feed. */
  getTrashNotes: (query?: NotesQuery) =>
    secureFetch<NotesListResponse>({
      url: `${NOTES}/trash${qs(query ?? {})}`,
      method: 'GET',
    }),

  /** Acepta el UUID o el slug legible de la nota. */
  getNote: (ref: string) =>
    secureFetch<NoteDetail>({ url: `${NOTES}/${ref}`, method: 'GET' }),

  /** Destinos livianos para el autocompletado de `[[`. */
  getLinkTargets: (query?: {
    search?: string;
    take?: number;
    exclude_id?: string;
  }) => {
    const search = new URLSearchParams();
    if (query?.search) search.append('search', query.search);
    if (query?.take) search.append('take', String(query.take));
    if (query?.exclude_id) search.append('exclude_id', query.exclude_id);
    const qs = search.toString();
    return secureFetch<{ data: NoteLinkTarget[] }>({
      url: `${NOTES}/link-targets${qs ? `?${qs}` : ''}`,
      method: 'GET',
    });
  },

  /** Mapa de conocimiento: nodos y aristas. */
  getGraph: () =>
    secureFetch<NoteGraph>({
      url: `${NOTES}/graph`,
      method: 'GET',
    }),

  createNote: (body: NoteInput) =>
    secureFetch<Note>({ url: NOTES, method: 'POST', body }),

  updateNote: (id: string, body: NoteInput) =>
    secureFetch<Note>({ url: `${NOTES}/${id}`, method: 'PUT', body }),

  /**
   * Sube una imagen para insertarla en una nota. El backend valida el tamaño
   * (5 MB), reencoda a JPEG y devuelve la URL pública definitiva.
   */
  uploadNoteImage: (file: NoteImageFile) => {
    const body = new FormData();
    // React Native acepta `{ uri, name, type }`; el DOM usa un Blob/File.
    body.append('file', (file.file ?? file) as unknown as Blob);

    return secureFetch<NoteImageUpload>({
      url: `${NOTES}/images`,
      method: 'POST',
      body,
      // Una subida puede tardar más que una petición normal.
      config: { timeout: 60000 },
    });
  },

  deleteNote: (id: string) =>
    secureFetch<Note>({ url: `${NOTES}/${id}`, method: 'DELETE' }),

  restoreNote: (id: string) =>
    secureFetch<Note>({ url: `${NOTES}/${id}/restore`, method: 'PUT' }),

  hardDeleteNote: (id: string) =>
    secureFetch<{ success: boolean }>({
      url: `${NOTES}/${id}/hard`,
      method: 'DELETE',
    }),

  /**
   * Borrado lógico masivo (papelera). El backend acepta entre 1 y 100 IDs;
   * el store es quien parte listas más grandes en lotes.
   */
  bulkDeleteNotes: (ids: string[]) =>
    secureFetch<NotesBulkDeleteResult>({
      url: `${NOTES}/bulk-delete`,
      method: 'POST',
      body: { ids },
    }),

  /** Restaura desde la papelera varias notas a la vez (1..100 IDs). */
  bulkRestoreNotes: (ids: string[]) =>
    secureFetch<NotesBulkRestoreResult>({
      url: `${NOTES}/bulk-restore`,
      method: 'POST',
      body: { ids },
    }),

  /** Usuarios a los que se puede compartir (búsqueda por nombre/@usuario). */
  getShareTargets: (q: string) =>
    secureFetch<{ data: NoteShareTarget[] }>({
      url: `${NOTES}/share-targets?q=${encodeURIComponent(q.trim())}`,
      method: 'GET',
    }),

  /** Notas que otros usuarios compartieron conmigo. */
  getSharedWithMe: () =>
    secureFetch<{ data: SharedNoteSummary[] }>({
      url: `${NOTES}/shared-with-me`,
      method: 'GET',
    }),

  /** Crea un enlace (token solo una vez) o comparte con un usuario. */
  createShare: (noteId: string, body: NoteShareInput) =>
    secureFetch<CreatedNoteShare>({
      url: `${NOTES}/${encodeURIComponent(noteId)}/shares`,
      method: 'POST',
      body,
    }),

  /** Comparticiones de la nota (solo su dueño). */
  getShares: (noteId: string) =>
    secureFetch<{ data: NoteShare[] }>({
      url: `${NOTES}/${encodeURIComponent(noteId)}/shares`,
      method: 'GET',
    }),

  revokeShare: (noteId: string, shareId: string) =>
    secureFetch<{ success: boolean }>({
      url: `${NOTES}/${encodeURIComponent(noteId)}/shares/${encodeURIComponent(shareId)}`,
      method: 'DELETE',
    }),

  /** Artículo privado visible para el dueño o un usuario invitado (UUID o slug). */
  getPrivateNoteById: (ref: string) =>
    secureFetch<PrivateNoteDetail>({
      url: `${PRIVATE_NOTES}/by-id/${encodeURIComponent(ref)}`,
      method: 'GET',
    }),

  /** Artículo privado por enlace opaco (público, sin JWT). */
  getPrivateNoteByToken: (token: string) =>
    secureFetch<PrivateNoteDetail>({
      url: `${PRIVATE_NOTES}/${encodeURIComponent(token)}`,
      method: 'GET',
    }),

  /**
   * Nota pública por slug/UUID (`/n/:ref`). El backend responde 404 tanto si
   * no existe como si dejó de ser pública: no hay que distinguirlas. Solo
   * lectura, sin tracking ni Turnstile.
   */
  getPublicNote: (ref: string) =>
    secureFetch<PublicNote>({
      url: `${PUBLIC_NOTES}/${encodeURIComponent(ref)}`,
      method: 'GET',
    }),
};

/** URL web que abre un enlace privado; el token viaja en el path. */
export const privateNoteUrl = (token: string): string =>
  `${MALET_WEB_URL}/p/${encodeURIComponent(token)}`;
