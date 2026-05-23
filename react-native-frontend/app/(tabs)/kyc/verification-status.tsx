import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
    View, 
    Text, 
    StyleSheet, 
    ScrollView, 
    TouchableOpacity, 
    ActivityIndicator, 
    Platform, 
    Dimensions,
    FlatList, 
    RefreshControl,
} from 'react-native';
import { Feather } from '@expo/vector-icons'; 
import { router } from 'expo-router';
import Toast from 'react-native-toast-message';
import { useSafeAreaInsets } from 'react-native-safe-area-context'; 

// Import the actual API call function
import { getKycStatus } from '../../../services/api'; 
import {getFromStorage, saveToStorage} from '../../../hooks/useAuth';
const { width: screenWidth } = Dimensions.get('window');

// --- THEME (Modernized) ---
const THEME_PRIMARY = '#1E3A8A'; // Deep Blue
const ACCENT_GREEN = '#10B981'; // Modern Green for Verified
const ACCENT_RED = '#EF4444'; // Modern Red for Rejected
const ACCENT_AMBER = '#F59E0B'; // Modern Amber for Pending
const TEXT_HEADER = '#1F2937'; // Dark Gray
const TEXT_BODY = '#4B5563';
const TEXT_MUTED = '#9CA3AF';
const BACKGROUND_LIGHT = '#F9FAFB'; // Very Light Gray
const SURFACE_WHITE = '#FFFFFF';
const BORDER_LIGHT = '#E5E7EB';

// --- CONSTANTS for Document Card Layout ---
const CARD_WIDTH = screenWidth * 0.85; // 85% of screen width
const CARD_SPACING = 15;
const LIST_HORIZONTAL_PADDING = 20;

// --- TYPES (Maintained) ---
type DocumentStatus = 'Pending' | 'Verified' | 'Rejected' | 'Expired';
type OverallStatus = 'Unverified' | 'Pending Review' | 'Verified' | 'Rejected';

interface KycDocumentDetail {
    id: number;
    document_type: string;
    status: DocumentStatus;
    rejection_reason: string | null;
    file_name: string;
    uploaded_at: string;
}

interface KycDetails {
    overall_status: OverallStatus;
    verification_level: string;
    rejection_reason: string | null;
    is_kyc_locked: boolean;
    last_review_date: string | null;
    aml_screening_status: string;
    documents: KycDocumentDetail[];
}

// --- CONSTANTS ---
const DEFAULT_KYC_DETAILS: KycDetails = {
    overall_status: 'Unverified',
    verification_level: 'Level 0',
    rejection_reason: null,
    is_kyc_locked: false,
    last_review_date: null,
    aml_screening_status: 'N/A',
    documents: [],
};

// --- HELPER COMPONENTS ---

interface StatusStyle {
    color: string;
    iconName: keyof typeof Feather.glyphMap; 
    boxColor: string;
    statusText: string;
}

const getStatusStyle = (status: OverallStatus | DocumentStatus): StatusStyle => {
    switch (status) {
        case 'Verified':
        case 'Approved':
            return { color: ACCENT_GREEN, iconName: 'check-circle', boxColor: ACCENT_GREEN + '10', statusText: 'Verified' };
        case 'Rejected':
        case 'Expired':
            return { color: ACCENT_RED, iconName: 'x-circle', boxColor: ACCENT_RED + '10', statusText: 'Rejected' };
        case 'Pending':
        case 'Pending Review':
            return { color: ACCENT_AMBER, iconName: 'clock', boxColor: ACCENT_AMBER + '10', statusText: 'Pending' };
        case 'Unverified':
        default:
            return { color: TEXT_MUTED, iconName: 'file-text', boxColor: BORDER_LIGHT, statusText: 'Unverified' };
    }
};

const StatusTag: React.FC<{ status: OverallStatus | DocumentStatus }> = ({ status }) => {
    const { color, iconName, statusText } = getStatusStyle(status);
    return (
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: color + '15' }}>
            <Feather name={iconName} size={14} color={color} style={{ marginRight: 5 }} />
            <Text style={{ fontSize: 12, fontWeight: '700', color: color }}>
                {statusText.toUpperCase()}
            </Text>
        </View>
    );
};

