import { appAlert } from '@/shared/services/alerts/appAlert';
import LayoutAuthenticated from "@/components/Layout/LayoutAuthenticated";
import UpdatesModal from "@/components/Modals/UpdatesModal/UpdatesModal";
import TextMalet from "@/components/TextMalet/TextMalet";
import VerificationBadge from "@/components/shared/VerificationBadge";
import {
  useAccountStore } from "@/shared/stores/useAccountStore";
import { useAuthStore } from "@/shared/stores/useAuthStore";
import { useWalletStore } from "@/shared/stores/useWalletStore";
import { useNotesPrefetch } from "@/shared/hooks/useNotesPrefetch";
import { spacing } from "@/shared/theme";
import IconAt from "@/svgs/dashboard/IconAt";
import { Feather } from "@expo/vector-icons";
import Constants from "expo-constants";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React,
  { useCallback,
  useMemo,
  useState } from "react";
import { useTranslation } from "react-i18next";
import {
    ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View
} from 'react-native';

type OptionTone = "default" | "danger";

/** Reemplazo tipado de `StyleSheet.absoluteFillObject` para RN 0.86. */
const ABSOLUTE_FILL_OBJECT = {
    position: "absolute" as const,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
};

interface OptionBlockProps {
    icon: React.ComponentProps<typeof Feather>["name"];
    title: string;
    subtitle: string;
    onPress: () => void;
    tone?: OptionTone;
    disabled?: boolean;
}

const OptionBlock = ({
    icon,
    title,
    subtitle,
    onPress,
    tone = "default",
    disabled = false,
}: OptionBlockProps) => {
    const iconColor = tone === "danger" ? "#b91c1c" : "#0f172a";

    return (
        <TouchableOpacity
            style={[
                styles.optionBlock,
                disabled && styles.optionBlockDisabled,
                tone === "danger" && styles.optionBlockDanger,
            ]}
            activeOpacity={0.82}
            onPress={onPress}
            disabled={disabled}
        >
            <View style={styles.optionHeader}>
                <View style={styles.optionIconWrap}>
                    <Feather name={icon} size={17} color={iconColor} />
                </View>
            </View>

            <TextMalet style={[styles.optionTitle, tone === "danger" && styles.optionTitleDanger]} numberOfLines={2}>
                {title}
            </TextMalet>
            <TextMalet style={styles.optionSubtitle} numberOfLines={2}>
                {subtitle}
            </TextMalet>
        </TouchableOpacity>
    );
};

