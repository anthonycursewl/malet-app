import { appAlert } from '@/shared/services/alerts/appAlert';
import DateTimePicker from '@react-native-community/datetimepicker';
import { router, useFocusEffect, useLocalSearchParams, useNavigation } from 'expo-router';
import { Calendar, ChevronDown, Plus, Sparkles, Trash2, UserRound } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    TouchableOpacity,
    View, } from 'react-native';
import Button from '@/components/Button/Button';
import { InputField } from '@/components/AddWallet/InputField';
import LayoutAuthenticated from '@/components/Layout/LayoutAuthenticated';
import TextMalet from '@/components/TextMalet/TextMalet';
import ModalOptions from '@/components/shared/ModalOptions';
import CuadernoHeader from '@/components/cuaderno/CuadernoHeader';
import CustomerPickerModal from '@/components/cuaderno/CustomerPickerModal';
import { SaleFormSkeleton } from '@/components/cuaderno/Skeletons';
import DeletingOverlay from '@/components/cuaderno/DeletingOverlay';
import SaleProcessingOverlay from '@/components/cuaderno/SaleProcessingOverlay';
import SaleConfirmModal, { SaleDraft } from '@/components/cuaderno/SaleConfirmModal';
import { formatDateShort, currencyOf, formatMoney, notify, notifyUndo } from '@/components/cuaderno/format';
import {
    Customer,
    Sale,
    SaleInput,
    SaleItemInput,
    SaleReceiptInput,
    StoreCurrency,
    StoreProduct,
    STORE_CURRENCIES,
} from '@/shared/entities/SalesModule';
import { useAuthStore } from '@/shared/stores/useAuthStore';
import { useSalesModuleStore } from '@/shared/stores/useSalesModuleStore';

/** Solo dígitos con un punto decimal. */
const sanitizeDecimal = (text: string): string => {
    let cleaned = text.replace(/[^0-9.]/g, '');
    const parts = cleaned.split('.');
    if (parts.length > 2) cleaned = `${parts[0]}.${parts.slice(1).join('')}`;
    return cleaned;
};

const parseDecimal = (text: string): number => {
    const n = parseFloat(text);
    return Number.isFinite(n) && n >= 0 ? n : NaN;
};

/** Línea del carrito (los importes se editan como texto). */
interface CartLine {
    key: string;
    /** `null` en conceptos libres (servicios sin producto). */
    productId: string | null;
    /** Nombre del concepto libre (los productos lo resuelven del catálogo). */
    name: string;
    quantity: string;
    unitPrice: string;
    unitCost: string;
}

