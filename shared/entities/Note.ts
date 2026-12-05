import i18n from '@/shared/i18n';
import { formatDate } from '@/shared/i18n/format';

/** Resumen de nota para el listado (sin contenido completo). */
export interface NoteSummary {
  id: string;
  /** Identificador legible para URLs; puede faltar en notas antiguas. */
  slug?: string | null;
  title: string;
  excerpt: string;
  word_count: number;
  pinned: boolean;
  is_public: boolean;
  created_at: string;
  updated_at: string;
}

/** Nota completa (detalle y editor). */
export interface Note {
  id: string;
  /** Identificador legible para URLs; puede faltar en notas antiguas. */
  slug?: string | null;
  user_id?: string;
  title: string;
  content: string;
  pinned: boolean;
  is_public: boolean;
  /** Solo aplica a notas públicas: muestra el perfil del autor. */
  show_author?: boolean;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

/** Body de POST /notes y PUT /notes/:id. */
export interface NoteInput {
  title?: string;
  content?: string;
  pinned?: boolean;
  is_public?: boolean;
  show_author?: boolean;
}

/** Respuesta del listado cursor-based. */
export interface NotesListResponse {
  data: NoteSummary[];
  nextCursor: string | null;
}

/** Tipo de compartición privada: enlace opaco o usuario concreto. */
export type NoteShareKind = 'link' | 'user';

/** Datos públicos mínimos de una cuenta (sin email). */
export interface NoteShareTarget {
  id: string;
  username: string;
  name: string;
  avatar_url?: string | null;
  verified?: boolean;
}

/** Compartición activa o revocada de una nota (nunca incluye el token). */
export interface NoteShare {
  id: string;
  kind: NoteShareKind;
  label: string | null;
  expiresAt: string | null;
  createdAt: string;
  revokedAt: string | null;
  sharedWith: NoteShareTarget | null;
}

/** Respuesta de creación: el token en claro solo llega una vez. */
export interface CreatedNoteShare extends NoteShare {
  token: string | null;
}

/** Body de POST /notes/:id/shares. */
export interface NoteShareInput {
  kind: NoteShareKind;
  expiresInMinutes?: number | null;
  label?: string | null;
  userId?: string | null;
}

/** Resumen de una nota que otro usuario compartió conmigo. */
export interface SharedNoteSummary {
  id: string;
  /** Identificador legible para URLs; puede faltar en notas antiguas. */
  slug?: string | null;
  title: string;
  excerpt: string;
  word_count: number;
  created_at: string;
  updated_at: string;
  expires_at: string | null;
  owner: NoteShareTarget;
}

/** Autor del artículo privado (incluye su verificación real). */
export interface PrivateNoteAuthor extends NoteShareTarget {
  verification_type?: {
    id: string;
    type: string;
    icon_url: string;
  } | null;
}

/** Enlace saliente del artículo privado (solo notas públicas). */
export interface PrivateNoteLink {
  raw_title: string;
  alias: string | null;
  target_note_id: string;
  normalized_title: string;
}

/** Backlink del artículo privado (sin extracto). */
export interface PrivateNoteBacklink {
  id: string;
  title: string;
  updated_at: string | null;
}

/** Vista de lectura de una nota privada compartida (dueño o invitado). */
export interface PrivateNoteDetail {
  id: string;
  /** Identificador legible para URLs; puede faltar en notas antiguas. */
  slug?: string | null;
  title: string;
  content: string;
  excerpt: string;
  created_at: string;
  updated_at: string;
  word_count: number;
  author: PrivateNoteAuthor | null;
  links: PrivateNoteLink[];
  linkMap: Record<string, string>;
  backlinks: PrivateNoteBacklink[];
  share: { kind: NoteShareKind; expiresAt: string | null } | null;
}

/** Enlace saliente guardado por el backend. */
export interface NoteLink {
    source_note_id: string;
    target_note_id: string | null;
    raw_title: string;
    alias: string | null;
}

/** Detalle de nota con enlaces salientes y backlinks. */
export interface NoteDetail extends Note {
    links: NoteLink[];
    backlinks: NoteSummary[];
}

/** Resultado liviano para el picker de `[[`. */
export interface NoteLinkTarget {
    id: string;
    title: string;
}

/** Nodo del mapa de conocimiento. */
export interface NoteGraphNode {
    id: string;
    title: string;
    pinned: boolean;
    is_public: boolean;
}

/** Arista entre dos notas. */
export interface NoteGraphEdge {
    source: string;
    target: string;
}

/** Grafo completo del usuario. */
export interface NoteGraph {
    nodes: NoteGraphNode[];
    edges: NoteGraphEdge[];
    truncated: boolean;
}

/** Título visible: una nota sin título se muestra como "Sin título". */
export const noteTitle = (note: { title?: string | null }): string =>
  note.title?.trim() || i18n.t('notes:labels.untitled');

/**
 * Referencia para abrir una nota: slug legible si existe; si no, UUID.
 * Las mutaciones siempre deben usar `note.id`.
 */
export const noteRef = (note: { id: string; slug?: string | null }): string =>
  note.slug || note.id;

/** Fecha corta y humana para la lista/detalle. */
export const formatNoteDate = (iso?: string | null): string => {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  if (sameDay) {
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    return i18n.t('notes:labels.todayAt', { time: `${hh}:${mm}` });
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) {
    return i18n.t('common:dates.yesterday');
  }

  return formatDate(date, {
    day: '2-digit',
    month: 'short',
    ...(date.getFullYear() !== now.getFullYear()
      ? { year: 'numeric' as const }
      : {}),
  });
};

/** Conteo aproximado de palabras (sin bloques de código ni marcas). */
export const noteWordCount = (content: string): number => {
  const text = content
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/[#>*_~[\]()!-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return 0;
  return text.split(' ').filter(Boolean).length;
};
