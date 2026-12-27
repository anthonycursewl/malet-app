# Release — Malet Android

Guía operativa para generar, firmar y publicar las builds de Android. La app
usa EAS Build con `appVersionSource: "remote"`; **no** se genera `android/` en
el repositorio.

## Variantes

| Perfil EAS | `APP_VARIANT` | Salida | Uso |
| --- | --- | --- | --- |
| `development` | `sideload` | APK + dev client | Desarrollo con dispositivo |
| `preview` | `sideload` | APK | QA interna |
| `apk` | `sideload` | APK | Instalación manual |
| `sideload` | `sideload` | APK | Distribución fuera de Play (incluye updater) |
| `production` | `playstore` | **AAB** | Google Play |

La variante `sideload` es la única que carga
`./plugins/withAndroidUpdater` y puede declarar
`REQUEST_INSTALL_PACKAGES`. La variante `playstore` lo bloquea siempre.

Comprobar la configuración resuelta sin generar carpetas nativas:

```bash
# Play
npx expo config --type public | grep -E "package|versionCode|appVariant"

# Sideload (PowerShell)
$env:APP_VARIANT="sideload"; npx expo config --type public; Remove-Item Env:\APP_VARIANT
```

## Versionado

- `version` (nombre visible, `1.0.0`) está en `app.json`.
- `versionCode` lo gestiona EAS en remoto (`autoIncrement: true`).

```bash
eas build:version:get -p android
eas build:version:set -p android   # solo si hay que corregir/forzar
```

`app.config.ts` también acepta `ANDROID_VERSION_CODE` si EAS o CI lo inyectan.
Si el valor no es un entero positivo se ignora con un warning; nunca se
sobrescribe el flujo normal de `autoIncrement`.

**Nunca** reutilizar un `versionCode` ya subido a Play. Para un hotfix, subir
siempre un número mayor.

## Build de producción (AAB)

```bash
eas login
eas whoami
eas build -p android --profile production
```

- Genera `.aab` firmado con la upload key.
- EAS ejecuta `expo prebuild` en la nube; no hace falta tener Android SDK local.
- Si se cambió configuración nativa y hay caché rara:
  `eas build -p android --profile production --clear-cache`.
- Descargar el artefacto desde el enlace que muestra EAS al terminar el build.

## Enviar a Play Console

```bash
# Sube el último build de producción al track interno
eas submit -p android --profile production --latest
```

`eas.json` define `submit.production.android.track = "internal"`. Para subir a
otro track, cambia ese valor (por ejemplo `alpha`) o crea un perfil de submit
aparte; `eas submit` no acepta `--track` por CLI.

El primer envío requiere que la app exista en Play Console y que el AAB se
acepte con **Play App Signing**. También se puede subir el `.aab` manualmente
en Play Console → Testing/Production → Create new release.

## Build sideload (APK)

```bash
eas build -p android --profile sideload
```

- `distribution: "internal"`, APK, `APP_VARIANT=sideload`.
- Incluye el updater propio y puede declarar `REQUEST_INSTALL_PACKAGES`.
- **No** subir este APK a Google Play.

## Keystore y Play App Signing

```bash
eas credentials -p android
```

- EAS custodia la **upload key** en sus servidores (credenciales remotas).
- Descargar y guardar una copia del keystore y sus contraseñas en un gestor de
  secretos. Sin ella no se pueden subir actualizaciones (habría que pedir un
  reset de upload key a Google).
- Play App Signing guarda la **app signing key**; no se descarga.
- Registrar el SHA-1/SHA-256 de la upload key en Google Cloud para el cliente
  OAuth de Android (Google Sign-In).
- No commitear `*.jks`, `*.keystore` ni contraseñas (ya están en `.gitignore`).

## Verificaciones antes de subir

### API 36

```bash
bundletool dump manifest --bundle=malet.aab | grep -A2 uses-sdk
# targetSdkVersion="36"
```

Expo SDK 57 / RN 0.86 ya fija 36; no se necesita `expo-build-properties`.

### Páginas de 16 KB

```bash
bundletool build-apks --bundle=malet.aab --output=malet.apks --mode=universal
unzip -o malet.apks universal.apk
zipalign -c -P 16 -v 4 universal.apk | tail -n 40
```

Todo `.so` debe quedar alineado a 16 KB. Alternativas:
`llvm-readelf -l` sobre las librerías (`Align 0x4000`) o APK Analyzer.

### Permisos

```bash
aapt2 dump permissions universal.apk
```

Sin `REQUEST_INSTALL_PACKAGES`, `RECORD_AUDIO` ni `WRITE_EXTERNAL_STORAGE`.
Ver `PERMISSIONS.md`.

### Pruebas mínimas en dispositivo

- Instalar el AAB con `bundletool install-apks` o desde el track interno.
- Login email/contraseña y Google.
- Escanear QR, elegir imagen de galería, biometría.
- Crear/editar/borrar una nota, una venta y una transacción.
- Modo avión y reconexión (cola offline).
- Borrado de cuenta (cuando esté implementado).
- Revisar el **Pre-launch report**.

## Rollback y hotfix

- Play no permite bajar `versionCode`. Para revertir:
  1. **Halt rollout** en Play Console (detiene la distribución).
  2. Publicar un hotfix con `versionCode` mayor y el código corregido.
- Mantener el rollout escalonado (5 → 20 → 50 → 100 %) para limitar impacto.

## CI (opcional)

Variables necesarias:

```text
EXPO_TOKEN=<token de acceso de Expo>
APP_VARIANT=playstore
EXPO_PUBLIC_APP_VARIANT=playstore
```

Comando:

```bash
eas build -p android --profile production --non-interactive
```

No commitear `EXPO_TOKEN` ni credenciales. Para builds locales de CI se puede
usar `--local`, pero requiere Android SDK y JDK 17+.

## Problemas comunes

| Síntoma | Causa / solución |
| --- | --- |
| La build de Play incluye el updater | `APP_VARIANT` no llegó a EAS; revisar `eas.json` y `eas build:list`. |
| `REQUEST_INSTALL_PACKAGES` aparece en el AAB | Se compiló con `sideload` o un plugin lo añade; revisar `PERMISSIONS.md` y el perfil. |
| `versionCode` repetido | Subir el remoto con `eas build:version:set` o dejar que `autoIncrement` lo haga. |
| Falla Google Sign-In en release | SHA-1 de la upload key no registrado en Google Cloud. |
| Falla la subida a Play | Falta aceptar Play App Signing, el AAB es de otra variante o el `versionCode` ya existe. |
| Advertencia de seguridad de Gradle (`GHSA-586q-8676-p43g`) | El template de Expo SDK 57 trae Gradle 9.3.1; `plugins/withAndroidGradleVersion.js` sobreescribe el wrapper generado a Gradle 8.14.9 en cada prebuild (no 9.9.4: su Kotlin 2.4.21 es incompatible con los plugins compilados con Kotlin 2.1.20). Verificar con `npx expo prebuild -p android --no-install` que `android/gradle/wrapper/gradle-wrapper.properties` apunte a `gradle-8.14.9-bin.zip`. |
