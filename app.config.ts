import type { ConfigContext, ExpoConfig } from 'expo/config';

import appJson from './app.json';

/**
 * Variantes de build:
 * - `playstore`: AAB para Google Play. Sin updater nativo ni permisos de
 *   instalación de APK.
 * - `sideload`: APK de distribución interna. Incluye el updater propio.
 *
 * El valor por defecto es `playstore` porque cualquier build que no declare
 * variante debe ser apta para tienda. En desarrollo local (`expo start`) da
 * igual la variante, pero se puede forzar `APP_VARIANT=sideload`.
 */
type AppVariant = 'sideload' | 'playstore';

const ANDROID_PACKAGE = 'com.cursewlx.maletapp';
const IOS_BUNDLE_ID = 'com.cursewlx.maletapp';
const APP_LINKS_HOST = 'malet.app';
const PLAY_STORE_URL = `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE}`;
const ACCOUNT_DELETION_URL = 'https://malet.app/account-deletion';
const PRIVACY_POLICY_URL = 'https://malet.app/privacy';

/**
 * Rutas web que abren la app (App Links / Universal Links).
 *
 * `/n/:slug` y `/p/:token` son lectores de notas. `/login`, `/register` y
 * `/app` son destinos de redirección para enlaces generales de la web.
 */
const APP_LINK_PATH_PREFIXES = [
    '/n/',
    '/p/',
    '/login',
    '/register',
    '/app',
];

const rawVariant = (
    process.env.APP_VARIANT ??
    process.env.EXPO_PUBLIC_APP_VARIANT ??
    ''
).trim().toLowerCase();

const appVariant: AppVariant = rawVariant === 'sideload' ? 'sideload' : 'playstore';
const isSideload = appVariant === 'sideload';

/** `autoIncrement` de EAS inyecta ANDROID_VERSION_CODE; si no viene, se omite. */
function resolveVersionCode(): number | undefined {
    const raw = process.env.ANDROID_VERSION_CODE?.trim();
    if (!raw) return undefined;
    if (!/^\d+$/.test(raw) || Number(raw) <= 0) {
        console.warn(
            `[app.config] ANDROID_VERSION_CODE="${raw}" no es un entero positivo; se ignora.`
        );
        return undefined;
    }
    return Number(raw);
}

const importedConfig = appJson.expo as ExpoConfig;

const basePlugins = importedConfig.plugins ?? [];

const plugins = basePlugins.map((plugin) => {
    const pluginName = Array.isArray(plugin) ? plugin[0] : plugin;
    const options = Array.isArray(plugin) ? (plugin[1] as Record<string, unknown>) : {};

    if (pluginName === 'expo-camera') {
        return [
            'expo-camera',
            {
                ...options,
                // La app solo escanea QR: sin micrófono no se declara RECORD_AUDIO.
                recordAudioAndroid: false,
            },
        ] as [string, Record<string, unknown>];
    }

    if (pluginName === 'expo-image-picker') {
        return [
            'expo-image-picker',
            {
                ...options,
                // El plugin declara RECORD_AUDIO por defecto. No lo necesitamos:
                // solo elegimos imágenes de la galería.
                microphonePermission: false,
            },
        ] as [string, Record<string, unknown>];
    }

    return plugin;
});

// El template de Expo SDK 57 usa Gradle 9.3.1, afectado por
// GHSA-586q-8676-p43g. Forzamos la versión parcheada en todas las variantes.
plugins.push('./plugins/withAndroidGradleVersion');

if (isSideload) {
    // El updater se encarga de descargar e instalar APKs. Solo en sideload.
    plugins.push('./plugins/withAndroidUpdater');
}

/**
 * Permisos que se retiran del manifiesto final aunque una librería los declare.
 *
 * - WRITE_EXTERNAL_STORAGE: la app escribe solo en almacenamiento interno
 *   (expo-file-system). Ninguna feature necesita escribir en almacenamiento
 *   compartido.
 * - REQUEST_INSTALL_PACKAGES: prohibido en Google Play. Solo la variante
 *   sideload puede instalarlo, y allí no se bloquea.
 *
 * READ_EXTERNAL_STORAGE se conserva a propósito: expo-image-picker lo usa en
 * Android 12 o inferior (maxSdkVersion=32) y varias pantallas piden permiso de
 * galería antes de abrir el selector. Bloquearlo rompería la selección de
 * imágenes en dispositivos antiguos. En Android 13+ no se declara ni se pide.
 */
const blockedPermissions = ['android.permission.WRITE_EXTERNAL_STORAGE'];
if (!isSideload) {
    blockedPermissions.push('android.permission.REQUEST_INSTALL_PACKAGES');
}

const versionCode = resolveVersionCode();

export default function getConfig({ config: staticConfig }: ConfigContext): ExpoConfig {
    // Se parte del app.json que Expo ya cargó (`staticConfig`) y se refuerza
    // con el import explícito para que ambos queden siempre sincronizados.
    const baseConfig: ExpoConfig = {
        ...(staticConfig as ExpoConfig),
        ...importedConfig,
    };

    return {
        ...baseConfig,
        ios: {
            ...baseConfig.ios,
            bundleIdentifier:
                baseConfig.ios?.bundleIdentifier ?? IOS_BUNDLE_ID,
            // Universal Links: la web valida esta app con
            // https://malet.app/.well-known/apple-app-site-association.
            associatedDomains: Array.from(
                new Set([
                    ...(baseConfig.ios?.associatedDomains ?? []),
                    `applinks:${APP_LINKS_HOST}`,
                ])
            ),
        },
        android: {
            ...baseConfig.android,
            package: ANDROID_PACKAGE,
            ...(versionCode !== undefined ? { versionCode } : {}),
            // Permisos realmente usados. El resto llega por las librerías y se
            // filtra con blockedPermissions.
            permissions: [
                'android.permission.INTERNET',
                'android.permission.CAMERA',
                'android.permission.USE_BIOMETRIC',
                'android.permission.POST_NOTIFICATIONS',
            ],
            blockedPermissions,
            // Datos financieros: no se incluyen en backups automáticos de Android.
            allowBackup: false,
            // App Links verificados: el sistema abre la app sin mostrar el
            // selector del navegador. La verificación usa
            // https://malet.app/.well-known/assetlinks.json.
            intentFilters: [
                {
                    action: 'VIEW',
                    autoVerify: true,
                    data: APP_LINK_PATH_PREFIXES.map((pathPrefix) => ({
                        scheme: 'https',
                        host: APP_LINKS_HOST,
                        pathPrefix,
                    })),
                    category: ['BROWSABLE', 'DEFAULT'],
                },
            ],
        },
        plugins,
        extra: {
            ...baseConfig.extra,
            appVariant,
            updateMode: appVariant,
            playStoreUrl: PLAY_STORE_URL,
            accountDeletionUrl: ACCOUNT_DELETION_URL,
            privacyPolicyUrl: PRIVACY_POLICY_URL,
        },
    };
}
