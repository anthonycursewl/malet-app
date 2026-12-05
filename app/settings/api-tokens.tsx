import DateTimePicker from '@react-native-community/datetimepicker';
import { Feather } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import {
    ActivityIndicator,
    Alert,
    Modal,
    Platform,
    RefreshControl,
    ScrollView,
    StyleSheet,
    TouchableOpacity,
    View,
} from 'react-native';

import { InputField } from '@/components/AddWallet/InputField';
import LayoutAuthenticated from '@/components/Layout/LayoutAuthenticated';
import TextMalet from '@/components/TextMalet/TextMalet';
import { SkeletonBlock, SkeletonShimmer } from '@/components/cuaderno/Skeletons';
import { notify } from '@/components/cuaderno/format';
import ModalOptions from '@/components/shared/ModalOptions';
import {
    ApiScopeGroup,
    ApiToken,
    CreatedApiToken,
} from '@/shared/entities/ApiToken';
import { formatDate, formatDateLong } from '@/shared/i18n/format';
import { apiTokensService } from '@/shared/services/api-tokens/api-tokens.service';

const DAY_MS = 24 * 60 * 60 * 1000;
const MONO_FONT = Platform.select({
    ios: 'Menlo',
    android: 'monospace',
    default: 'monospace',
});

type ExpirationChoice = '7' | '30' | '90' | 'never' | 'custom';

function addDays(days: number): Date {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return date;
}

/** Días enteros hasta el final del día elegido (mínimo 1, máximo 3650). */
function daysUntilEndOf(date: Date): number {
    const end = new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate(),
        23,
        59,
        59,
        999
    );
    const days = Math.ceil((end.getTime() - Date.now()) / DAY_MS);
    return Math.min(3650, Math.max(1, days));
}

function isExpired(token: ApiToken): boolean {
    if (!token.expires_at) return false;
    return new Date(token.expires_at).getTime() <= Date.now();
}

