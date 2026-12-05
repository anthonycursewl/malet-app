import { StyleSheet, View } from 'react-native';
import {
    SkeletonBlock,
    SkeletonShimmer,
} from '@/components/cuaderno/Skeletons';

/** Anchos deterministas de los párrafos del lector (evita saltos de layout). */
const PARAGRAPHS: { w: `${number}%`; h: number }[] = [
    { w: '100%', h: 13 },
    { w: '94%', h: 13 },
    { w: '88%', h: 13 },
    { w: '97%', h: 13 },
    { w: '72%', h: 13 },
    { w: '100%', h: 12 },
    { w: '91%', h: 12 },
    { w: '84%', h: 12 },
    { w: '56%', h: 12 },
];

/**
 * Skeleton de los lectores de nota (privada compartida, pública y por token).
 * Replica la cabecera del autor, la píldora de solo lectura, la regla y el
 * cuerpo markdown, con el shimmer compartido sobre un único contenedor.
 */
export default function NoteReaderSkeleton() {
    return (
        <SkeletonShimmer style={styles.scroll}>
            <View style={styles.content}>
                <SkeletonBlock w="82%" h={26} r={8} />
                <SkeletonBlock w="54%" h={26} r={8} style={styles.titleLine} />

                <View style={styles.authorRow}>
                    <SkeletonBlock w={34} h={34} r={17} />
                    <View style={styles.authorTexts}>
                        <SkeletonBlock w={128} h={12} r={6} />
                        <SkeletonBlock w={172} h={10} r={5} style={styles.authorMeta} />
                    </View>
                </View>

                <SkeletonBlock w={134} h={24} r={12} style={styles.pill} />

                <View style={styles.rule} />

                <View style={styles.body}>
                    {PARAGRAPHS.map((paragraph, index) => (
                        <SkeletonBlock
                            key={index}
                            w={paragraph.w}
                            h={paragraph.h}
                            r={5}
                        />
                    ))}
                </View>

                <View style={styles.section}>
                    <SkeletonBlock w={84} h={9} r={4} />
                    <SkeletonBlock h={46} r={10} style={styles.sectionRow} />
                    <SkeletonBlock h={46} r={10} />
                </View>
            </View>
        </SkeletonShimmer>
    );
}

const styles = StyleSheet.create({
    scroll: {
        flex: 1,
    },
    content: {
        paddingTop: 10,
        paddingBottom: 48,
    },
    titleLine: {
        marginTop: 8,
    },
    authorRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 9,
        marginTop: 12,
    },
    authorTexts: {
        flex: 1,
        gap: 5,
    },
    authorMeta: {
        marginTop: 1,
    },
    pill: {
        marginTop: 10,
    },
    rule: {
        height: 1,
        backgroundColor: '#ececeb',
        marginVertical: 16,
    },
    body: {
        gap: 9,
    },
    section: {
        marginTop: 26,
        gap: 8,
    },
    sectionRow: {
        marginTop: 2,
    },
});
