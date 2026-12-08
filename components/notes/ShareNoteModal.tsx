import { appAlert } from '@/shared/services/alerts/appAlert';
import * as Clipboard from 'expo-clipboard';
import {
  Check,
  Clock,
  Copy,
  Link2,
  Search,
  Trash2,
  UserPlus,
  } from 'lucide-react-native';
import { useCallback,
  useEffect,
  useRef,
  useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
    ActivityIndicator,
  Image,
  ImageSourcePropType,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View
} from 'react-native';
import { InputField } from '@/components/AddWallet/InputField';
import Button from '@/components/Button/Button';
import TextMalet from '@/components/TextMalet/TextMalet';
import { notify } from '@/components/cuaderno/format';
import ModalOptions from '@/components/shared/ModalOptions';
import { NoteShare, NoteShareTarget } from '@/shared/entities/Note';
import {
    notesService,
    privateNoteUrl,
} from '@/shared/services/notes/notes.service';
import { isShareActive, shareExpiryLabel } from './shareUtils';

const PLACEHOLDER_AVATAR = require('@/assets/images/placeholders/placeholder_avatar.png');

const EXPIRY_OPTIONS = [
    { value: '15', labelKey: 'share.expiry15' },
    { value: '60', labelKey: 'share.expiry60' },
    { value: '1440', labelKey: 'share.expiry1440' },
    { value: '10080', labelKey: 'share.expiry10080' },
    { value: '43200', labelKey: 'share.expiry43200' },
    { value: 'never', labelKey: 'expiry.noExpiration' },
] as const;

type ExpiryValue = (typeof EXPIRY_OPTIONS)[number]['value'];

const expiryMinutes = (value: ExpiryValue): number | null =>
    value === 'never' ? null : Number(value);

const avatarSource = (target: NoteShareTarget | null | undefined) =>
    target?.avatar_url ? { uri: target.avatar_url } : PLACEHOLDER_AVATAR;

interface ShareNoteModalProps {
    noteId: string;
    noteTitleValue?: string;
    visible: boolean;
    onClose: () => void;
}

