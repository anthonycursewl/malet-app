# Data Safety — Malet

Fuente de verdad para el formulario **Data safety** de Play Console. Está
basado en el código de la app (`shared/services/**`, `shared/stores/**`) y en el
backend (`malet-backend`, notas analíticas y usuarios). Debe ser coherente con
la política publicada en https://app.malet.app/privacy.

## Resumen

- La app **no vende datos** ni los usa para publicidad de terceros.
- **No** incluye SDK de anuncios ni ID de publicidad (Advertising ID).
- Los datos viajan por **HTTPS**.
- El usuario puede **solicitar el borrado** de su cuenta y datos.
- La cuenta es obligatoria para usar la app (login con email/contraseña o
  Google Sign-In).
- Hay datos opcionales: gimnasio, fotos, notas públicas, clientes de ventas.

## Datos que se recogen

| Categoría (Play) | Datos concretos | ¿Obligatorio? | Finalidad | ¿Compartido? |
| --- | --- | --- | --- | --- |
| Información personal | Nombre, nombre de usuario, correo electrónico, contraseña (hash), ID de usuario | Sí (cuenta) | Crear la cuenta, autenticar, mostrar el perfil | Sí: hosting/DB y Google si se usa Sign-In |
| Información personal | Foto de perfil, banner, estado de verificación | Opcional | Personalización del perfil y de la tienda | Sí: hosting/DB/almacenamiento |
| Información financiera | Cuentas, saldos, movimientos, etiquetas, créditos y notas financieras | Sí para usar finanzas | Prestar el servicio y mostrar analíticas | Sí: hosting/DB |
| Historial de compras / otra info financiera | Tiendas, productos, clientes, ventas, facturas, recibos, métodos de pago | Opcional (Malet Sales) | Gestión del negocio y documentos | Sí: hosting/DB/almacenamiento |
| Salud y fitness | Rutinas, ejercicios, sesiones, medidas corporales | Opcional (Gimnasio) | Registro y progreso de entrenamiento | Sí: hosting/DB |
| Fotos y videos | Imágenes de perfil, banner, tienda, productos y notas | Opcional | Mostrar el contenido que el usuario sube | Sí: hosting/DB/almacenamiento |
| Mensajes | Mensajes enviados al asistente de IA | Opcional | Generar respuestas del asistente | Sí: API de Malet y proveedor de IA |
| Contenido generado por el usuario | Notas (título, cuerpo, enlaces, visibilidad) y comparticiones | Opcional | Editor de notas, enlaces y publicación | Sí: hosting/DB; público si la nota es pública |
| Actividad en la app | Acciones dentro de la app, preferencias y uso de módulos | Sí | Funcionamiento y sincronización | Sí: hosting/DB |
| Ubicación aproximada | País/región/ciudad derivados de la IP y hash de IP en analítica de notas públicas | Solo analítica de notas públicas | Estadísticas para el autor y seguridad anti-abuso | Sí: proveedores de IP/reputación |
| Identificadores | ID de sesión/visitante de notas públicas, token de sesión | Solo notas públicas / sesión | Seguridad, deduplicación y sesión | Sí: hosting/DB |
| Diagnóstico | No se usa SDK de crash reporting en la app | — | — | — |

> **Importante:** la app **no** pide permiso de ubicación. La ubicación
> aproximada de la tabla se deriva de la IP en la analítica de notas públicas
> (web y API), no del GPS del teléfono. Si el formulario de Play no permite
> matizar, declarar “Ubicación aproximada” como recogida para analítica y
> seguridad, y explicarlo en la política de privacidad (ya está explicado).

## Para qué se usan (finalidades Play)

- **Funcionalidad de la app:** cuentas, finanzas, ventas, notas, gimnasio,
  lista de compras, calculadora, sincronización offline.
- **Gestión de cuentas:** registro, login, verificación de correo, perfil.
- **Analítica:** analíticas financieras del propio usuario y estadísticas
  agregadas de visitas a notas públicas.
