import TextMalet from '@/components/TextMalet/TextMalet';
import React, { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';

const RECOMMENDATIONS = [
    { id: '1' },
    { id: '2' },
    { id: '3' },
    { id: '4' },
    { id: '5' },
    { id: '6' },
    { id: '7' },
];

const RecommendationChips = memo(() => {
    const { t } = useTranslation('communities');
    return (
        <View style={styles.container}>
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
            >
                {RECOMMENDATIONS.map((item, index) => (
                    <TouchableOpacity key={item.id} style={[styles.chip, index === 0 && styles.activeChip]}>
                        <TextMalet style={[styles.chipText, index === 0 && styles.activeChipText]}>
                            {t(`recommendations.${item.id}`)}
                        </TextMalet>
                    </TouchableOpacity>
                ))}
            </ScrollView>
        </View>
    );
});

const styles = StyleSheet.create({
    container: {
        marginBottom: 5,
    },
    scrollContent: {
        gap: 8,
    },
    chip: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
        backgroundColor: '#f5f5f5',
        borderWidth: 1,
        borderColor: '#eee',
    },
    activeChip: {
        backgroundColor: '#1a1a1a',
        borderColor: '#1a1a1a',
    },
    chipText: {
        fontSize: 14,
        color: '#666',
        fontWeight: '500',
    },
    activeChipText: {
        color: '#fff',
    },
});

export default RecommendationChips;
