# Play Store — documentación de release

Índice de la preparación para Google Play. Los cambios de configuración viven
en `app.config.ts` y `eas.json`; nada de esto genera `android/` en el repo.

| Documento | Contenido |
| --- | --- |
| [CHECKLIST.md](./CHECKLIST.md) | Pasos de Play Console, tracks, 12 testers/14 días, target 36, 16 KB, revisión. |
| [STORE_LISTING.md](./STORE_LISTING.md) | Título, descripciones, categoría, contacto, URLs. |
| [DATA_SAFETY.md](./DATA_SAFETY.md) | Datos recogidos, finalidades, terceros, retención y formulario. |
| [ACCOUNT_DELETION.md](./ACCOUNT_DELETION.md) | Requisito de borrado in-app + web y contrato pendiente. |
| [PERMISSIONS.md](./PERMISSIONS.md) | Justificación de permisos y bloqueo de los no usados. |
| [RELEASE.md](./RELEASE.md) | Builds EAS, versionCode, keystore, submit y verificación 16 KB. |

## Configuración resuelta

- Paquete: `com.cursewlx.maletapp`
- `targetSdkVersion` / `compileSdkVersion`: **36** (RN 0.86 / Expo 57)
- `minSdkVersion`: 24 (valor de Expo, sin subir)
- Variantes: `playstore` (AAB) y `sideload` (APK + updater)
- Build de Play: sin `REQUEST_INSTALL_PACKAGES`, sin `RECORD_AUDIO`, sin
  `WRITE_EXTERNAL_STORAGE`

## Pendientes que no dependen de esta configuración

- Borrado de cuenta in-app (Ajustes → Cuenta) y endpoint de backend.
- Credenciales de la cuenta demo para la revisión de Play.
- Capturas reales en `assets/playstore/screenshots/`.
- Publicar `/privacy` y `/account-deletion` en el dominio definitivo.
- Registrar el SHA-1 de la upload key en Google Cloud para Google Sign-In.
