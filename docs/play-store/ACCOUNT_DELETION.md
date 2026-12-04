# Eliminación de cuenta — Malet

Google Play exige que toda app con creación de cuenta ofrezca **dos vías** de
borrado:

1. **Dentro de la app** (sin salir a un navegador).
2. **En la web**, accesible sin instalar la app y sin iniciar sesión.

Además, la ficha de Play debe enlazar la URL pública de borrado y la política
de privacidad.

## Estado actual

| Elemento | Estado |
| --- | --- |
| Página web de borrado | Existe en `malet-app-web`: ruta `/account-deletion` → https://app.malet.app/account-deletion |
| Página de privacidad | Existe en `malet-app-web`: ruta `/privacy` → https://app.malet.app/privacy |
| Enlace desde la app | **Pendiente.** `app.config.ts` expone `extra.accountDeletionUrl`; la UI debe abrir ese enlace. |
| Borrado in-app | **Pendiente.** `app/settings/index.tsx` (propiedad de otro agente) aún no tiene la opción. |
| Endpoint de backend | **Pendiente.** El backend actual no expone borrado de usuario. |

> El hueco de UI está reservado en **Ajustes → sección “Cuenta”**, debajo de
> “Correo electrónico”/“Miembro desde” y antes de “Cerrar sesión”. No requiere
> tocar `shared/services/**`, `components/**` ni `modules/**`: el otro agente
> puede consumir `Constants.expoConfig?.extra?.accountDeletionUrl` y el store
> de autenticación.

## Flujo in-app requerido

1. **Ajustes → Cuenta → Eliminar cuenta** (texto destructivo, no oculto).
2. Pantalla/modal con:
   - Qué se borra: perfil, notas, gimnasio, lista de compras, sesiones,
     membresías de tiendas.
   - Qué se conserva: registros contables/fiscales hasta 5 años sin datos de
     contacto directos.
   - Consecuencia: la cuenta deja de ser accesible y se cierran las sesiones.
3. Confirmación explícita. Recomendado: escribir el nombre de usuario o la
   palabra `ELIMINAR`, y pedir la contraseña o reautenticación biométrica.
4. Llamada al backend con el token actual. El backend debe:
   - revocar tokens/sesiones,
   - anonimizar el perfil (nombre, email, avatar, banner),
   - eliminar notas, gimnasio, lista de compras y datos personales,
   - conservar únicamente los registros financieros/fiscales necesarios sin
     datos de contacto directos,
   - responder 204/200.
5. Cerrar sesión local (`useAuthStore.logout()` + limpiar stores) y volver al
   login con un mensaje de confirmación.
6. Si falla la red, no borrar nada localmente: mostrar error y permitir
   reintentar o usar la vía web.

### Contrato sugerido para el backend

```http
DELETE /users/me
Authorization: Bearer <token>
Content-Type: application/json

{ "confirm": "ELIMINAR", "password": "<opcional si se reautentica>" }
```

Respuestas:

- `204 No Content`: cuenta eliminada/anonimizada.
- `401`: sesión inválida.
- `403`: confirmación incorrecta o cuenta con rol de propietario de tienda que
  requiere transferencia previa.
- `409`: la cuenta es dueña de una tienda compartida; indicar que primero debe
  transferir la propiedad o eliminar la tienda.

La cuenta demo de revisión **no** debe usarse para probar el borrado en
producción.

## Flujo web (ya publicado)

https://app.malet.app/account-deletion

- Explica el borrado in-app y el enlace por correo.
- No exige iniciar sesión; el formulario genera un `mailto:` a
  privacy@malet.app con los datos de la cuenta.
- El equipo responde en un plazo orientativo de 30 días.
- Debe enlazarse desde la ficha de Play y desde la política de privacidad.

## Retención legal de datos financieros

- Facturas, recibos, ventas y registros contables pueden conservarse hasta
  **5 años** desde la última operación o el plazo fiscal aplicable.
- Se conservan importes, fechas y líneas necesarias; se eliminan o anonimizan
  datos de contacto directos.
- Algunos documentos fiscales pueden conservar el nombre del cliente por
  obligación legal. Esto debe explicarse en la pantalla de borrado in-app y en
  la política de privacidad (ya está en `PrivacyPage`).
- No se conservan credenciales, tokens ni fotos de perfil tras el borrado.

## Texto sugerido para la UI

```text
Eliminar cuenta

Esta acción es permanente. Se borrarán tu perfil, tus notas, tus datos de
gimnasio, tu lista de compras y tus sesiones. También se cerrará la sesión en
todos tus dispositivos.

Los registros de ventas, facturas y contabilidad pueden conservarse hasta 5
años por obligaciones fiscales, sin tus datos de contacto directos.

¿Quieres eliminar tu cuenta?
[Cancelar] [Eliminar cuenta]
```

## Checklist de Play Console

- [ ] URL de borrado en **App content → Data deletion**.
- [ ] Borrado in-app visible y funcional antes de producción.
- [ ] La URL web carga sin login y explica el proceso.
- [ ] La política de privacidad enlaza la URL de borrado.
- [ ] El borrado revoca tokens y cierra sesiones.
- [ ] Los datos financieros retenidos quedan sin datos de contacto directos.
- [ ] Probar el flujo con una cuenta de prueba y verificar en la base de datos.
