# Checklist de publicación en Google Play — Malet

Paquete: `com.cursewlx.maletapp` · Nombre: **Malet** · Idioma principal: español
(es-ES) · Precio: gratis · Categoría: Finanzas.

> Fechas de referencia (requisitos verificados en diciembre de 2026):
> - **API objetivo 36 (Android 16)** obligatoria para apps nuevas y
>   actualizaciones desde el **31 de agosto de 2026**.
> - **Páginas de 16 KB** obligatorias para actualizaciones desde el
>   **1 de febrero de 2027**. Expo 57 / RN 0.86 ya compila con AGP moderno;
>   hay que verificarlo sobre el AAB (ver §7).
> - Cuentas personales nuevas: **closed testing con 12 testers opt-in
>   continuos durante 14 días** antes de poder solicitar producción.

## 0. Requisitos previos (bloqueantes)

- [ ] Cuenta de desarrollador de Google Play verificada (identidad + dirección;
      puede tardar días). Decidir si es cuenta personal o de organización.
- [ ] Keystore de subida de EAS creado y **respaldado** (`eas credentials`).
      Google Play App Signing custodiará la clave de firma de la app.
- [ ] `privacy` y `account-deletion` publicadas y accesibles:
      - https://app.malet.app/privacy
      - https://app.malet.app/account-deletion
- [ ] Borrado de cuenta **in-app** implementado (Ajustes → Cuenta →
      Eliminar cuenta) y endpoint de backend funcionando. Ver
      `ACCOUNT_DELETION.md`.
- [ ] Cuenta de revisión con datos de ejemplo (ver §6) y credenciales cargadas
      en Play Console → **App access**.
- [ ] Capturas reales de la app (ver `assets/playstore/screenshots/README.md`).
- [ ] Icono 512×512 y feature graphic 1024×500 en `assets/playstore/`.
- [ ] `npx expo-doctor` sin errores críticos y build de producción probada en
      un dispositivo real.

## 1. Generar el AAB de producción

```bash
# Desde la raíz de malet-app
eas login
eas build -p android --profile production
```

- El perfil `production` usa `APP_VARIANT=playstore`, `buildType: app-bundle`,
  `autoIncrement: true` y credenciales remotas.
- `versionCode` lo gestiona EAS con `appVersionSource: "remote"`. Consúltalo con
  `eas build:version:get -p android`; no lo edites a mano salvo emergencia.
- El build **no** debe incluir `REQUEST_INSTALL_PACKAGES` ni el updater propio
  (solo se añade con `APP_VARIANT=sideload`).

## 2. Crear la app en Play Console

1. Play Console → **Create app**.
2. Nombre: `Malet`. Idioma predeterminado: español (Latinoamérica o España,
   el que corresponda al público objetivo).
3. Tipo: **App**; gratis.
4. Aceptar las declaraciones (políticas, exportación de EE. UU., etc.).
5. Completar **Dashboard → Set up your app**:
   - Privacy policy URL.
   - App access (login requerido → credenciales de revisión).
   - Ads: **No contiene anuncios**.
   - Content rating (cuestionario IARC). La app no es un juego.
   - Target audience: 18+ (finanzas y ventas; no dirigida a menores).
   - News app: **No**.
   - Data safety: usar `DATA_SAFETY.md` como fuente de verdad.
   - Government app: **No**.
   - Financial features: es una app de **gestión personal/contable**, no ofrece
     productos financieros, préstamos ni criptoactivos. Responder el
     cuestionario en consecuencia.
   - Health: la sección de gimnasio es opcional y no es un producto sanitario.

## 3. Play App Signing

- Al subir el primer AAB, aceptar **Play App Signing**.
- La keystore de EAS es la **upload key**; Google genera y custodia la
  **app signing key**.
- Guardar el keystore y sus contraseñas en un gestor de secretos. Si se pierde
  la upload key, se puede solicitar un reset a Google; si se pierde la app
  signing key (sin Play App Signing), la app no se puede actualizar.
- Verificar la huella SHA-1/SHA-256 de la upload key y registrarla en Google
  Cloud para el cliente OAuth de Android de Google Sign-In.

## 4. Internal testing

1. **Testing → Internal testing → Create new release**.
2. Subir el `.aab` generado por EAS.
3. Añadir testers (mínimo el equipo) y compartir el enlace de opt-in.
4. Instalar desde Play, probar login, permisos, compras/ventas, notas, QR,
   biometría, modo offline y borrado de cuenta.
5. Revisar **Pre-launch report** (ver §8) y corregir fallos.

