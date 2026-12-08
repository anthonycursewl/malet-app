import { appAlert } from '@/shared/services/alerts/appAlert';
import LayoutAuthenticated from "@/components/Layout/LayoutAuthenticated";
import TextMalet from "@/components/TextMalet/TextMalet";
import DeleteAccountSection from "@/components/account/DeleteAccountSection";
import UpdateSettingsCard from "@/components/app-update/UpdateSettingsCard";
import LanguageSwitcher from "@/components/i18n/LanguageSwitcher";
import VerificationBadge from "@/components/shared/VerificationBadge";
import {
  MALET_WEB_URL } from "@/shared/config/malet.config";
import { formatDate } from "@/shared/i18n/format";
import { useAccountStore } from "@/shared/stores/useAccountStore";
import { useAuthStore } from "@/shared/stores/useAuthStore";
import { usePreferencesStore } from "@/shared/stores/usePreferencesStore";
import { useWalletStore } from "@/shared/stores/useWalletStore";
import { spacing } from "@/shared/theme";
import { Feather } from "@expo/vector-icons";
import Constants from "expo-constants";
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import React,
  { useCallback,
  useEffect,
  useState } from "react";
import { useTranslation } from "react-i18next";
import {
    ActivityIndicator,
  Image,
  Linking,
  ScrollView,
  StyleSheet,
  Switch,
  TouchableOpacity,
  View
} from 'react-native';

/** Ofusca un correo para mostrarlo en la interfaz (mismo criterio que la web). */
function obfuscateEmail(email: string): string {
    const trimmed = email.trim();
    const atIndex = trimmed.lastIndexOf("@");
    if (atIndex <= 0) return trimmed;

    const local = trimmed.slice(0, atIndex);
    const domain = trimmed.slice(atIndex + 1);
    const dotIndex = domain.lastIndexOf(".");
    if (dotIndex <= 0) return trimmed;

    const domainName = domain.slice(0, dotIndex);
    const tld = domain.slice(dotIndex + 1);

    const localStart = local.slice(0, Math.min(2, local.length));
    const localEnd = local.length > 4 ? local.slice(-2) : "";
    const localMask = "*".repeat(
        Math.min(10, Math.max(4, local.length - localStart.length - localEnd.length))
    );

    const domainStart = domainName.slice(0, 1);
    const domainMask = "*".repeat(
        Math.min(8, Math.max(3, domainName.length - domainStart.length))
    );

    return `${localStart}${localMask}${localEnd}@${domainStart}${domainMask}.${tld}`;
}