export default function ApiTokensScreen() {
    const { t } = useTranslation('apiTokens');
    const [scopes, setScopes] = useState<ApiScopeGroup[]>([]);
    const [scopesLoading, setScopesLoading] = useState(true);
    const [scopesError, setScopesError] = useState<string | null>(null);

    const [tokens, setTokens] = useState<ApiToken[]>([]);
    const [tokensLoading, setTokensLoading] = useState(true);
    const [tokensError, setTokensError] = useState<string | null>(null);
    const [refreshing, setRefreshing] = useState(false);
    const [revokingId, setRevokingId] = useState<string | null>(null);

    const [creating, setCreating] = useState(false);
    const [name, setName] = useState('');
    const [selectedScopes, setSelectedScopes] = useState<string[]>([]);
    const [expiration, setExpiration] = useState<ExpirationChoice>('30');
    const [customDate, setCustomDate] = useState<Date>(() => addDays(30));
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);

    const [created, setCreated] = useState<CreatedApiToken | null>(null);
    const [copied, setCopied] = useState(false);

    const expirationOptions = useMemo<{ value: ExpirationChoice; label: string }[]>(
        () => [
            { value: '7', label: t('form.days', { count: 7 }) },
            { value: '30', label: t('form.days', { count: 30 }) },
            { value: '90', label: t('form.days', { count: 90 }) },
            { value: 'never', label: t('form.never') },
            { value: 'custom', label: t('form.custom') },
        ],
        [t]
    );

    const loadScopes = useCallback(async () => {
        const { response, error } = await apiTokensService.listScopes();
        if (response) {
            setScopes(response.groups ?? []);
            setScopesError(null);
        } else {
            setScopesError(error ?? t('scopesLoadError'));
        }
        setScopesLoading(false);
    }, [t]);

    const loadTokens = useCallback(async () => {
        const { response, error } = await apiTokensService.list();
        if (response) {
            setTokens(response.data ?? []);
            setTokensError(null);
        } else {
            setTokensError(error ?? t('loadError'));
        }
        setTokensLoading(false);
    }, [t]);

    useEffect(() => {
        // La carga inicial vive en callbacks async que tocan la red.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        void loadScopes();
        void loadTokens();
    }, [loadScopes, loadTokens]);

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        await Promise.all([loadScopes(), loadTokens()]);
        setRefreshing(false);
    }, [loadScopes, loadTokens]);

    const scopeLabels = useMemo(() => {
        const map = new Map<string, string>();
        for (const group of scopes) {
            for (const scope of group.scopes) {
                map.set(scope.value, scope.label);
            }
        }
        return map;
    }, [scopes]);

    const allScopeValues = useMemo(
        () => scopes.flatMap((group) => group.scopes.map((scope) => scope.value)),
        [scopes]
    );
    const allSelected =
        allScopeValues.length > 0 &&
        allScopeValues.every((value) => selectedScopes.includes(value));

    const toggleScope = (value: string) => {
        setSelectedScopes((current) =>
            current.includes(value)
                ? current.filter((scope) => scope !== value)
                : [...current, value]
        );
    };

    const toggleGroup = (values: string[]) => {
        setSelectedScopes((current) => {
            const groupSelected = values.every((value) => current.includes(value));
            if (groupSelected) {
                return current.filter((value) => !values.includes(value));
            }
            return [...new Set([...current, ...values])];
        });
    };

    const toggleAllScopes = () => {
        setSelectedScopes(allSelected ? [] : allScopeValues);
    };

    const openCreate = () => {
        setName('');
        setSelectedScopes([]);
        setExpiration('30');
        setCustomDate(addDays(30));
        setShowDatePicker(false);
        setFormError(null);
        setCreating(true);
        if (scopes.length === 0 && !scopesLoading) {
            setScopesLoading(true);
            void loadScopes();
        }
    };

    const closeCreate = () => {
        if (submitting) return;
        setShowDatePicker(false);
        setCreating(false);
    };

    const handleCreate = async () => {
        const trimmed = name.trim();
        if (!trimmed) {
            setFormError(t('validation.nameRequired'));
            return;
        }
        if (trimmed.length > 120) {
            setFormError(t('validation.nameTooLong'));
            return;
        }
        if (selectedScopes.length === 0) {
            setFormError(t('validation.scopesRequired'));
            return;
        }

        const expiresInDays =
            expiration === 'never'
                ? undefined
                : expiration === 'custom'
                    ? daysUntilEndOf(customDate)
                    : Number(expiration);

        setSubmitting(true);
        setFormError(null);
        const { response, error } = await apiTokensService.create({
            name: trimmed,
            scopes: selectedScopes,
            ...(expiresInDays ? { expires_in_days: expiresInDays } : {}),
        });
        setSubmitting(false);

        if (!response) {
            setFormError(error ?? t('validation.createError'));
            return;
        }

        setCreating(false);
        setCopied(false);
        setCreated(response);
        void loadTokens();
    };

    const closeReveal = () => {
        setCreated(null);
        setCopied(false);
    };

    const handleRevealRequestClose = () => {
        Alert.alert(
            t('alerts.revealTitle'),
            t('alerts.revealMessage'),
            [
                { text: t('alerts.keepViewing'), style: 'cancel' },
                {
                    text: t('alerts.closeAnyway'),
                    style: 'destructive',
                    onPress: closeReveal,
                },
            ]
        );
    };

    const handleCopy = async () => {
        if (!created) return;
        try {
            await Clipboard.setStringAsync(created.token);
            setCopied(true);
        } catch {
            notify('error', t('notifications.copyError'));
        }
    };

    const revokeToken = async (token: ApiToken) => {
        setRevokingId(token.id);
        const { error } = await apiTokensService.revoke(token.id);
        setRevokingId(null);
        if (error) {
            notify('error', error);
            return;
        }
        notify('success', t('notifications.revokeSuccess'));
        void loadTokens();
    };

    const confirmRevoke = (token: ApiToken) => {
        Alert.alert(
            t('alerts.revokeTitle'),
            t('alerts.revokeMessage', { name: token.name }),
            [
                { text: t('common:actions.cancel'), style: 'cancel' },
                {
                    text: t('common:actions.continue'),
                    style: 'destructive',
                    onPress: () => {
                        Alert.alert(
                            t('alerts.revokeConfirmTitle'),
                            t('alerts.revokeConfirmMessage'),
                            [
                                { text: t('common:actions.cancel'), style: 'cancel' },
                                {
                                    text: t('alerts.revokeConfirm'),
                                    style: 'destructive',
                                    onPress: () => {
                                        void revokeToken(token);
                                    },
                                },
                            ]
                        );
                    },
                },
            ]
        );
    };

    const goBack = () => {
        if (router.canGoBack()) {
            router.back();
        } else {
            router.replace('/settings');
        }
    };

    return (
        <LayoutAuthenticated>
            <View style={styles.container}>
                <View style={styles.header}>
                    <TouchableOpacity
                        style={styles.backButton}
                        onPress={goBack}
                        accessibilityRole="button"
                        accessibilityLabel={t('header.back')}
                    >
                        <Feather name="arrow-left" size={18} color="#0f172a" />
                    </TouchableOpacity>
                    <TextMalet accessibilityRole="header" style={styles.headerTitle}>
                        {t('header.title')}
                    </TextMalet>
                    <View style={styles.headerSpacer} />
                </View>

                <ScrollView
                    style={styles.scroll}
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={onRefresh}
                            tintColor="#0f172a"
                        />
                    }
                >
                    <View style={styles.introRow}>
                        <TextMalet style={styles.introText}>
                            {t('intro')}
                        </TextMalet>
                        <TouchableOpacity
                            style={styles.createButton}
                            onPress={openCreate}
                            activeOpacity={0.85}
                            accessibilityRole="button"
                            accessibilityLabel={t('createAccessibility')}
                        >
                            <Feather name="plus" size={15} color="#ffffff" />
                            <TextMalet style={styles.createButtonText}>
                                {t('create')}
                            </TextMalet>
                        </TouchableOpacity>
                    </View>

                    {tokensError ? (
                        <View style={styles.errorCard}>
                            <View style={styles.errorRow}>
                                <Feather
                                    name="alert-circle"
                                    size={16}
                                    color="#b91c1c"
                                />
                                <TextMalet style={styles.errorText}>
                                    {tokensError}
                                </TextMalet>
                            </View>
                            <TouchableOpacity
                                onPress={() => void loadTokens()}
                                activeOpacity={0.7}
                            >
                                <TextMalet style={styles.retryText}>
                                    {t('retry')}
                                </TextMalet>
                            </TouchableOpacity>
                        </View>
                    ) : null}

                    {tokensLoading ? (
                        <ApiTokensSkeleton rows={3} />
                    ) : tokens.length === 0 ? (
                        <View style={styles.emptyCard}>
                            <View style={styles.emptyIcon}>
                                <Feather name="key" size={22} color="#475569" />
                            </View>
                            <TextMalet style={styles.emptyTitle}>
                                {t('empty.title')}
                            </TextMalet>
                            <TextMalet style={styles.emptyText}>
                                {t('empty.text')}
                            </TextMalet>
                            <TouchableOpacity
                                style={styles.emptyButton}
                                onPress={openCreate}
                                activeOpacity={0.85}
                            >
                                <Feather name="plus" size={14} color="#ffffff" />
                                <TextMalet style={styles.emptyButtonText}>
                                    {t('empty.button')}
                                </TextMalet>
                            </TouchableOpacity>
                        </View>
                    ) : (
                        tokens.map((token) => {
                            const revoked = !!token.revoked_at;
                            const expired = !revoked && isExpired(token);
                            const scopeNames = token.scopes.map((scope) => ({
                                value: scope,
                                label: scopeLabels.get(scope) ?? scope,
                            }));
                            const visibleScopes = scopeNames.slice(0, 3);
                            const hiddenCount = scopeNames.length - visibleScopes.length;

                            return (
                                <View
                                    key={token.id}
                                    style={[
                                        styles.tokenCard,
                                        revoked && styles.tokenCardRevoked,
                                    ]}
                                >
                                    <View style={styles.tokenHeader}>
                                        <View style={styles.tokenTitleWrap}>
                                            <View style={styles.tokenNameRow}>
                                                <TextMalet
                                                    style={styles.tokenName}
                                                    numberOfLines={1}
                                                >
                                                    {token.name}
                                                </TextMalet>
                                                {revoked ? (
                                                    <TextMalet
                                                        style={[
                                                            styles.badge,
                                                            styles.badgeRevoked,
                                                        ]}
                                                    >
                                                        {t('badges.revoked')}
                                                    </TextMalet>
                                                ) : expired ? (
                                                    <TextMalet
                                                        style={[
                                                            styles.badge,
                                                            styles.badgeExpired,
                                                        ]}
                                                    >
                                                        {t('badges.expired')}
                                                    </TextMalet>
                                                ) : null}
                                            </View>
                                            <TextMalet style={styles.tokenPrefix}>
                                                {token.token_prefix}…
                                            </TextMalet>
                                        </View>

                                        {!revoked ? (
                                            <TouchableOpacity
                                                style={styles.revokeButton}
                                                onPress={() => confirmRevoke(token)}
                                                disabled={revokingId === token.id}
                                                accessibilityRole="button"
                                                accessibilityLabel={t('revokeAccessibility', {
                                                    name: token.name,
                                                })}
                                            >
                                                {revokingId === token.id ? (
                                                    <ActivityIndicator
                                                        size="small"
                                                        color="#b91c1c"
                                                    />
                                                ) : (
                                                    <Feather
                                                        name="trash-2"
                                                        size={15}
                                                        color="#b91c1c"
                                                    />
                                                )}
                                            </TouchableOpacity>
                                        ) : null}
                                    </View>

                                    <View style={styles.scopeTags}>
                                        {visibleScopes.map((scope) => (
                                            <View
                                                key={`${token.id}-${scope.value}`}
                                                style={styles.scopeTag}
                                            >
                                                <TextMalet style={styles.scopeTagText}>
                                                    {scope.label}
                                                </TextMalet>
                                            </View>
                                        ))}
                                        {hiddenCount > 0 ? (
                                            <View style={styles.scopeTag}>
                                                <TextMalet style={styles.scopeTagText}>
                                                    +{hiddenCount}
                                                </TextMalet>
                                            </View>
                                        ) : null}
                                    </View>

                                    <View style={styles.metaBlock}>
                                        <TextMalet style={styles.metaText}>
                                            {t('meta.created', {
                                                date: formatDate(token.created_at),
                                            })}
                                        </TextMalet>
                                        <TextMalet style={styles.metaText}>
                                            {t('meta.expires', {
                                                date: token.expires_at
                                                    ? formatDate(token.expires_at)
                                                    : t('common:states.noExpiration'),
                                            })}
                                        </TextMalet>
                                        <TextMalet style={styles.metaText}>
                                            {t('meta.lastUsed', {
                                                date: token.last_used_at
                                                    ? formatDate(token.last_used_at)
                                                    : t('common:states.never'),
                                            })}
                                        </TextMalet>
                                    </View>
                                </View>
                            );
                        })
                    )}
                </ScrollView>
            </View>

            <ModalOptions
                visible={creating}
                onClose={closeCreate}
                heightRatio={0.92}
            >
                <TextMalet style={styles.modalTitle}>{t('modal.title')}</TextMalet>
                <TextMalet style={styles.modalSubtitle}>
                    {t('modal.subtitle')}
                </TextMalet>

                <ScrollView
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={styles.formScroll}
                    keyboardShouldPersistTaps="handled"
                    nestedScrollEnabled
                >
                    <InputField
                        label={t('form.nameLabel')}
                        placeholder={t('form.namePlaceholder')}
                        value={name}
                        onChangeText={setName}
                        autoFocus
                    />

                    <View style={styles.scopeHeader}>
                        <TextMalet style={styles.sectionLabel}>{t('form.permissions')}</TextMalet>
                        <View style={styles.scopeHeaderActions}>
                            <TextMalet style={styles.scopeCount}>
                                {t('form.selectedCount', {
                                    count: selectedScopes.length,
                                })}
                            </TextMalet>
                            <TouchableOpacity
                                onPress={toggleAllScopes}
                                activeOpacity={0.7}
                            >
                                <TextMalet style={styles.linkText}>
                                    {allSelected
                                        ? t('form.removeAll')
                                        : t('form.all')}
                                </TextMalet>
                            </TouchableOpacity>
                        </View>
                    </View>

                    {scopesLoading ? (
                        <View style={styles.scopesLoading}>
                            <ActivityIndicator size="small" color="#64748b" />
                            <TextMalet style={styles.loadingText}>
                                {t('form.loadingScopes')}
                            </TextMalet>
                        </View>
                    ) : scopesError ? (
                        <View style={styles.errorCard}>
                            <View style={styles.errorRow}>
                                <Feather
                                    name="alert-circle"
                                    size={16}
                                    color="#b91c1c"
                                />
                                <TextMalet style={styles.errorText}>
                                    {scopesError}
                                </TextMalet>
                            </View>
                            <TouchableOpacity
                                onPress={() => {
                                    setScopesLoading(true);
                                    void loadScopes();
                                }}
                                activeOpacity={0.7}
                            >
                                <TextMalet style={styles.retryText}>
                                    {t('retry')}
                                </TextMalet>
                            </TouchableOpacity>
                        </View>
                    ) : scopes.length === 0 ? (
                        <TextMalet style={styles.mutedText}>
                            {t('form.noScopes')}
                        </TextMalet>
                    ) : (
                        scopes.map((group) => {
                            const values = group.scopes.map((scope) => scope.value);
                            const groupSelected = values.every((value) =>
                                selectedScopes.includes(value)
                            );

                            return (
                                <View key={group.id} style={styles.groupCard}>
                                    <View style={styles.groupHeader}>
                                        <View style={styles.groupTextWrap}>
                                            <TextMalet style={styles.groupTitle}>
                                                {group.label}
                                            </TextMalet>
                                            <TextMalet style={styles.groupDescription}>
                                                {group.description}
                                            </TextMalet>
                                        </View>
                                        <TouchableOpacity
                                            onPress={() => toggleGroup(values)}
                                            activeOpacity={0.7}
                                            accessibilityRole="button"
                                            accessibilityLabel={
                                                groupSelected
                                                    ? t('form.groupRemoveAccessibility', {
                                                          group: group.label,
                                                      })
                                                    : t('form.groupSelectAccessibility', {
                                                          group: group.label,
                                                      })
                                            }
                                        >
                                            <TextMalet style={styles.groupAction}>
                                                {groupSelected
                                                    ? t('form.groupRemove')
                                                    : t('form.groupAll')}
                                            </TextMalet>
                                        </TouchableOpacity>
                                    </View>

                                    <View style={styles.chipsWrap}>
                                        {group.scopes.map((scope) => {
                                            const checked = selectedScopes.includes(
                                                scope.value
                                            );
                                            return (
                                                <TouchableOpacity
                                                    key={scope.value}
                                                    style={[
                                                        styles.chip,
                                                        checked && styles.chipOn,
                                                    ]}
                                                    onPress={() =>
                                                        toggleScope(scope.value)
                                                    }
                                                    activeOpacity={0.8}
                                                    accessibilityRole="checkbox"
                                                    accessibilityState={{
                                                        checked,
                                                    }}
                                                    accessibilityLabel={scope.label}
                                                    accessibilityHint={scope.description}
                                                >
                                                    {checked ? (
                                                        <Feather
                                                            name="check"
                                                            size={12}
                                                            color="#ffffff"
                                                        />
                                                    ) : null}
                                                    <TextMalet
                                                        style={[
                                                            styles.chipText,
                                                            checked &&
                                                                styles.chipTextOn,
                                                        ]}
                                                    >
                                                        {scope.label}
                                                    </TextMalet>
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </View>
                                </View>
                            );
                        })
                    )}

                    <View style={styles.expirationSection}>
                        <TextMalet style={styles.sectionLabel}>
                            {t('form.expiration')}
                        </TextMalet>
                        <View style={styles.expirationWrap}>
                            {expirationOptions.map((option) => {
                                const active = expiration === option.value;
                                return (
                                    <TouchableOpacity
                                        key={option.value}
                                        style={[
                                            styles.chip,
                                            active && styles.chipOn,
                                        ]}
                                        onPress={() => {
                                            setExpiration(option.value);
                                            if (option.value === 'custom') {
                                                setShowDatePicker(true);
                                            } else {
                                                setShowDatePicker(false);
                                            }
                                        }}
                                        activeOpacity={0.8}
                                        accessibilityRole="radio"
                                        accessibilityState={{ selected: active }}
                                        accessibilityLabel={option.label}
                                    >
                                        <TextMalet
                                            style={[
                                                styles.chipText,
                                                active && styles.chipTextOn,
                                            ]}
                                        >
                                            {option.label}
                                        </TextMalet>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>

                        {expiration === 'custom' ? (
                            <>
                                <TouchableOpacity
                                    style={styles.dateField}
                                    onPress={() =>
                                        setShowDatePicker((current) => !current)
                                    }
                                    activeOpacity={0.75}
                                    accessibilityRole="button"
                                    accessibilityLabel={t('form.pickDateAccessibility')}
                                >
                                    <Feather
                                        name="calendar"
                                        size={15}
                                        color="#0f172a"
                                    />
                                    <TextMalet style={styles.dateFieldText}>
                                        {formatDateLong(customDate)}
                                    </TextMalet>
                                </TouchableOpacity>
                                <TextMalet style={styles.dateHint}>
                                    {t('form.expiresIn', {
                                        count: daysUntilEndOf(customDate),
                                    })}
                                </TextMalet>
                                {showDatePicker ? (
                                    <View style={styles.pickerWrap}>
                                        <DateTimePicker
                                            value={customDate}
                                            mode="date"
                                            minimumDate={new Date()}
                                            maximumDate={addDays(3650)}
                                            onValueChange={(_, date) => {
                                                if (Platform.OS !== 'ios') {
                                                    setShowDatePicker(false);
                                                }
                                                setCustomDate(date);
                                            }}
                                            onDismiss={() =>
                                                setShowDatePicker(false)
                                            }
                                        />
                                        {Platform.OS === 'ios' ? (
                                            <TouchableOpacity
                                                onPress={() =>
                                                    setShowDatePicker(false)
                                                }
                                                style={styles.pickerDone}
                                                activeOpacity={0.7}
                                            >
                                                <TextMalet style={styles.linkText}>
                                                    {t('form.done')}
                                                </TextMalet>
                                            </TouchableOpacity>
                                        ) : null}
                                    </View>
                                ) : null}
                            </>
                        ) : null}
                    </View>

                    {formError ? (
                        <TextMalet style={styles.formError}>{formError}</TextMalet>
                    ) : null}

                    <View style={styles.modalActions}>
                        <TouchableOpacity
                            style={styles.cancelButton}
                            onPress={closeCreate}
                            disabled={submitting}
                            activeOpacity={0.8}
                        >
                            <TextMalet style={styles.cancelButtonText}>
                                {t('common:actions.cancel')}
                            </TextMalet>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[
                                styles.submitButton,
                                submitting && styles.buttonDisabled,
                            ]}
                            onPress={() => void handleCreate()}
                            disabled={submitting}
                            activeOpacity={0.85}
                        >
                            {submitting ? (
                                <ActivityIndicator size="small" color="#ffffff" />
                            ) : (
                                <Feather name="key" size={14} color="#ffffff" />
                            )}
                            <TextMalet style={styles.submitButtonText}>
                                {submitting ? t('form.creating') : t('create')}
                            </TextMalet>
                        </TouchableOpacity>
                    </View>
                </ScrollView>
            </ModalOptions>

            {created ? (
                <Modal
                    visible
                    transparent
                    animationType="fade"
                    onRequestClose={handleRevealRequestClose}
                >
                    <View style={styles.revealBackdrop}>
                        <View style={styles.revealCard}>
                            <View style={styles.revealIcon}>
                                <Feather
                                    name="shield"
                                    size={22}
                                    color="#0f172a"
                                />
                            </View>
                            <TextMalet style={styles.revealTitle}>
                                {t('reveal.title')}
                            </TextMalet>
                            <TextMalet style={styles.revealText}>
                                <Trans
                                    ns="apiTokens"
                                    i18nKey="reveal.description"
                                    values={{ name: created.name }}
                                    components={{
                                        name: (
                                            <TextMalet style={styles.revealName}>
                                                {''}
                                            </TextMalet>
                                        ),
                                    }}
                                />
                            </TextMalet>

                            <View style={styles.tokenBox}>
                                <TextMalet selectable style={styles.tokenValue}>
                                    {created.token}
                                </TextMalet>
                            </View>

                            <TouchableOpacity
                                style={[
                                    styles.copyButton,
                                    copied && styles.copyButtonDone,
                                ]}
                                onPress={() => void handleCopy()}
                                activeOpacity={0.8}
                            >
                                <Feather
                                    name={copied ? 'check' : 'copy'}
                                    size={15}
                                    color={copied ? '#15803d' : '#0f172a'}
                                />
                                <TextMalet
                                    style={[
                                        styles.copyText,
                                        copied && styles.copyTextDone,
                                    ]}
                                >
                                    {copied ? t('reveal.copied') : t('reveal.copy')}
                                </TextMalet>
                            </TouchableOpacity>

                            <View style={styles.warningBox}>
                                <Feather
                                    name="alert-triangle"
                                    size={14}
                                    color="#64748b"
                                />
                                <TextMalet style={styles.warningText}>
                                    {t('reveal.warning')}
                                </TextMalet>
                            </View>

                            <TouchableOpacity
                                style={styles.doneButton}
                                onPress={closeReveal}
                                activeOpacity={0.85}
                            >
                                <TextMalet style={styles.doneButtonText}>
                                    {t('reveal.done')}
                                </TextMalet>
                            </TouchableOpacity>
                        </View>
                    </View>
                </Modal>
            ) : null}
        </LayoutAuthenticated>
    );
}

/** Tarjetas de token: misma geometría que `tokenCard` para evitar saltos. */
function ApiTokensSkeleton({ rows = 3 }: { rows?: number }) {
    return (
        <SkeletonShimmer>
            {Array.from({ length: rows }).map((_, index) => (
                <View key={index} style={styles.tokenCard}>
                    <View style={styles.tokenHeader}>
                        <View style={styles.tokenTitleWrap}>
                            <SkeletonBlock w={138} h={16} r={5} />
                            <SkeletonBlock w={66} h={11} r={4} style={styles.tokenSkeletonPrefix} />
                        </View>
                        <SkeletonBlock w={34} h={34} r={10} />
                    </View>

                    <View style={styles.scopeTags}>
                        <SkeletonBlock w={72} h={20} r={10} />
                        <SkeletonBlock w={92} h={20} r={10} />
                        <SkeletonBlock w={58} h={20} r={10} />
                    </View>

                    <View style={styles.metaBlock}>
                        <SkeletonBlock w={166} h={10} r={5} />
                        <SkeletonBlock w={188} h={10} r={5} style={styles.tokenSkeletonMeta} />
                        <SkeletonBlock w={142} h={10} r={5} style={styles.tokenSkeletonMeta} />
                    </View>
                </View>
            ))}
        </SkeletonShimmer>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#ffffff',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 8,
        marginBottom: 4,
    },
    backButton: {
        width: 38,
        height: 38,
        borderRadius: 19,
        borderWidth: 1,
        borderColor: '#e2e8f0',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#ffffff',
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: '#0f172a',
    },
    headerSpacer: {
        width: 38,
        height: 38,
    },
    scroll: {
        flex: 1,
    },
    scrollContent: {
        paddingBottom: 40,
    },
    introRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12,
        marginBottom: 18,
    },
    introText: {
        flex: 1,
        fontSize: 13,
        lineHeight: 19,
        color: '#64748b',
    },
    createButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        minHeight: 38,
        paddingHorizontal: 14,
        borderRadius: 999,
        backgroundColor: '#0f172a',
    },
    createButtonText: {
        fontSize: 12.5,
        fontWeight: '700',
        color: '#ffffff',
    },
    loadingCard: {
        borderWidth: 1,
        borderColor: '#e2e8f0',
        borderRadius: 14,
        paddingVertical: 32,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        backgroundColor: '#ffffff',
    },
    loadingText: {
        fontSize: 12,
        color: '#64748b',
    },
    mutedText: {
        fontSize: 12,
        lineHeight: 17,
        color: '#94a3b8',
    },
    errorCard: {
        borderWidth: 1,
        borderColor: '#fecaca',
        backgroundColor: '#fef2f2',
        borderRadius: 12,
        padding: 12,
        marginBottom: 12,
        gap: 8,
    },
    errorRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 7,
    },
    errorText: {
        flex: 1,
        fontSize: 12,
        lineHeight: 17,
        color: '#b91c1c',
    },
    retryText: {
        alignSelf: 'flex-start',
        fontSize: 12,
        fontWeight: '700',
        color: '#b91c1c',
    },
    emptyCard: {
        borderWidth: 1,
        borderColor: '#e2e8f0',
        borderRadius: 16,
        paddingVertical: 32,
        paddingHorizontal: 24,
        alignItems: 'center',
        backgroundColor: '#ffffff',
    },
    emptyIcon: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: '#f1f5f9',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 12,
    },
    emptyTitle: {
        fontSize: 15,
        fontWeight: '700',
        color: '#0f172a',
    },
    emptyText: {
        marginTop: 4,
        fontSize: 12.5,
        lineHeight: 18,
        color: '#64748b',
        textAlign: 'center',
    },
    emptyButton: {
        marginTop: 16,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        minHeight: 40,
        paddingHorizontal: 16,
        borderRadius: 999,
        backgroundColor: '#0f172a',
    },
    emptyButtonText: {
        fontSize: 12.5,
        fontWeight: '700',
        color: '#ffffff',
    },
    tokenCard: {
        borderWidth: 1,
        borderColor: '#e2e8f0',
        borderRadius: 14,
        padding: 14,
        marginBottom: 10,
        backgroundColor: '#ffffff',
    },
    tokenCardRevoked: {
        backgroundColor: '#fafafa',
        opacity: 0.8,
    },
    tokenHeader: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 10,
    },
    tokenTitleWrap: {
        flex: 1,
    },
    tokenNameRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 6,
    },
    tokenName: {
        flexShrink: 1,
        fontSize: 15,
        fontWeight: '700',
        color: '#0f172a',
    },
    tokenPrefix: {
        marginTop: 2,
        fontSize: 11,
        color: '#94a3b8',
        fontFamily: MONO_FONT,
    },
    tokenSkeletonPrefix: {
        marginTop: 6,
    },
    tokenSkeletonMeta: {
        marginTop: 3,
    },
    badge: {
        fontSize: 9.5,
        fontWeight: '700',
        color: '#475569',
        backgroundColor: '#f1f5f9',
        borderRadius: 6,
        paddingHorizontal: 6,
        paddingVertical: 2,
        overflow: 'hidden',
    },
    badgeRevoked: {
        color: '#b91c1c',
        backgroundColor: '#fef2f2',
    },
    badgeExpired: {
        color: '#92400e',
        backgroundColor: '#fffbeb',
    },
    revokeButton: {
        width: 34,
        height: 34,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#fecaca',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#ffffff',
    },
    scopeTags: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 5,
        marginTop: 10,
    },
    scopeTag: {
        borderWidth: 1,
        borderColor: '#e2e8f0',
        borderRadius: 999,
        paddingHorizontal: 8,
        paddingVertical: 3,
        backgroundColor: '#f8fafc',
    },
    scopeTagText: {
        fontSize: 10.5,
        color: '#475569',
    },
    metaBlock: {
        marginTop: 10,
        gap: 2,
    },
    metaText: {
        fontSize: 11.5,
        lineHeight: 16,
        color: '#64748b',
    },
    modalTitle: {
        fontSize: 17,
        fontWeight: '700',
        color: '#0f172a',
    },
    modalSubtitle: {
        marginTop: 3,
        marginBottom: 14,
        fontSize: 12,
        lineHeight: 17,
        color: '#64748b',
    },
    formScroll: {
        paddingBottom: 16,
    },
    sectionLabel: {
        fontSize: 11,
        fontWeight: '700',
        color: '#64748b',
        textTransform: 'uppercase',
        letterSpacing: 0.6,
    },
    scopeHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
        marginTop: 16,
        marginBottom: 8,
    },
    scopeHeaderActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    scopeCount: {
        fontSize: 10.5,
        color: '#94a3b8',
    },
    linkText: {
        fontSize: 12,
        fontWeight: '700',
        color: '#0f172a',
    },
    groupCard: {
        borderWidth: 1,
        borderColor: '#e2e8f0',
        borderRadius: 12,
        padding: 12,
        marginBottom: 8,
        backgroundColor: '#ffffff',
    },
    groupHeader: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 8,
        marginBottom: 9,
    },
    groupTextWrap: {
        flex: 1,
    },
    groupTitle: {
        fontSize: 13.5,
        fontWeight: '700',
        color: '#0f172a',
    },
    groupDescription: {
        marginTop: 1,
        fontSize: 11,
        lineHeight: 15,
        color: '#94a3b8',
    },
    groupAction: {
        paddingTop: 1,
        fontSize: 11,
        fontWeight: '700',
        color: '#475569',
    },
    chipsWrap: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6,
    },
    chip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        borderWidth: 1,
        borderColor: '#e2e8f0',
        borderRadius: 999,
        paddingHorizontal: 10,
        paddingVertical: 6,
        backgroundColor: '#ffffff',
    },
    chipOn: {
        backgroundColor: '#0f172a',
        borderColor: '#0f172a',
    },
    chipText: {
        fontSize: 12,
        color: '#334155',
    },
    chipTextOn: {
        color: '#ffffff',
        fontWeight: '600',
    },
    scopesLoading: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingVertical: 10,
    },
    expirationSection: {
        marginTop: 16,
    },
    expirationWrap: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6,
        marginTop: 8,
    },
    dateField: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        borderWidth: 1,
        borderColor: '#e2e8f0',
        borderRadius: 10,
        paddingHorizontal: 12,
        minHeight: 44,
        marginTop: 8,
        backgroundColor: '#ffffff',
    },
    dateFieldText: {
        fontSize: 13,
        color: '#0f172a',
    },
    dateHint: {
        marginTop: 4,
        fontSize: 11,
        color: '#94a3b8',
    },
    pickerWrap: {
        marginTop: 6,
        alignItems: 'center',
    },
    pickerDone: {
        alignSelf: 'flex-end',
        paddingVertical: 6,
        paddingHorizontal: 4,
    },
    formError: {
        marginTop: 12,
        fontSize: 12,
        lineHeight: 17,
        color: '#b91c1c',
    },
    modalActions: {
        flexDirection: 'row',
        gap: 8,
        marginTop: 16,
    },
    cancelButton: {
        flex: 1,
        minHeight: 46,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#e2e8f0',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#ffffff',
    },
    cancelButtonText: {
        fontSize: 13,
        fontWeight: '600',
        color: '#475569',
    },
    submitButton: {
        flex: 1.4,
        minHeight: 46,
        borderRadius: 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
        backgroundColor: '#0f172a',
    },
    submitButtonText: {
        fontSize: 13,
        fontWeight: '700',
        color: '#ffffff',
    },
    buttonDisabled: {
        opacity: 0.6,
    },
    revealBackdrop: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        backgroundColor: 'rgba(15, 23, 42, 0.55)',
    },
    revealCard: {
        width: '100%',
        maxWidth: 420,
        borderRadius: 20,
        padding: 20,
        backgroundColor: '#ffffff',
    },
    revealIcon: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignSelf: 'center',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#f1f5f9',
        marginBottom: 10,
    },
    revealTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: '#0f172a',
        textAlign: 'center',
    },
    revealText: {
        marginTop: 4,
        marginBottom: 14,
        fontSize: 13,
        lineHeight: 18,
        color: '#64748b',
        textAlign: 'center',
    },
    revealName: {
        fontWeight: '700',
        color: '#0f172a',
    },
    tokenBox: {
        borderWidth: 1,
        borderColor: '#e2e8f0',
        borderRadius: 12,
        padding: 12,
        marginBottom: 10,
        backgroundColor: '#f8fafc',
    },
    tokenValue: {
        fontSize: 12,
        lineHeight: 18,
        color: '#0f172a',
        fontFamily: MONO_FONT,
    },
    copyButton: {
        minHeight: 44,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#0f172a',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        backgroundColor: '#ffffff',
    },
    copyButtonDone: {
        borderColor: '#86efac',
        backgroundColor: '#f0fdf4',
    },
    copyText: {
        fontSize: 13,
        fontWeight: '700',
        color: '#0f172a',
    },
    copyTextDone: {
        color: '#15803d',
    },
    warningBox: {
        flexDirection: 'row',
        gap: 8,
        borderRadius: 10,
        padding: 10,
        marginTop: 10,
        backgroundColor: '#f8fafc',
    },
    warningText: {
        flex: 1,
        fontSize: 11,
        lineHeight: 16,
        color: '#64748b',
    },
    doneButton: {
        minHeight: 48,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 14,
        backgroundColor: '#0f172a',
    },
    doneButtonText: {
        fontSize: 14,
        fontWeight: '700',
        color: '#ffffff',
    },
});
