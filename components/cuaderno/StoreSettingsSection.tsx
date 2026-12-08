import { appAlert } from '@/shared/services/alerts/appAlert';
import {
  Settings } from 'lucide-react-native';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
    ActivityIndicator,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View
} from 'react-native';
import Button from '@/components/Button/Button';
import { InputField } from '@/components/AddWallet/InputField';
import TextMalet from '@/components/TextMalet/TextMalet';
import ModalOptions from '@/components/shared/ModalOptions';
import { STORE_CURRENCIES, StoreCurrency, RECEIPT_MODE_OPTIONS, StoreReceiptMode } from '@/shared/entities/SalesModule';
import { useAuthStore } from '@/shared/stores/useAuthStore';
import { useSalesModuleStore } from '@/shared/stores/useSalesModuleStore';
import StorePhotosCard from './StorePhotosCard';
import { notify, notifyUndo } from './format';
import SalesDefaultRangeCard from './SalesDefaultRangeCard';
import StoreNotificationsCard from './StoreNotificationsCard';
import { SettingsSkeleton } from './Skeletons';
import { useStoreHeaderScroll } from './storeHeaderScroll';
import SectionTitle from './SectionTitle';

/**
 * Ajustes de la tienda: renombrar (cualquier miembro),
 * soft-delete (cualquier miembro) y hard-delete (solo el dueño, con cascada).
 */