const HeaderCard: React.FC<{ details: KycDetails }> = ({ details }) => {
    const { color, iconName } = getStatusStyle(details.overall_status);
    const {user}=useAuth();
    const isVerified = details.overall_status === 'Verified';
    const actionRequired = details.overall_status === 'Rejected' || details.overall_status === 'Unverified';
    const goto=(user)=>{
        if(user.profile_type?.toLowerCase() === 'borrower')
        {
            router.replace('/(tabs)/borrower');
        } 
        else{
            router.replace('/(tabs)/lender');
        }
    }
    return (
        <View style={[styles.card, isVerified ? styles.verifiedCard : styles.defaultCard]}>
            <View style={styles.statusHeader}>
                <Feather name={iconName} size={28} color={color} style={styles.headerIcon} />
                <View style={{flex: 1}}>
                    <Text style={styles.headerTitle}>Overall Verification Status</Text>
                    <Text style={[styles.headerStatus, { color: color }]}>{details.overall_status}</Text>
                </View>
            </View>

            {/* Action Required Box for Rejected/Unverified */}
            {actionRequired && (
                <View style={[styles.actionRequiredBox, { backgroundColor: color + '08', borderColor: color + '50' }]}>
                    <Text style={[styles.actionTitle, { color: color }]}>
                        {details.overall_status === 'Rejected' ? 'ACTION REQUIRED' : 'START NOW'}
                    </Text>
                    <Text style={[styles.actionText, { color: TEXT_BODY }]}>
                        {details.overall_status === 'Rejected' 
                            ? details.rejection_reason || 'Review the rejected documents and resubmit them for verification.'
                            : 'To unlock full platform features, please complete the Know Your Customer (KYC) process.'}
                    </Text>
                    <TouchableOpacity 
                        style={[styles.resubmitButton, { backgroundColor: color }]} 
                        onPress={goto.bind(this,user)} 
                    >
                        <Text style={styles.resubmitButtonText}>
                            {details.overall_status === 'Rejected' ? 'RESUBMIT' : 'VERIFY PROFILE'}
                        </Text>
                    </TouchableOpacity>
                </View>
            )}

            {/* New Button and Message for Verified Status */}
            {isVerified && (
                <View style={[styles.actionRequiredBox, { backgroundColor: ACCENT_GREEN + '10', borderColor: ACCENT_GREEN + '50' }]}> 
                     <Text style={[styles.actionTitle, { color: ACCENT_GREEN }]}>
                        CONGRATULATIONS!
                    </Text>
                    <Text style={[styles.actionText, { color: TEXT_BODY }]}>
                        Your profile has been fully verified and you now have access to all platform features.
                    </Text>
                    <TouchableOpacity 
                        style={[styles.mainAccountButton]} 
                        // Assuming the main tab screen is at the root of the (tabs) group
                        onPress={() => router.push('/(tabs)/')} 
                    >
                        <Feather name="log-in" size={18} color={SURFACE_WHITE} style={{ marginRight: 10 }} />
                        <Text style={styles.mainAccountButtonText}>
                            GO TO MAIN ACCOUNT
                        </Text>
                    </TouchableOpacity>
                </View>
            )}

            {/* General Info */}
            <View style={styles.detailContainer}>
                <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Verification Level</Text>
                    <Text style={styles.detailValue}>{details.verification_level}</Text>
                </View>
                <View style={[styles.detailRow, {borderBottomWidth: 0}]}>
                    <Text style={styles.detailLabel}>Profile Locked</Text>
                    <Text style={[styles.detailValue, { color: details.is_kyc_locked ? ACCENT_RED : ACCENT_GREEN }]}>
                        {details.is_kyc_locked ? 'YES' : 'NO'}
                    </Text>
                </View>
            </View>
        </View>
    );
};

interface DocumentCardProps {
    doc: KycDocumentDetail;
    isFirst: boolean;
}

const DocumentCard: React.FC<DocumentCardProps> = ({ doc, isFirst }) => {
    const { color, iconName } = getStatusStyle(doc.status);
    
    // Convert underscore names to readable titles
    const readableDocType = doc.document_type.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());

    return (
        <View style={[styles.documentCard, { marginLeft: isFirst ? LIST_HORIZONTAL_PADDING : CARD_SPACING }]}>
            <View style={styles.docCardHeader}>
                <Feather name="file-text" size={24} color={THEME_PRIMARY} />
                <StatusTag status={doc.status} />
            </View>
            <Text style={styles.docCardTitle}>{readableDocType}</Text>
            <Text style={styles.docCardSubtitle}>File: {doc.file_name}</Text>

            <View style={styles.docCardDetail}>
                <Feather name="upload" size={14} color={TEXT_MUTED} />
                <Text style={styles.docCardDetailText}>
                    Uploaded: {new Date(doc.uploaded_at).toLocaleDateString()}
                </Text>
            </View>

            {doc.rejection_reason && (
                <View style={styles.rejectionBox}>
                    <Feather name="alert-triangle" size={16} color={ACCENT_RED} style={{ marginRight: 8 }} />
                    <View style={{flex: 1}}>
                        <Text style={styles.rejectionTitle}>Rejection Reason</Text>
                        <Text style={styles.rejectionText}>
                            {doc.rejection_reason}
                        </Text>
                    </View>
                </View>
            )}
            
            {!doc.rejection_reason && doc.status !== 'Verified' && (
                <View style={[styles.rejectionBox, { backgroundColor: color + '10', borderColor: color + '50' }]}>
                    <Feather name={iconName} size={16} color={color} style={{ marginRight: 8 }} />
                    <Text style={[styles.rejectionText, {color: color, fontWeight: '600'}]}>
                        {doc.status === 'Pending' ? 'Under review by the compliance team.' : 'Document is valid.'}
                    </Text>
                </View>
            )}
        </View>
    );
};


