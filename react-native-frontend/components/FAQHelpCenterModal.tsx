// components/FAQHelpCenterModal.tsx

import React from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, ScrollView } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// --- THEME CONSTANTS (Shared) ---
const THEME_PRIMARY = '#1E3A8A';
const SURFACE_WHITE = '#FFFFFF';
const TEXT_DARK = '#1C1C3A';
const TEXT_HEADER = '#1F2937';
const TEXT_BODY = '#4B5563';
const BORDER_LIGHT = '#E0E0E0';
const SHADOW_COLOR = 'rgba(0, 0, 0, 0.5)';

// Placeholder FAQ Data
const faqData = [
    { question: "How do I become a Lender?", answer: "You must complete profile verification (KYC) and link a valid mobile money account to deposit funds." },
    { question: "What are the risks of P2P lending?", answer: "Risks include borrower default, illiquidity, and platform risk. Diversification across multiple loans is highly recommended." },
    { question: "How are interest rates calculated?", answer: "Interest rates are dynamically determined by our risk rating model based on the borrower's credit score and loan term." },
    { question: "Can I withdraw uninvested funds immediately?", answer: "Yes, uninvested funds in your 'withdrawable_balance' can be withdrawn immediately, subject to standard processing times." },
];

interface FAQHelpCenterModalProps {
    isVisible: boolean;
    onClose: () => void;
}

const FAQItem: React.FC<{ question: string; answer: string }> = ({ question, answer }) => (
    <View style={faqStyles.faqItem}>
        <Text style={faqStyles.faqQuestion}>{question}</Text>
        <Text style={faqStyles.faqAnswer}>{answer}</Text>
    </View>
);

const FAQHelpCenterModal: React.FC<FAQHelpCenterModalProps> = ({ isVisible, onClose }) => {
    const insets = useSafeAreaInsets();

    return (
        <Modal
            animationType="slide"
            transparent={true}
            visible={isVisible}
            onRequestClose={onClose}
        >
            <View style={faqStyles.modalOverlay}>
                <View style={[faqStyles.modalContent, { paddingBottom: insets.bottom }]}>
                    
                    {/* Header */}
                    <View style={faqStyles.header}>
                        <Text style={faqStyles.headerTitle}>FAQ / Help Center</Text>
                        <TouchableOpacity onPress={onClose} style={faqStyles.closeButton}>
                            <Feather name="x" size={24} color={TEXT_DARK} />
                        </TouchableOpacity>
                    </View>

                    <ScrollView style={faqStyles.scrollContainer} contentContainerStyle={faqStyles.scrollContent}>
                        <Text style={faqStyles.subtitle}>
                            Frequently Asked Questions about our platform operations.
                        </Text>
                        
                        {faqData.map((item, index) => (
                            <FAQItem key={index} question={item.question} answer={item.answer} />
                        ))}

                        <View style={{ height: 20 }} />
                    </ScrollView>
                </View>
            </View>
        </Modal>
    );
};

// --- STYLES ---
const faqStyles = StyleSheet.create({
    modalOverlay: { 
        flex: 1,
        justifyContent: 'flex-end',
        backgroundColor: SHADOW_COLOR,
    },
    modalContent: { 
        backgroundColor: SURFACE_WHITE,
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        maxHeight: '80%', 
        width: '100%',
    },
    header: { 
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 20,
        borderBottomWidth: 1,
        borderBottomColor: BORDER_LIGHT,
    },
    headerTitle: { 
        fontSize: 18,
        fontWeight: '800',
        color: THEME_PRIMARY,
    },
    closeButton: { 
        padding: 5,
    },
    scrollContainer: { 
        paddingHorizontal: 20,
    },
    scrollContent: { 
        paddingTop: 10,
    },
    subtitle: {
        fontSize: 14,
        color: TEXT_BODY,
        marginBottom: 20,
        paddingHorizontal: 5,
    },
    faqItem: {
        marginBottom: 20,
        backgroundColor: SURFACE_WHITE,
        borderRadius: 10,
        padding: 15,
        borderWidth: 1,
        borderColor: BORDER_LIGHT,
    },
    faqQuestion: {
        fontSize: 15,
        fontWeight: '700',
        color: TEXT_HEADER,
        marginBottom: 5,
    },
    faqAnswer: {
        fontSize: 14,
        color: TEXT_BODY,
        lineHeight: 20,
    },
});

export default FAQHelpCenterModal;