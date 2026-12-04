# Ficha de Google Play — Malet

Textos listos para copiar en Play Console. Respetan los límites de Play
(título ≤ 30, descripción corta ≤ 80, descripción completa ≤ 4000 caracteres).

## Identidad

| Campo | Valor |
| --- | --- |
| Nombre de la app | Malet |
| Paquete | `com.cursewlx.maletapp` |
| Categoría | Finanzas |
| Precio | Gratis |
| Idioma principal | Español (es-ES) |
| Sitio web | https://malet.app |
| Email de soporte | hola@malet.app |
| Email de privacidad | privacy@malet.app |
| Política de privacidad | https://app.malet.app/privacy |
| Borrado de cuenta | https://app.malet.app/account-deletion |
| App access | Requiere login (ver credenciales de revisión) |

## Título (máx. 30)

```text
Malet: finanzas y ventas
```

## Descripción corta (máx. 80)

```text
Controla finanzas, ventas y notas en un solo lugar, simple y seguro.
```

## Descripción completa (máx. 4000)

```text
Malet reúne tus finanzas personales, las ventas de tu negocio y tus notas en una sola app. Sin anuncios, con sincronización entre dispositivos y pensada para el día a día.

FINANZAS PERSONALES
• Crea cuentas en varias monedas y consulta tus saldos en un vistazo.
• Registra ingresos, gastos y ahorros con fecha, categoría y etiquetas.
• Historial de movimientos con búsqueda y filtros.
• Analíticas claras: gasto por periodo, por cuenta y por etiqueta.
• Transacciones pendientes y cierre de movimientos.
• Funciona sin conexión: los cambios se sincronizan cuando vuelve la red.

VENTAS Y NEGOCIO (MALET SALES)
• Gestiona una o varias tiendas desde el móvil.
• Productos, precios, clientes y métodos de pago.
• Registra ventas, recibos y facturas.
• Fotos de tu tienda y de tus productos.
• Invita a tu equipo con un código QR y asigna roles.
• Resumen de ventas para saber cómo va el negocio.

NOTAS
• Editor con formato Markdown.
• Organiza con etiquetas y enlaza notas entre sí.
• Vista de grafo para explorar tus conexiones.
• Notas privadas, compartidas o públicas.
• Analítica de visitas para tus notas públicas.
• Inserta imágenes en tus notas.

GIMNASIO (OPCIONAL)
• Crea rutinas y días de entrenamiento.
• Registra sesiones, series y repeticiones.
• Guarda medidas corporales y consulta tu progreso.

MÁS HERRAMIENTAS
• Lista de compras.
• Calculadora y conversor de monedas.
• Asistente de IA para consultar tu información (según disponibilidad de tu cuenta).
• Comunidades y espacios compartidos.

SEGURIDAD Y PRIVACIDAD
• Inicio de sesión con correo o con tu cuenta de Google.
• Desbloqueo con huella o reconocimiento facial.
• Conexiones cifradas mediante HTTPS.
• Tus datos no se venden ni se usan para publicidad.
• Puedes eliminar tu cuenta y tus datos desde https://app.malet.app/account-deletion.

Malet es útil si llevas tus finanzas personales, si tienes un pequeño negocio o si quieres tus notas y tu rutina de entrenamiento en el mismo lugar.

Soporte: hola@malet.app
Privacidad: https://app.malet.app/privacy
```

## Etiquetas recomendadas

Play Console permite elegir etiquetas de una lista; las más cercanas:

- Finanzas personales
- Control de gastos
- Contabilidad y facturación
- Notas
- Productividad
- Pequeños negocios

## Novedades (release notes)

Primera versión pública:

```text
Primera versión de Malet en Google Play. Incluye finanzas personales multi-moneda, ventas y facturación para pequeños negocios, notas con Markdown y analítica, gimnasio y lista de compras.
```

## Gráficos

| Recurso | Archivo | Estado |
| --- | --- | --- |
| Icono de la ficha (512×512) | `assets/playstore/icon-512.png` | Listo |
| Feature graphic (1024×500) | `assets/playstore/feature-graphic-1024x500.png` | Listo |
| Capturas de teléfono | `assets/playstore/screenshots/` | Pendiente (reales) |
| Icono adaptativo (build) | `assets/images/malet/malet_app_icon.png` | Ya en la app |

## Notas para la revisión

- La app requiere cuenta. Crear una cuenta demo con datos de ejemplo y
  cargarla en **App access**.
- El flujo de compra/venta es simulado: no hay pagos reales dentro de la app.
- La app no contiene anuncios ni compras integradas.
- Si se prueba Google Sign-In, usar una cuenta de prueba autorizada; el login
  por correo/contraseña también permite acceder al revisor.

## Pendientes antes de publicar la ficha

- [ ] Publicar las páginas `/privacy` y `/account-deletion` en el dominio
      definitivo (`app.malet.app`).
- [ ] Capturar las pantallas reales (ver `screenshots/README.md`).
- [ ] Verificar que la descripción no mencione funciones que aún no estén
      disponibles para todos los usuarios (IA, integraciones).
- [ ] Cargar credenciales de revisión en Play Console.