## 5. Closed testing (12 testers / 14 días)

Requisito para cuentas personales nuevas antes de solicitar producción:

1. **Testing → Closed testing → Create track** (por ejemplo `alpha`).
2. Añadir **al menos 12 testers** por correo o Google Group.
3. Cada tester debe:
   - abrir el enlace de opt-in,
   - aceptar la invitación,
   - instalar la app desde Play,
   - **permanecer opt-in de forma continua durante 14 días**.
4. No vale internal testing para este requisito. Los testers deben ser reales,
   no cuentas del desarrollador.
5. Publicar al menos una versión en el track cerrado y mantener el testing
   activo durante los 14 días.
6. Documentar incidencias y fixes; cada nueva versión debe seguir en el mismo
   track cerrado.

> Planificar 2–3 semanas solo para este paso. Si se saca a un tester del
> opt-in, el contador de 14 días se reinicia para ese tester.

## 6. Solicitar acceso a producción

1. Con los 14 días cumplidos, Play Console habilita **Apply for production**.
2. Responder el cuestionario: qué se probó, quién probó, feedback recibido,
   cambios realizados y cómo se garantiza la calidad.
3. Preparar **App access** para el revisor:
   - usuario/contraseña de una cuenta demo con datos de ejemplo (no usar datos
     reales de clientes),
   - indicar que no requiere verificación por correo si la cuenta demo ya está
     verificada,
   - si hay login con Google, indicar que también existe login con
     email/contraseña para el revisor.
4. Enviar a revisión. Los tiempos habituales son de horas a varios días; las
   cuentas nuevas pueden tardar más.

## 7. Verificaciones técnicas obligatorias

### API objetivo 36

```bash
# Sobre el AAB publicado
bundletool dump manifest --bundle=malet.aab | grep -A2 uses-sdk
```

Debe mostrar `targetSdkVersion="36"` (y `compileSdkVersion` 36 en el build).
Expo SDK 57 / RN 0.86 fija `targetSdk = 36` y `compileSdk = 36` en
`node_modules/react-native/gradle/libs.versions.toml`; no hace falta
`expo-build-properties` para este punto.

### Páginas de 16 KB

```bash
# 1) APK universal desde el AAB
bundletool build-apks --bundle=malet.aab --output=malet.apks --mode=universal
unzip -o malet.apks universal.apk

# 2) Comprobación de alineación de librerías nativas (zipalign de build-tools)
zipalign -c -P 16 -v 4 universal.apk | tail -n 20
```

- Todo `.so` debe aparecer alineado a 16 KB (0x4000). Si `zipalign` marca
  algún `LOAD` desalineado, revisar AGP/NDK y dependencias nativas.
- Alternativa: `llvm-readelf -l lib/arm64-v8a/lib*.so` y comprobar que los
  segmentos `LOAD` tienen `Align 0x4000`; o el **APK Analyzer** de Android
  Studio, que muestra advertencias de 16 KB.
- Documentar el resultado (fecha, versión, comando y salida) en el ticket de
  release.

### Manifiesto y permisos

```bash
aapt2 dump permissions universal.apk
```

No debe aparecer `REQUEST_INSTALL_PACKAGES`, `RECORD_AUDIO` ni
`WRITE_EXTERNAL_STORAGE`. Ver `PERMISSIONS.md`.

## 8. Pre-launch report

Play Console ejecuta la app en dispositivos reales (Robo devices):

- Revisar crashes, ANRs, problemas de accesibilidad, rendimiento y capturas
  automáticas.
- Comprobar que el login de revisión funciona y que no hay pantallas en blanco.
- Revisar warnings de seguridad (WebView, exported components, etc.).
- Corregir y volver a subir antes de producción.

## 9. Publicación en producción

1. **Production → Create new release** con el AAB validado.
2. Rollout escalonado recomendado: 5 % → 20 % → 50 % → 100 %, con al menos
   24–48 h entre pasos.
3. Configurar **Managed publishing** si se quiere controlar el momento exacto.
4. Tras el 100 %, mantener monitorización de crashes (Play Console y backend)
   durante la primera semana.

## 10. Después del lanzamiento

- [ ] Responder reseñas y correos de soporte (`hola@malet.app`,
      `privacy@malet.app`).
- [ ] Revisar Data Safety si cambia la recogida de datos o se añaden SDKs.
- [ ] Revisar target API cada año (Google suele exigir +1 anual).
- [ ] Revalidar 16 KB en cada actualización de RN/Expo o de librerías nativas.
- [ ] Mantener el versionCode creciente; nunca reutilizar uno ya subido.
