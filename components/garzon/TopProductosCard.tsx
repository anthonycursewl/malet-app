import TextMalet from '@/components/TextMalet/TextMalet';
import { TopProducto } from '@/shared/interfaces/garzon.interfaces';
import { formatNumber, getFormatLocale } from '@/shared/i18n/format';
import React, { memo, useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Image, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import ModalOptions from '../shared/ModalOptions';

const toUSD = (bs: number, tasa: string) => {
    const t = parseFloat(tasa);
    return t > 0 ? bs / t : 0;
};

const FLAG_VE = 'https://flagcdn.com/w40/ve.png';
const INITIAL_ITEMS_COUNT = 4;

interface TopProductosCardProps {
    data: TopProducto[];
}

const RANK_STYLES = [
    { bg: '#ffead1e5', text: '#ffbe75', bar: '#f3b954' },
    { bg: '#ebebeb', text: '#797979', bar: '#22236b' },
    { bg: '#ebebeb', text: '#797979', bar: '#682044' },
];
const DEFAULT_RANK_STYLE = { bg: '#F3F4F6', text: '#6B7280', bar: '#9CA3AF' };

const getRankStyle = (index: number) => RANK_STYLES[index] ?? DEFAULT_RANK_STYLE;

const FormattedAmount = memo(({ value, prefix = 'Bs', color = '#374151' }: {
    value: number;
    prefix?: string;
    color?: string;
}) => {
    const { i18n } = useTranslation('garzon');
    const formatted = formatNumber(value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const decimalSeparator = getFormatLocale(i18n.language).startsWith('es') ? ',' : '.';
    const [intPart, decPart] = formatted.split(decimalSeparator);

    return (
        <View style={styles.amountRow}>
            <TextMalet style={[styles.amountInt, { color }]}>{prefix} {intPart}</TextMalet>
            <TextMalet style={styles.amountDec}>{decimalSeparator}{decPart}</TextMalet>
        </View>
    );
});

const ProductItem = memo(({ producto, index, maxTotal, onPress }: {
    producto: TopProducto;
    index: number;
    maxTotal: number;
    onPress: (producto: TopProducto, index: number) => void;
}) => {
    const { t } = useTranslation('garzon');
    const { total, costo, cantidad, ganancia, margenPct, progressWidth, totalUSD, costoUSD, gananciaUSD } = useMemo(() => {
        const t = parseFloat(producto.total);
        const c = parseFloat(producto.costo);
        const cant = parseInt(producto.cantidad);
        const gan = t - c;
        const tasa = producto.articulos.tasacambio;
        return {
            total: t,
            costo: c,
            cantidad: cant,
            ganancia: gan,
            margenPct: (gan / t) * 100,
            progressWidth: (t / maxTotal) * 100,
            totalUSD: toUSD(t, tasa),
            costoUSD: toUSD(c, tasa),
            gananciaUSD: toUSD(gan, tasa),
        };
    }, [producto.total, producto.costo, producto.cantidad, producto.articulos.tasacambio, maxTotal]);

    const rankStyle = getRankStyle(index);
    const articulo = producto.articulos;

    const handlePress = useCallback(() => {
        console.log(producto, index);
        onPress(producto, index);
    }, [onPress, producto, index]);

    return (
        <TouchableOpacity
            style={styles.productCard}
            onPress={handlePress}
            activeOpacity={0.7}
        >
            <View style={styles.productHeader}>
                <View style={styles.productLeft}>
                    <View style={[styles.rankBadge, { backgroundColor: rankStyle.bg }]}>
                        <TextMalet style={[styles.rankText, { color: rankStyle.text }]}>
                            {index + 1}
                        </TextMalet>
                    </View>
                    <View style={styles.productDetails}>
                        <TextMalet style={styles.productName} numberOfLines={1} ellipsizeMode="tail">
                            {articulo.descripcion}
                        </TextMalet>
                        <View style={styles.productMeta}>
                            <TextMalet style={styles.productCode} numberOfLines={1}>
                                {articulo.codigo}
                            </TextMalet>
                            <View style={styles.dotSeparator} />
                            <TextMalet style={styles.departmentText} numberOfLines={1}>
                                {articulo.departamento.descripcion}
                            </TextMalet>
                        </View>
                    </View>
                </View>
                <View style={styles.quantityBadge}>
                    <TextMalet style={styles.quantityText}>{cantidad}</TextMalet>
                    <TextMalet style={styles.quantityLabel}>{t('products.units')}</TextMalet>
                </View>
            </View>

            <View style={styles.progressRow}>
                <View style={styles.progressBar}>
                    <View
                        style={[
                            styles.progressFill,
                            { width: `${progressWidth}%`, backgroundColor: rankStyle.bar }
                        ]}
                    />
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                    <FormattedAmount value={total} color="#525252" />
                    <FormattedAmount value={totalUSD} prefix="$" color="#9CA3AF" />
                </View>
            </View>

            <View style={styles.statsRow}>
                <View style={styles.statItem}>
                    <TextMalet style={styles.statLabel}>{t('products.cost')}</TextMalet>
                    <TextMalet style={styles.statValue}>
                        Bs {formatNumber(costo, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                    </TextMalet>
                    <TextMalet style={styles.statValueUSD}>
                        ${formatNumber(costoUSD, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </TextMalet>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statItem}>
                    <TextMalet style={styles.statLabel}>{t('products.margin')}</TextMalet>
                    <TextMalet style={[styles.statValue, margenPct >= 30 ? styles.statValueGood : styles.statValueWarn]}>
                        {margenPct.toFixed(1)}%
                    </TextMalet>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statItem}>
                    <TextMalet style={styles.statLabel}>{t('products.profit')}</TextMalet>
                    <TextMalet style={[styles.statValue, styles.statValueGood]}>
                        Bs {formatNumber(ganancia, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                    </TextMalet>
                    <TextMalet style={styles.statValueUSD}>
                        ${formatNumber(gananciaUSD, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </TextMalet>
                </View>
            </View>
        </TouchableOpacity>
    );
});

const ProductDetailModal = memo(({
    visible,
    onClose,
    producto,
    index
}: {
    visible: boolean;
    onClose: () => void;
    producto: TopProducto | null;
    index: number;
}) => {
    const { t } = useTranslation('garzon');
    const lastProductRef = React.useRef<{ producto: TopProducto; index: number } | null>(null);

    if (producto) {
        lastProductRef.current = { producto, index };
    }
    const displayData = producto ?? lastProductRef.current?.producto;
    const displayIndex = producto ? index : (lastProductRef.current?.index ?? 0);

    if (!displayData) return null;

    const total = parseFloat(displayData.total);
    const costo = parseFloat(displayData.costo);
    const cantidad = parseInt(displayData.cantidad);
    const ganancia = total - costo;
    const margenPct = (ganancia / total) * 100;
    const gananciaPorUnidad = ganancia / cantidad;
    const tasa = displayData.articulos.tasacambio;
    const totalUSD = toUSD(total, tasa);
    const costoUSD = toUSD(costo, tasa);
    const gananciaUSD = toUSD(ganancia, tasa);
    const gananciaPorUnidadUSD = toUSD(gananciaPorUnidad, tasa);
    const rankStyle = getRankStyle(displayIndex);
    const articulo = displayData.articulos;

    return (
        <ModalOptions visible={visible} onClose={onClose}>
            <ScrollView
                style={styles.modalScrollView}
                contentContainerStyle={styles.modalContent}
                showsVerticalScrollIndicator={false}
            >
                <View style={styles.modalHeader}>
                    <View style={[styles.modalRankBadge, { backgroundColor: rankStyle.bg }]}>
                        <TextMalet style={[styles.modalRankText, { color: rankStyle.text }]}>
                            #{index + 1}
                        </TextMalet>
                    </View>
                    <View style={styles.modalTitleContainer}>
                        <TextMalet style={styles.modalTitle} numberOfLines={2}>
                            {articulo.descripcion}
                        </TextMalet>
                        <TextMalet style={styles.modalCode}>{articulo.codigo}</TextMalet>
                    </View>
                </View>

                <View style={styles.modalTag}>
                    <TextMalet style={styles.modalTagText}>
                        {articulo.departamento.descripcion}
                    </TextMalet>
                </View>

                <View style={styles.modalQuickStats}>
                    <View style={styles.modalQuickStatItem}>
                        <TextMalet style={styles.modalQuickStatValue}>{cantidad}</TextMalet>
                        <TextMalet style={styles.modalQuickStatLabel}>{t('products.detail.unitsSold')}</TextMalet>
                    </View>
                    <View style={styles.modalQuickStatDivider} />
                    <View style={styles.modalQuickStatItem}>
                        <View style={styles.modalAmountRow}>
                            <Image source={{ uri: FLAG_VE }} style={styles.modalFlagIcon} />
                            <TextMalet style={[styles.modalQuickStatValue, { color: '#505050' }]}>
                                {formatNumber(total, { minimumFractionDigits: 2 })}
                            </TextMalet>
                        </View>
                        <TextMalet style={[styles.modalQuickStatValue, { fontSize: 11, color: '#9CA3AF' }]}>
                            ${formatNumber(totalUSD, { minimumFractionDigits: 2 })}
                        </TextMalet>
                        <TextMalet style={styles.modalQuickStatLabel}>{t('products.detail.totalSold')}</TextMalet>
                    </View>
                </View>

                <View style={styles.modalSection}>
                    <TextMalet style={styles.modalSectionTitle}>{t('products.detail.financialBreakdown')}</TextMalet>
                    <View style={styles.modalInfoRow}>
                        <TextMalet style={styles.modalInfoLabel}>{t('products.detail.totalCost')}</TextMalet>
                        <View style={{ alignItems: 'flex-end' }}>
                            <TextMalet style={styles.modalInfoValue}>
                                Bs {formatNumber(costo, { minimumFractionDigits: 2 })}
                            </TextMalet>
                            <TextMalet style={styles.modalInfoValueUSD}>
                                ${formatNumber(costoUSD, { minimumFractionDigits: 2 })}
                            </TextMalet>
                        </View>
                    </View>
                    <View style={styles.modalInfoRow}>
                        <TextMalet style={styles.modalInfoLabel}>{t('products.detail.grossProfit')}</TextMalet>
                        <View style={{ alignItems: 'flex-end' }}>
                            <TextMalet style={[styles.modalInfoValue, { color: '#059669' }]}>
                                Bs {formatNumber(ganancia, { minimumFractionDigits: 2 })}
                            </TextMalet>
                            <TextMalet style={styles.modalInfoValueUSD}>
                                ${formatNumber(gananciaUSD, { minimumFractionDigits: 2 })}
                            </TextMalet>
                        </View>
                    </View>
                    <View style={styles.modalInfoRow}>
                        <TextMalet style={styles.modalInfoLabel}>{t('products.detail.profitMargin')}</TextMalet>
                        <TextMalet style={[styles.modalInfoValue, margenPct >= 30 ? { color: '#059669' } : { color: '#D97706' }]}>
                            {margenPct.toFixed(2)}%
                        </TextMalet>
                    </View>
                    <View style={styles.modalInfoRow}>
                        <TextMalet style={styles.modalInfoLabel}>{t('products.detail.profitPerUnit')}</TextMalet>
                        <View style={{ alignItems: 'flex-end' }}>
                            <TextMalet style={styles.modalInfoValue}>
                                Bs {formatNumber(gananciaPorUnidad, { minimumFractionDigits: 2 })}
                            </TextMalet>
                            <TextMalet style={styles.modalInfoValueUSD}>
                                ${formatNumber(gananciaPorUnidadUSD, { minimumFractionDigits: 2 })}
                            </TextMalet>
                        </View>
                    </View>
                </View>

                <View style={styles.modalSection}>
                    <TextMalet style={styles.modalSectionTitle}>{t('products.detail.itemInfo')}</TextMalet>
                    <View style={styles.modalDescriptionContainer}>
                        <TextMalet style={styles.modalDescriptionLabel}>{t('products.detail.description')}</TextMalet>
                        <TextMalet style={styles.modalDescriptionText}>
                            {articulo.descripcion}
                        </TextMalet>
                    </View>
                    <View style={styles.modalInfoRow}>
                        <TextMalet style={styles.modalInfoLabel}>{t('products.detail.weight')}</TextMalet>
                        <TextMalet style={styles.modalInfoValue}>{articulo.peso}</TextMalet>
                    </View>
                    <View style={styles.modalInfoRow}>
                        <TextMalet style={styles.modalInfoLabel}>{t('products.detail.status')}</TextMalet>
                        <TextMalet style={[styles.modalInfoValue, { color: articulo.activo ? '#059669' : '#DC2626' }]}>
                            {articulo.activo ? t('products.detail.active') : t('products.detail.inactive')}
                        </TextMalet>
                    </View>
                </View>
            </ScrollView>
        </ModalOptions>
    );
});

const TopProductosCard = memo(({ data }: TopProductosCardProps) => {
    const { t } = useTranslation('garzon');
    const [showAll, setShowAll] = useState(false);

    const [selectedProduct, setSelectedProduct] = useState<{ producto: TopProducto; index: number } | null>(null);

    const visibleData = useMemo(() => {
        return showAll ? data : data.slice(0, INITIAL_ITEMS_COUNT);
    }, [data, showAll]);

    const hasMoreItems = data.length > INITIAL_ITEMS_COUNT;
    const remainingCount = data.length - INITIAL_ITEMS_COUNT;

    const { totalVendido, totalGanancia, maxTotal, totalVendidoUSD, totalGananciaUSD } = useMemo(() => {
        let vendido = 0;
        let ganancia = 0;
        let max = 0;
        let vendidoUSD = 0;
        let gananciaUSD = 0;

        for (const item of data) {
            const total = parseFloat(item.total);
            const costo = parseFloat(item.costo);
            const tasa = item.articulos.tasacambio;
            vendido += total;
            ganancia += (total - costo);
            if (total > max) max = total;
            vendidoUSD += toUSD(total, tasa);
            gananciaUSD += toUSD(total - costo, tasa);
        }

        return { totalVendido: vendido, totalGanancia: ganancia, maxTotal: max, totalVendidoUSD: vendidoUSD, totalGananciaUSD: gananciaUSD };
    }, [data]);

    const handleProductPress = useCallback((producto: TopProducto, index: number) => {
        setSelectedProduct({ producto, index });
    }, []);

    const handleCloseModal = useCallback(() => {
        setSelectedProduct(null);
    }, []);

    const renderItem = useCallback(({ item, index }: { item: TopProducto; index: number }) => (
        <ProductItem
            producto={item}
            index={index}
            maxTotal={maxTotal}
            onPress={handleProductPress}
        />
    ), [maxTotal, handleProductPress]);

    const keyExtractor = useCallback((item: TopProducto) => item.articulos.id.toString(), []);

    const ItemSeparator = useCallback(() => <View style={styles.itemSeparator} />, []);

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <View>
                    <TextMalet style={styles.title}>{t('products.title')}</TextMalet>
                    <TextMalet style={styles.subtitle}>{t('products.subtitle', { count: data.length })}</TextMalet>
                </View>
            </View>

            <FlatList
                data={visibleData}
                renderItem={renderItem}
                keyExtractor={keyExtractor}
                ItemSeparatorComponent={ItemSeparator}
                scrollEnabled={false}
                removeClippedSubviews={true}
                initialNumToRender={INITIAL_ITEMS_COUNT}
                maxToRenderPerBatch={4}
                windowSize={5}
                getItemLayout={(_, index) => ({
                    length: 130,
                    offset: 130 * index + 12 * index,
                    index,
                })}
            />

            {hasMoreItems && (
                <TouchableOpacity
                    style={styles.showMoreButton}
                    onPress={() => setShowAll(!showAll)}
                    activeOpacity={0.7}
                >
                    <TextMalet style={styles.showMoreText}>
                        {showAll
                            ? t('products.showLess')
                            : t('products.showMore', { count: remainingCount })}
                    </TextMalet>
                </TouchableOpacity>
            )}

            <View style={styles.summaryRow}>
                <View style={styles.summaryItem}>
                    <TextMalet style={styles.summaryLabel}>{t('products.totalSold')}</TextMalet>
                    <View style={{ alignItems: 'center' }}>
                        <FormattedAmount value={totalVendido} color="#10B981" />
                        <FormattedAmount value={totalVendidoUSD} prefix="$" color="#9CA3AF" />
                    </View>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryItem}>
                    <TextMalet style={styles.summaryLabel}>{t('products.netProfit')}</TextMalet>
                    <View style={{ alignItems: 'center' }}>
                        <FormattedAmount value={totalGanancia} color="#059669" />
                        <FormattedAmount value={totalGananciaUSD} prefix="$" color="#9CA3AF" />
                    </View>
                </View>
            </View>

            <ProductDetailModal
                visible={selectedProduct !== null}
                onClose={handleCloseModal}
                producto={selectedProduct?.producto ?? null}
                index={selectedProduct?.index ?? 0}
            />
        </View>
    );
});

const styles = StyleSheet.create({
    container: {
        backgroundColor: '#FFFFFF',
        borderBottomColor: '#363636ff',
        borderBottomWidth: 1,
        borderTopColor: '#363636ff',
        borderTopWidth: 1,
        borderStyle: 'dashed',
        padding: 16,
    },
    header: {
        marginBottom: 16,
    },
    title: {
        fontSize: 18,
        fontWeight: '700',
        color: '#1F2937',
    },
    subtitle: {
        fontSize: 12,
        color: '#9CA3AF',
        marginTop: 2,
    },
    list: {
        gap: 12,
    },
    itemSeparator: {
        height: 12,
    },
    showMoreButton: {
        alignSelf: 'center',
        marginTop: 12,
        paddingVertical: 8,
        paddingHorizontal: 16,
        backgroundColor: '#F3F4F6',
        borderRadius: 20,
    },
    showMoreText: {
        fontSize: 13,
        fontWeight: '600',
        color: '#6B7280',
    },
    productCard: {
        backgroundColor: '#FAFAFA',
        borderRadius: 10,
        padding: 12,
        gap: 10,
    },
    productHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
    },
    productLeft: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 10,
        flex: 1,
    },
    rankBadge: {
        width: 22,
        height: 22,
        borderRadius: 6,
        justifyContent: 'center',
        alignItems: 'center',
    },
    rankText: {
        fontSize: 11,
        fontWeight: '700',
    },
    productDetails: {
        flex: 1,
        gap: 2,
    },
    productName: {
        fontSize: 14,
        fontWeight: '600',
        color: '#1F2937',
    },
    productMeta: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    productCode: {
        fontSize: 10,
        color: '#9CA3AF',
    },
    dotSeparator: {
        width: 3,
        height: 3,
        borderRadius: 1.5,
        backgroundColor: '#D1D5DB',
    },
    departmentText: {
        fontSize: 10,
        color: '#6B7280',
        flex: 1,
    },
    quantityBadge: {
        alignItems: 'center',
        backgroundColor: '#F3F4F6',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6,
    },
    quantityText: {
        fontSize: 14,
        fontWeight: '700',
        color: '#374151',
    },
    quantityLabel: {
        fontSize: 9,
        color: '#9CA3AF',
        marginTop: -2,
    },
    progressRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    progressBar: {
        flex: 1,
        height: 6,
        backgroundColor: '#E5E7EB',
        borderRadius: 3,
        overflow: 'hidden',
    },
    progressFill: {
        height: '100%',
        borderRadius: 3,
    },
    amountRow: {
        flexDirection: 'row',
        alignItems: 'baseline',
    },
    amountInt: {
        fontSize: 14,
        fontWeight: '700',
    },
    amountDec: {
        fontSize: 11,
        fontWeight: '600',
        color: '#9CA3AF',
    },
    statsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingTop: 8,
        borderTopWidth: 1,
        borderTopColor: '#F3F4F6',
    },
    statItem: {
        flex: 1,
        alignItems: 'center',
    },
    statDivider: {
        width: 1,
        height: 24,
        backgroundColor: '#E5E7EB',
    },
    statLabel: {
        fontSize: 9,
        color: '#9CA3AF',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    statValue: {
        fontSize: 12,
        fontWeight: '600',
        color: '#374151',
        marginTop: 1,
    },
    statValueGood: {
        color: '#059669',
    },
    statValueWarn: {
        color: '#D97706',
    },
    statValueUSD: {
        fontSize: 9,
        fontWeight: '500',
        color: '#9CA3AF',
        marginTop: 0,
    },
    summaryRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 16,
        paddingTop: 14,
        borderTopWidth: 1,
        borderTopColor: '#F3F4F6',
    },
    summaryItem: {
        flex: 1,
        alignItems: 'center',
        gap: 4,
    },
    summaryDivider: {
        width: 1,
        height: 32,
        backgroundColor: '#E5E7EB',
    },
    summaryLabel: {
        fontSize: 11,
        color: '#6B7280',
    },
    modalScrollView: {
        maxHeight: 450,
    },
    modalContent: {
        gap: 16,
        paddingBottom: 8,
    },
    modalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        flexWrap: 'wrap',
    },
    modalRankBadge: {
        width: 32,
        height: 32,
        borderRadius: 8,
        justifyContent: 'center',
        alignItems: 'center',
    },
    modalRankText: {
        fontSize: 13,
        fontWeight: '700',
    },
    modalTitleContainer: {
        flex: 1,
        gap: 2,
    },
    modalTitle: {
        fontSize: 15,
        fontWeight: '700',
        color: '#1F2937',
    },
    modalCode: {
        fontSize: 11,
        color: '#9CA3AF',
    },
    modalTag: {
        alignSelf: 'flex-start',
        backgroundColor: '#e6e6e6',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 22,
    },
    modalTagText: {
        fontSize: 10,
        fontWeight: '600',
        color: '#424247',
    },
    modalDescriptionContainer: {
        gap: 4,
        paddingBottom: 8,
        borderBottomWidth: 1,
        borderBottomColor: '#F3F4F6',
    },
    modalDescriptionLabel: {
        fontSize: 11,
        color: '#9CA3AF',
        textTransform: 'uppercase',
    },
    modalDescriptionText: {
        fontSize: 13,
        color: '#374151',
        lineHeight: 18,
    },
    modalQuickStats: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 10,
        borderTopWidth: 1,
        borderBottomWidth: 1,
        borderColor: '#F3F4F6',
    },
    modalQuickStatItem: {
        flex: 1,
        alignItems: 'center',
        gap: 2,
    },
    modalQuickStatValue: {
        fontSize: 15,
        fontWeight: '700',
        color: '#1F2937',
    },
    modalQuickStatLabel: {
        fontSize: 10,
        color: '#9CA3AF',
    },
    modalQuickStatDivider: {
        width: 1,
        height: 28,
        backgroundColor: '#E5E7EB',
    },
    modalAmountRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
    },
    modalFlagIcon: {
        width: 16,
        height: 11,
        borderRadius: 2,
    },
    modalSection: {
        gap: 8,
    },
    modalSectionTitle: {
        fontSize: 13,
        fontWeight: '700',
        color: '#374151',
        marginBottom: 4,
    },
    modalInfoRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 6,
        borderBottomWidth: 1,
        borderBottomColor: '#F3F4F6',
    },
    modalInfoLabel: {
        fontSize: 13,
        color: '#6B7280',
    },
    modalInfoValue: {
        fontSize: 13,
        fontWeight: '600',
        color: '#1F2937',
    },
    modalInfoValueUSD: {
        fontSize: 10,
        fontWeight: '500',
        color: '#9CA3AF',
        marginTop: -2,
    },
});

export default TopProductosCard;
