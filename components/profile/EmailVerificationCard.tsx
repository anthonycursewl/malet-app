import Button from '@/components/Button/Button';
import Input from '@/components/Input/Input';
import TextMalet from '@/components/TextMalet/TextMalet';
import { formatDate } from '@/shared/i18n/format';
import { CACHE_KEYS, dataCache } from '@/shared/offline/dataCache';
import {
    getEmailVerificationErrorMessage,
    resendVerification,
    verifyEmail,
} from '@/shared/services/email/email-verification.service';
import { useAuthStore } from '@/shared/stores/useAuthStore';
import { colors } from '@/shared/theme/colors';
import { Mail, MailCheck } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

const RESEND_COOLDOWN_SECONDS = 60;

type EmailAction = 'resend' | 'verify' | null;

/**
 * Bloque de verificación de correo del perfil.
 *
 * Se apoya en los endpoints públicos `/email/*`; cualquier error 400/429 se
 * muestra en línea y nunca cierra la sesión.
 */
export default function EmailVerificationCard() {
    const { t } = useTranslation('profile');
    const user = useAuthStore((state) => state.user);
    const setUser = useAuthStore((state) => state.setUser);

    const [code, setCode] = useState('');
    const [busy, setBusy] = useState<EmailAction>(null);
    const [cooldown, setCooldown] = useState(0);
    const [error, setError] = useState<string | null>(null);
    const [message, setMessage] = useState<string | null>(null);

    const isVerified = user.email_verified === true;
    const verifiedAt = user.email_verified_at
        ? formatDate(user.email_verified_at, {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
          })
        : null;

    useEffect(() => {
        if (cooldown <= 0) return;

        const timer = setTimeout(() => {
            setCooldown((value) => Math.max(0, value - 1));
        }, 1000);

        return () => clearTimeout(timer);
    }, [cooldown]);

    const markAsVerified = useCallback(async () => {
        const updatedUser = {
            ...user,
            email_verified: true,
            email_verified_at: new Date().toISOString(),
        };

        setUser(updatedUser);
        await dataCache.set(CACHE_KEYS.USER, updatedUser);
    }, [setUser, user]);

    const handleResend = useCallback(async () => {
        if (busy !== null || cooldown > 0) return;

        setBusy('resend');
        setError(null);
        setMessage(null);

        const { response, error: requestError, httpError } = await resendVerification(user.email);

        if (!response || requestError) {
            setError(getEmailVerificationErrorMessage(httpError, requestError ?? undefined));
            setBusy(null);
            return;
        }

        setMessage(response.message || t('verification.messages.sent'));
        setCooldown(RESEND_COOLDOWN_SECONDS);
        setBusy(null);
    }, [busy, cooldown, user.email, t]);

    const handleVerify = useCallback(async () => {
        if (busy !== null) return;

        const normalizedCode = code.trim();
        if (!/^\d{6}$/.test(normalizedCode)) {
            setMessage(null);
            setError(t('verification.errors.codeLength'));
            return;
        }

        setBusy('verify');
        setError(null);
        setMessage(null);

        const { response, error: requestError, httpError } = await verifyEmail(user.email, normalizedCode);

        if (!response || requestError) {
            setError(getEmailVerificationErrorMessage(httpError, requestError ?? undefined));
            setBusy(null);
            return;
        }

        if (!response.verified) {
            setError(response.message || t('verification.errors.notVerified'));
            setBusy(null);
            return;
        }

        await markAsVerified();
        setCode('');
        setMessage(t('verification.messages.verified'));
        setBusy(null);
    }, [busy, code, markAsVerified, user.email, t]);

    const handleCodeChange = useCallback((value: string) => {
        setCode(value.replace(/\D/g, '').slice(0, 6));
        setError(null);
    }, []);

    return (
        <View style={styles.card}>
            <View style={styles.header}>
                <TextMalet style={styles.title}>{t('verification.title')}</TextMalet>
                <View
                    style={[styles.badge, isVerified ? styles.badgeVerified : styles.badgePending]}
                    accessible
                    accessibilityLabel={
                        isVerified
                            ? t('verification.statusVerified')
                            : t('verification.statusPending')
                    }
                >
                    {isVerified ? (
                        <MailCheck size={13} color={colors.common.white} />
                    ) : (
                        <Mail size={13} color="rgba(0,0,0,0.65)" />
                    )}
                    <TextMalet
                        style={[
                            styles.badgeText,
                            isVerified ? styles.badgeTextVerified : styles.badgeTextPending,
                        ]}
                    >
                        {isVerified ? t('verification.statusVerified') : t('verification.badgePending')}
                    </TextMalet>
                </View>
            </View>

            {isVerified ? (
                <>
                    <View style={styles.statusRow}>
                        <MailCheck size={15} color="rgba(0,0,0,0.55)" />
                        <TextMalet style={styles.statusText}>
                            {t('verification.verified')}
                            {verifiedAt
                                ? ` ${t('verification.verifiedAt', { date: verifiedAt })}`
                                : ''}
                        </TextMalet>
                    </View>
                    {message ? (
                        <TextMalet style={styles.messageText} accessibilityLiveRegion="polite">
                            {message}
                        </TextMalet>
                    ) : null}
                </>
            ) : (
                <>
                    <TextMalet style={styles.description}>
                        {t('verification.description', { email: user.email })}
                    </TextMalet>

                    <View style={styles.resendRow}>
                        <Button
                            text={
                                busy === 'resend'
                                    ? t('verification.resending')
                                    : cooldown > 0
                                        ? t('verification.resendCooldown', { seconds: cooldown })
                                        : t('verification.resend')
                            }
                            onPress={handleResend}
                            loading={busy === 'resend'}
                            disabled={busy !== null || cooldown > 0}
                            labelStyle={styles.actionLabel}
                            style={styles.actionButton}
                            accessibilityLabel={
                                cooldown > 0
                                    ? t('verification.resendAccessibilityCooldown', { seconds: cooldown })
                                    : t('verification.resendAccessibility')
                            }
                        />
                    </View>

                    <View style={styles.codeRow}>
                        <Input
                            value={code}
                            onChangeText={handleCodeChange}
                            placeholder={t('verification.codePlaceholder')}
                            keyboardType="number-pad"
                            autoComplete="one-time-code"
                            maxLength={6}
                            style={styles.codeInput}
                            accessibilityLabel={t('verification.codeAccessibility')}
                        />
                        <Button
                            text={busy === 'verify' ? t('verification.verifying') : t('verification.verify')}
                            onPress={handleVerify}
                            loading={busy === 'verify'}
                            disabled={busy !== null || code.length !== 6}
                            labelStyle={styles.actionLabel}
                            style={styles.verifyButton}
                            accessibilityLabel={t('verification.verifyAccessibility')}
                        />
                    </View>

                    {error ? (
                        <TextMalet
                            style={styles.errorText}
                            accessibilityLiveRegion="polite"
                            accessibilityRole="alert"
                        >
                            {error}
                        </TextMalet>
                    ) : null}

                    {message ? (
                        <TextMalet style={styles.messageText} accessibilityLiveRegion="polite">
                            {message}
                        </TextMalet>
                    ) : null}
                </>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.1)',
        borderRadius: 14,
        padding: 14,
        gap: 12,
        backgroundColor: '#fff',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
    },
    title: {
        fontSize: 14,
        fontWeight: '700',
        color: colors.text.primary,
        flexShrink: 1,
    },
    badge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        borderRadius: 999,
        paddingHorizontal: 9,
        paddingVertical: 5,
        borderWidth: 1,
    },
    badgeVerified: {
        backgroundColor: '#000',
        borderColor: '#000',
    },
    badgePending: {
        backgroundColor: 'rgba(0,0,0,0.03)',
        borderColor: 'rgba(0,0,0,0.18)',
        borderStyle: 'dashed',
    },
    badgeText: {
        fontSize: 11,
        fontWeight: '700',
    },
    badgeTextVerified: {
        color: colors.common.white,
    },
    badgeTextPending: {
        color: 'rgba(0,0,0,0.65)',
    },
    description: {
        fontSize: 12,
        lineHeight: 18,
        color: 'rgba(0,0,0,0.55)',
    },
    statusRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
    },
    statusText: {
        fontSize: 12,
        lineHeight: 18,
        color: 'rgba(0,0,0,0.6)',
        flex: 1,
    },
    resendRow: {
        flexDirection: 'row',
    },
    codeRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    codeInput: {
        flex: 1,
    },
    actionButton: {
        minHeight: 38,
        paddingVertical: 8,
    },
    verifyButton: {
        minHeight: 44,
    },
    actionLabel: {
        fontSize: 13,
    },
    errorText: {
        fontSize: 12,
        lineHeight: 17,
        fontWeight: '600',
        color: colors.error.dark,
    },
    messageText: {
        fontSize: 12,
        lineHeight: 17,
        fontWeight: '600',
        color: 'rgba(0,0,0,0.7)',
    },
});
