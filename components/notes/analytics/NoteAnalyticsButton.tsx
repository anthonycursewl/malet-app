import { router, type Href } from 'expo-router';
import { ChartColumn, ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleProp, StyleSheet, TouchableOpacity, View, ViewStyle } from 'react-native';
import TextMalet from '@/components/TextMalet/TextMalet';

/** Ruta tipada (el mapa de rutas de expo-router se regenera al compilar). */
export const noteAnalyticsHref = (id: string): Href =>
  ({ pathname: '/notes/analytics', params: { id } }) as unknown as Href;

/** Abre la pantalla de analítica de una nota. */
export function openNoteAnalytics(id: string): void {
  router.push(noteAnalyticsHref(id));
}

interface NoteAnalyticsButtonProps {
  noteId: string;
  isPublic?: boolean;
  label?: string;
  variant?: 'solid' | 'outline';
  style?: StyleProp<ViewStyle>;
}

/**
 * Botón de acceso a la analítica de una nota pública. Devuelve `null` si la
 * nota es privada para no ofrecer una ruta que el backend rechazaría.
 *
 * La integración en el editor queda a cargo del agente que edita
 * `app/notes/note.tsx`; este componente solo expone la navegación.
 */
export default function NoteAnalyticsButton({
  noteId,
  isPublic = true,
  label,
  variant = 'outline',
  style,
}: NoteAnalyticsButtonProps) {
  const { t } = useTranslation('notes');
  if (!isPublic) return null;

  const text = label ?? t('analytics.viewLink');
  const solid = variant === 'solid';

  return (
    <TouchableOpacity
      style={[styles.button, solid ? styles.buttonSolid : styles.buttonOutline, style]}
      onPress={() => openNoteAnalytics(noteId)}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={text}
    >
      <View style={styles.iconWrap}>
        <ChartColumn size={15} color={solid ? '#ffffff' : '#333333'} />
      </View>
      <TextMalet style={[styles.label, solid && styles.labelSolid]} numberOfLines={1}>
        {text}
      </TextMalet>
      <ChevronRight size={15} color={solid ? '#d9d9d9' : '#9a9a9a'} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 11,
  },
  buttonSolid: {
    backgroundColor: '#111111',
  },
  buttonOutline: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.12)',
  },
  iconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#333333',
  },
  labelSolid: {
    color: '#ffffff',
  },
});
