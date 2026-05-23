// components/TermsAndConditionsModal.tsx

import React from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, ScrollView, Platform, StatusBar } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// --- THEME CONSTANTS (Shared) ---
const THEME_PRIMARY = '#1E3A8A';
const TEXT_HEADER = '#1F2937';
const TEXT_BODY = '#4B5563';
const SURFACE_WHITE = '#FFFFFF';
const BACKGROUND_LIGHT = '#F9FAFB';
const TEXT_DARK = '#1C1C3A';
const BORDER_LIGHT = '#E0E0E0';
const SHADOW_COLOR = 'rgba(0, 0, 0, 0.5)';

interface TermsAndConditionsModalProps {
    isVisible: boolean;
    onClose: () => void;
}

// --- CONTENT HELPER COMPONENTS ---

const SectionTitle: React.FC<{ title: string }> = ({ title }) => (
    <Text style={modalStyles.sectionTitle}>{title}</Text>
);

const SubSectionTitle: React.FC<{ title: string }> = ({ title }) => (
    <Text style={modalStyles.subSectionTitle}>{title}</Text>
);

// Applying bold text using the isBold prop and style object
const BodyText: React.FC<{ children: React.ReactNode; isBold?: boolean }> = ({ children, isBold = false }) => (
    <Text style={[modalStyles.bodyText, isBold && { fontWeight: '600', color: TEXT_HEADER }]}>{children}</Text>
);

// --- MAIN CONTENT STRUCTURE ---

const TermsContent = () => {
    return (
        <View style={modalStyles.contentPadding}>
            
            <BodyText isBold={true}>
                Last Updated: December 11, 2025
            </BodyText>

            <SectionTitle title="1. Acceptance of Terms" />
            <BodyText>
                By accessing or using the P2P LendHub platform, you agree to be bound by these Terms and Conditions and all policies incorporated by reference. If you do not agree to these terms, you must not use the platform.
            </BodyText>
            
            <SectionTitle title="2. Platform Services" />
            <BodyText>
                P2P LendHub facilitates direct lending arrangements between individual Lenders and Borrowers. We are an intermediary and not a direct party to any loan agreement.
            </BodyText>
            <SubSectionTitle title="2.1. For Borrowers" />
            <BodyText>
                <Text style={modalStyles.bulletPoint}>* </Text><BodyText isBold={true}>Loan Requests:</BodyText> Borrowers submit applications which are subject to our proprietary risk rating system.
                <Text style={modalStyles.bulletPoint}>* </Text><BodyText isBold={true}>Loan Repayment:</BodyText> Borrowers are solely responsible for the timely repayment of principal, interest, and any applicable fees as outlined in the repayment schedule.
            </BodyText>
            
            <SubSectionTitle title="2.2. For Lenders (Investors)" />
            <BodyText>
                <Text style={modalStyles.bulletPoint}>* </Text><BodyText isBold={true}>Risk Acknowledgment:</BodyText> Lending involves significant risk, including the potential loss of principal. P2P LendHub does not guarantee repayment or return on investment.
                <Text style={modalStyles.bulletPoint}>* </Text><BodyText isBold={true}>Investment Minimums:</BodyText> Investments must adhere to platform minimums (e.g., MK 1,000 per loan).
            </BodyText>

            <SectionTitle title="3. Financial and Transaction Terms" />
            <SubSectionTitle title="3.1. Wallet and Balances" />
            <BodyText>
                All funds are held securely in segregated client accounts. Withdrawal and deposit processes are subject to verification procedures. The '<BodyText isBold={true}>withdrawable_balance</BodyText>' represents funds available for withdrawal, excluding any amounts currently committed to investments or reserves.
            </BodyText>
            
            <SubSectionTitle title="3.2. Fees and Charges" />
            <BodyText>
                P2P LendHub charges fees to both Borrowers (origination fees, late payment fees) and Lenders (service fees on interest earned). Detailed fee structures are available on the Fees Schedule page.
            </BodyText>

            <SectionTitle title="4. User Obligations" />
            <BodyText>
                You warrant that all information provided during registration and throughout the use of the platform is accurate, complete, and truthful. Misrepresentation may lead to immediate account suspension and legal action.
            </BodyText>

            <SectionTitle title="5. Termination" />
            <BodyText>
                We reserve the right to suspend or terminate your account at our sole discretion, without notice, for any breach of these Terms or for conduct that we determine to be harmful to our platform or other users.
            </BodyText>

            <View style={{ height: 40 }} />
        </View>
    );
};


const TermsAndConditionsModal: React.FC<TermsAndConditionsModalProps> = ({ isVisible, onClose }) => {
    const insets = useSafeAreaInsets();

    return (
        <Modal
            animationType="slide"
            transparent={true}
            visible={isVisible}
            onRequestClose={onClose}
        >
            <View style={modalStyles.modalOverlay}>
                <View style={[modalStyles.modalContent, { paddingBottom: insets.bottom }]}>
                    
                    {/* Header */}
                    <View style={modalStyles.header}>
                        <Text style={modalStyles.headerTitle}>Platform Terms & Conditions</Text>
                        <TouchableOpacity onPress={onClose} style={modalStyles.closeButton}>
                            <Feather name="x" size={24} color={TEXT_DARK} />
                        </TouchableOpacity>
                    </View>

                    <ScrollView style={modalStyles.scrollContainer} contentContainerStyle={modalStyles.scrollContent}>
                        <TermsContent />
                        <View style={{ height: 20 }} />
                    </ScrollView>
                </View>
            </View>
        </Modal>
    );
};

// --- STYLES ---
const modalStyles = StyleSheet.create({
    modalOverlay: {
        flex: 1,
        justifyContent: 'flex-end',
        backgroundColor: SHADOW_COLOR,
    },
    modalContent: {
        backgroundColor: SURFACE_WHITE,
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        maxHeight: '95%', // Allow for more content visibility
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
        // No horizontal padding here, it's inside contentPadding
    },
    scrollContent: {
        paddingTop: 10,
    },
    contentPadding: {
        paddingHorizontal: 20, // Apply horizontal padding to the content view
    },
    
    // --- Typography Styles (Restored from tandc.tsx) ---
    sectionTitle: {
        fontSize: 17,
        fontWeight: '800',
        color: THEME_PRIMARY, 
        marginTop: 25,
        marginBottom: 10,
        textTransform: 'uppercase',
    },
    subSectionTitle: {
        fontSize: 15,
        fontWeight: '700',
        color: TEXT_HEADER, 
        marginTop: 15,
        marginBottom: 8,
    },
    bodyText: {
        fontSize: 14, 
        lineHeight: 22,
        color: TEXT_BODY, 
        marginBottom: 10,
    },
    bulletPoint: {
        fontSize: 14, 
        color: THEME_PRIMARY,
        fontWeight: '900',
        marginRight: 5,
    },
    // The rest of the unnecessary styles from the previous tandc.tsx file were removed.
});
export default TermsAndConditionsModal;