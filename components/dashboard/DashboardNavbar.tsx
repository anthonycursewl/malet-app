import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import {
    ArrowLeftRight,
    ChevronUp,
    Plus,
    ShoppingCart,
} from 'lucide-react-native';
import { memo, useEffect, useState } from 'react';
import type { RefObject } from 'react';
import {
    Animated,
    Image,
    Modal,
    Platform,
    StyleSheet,
    TouchableOpacity,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import AsciiIcon from '@/components/dashboard/AsciiIcon';
import type { AsciiIconName } from '@/components/dashboard/AsciiIcon';
import TextMalet from '@/components/TextMalet/TextMalet';
import { useAuthStore } from '@/shared/stores/useAuthStore';

type GlassModule = typeof import('expo-glass-effect');

let glassModule: GlassModule | null = null;
let canUseNativeGlass = false;

// El módulo nativo solo existe en iOS 26+ y en binarios que lo incluyan.
// Si falla, se mantiene el fallback de BlurView + gradientes.
if (Platform.OS === 'ios') {
    try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        glassModule = require('expo-glass-effect') as GlassModule;
        canUseNativeGlass =
            glassModule.isLiquidGlassAvailable() &&
            glassModule.isGlassEffectAPIAvailable();
    } catch {
        canUseNativeGlass = false;
    }
}

interface NavItem {
    key: string;
    route?: string;
    icon?: typeof ArrowLeftRight;
    ascii?: AsciiIconName;
}

const ITEMS: NavItem[] = [
    {
        key: 'more',
        icon: ChevronUp,
    },
    {
        key: 'sales',
        route: '/cuaderno',
        icon: ShoppingCart,
    },
    {
        key: 'create',
        route: '/wallet/add',
        icon: Plus,
    },
    {
        key: 'transactions',
        route: '/wallet/transactions/getAllTransaction',
        icon: ArrowLeftRight,
    },
    {
        key: 'profile',
        route: '/profile',
    },
];

const MORE_ITEMS: NavItem[] = [
    {
        key: 'notes',
        route: '/notes',
        ascii: 'notes',
    },
    {
        key: 'subscriptions',
        route: '/subscriptions',
        ascii: 'subscriptions',
    },
    {
        key: 'tags',
        route: '/tags',
        ascii: 'tags',
    },
    {
        key: 'ai',
        route: '/ai',
        ascii: 'ai',
    },
    {
        key: 'calculator',
        route: '/calculator',
        ascii: 'calculator',
    },
];

interface DashboardNavbarProps {
    /** En Android, expo-blur necesita el View que hay detrás para difuminarlo. */
    blurTarget?: RefObject<View | null>;
}

/**
 * Barra inferior flotante con efecto liquid glass. El botón central de crear
 * transacción queda elevado y el resto funciona como accesos rápidos.
 */
