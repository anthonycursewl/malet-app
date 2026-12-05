/**
 * Modelo de la nota pública (`GET /public/notes/:ref`).
 *
 * Es un contrato separado de `Note.ts` a propósito: el endpoint público no
 * expone datos privados (cuenta, email, permisos) y puede omitir el autor
 * cuando la nota tiene `show_author: false`. No reutiliza tipos autenticados
 * para que un cambio en la vista privada no filtre campos públicos.
 */

/** Autor tal como lo publica el backend (sin email ni datos de cuenta). */
export interface PublicNoteAuthor {
  id: string;
  username: string;
  name: string;
  avatar_url?: string | null;
  verified?: boolean;
  /** El endpoint público puede omitirlo; se respeta si algún día llega. */
  verification_type?: {
    id: string;
    type: string;
    icon_url: string;
  } | null;
}

/** Nota que menciona a la pública desde `[[...]]` (sin contenido). */
export interface PublicNoteBacklink {
  id: string;
  /** Identificador legible para abrir la nota mencionada. */
  slug?: string | null;
  title: string;
  updated_at?: string | null;
}

/** Respuesta pública de una nota publicada y no archivada. */
export interface PublicNote {
  id: string;
  /** Slug canónico para URLs; puede faltar en respuestas antiguas. */
  slug?: string | null;
  title: string;
  content: string;
  excerpt?: string;
  pinned?: boolean;
  is_public?: boolean;
  created_at?: string | null;
  updated_at?: string | null;
  /** `false` cuando el autor decidió no aparecer en la nota pública. */
  show_author?: boolean;
  /** `null` si el autor no permite mostrarse en la nota pública. */
  author: PublicNoteAuthor | null;
  word_count?: number;
  /** Título normalizado de `[[...]]` → id de la nota destino pública. */
  linkMap?: Record<string, string>;
  backlinks?: PublicNoteBacklink[];
}