const conceptKey = () => `concept-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

/**
 * Crear o editar una venta (detalle con total y ganancia en vivo,
 * soft-delete con "Deshacer" y hard-delete para el creador).
 */
export default function SaleFormScreen() {
    const { t } = useTranslation('sales');
    const { store: storeId, id: saleId } = useLocalSearchParams<{
        store: string;
        id?: string;
    }>();
    const user = useAuthStore((s) => s.user);
    const products = useSalesModuleStore((s) => s.products);
    const loadProducts = useSalesModuleStore((s) => s.loadProducts);
    const paymentMethods = useSalesModuleStore((s) => s.paymentMethods);
    const customers = useSalesModuleStore((s) => s.customers);
    const fetchSale = useSalesModuleStore((s) => s.fetchSale);
    const createSale = useSalesModuleStore((s) => s.createSale);
    const updateSale = useSalesModuleStore((s) => s.updateSale);
    const deleteSale = useSalesModuleStore((s) => s.deleteSale);
    const hardDeleteSale = useSalesModuleStore((s) => s.hardDeleteSale);
    const issueReceipt = useSalesModuleStore((s) => s.issueReceipt);
    const fetchSaleReceipt = useSalesModuleStore((s) => s.fetchSaleReceipt);
    const currency = useSalesModuleStore((s) => currencyOf(s.currentStore));
    const receiptMode = useSalesModuleStore((s) => s.currentStore?.receipt_mode ?? 'ask');

    const isEdit = !!saleId;

    const [loadingSale, setLoadingSale] = useState(isEdit);
    const [sale, setSale] = useState<Sale | null>(null);
    const [paymentMethodId, setPaymentMethodId] = useState<string | null>(null);
    /** Carrito: una línea por producto. */
    const [lines, setLines] = useState<CartLine[]>([]);
    const [customerId, setCustomerId] = useState<string | null>(null);
    const [customerModalOpen, setCustomerModalOpen] = useState(false);
    const [refCurrency, setRefCurrency] = useState<StoreCurrency | null>(null);
    const [refAmount, setRefAmount] = useState('');
    const [soldAt, setSoldAt] = useState<Date>(new Date());
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [productModalOpen, setProductModalOpen] = useState(false);
    const [productSearch, setProductSearch] = useState('');
    const [conceptModalOpen, setConceptModalOpen] = useState(false);
    const [conceptName, setConceptName] = useState('');
    const [conceptPrice, setConceptPrice] = useState('');
    const [conceptCost, setConceptCost] = useState('');
    const [conceptQty, setConceptQty] = useState('1');
    const [saving, setSaving] = useState(false);
    const [confirmOpen, setConfirmOpen] = useState(false);
    /** Hay un borrado en curso (velo de carga en pantalla). */
    const [deleting, setDeleting] = useState(false);
    const [draft, setDraft] = useState<SaleDraft | null>(null);
    const [existingReceiptNumber, setExistingReceiptNumber] = useState<string | null>(null);

    const navigation = useNavigation();

    /**
     * Firma del formulario: sirve para saber si hay una venta en progreso.
     * En edición se compara con lo que se cargó, así abrirla no cuenta como cambio.
     */
    const formSignature = JSON.stringify([
        lines,
        paymentMethodId,
        customerId,
        soldAt,
        refCurrency,
        refAmount,
    ]);
    const initialSignature = useRef<string | null>(null);

    useEffect(() => {
        if (!isEdit || loadingSale || initialSignature.current !== null) return;
        initialSignature.current = formSignature;
    }, [isEdit, loadingSale, formSignature]);

    /** Se pone en true cuando salimos a propósito (guardar, eliminar, ...). */
    const allowExit = useRef(false);

    // Si hay una venta en progreso, se pregunta antes de salir.
    useFocusEffect(
        useCallback(() => {
            const unsubscribe = navigation.addListener('beforeRemove', (event: any) => {
                if (allowExit.current) return;

                // Se calcula fuera del render: en edición, abrir la venta no cuenta.
                const dirty = isEdit
                    ? initialSignature.current !== null && formSignature !== initialSignature.current
                    : lines.length > 0;

                if (!dirty) return;

                event.preventDefault();
                appAlert.alert(
                    t('saleForm.inProgressTitle'),
                    t('saleForm.inProgressMessage'),
                    [
                        { text: t('saleForm.keepEditing'), style: 'cancel' },
                        {
                            text: t('saleForm.leave'),
                            style: 'destructive',
                            onPress: () => {
                                allowExit.current = true;
                                navigation.dispatch(event.data.action);
                            },
                        },
                    ],
                );
            });

            return unsubscribe;
        }, [navigation, isEdit, formSignature, lines.length, t]),
    );

    useEffect(() => {
        if (products.length === 0 && storeId) loadProducts({ refresh: true });
    }, [products.length, storeId, loadProducts]);

    useEffect(() => {
        if (!saleId) return;
        let mounted = true;
        (async () => {
            const { sale: fetched, error } = await fetchSale(saleId);
            if (!mounted) return;
            if (error || !fetched) {
                appAlert.alert(t('common.errorTitle'), error ?? t('saleForm.saleNotFound'));
                if (router.canGoBack()) router.back();
                return;
            }
            setSale(fetched);
            // Recibo ya emitido (si la venta tiene uno, no se puede volver a pedir).
            const { receipt: saleReceipt } = await fetchSaleReceipt(saleId);
            if (mounted && saleReceipt) setExistingReceiptNumber(saleReceipt.number);
            if (!mounted) return;
            setPaymentMethodId(fetched.payment_method_id ?? null);
            setCustomerId(fetched.customer_id ?? null);
            setLines(
                (fetched.items ?? []).map((item) => ({
                    key: item.product_id ?? item.id,
                    productId: item.product_id ?? null,
                    name: item.name ?? item.product_name ?? t('common.conceptFallback'),
                    quantity: String(item.quantity ?? 1),
                    unitPrice: String(item.unit_price ?? ''),
                    unitCost: String(item.unit_cost ?? ''),
                })),
            );
            setRefCurrency(fetched.reference_currency ?? null);
            setRefAmount(fetched.reference_amount != null ? String(fetched.reference_amount) : '');
            if (fetched.sold_at) {
                const d = new Date(fetched.sold_at);
                if (!Number.isNaN(d.getTime())) setSoldAt(d);
            }
            setLoadingSale(false);
        })();
        return () => {
            mounted = false;
        };
    }, [saleId, fetchSale, fetchSaleReceipt, t]);

    /** Nombre visible de una línea: producto del catálogo o concepto libre. */
    const lineName = (line: CartLine): string => {
        if (!line.productId) return line.name.trim() || t('common.conceptFallback');
        return products.find((p) => p.id === line.productId)?.name ?? (line.name.trim() || t('common.productFallback'));
    };

    /** Cliente seleccionado (el nombre se resuelve cuando carga la lista). */
    const customer: Customer | null = customerId
        ? (customers.find((c) => c.id === customerId) ?? {
              id: customerId,
              name: t('common.customerFallback'),
          })
        : null;

    const lineQty = (line: CartLine) => parseInt(line.quantity, 10) || 0;
    const linePrice = (line: CartLine) => parseDecimal(line.unitPrice);
    const lineCost = (line: CartLine) => parseDecimal(line.unitCost);
    const lineTotal = (line: CartLine) =>
        (Number.isFinite(linePrice(line)) ? linePrice(line) : 0) * lineQty(line);
    const lineProfit = (line: CartLine) =>
        ((Number.isFinite(linePrice(line)) ? linePrice(line) : 0) -
            (Number.isFinite(lineCost(line)) ? lineCost(line) : 0)) *
        lineQty(line);

    const total = lines.reduce((acc, line) => acc + lineTotal(line), 0);
    const profit = lines.reduce((acc, line) => acc + lineProfit(line), 0);

    /** Agrega un producto al carrito (si ya está, suma una unidad). */
    const addProduct = (product: StoreProduct) => {
        setLines((prev) => {
            const existing = prev.find((line) => line.productId === product.id);
            if (existing) {
                return prev.map((line) =>
                    line.productId === product.id ? { ...line, quantity: String(lineQty(line) + 1) } : line,
                );
            }
            return [
                ...prev,
                {
                    key: product.id,
                    productId: product.id,
                    name: product.name,
                    quantity: '1',
                    unitPrice: String(product.pvp ?? 0),
                    unitCost: String(product.cost ?? 0),
                },
            ];
        });
        setProductModalOpen(false);
        setProductSearch('');
    };

    /** Agrega un concepto libre (servicio): no toca el catálogo de productos. */
    const addConcept = () => {
        const name = conceptName.trim();
        if (!name) {
            notify('error', t('saleForm.conceptNameRequired'));
            return;
        }
        const price = parseDecimal(conceptPrice);
        if (!Number.isFinite(price) || price < 0) {
            notify('error', t('saleForm.conceptPriceInvalid'));
            return;
        }
        const cost = conceptCost.trim() ? parseDecimal(conceptCost) : 0;
        if (!Number.isFinite(cost) || cost < 0) {
            notify('error', t('saleForm.conceptCostInvalid'));
            return;
        }
        const qty = parseInt(conceptQty, 10) || 0;
        if (qty < 1) {
            notify('error', t('saleForm.qtyAtLeastOne'));
            return;
        }

        setLines((prev) => [
            ...prev,
            {
                key: conceptKey(),
                productId: null,
                name,
                quantity: String(qty),
                unitPrice: String(price),
                unitCost: String(cost),
            },
        ]);
        setConceptName('');
        setConceptPrice('');
        setConceptCost('');
        setConceptQty('1');
        setConceptModalOpen(false);
    };

    const updateLine = (key: string, patch: Partial<CartLine>) => {
        setLines((prev) => prev.map((line) => (line.key === key ? { ...line, ...patch } : line)));
    };

    const removeLine = (key: string) => {
        setLines((prev) => prev.filter((line) => line.key !== key));
    };

    /** Valida el carrito y devuelve las líneas para la API (o null si hay error). */
    const buildItems = (): SaleItemInput[] | null => {
        if (lines.length === 0) {
            notify('error', t('saleForm.addAtLeastOne'));
            return null;
        }

        for (const line of lines) {
            if (!line.productId && !line.name.trim()) {
                notify('error', t('saleForm.everyConceptName'));
                return null;
            }
            if (lineQty(line) < 1) {
                notify('error', t('saleForm.qtyAtLeastOneEach'));
                return null;
            }
            if (!Number.isFinite(linePrice(line)) || linePrice(line) < 0) {
                notify('error', t('saleForm.invalidPriceFor', { name: lineName(line) }));
                return null;
            }
            if (!Number.isFinite(lineCost(line)) || lineCost(line) < 0) {
                notify('error', t('saleForm.invalidCostFor', { name: lineName(line) }));
                return null;
            }
        }

        return lines.map((line) => {
            if (line.productId) {
                const exists = products.some((p) => p.id === line.productId);
                // Producto eliminado del catálogo: se conserva como concepto libre
                // con el nombre/precio congelados (no falla el guardado).
                if (!exists) {
                    return {
                        name: line.name.trim() || t('common.productFallback'),
                        item_type: 'service' as const,
                        quantity: lineQty(line),
                        unit_price: linePrice(line),
                        unit_cost: lineCost(line),
                    };
                }
                return {
                    product_id: line.productId,
                    quantity: lineQty(line),
                    unit_price: linePrice(line),
                    unit_cost: lineCost(line),
                };
            }
            return {
                name: line.name.trim(),
                item_type: 'service' as const,
                quantity: lineQty(line),
                unit_price: linePrice(line),
                unit_cost: lineCost(line),
            };
        });
    };

    const openNumericPicker = () => setShowDatePicker(true);

    const submit = async () => {
        if (!buildItems()) return;

        const refText = refAmount.trim();
        const hasRefCurrency = refCurrency != null;
        const hasRefAmount = refText.length > 0;
        if (hasRefCurrency !== hasRefAmount) {
            notify('error', t('saleForm.referenceBothOrNone'));
            return;
        }
        const refValue = hasRefAmount ? parseDecimal(refText) : NaN;
        if (hasRefAmount && (!Number.isFinite(refValue) || refValue < 0)) {
            notify('error', t('saleForm.referenceInvalid'));
            return;
        }

        setDraft({
            items: lines.map((line) => ({
                productName: lineName(line),
                quantity: lineQty(line),
                unitPrice: linePrice(line),
                unitCost: lineCost(line),
                total: lineTotal(line),
            })),
            paymentMethodName: paymentMethodId
                ? (paymentMethods.find((m) => m.id === paymentMethodId)?.name ?? null)
                : null,
            customerName: customer?.name ?? null,
            soldAtLabel: formatDateShort(soldAt),
            total,
            profit,
            currency,
            referenceCurrency: hasRefCurrency && hasRefAmount ? refCurrency : null,
            referenceAmount: hasRefCurrency && hasRefAmount ? refValue : null,
        });
        setConfirmOpen(true);
    };

    /** Ejecuta el registro/actualización ya confirmado en el modal. */
    const performSave = async (receipt: SaleReceiptInput) => {
        const items = buildItems();
        if (!items) return;

        // La política de la tienda manda (defensa extra al backend).
        const wantsReceipt =
            receiptMode === 'always' ? true : receiptMode === 'never' ? false : receipt.enabled;

        const refText = refAmount.trim();
        const hasRefCurrency = refCurrency != null;
        const hasRefAmount = refText.length > 0;

        const body: SaleInput = {
            items,
            payment_method_id: paymentMethodId,
            customer_id: customer?.id ?? null,
            sold_at: soldAt.toISOString(),
        };
        if (hasRefCurrency && hasRefAmount) {
            body.reference_currency = refCurrency;
            body.reference_amount = parseDecimal(refText);
        } else if (isEdit && saleHasReference) {
            body.reference_currency = null;
            body.reference_amount = null;
        }

        setSaving(true);
        // El modal de confirmación se cierra: el velo de "Procesando..." toma la pantalla.
        setConfirmOpen(false);

        if (isEdit && saleId) {
            // Actualiza la venta y, si corresponde, emite su recibo aparte.
            const err = await updateSale(saleId, body);
            if (err) {
                setSaving(false);
                notify('error', err);
                return;
            }
            if (wantsReceipt) {
                const { error: receiptErr } = await issueReceipt(saleId, {
                    ...(receipt.customer_name ? { customer_name: receipt.customer_name } : {}),
                });
                setSaving(false);
                if (receiptErr) {
                    notify('error', receiptErr);
                    return;
                }
                notify('success', t('saleForm.updatedWithReceipt'));
            } else {
                setSaving(false);
                notify('success', t('saleForm.updated'));
            }
            setConfirmOpen(false);
            allowExit.current = true;
            router.back();
            return;
        }

        const err = await createSale({
            ...body,
            ...(wantsReceipt ? { receipt } : {}),
        });
        setSaving(false);
        if (err) {
            notify('error', err);
            return;
        }
        setConfirmOpen(false);
        notify('success', t('saleForm.created'));
        allowExit.current = true;
        router.dismissTo(`/cuaderno/store?store=${storeId}` as any);
    };

    const confirmSoftDelete = () => {
        if (!saleId) return;
        appAlert.alert(t('saleForm.deleteTitle'), t('saleForm.deleteMessage'), [
            { text: t('common:actions.cancel'), style: 'cancel' },
            {
                text: t('common:actions.delete'),
                style: 'destructive',
                onPress: async () => {
                    setDeleting(true);
                    try {
                        const err = await deleteSale(saleId);
                        if (err) {
                            notify('error', err);
                            return;
                        }
                        notifyUndo(t('saleForm.deleted'), async () => {
                            const { restoreSale } = useSalesModuleStore.getState();
                            const restoreErr = await restoreSale(saleId);
                            if (restoreErr) notify('error', restoreErr);
                        });
                        // El detalle deja de existir: volvemos directo al panel de la tienda.
                        allowExit.current = true;
                        router.dismissTo('/cuaderno/store' as any);
                    } finally {
                        setDeleting(false);
                    }
                },
            },
        ]);
    };

    const confirmHardDelete = () => {
        if (!saleId) return;
        appAlert.alert(t('saleForm.deletePermanentTitle'), t('saleForm.deletePermanentMessage'), [
            { text: t('common:actions.cancel'), style: 'cancel' },
            {
                text: t('common:actions.delete'),
                style: 'destructive',
                onPress: async () => {
                    setDeleting(true);
                    try {
                        const err = await hardDeleteSale(saleId);
                        if (err) {
                            notify('error', err);
                            return;
                        }
                        notify('success', t('saleForm.deletedPermanent'));
                        // El detalle deja de existir: volvemos directo al panel de la tienda.
                        allowExit.current = true;
                        router.dismissTo('/cuaderno/store' as any);
                    } finally {
                        setDeleting(false);
                    }
                },
            },
        ]);
    };

    const canHardDelete = !!sale && (sale.created_by ?? null) === user?.id;
    const saleHasReference = !!sale && (sale.reference_currency != null || sale.reference_amount != null);
    const activeMethods = paymentMethods.filter((m) => m.active || m.id === paymentMethodId);
    const visibleProducts = products.filter((p) =>
        p.name.toLowerCase().includes(productSearch.trim().toLowerCase()),
    );

    if (loadingSale) {
        return (
            <LayoutAuthenticated>
                <View style={styles.container}>
                    <View style={styles.headerPad}>
                        <CuadernoHeader title={isEdit ? t('saleForm.editTitle') : t('saleForm.createTitle')} bleed={19} />
                    </View>
                    <SaleFormSkeleton />
                </View>
            </LayoutAuthenticated>
        );
    }

    return (
        <LayoutAuthenticated>
            <KeyboardAvoidingView
                style={styles.container}
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
            >
                <View style={styles.headerPad}>
                    <CuadernoHeader title={isEdit ? t('saleForm.editTitle') : t('saleForm.createTitle')} bleed={19} />
                </View>

                <ScrollView
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >
                    {/* Productos y conceptos (carrito) */}
                    <View style={styles.group}>
                        <View style={styles.productsHeader}>
                            <TextMalet style={styles.label}>{t('saleForm.productsAndConcepts')}</TextMalet>
                            {lines.length > 0 && (
                                <TextMalet style={styles.productsCount}>
                                    {t('common.lineCount', { count: lines.length })}
                                </TextMalet>
                            )}
                        </View>

                        {lines.length === 0 && (
                            <TextMalet style={styles.hintSmall}>
                                {t('saleForm.emptyHint')}
                            </TextMalet>
                        )}

                        {lines.map((line) => (
                            <View key={line.key} style={styles.lineCard}>
                                <View style={styles.lineHeader}>
                                    <View style={{ flex: 1 }}>
                                        <TextMalet style={styles.lineTitle} numberOfLines={1}>
                                            {lineName(line)}
                                        </TextMalet>
                                        {!line.productId && (
                                            <TextMalet style={styles.serviceBadge}>{t('common.service')}</TextMalet>
                                        )}
                                    </View>
                                    <TouchableOpacity
                                        onPress={() => removeLine(line.key)}
                                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                                    >
                                        <Trash2 size={16} color="#dc2626" />
                                    </TouchableOpacity>
                                </View>

                                {!line.productId && (
                                    <InputField
                                        label={t('saleForm.conceptLabel')}
                                        placeholder={t('saleForm.conceptPlaceholder')}
                                        value={line.name}
                                        onChangeText={(text) => updateLine(line.key, { name: text })}
                                    />
                                )}

                                <View style={styles.lineInputs}>
                                    <View style={{ width: 74 }}>
                                        <InputField
                                            label={t('saleForm.qtyShort')}
                                            placeholder="1"
                                            value={line.quantity}
                                            onChangeText={(text) =>
                                                updateLine(line.key, {
                                                    quantity: text.replace(/[^0-9]/g, ''),
                                                })
                                            }
                                            keyboardType="number-pad"
                                        />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <InputField
                                            label={t('saleForm.price')}
                                            placeholder="0.00"
                                            value={line.unitPrice}
                                            onChangeText={(text) =>
                                                updateLine(line.key, {
                                                    unitPrice: sanitizeDecimal(text),
                                                })
                                            }
                                            keyboardType="decimal-pad"
                                        />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <InputField
                                            label={t('saleForm.cost')}
                                            placeholder="0.00"
                                            value={line.unitCost}
                                            onChangeText={(text) =>
                                                updateLine(line.key, {
                                                    unitCost: sanitizeDecimal(text),
                                                })
                                            }
                                            keyboardType="decimal-pad"
                                        />
                                    </View>
                                </View>

                                <TextMalet style={styles.lineTotal}>
                                    {formatMoney(lineTotal(line), currency)}
                                </TextMalet>
                            </View>
                        ))}

                        <View style={styles.addButtons}>
                            <Button
                                text={t('saleForm.addProduct')}
                                icon={<Plus size={15} color="#fff" />}
                                onPress={() => setProductModalOpen(true)}
                                style={styles.addProductBtn}
                            />
                            <Button
                                text={t('saleForm.addConcept')}
                                icon={<Sparkles size={15} color="#fff" />}
                                onPress={() => setConceptModalOpen(true)}
                                style={styles.addProductBtn}
                            />
                        </View>
                    </View>

                    {/* Método de cobro */}
                    <View style={styles.group}>
                        <TextMalet style={styles.label}>{t('saleForm.paymentMethodOptional')}</TextMalet>
                        <View style={styles.chipsRow}>
                            <TouchableOpacity
                                style={[styles.chip, paymentMethodId == null && styles.chipActive]}
                                onPress={() => setPaymentMethodId(null)}
                            >
                                <TextMalet
                                    style={[
                                        styles.chipText,
                                        paymentMethodId == null && styles.chipTextActive,
                                    ]}
                                >
                                    {t('common.noMethod')}
                                </TextMalet>
                            </TouchableOpacity>
                            {activeMethods.map((m) => {
                                const active = paymentMethodId === m.id;
                                return (
                                    <TouchableOpacity
                                        key={m.id}
                                        style={[styles.chip, active && styles.chipActive]}
                                        onPress={() => setPaymentMethodId(active ? null : m.id)}
                                    >
                                        <TextMalet style={[styles.chipText, active && styles.chipTextActive]}>
                                            {m.name}
                                        </TextMalet>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    </View>

                    {/* Cliente (opcional) */}
                    <InputField
                        label={t('saleForm.customerOptional')}
                        placeholder={t('saleForm.selectCustomer')}
                        value={customer?.name}
                        onPress={() => setCustomerModalOpen(true)}
                        icon={<UserRound size={16} color="#666" />}
                        rightIcon={<ChevronDown size={16} color="rgba(0,0,0,0.35)" />}
                        onRightIconPress={() => setCustomerModalOpen(true)}
                    />

                    {/* Referencia en otra moneda (informativa) */}
                    <View style={styles.group}>
                        <TextMalet style={styles.label}>{t('saleForm.referenceTitle')}</TextMalet>
                        <TextMalet style={styles.hintSmall}>
                            {t('saleForm.referenceHint')}
                        </TextMalet>
                        <View style={styles.chipsRow}>
                            {STORE_CURRENCIES.map((c) => {
                                const active = refCurrency === c;
                                return (
                                    <TouchableOpacity
                                        key={c}
                                        style={[styles.chip, active && styles.chipActive]}
                                        onPress={() => {
                                            setRefCurrency(active ? null : c);
                                            if (active) setRefAmount('');
                                        }}
                                    >
                                        <TextMalet style={[styles.chipText, active && styles.chipTextActive]}>
                                            {c}
                                        </TextMalet>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                        {refCurrency && (
                            <InputField
                                label={t('saleForm.referenceAmountLabel', { currency: refCurrency })}
                                placeholder="0.00"
                                value={refAmount}
                                onChangeText={(text) => setRefAmount(sanitizeDecimal(text))}
                                keyboardType="decimal-pad"
                            />
                        )}
                    </View>

                    {/* Fecha */}
                    <InputField
                        label={t('saleForm.saleDate')}
                        placeholder={t('saleForm.selectDate')}
                        value={formatDateShort(soldAt)}
                        onPress={openNumericPicker}
                        icon={<Calendar size={16} color="#666" />}
                        rightIcon={<ChevronDown size={16} color="rgba(0,0,0,0.35)" />}
                        onRightIconPress={openNumericPicker}
                    />

                    {showDatePicker && (
                        <DateTimePicker
                            value={soldAt}
                            mode="date"
                            onValueChange={(_, date) => {
                                setShowDatePicker(false);
                                setSoldAt(date);
                            }}
                            onDismiss={() => setShowDatePicker(false)}
                        />
                    )}

                    {/* Preview */}
                    <View style={styles.previewCard}>
                        <View style={styles.previewRow}>
                            <TextMalet style={styles.previewLabel}>{t('saleForm.total')}</TextMalet>
                            <TextMalet style={styles.previewValue}>{formatMoney(total, currency)}</TextMalet>
                        </View>
                        <View style={styles.previewDivider} />
                        <View style={styles.previewRow}>
                            <TextMalet style={styles.previewLabel}>{t('saleForm.profit')}</TextMalet>
                            <TextMalet
                                style={[styles.previewValue, { color: profit >= 0 ? '#16a34a' : '#dc2626' }]}
                            >
                                {formatMoney(profit, currency)}
                            </TextMalet>
                        </View>
                        {refCurrency && refAmount.trim().length > 0 && (
                            <>
                                <View style={styles.previewDivider} />
                                <View style={styles.previewRow}>
                                    <TextMalet style={styles.previewLabel}>
                                        {t('saleForm.referencePreview')}
                                    </TextMalet>
                                    <TextMalet style={styles.previewReference}>
                                        ≈ {formatMoney(parseDecimal(refAmount) || 0, refCurrency)}
                                    </TextMalet>
                                </View>
                            </>
                        )}
                    </View>
                </ScrollView>

                <View style={styles.footer}>
                    <Button
                        text={isEdit ? t('saleForm.saveChanges') : t('saleForm.registerSale')}
                        onPress={submit}
                        loading={saving}
                        style={styles.submitBtn}
                    />
                    {isEdit && (
                        <View style={styles.deleteRow}>
                            <Button
                                text={t('saleForm.deleteSale')}
                                onPress={confirmSoftDelete}
                                loading={deleting}
                                style={styles.deleteBtn}
                                labelStyle={styles.deleteLabel}
                            />
                            {canHardDelete && (
                                <Button
                                    text={t('saleForm.deletePermanently')}
                                    onPress={confirmHardDelete}
                                    loading={deleting}
                                    style={styles.deleteBtn}
                                    labelStyle={styles.deleteLabel}
                                />
                            )}
                        </View>
                    )}
                </View>
            </KeyboardAvoidingView>

            <SaleConfirmModal
                visible={confirmOpen}
                draft={draft}
                submitting={saving}
                existingReceiptNumber={existingReceiptNumber}
                receiptMode={receiptMode}
                onCancel={() => setConfirmOpen(false)}
                onConfirm={performSave}
            />

            <CustomerPickerModal
                visible={customerModalOpen}
                selectedId={customerId}
                onClose={() => setCustomerModalOpen(false)}
                onSelect={(picked) => {
                    setCustomerId(picked.id);
                    setCustomerModalOpen(false);
                }}
            />

            <SaleProcessingOverlay visible={saving} />

            <DeletingOverlay visible={deleting} label={t('saleForm.deleting')} />

            <ModalOptions
                visible={productModalOpen}
                onClose={() => {
                    setProductModalOpen(false);
                    setProductSearch('');
                }}
                heightRatio={0.7}
            >
                <TextMalet style={styles.modalTitle}>{t('saleForm.selectProductTitle')}</TextMalet>
                <InputField
                    label={t('saleForm.search')}
                    placeholder={t('saleForm.searchProductPlaceholder')}
                    value={productSearch}
                    onChangeText={setProductSearch}
                    autoCapitalize="none"
                />
                <ScrollView
                    style={styles.modalList}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >
                    {visibleProducts.map((p) => (
                        <TouchableOpacity key={p.id} style={styles.modalRow} onPress={() => addProduct(p)}>
                            <View style={{ flex: 1 }}>
                                <TextMalet style={styles.modalRowTitle}>{p.name}</TextMalet>
                                <TextMalet style={styles.modalRowSub}>
                                    {t('saleForm.pvpCost', {
                                        pvp: formatMoney(Number(p.pvp ?? 0), currency),
                                        cost: formatMoney(Number(p.cost ?? 0), currency),
                                    })}
                                </TextMalet>
                            </View>
                            {lines.some((line) => line.productId === p.id) && (
                                <TextMalet style={styles.modalCheck}>✓</TextMalet>
                            )}
                        </TouchableOpacity>
                    ))}
                    {visibleProducts.length === 0 && (
                        <TextMalet style={styles.modalEmpty}>
                            {t('saleForm.noProducts')}
                        </TextMalet>
                    )}
                </ScrollView>
            </ModalOptions>

            {/* Concepto libre (servicio) */}
            <ModalOptions
                visible={conceptModalOpen}
                onClose={() => setConceptModalOpen(false)}
                heightRatio={0.55}
            >
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={styles.conceptContent}
                >
                    <View style={styles.conceptHeader}>
                        <TextMalet style={styles.conceptTitle}>{t('saleForm.addConceptTitle')}</TextMalet>
                        <TextMalet style={styles.hintSmall}>
                            {t('saleForm.conceptHint')}
                        </TextMalet>
                    </View>

                    <InputField
                        label={t('saleForm.conceptLabel')}
                        placeholder={t('saleForm.conceptPlaceholder')}
                        value={conceptName}
                        onChangeText={setConceptName}
                    />
                    <View style={styles.lineInputs}>
                        <View style={{ flex: 1 }}>
                            <InputField
                                label={t('saleForm.priceLabel')}
                                placeholder="0.00"
                                value={conceptPrice}
                                onChangeText={(text) => setConceptPrice(sanitizeDecimal(text))}
                                keyboardType="decimal-pad"
                            />
                        </View>
                        <View style={{ flex: 1 }}>
                            <InputField
                                label={t('saleForm.costOptional')}
                                placeholder="0.00"
                                value={conceptCost}
                                onChangeText={(text) => setConceptCost(sanitizeDecimal(text))}
                                keyboardType="decimal-pad"
                            />
                        </View>
                    </View>
                    <View style={{ width: 90 }}>
                        <InputField
                            label={t('saleForm.quantity')}
                            placeholder="1"
                            value={conceptQty}
                            onChangeText={(text) => setConceptQty(text.replace(/[^0-9]/g, ''))}
                            keyboardType="number-pad"
                        />
                    </View>

                    <Button text={t('saleForm.add')} onPress={addConcept} style={styles.conceptSubmit} />
                </ScrollView>
            </ModalOptions>
        </LayoutAuthenticated>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: 'white',
    },
    scrollContent: {
        paddingHorizontal: 5,
        paddingBottom: 40,
        gap: 16,
    },
    headerPad: {
        paddingHorizontal: 5,
    },
    group: {
        gap: 8,
    },
    productsHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
    },
    productsCount: {
        fontSize: 11,
        fontWeight: '600',
        color: 'rgba(0,0,0,0.4)',
    },
    lineCard: {
        backgroundColor: '#fff',
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.08)',
        borderRadius: 16,
        padding: 10,
        gap: 8,
    },
    lineHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
    },
    lineTitle: {
        flex: 1,
        fontSize: 13.5,
        fontWeight: '700',
        color: '#111',
    },
    serviceBadge: {
        fontSize: 10,
        fontWeight: '700',
        color: '#7c3aed',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
        marginTop: 2,
    },
    lineInputs: {
        flexDirection: 'row',
        gap: 8,
    },
    lineTotal: {
        fontSize: 13,
        fontWeight: '700',
        color: '#111',
        textAlign: 'right',
    },
    addProductBtn: {
        alignSelf: 'flex-start',
    },
    addButtons: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    label: {
        fontSize: 14,
        fontWeight: '600',
        color: '#444',
    },
    hintSmall: {
        fontSize: 11,
        color: 'rgba(0,0,0,0.4)',
        lineHeight: 16,
    },
    chipsRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    chip: {
        paddingHorizontal: 11,
        paddingVertical: 6,
        borderRadius: 15,
        backgroundColor: '#f4f4f5',
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.06)',
    },
    chipActive: {
        backgroundColor: '#000',
        borderColor: '#000',
    },
    chipText: {
        fontSize: 12.5,
        fontWeight: '600',
        color: '#555',
    },
    chipTextActive: {
        color: '#fff',
    },
    previewCard: {
        backgroundColor: 'transparent',
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.2)',
        borderStyle: 'dashed',
        borderRadius: 16,
        padding: 16,
        gap: 10,
        marginTop: 4,
    },
    previewRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    previewLabel: {
        fontSize: 13,
        color: 'rgba(0,0,0,0.5)',
        fontWeight: '600',
    },
    previewValue: {
        fontSize: 18,
        fontWeight: '800',
        color: '#111',
        letterSpacing: -0.4,
    },
    previewReference: {
        fontSize: 13,
        fontWeight: '700',
        color: 'rgba(0,0,0,0.5)',
    },
    previewDivider: {
        height: 1,
        backgroundColor: 'rgba(0,0,0,0.12)',
    },
    footer: {
        paddingHorizontal: 8,
        paddingBottom: Platform.OS === 'ios' ? 34 : 20,
        paddingTop: 10,
        borderTopWidth: 1,
        borderTopColor: '#e8e8e8',
        backgroundColor: 'white',
        gap: 10,
    },
    submitBtn: {
        width: '100%',
    },
    deleteRow: {
        gap: 8,
    },
    deleteBtn: {
        backgroundColor: '#fff',
        borderWidth: 1,
        borderColor: 'rgba(220,38,38,0.35)',
        width: '100%',
    },
    deleteLabel: {
        color: '#dc2626',
    },
    modalTitle: {
        fontSize: 17,
        fontWeight: '700',
        color: '#111',
        marginBottom: 12,
    },
    conceptContent: {
        gap: 14,
        paddingHorizontal: 6,
        paddingTop: 2,
        paddingBottom: 10,
    },
    conceptHeader: {
        gap: 4,
    },
    conceptTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: '#111',
    },
    conceptSubmit: {
        marginTop: 4,
    },
    modalList: {
        marginTop: 12,
    },
    modalRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 13,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(0,0,0,0.05)',
        gap: 10,
    },
    modalRowTitle: {
        fontSize: 14.5,
        fontWeight: '600',
        color: '#1a1a1a',
        marginBottom: 2,
    },
    modalRowSub: {
        fontSize: 12,
        color: 'rgba(0,0,0,0.45)',
    },
    modalCheck: {
        fontSize: 15,
        fontWeight: '700',
        color: '#000',
    },
    modalEmpty: {
        fontSize: 13,
        color: '#888',
        textAlign: 'center',
        marginTop: 20,
        lineHeight: 19,
    },
});