const DocumentList: React.FC<{ documents: KycDocumentDetail[] }> = ({ documents }) => {
    return (
        <View style={styles.documentListSection}>
            <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Document History ({documents.length})</Text>
                <Feather name="sliders" size={16} color={TEXT_MUTED} />
            </View>
            
            {documents.length === 0 ? (
                <View style={styles.emptyState}>
                    <Feather name="inbox" size={32} color={TEXT_MUTED} style={{ marginBottom: 10 }} /> 
                    <Text style={styles.emptyText}>No documents submitted yet.</Text>
                </View>
            ) : (
                <FlatList
                    data={documents}
                    renderItem={({ item, index }) => <DocumentCard doc={item} isFirst={index === 0} />}
                    keyExtractor={(item) => String(item.id)}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    decelerationRate="fast"
                    snapToInterval={CARD_WIDTH + CARD_SPACING} 
                    snapToAlignment={"start"}
                    contentContainerStyle={{ 
                        paddingRight: LIST_HORIZONTAL_PADDING,
                    }}
                />
            )}
        </View>
    );
};


const KYCVerificationStatusScreen: React.FC = () => {
    const [kycDetails, setKycDetails] = useState<KycDetails>(DEFAULT_KYC_DETAILS);
    const [isLoading, setIsLoading] = useState(true);
    const insets = useSafeAreaInsets();

    const MOCK_DATA: KycDetails = useMemo(() => ({
        overall_status: 'Verified', // Changed to Verified for better demo of the new button
        verification_level: 'Level 2',
        rejection_reason: null,
        is_kyc_locked: false,
        last_review_date: new Date().toISOString(),
        aml_screening_status: 'Passed',
        documents: [
            { id: 1, document_type: 'NATIONAL_ID_FRONT', status: 'Verified', rejection_reason: null, file_name: 'id_front.jpg', uploaded_at: new Date(Date.now() - 86400000 * 5).toISOString() },
            { id: 2, document_type: 'PROOF_OF_ADDRESS', status: 'Verified', rejection_reason: null, file_name: 'utility_bill.pdf', uploaded_at: new Date(Date.now() - 86400000 * 2).toISOString() },
            { id: 3, document_type: 'PAY_SLIP', status: 'Verified', rejection_reason: null, file_name: 'pay_may.pdf', uploaded_at: new Date(Date.now() - 86400000 * 10).toISOString() },
        ],
    }), []);


    const loadKycStatus = useCallback(async () => {
        setIsLoading(true);
        try {
            const response = await getKycStatus(); 
            const data: KycDetails = response.data;
            console.log(data);
            // Only set MOCK_DATA if no data is returned or it's genuinely unverified with no docs
            const finalData = data.overall_status === 'Unverified' && data.documents.length === 0 ? MOCK_DATA : data; 
            setKycDetails(finalData);
            const user=JSON.parse(await getFromStorage('userData'));
            user.kyc_status=finalData.overall_status.toLowerCase().replace(/ /g,'_');
            await saveToStorage('userData', JSON.stringify(user));
            Toast.show({
                type: 'success',
                text1: 'Status Updated',
                text2: `Overall status is now ${finalData.overall_status}`,
            });
        } catch (error) {
            console.error('Failed to fetch KYC status:', error);
            const message = error instanceof Error ? error.message : 'Could not fetch verification status. Showing mock data.';
            setKycDetails(MOCK_DATA); 
            
            Toast.show({
                type: 'error',
                text1: 'Error',
                text2: message,
            });
        } finally {
            setIsLoading(false);
        }
    }, [MOCK_DATA]);

    useEffect(() => {
        loadKycStatus();
    }, [loadKycStatus]);

    const onRefresh = () => {
        loadKycStatus();
    };
    const handleContactSupport = () => {
        const supportEmail = 'albertmkwanda@gmail.com';
        Linking.openURL(`mailto:${supportEmail}`);
    };
    if (isLoading && kycDetails.overall_status === 'Unverified') {
        return (
            <View style={[styles.loadingContainer, { paddingTop: insets.top }]}>
                <ActivityIndicator size="large" color={THEME_PRIMARY} />
                <Text style={styles.loadingText}>Fetching latest status...</Text>
            </View>
        );
    }

    return (
        <View style={[styles.fullScreen, { paddingTop: insets.top }]}>
            <ScrollView 
                style={styles.container} 
                contentContainerStyle={styles.contentContainer}
                refreshControl={
                    <RefreshControl refreshing={isLoading} onRefresh={onRefresh} tintColor={THEME_PRIMARY} />
                }
            >
                <HeaderCard details={kycDetails} />
                <DocumentList documents={kycDetails.documents} />
                
                <View style={[styles.section, { paddingHorizontal: 20 }]}>
                    <Text style={styles.sectionTitle}>Compliance</Text>
                    <View style={styles.complianceBox}>
                        <Feather name="shield" size={18} color={THEME_PRIMARY} />
                        <Text style={styles.complianceText}>AML Screening Status: </Text>
                        <Text style={[styles.complianceValue, {color: kycDetails.aml_screening_status === 'Failed' ? ACCENT_RED : THEME_PRIMARY}]}>
                            {kycDetails.aml_screening_status.toUpperCase()}
                        </Text>
                    </View>
                    {/* Note: Contact Support Button remains in the footer */}
                </View>
            </ScrollView>

            {/* --- Footer just like index.tsx --- */}
            <View style={[styles.navigationFooterWrapper, { paddingBottom: insets.bottom }]}>
                <View style={styles.navigationButtonsContainer}>
                    <TouchableOpacity style={styles.footerButton} onClick={handleContactSupport}>
                        <Feather name="message-square" size={18} color={THEME_PRIMARY} />
                        <Text style={styles.footerButtonText}>Contact Support</Text>
                    </TouchableOpacity>
                </View>
            </View>
            
            <Toast />
        </View>
    );
};