- **Seguridad y prevención de abuso:** rate limiting, reputación de IP,
  Turnstile, verificación de enlaces, bloqueo de bots.
- **Comunicaciones:** correos de verificación y avisos del servicio.
- **Personalización:** preferencias de tema, sonidos, privacidad y módulos.

No se usa para publicidad, perfilado comercial ni venta a terceros.

## Terceros y encargados

| Tercero | Datos | Motivo |
| --- | --- | --- |
| Google Sign-In (Google Identity) | Identificador de Google, email, nombre y foto autorizados | Login opcional con Google |
| Hosting, PostgreSQL y almacenamiento de archivos | Todos los datos del servicio | Operar la app |
| Proveedor de correo transaccional (SMTP) | Email, nombre, tokens de verificación | Verificación y avisos |
| Cloudflare Turnstile | IP y datos técnicos de la visita | Anti-bot (notas públicas) |
| IPinfo / AbuseIPDB (opcional) | IP o hash de IP | Reputación y anti-abuso |
| Google Safe Browsing (opcional) | URL de notas públicas | Verificación de enlaces |
| Proveedor de modelos de IA | Mensajes del chat de IA | Generar respuestas |
| Redis / monitorización | Datos técnicos y logs | Rate limiting y errores |

Los proveedores pueden estar fuera del país del usuario; se aplican garantías
contractuales cuando corresponde. No se comparten datos con anunciantes.

## Seguridad

- Cifrado en tránsito: HTTPS/TLS en todas las llamadas a `api.malet.app`.
- Contraseñas almacenadas con hash en el backend.
- Token de sesión en `expo-secure-store` (con fallback temporal a
  AsyncStorage para migración).
- Acceso por usuario y por tienda; roles en tiendas compartidas.
- Límites de peticiones y registro de eventos de seguridad.
- No se almacenan datos de tarjetas ni credenciales bancarias: la app no
  conecta cuentas bancarias ni procesa pagos.

## Conservación

- Cuenta y perfil: mientras la cuenta esté activa.
- Notas, gimnasio, tareas y lista de compras: hasta que el usuario los borra o
  elimina la cuenta.
- Finanzas y ventas: los registros contables/fiscales pueden conservarse hasta
  **5 años** desde la última operación, sin datos de contacto directos cuando
  sea posible.
- Analítica de notas: IP cruda hasta **30 días**; vistas agregadas hasta
  **90 días** (configurable por el operador).
- Respaldos: se rotan y sobrescriben según su ciclo; pueden conservar copias
  temporales durante la ventana de retención.

## Borrado de cuenta y datos

- Página web: https://app.malet.app/account-deletion
- In-app: Ajustes → Cuenta → Eliminar cuenta (**pendiente de implementar**;
  ver `ACCOUNT_DELETION.md`).
- El borrado elimina/anonimiza perfil, notas, gimnasio y sesiones; los
  registros financieros/fiscales que la ley obligue a conservar se mantienen
  sin datos de contacto directos.
- También se puede solicitar por correo a privacy@malet.app.

## Formulario de Play Console (respuestas sugeridas)

- ¿Tu app recoge o comparte alguno de los tipos de datos requeridos? **Sí**.
- Datos recogidos: los de la tabla anterior.
- ¿Los datos se comparten con terceros? **Sí** (proveedores de la tabla).
- ¿Los datos se cifran en tránsito? **Sí**.
- ¿Los usuarios pueden solicitar el borrado de datos? **Sí**.
- ¿La app recoge datos de menores? **No** (público 18+).
- ¿La app usa ID de publicidad? **No**.
- ¿La app vende datos? **No**.
- ¿Hay prácticas de datos que requieran divulgación adicional? Solo la
  analítica de notas públicas con IP hasheada; está descrita en la política.
- Revisar la sección “Data deletion” y pegar la URL de borrado.

## Mantenimiento

Actualizar este documento y el formulario si se añade:

- un SDK de analítica, crash reporting o publicidad,
- pagos dentro de la app,
- acceso a contactos, ubicación precisa, cámara en segundo plano,
- nuevas integraciones que reciban datos del usuario.