const DashboardNavbar = memo(function DashboardNavbar({
    blurTarget,
}: DashboardNavbarProps) {
    const { t } = useTranslation('dashboard');
    const insets = useSafeAreaInsets();
    const user = useAuthStore((s) => s.user);
    const [moreOpen, setMoreOpen] = useState(false);
    const [menuAnim] = useState(() => new Animated.Value(0));
    const NativeGlassView =
        canUseNativeGlass && glassModule ? glassModule.GlassView : null;
    const navbarBottom = Math.max(insets.bottom, 10) + 8;

    useEffect(() => {
        if (!moreOpen) {
            menuAnim.setValue(0);
            return;
        }

        menuAnim.setValue(0);
        Animated.spring(menuAnim, {
            toValue: 1,
            useNativeDriver: true,
            bounciness: 4,
            speed: 16,
        }).start();
    }, [menuAnim, moreOpen]);

    const menuTranslateY = menuAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [38, 0],
    });
    const menuScale = menuAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [0.82, 1],
    });

    return (
        <>
        <View
            pointerEvents="box-none"
            style={[styles.wrapper, { bottom: navbarBottom }]}
        >
            <View style={styles.shadow}>
                <View
                    style={[
                        styles.glass,
                        canUseNativeGlass && styles.nativeGlass,
                    ]}
                >
                    {NativeGlassView ? (
                        <NativeGlassView
                            glassEffectStyle="regular"
                            colorScheme="light"
                            isInteractive
                            style={StyleSheet.absoluteFill}
                            pointerEvents="none"
                        />
                    ) : (
                        <>
                            <BlurView
                                blurTarget={blurTarget}
                                intensity={88}
                                tint="systemUltraThinMaterialLight"
                                blurMethod={
                                    Platform.OS === 'android'
                                        ? 'dimezisBlurViewSdk31Plus'
                                        : undefined
                                }
                                blurReductionFactor={3}
                                style={StyleSheet.absoluteFill}
                                pointerEvents="none"
                            />
                            <LinearGradient
                                colors={[
                                    'rgba(255,255,255,0.34)',
                                    'rgba(255,255,255,0.04)',
                                    'rgba(255,255,255,0.19)',
                                ]}
                                locations={[0, 0.5, 1]}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                                style={StyleSheet.absoluteFill}
                                pointerEvents="none"
                            />
                            <LinearGradient
                                colors={[
                                    'rgba(198,220,255,0.14)',
                                    'rgba(255,255,255,0.01)',
                                    'rgba(255,214,235,0.08)',
                                ]}
                                locations={[0, 0.5, 1]}
                                start={{ x: 1, y: 0 }}
                                end={{ x: 0, y: 1 }}
                                style={StyleSheet.absoluteFill}
                                pointerEvents="none"
                            />
                            <LinearGradient
                                colors={[
                                    'rgba(0,0,0,0)',
                                    'rgba(0,0,0,0.075)',
                                ]}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 0, y: 1 }}
                                style={styles.bottomShade}
                                pointerEvents="none"
                            />
                            <View style={styles.highlight} pointerEvents="none" />
                            <View style={styles.rim} pointerEvents="none" />
                        </>
                    )}

                    <View style={styles.items}>
                        {ITEMS.map((item) => {
                            const Icon = item.icon;
                            const isCreate = item.key === 'create';

                            return (
                                <TouchableOpacity
                                    key={item.key}
                                    style={styles.item}
                                    activeOpacity={0.66}
                                    accessibilityLabel={
                                        t(`nav.${item.key}`)
                                    }
                                    accessibilityRole="button"
                                    onPress={() => {
                                        if (item.key === 'more') {
                                            setMoreOpen(true);
                                            return;
                                        }
                                        if (item.route) {
                                            router.push(item.route as any);
                                        }
                                    }}
                                >
                                    {isCreate ? (
                                        <View style={styles.createButton}>
                                            <LinearGradient
                                                colors={[
                                                    '#252b35',
                                                    '#050607',
                                                ]}
                                                start={{ x: 0, y: 0 }}
                                                end={{ x: 1, y: 1 }}
                                                style={StyleSheet.absoluteFill}
                                                pointerEvents="none"
                                            />
                                            <Plus
                                                size={23}
                                                color="#fff"
                                                strokeWidth={2.4}
                                            />
                                        </View>
                                    ) : item.key === 'profile' ? (
                                        <Image
                                            source={
                                                user?.avatar_url
                                                    ? { uri: user.avatar_url }
                                                    : require('@/assets/images/placeholders/placeholder_avatar.png')
                                            }
                                            style={styles.avatar}
                                        />
                                    ) : Icon ? (
                                        <Icon
                                            size={21}
                                            color="rgba(20,20,20,0.76)"
                                            strokeWidth={1.9}
                                        />
                                    ) : null}
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </View>
            </View>
        </View>

        <Modal
            visible={moreOpen}
            transparent
            animationType="fade"
            statusBarTranslucent
            onRequestClose={() => setMoreOpen(false)}
        >
            <View style={styles.moreOverlay}>
                <TouchableOpacity
                    style={StyleSheet.absoluteFill}
                    activeOpacity={1}
                    onPress={() => setMoreOpen(false)}
                    accessibilityRole="button"
                    accessibilityLabel={t('nav.closeMore')}
                />

                <Animated.View
                    style={[
                        styles.moreMenu,
                        {
                            bottom: navbarBottom + 72,
                            opacity: menuAnim,
                            transform: [
                                { translateY: menuTranslateY },
                                { scale: menuScale },
                            ],
                        },
                    ]}
                    accessibilityViewIsModal
                >
                    <TextMalet style={styles.moreTitle}>
                        {t('nav.moreTitle')}
                    </TextMalet>
                    <View style={styles.moreGrid}>
                        {MORE_ITEMS.map((item) => {
                            return (
                                <TouchableOpacity
                                    key={item.key}
                                    style={styles.moreItem}
                                    activeOpacity={0.75}
                                    onPress={() => {
                                        setMoreOpen(false);
                                        if (item.route) {
                                            router.push(item.route as any);
                                        }
                                    }}
                                >
                                    <View style={styles.moreIcon}>
                                        {item.ascii ? (
                                            <AsciiIcon
                                                name={item.ascii}
                                                size={3}
                                            />
                                        ) : null}
                                    </View>
                                    <TextMalet style={styles.moreLabel}>
                                        {t(`nav.${item.key}`)}
                                    </TextMalet>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </Animated.View>
            </View>
        </Modal>
        </>
    );
});

export default DashboardNavbar;

const styles = StyleSheet.create({
    wrapper: {
        position: 'absolute',
        left: 16,
        right: 16,
        zIndex: 200,
    },
    shadow: {
        borderRadius: 30,
        backgroundColor: 'rgba(255,255,255,0.01)',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.2,
        shadowRadius: 24,
        elevation: 18,
    },
    glass: {
        height: 60,
        borderRadius: 30,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.64)',
        backgroundColor: 'rgba(255,255,255,0.1)',
    },
    nativeGlass: {
        backgroundColor: 'transparent',
        borderColor: 'transparent',
    },
    highlight: {
        position: 'absolute',
        top: 0,
        left: 22,
        right: 22,
        height: 1.5,
        backgroundColor: 'rgba(255,255,255,0.92)',
    },
    rim: {
        position: 'absolute',
        top: 1,
        left: 1,
        right: 1,
        bottom: 1,
        borderRadius: 29,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.18)',
    },
    bottomShade: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: 12,
    },
    items: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 6,
    },
    item: {
        flex: 1,
        height: '100%',
        alignItems: 'center',
        justifyContent: 'center',
    },
    avatar: {
        width: 37,
        height: 37,
        borderRadius: 18.5,
        backgroundColor: '#f1f1f1',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.9)',
    },
    createButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 5 },
        shadowOpacity: 0.24,
        shadowRadius: 8,
        elevation: 8,
    },
    moreOverlay: {
        flex: 1,
        justifyContent: 'flex-end',
        backgroundColor: 'rgba(15, 23, 42, 0.12)',
    },
    moreMenu: {
        position: 'absolute',
        left: 16,
        right: 16,
        padding: 14,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.7)',
        borderRadius: 22,
        backgroundColor: 'rgba(255,255,255,0.97)',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 14 },
        shadowOpacity: 0.18,
        shadowRadius: 28,
        elevation: 16,
        transformOrigin: 'bottom',
    },
    moreTitle: {
        marginBottom: 10,
        color: '#71717a',
        fontSize: 12.5,
        fontWeight: '500',
    },
    moreGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    moreItem: {
        flexBasis: '48%',
        flexGrow: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 9,
        paddingHorizontal: 10,
        paddingVertical: 10,
        borderWidth: 1,
        borderColor: '#ececef',
        borderRadius: 12,
        backgroundColor: '#ffffff',
    },
    moreIcon: {
        width: 30,
        height: 30,
        borderRadius: 9,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#f4f4f5',
    },
    moreLabel: {
        flexShrink: 1,
        color: '#18181b',
        fontSize: 12.5,
        fontWeight: '600',
    },
});