function formatMemberSince(value: unknown): string {
    const date =
        value instanceof Date
            ? value
            : typeof value === "string" || typeof value === "number"
                ? new Date(value)
                : null;

    if (!date || Number.isNaN(date.getTime())) return "—";

    return formatDate(date, {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
}

interface SectionProps {
    title: string;
    children: React.ReactNode;
}

const Section = ({ title, children }: SectionProps) => (
    <View style={styles.section}>
        <TextMalet accessibilityRole="header" style={styles.sectionTitle}>
            {title}
        </TextMalet>
        {children}
    </View>
);

interface ReadOnlyRowProps {
    label: string;
    value: string;
    first?: boolean;
}

const ReadOnlyRow = ({ label, value, first = false }: ReadOnlyRowProps) => (
    <View
        style={[styles.row, !first && styles.rowBorder]}
        accessible
        accessibilityLabel={`${label}: ${value}`}
    >
        <TextMalet style={styles.rowLabel}>{label}</TextMalet>
        <TextMalet style={styles.rowValue} numberOfLines={1}>
            {value}
        </TextMalet>
    </View>
);

interface ActionRowProps {
    icon: React.ComponentProps<typeof Feather>["name"];
    label: string;
    hint?: string;
    onPress: () => void;
    first?: boolean;
}

const ActionRow = ({ icon, label, hint, onPress, first = false }: ActionRowProps) => (
    <TouchableOpacity
        style={[styles.actionRow, !first && styles.rowBorder]}
        onPress={onPress}
        activeOpacity={0.82}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={hint}
    >
        <View style={styles.preferenceIconWrap}>
            <Feather name={icon} size={16} color="#475569" />
        </View>
        <View style={styles.preferenceTextWrap}>
            <TextMalet style={styles.preferenceLabel}>{label}</TextMalet>
            {!!hint && <TextMalet style={styles.preferenceHint}>{hint}</TextMalet>}
        </View>
        <Feather name="chevron-right" size={17} color="#94a3b8" />
    </TouchableOpacity>
);

interface PreferenceRowProps {
    icon: React.ComponentProps<typeof Feather>["name"];
    label: string;
    hint: string;
    value: boolean;
    onValueChange: (value: boolean) => void;
    disabled?: boolean;
}

const PreferenceRow = ({
    icon,
    label,
    hint,
    value,
    onValueChange,
    disabled = false,
}: PreferenceRowProps) => (
    <View style={styles.preferenceRow}>
        <View style={styles.preferenceIconWrap}>
            <Feather name={icon} size={16} color="#475569" />
        </View>
        <View style={styles.preferenceTextWrap}>
            <TextMalet style={styles.preferenceLabel}>{label}</TextMalet>
            <TextMalet style={styles.preferenceHint}>{hint}</TextMalet>
        </View>
        <Switch
            value={value}
            onValueChange={onValueChange}
            disabled={disabled}
            accessibilityLabel={label}
            accessibilityHint={hint}
            accessibilityRole="switch"
            trackColor={{ false: "#cbd5e1", true: "#0f172a" }}
            thumbColor="#ffffff"
            ios_backgroundColor="#cbd5e1"
        />
    </View>
);

export default function SettingsScreen() {
    const { t } = useTranslation('settings');
    const user = useAuthStore((s) => s.user);
    const logout = useAuthStore((s) => s.logout);
    const logoutAccount = useAccountStore((s) => s.logoutAccount);
    const logoutWallet = useWalletStore((s) => s.logoutWallet);

    const sounds = usePreferencesStore((s) => s.sounds);
    const haptics = usePreferencesStore((s) => s.haptics);
    const preferencesLoading = usePreferencesStore((s) => s.loading);
    const loadPreferences = usePreferencesStore((s) => s.load);
    const setSounds = usePreferencesStore((s) => s.setSounds);
    const setHaptics = usePreferencesStore((s) => s.setHaptics);

    const [isLoggingOut, setIsLoggingOut] = useState(false);

    /** Abre una página pública de la web (privacidad, términos o borrado). */
    const openWebPage = useCallback((path: string) => {
        const base = MALET_WEB_URL.replace(/\/+$/, "");
        void WebBrowser.openBrowserAsync(`${base}${path}`);
    }, []);

    /** No hay pasarela de pago en la app: facturación se gestiona por correo. */
    const handleBilling = useCallback(() => {
        const subject = encodeURIComponent(t('billing.mailSubject'));
        void Linking.openURL(`mailto:hola@malet.app?subject=${subject}`).catch(
            () => {
                appAlert.alert(
                    t('billing.alertTitle'),
                    t('billing.alertMessage')
                );
            }
        );
    }, [t]);

    /** Tras borrar la cuenta el JWT ya no vale: limpia todo y vuelve al inicio. */
    const handleAccountDeleted = useCallback(async () => {
        try {
            await logoutAccount();
        } catch {
            // La sesión ya está invalidada en el servidor.
        }
        try {
            await logoutWallet();
        } catch {
            // Igual que arriba: solo importa limpiar el estado local.
        }
        await logout();
        router.replace("/");
    }, [logout, logoutAccount, logoutWallet]);

    useEffect(() => {
        void loadPreferences();
    }, [loadPreferences]);

    const handleLogoutApp = useCallback(async () => {
        setIsLoggingOut(true);
        try {
            await logoutAccount();
            await logoutWallet();
            await logout();
            router.replace("/");
        } catch {
            appAlert.alert(
                t('session.errorTitle'),
                t('session.errorMessage')
            );
        } finally {
            setIsLoggingOut(false);
        }
    }, [logout, logoutAccount, logoutWallet, t]);

    const handleLogout = useCallback(() => {
        appAlert.alert(
            t('session.confirmTitle'),
            t('session.confirmMessage'),
            [
                { text: t('common:actions.cancel'), style: "cancel" },
                {
                    text: t('session.logout'),
                    style: "destructive",
                    onPress: () => {
                        void handleLogoutApp();
                    },
                },
            ]
        );
    }, [handleLogoutApp, t]);

    const profileName = user?.name?.trim() || "—";
    const username = user?.username?.trim() || "—";
    const email = user?.email?.trim() || "";
    const memberSince = user?.id ? formatMemberSince(user.created_at) : "—";
    const appVersion = Constants.expoConfig?.version;

    return (
        <LayoutAuthenticated>
            <ScrollView
                style={styles.container}
                contentContainerStyle={styles.content}
                showsVerticalScrollIndicator={false}
            >
                <View style={styles.header}>
                    <TouchableOpacity
                        style={styles.backButton}
                        onPress={() => router.back()}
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

                <Section title={t('sections.account')}>
                    <View style={styles.card}>
                        <View style={styles.profileRow}>
                            <View style={styles.avatarWrap}>
                                {user?.avatar_url ? (
                                    <Image
                                        source={{ uri: user.avatar_url }}
                                        style={styles.avatarImage}
                                        resizeMode="cover"
                                        accessibilityIgnoresInvertColors
                                    />
                                ) : (
                                    <Feather name="user" size={22} color="#64748b" />
                                )}
                            </View>
                            <View style={styles.identityTextWrap}>
                                <View style={styles.nameRow}>
                                    <TextMalet
                                        style={styles.profileName}
                                        numberOfLines={1}
                                    >
                                        {profileName}
                                    </TextMalet>
                                    {!!user?.id && <VerificationBadge user={user} size={16} />}
                                </View>
                                <TextMalet style={styles.usernameText} numberOfLines={1}>
                                    @{username}
                                </TextMalet>
                            </View>
                        </View>

                        <ReadOnlyRow
                            label={t('account.email')}
                            value={email ? obfuscateEmail(email) : "—"}
                        />
                        <ReadOnlyRow label={t('account.memberSince')} value={memberSince} />
                    </View>
                    <TextMalet style={styles.sectionNote}>
                        {t('account.note')}
                    </TextMalet>
                    <DeleteAccountSection onDeleted={handleAccountDeleted} />
                </Section>

                <Section title={t('sections.billing')}>
                    <View style={styles.card}>
                        <ActionRow
                            icon="credit-card"
                            label={t('billing.label')}
                            hint={t('billing.hint')}
                            onPress={handleBilling}
                            first
                        />
                    </View>
                </Section>

                <Section title={t('sections.preferences')}>
                    <View style={styles.card}>
                        {preferencesLoading ? (
                            <View
                                style={styles.preferencesLoading}
                                accessible
                                accessibilityLabel={t('preferences.loading')}
                            >
                                <ActivityIndicator size="small" color="#64748b" />
                            </View>
                        ) : (
                            <>
                                <PreferenceRow
                                    icon="volume-2"
                                    label={t('preferences.sounds.label')}
                                    hint={t('preferences.sounds.hint')}
                                    value={sounds}
                                    onValueChange={setSounds}
                                    disabled={isLoggingOut}
                                />
                                <View style={styles.rowBorder} />
                                <PreferenceRow
                                    icon="smartphone"
                                    label={t('preferences.haptics.label')}
                                    hint={t('preferences.haptics.hint')}
                                    value={haptics}
                                    onValueChange={setHaptics}
                                    disabled={isLoggingOut}
                                />
                                <View style={styles.rowBorder} />
                                <LanguageSwitcher disabled={isLoggingOut} />
                            </>
                        )}
                    </View>
                </Section>

                <Section title={t('sections.appearance')}>
                    <View style={styles.card}>
                        <View style={styles.appearanceRow}>
                            <View style={styles.preferenceIconWrap}>
                                <Feather name="sun" size={16} color="#475569" />
                            </View>
                            <View style={styles.preferenceTextWrap}>
                                <TextMalet style={styles.preferenceLabel}>
                                    {t('appearance.currentTheme')}
                                </TextMalet>
                                <TextMalet style={styles.preferenceHint}>
                                    {t('appearance.darkComingSoon')}
                                </TextMalet>
                            </View>
                            <View
                                style={styles.themePill}
                                accessible
                                accessibilityLabel={t('appearance.currentThemeAccessibility')}
                            >
                                <TextMalet style={styles.themePillText}>
                                    {t('appearance.light')}
                                </TextMalet>
                            </View>
                        </View>
                    </View>
                </Section>

                <Section title={t('sections.updates')}>
                    <UpdateSettingsCard />
                </Section>

                <Section title={t('sections.apiAccess')}>
                    <View style={styles.card}>
                        <ActionRow
                            icon="key"
                            label={t('apiAccess.label')}
                            hint={t('apiAccess.hint')}
                            // `as never`: las rutas tipadas de expo-router se
                            // regeneran al arrancar el bundler.
                            onPress={() => router.push("/settings/api-tokens" as never)}
                            first
                        />
                    </View>
                </Section>

                <Section title={t('sections.legal')}>
                    <View style={styles.card}>
                        <ActionRow
                            icon="shield"
                            label={t('legal.privacy')}
                            onPress={() => openWebPage("/privacy")}
                            first
                        />
                        <ActionRow
                            icon="file-text"
                            label={t('legal.terms')}
                            onPress={() => openWebPage("/terms")}
                        />
                        <ActionRow
                            icon="trash-2"
                            label={t('legal.deleteWeb')}
                            hint={t('legal.deleteWebHint')}
                            onPress={() => openWebPage("/account-deletion")}
                        />
                    </View>
                </Section>

                <Section title={t('sections.session')}>
                    <TouchableOpacity
                        style={[
                            styles.logoutButton,
                            isLoggingOut && styles.logoutButtonDisabled,
                        ]}
                        onPress={handleLogout}
                        disabled={isLoggingOut}
                        activeOpacity={0.82}
                        accessibilityRole="button"
                        accessibilityLabel={t('session.logout')}
                        accessibilityState={{ disabled: isLoggingOut }}
                    >
                        {isLoggingOut ? (
                            <ActivityIndicator size="small" color="#b91c1c" />
                        ) : (
                            <Feather name="log-out" size={17} color="#b91c1c" />
                        )}
                        <TextMalet style={styles.logoutText}>
                            {isLoggingOut ? t('session.loggingOut') : t('session.logout')}
                        </TextMalet>
                    </TouchableOpacity>
                </Section>

                {!!appVersion && (
                    <TextMalet style={styles.versionText}>
                        {t('version', { version: appVersion })}
                    </TextMalet>
                )}
                <TextMalet style={styles.poweredText}>
                    {t('poweredBy')}
                </TextMalet>
            </ScrollView>
        </LayoutAuthenticated>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#ffffff",
    },
    content: {
        paddingBottom: spacing.xlarge,
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingVertical: spacing.small,
        marginBottom: spacing.small,
    },
    backButton: {
        width: 38,
        height: 38,
        borderRadius: 19,
        borderWidth: 1,
        borderColor: "#e2e8f0",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#ffffff",
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: "700",
        color: "#0f172a",
    },
    headerSpacer: {
        width: 38,
        height: 38,
    },
    section: {
        marginBottom: spacing.large,
    },
    sectionTitle: {
        fontSize: 12,
        fontWeight: "700",
        color: "#64748b",
        textTransform: "uppercase",
        letterSpacing: 0.6,
        marginBottom: spacing.small,
        marginLeft: 2,
    },
    sectionNote: {
        marginTop: spacing.small,
        marginLeft: 2,
        fontSize: 12,
        lineHeight: 16,
        color: "#94a3b8",
    },
    card: {
        borderWidth: 1,
        borderColor: "#e2e8f0",
        borderRadius: 14,
        backgroundColor: "#ffffff",
        overflow: "hidden",
    },
    profileRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingHorizontal: 14,
        paddingVertical: 14,
    },
    actionRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingHorizontal: 14,
        paddingVertical: 13,
    },
    avatarWrap: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: "#f1f5f9",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
    },
    avatarImage: {
        width: "100%",
        height: "100%",
    },
    identityTextWrap: {
        flex: 1,
    },
    nameRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
    },
    profileName: {
        flexShrink: 1,
        fontSize: 16,
        fontWeight: "600",
        color: "#0f172a",
    },
    usernameText: {
        marginTop: 2,
        fontSize: 13,
        color: "#64748b",
    },
    row: {
        paddingHorizontal: 14,
        paddingVertical: 12,
    },
    rowBorder: {
        borderTopWidth: 1,
        borderTopColor: "#f1f5f9",
    },
    rowLabel: {
        fontSize: 12,
        color: "#64748b",
    },
    rowValue: {
        marginTop: 3,
        fontSize: 15,
        color: "#0f172a",
    },
    preferenceRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingHorizontal: 14,
        paddingVertical: 12,
    },
    preferenceIconWrap: {
        width: 32,
        height: 32,
        borderRadius: 8,
        backgroundColor: "#f8fafc",
        alignItems: "center",
        justifyContent: "center",
    },
    preferenceTextWrap: {
        flex: 1,
    },
    preferenceLabel: {
        fontSize: 15,
        color: "#0f172a",
    },
    preferenceHint: {
        marginTop: 2,
        fontSize: 12,
        lineHeight: 16,
        color: "#64748b",
    },
    preferencesLoading: {
        paddingVertical: spacing.large,
        alignItems: "center",
        justifyContent: "center",
    },
    appearanceRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingHorizontal: 14,
        paddingVertical: 12,
    },
    themePill: {
        borderRadius: 999,
        borderWidth: 1,
        borderColor: "#e2e8f0",
        backgroundColor: "#f8fafc",
        paddingHorizontal: 10,
        paddingVertical: 4,
    },
    themePillText: {
        fontSize: 12,
        fontWeight: "600",
        color: "#475569",
    },
    logoutButton: {
        minHeight: 48,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: "#fecaca",
        backgroundColor: "#ffffff",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        paddingHorizontal: spacing.medium,
    },
    logoutButtonDisabled: {
        opacity: 0.6,
    },
    logoutText: {
        fontSize: 15,
        fontWeight: "600",
        color: "#b91c1c",
    },
    versionText: {
        textAlign: "center",
        fontSize: 12,
        color: "#94a3b8",
    },
    poweredText: {
        textAlign: "center",
        fontSize: 11,
        color: "#94a3b8",
        marginTop: 3,
        fontStyle: "italic",
    },
});
