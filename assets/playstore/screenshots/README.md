# Capturas para Google Play

Las capturas deben ser **reales**: no se inventan ni se editan para mostrar
funciones que la app no tiene. Esta carpeta solo contiene instrucciones; los
archivos PNG se generan desde un dispositivo o emulador.

## Requisitos de Play

- **2 a 8** capturas de teléfono.
- Formato JPEG o PNG **de 24 bits, sin canal alfa**.
- Lado menor ≥ 320 px; lado mayor ≤ 3840 px.
- Relación de aspecto máximo **2:1**. Para evitar recortes, usar **16:9**
  (por ejemplo `1080×1920` o `1440×2560`). Evitar `1080×2400` (20:9) porque
  Play puede recortarla.
- Sin barras de depuración, sin datos personales reales, sin texto que prometa
  funciones inexistentes.
- Opcional: capturas de tablet 7" y 10" si se quiere destacar la app en tablets.

## Preparación del dispositivo

1. Instalar una build **release-like** (no dev client con menú flotante):
   ```bash
   eas build -p android --profile preview
   # o instalar el APK/AAB desde el track interno
   ```
2. Crear una **cuenta demo** con datos de ejemplo:
   - 2–3 cuentas con saldos creíbles.
   - 8–10 transacciones con etiquetas.
   - Una tienda con productos, una venta, un recibo y una factura.
   - 2 notas (una pública y una privada) con contenido legible.
   - Una rutina de gimnasio y medidas.
   - Lista de compras con 3–4 ítems.
3. Ajustar el dispositivo a 16:9 y densidad cómoda:
   ```bash
   adb shell wm size 1080x1920
   adb shell wm density 420
   adb shell settings put global window_animation_scale 0
   adb shell settings put global transition_animation_scale 0
   adb shell settings put global animator_duration_scale 0
   ```
4. Idioma español, tema claro, batería > 50 %, notificaciones limpias.
5. Si se usa el modo demo del sistema para fijar la hora, hacerlo solo en la
   barra de estado; no alterar la UI de la app:
   ```bash
   adb shell settings put global sysui_demo_allowed 1
   adb shell am broadcast -a com.android.systemui.demo -e command clock -e hhmm 0941
   adb shell am broadcast -a com.android.systemui.demo -e command battery -e level 100 -e plugged false
   adb shell am broadcast -a com.android.systemui.demo -e command network -e wifi show -e level 4
   ```

## Capturar

```bash
mkdir -p assets/playstore/screenshots/phone

adb exec-out screencap -p > assets/playstore/screenshots/phone/01-dashboard.png
adb exec-out screencap -p > assets/playstore/screenshots/phone/02-finanzas.png
adb exec-out screencap -p > assets/playstore/screenshots/phone/03-ventas.png
adb exec-out screencap -p > assets/playstore/screenshots/phone/04-notas.png
adb exec-out screencap -p > assets/playstore/screenshots/phone/05-gimnasio.png
adb exec-out screencap -p > assets/playstore/screenshots/phone/06-escaner-qr.png
```

En PowerShell:

```powershell
New-Item -ItemType Directory -Force assets/playstore/screenshots/phone | Out-Null
adb exec-out screencap -p > assets/playstore/screenshots/phone/01-dashboard.png
```

> En PowerShell, `>` puede corromper binarios en versiones antiguas. Si el PNG
> no abre, usar `adb shell screencap -p /sdcard/shot.png` y luego
> `adb pull /sdcard/shot.png assets/playstore/screenshots/phone/01-dashboard.png`.

## Orden sugerido (narrativa de la ficha)

1. **Dashboard** — saldo total y accesos rápidos.
2. **Finanzas** — movimientos, etiquetas y analítica.
3. **Malet Sales** — ventas, productos o factura.
4. **Notas** — editor Markdown y grafo.
5. **Gimnasio** — rutina o progreso.
6. **QR de invitación** — escáner de tienda.
7. **Lista de compras** — si aporta variedad.
8. **Ajustes/seguridad** — biometría o privacidad (opcional).

No repetir pantallas casi idénticas. Mostrar la app en uso, no pantallas vacías.

## Validar los archivos

```powershell
Add-Type -AssemblyName System.Drawing
Get-ChildItem assets/playstore/screenshots/phone/*.png | ForEach-Object {
  $img = [System.Drawing.Image]::FromFile($_.FullName)
  "{0}: {1}x{2} {3}" -f $_.Name, $img.Width, $img.Height, $img.PixelFormat
  $img.Dispose()
}
```

Debe ser `1080x1920` (o 1440×2560) y `Format24bppRgb`/`Format32bppRgb`
(sin alfa). Si hay alfa, aplanar sobre blanco/negro con un editor o ImageMagick:

```bash
magick input.png -background "#f4f4f5" -alpha remove -alpha off output.png
```

## Qué NO hacer

- No usar capturas de la web ni renders 3D como si fueran la app.
- No incluir datos reales de clientes, correos, teléfonos o saldos.
- No mostrar el menú de desarrollo de Expo, el aviso de “dev build” ni errores.
- No añadir texto superpuesto que oculte la UI; si se añaden marcos
  promocionales, la app debe seguir siendo reconocible y honesta.
