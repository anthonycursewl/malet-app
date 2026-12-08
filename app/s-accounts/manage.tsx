import { appAlert } from '@/shared/services/alerts/appAlert';
import Button from "@/components/Button/Button";
import Input from "@/components/Input/Input";
import TextMalet from "@/components/TextMalet/TextMalet";
import { useSharedAccountStore } from "@/shared/stores/useSharedAccountStore";
import { router, useLocalSearchParams } from "expo-router";
import { AlertCircle, ChevronLeft, Info } from "lucide-react-native";
import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function ManageSAccount() {
    const { t } = useTranslation('sharedAccounts');
    const { id } = useLocalSearchParams<{ id?: string }>();
    const isEditing = !!id;
    const sharedAccounts = useSharedAccountStore(s => s.sharedAccounts);
    const loading = useSharedAccountStore(s => s.loading);
    const createSharedAccount = useSharedAccountStore(s => s.createSharedAccount);
    const updateSharedAccount = useSharedAccountStore(s => s.updateSharedAccount);

    // Form state
    const [name, setName] = useState('');
    const [accountId, setAccountId] = useState('');
    const [identificationNumber, setIdentificationNumber] = useState('');
    const [phone, setPhone] = useState('');
    const [email, setEmail] = useState('');

    useEffect(() => {
        if (id) {
            const account = sharedAccounts.find(a => a.id === id);
            if (account) {
                // Inicialización del formulario desde el store (carga asíncrona).
                // eslint-disable-next-line react-hooks/set-state-in-effect
                setName(account.name);
                setAccountId(account.account_id || '');
                setIdentificationNumber(account.identification_number || '');
                setPhone(account.phone_associated || '');
                setEmail(account.email_associated || '');
            }
        }
    }, [id, sharedAccounts]);

    const handleSave = async () => {
        if (!name.trim()) {
            appAlert.alert(t('manage.errorTitle'), t('manage.nameRequired'));
            return;
        }

        if (!accountId.trim()) {
            appAlert.alert(t('manage.errorTitle'), t('manage.accountIdRequired'));
            return;
        }

        if (isEditing && id) {
            const updated = await updateSharedAccount(id, {
                name,
                account_id: accountId,
                identification_number: identificationNumber,
                phone_associated: phone,
                email_associated: email
            });
            if (updated) router.back();
        } else {
            const created = await createSharedAccount({
                name,
                account_id: accountId,
                identification_number: identificationNumber,
                phone_associated: phone,
                email_associated: email
            });
            if (created) router.back();
        }
    };

    const showOptionalTooltip = () => {
        appAlert.alert(t('manage.infoTitle'), t('manage.optionalField'));
    };

    const showMandatoryTooltip = () => {
        appAlert.alert(t('manage.infoTitle'), t('manage.requiredField'));
    };

    return (
        <SafeAreaView style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity
                    onPress={() => router.back()}
                    style={styles.backButton}
                    accessibilityRole="button"
                    accessibilityLabel={t('common:accessibility.goBack')}
                >
                    <ChevronLeft size={24} color="#1f1f1f" />
                </TouchableOpacity>
                <View style={styles.headerTextContainer}>
                    <TextMalet style={styles.headerTitle}>
                        {isEditing ? t('manage.editTitle') : t('manage.createTitle')}
                    </TextMalet>
                    <TextMalet style={styles.headerSubtitle}>
                        {t('manage.subtitle')}
                    </TextMalet>
                </View>
            </View>

            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                style={{ flex: 1 }}
            >
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={styles.content}
                    keyboardShouldPersistTaps="handled"
                >
                    <View style={styles.form}>
                        <View style={styles.inputContainer}>
                            <View style={styles.labelWithInfo}>
                                <TextMalet style={styles.inputLabel}>{t('manage.name')}</TextMalet>
                                <TouchableOpacity onPress={showMandatoryTooltip} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                                    <AlertCircle size={14} color="#ff6b6bff" />
                                </TouchableOpacity>
                            </View>
                            <Input
                                placeholder={t('manage.namePlaceholder')}
                                value={name}
                                onChangeText={setName}
                            />
                        </View>

                        <View style={styles.inputContainer}>
                            <View style={styles.labelWithInfo}>
                                <TextMalet style={styles.inputLabel}>{t('manage.accountId')}</TextMalet>
                                <TouchableOpacity onPress={showMandatoryTooltip} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                                    <AlertCircle size={14} color="#ff6b6bff" />
                                </TouchableOpacity>
                            </View>
                            <Input
                                placeholder={t('manage.accountIdPlaceholder')}
                                value={accountId}
                                onChangeText={setAccountId}
                            />
                        </View>

                        <View style={styles.inputContainer}>
                            <View style={styles.labelWithInfo}>
                                <TextMalet style={styles.inputLabel}>{t('manage.identification')}</TextMalet>
                                <TouchableOpacity onPress={showOptionalTooltip} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                                    <Info size={14} color="#666" />
                                </TouchableOpacity>
                            </View>
                            <Input
                                placeholder={t('manage.identificationPlaceholder')}
                                value={identificationNumber}
                                onChangeText={setIdentificationNumber}
                            />
                        </View>

                        <View style={styles.inputContainer}>
                            <View style={styles.labelWithInfo}>
                                <TextMalet style={styles.inputLabel}>{t('manage.phone')}</TextMalet>
                                <TouchableOpacity onPress={showOptionalTooltip} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                                    <Info size={14} color="#666" />
                                </TouchableOpacity>
                            </View>
                            <Input
                                placeholder={t('manage.phonePlaceholder')}
                                value={phone}
                                onChangeText={setPhone}
                                keyboardType="phone-pad"
                            />
                        </View>

                        <View style={styles.inputContainer}>
                            <View style={styles.labelWithInfo}>
                                <TextMalet style={styles.inputLabel}>{t('manage.email')}</TextMalet>
                                <TouchableOpacity onPress={showOptionalTooltip} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                                    <Info size={14} color="#666" />
                                </TouchableOpacity>
                            </View>
                            <Input
                                placeholder={t('manage.emailPlaceholder')}
                                value={email}
                                onChangeText={setEmail}
                                keyboardType="email-address"
                                autoCapitalize="none"
                            />
                        </View>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>

            <View style={styles.footer}>
                <Button
                    text={loading ? t('manage.saving') : (isEditing ? t('manage.saveChanges') : t('manage.create'))}
                    onPress={handleSave}
                    style={{ width: '100%' }}
                    disabled={loading}
                />
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f8f9fa',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingTop: 10,
        paddingBottom: 20,
        borderBottomWidth: 1,
        borderBottomColor: '#e0e0e0ff',
    },
    backButton: {
        padding: 8,
        marginRight: 8,
        marginLeft: -8,
    },
    headerTextContainer: {
        flex: 1,
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#1a1a1a',
    },
    headerSubtitle: {
        fontSize: 13,
        color: '#666',
        marginTop: 2,
    },
    content: {
        padding: 20,
        paddingBottom: 40,
    },
    form: {
        gap: 16,
    },
    inputContainer: {
        gap: 6,
    },
    inputLabel: {
        fontSize: 14,
        fontWeight: '500',
        color: '#1a1a1a',
        paddingLeft: 4,
    },
    labelWithInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    footer: {
        padding: 16,
        backgroundColor: '#fff',
        borderTopWidth: 1,
        borderTopColor: '#f0f0f0',
    },
});