export default function ProfileView() {
    useNotesPrefetch();
    const { t } = useTranslation('profile');
    const user = useAuthStore(s => s.user);
    const logout = useAuthStore(s => s.logout);
    const logoutAccount = useAccountStore(s => s.logoutAccount);
    const logoutWallet = useWalletStore(s => s.logoutWallet);

    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const [updatesVisible, setUpdatesVisible] = useState(false);

    const handleLogoutApp = useCallback(async () => {
        setIsLoggingOut(true);
        await logoutAccount();
        await logoutWallet();
        await logout();
        setIsLoggingOut(false);
        router.replace("/");
    }, [logout, logoutAccount, logoutWallet]);

    const handleLogout = useCallback(() => {
        appAlert.alert(t('index.logoutAlert.title'), t('index.logoutAlert.message'), [
            { text: t('index.logoutAlert.cancel'), style: "cancel" },
            {
                text: t('index.logoutAlert.confirm'),
                style: "destructive",
                onPress: () => {
                    handleLogoutApp();
                },
            },
        ]);
    }, [handleLogoutApp, t]);

    const profileName = user?.name?.trim() || t('index.defaultName');
    const username = user?.username?.trim() || t('index.defaultUsername');
    const appVersion = Constants.expoConfig?.version ?? '1.0.0';

    const options = useMemo(
        () => [
            {
                id: "edit",
                icon: "user" as const,
                title: t('index.options.edit.title'),
                subtitle: t('index.options.edit.subtitle'),
                onPress: () => router.push("/profile/edit"),
            },
            {
                id: "ai",
                icon: "message-circle" as const,
                title: t('index.options.ai.title'),
                subtitle: t('index.options.ai.subtitle'),
                onPress: () => router.push("/ai" as any),
            },
            {
                id: "calculator",
                icon: "hash" as const,
                title: t('index.options.calculator.title'),
                subtitle: t('index.options.calculator.subtitle'),
                onPress: () => router.push("/calculator" as any),
            },
            {
                id: "garzon",
                icon: "grid" as const,
                title: t('index.options.garzon.title'),
                subtitle: t('index.options.garzon.subtitle'),
                onPress: () => router.push("/garzon" as any),
            },
            {
                id: "garzon-wallet",
                icon: "credit-card" as const,
                title: t('index.options.garzonWallet.title'),
                subtitle: t('index.options.garzonWallet.subtitle'),
                onPress: () => router.push("/garzon/wallet" as any),
            },
            {
                id: "cuaderno",
                icon: "shopping-cart" as const,
                title: t('index.options.sales.title'),
                subtitle: t('index.options.sales.subtitle'),
                onPress: () => router.push("/cuaderno" as any),
            },
            {
                id: "notes",
                icon: "file-text" as const,
                title: t('index.options.notes.title'),
                subtitle: t('index.options.notes.subtitle'),
                onPress: () => router.push("/notes" as any),
            },
            {
                id: "subscriptions",
                icon: "repeat" as const,
                title: t('index.options.subscriptions.title'),
                subtitle: t('index.options.subscriptions.subtitle'),
                onPress: () => router.push("/subscriptions" as any),
            },
            {
                id: "tags",
                icon: "tag" as const,
                title: t('index.options.tags.title'),
                subtitle: t('index.options.tags.subtitle'),
                onPress: () => router.push("/tags" as any),
            },
            {
                id: "updates",
                icon: "bell" as const,
                title: t('index.options.updates.title'),
                subtitle: t('index.options.updates.subtitle'),
                onPress: () => setUpdatesVisible(true),
            },
            {
                id: "settings",
                icon: "settings" as const,
                title: t('index.options.settings.title'),
                subtitle: t('index.options.settings.subtitle'),
                onPress: () => router.push("/settings" as any),
            },
            {
                id: "logout",
                icon: "log-out" as const,
                title: isLoggingOut
                    ? t('index.options.logout.titleBusy')
                    : t('index.options.logout.title'),
                subtitle: t('index.options.logout.subtitle'),
                onPress: handleLogout,
                tone: "danger" as OptionTone,
                disabled: isLoggingOut,
            },
        ],
        [handleLogout, isLoggingOut, t]
    );

    return (
        <LayoutAuthenticated>
            <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
                <View style={styles.hero}>
                    <View style={styles.banner}>
                        {user?.banner_url ? (
                            <Image
                                source={{ uri: user.banner_url }}
                                style={[styles.bannerImage]}
                                resizeMode="cover"
                            />
                        ) : (
                            <LinearGradient
                                colors={["#7ea5da", "#5baafa"]}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                                style={ABSOLUTE_FILL_OBJECT}
                            />
                        )}
                        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                            <Feather name="arrow-left" size={16} color="#0f172a" />
                            <TextMalet style={styles.backText}>{t('index.back')}</TextMalet>
                        </TouchableOpacity>
                    </View>

                    <View style={styles.identityRow}>
                        <View style={styles.avatarRing}>
                            {user?.avatar_url ? (
                                <Image source={{ uri: user.avatar_url }} style={styles.avatarImage} resizeMode="cover" />
                            ) : (
                                <IconAt width={32} height={32} fill="#0f172a" />
                            )}
                        </View>

                        <View style={styles.identityTextWrap}>
                            <View style={styles.nameRow}>
                                <TextMalet style={styles.profileName}>{profileName}</TextMalet>
                                <VerificationBadge user={user} size={18} />
                            </View>
                            <TextMalet style={styles.usernameText}>@{username}</TextMalet>
                        </View>
                    </View>
                </View>

                <View style={styles.optionsSection}>
                    <TextMalet style={styles.sectionTitle}>{t('index.optionsTitle')}</TextMalet>
                    <View style={styles.optionsGrid}>
                        {options.map((option) => (
                            <OptionBlock
                                key={option.id}
                                icon={option.icon}
                                title={option.title}
                                subtitle={option.subtitle}
                                onPress={option.onPress}
                                tone={option.tone}
                                disabled={option.disabled}
                            />
                        ))}
                    </View>
                </View>

                <TextMalet style={styles.versionText}>
                    {t('index.version', { version: appVersion })}
                </TextMalet>
                <TextMalet style={styles.poweredText}>
                    {t('common:states.poweredBy')}
                </TextMalet>
                <View style={{ height: spacing.xlarge }} />
            </ScrollView>

            {isLoggingOut && (
                <View style={styles.loggingOverlay}>
                    <ActivityIndicator size="small" color="#0f172a" />
                </View>
            )}

            <UpdatesModal visible={updatesVisible} onClose={() => setUpdatesVisible(false)} />
        </LayoutAuthenticated>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#ffffff",
        paddingHorizontal: spacing.xsmall,
    },
    backButton: {
        position: "absolute",
        top: 10,
        left: 10,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 8,
        paddingVertical: 5,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.75)",
        backgroundColor: "rgba(255,255,255,0.86)",
    },
    backText: {
        fontSize: 13,
        color: "#334155",
        fontWeight: "600",
    },
    hero: {
        marginHorizontal: -spacing.xsmall,
        marginBottom: spacing.large,
    },
    banner: {
        width: "100%",
        aspectRatio: 2.1,
        minHeight: 150,
        borderRadius: 16,
        overflow: "hidden",
        backgroundColor: "#f8fafc",
    },
    bannerImage: {
        ...ABSOLUTE_FILL_OBJECT,
        width: "100%",
        height: "100%",
    },
    bannerImageFaded: {
        opacity: 0.4,
    },
    identityRow: {
        marginTop: -26,
        paddingHorizontal: 10,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
    },
    avatarRing: {
        width: 74,
        height: 74,
        borderRadius: 37,
        borderWidth: 3,
        borderColor: "#ffffff",
        backgroundColor: "#f8fafc",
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
        paddingTop: 8,
        paddingHorizontal: 12,
        paddingVertical: 8,
        backgroundColor: "rgb(255, 255, 255)",
        borderRadius: 12,
    },
    nameRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        marginBottom: 1,
    },
    profileName: {
        fontSize: 18,
        lineHeight: 24,
        fontWeight: "500",
        color: "#0f172a",
    },
    usernameText: {
        marginTop: 0,
        fontSize: 12,
        color: "#475569",
        fontWeight: "400",
    },
    optionsSection: {
        marginBottom: spacing.large,
    },
    sectionTitle: {
        fontSize: 13,
        fontWeight: "700",
        color: "#64748b",
        textTransform: "uppercase",
        letterSpacing: 0.6,
        marginBottom: spacing.small,
    },
    optionsGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-between",
        rowGap: 8,
    },
    optionBlock: {
        width: "48.5%",
        borderRadius: 14,
        borderWidth: 1,
        borderColor: "#e2e8f0",
        backgroundColor: "transparent",
        paddingHorizontal: 10,
        paddingVertical: 9,
        minHeight: 108,
    },
    optionBlockDisabled: {
        opacity: 0.7,
    },
    optionBlockDanger: {
        borderColor: "#fecaca",
    },
    optionHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: 10,
    },
    optionIconWrap: {
        width: 30,
        height: 30,
        borderRadius: 8,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#f8fafc",
    },
    optionTitle: {
        fontSize: 14,
        lineHeight: 18,
        color: "#0f172a",
        fontWeight: "700",
    },
    optionTitleDanger: {
        color: "#b91c1c",
    },
    optionSubtitle: {
        marginTop: 3,
        fontSize: 12,
        lineHeight: 16,
        color: "#64748b",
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
    loggingOverlay: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "rgba(255,255,255,0.25)",
    },
});
