import { Redirect } from 'expo-router';

/**
 * App Link `https://app.malet.app/login`.
 *
 * No duplica el formulario: la pantalla de inicio (`/`) ya es el login y
 * redirige al dashboard si la sesión sigue siendo válida.
 */
export default function LoginRedirect() {
    return <Redirect href="/" />;
}
