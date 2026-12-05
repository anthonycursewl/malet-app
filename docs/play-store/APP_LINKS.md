# App Links y Universal Links de notas

Las URLs públicas de la web abren la app y renderizan el contenido dentro de
ella:

| URL web | Ruta de la app | Uso |
| --- | --- | --- |
| `https://app.malet.app/n/:slug` | `/n/[ref]` | Lector de nota pública |
| `https://app.malet.app/p/:token` | `/p/[token]` | Lector privado por enlace |
| `https://app.malet.app/login` | `/login` | Redirige a `/` (login) |
| `https://app.malet.app/register` | `/register` | Redirige a `/auth/register` |
| `https://app.malet.app/app` | `/app` | Dashboard si hay sesión; si no, `/` |

## Configuración nativa

`app.config.ts` declara:

- Android: un `intentFilter` `VIEW` con `autoVerify: true`, categorías
  `BROWSABLE` y `DEFAULT`, y datos `https://app.malet.app` con `pathPrefix`
  `/n/`, `/p/`, `/login`, `/register` y `/app`.
- iOS: `bundleIdentifier: com.cursewlx.maletapp` y
  `associatedDomains: ["applinks:app.malet.app"]`.

Comprobar la configuración sin generar carpetas nativas:

```powershell
npx expo config --type prebuild --json
```

## Lectura sin tracking

`/n/[ref]` y `/p/[token]` son vistas de **solo lectura**:

- No llaman a los endpoints de analytics de notas públicas.
- No resuelven Turnstile ni envían tokens de desafío.
- No emiten eventos de vista, scroll o tiempo de lectura.

El servicio correspondiente es `notesService.getPublicNote()` para
`GET /public/notes/:ref` y `notesService.getPrivateNoteByToken()` para
`GET /private/notes/:token`.

## Verificación en Android (assetlinks.json)

1. Obtener el SHA-256 del certificado con el que se firma el APK/AAB:

   ```powershell
   keytool -list -v -keystore <ruta-al-keystore> -alias <alias>
   ```

   Para builds de Google Play hay que usar el SHA-256 de **Play App Signing**
   (Play Console → Test and release → Setup → App signing), no solo el de la
   clave de subida. Para sideload, el del keystore de release local.
2. Publicar `https://app.malet.app/.well-known/assetlinks.json` sin
   redirecciones y con `Content-Type: application/json`:

   ```json
   [
     {
       "relation": ["delegate_permission/common.handle_all_urls"],
       "target": {
         "namespace": "android_app",
         "package_name": "com.cursewlx.maletapp",
         "sha256_cert_fingerprints": ["AA:BB:...:FF"]
       }
     }
   ]
   ```

3. Instalar un build de release (la verificación no ocurre con Expo Go) y
   comprobar:

   ```powershell
   adb shell pm get-app-links com.cursewlx.maletapp
   adb shell am start -W -a android.intent.action.VIEW -d "https://app.malet.app/n/mi-nota" com.cursewlx.maletapp
   ```

   En `pm get-app-links` los dominios deben aparecer como `verified`. Si no,
   revisar `adb logcat | Select-String "IntentFilterVerified"`.

## Verificación en iOS (apple-app-site-association)

Publicar `https://app.malet.app/.well-known/apple-app-site-association` (sin
extensión `.json`) con:

```json
{
  "applinks": {
    "details": [
      {
        "appID": "<TEAM_ID>.com.cursewlx.maletapp",
        "paths": ["/n/*", "/p/*", "/login", "/register", "/app", "/app/*"]
      }
    ]
  }
}
```

Probar desde Safari o Notas con un enlace real. En el dispositivo, la
asociación se puede comprobar en Ajustes → Desarrollador → Universal Links, o
con `swcutil` en macOS.
