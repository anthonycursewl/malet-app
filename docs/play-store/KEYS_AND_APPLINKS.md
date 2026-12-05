# Play Store keys + App Links — runbook

Paquete: `com.cursewlx.maletapp`
Web: `app.malet.app`
EAS project: `5eb14ff7-39b0-491a-82e4-d31e26760d14`

## Configuración actual de Malet (pruebas internas)

La web ya incluye por defecto las huellas de las dos upload keys de EAS en
`vite-plugins/app-links.ts`, así que `assetlinks.json` funciona para APKs
internos sin configurar nada:

| Keystore EAS | SHA-256 | SHA-1 (Google Sign-In) |
| --- | --- | --- |
| `malet-keystore-brd1` (default) | `5D:F7:3C:3B:4A:49:3E:D5:3E:6A:52:CC:21:B4:3D:D6:5A:D5:CF:DD:F2:A8:D3:B4:22:99:2E:9E:35:47:0E:7F` | `D7:3B:D6:88:83:E2:74:75:8B:64:CF:3C:8D:D1:B5:AF:9D:65:93:DF` |
| `Build Credentials v6jjqVe-zJ` (anterior) | `0C:A5:9F:AD:D6:A7:BD:36:A0:28:F0:89:59:09:AD:E3:96:D2:8A:40:36:D3:15:A7:5A:AA:D4:C0:82:97:92:50` | `AC:5F:AE:28:09:3D:D9:C0:97:AB:CF:57:54:4D:B3:E5:95:27:91:43` |

Cuando publiques en Play, añade la huella de **Play App Signing** por env; las
dos anteriores se mantienen para sideload:

```powershell
$env:ANDROID_APP_LINK_SHA256="SHA256_DE_PLAY_APP_SIGNING"
npm run build
```


## 1. Entender las dos claves

| Clave | Quién la crea | Para qué sirve | Dónde se usa |
| --- | --- | --- | --- |
| **Upload key** (keystore EAS) | EAS o tú | Firmar el AAB que subes a Play | Play Console y builds sideload/preview |
| **App signing key** | Google Play (Play App Signing) | Firmar el APK que reciben los usuarios | assetlinks de la build de Play y SHA-1 de Google Sign-In |

Para **App Links**, el móvil comprueba el certificado de la app instalada:

- app instalada desde **Play** → huella de **App signing key**.
- app instalada por **APK sideload/preview** → huella de **Upload key**.
- Pon **las dos** en `assetlinks.json` para que funcione en ambos casos.

## 2. Generar la upload key con EAS (recomendado)

Desde `malet-app`:

```powershell
npx eas-cli@latest login
npx eas-cli@latest credentials -p android
```

En el menú:

1. Elige el perfil `production`.
2. `Keystore: Manage everything needed to build your project`.
3. Si no existe: `Generate a new Android Keystore?` → **Yes**.
4. Guarda la contraseña/keystore en un gestor de secretos. EAS la custodia, pero haz copia.

Alternativa: la primera build de producción la genera sola:

```powershell
npx eas-cli@latest build -p android --profile production
```

Cuando pregunte `Generate a new Android Keystore?`, responde **Yes**.

### Ver la huella SHA-256 de la upload key

Opción A — desde EAS:

```powershell
npx eas-cli@latest credentials -p android
```

Selecciona `production` → `Keystore` → ver/descargar credenciales. EAS muestra `SHA1 Fingerprint` y `SHA256 Fingerprint`.

Opción B — si descargaste el `.jks`:

```powershell
keytool -list -v -keystore upload-keystore.jks -alias <alias>
```

Copia el valor de **SHA256** (formato `AA:BB:...`).

## 3. Crear la app en Play Console y activar Play App Signing

1. Play Console → **Create app**.
   - Nombre: `Malet`
   - Idioma: español
   - Tipo: app, gratis
2. Completa **App content**:
   - Privacy policy: `https://app.malet.app/privacy`
   - Account deletion: `https://app.malet.app/account-deletion`
   - App access: cuenta demo con datos y credenciales
   - Ads: **No**
   - Content rating, target audience 18+, news No, government No
   - Data safety según `docs/play-store/DATA_SAFETY.md`
3. Genera el primer AAB:

```powershell
npx eas-cli@latest build -p android --profile production
```