export default function StoreSettingsSection() {
    const { t } = useTranslation('sales');
    const user = useAuthStore((s) => s.user);
    const currentStore = useSalesModuleStore((s) => s.currentStore);
    /** Scroll del panel: minimiza la cabecera. */
    const headerScroll = useStoreHeaderScroll();
    const updateStore = useSalesModuleStore((s) => s.updateStore);
    const deleteStore = useSalesModuleStore((s) => s.deleteStore);
    const hardDeleteStore = useSalesModuleStore((s) => s.hardDeleteStore);
    const restoreStore = useSalesModuleStore((s) => s.restoreStore);

    const [renameOpen, setRenameOpen] = useState(false);
    const [name, setName] = useState('');
    const [saving, setSaving] = useState(false);
    const [contactOpen, setContactOpen] = useState(false);
    const [phone, setPhone] = useState('');
    const [email, setEmail] = useState('');
    const [address, setAddress] = useState('');
    /** Opción de recibos que se está guardando (feedback de carga). */
    const [savingMode, setSavingMode] = useState<StoreReceiptMode | null>(null);
    /** Cambio de moneda en curso. */
    const [savingCurrency, setSavingCurrency] = useState<StoreCurrency | null>(null);

    const isOwner = currentStore?.user_id === user?.id;
    const currentCurrency: StoreCurrency = currentStore?.currency ?? 'Bs';

    const openRename = () => {
        setName(currentStore?.name ?? '');
        setRenameOpen(true);
    };

    const saveRename = async () => {
        if (!currentStore) return;
        const trimmed = name.trim();
        if (!trimmed) {
            notify('error', t('settings.nameEmpty'));
            return;
        }
        setSaving(true);
        const err = await updateStore(currentStore.id, { name: trimmed });
        setSaving(false);
        if (err) {
            notify('error', err);
            return;
        }
        setRenameOpen(false);
        notify('success', t('settings.renamed'));
    };

    const changeCurrency = (next: StoreCurrency) => {        if (!currentStore || next === currentCurrency) return;
        appAlert.alert(
            t('settings.changeCurrencyTitle'),
            t('settings.changeCurrencyMessage', { currency: next }),
            [
                { text: t('common:actions.cancel'), style: 'cancel' },
                {
                    text: t('settings.change'),
                    style: 'destructive',
                    onPress: async () => {
                        setSavingCurrency(next);
                        const err = await updateStore(currentStore.id, { currency: next });
                        setSavingCurrency(null);
                        if (err) {
                            notify('error', err);
                            return;
                        }
                        notify('success', t('settings.currencyChanged', { currency: next }));
                    },
                },
            ]
        );
    };

    const openContact = () => {
        setPhone(currentStore?.phone ?? '');
        setEmail(currentStore?.email ?? '');
        setAddress(currentStore?.address ?? '');
        setContactOpen(true);
    };

    const saveContact = async () => {
        if (!currentStore) return;
        const trimmedEmail = email.trim();
        if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
            notify('error', t('settings.invalidEmail'));
            return;
        }
        setSaving(true);
        const err = await updateStore(currentStore.id, {
            phone: phone.trim(),
            email: trimmedEmail,
            address: address.trim(),
        });
        setSaving(false);
        if (err) {
            notify('error', err);
            return;
        }
        setContactOpen(false);
        notify('success', t('settings.infoUpdated'));
    };

    /** Política de recibos: solo el dueño puede cambiarla. */
    const changeReceiptMode = async (mode: StoreReceiptMode) => {
        if (!currentStore) return;
        if (!isOwner) {
            notify('error', t('settings.ownerOnlyReceiptOption'));
            return;
        }
        if ((currentStore.receipt_mode ?? 'ask') === mode) return;

        setSavingMode(mode);
        const err = await updateStore(currentStore.id, { receipt_mode: mode });
        setSavingMode(null);
        if (err) {
            notify('error', err);
            return;
        }
        notify('success', t('settings.receiptPolicyUpdated'));
    };

    const confirmSoftDelete = () => {
        if (!currentStore) return;
        appAlert.alert(
            t('settings.deleteStoreTitle'),
            t('settings.deleteStoreMessage', { name: currentStore.name }),
            [
                { text: t('common:actions.cancel'), style: 'cancel' },
                {
                    text: t('common:actions.delete'),
                    style: 'destructive',
                    onPress: async () => {
                        const storeId = currentStore.id;
                        const storeName = currentStore.name;
                        const err = await deleteStore(storeId);
                        if (err) {
                            notify('error', err);
                            return;
                        }
                        notifyUndo(t('settings.storeDeleted', { name: storeName }), async () => {
                            const restoreErr = await restoreStore(storeId);
                            if (restoreErr) notify('error', restoreErr);
                        });
                        if (router.canGoBack()) router.back();
                    },
                },
            ]
        );
    };

    const confirmHardDelete = () => {
        if (!currentStore) return;
        appAlert.alert(
            t('settings.hardDeleteTitle'),
            t('settings.hardDeleteMessage', { name: currentStore.name }),
            [
                { text: t('common:actions.cancel'), style: 'cancel' },
                {
                    text: t('settings.deleteAll'),
                    style: 'destructive',
                    onPress: async () => {
                        const err = await hardDeleteStore(currentStore.id);
                        if (err) {
                            notify('error', err);
                            return;
                        }
                        notify('success', t('settings.storeDeletedPermanent'));
                        if (router.canGoBack()) router.back();
                    },
                },
            ]
        );
    };

    if (!currentStore) {
        return (
            <View style={styles.wrap}>
                <SettingsSkeleton />
            </View>
        );
    }

    return (
        <View style={styles.wrap}>
            <ScrollView
                {...headerScroll}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
            >
            <SectionTitle icon={Settings}>{t('settings.title')}</SectionTitle>

            <TextMalet style={styles.description}>
                {t('settings.description')}
            </TextMalet>

            <StorePhotosCard />

            <View style={styles.card}>
                <View style={styles.cardTexts}>
                    <TextMalet style={styles.cardTitle}>{t('settings.storeName')}</TextMalet>
                    <TextMalet style={styles.cardSub} numberOfLines={1}>
                        {currentStore?.name ?? t('common.notAvailable')}
                    </TextMalet>
                </View>
                <Button text={t('settings.rename')} onPress={openRename} />
            </View>

            <View style={styles.currencyCard}>
                <TextMalet style={styles.cardTitle}>{t('settings.contactInfo')}</TextMalet>
                <TextMalet style={styles.cardSub}>
                    {t('settings.contactInfoHint')}
                </TextMalet>
                <View style={styles.contactRows}>
                    <TextMalet style={styles.contactRow} numberOfLines={1}>
                        <TextMalet style={styles.contactRowLabel}>{t('settings.phoneInline')}</TextMalet>
                        {currentStore.phone || t('common.notAvailable')}
                    </TextMalet>
                    <TextMalet style={styles.contactRow} numberOfLines={1}>
                        <TextMalet style={styles.contactRowLabel}>{t('settings.emailInline')}</TextMalet>
                        {currentStore.email || t('common.notAvailable')}
                    </TextMalet>
                    <TextMalet style={styles.contactRow} numberOfLines={2}>
                        <TextMalet style={styles.contactRowLabel}>{t('settings.addressInline')}</TextMalet>
                        {currentStore.address || t('common.notAvailable')}
                    </TextMalet>
                </View>
                {isOwner ? (
                    <Button
                        text={t('settings.editInfo')}
                        onPress={openContact}
                        style={styles.contactBtn}
                    />
                ) : (
                    <TextMalet style={styles.modeHint}>
                        {t('settings.ownerOnlyInfo')}
                    </TextMalet>
                )}
            </View>

            <View style={styles.currencyCard}>
                <TextMalet style={styles.cardTitle}>{t('settings.receipts')}</TextMalet>
                <TextMalet style={styles.cardSub}>
                    {t('settings.receiptsHint')}
                </TextMalet>
                <View style={styles.modeOptions}>
                    {RECEIPT_MODE_OPTIONS.map((option) => {
                        const active = (currentStore.receipt_mode ?? 'ask') === option.value;
                        const saving = savingMode === option.value;
                        const busy = savingMode !== null;
                        return (
                            <TouchableOpacity
                                key={option.value}
                                style={[
                                    styles.modeRow,
                                    active && styles.modeRowActive,
                                    busy && !saving && styles.modeRowDim,
                                ]}
                                onPress={() => changeReceiptMode(option.value)}
                                disabled={busy}
                                activeOpacity={0.7}
                            >
                                {saving ? (
                                    <ActivityIndicator size="small" color="#111" />
                                ) : (
                                    <View style={[styles.modeRadio, active && styles.modeRadioActive]}>
                                        {active && <View style={styles.modeRadioDot} />}
                                    </View>
                                )}
                                <View style={{ flex: 1 }}>
                                    <TextMalet style={styles.modeLabel}>
                                        {t(`settings.receiptModes.${option.value}.label`)}
                                    </TextMalet>
                                    <TextMalet style={styles.modeDescription}>
                                        {saving
                                            ? t('common:states.saving')
                                            : t(`settings.receiptModes.${option.value}.description`)}
                                    </TextMalet>
                                </View>
                            </TouchableOpacity>
                        );
                    })}
                </View>
                {!isOwner && (
                    <TextMalet style={styles.modeHint}>
                        {t('settings.ownerOnlyReceipt')}
                    </TextMalet>
                )}
            </View>

            <View style={styles.currencyCard}>
                <View style={styles.cardTitleRow}>
                    <TextMalet style={styles.cardTitle}>{t('settings.currency')}</TextMalet>
                    {savingCurrency && (
                        <ActivityIndicator size="small" color="#111" />
                    )}
                </View>
                <TextMalet style={styles.cardSub}>
                    {t('settings.currencyHint')}
                </TextMalet>
                <View style={styles.currencyRow}>
                    {STORE_CURRENCIES.map((c) => {
                        const active = c === currentCurrency;
                        return (
                            <TouchableOpacity
                                key={c}
                                style={[styles.currencyChip, active && styles.currencyChipActive]}
                                onPress={() => changeCurrency(c)}
                            >
                                <TextMalet
                                    style={[
                                        styles.currencyChipText,
                                        active && styles.currencyChipTextActive,
                                    ]}
                                >
                                    {c}
                                </TextMalet>
                            </TouchableOpacity>
                        );
                    })}
                </View>
            </View>

            <StoreNotificationsCard />

            <SalesDefaultRangeCard />

            <TextMalet style={styles.dangerTitle}>{t('settings.dangerZone')}</TextMalet>

            <View style={styles.dangerCard}>
                <TextMalet style={styles.cardTitle}>{t('settings.deleteStore')}</TextMalet>
                <TextMalet style={styles.cardSub}>
                    {t('settings.deleteStoreHint')}
                </TextMalet>
                <Button
                    text={t('settings.deleteStoreBtn')}
                    onPress={confirmSoftDelete}
                    style={styles.dangerBtn}
                    labelStyle={styles.dangerLabel}
                />
            </View>

            {isOwner && (
                <View style={styles.dangerCard}>
                    <TextMalet style={styles.cardTitle}>{t('settings.hardDelete')}</TextMalet>
                    <TextMalet style={styles.cardSub}>
                        {t('settings.hardDeleteHint')}
                    </TextMalet>
                    <Button
                        text={t('settings.deletePermanently')}
                        onPress={confirmHardDelete}
                        style={styles.dangerBtn}
                        labelStyle={styles.dangerLabel}
                    />
                </View>
            )}
            </ScrollView>

            <ModalOptions visible={contactOpen} onClose={() => setContactOpen(false)} heightRatio={0.72}>
                <TextMalet style={styles.modalTitle}>{t('settings.contactTitle')}</TextMalet>
                <View style={styles.modalBody}>
                    <InputField
                        label={t('settings.contactPhone')}
                        placeholder={t('settings.contactPhonePlaceholder')}
                        value={phone}
                        onChangeText={setPhone}
                        keyboardType="phone-pad"
                    />
                    <InputField
                        label={t('settings.contactEmail')}
                        placeholder={t('settings.contactEmailPlaceholder')}
                        value={email}
                        onChangeText={setEmail}
                        autoCapitalize="none"
                        keyboardType="email-address"
                    />
                    <InputField
                        label={t('settings.contactAddress')}
                        placeholder={t('settings.contactAddressPlaceholder')}
                        value={address}
                        onChangeText={setAddress}
                        autoCapitalize="sentences"
                    />
                    <TextMalet style={styles.modalHint}>
                        {t('settings.contactHint')}
                    </TextMalet>
                    <Button text={t('common:actions.save')} onPress={saveContact} loading={saving} />
                </View>
            </ModalOptions>

            <ModalOptions visible={renameOpen} onClose={() => setRenameOpen(false)} heightRatio={0.45}>
                <TextMalet style={styles.modalTitle}>{t('settings.renameTitle')}</TextMalet>
                <View style={styles.modalBody}>
                    <InputField
                        label={t('settings.nameLabel')}
                        placeholder={t('settings.namePlaceholder')}
                        value={name}
                        onChangeText={setName}
                        autoCapitalize="words"
                    />
                    <Button text={t('common:actions.save')} onPress={saveRename} loading={saving} />
                </View>
            </ModalOptions>
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: {
        flex: 1,
    },
    scrollContent: {
        gap: 14,
        paddingBottom: 48,
    },
    description: {
        fontSize: 13,
        color: '#888',
        lineHeight: 19,
    },
    card: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fff',
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.08)',
        borderRadius: 16,
        padding: 14,
        gap: 10,
    },
    cardTexts: {
        flex: 1,
        gap: 3,
    },
    cardTitle: {
        fontSize: 14,
        fontWeight: '700',
        color: '#1a1a1a',
    },
    cardSub: {
        fontSize: 12,
        color: 'rgba(0,0,0,0.45)',
        lineHeight: 17,
    },
    currencyCard: {
        backgroundColor: '#fff',
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.08)',
        borderRadius: 16,
        padding: 14,
        gap: 6,
    },
    currencyRow: {
        flexDirection: 'row',
        gap: 8,
        marginTop: 6,
    },
    currencyChip: {
        paddingHorizontal: 16,
        paddingVertical: 6,
        borderRadius: 15,
        backgroundColor: '#f4f4f5',
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.06)',
    },
    currencyChipActive: {
        backgroundColor: '#000',
        borderColor: '#000',
    },
    currencyChipText: {
        fontSize: 12.5,
        fontWeight: '600',
        color: '#555',
    },
    currencyChipTextActive: {
        color: '#fff',
    },
    contactRows: {
        gap: 4,
        marginTop: 4,
    },
    contactRow: {
        fontSize: 13,
        color: '#111',
        fontWeight: '600',
    },
    contactRowLabel: {
        fontSize: 12,
        color: 'rgba(0,0,0,0.45)',
        fontWeight: '500',
    },
    contactBtn: {
        alignSelf: 'flex-start',
        marginTop: 8,
    },
    modeOptions: {
        gap: 8,
        marginTop: 8,
    },
    modeRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.08)',
        borderRadius: 14,
        paddingVertical: 10,
        paddingHorizontal: 12,
    },
    modeRowActive: {
        borderColor: '#111',
        backgroundColor: '#fafafa',
    },
    modeRowDim: {
        opacity: 0.5,
    },
    cardTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
    },
    modeRadio: {
        width: 18,
        height: 18,
        borderRadius: 9,
        borderWidth: 2,
        borderColor: 'rgba(0,0,0,0.25)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    modeRadioActive: {
        borderColor: '#111',
    },
    modeRadioDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: '#111',
    },
    modeLabel: {
        fontSize: 13.5,
        fontWeight: '700',
        color: '#111',
    },
    modeDescription: {
        fontSize: 11.5,
        color: 'rgba(0,0,0,0.5)',
        marginTop: 2,
        lineHeight: 16,
    },
    modeHint: {
        fontSize: 11.5,
        color: 'rgba(0,0,0,0.45)',
        marginTop: 8,
        lineHeight: 16,
    },
    dangerTitle: {
        fontSize: 13,
        fontWeight: '700',
        color: '#dc2626',
        textTransform: 'uppercase',
        letterSpacing: 0.8,
        marginTop: 8,
    },
    dangerCard: {
        backgroundColor: '#fff',
        borderWidth: 1,
        borderColor: 'rgba(220,38,38,0.25)',
        borderRadius: 16,
        padding: 14,
        gap: 6,
    },
    dangerBtn: {
        backgroundColor: '#fff',
        borderWidth: 1,
        borderColor: 'rgba(220,38,38,0.35)',
        marginTop: 8,
        alignSelf: 'flex-start',
    },
    dangerLabel: {
        color: '#dc2626',
    },
    modalTitle: {
        fontSize: 17,
        fontWeight: '700',
        color: '#111',
        marginBottom: 10,
    },
    modalBody: {
        gap: 14,
    },
    modalHint: {
        fontSize: 12,
        color: 'rgba(0,0,0,0.45)',
        lineHeight: 17,
    },
});