const styles = StyleSheet.create({
    fullScreen: {
        flex: 1,
        backgroundColor: BACKGROUND_LIGHT,
    },
    container: {
        flex: 1,
        backgroundColor: BACKGROUND_LIGHT,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: BACKGROUND_LIGHT,
    },
    contentContainer: {
        paddingBottom: 40,
    },
    loadingText: {
        marginTop: 15,
        fontSize: 16,
        color: TEXT_BODY,
        textAlign: 'center',
    },
    pageTitle: {
        fontSize: 32,
        fontWeight: '900',
        color: TEXT_HEADER,
        marginBottom: 25,
        marginTop: 10,
        paddingHorizontal: 20,
    },
    // --- Header Card Styles (Modernized) ---
    card: {
        borderRadius: 20,
        marginHorizontal: 20,
        padding: 25,
        marginBottom: 30,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.05,
        shadowRadius: 6,
        elevation: 2,
    },
    defaultCard: {
        backgroundColor: SURFACE_WHITE,
        borderWidth: 1,
        borderColor: BORDER_LIGHT,
    },
    verifiedCard: {
        backgroundColor: ACCENT_GREEN + '15', // Slightly darker green background for the card
        borderWidth: 1,
        borderColor: ACCENT_GREEN + '80', // More prominent green border
    },
    statusHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingBottom: 15,
        borderBottomWidth: 1,
        borderBottomColor: BORDER_LIGHT,
        marginBottom: 15,
    },
    headerIcon: {
        marginRight: 15,
    },
    headerTitle: {
        fontSize: 14,
        color: TEXT_MUTED,
        fontWeight: '500',
    },
    headerStatus: {
        fontSize: 24,
        fontWeight: '800',
    },
    detailContainer: {
        marginTop: 10,
    },
    detailRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: BORDER_LIGHT,
    },
    detailLabel: { 
        fontSize: 15, 
        color: TEXT_MUTED, 
        fontWeight: '500' 
    },
    detailValue: { 
        fontSize: 15, 
        fontWeight: '700', 
        color: TEXT_HEADER 
    },
    // --- Action Required Styles ---
    actionRequiredBox: { 
        width: '100%', 
        padding: 15, 
        borderRadius: 12, 
        borderWidth: 1, 
        marginBottom: 20,
        // The color/border is set dynamically in the component
    },
    actionTitle: { 
        fontSize: 18, 
        fontWeight: '800', 
        marginBottom: 8,
    },
    actionText: { 
        fontSize: 14, 
        marginBottom: 15, 
        fontWeight: '500' 
    },
    resubmitButton: { 
        paddingVertical: 14, 
        borderRadius: 12, 
        shadowColor: "#000", 
        shadowOffset: { width: 0, height: 2 }, 
        shadowOpacity: 0.1, 
        shadowRadius: 4, 
        elevation: 3, 
    },
    resubmitButtonText: { 
        color: SURFACE_WHITE, 
        fontSize: 16, 
        fontWeight: '700', 
        textAlign: 'center' 
    },
    // --- New Styles for Verified Button ---
    mainAccountButton: {
        paddingVertical: 14, 
        borderRadius: 12, 
        backgroundColor: ACCENT_GREEN, // Solid Green
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: "#000", 
        shadowOffset: { width: 0, height: 4 }, 
        shadowOpacity: 0.2, // Stronger shadow for verified success
        shadowRadius: 6, 
        elevation: 5, 
    },
    mainAccountButtonText: { 
        color: SURFACE_WHITE, 
        fontSize: 16, 
        fontWeight: '700', 
    },
    // --- Document List (Horizontal Swipe) Styles ---
    documentListSection: {
        marginBottom: 30,
    },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: LIST_HORIZONTAL_PADDING,
        marginBottom: 15,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: TEXT_MUTED,
    },
    documentCard: {
        width: CARD_WIDTH,
        backgroundColor: SURFACE_WHITE,
        borderRadius: 15,
        padding: 20,
        marginRight: CARD_SPACING,
        borderWidth: 1,
        borderColor: BORDER_LIGHT,
        // Stronger shadow for the swiping cards
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 4,
    },
    docCardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 15,
    },
    docCardTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: TEXT_HEADER,
        marginBottom: 5,
    },
    docCardSubtitle: {
        fontSize: 13,
        color: TEXT_MUTED,
        marginBottom: 10,
    },
    docCardDetail: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 8,
        borderTopWidth: 1,
        borderTopColor: BORDER_LIGHT,
        marginTop: 5,
    },
    docCardDetailText: {
        fontSize: 13,
        color: TEXT_BODY,
        marginLeft: 10,
    },
    rejectionBox: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        backgroundColor: ACCENT_RED + '10',
        borderColor: ACCENT_RED + '50',
        borderWidth: 1,
        padding: 12,
        borderRadius: 10,
        marginTop: 15,
    },
    rejectionTitle: {
        fontSize: 14,
        fontWeight: '700',
        color: ACCENT_RED,
        marginBottom: 3
    },
    rejectionText: {
        fontSize: 13,
        color: ACCENT_RED,
        fontWeight: '500',
        flexShrink: 1,
    },
    // --- General Buttons & Footer ---
    section: {
        marginBottom: 25,
    },
    complianceBox: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 15,
        backgroundColor: SURFACE_WHITE,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: BORDER_LIGHT,
        marginBottom: 15,
    },
    complianceText: {
        fontSize: 15,
        color: TEXT_BODY,
        marginLeft: 10,
        fontWeight: '500'
    },
    complianceValue: {
        fontSize: 15,
        fontWeight: '800',
    },
    emptyState: {
        alignItems: 'center',
        justifyContent: 'center',
        padding: 40,
        marginHorizontal: LIST_HORIZONTAL_PADDING,
        backgroundColor: SURFACE_WHITE,
        borderRadius: 15,
        borderWidth: 1,
        borderColor: BORDER_LIGHT,
    },
    emptyText: {
        marginTop: 10,
        fontSize: 15,
        color: TEXT_MUTED,
        fontWeight: '600'
    },
    // --- Navigation Footer (Same as index.tsx) ---
    navigationFooterWrapper: {
        width: screenWidth,
        backgroundColor: 'black', 
        borderTopWidth: 1,
        borderTopColor: BORDER_LIGHT, 
        ...Platform.select({
            ios: { shadowColor: '#000', shadowOffset: { width: 0, height: -2 }, shadowOpacity: 0.1, shadowRadius: 4, },
            android: { elevation: 10, },
        }),
    },
    navigationButtonsContainer: {
        width: screenWidth, 
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        paddingVertical: 15,
        paddingHorizontal: 20,
        backgroundColor: SURFACE_WHITE, 
    },
    footerButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 14,
        borderRadius: 12,
        backgroundColor: BORDER_LIGHT,
        borderWidth: 1,
        borderColor: TEXT_MUTED + '50',
        flex: 1, // fill container
    },
    footerButtonText: {
        color: THEME_PRIMARY,
        fontSize: 16,
        fontWeight: '700',
        marginLeft: 10,
    }
});

export default KYCVerificationStatusScreen;