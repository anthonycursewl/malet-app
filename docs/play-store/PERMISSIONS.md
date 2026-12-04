# Permisos de Android — Malet

Estado verificado con `npx expo config --type introspect` (SDK 57 / RN 0.86).
Este documento explica **por qué** cada permiso existe y cuáles se eliminan
del manifiesto de la build de Google Play.

## Permisos finales de la build `playstore`

| Permiso | Tipo | Por qué |
| --- | --- | --- |
| `android.permission.INTERNET` | Normal | Sincronización con `https://api.malet.app`, inicio de sesión, imágenes y AI. |
| `android.permission.CAMERA` | Peligroso (runtime) | Escanear el QR de invitación a una tienda (`app/cuaderno/scan.tsx`). El plugin de `expo-camera` lo declara. |
| `android.permission.USE_BIOMETRIC` | Normal | Desbloqueo con huella/rostro (`expo-local-authentication`). |
| `android.permission.USE_FINGERPRINT` | Normal (legado) | Alias que `expo-local-authentication` mantiene para Android 8 y anteriores. No se pide en runtime. |
| `android.permission.POST_NOTIFICATIONS` | Peligroso (runtime, Android 13+) | Lo declara `expo-notifications`. Se conserva porque el módulo sigue instalado y se usará para avisos; si se elimina la dependencia, se puede bloquear. |
| `android.permission.READ_EXTERNAL_STORAGE` (`maxSdkVersion=32`) | Peligroso (runtime, solo Android ≤ 12) | Galería: `expo-image-picker` lo pide en Android 12 o inferior al elegir avatar, banner, fotos de tienda o imágenes de notas. En Android 13+ el selector del sistema no necesita permiso. |
| `android.permission.VIBRATE` | Normal | `expo-haptics` (respuesta táctil). |
| `android.permission.ACCESS_NETWORK_STATE` | Normal | `expo-image` / `@react-native-community/netinfo` para saber si hay conexión. |
| `android.permission.RECEIVE_BOOT_COMPLETED` | Normal | `expo-notifications` reprograma notificaciones tras reiniciar. |

`SYSTEM_ALERT_WINDOW` aparece solo en la variante **debug** de React Native
(menú de desarrollo). No se incluye en el AAB de producción.

## Permisos eliminados a propósito

Se declaran en `android.blockedPermissions` de `app.config.ts`, de modo que el
manifest merger los borra aunque una librería los añada.

| Permiso | Acción | Motivo |
| --- | --- | --- |
| `android.permission.WRITE_EXTERNAL_STORAGE` | Bloqueado en todas las variantes | La app solo escribe en almacenamiento interno (`expo-file-system`). Ninguna feature guarda archivos en almacenamiento compartido. |
| `android.permission.RECORD_AUDIO` | Bloqueado (vía plugins) | La app solo escanea QR y elige imágenes de la galería. `expo-camera` se configura con `recordAudioAndroid: false` y `expo-image-picker` con `microphonePermission: false`. |
| `android.permission.REQUEST_INSTALL_PACKAGES` | Bloqueado en `playstore` | **Prohibido** para esta app en Google Play. Solo lo usa el updater propio de la build `sideload`, que se distribuye por fuera de la tienda. |

### Nota sobre `READ_EXTERNAL_STORAGE`

No se bloquea porque varias pantallas piden permiso de galería con
`requestMediaLibraryPermissionsAsync()` antes de abrir el selector. En
Android ≤ 12 ese permiso es necesario; bloquearlo rompería la selección de
imágenes en dispositivos con `minSdk 24`. El permiso está acotado con
`maxSdkVersion=32`, así que en Android 13+ ni siquiera se declara.

Si en el futuro se sube `minSdkVersion` a 33 (o se cambia el flujo de
galería a Photo Picker puro), se puede añadir
`android.permission.READ_EXTERNAL_STORAGE` a `blockedPermissions`.

## Permisos que NO se piden (y no deben añadirse)

- `REQUEST_INSTALL_PACKAGES` — prohibido en Play. Solo sideload.
- `MANAGE_EXTERNAL_STORAGE` — no se usa almacenamiento compartido.
- Ubicación (`ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`) — no hay mapas
  ni geolocalización en la app.
- Contactos, SMS, llamadas, calendario, cámara en segundo plano.
- `QUERY_ALL_PACKAGES` — no se enumeran apps instaladas.
- `POST_NOTIFICATIONS` solo si se mantiene `expo-notifications`.
- ID de publicidad (`AD_ID`) — la app no usa publicidad ni SDK de anuncios.

## Respaldos

`android.allowBackup` se establece en `false`. La app maneja datos financieros y
no necesita que Android incluya sus archivos en el backup automático. Con
`allowBackup=false` no hace falta declarar reglas de extracción de datos
propias; `expo-secure-store` mantiene sus reglas para el token de sesión.

## Cómo verificar el manifiesto final

Sin generar `android/`:

```bash
npx expo config --type introspect --json > /tmp/malet-introspect.json
```

Busca `uses-permission` en el JSON. En CI, la comprobación definitiva es sobre
el artefacto publicado:

```bash
# AAB -> APK universal y volcado del manifiesto
bundletool build-apks --bundle=malet.aab --output=malet.apks --mode=universal
unzip -p malet.apks universal.apk AndroidManifest.xml > manifest.bin
# o con aapt2 del build-tools:
aapt2 dump permissions universal.apk
```

Debe mostrar `INTERNET`, `CAMERA`, `USE_BIOMETRIC`, `POST_NOTIFICATIONS`,
`READ_EXTERNAL_STORAGE (maxSdkVersion=32)`, `VIBRATE`,
`ACCESS_NETWORK_STATE`, `RECEIVE_BOOT_COMPLETED`, `USE_FINGERPRINT`.
**No** debe mostrar `RECORD_AUDIO`, `WRITE_EXTERNAL_STORAGE` ni
`REQUEST_INSTALL_PACKAGES`.
