const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

/**
 * Gradle 9.3.1 (la versión que trae el template de Expo SDK 57) está afectada
 * por GHSA-586q-8676-p43g. El fix está en 8.14.9 o 9.9.4.
 *
 * Usamos 8.14.9 porque 9.9.4 embebe Kotlin 2.4.21 y los plugins Gradle de
 * React Native / Expo se compilan con Kotlin 2.1.20 (metadata 2.2), lo que
 * rompe el build con "incompatible version of Kotlin". 8.14.9 mantiene
 * compatibilidad con AGP 8.12 y Kotlin 2.1.20.
 *
 * Como este proyecto es managed y no versiona `android/`, el wrapper se genera
 * en cada `expo prebuild` (local o EAS). Este plugin actualiza el
 * `distributionUrl` generado antes de que EAS ejecute Gradle.
 */
const GRADLE_VERSION = '8.14.9';
const DISTRIBUTION_URL = `https\\://services.gradle.org/distributions/gradle-${GRADLE_VERSION}-bin.zip`;

module.exports = function withAndroidGradleVersion(config) {
  return withDangerousMod(config, [
    'android',
    async (config) => {
      const wrapperPath = path.join(
        config.modRequest.platformProjectRoot,
        'gradle',
        'wrapper',
        'gradle-wrapper.properties'
      );

      if (!fs.existsSync(wrapperPath)) {
        throw new Error(
          `[withAndroidGradleVersion] No se encontró ${wrapperPath}. ` +
            '¿Se ejecutó expo prebuild antes de aplicar los plugins?'
        );
      }

      const original = fs.readFileSync(wrapperPath, 'utf8');
      const updated = original.replace(
        /^distributionUrl=.*$/m,
        `distributionUrl=${DISTRIBUTION_URL}`
      );

      if (
        updated === original &&
        !original.includes(`gradle-${GRADLE_VERSION}-`)
      ) {
        throw new Error(
          `[withAndroidGradleVersion] No se pudo actualizar distributionUrl en ${wrapperPath}`
        );
      }

      if (updated !== original) {
        fs.writeFileSync(wrapperPath, updated, 'utf8');
      }

      return config;
    },
  ]);
};

module.exports.GRADLE_VERSION = GRADLE_VERSION;
module.exports.DISTRIBUTION_URL = DISTRIBUTION_URL;
