import { memo } from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import { SkeletonShimmer } from '@/components/cuaderno/Skeletons';
import { styles } from './styles';

/** Bloque gris estático: hereda el brillo del `SkeletonShimmer` que lo envuelve. */
const StaticBlock = ({ style }: { style?: StyleProp<ViewStyle> }) => (
    <View style={[styles.shimmerBase, style]} />
);

/**
 * Bloque con brillo propio. Se mantiene la export para quien lo consuma de
 * forma aislada, pero las listas usan un único `SkeletonShimmer` que envuelve
 * todas las filas y deja los bloques estáticos.
 */
export const ShimmerEffect = memo(({ style }: { style?: StyleProp<ViewStyle> }) => (
    <SkeletonShimmer style={[styles.shimmerBase, style]}>{null}</SkeletonShimmer>
));
ShimmerEffect.displayName = 'ShimmerEffect';

export const SkeletonTransactionItem = memo(({ delay: _delay }: { delay: number }) => (
    <View style={styles.skeletonTransaction}>
        <View style={styles.skeletonTransactionLeft}>
            <StaticBlock style={[styles.skeletonCircle, { width: 40, height: 40, marginRight: 12 }]} />
            <View>
                <StaticBlock style={{ width: 120, height: 16, marginBottom: 6, borderRadius: 4 }} />
                <StaticBlock style={{ width: 80, height: 12, borderRadius: 4 }} />
            </View>
        </View>
        <StaticBlock style={{ width: 70, height: 18, borderRadius: 4 }} />
    </View>
));
SkeletonTransactionItem.displayName = 'SkeletonTransactionItem';

export const SkeletonLoader = memo(() => (
    <SkeletonShimmer style={styles.skeletonContainer}>
        <View style={styles.skeletonNavbar}>
            <StaticBlock style={{ width: 60, height: 24, borderRadius: 4 }} />
            <View style={{ alignItems: 'center', gap: 4 }}>
                <StaticBlock style={{ width: 100, height: 20, borderRadius: 4 }} />
                <StaticBlock style={{ width: 140, height: 12, borderRadius: 4 }} />
            </View>
            <StaticBlock style={{ width: 30, height: 30, borderRadius: 8 }} />
        </View>

        <View style={{ paddingHorizontal: 16 }}>
            {[0, 1, 2, 3, 4, 5, 6, 7].map((index) => (
                <SkeletonTransactionItem key={index} delay={index * 80} />
            ))}
        </View>
    </SkeletonShimmer>
));
SkeletonLoader.displayName = 'SkeletonLoader';