/** Compartir una nota privada: enlace temporal, usuarios y accesos activos. */
export default function ShareNoteModal({
    noteId,
    noteTitleValue,
    visible,
    onClose,
}: ShareNoteModalProps) {
    const { t } = useTranslation('notes');
    const [expiry, setExpiry] = useState<ExpiryValue>('1440');
    const [label, setLabel] = useState('');
    const [linkUrl, setLinkUrl] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);

    const [search, setSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [targets, setTargets] = useState<NoteShareTarget[]>([]);
    const [searching, setSearching] = useState(false);
    const [searchError, setSearchError] = useState<string | null>(null);

    const [shares, setShares] = useState<NoteShare[]>([]);
    const [loadingShares, setLoadingShares] = useState(false);
    const [sharesError, setSharesError] = useState<string | null>(null);
    const [creatingLink, setCreatingLink] = useState(false);
    const [busyUserId, setBusyUserId] = useState<string | null>(null);
    const [revokingId, setRevokingId] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const loadShares = useCallback(async () => {
        setLoadingShares(true);
        setSharesError(null);
        const { error: loadError, response } =
            await notesService.getShares(noteId);
        setLoadingShares(false);

        if (loadError) {
            setSharesError(loadError);
            return;
        }
        setShares(response?.data ?? []);
    }, [noteId]);

    // Al abrir, recarga los accesos activos. El token vive en el estado local,
    // así que se descarta al desmontar el modal (solo se muestra una vez).
    useEffect(() => {
        if (!visible) return;
        const timer = setTimeout(() => void loadShares(), 0);
        return () => clearTimeout(timer);
    }, [visible, loadShares]);

    // Debounce de búsqueda: mínimo 2 caracteres.
    useEffect(() => {
        const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
        return () => clearTimeout(timer);
    }, [search]);

    useEffect(() => {
        if (!visible) return;

        if (debouncedSearch.length < 2) return;

        let active = true;
        const timer = setTimeout(async () => {
            setSearching(true);
            setSearchError(null);

            const { error: searchFailure, response } =
                await notesService.getShareTargets(debouncedSearch);
            if (!active) return;

            setSearching(false);
            if (searchFailure) {
                setTargets([]);
                setSearchError(searchFailure);
                return;
            }
            setTargets(response?.data ?? []);
        }, 0);

        return () => {
            active = false;
            clearTimeout(timer);
        };
    }, [debouncedSearch, visible]);

    useEffect(() => {
        return () => {
            if (copiedTimer.current) clearTimeout(copiedTimer.current);
        };
    }, []);

    const copyLink = async (url: string) => {
        try {
            await Clipboard.setStringAsync(url);
            setCopied(true);
            if (copiedTimer.current) clearTimeout(copiedTimer.current);
            copiedTimer.current = setTimeout(() => setCopied(false), 1800);
        } catch {
            notify('error', t('labels.copyLinkError'));
        }
    };

    const createLink = async () => {
        if (creatingLink) return;
        setCreatingLink(true);
        setError(null);

        const { error: createError, response } = await notesService.createShare(
            noteId,
            {
                kind: 'link',
                expiresInMinutes: expiryMinutes(expiry),
                label: label.trim() || null,
            }
        );
        setCreatingLink(false);

        if (createError || !response) {
            setError(createError ?? t('share.createLinkError'));
            return;
        }

        setLabel('');
        await loadShares();

        if (!response.token) {
            setError(t('share.tokenMissing'));
            return;
        }
        const url = privateNoteUrl(response.token);
        setLinkUrl(url);
        await copyLink(url);
    };

    const shareWithUser = async (target: NoteShareTarget) => {
        if (busyUserId) return;
        setBusyUserId(target.id);
        setError(null);

        const { error: createError } = await notesService.createShare(noteId, {
            kind: 'user',
            userId: target.id,
            expiresInMinutes: expiryMinutes(expiry),
        });
        setBusyUserId(null);

        if (createError) {
            setError(createError);
            return;
        }

        setSearch('');
        setDebouncedSearch('');
        setTargets([]);
        notify(
            'success',
            t('share.sharedWith', {
                name: target.name || `@${target.username}`,
            })
        );
        await loadShares();
    };

    const revoke = async (share: NoteShare) => {
        setRevokingId(share.id);
        setError(null);

        const { error: revokeError } = await notesService.revokeShare(
            noteId,
            share.id
        );
        setRevokingId(null);

        if (revokeError) {
            setError(revokeError);
            return;
        }
        notify('success', t('share.revoked'));
        await loadShares();
    };

    const confirmRevoke = (share: NoteShare) => {
        const who =
            share.kind === 'link'
                ? share.label?.trim() || t('share.thisLink')
                : share.sharedWith?.name ||
                  `@${share.sharedWith?.username ?? t('common:states.userFallback')}`;
        appAlert.alert(
            t('share.revokeTitle'),
            t('share.revokeMessage', { who }),
            [
                { text: t('common:actions.cancel'), style: 'cancel' },
                {
                    text: t('share.revoke'),
                    style: 'destructive',
                    onPress: () => void revoke(share),
                },
            ]
        );
    };

    const activeShares = shares.filter(isShareActive);
    const linkShares = activeShares.filter((share) => share.kind === 'link');
    const userShares = activeShares.filter((share) => share.kind === 'user');
    const sharedUserIds = new Set(
        userShares
            .map((share) => share.sharedWith?.id)
            .filter((id): id is string => Boolean(id))
    );
    const canSearch = debouncedSearch.length >= 2;
    const displayTitle = noteTitleValue?.trim() || t('share.thisNote');

    return (
        <ModalOptions visible={visible} onClose={onClose} heightRatio={0.88}>
            <TextMalet style={styles.title}>{t('share.title')}</TextMalet>
            <TextMalet style={styles.subtitle}>
                {t('share.subtitle', { title: displayTitle })}
            </TextMalet>

            <ScrollView
                style={styles.scroll}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
            >
                <View style={styles.sectionHead}>
                    <Link2 size={15} color="#555" />
                    <TextMalet style={styles.sectionTitle}>
                        {t('share.privateLink')}
                    </TextMalet>
                </View>
                <TextMalet style={styles.hint}>
                    {t('share.privateLinkHint')}
                </TextMalet>

                <View style={styles.chips}>
                    {EXPIRY_OPTIONS.map((option) => {
                        const selected = expiry === option.value;
                        return (
                            <TouchableOpacity
                                key={option.value}
                                style={[
                                    styles.chip,
                                    selected && styles.chipSelected,
                                ]}
                                onPress={() => setExpiry(option.value)}
                                activeOpacity={0.75}
                                accessibilityRole="button"
                                accessibilityState={{ selected }}
                            >
                                <TextMalet
                                    style={[
                                        styles.chipText,
                                        selected && styles.chipTextSelected,
                                    ]}
                                >
                                    {t(option.labelKey)}
                                </TextMalet>
                            </TouchableOpacity>
                        );
                    })}
                </View>

                <View style={styles.labelField}>
                    <InputField
                        label={t('share.labelOptional')}
                        placeholder={t('share.labelPlaceholder')}
                        value={label}
                        onChangeText={(text) => setLabel(text.slice(0, 120))}
                    />
                </View>

                <Button
                    text={creatingLink ? t('share.creating') : t('share.createLink')}
                    onPress={() => void createLink()}
                    loading={creatingLink}
                    style={styles.primaryAction}
                />

                {linkUrl ? (
                    <View style={styles.linkResult}>
                        <TextMalet
                            style={styles.linkUrl}
                            numberOfLines={2}
                            selectable
                        >
                            {linkUrl}
                        </TextMalet>
                        <TouchableOpacity
                            style={styles.copyButton}
                            onPress={() => void copyLink(linkUrl)}
                            activeOpacity={0.7}
                            accessibilityLabel={t('share.copyLinkAccessibility')}
                        >
                            {copied ? (
                                <Check size={15} color="#2f8f5b" />
                            ) : (
                                <Copy size={15} color="#555" />
                            )}
                            <TextMalet
                                style={[
                                    styles.copyText,
                                    copied && styles.copyTextDone,
                                ]}
                            >
                                {copied
                                    ? t('common:actions.copied')
                                    : t('common:actions.copy')}
                            </TextMalet>
                        </TouchableOpacity>
                    </View>
                ) : null}

                {loadingShares ? (
                    <ActivityIndicator
                        size="small"
                        color="#999"
                        style={styles.loader}
                    />
                ) : sharesError ? (
                    <View style={styles.inlineError}>
                        <TextMalet style={styles.inlineErrorText}>
                            {sharesError}
                        </TextMalet>
                        <TouchableOpacity
                            onPress={() => void loadShares()}
                            activeOpacity={0.7}
                        >
                            <TextMalet style={styles.retry}>
                                {t('common:actions.retry')}
                            </TextMalet>
                        </TouchableOpacity>
                    </View>
                ) : (
                    <>
                        {linkShares.length > 0 ? (
                            <View style={styles.list}>
                                {linkShares.map((share) => (
                                    <ShareRow
                                        key={share.id}
                                        icon={<Link2 size={16} color="#555" />}
                                        name={
                                            share.label?.trim() ||
                                            t('share.privateLink')
                                        }
                                        meta={shareExpiryLabel(share)}
                                        revoking={revokingId === share.id}
                                        onRevoke={() => confirmRevoke(share)}
                                    />
                                ))}
                            </View>
                        ) : null}
                    </>
                )}

                <View style={styles.divider} />

                <View style={styles.sectionHead}>
                    <UserPlus size={15} color="#555" />
                    <TextMalet style={styles.sectionTitle}>
                        {t('share.specificUsers')}
                    </TextMalet>
                </View>
                <TextMalet style={styles.hint}>
                    {t('share.usersHint')}
                </TextMalet>

                <InputField
                    label={t('share.searchUserLabel')}
                    placeholder={t('share.searchUserPlaceholder')}
                    value={search}
                    onChangeText={setSearch}
                    icon={<Search size={16} color="#666" />}
                    autoCapitalize="none"
                />

                {search.trim().length > 0 && !canSearch ? (
                    <TextMalet style={styles.empty}>
                        {t('share.minChars')}
                    </TextMalet>
                ) : null}

                {canSearch ? (
                    searching ? (
                        <ActivityIndicator
                            size="small"
                            color="#999"
                            style={styles.loader}
                        />
                    ) : searchError ? (
                        <TextMalet style={styles.inlineErrorText}>
                            {searchError}
                        </TextMalet>
                    ) : targets.length === 0 ? (
                        <TextMalet style={styles.empty}>
                            {t('share.noUsers')}
                        </TextMalet>
                    ) : (
                        <View style={styles.list}>
                            {targets.map((target) => {
                                const already = sharedUserIds.has(target.id);
                                const busy = busyUserId === target.id;
                                return (
                                    <View key={target.id} style={styles.userRow}>
                                        <Image
                                            source={avatarSource(target)}
                                            style={styles.avatar}
                                        />
                                        <View style={styles.userIdentity}>
                                            <TextMalet
                                                style={styles.userName}
                                                numberOfLines={1}
                                            >
                                                {target.name ||
                                                    t('share.anonymous')}
                                            </TextMalet>
                                            <TextMalet
                                                style={styles.userHandle}
                                                numberOfLines={1}
                                            >
                                                @{target.username}
                                            </TextMalet>
                                        </View>
                                        <TouchableOpacity
                                            style={[
                                                styles.userAction,
                                                (already || busy) &&
                                                    styles.userActionDisabled,
                                            ]}
                                            onPress={() =>
                                                void shareWithUser(target)
                                            }
                                            disabled={already || busy}
                                            activeOpacity={0.7}
                                        >
                                            {already ? (
                                                <Check size={14} color="#2f8f5b" />
                                            ) : (
                                                <UserPlus
                                                    size={14}
                                                    color="#111"
                                                />
                                            )}
                                            <TextMalet
                                                style={[
                                                    styles.userActionText,
                                                    already &&
                                                        styles.userActionTextDone,
                                                ]}
                                            >
                                                {already
                                                    ? t('share.hasAccess')
                                                    : busy
                                                      ? t('share.sharing')
                                                      : t('share.share')}
                                            </TextMalet>
                                        </TouchableOpacity>
                                    </View>
                                );
                            })}
                        </View>
                    )
                ) : null}

                {userShares.length > 0 ? (
                    <View style={styles.list}>
                        {userShares.map((share) => (
                            <ShareRow
                                key={share.id}
                                avatar={avatarSource(share.sharedWith)}
                                name={
                                    share.sharedWith?.name ||
                                    t('common:states.userFallbackLong')
                                }
                                meta={`@${
                                    share.sharedWith?.username ??
                                    t('common:states.accountFallback')
                                } · ${shareExpiryLabel(share)}`}
                                revoking={revokingId === share.id}
                                onRevoke={() => confirmRevoke(share)}
                            />
                        ))}
                    </View>
                ) : null}

                {error ? (
                    <View style={styles.errorBox}>
                        <TextMalet style={styles.errorText}>{error}</TextMalet>
                    </View>
                ) : null}

                <TextMalet style={styles.footerHint}>
                    {t('share.footerHint')}
                </TextMalet>
            </ScrollView>
        </ModalOptions>
    );
}

