# Assets de Google Play

| Archivo | Especificación | Origen |
| --- | --- | --- |
| `icon-512.png` | 512×512, PNG 32 bits, sin esquinas redondeadas | `assets/images/malet/malet_app_icon.png` (1024×1024) |
| `feature-graphic-1024x500.png` | 1024×500, PNG 24 bits, sin transparencia | Composición con el glifo de la app |
| `screenshots/README.md` | Instrucciones para capturas reales | — |

Regenerar el icono y el feature graphic (Windows):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File assets/playstore/generate-assets.ps1
```

El script usa `System.Drawing` y la fuente Segoe UI; no requiere `sharp` ni
dependencias de npm. Si cambia el icono de la app, volver a ejecutarlo y
revisar visualmente ambos archivos antes de subirlos a Play Console.

## Reglas rápidas

- El icono de la ficha **no** lleva esquinas redondeadas: Play aplica su propia
  máscara.
- El feature graphic **no** debe contener texto esencial en los bordes: Play
  puede recortarlo en algunos formatos.
- Las capturas deben ser de la app real, sin datos personales y en 16:9.
- No usar el icono adaptativo como icono de ficha (tiene zona segura y se vería
  pequeño).
