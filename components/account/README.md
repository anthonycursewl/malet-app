# Eliminación de cuenta (móvil)

Archivos nuevos para cumplir el requisito de Google Play de borrado in-app:

- `shared/services/account/account.service.ts` — `deleteMyAccount()` llama a
  `DELETE /users/me` con el token actual mediante `secureFetch`.
- `components/account/DeleteAccountSection.tsx` — tarjeta con explicación,
  doble confirmación (`Alert`), estado de carga/error y callback `onDeleted`.

## Integración

El componente **no** está montado en ninguna pantalla todavía. Para añadirlo a
Ajustes, importa el componente y pásale una función que limpie la sesión local y
navegue fuera:

```tsx
import DeleteAccountSection from '@/components/account/DeleteAccountSection';
import { router } from 'expo-router';

// Dentro del componente de Ajustes, después de la sección "Sesión":
const handleDeleted = async () => {
    await logoutAccount();
    await logoutWallet();
    await logout();
    router.replace('/');
};

<DeleteAccountSection onDeleted={handleDeleted} />;
```

`onDeleted` solo se ejecuta cuando el backend responde `success: true`. La
tarjeta ya muestra la doble confirmación y los estados de carga/error, así que
no hace falta duplicarlos en la pantalla.

## Flujo del backend

`DELETE /users/me` requiere JWT, es idempotente, anonimiza el perfil, revoca
tokens y elimina notas/gimnasio/tareas. Las ventas y registros contables se
conservan sin datos de contacto directos por obligación legal. La página web
pública equivalente es `/account-deletion`.