interface ShareRowProps {
    avatar?: ImageSourcePropType;
    icon?: React.ReactNode;
    name: string;
    meta: string;
    revoking: boolean;
    onRevoke: () => void;
}

/** Fila de acceso activo con su acción de revocar. */
function ShareRow({
    avatar,
    icon,
    name,
    meta,
    revoking,
    onRevoke,
}: ShareRowProps) {
    const { t } = useTranslation('notes');
    return (
        <View style={styles.shareRow}>
            {avatar ? (
                <Image source={avatar} style={styles.avatar} />
            ) : (
                <View style={styles.rowIcon}>{icon}</View>
            )}
            <View style={styles.rowTexts}>
                <TextMalet style={styles.rowName} numberOfLines={1}>
                    {name}
                </TextMalet>
                <View style={styles.rowMetaLine}>
                    <Clock size={11} color="#9a9a9a" />
                    <TextMalet style={styles.rowMeta} numberOfLines={1}>
                        {meta}
                    </TextMalet>
                </View>
            </View>
            <TouchableOpacity
                style={styles.revokeButton}
                onPress={onRevoke}
                disabled={revoking}
                activeOpacity={0.7}
                accessibilityLabel={t('share.revokeAccessibility', { name })}
            >
                {revoking ? (
                    <ActivityIndicator size="small" color="#dc2626" />
                ) : (
                    <Trash2 size={15} color="#dc2626" />
                )}
            </TouchableOpacity>
        </View>
    );
}

