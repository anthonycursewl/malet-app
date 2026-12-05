import React from 'react';
import { useTranslation } from 'react-i18next';
import { TouchableOpacity, View } from 'react-native';
import { AlertCircle, RefreshCw } from 'lucide-react-native';
import TextMalet from '@/components/TextMalet/TextMalet';
import { styles } from './ErrorState.styles';

interface ErrorStateProps {
    message: string;
    onRetry: () => void;
}

export const ErrorState = ({ message, onRetry }: ErrorStateProps) => {
    const { t } = useTranslation('sharedAccounts');

    return (
        <View style={styles.container}>
            <View style={styles.iconWrapper}>
                <AlertCircle size={30} color="#b91c1c" />
            </View>
            <TextMalet style={styles.title}>{t('error.loadTitle')}</TextMalet>
            <TextMalet style={styles.subtitle}>{message}</TextMalet>
            <TouchableOpacity style={styles.action} onPress={onRetry}>
                <RefreshCw size={14} color="#111827" />
                <TextMalet style={styles.actionText}>{t('common:actions.retry')}</TextMalet>
            </TouchableOpacity>
        </View>
    );
};
