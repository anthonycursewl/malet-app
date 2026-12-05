import { StyleSheet, View } from 'react-native';
import {
    SkeletonBlock,
    SkeletonShimmer,
} from '@/components/cuaderno/Skeletons';

interface NoteListSkeletonProps {
    /** `trash` replica la papelera; `shared` la lista de compartidas contigo. */
    variant: 'trash' | 'shared';
    rows?: number;
}

/**
 * Skeleton de las listas de notas (papelera y compartidas). Mantiene el mismo
 * alto de fila que el contenido real (título, extracto de dos líneas, metadatos
 * y acciones/avatar) para que la lista no salte al terminar la carga.
 *
 * El brillo lo aporta el `SkeletonShimmer` compartido: una sola banda animada
 * recorre todas las filas.
 */
export default function NoteListSkeleton({
    variant,
    rows = 6,
}: NoteListSkeletonProps) {
    const isShared = variant === 'shared';

    return (
        <SkeletonShimmer style={styles.list}>
            {Array.from({ length: rows }).map((_, index) => (
                <View
                    key={index}
                    style={[
                        styles.row,
                        isShared && styles.sharedRow,
                        index === rows - 1 && styles.lastRow,
                    ]}
                >
                    {isShared ? (
                        <SkeletonBlock w={42} h={42} r={21} />
                    ) : null}

                    <View style={styles.main}>
                        {isShared ? (
                            <View style={styles.ownerRow}>
                                <SkeletonBlock w={104} h={11} r={5} />
                                <SkeletonBlock w={58} h={10} r={5} />
                            </View>
                        ) : null}

                        <SkeletonBlock
                            w="74%"
                            h={14}
                            r={6}
                            style={isShared && styles.sharedTitle}
                        />
                        <SkeletonBlock w="96%" h={12} r={5} />
                        <SkeletonBlock w="62%" h={12} r={5} />

                        <View style={styles.metaRow}>
                            <SkeletonBlock w={84} h={9} r={4} />
                            {isShared ? (
                                <SkeletonBlock w={52} h={9} r={4} />
                            ) : null}
                        </View>
                    </View>

                    {isShared ? (
                        <SkeletonBlock w={12} h={18} r={4} />
                    ) : (
                        <View style={styles.actions}>
                            <SkeletonBlock w={36} h={36} r={18} />
                            <SkeletonBlock w={36} h={36} r={18} />
                        </View>
                    )}
                </View>
            ))}
        </SkeletonShimmer>
    );
}

const styles = StyleSheet.create({
    list: {
        paddingTop: 2,
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingVertical: 12,
        paddingHorizontal: 2,
        borderBottomWidth: 1,
        borderBottomColor: '#ececeb',
    },
    sharedRow: {
        paddingVertical: 12,
    },
    lastRow: {
        borderBottomWidth: 0,
    },
    main: {
        flex: 1,
        gap: 4,
    },
    ownerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginBottom: 1,
    },
    sharedTitle: {
        marginTop: 1,
    },
    metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginTop: 1,
    },
    actions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
});
