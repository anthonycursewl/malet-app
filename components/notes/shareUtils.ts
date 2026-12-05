import { NoteShare } from '@/shared/entities/Note';
import i18n from '@/shared/i18n';
import { formatNoteDate } from '@/shared/i18n/format';

/** Una compartición sigue activa si no fue revocada ni expiró. */
export const isShareActive = (share: NoteShare): boolean => {
    if (share.revokedAt) return false;
    if (!share.expiresAt) return true;
    const date = new Date(share.expiresAt);
    return Number.isNaN(date.getTime()) || date.getTime() > Date.now();
};

/** Texto humano de una fecha de caducidad: "Expira 3 dic". */
export const expiryLabel = (expiresAt: string | null): string => {
    if (!expiresAt) return i18n.t('notes:expiry.noExpiration');
    const date = new Date(expiresAt);
    if (Number.isNaN(date.getTime())) return i18n.t('notes:expiry.noExpiration');
    if (date.getTime() <= Date.now()) return i18n.t('notes:expiry.expired');
    return i18n.t('notes:expiry.expires', { date: formatNoteDate(expiresAt) });
};

/** Texto humano de caducidad de una compartición. */
export const shareExpiryLabel = (share: NoteShare): string =>
    expiryLabel(share.expiresAt);

/** Caducidad de una nota recibida desde `shared-with-me`. */
export const sharedNoteExpiryLabel = (expiresAt: string | null): string => {
    if (!expiresAt) return i18n.t('notes:expiry.noExpiration');
    const date = new Date(expiresAt);
    if (Number.isNaN(date.getTime())) return i18n.t('notes:expiry.noExpiration');
    if (date.getTime() <= Date.now()) return i18n.t('notes:expiry.accessExpired');
    return i18n.t('notes:expiry.accessUntil', {
        date: formatNoteDate(expiresAt),
    });
};
