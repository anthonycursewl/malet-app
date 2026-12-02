import { formatNoteDate, NoteShare } from '@/shared/entities/Note';

/** Una compartición sigue activa si no fue revocada ni expiró. */
export const isShareActive = (share: NoteShare): boolean => {
    if (share.revokedAt) return false;
    if (!share.expiresAt) return true;
    const date = new Date(share.expiresAt);
    return Number.isNaN(date.getTime()) || date.getTime() > Date.now();
};

/** Texto humano de una fecha de caducidad: "Expira 3 dic". */
export const expiryLabel = (expiresAt: string | null): string => {
    if (!expiresAt) return 'Sin expiración';
    const date = new Date(expiresAt);
    if (Number.isNaN(date.getTime())) return 'Sin expiración';
    if (date.getTime() <= Date.now()) return 'Expirado';
    return `Expira ${formatNoteDate(expiresAt)}`;
};

/** Texto humano de caducidad de una compartición. */
export const shareExpiryLabel = (share: NoteShare): string =>
    expiryLabel(share.expiresAt);

/** Caducidad de una nota recibida desde `shared-with-me`. */
export const sharedNoteExpiryLabel = (expiresAt: string | null): string => {
    if (!expiresAt) return 'Sin expiración';
    const date = new Date(expiresAt);
    if (Number.isNaN(date.getTime())) return 'Sin expiración';
    if (date.getTime() <= Date.now()) return 'Acceso expirado';
    return `Acceso hasta ${formatNoteDate(expiresAt)}`;
};