const styles = StyleSheet.create({
    title: {
        fontSize: 17,
        fontWeight: '700',
        color: '#111',
    },
    subtitle: {
        fontSize: 12,
        color: 'rgba(0,0,0,0.45)',
        lineHeight: 17,
        marginTop: 2,
    },
    scroll: {
        flex: 1,
        marginTop: 10,
    },
    sectionHead: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginTop: 8,
    },
    sectionTitle: {
        fontSize: 11.5,
        fontWeight: '700',
        color: 'rgba(0,0,0,0.45)',
        textTransform: 'uppercase',
        letterSpacing: 0.7,
    },
    hint: {
        fontSize: 12,
        color: '#8a8a8a',
        lineHeight: 17,
        marginTop: 4,
    },
    chips: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6,
        marginTop: 10,
    },
    chip: {
        borderWidth: 1,
        borderColor: '#e2e2df',
        borderRadius: 14,
        paddingHorizontal: 10,
        paddingVertical: 6,
        backgroundColor: '#faf9f7',
    },
    chipSelected: {
        backgroundColor: '#111',
        borderColor: '#111',
    },
    chipText: {
        fontSize: 11.5,
        fontWeight: '600',
        color: '#555',
    },
    chipTextSelected: {
        color: '#fff',
    },
    labelField: {
        marginTop: 10,
    },
    primaryAction: {
        alignSelf: 'flex-start',
        marginTop: 10,
    },
    linkResult: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginTop: 10,
        padding: 10,
        borderRadius: 10,
        backgroundColor: '#f7f6f3',
        borderWidth: 1,
        borderColor: '#e9e9e7',
    },
    linkUrl: {
        flex: 1,
        fontSize: 11.5,
        color: '#0b6e99',
    },
    copyButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 5,
        borderRadius: 10,
        backgroundColor: '#fff',
        borderWidth: 1,
        borderColor: '#e2e2df',
    },
    copyText: {
        fontSize: 11.5,
        fontWeight: '600',
        color: '#555',
    },
    copyTextDone: {
        color: '#2f8f5b',
    },
    loader: {
        marginTop: 16,
    },
    inlineError: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginTop: 12,
    },
    inlineErrorText: {
        flex: 1,
        fontSize: 12,
        color: '#b91c1c',
        lineHeight: 17,
        marginTop: 10,
    },
    retry: {
        fontSize: 12,
        fontWeight: '700',
        color: '#0b6e99',
    },
    list: {
        marginTop: 10,
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.07)',
        borderRadius: 12,
        overflow: 'hidden',
    },
    shareRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingVertical: 9,
        paddingHorizontal: 10,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: 'rgba(0,0,0,0.07)',
    },
    rowIcon: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: '#f1f1ef',
        alignItems: 'center',
        justifyContent: 'center',
    },
    avatar: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: '#f1f1ef',
    },
    rowTexts: {
        flex: 1,
        gap: 2,
    },
    rowName: {
        fontSize: 13,
        fontWeight: '600',
        color: '#1f1f1f',
    },
    rowMetaLine: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    rowMeta: {
        flex: 1,
        fontSize: 11,
        color: '#9a9a9a',
    },
    revokeButton: {
        width: 32,
        height: 32,
        alignItems: 'center',
        justifyContent: 'center',
    },
    userRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingVertical: 9,
        paddingHorizontal: 10,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: 'rgba(0,0,0,0.07)',
    },
    userIdentity: {
        flex: 1,
        gap: 1,
    },
    userName: {
        fontSize: 13.5,
        fontWeight: '600',
        color: '#1f1f1f',
    },
    userHandle: {
        fontSize: 11.5,
        color: '#9a9a9a',
    },
    userAction: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: '#d9d9d6',
        backgroundColor: '#fff',
    },
    userActionDisabled: {
        borderColor: '#e9e9e7',
        backgroundColor: '#faf9f7',
    },
    userActionText: {
        fontSize: 11.5,
        fontWeight: '600',
        color: '#111',
    },
    userActionTextDone: {
        color: '#2f8f5b',
    },
    empty: {
        fontSize: 12.5,
        color: '#9a9a9a',
        marginTop: 12,
    },
    divider: {
        height: 1,
        backgroundColor: '#ececeb',
        marginVertical: 18,
    },
    errorBox: {
        marginTop: 14,
        padding: 10,
        borderRadius: 10,
        backgroundColor: '#fdf2f2',
        borderWidth: 1,
        borderColor: '#f6d5d5',
    },
    errorText: {
        fontSize: 12,
        color: '#b91c1c',
        lineHeight: 17,
    },
    footerHint: {
        fontSize: 11,
        color: '#a3a3a3',
        lineHeight: 16,
        marginTop: 16,
        marginBottom: 8,
    },
});
