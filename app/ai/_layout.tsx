import { Stack } from 'expo-router';

/**
 * Malet AI vive en su propia pila de navegación, separada del resto de la
 * app: chat y gestión de proveedores comparten una superficie a pantalla
 * completa sin chrome ni marcos de la aplicación.
 */
export default function MaletAiLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'fade',
        contentStyle: { backgroundColor: '#ffffff' },
      }}
    />
  );
}