4. Play Console → **Testing → Internal testing → Create release** → sube el AAB.
5. Acepta **Play App Signing**.
6. Ve a **Release → Setup → App signing**.
   - Copia el **SHA-256 de App signing key certificate**.
   - Copia también el SHA-256 de **Upload key certificate** si lo muestra.

## 4. Configurar assetlinks.json

La web ya genera `dist/.well-known/assetlinks.json` con la variable `ANDROID_APP_LINK_SHA256`. Acepta varias huellas separadas por coma:

```powershell
cd "C:\Users\Diego Zerpa\projects\malet-app-web"

$env:ANDROID_APP_LINK_SHA256="UPLOAD_SHA256,PLAY_APP_SIGNING_SHA256"
$env:ANDROID_APP_LINK_PACKAGE="com.cursewlx.maletapp"
$env:APP_LINK_HOST="app.malet.app"

npm run build
```

Si despliegas con Docker/Dokploy, pasa esas mismas variables como **build args** del servicio web (el `Dockerfile` y `docker-compose.yml` ya las soportan).

El archivo resultante debe ser:

```json
[
  {
    "relation": ["delegate_permission/common.handle_all_urls"],
    "target": {
      "namespace": "android_app",
      "package_name": "com.cursewlx.maletapp",
      "sha256_cert_fingerprints": [
        "AA:BB:...:UPLOAD",
        "CC:DD:...:PLAY"
      ]
    }
  }
]
```

Despliega la web y verifica:

```powershell
curl.exe -i https://app.malet.app/.well-known/assetlinks.json
```

Debe responder `200`, `Content-Type: application/json`, sin redirecciones y con las dos huellas.

## 5. Verificar App Links en el teléfono

Instala un build firmado (Play o sideload) y ejecuta:

```powershell
adb shell pm verify-app-links --re-verify com.cursewlx.maletapp
adb shell pm get-app-links com.cursewlx.maletapp
```

El dominio debe aparecer como `verified`. Si no:

```powershell
adb logcat | Select-String "IntentFilterVerified"
```

Prueba:

```powershell
adb shell am start -W -a android.intent.action.VIEW `
  -d "https://app.malet.app/n/mi-nota" `
  com.cursewlx.maletapp
```

En la dev build, si aún no has añadido la huella del keystore de desarrollo, prueba el fallback:

```text
maletapp:///n/mi-nota
```

## 6. Google: qué necesitas para pruebas internas

- **Play Console ($25): no hace falta todavía** si distribuyes APK internos con
  EAS (`development`, `preview` o `sideload`). Solo se necesita para publicar
  en Google Play, incluida la pista de testing de Play.
- **Google Sign-In: es gratis, pero requiere configuración en Google Cloud.**
  Si vas a probar el botón de Google, crea un OAuth client Android:
  - Google Cloud Console → APIs & Services → Credentials → Create OAuth client
    ID → Android.
  - Package: `com.cursewlx.maletapp`.
  - SHA-1: `D7:3B:D6:88:83:E2:74:75:8B:64:CF:3C:8D:D1:B5:AF:9D:65:93:DF`
    (default de EAS) y `AC:5F:AE:28:09:3D:D9:C0:97:AB:CF:57:54:4D:B3:E5:95:27:91:43`
    (keystore anterior), o solo la que use tu build.
  - No necesitas pagar los $25 para esto.
- **FCM / push:** no hace falta para pruebas internas si no estás probando
  notificaciones remotas.
- **Service account de Play para `eas submit`:** no hace falta hasta que
  publiques en Play Console.

Si solo vas a probar login con email/contraseña, puedes saltarte Google Cloud
por ahora; el resto de la app funcionará igual.

## 7. Publicar

```powershell
# AAB de producción
npx eas-cli@latest build -p android --profile production

# Subida automática (requiere service account de Play configurada)
npx eas-cli@latest submit -p android --profile production --latest
```

Si no tienes service account, sube el AAB manualmente en Play Console → Internal testing.

Para cuentas personales nuevas: **closed testing con 12 testers opt-in continuos durante 14 días** antes de solicitar producción.

## 8. iOS (opcional)

Si vas a usar Universal Links:

```env
IOS_APP_LINK_TEAM_ID=XXXXXXXXXX
IOS_BUNDLE_ID=com.cursewlx.maletapp
```

La web generará `apple-app-site-association`. Requiere cuenta Apple Developer y `associatedDomains` ya está configurado en `app.config.ts`.
