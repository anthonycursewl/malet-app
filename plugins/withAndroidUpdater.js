const fs = require('fs');
const path = require('path');
const {
  AndroidConfig,
  withAndroidManifest,
  withDangerousMod,
} = require('expo/config-plugins');

const INSTALL_PERMISSION = 'android.permission.REQUEST_INSTALL_PACKAGES';
const PROVIDER_NAME = 'expo.modules.maletupdater.MaletUpdaterFileProvider';
const PROVIDER_AUTHORITY_SUFFIX = '.malet-updater';
const PATHS_RESOURCE = '@xml/malet_updater_paths';
const PATHS_XML = `<?xml version="1.0" encoding="utf-8"?>
<paths>
  <cache-path name="malet_updater_cache" path="malet-updates/" />
  <files-path name="malet_updater_files" path="malet-updates/" />
</paths>
`;

/**
 * Variante de build. Solo la build sideload puede pedir
 * REQUEST_INSTALL_PACKAGES; la build de Play Store no debe declararlo nunca.
 */
function isSideloadVariant(config) {
  const envVariant = (
    process.env.APP_VARIANT ??
    process.env.EXPO_PUBLIC_APP_VARIANT ??
    ''
  )
    .trim()
    .toLowerCase();
  const extraVariant = config?.extra?.appVariant ?? config?.extra?.updateMode;

  return envVariant === 'sideload' || extraVariant === 'sideload';
}

function getPermissions(manifest) {
  if (!Array.isArray(manifest['uses-permission'])) {
    manifest['uses-permission'] = [];
  }
  return manifest['uses-permission'];
}

function setInstallPermission(manifest, enabled) {
  const permissions = getPermissions(manifest);
  const filtered = permissions.filter(
    (entry) => entry?.$?.['android:name'] !== INSTALL_PERMISSION,
  );

  if (enabled) {
    filtered.push({ $: { 'android:name': INSTALL_PERMISSION } });
  }

  manifest['uses-permission'] = filtered;
}

function moduleProvidesFileProvider(config) {
  const projectRoot =
    config._internal?.projectRoot || config.modRequest?.projectRoot || process.cwd();
  return fs.existsSync(
    path.join(
      projectRoot,
      'modules',
      'malet-updater',
      'android',
      'src',
      'main',
      'AndroidManifest.xml',
    ),
  );
}

function isUpdaterProvider(provider) {
  const authority = provider?.$?.['android:authorities'];
  return (
    typeof authority === 'string' &&
    (authority.endsWith(PROVIDER_AUTHORITY_SUFFIX) ||
      authority === `\${applicationId}${PROVIDER_AUTHORITY_SUFFIX}`)
  );
}

function hasUpdaterProvider(application) {
  return (
    Array.isArray(application.provider) &&
    application.provider.some(isUpdaterProvider)
  );
}

function ensureFileProvider(config) {
  const application = AndroidConfig.Manifest.getMainApplicationOrThrow(
    config.modResults,
  );

  application.provider = Array.isArray(application.provider)
    ? application.provider
    : [];

  // El módulo local ya declara el provider en su propio AndroidManifest y el
  // manifest merger lo incorpora. Solo lo añadimos al manifest principal si el
  // módulo no está presente (por ejemplo, si se eliminó temporalmente).
  if (moduleProvidesFileProvider(config)) {
    application.provider = application.provider.filter(
      (provider) => !isUpdaterProvider(provider),
    );
    return config;
  }

  if (hasUpdaterProvider(application)) {
    return config;
  }

  application.provider.push({
    $: {
      'android:name': PROVIDER_NAME,
      'android:authorities': `\${applicationId}${PROVIDER_AUTHORITY_SUFFIX}`,
      'android:exported': 'false',
      'android:grantUriPermissions': 'true',
    },
    'meta-data': [
      {
        $: {
          'android:name': 'android.support.FILE_PROVIDER_PATHS',
          'android:resource': PATHS_RESOURCE,
        },
      },
    ],
  });

  return config;
}

function withUpdaterPathsFile(config) {
  return withDangerousMod(config, [
    'android',
    async (config) => {
      const projectRoot =
        config.modRequest?.platformProjectRoot ||
        path.join(config.modRequest.projectRoot, 'android');
      const xmlDir = path.join(projectRoot, 'app', 'src', 'main', 'res', 'xml');
      const xmlPath = path.join(xmlDir, 'malet_updater_paths.xml');

      if (!moduleProvidesFileProvider(config) && !fs.existsSync(xmlPath)) {
        fs.mkdirSync(xmlDir, { recursive: true });
        fs.writeFileSync(xmlPath, PATHS_XML, 'utf-8');
      }

      return config;
    },
  ]);
}

module.exports = function withAndroidUpdater(config) {
  const sideload = isSideloadVariant(config);

  config = withAndroidManifest(config, (config) => {
    setInstallPermission(config.modResults.manifest, sideload);
    return ensureFileProvider(config);
  });

  config = withUpdaterPathsFile(config);

  return config;
};

module.exports.isSideloadVariant = isSideloadVariant;
module.exports.INSTALL_PERMISSION = INSTALL_PERMISSION;
