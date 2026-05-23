// src/components/PortfolioShared.tsx

import React from 'react';
import { View, Text, StyleSheet, Dimensions, TouchableOpacity, ViewStyle } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

// --- CONSTANTS & COLORS (Matching LenderDashboard.tsx) ---
export const { width } = Dimensions.get('window');
export const PRIMARY_BLUE = '#3F51B5'; 
export const ACCENT_GREEN = '#4CAF50'; 
export const ACCENT_RED = '#F44336'; 
export const BACKGROUND_COLOR = '#F0F2F5';
export const TEXT_COLOR = '#333';
export const SUB_TEXT_COLOR = '#6B7280'; 

// --- UTILITY FUNCTIONS ---
export const formatCurrency = (amountString: string | undefined): string => {
    if (!amountString) return 'MK 0.00';
    // The previous logic was correct: remove non-numeric chars except '.' and '-'
    const n = Number(String(amountString).replace(/[^0-9.-]+/g, '')) || 0; 
    return `MK ${n.toFixed(2)}`;
};

// --- BASE COMPONENTS ---

interface BaseCardProps {
    children: React.ReactNode;
    onPress?: () => void;
    style?: ViewStyle;
}

export const BaseCard: React.FC<BaseCardProps> = ({ children, onPress, style }) => {
    const Wrapper = onPress ? TouchableOpacity : View;
    return (
        <Wrapper style={[sharedStyles.baseCard, style]} onPress={onPress as any} activeOpacity={onPress ? 0.8 : 1}>
            {children}
        </Wrapper>
    );
};

interface IconContainerProps {
    iconName: string; 
    color: string;
}

export const IconContainer: React.FC<IconContainerProps> = ({ iconName, color }) => (
    <View style={[sharedStyles.baseIconContainer, { backgroundColor: color + '15' }]}>
        <MaterialIcons name={iconName as any} size={22} color={color} />
    </View>
);

// --- Shared Styles (Moved from the original file) ---
export const sharedStyles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: BACKGROUND_COLOR, 
        paddingHorizontal: 15,
    },
    portfolioHeader: {
        fontSize: 22,
        fontWeight: "700",
        color: TEXT_COLOR,
        marginTop: 15,
        marginBottom: 15,
    },
    baseCard: {
        backgroundColor: '#fff',
        borderRadius: 10,
        padding: 15,
        marginBottom: 8,
        flexDirection: 'row',
        alignItems: 'center',
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.08,
        shadowRadius: 2,
    },
    baseIconContainer: {
        width: 40,
        height: 40,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 15,
    },
    loanTextContainer: {
        flex: 1, 
        justifyContent: 'center',
    },
    loanTitle: {
        fontSize: 15,
        fontWeight: '600',
        color: TEXT_COLOR,
    },
    loanSubtitle: {
        fontSize: 12,
        color: SUB_TEXT_COLOR,
        marginTop: 2,
    },
    loanStatusContainer: {
        alignItems: 'flex-end',
        marginLeft: 10,
    },
    loanPrincipal: {
        fontSize: 15,
        fontWeight: '700',
        color: TEXT_COLOR,
    },
    // ... include all other necessary styles here (summaryCard, sectionHeader, etc.)
});