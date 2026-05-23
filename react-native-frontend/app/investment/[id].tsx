// File: app/investment/[id].tsx (Refactored to Futuristic Modern Style)

import { useLocalSearchParams, useRouter } from 'expo-router'; 
import React, { useState, useEffect, useCallback } from 'react';
import { 
    View, 
    Text, 
    StyleSheet, 
    ActivityIndicator, 
    ScrollView, 
    TouchableOpacity, 
    Alert, 
    Pressable,
    Dimensions,
    Platform
} from 'react-native';
import { useAuth } from '../../hooks/useAuth'; 
import { fetchInvestmentDetails } from '../../services/api'; 
import Toast from 'react-native-toast-message';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons'; 

// --- PREMIUM ELEGANT THEME CONSTANTS (Consistent) ---
const CURRENCY_SYMBOL = 'MK';
const THEME_PRIMARY = '#1E3A8A';        // Deep Navy Blue (Primary Brand Accent)
const ACCENT_SILVER = '#C0C0C0';        // Subtle metallic highlight for labels
const ACCENT_GREEN = '#4CAF50';         // Success (Paid)
const ACCENT_RED = '#F44336';           // Error/Default (Missed)
const ACCENT_AMBER = '#FFC107';         // Warning/Late
const TEXT_HEADER = '#1F2937';          // Dark Grey for Titles (High Contrast)
const TEXT_BODY = '#4B5563';            // Medium Grey for Subtitles/Body
const TEXT_MUTED_GREY = '#9CA3AF';      // Light Muted Grey (For section titles/minor text)
const BACKGROUND_LIGHT = '#F9FAFB';     // Screen Background
const SURFACE_WHITE = '#FFFFFF';        // Card Background
const BORDER_LIGHT = '#E5E7EB';         // Light Border/Separator
const SHADOW_COLOR = 'rgba(0, 0, 0, 0.06)'; // Subtle shadow color

const STATUS_BAR_HEIGHT = Platform.OS === 'ios' ? 44 : 24; 
const HEADER_HEIGHT_FLAT = STATUS_BAR_HEIGHT + 65; 

// --- INTERFACE DEFINITION (Unchanged) ---
interface RepaymentItem {
    installment_number: number;
    scheduled_amount: number;
    due_date: string;
    principal_paid: number;
    interest_paid: number;
    fee_paid: number;
    status: 'Scheduled' | 'Paid' | 'Late' | 'Missed';
}

interface FullLoanDetails {
    loan: {
        id: number;
        borrower_id: number;
        borrower_name: string;
        borrower_documents: { type: string, url: string }[];
        status: string;
        amount_funded: number; 
        annual_percentage_rate: number;
        term_months: number;
        purpose: string;
        risk_rating: string;
        funding_deadline: string;
    };
    investment: {
        id: number;
        invested_amount: number;
        expected_return: number;
        status: string;
    };
    next_repayment: {
        scheduled_amount: number;
        due_date: string;
    } | null;
    repayments: RepaymentItem[];
}

// --- UTILITY FUNCTIONS (Unchanged) ---
const formatCurrency = (amount: number | string): string => {
    const numericAmount = typeof amount === 'string' ? parseFloat(amount) : amount;
    if (isNaN(numericAmount) || numericAmount < 0) return `${CURRENCY_SYMBOL} 0.00`;
    
    return `${CURRENCY_SYMBOL}${numericAmount.toLocaleString('en-MW', {
        minimumFractionDigits: 2, 
        maximumFractionDigits: 2,
    })}`;
};

const getStatusColor = (status: string): string => {
    const statusLower = status.toLowerCase();
    if (statusLower.includes('paid') || statusLower.includes('active') || statusLower.includes('success')) return ACCENT_GREEN;
    if (statusLower.includes('late')) return ACCENT_AMBER;
    if (statusLower.includes('missed') || statusLower.includes('default') || statusLower.includes('failed')) return ACCENT_RED;
    if (statusLower.includes('scheduled')) return THEME_PRIMARY; 
    return TEXT_BODY;
};

// --- BASE COMPONENTS (Futuristic Style) ---

// Component for separating items within a grouped card
const ItemSeparator: React.FC<{ leftMargin?: number }> = ({ leftMargin = 25 }) => (
    <View style={[styles.itemSeparator, { marginLeft: leftMargin }]} />
);

// Wrapper for an entire section of list items (the grouped card)
const SectionWrapper: React.FC<{ children: React.ReactNode; style?: object }> = ({ children, style }) => (
    <View style={[styles.sectionContent, style]}>
        {children}
    </View>
);

// Standard detail row, enhanced contrast
const DetailRow = ({ label, value, highlightColor }: { label: string, value: string | number, highlightColor?: string }) => (
    <View style={styles.detailRow}>
        <Text style={styles.detailLabel}>{label}</Text>
        <Text style={[styles.detailValue, highlightColor ? { color: highlightColor } : {}]}>{value}</Text>
    </View>
);

const RepaymentItemRow: React.FC<{ item: RepaymentItem }> = ({ item }) => {
    let statusColor = getStatusColor(item.status);
    let iconName: 'check-circle' | 'clock-outline' | 'alert-circle' = 'clock-outline';

    if (item.status === 'Paid') {
        iconName = 'check-circle';
    } else if (item.status === 'Late' || item.status === 'Missed') {
        iconName = 'alert-circle';
    } else if (item.status === 'Scheduled') {
        iconName = 'clock-outline';
    }
    
    const dueDate = new Date(item.due_date).toLocaleDateString();

    return (
        <View style={styles.repaymentRow}>
            {/* Side Color Bar */}
            <View style={[styles.loanColorBar, { backgroundColor: statusColor }]} />

            <View style={styles.repaymentInfo}>
                <MaterialCommunityIcons name={iconName} size={20} color={statusColor} style={{ marginRight: 10 }} />
                <View>
                    <Text style={styles.repaymentInstallmentText}>Installment #{item.installment_number}</Text>
                    {/* Futuristic: Use silver/muted grey for secondary text */}
                    <Text style={[styles.repaymentStatusText, { color: statusColor === THEME_PRIMARY ? ACCENT_SILVER : statusColor }]}>
                        {item.status} - Due: {dueDate}
                    </Text>
                </View>
            </View>
            <View style={styles.repaymentAmountContainer}>
                {/* High Contrast Amount */}
                <Text style={styles.repaymentAmountText}>{formatCurrency(item.scheduled_amount)}</Text>
            </View>
        </View>
    );
};


const TabButton = ({ title, isActive, onPress }: { title: string, isActive: boolean, onPress: () => void }) => (
    <TouchableOpacity 
        style={[styles.tabButton, isActive && styles.tabButtonActive]} 
        onPress={onPress}
    >
        <Text style={[styles.tabButtonText, isActive && styles.tabButtonTextActive]}>{title}</Text>
    </TouchableOpacity>
);


const InvestmentTab = ({ data }: { data: FullLoanDetails }) => {
    const totalPrincipalPaid = data.repayments.reduce((sum, item) => sum + item.principal_paid, 0);
    const totalInterestPaid = data.repayments.reduce((sum, item) => sum + item.interest_paid, 0);
    
    const nextRepaymentDate = data.next_repayment?.due_date ? new Date(data.next_repayment.due_date).toLocaleDateString() : 'N/A';
    
    const investedAmount = data.investment.invested_amount;
    const expectedReturn = data.investment.expected_return;
    // Calculate simple gross return percentage
    const grossReturnPercentage = investedAmount > 0 ? ((expectedReturn / investedAmount) * 100).toFixed(2) : '0.00';


    // Separate card for loan summary to use SectionWrapper for grouping details
    const LoanSummaryCard = () => (
        <SectionWrapper style={styles.standardCardWrapper}>
            <Text style={styles.sectionHeaderTitle}>Loan Summary</Text>
            <DetailRow 
                label="Loan Status" 
                value={data.loan.status} 
                highlightColor={getStatusColor(data.loan.status)}
            />
            <DetailRow label="Amount Funded" value={formatCurrency(data.loan.amount_funded)} />
            <DetailRow label="APR" value={`${data.loan.annual_percentage_rate.toFixed(2)}%`} />
            <DetailRow label="Risk Rating" value={data.loan.risk_rating} highlightColor={getStatusColor(data.loan.risk_rating)} />
            <DetailRow label="Next Repayment Due" value={nextRepaymentDate} />
            <View style={styles.lastDetailRow} />
        </SectionWrapper>
    );


    return (
        <ScrollView contentContainerStyle={styles.tabContent}>
            {/* 1. FUTURISTIC KEY PERFORMANCE CARD (Enhanced for premium look) */}
            <View style={styles.performanceCard}>
                <Text style={performanceStyles.cardHeader}>Total Expected Return</Text>
                <Text style={performanceStyles.cardAmount}>{formatCurrency(expectedReturn)}</Text>
                
                {/* START: HELPER TEXT ADDITION */}
                <Text style={performanceStyles.helperText}>
                    This figure represents your total expected earnings from the initial investment of {formatCurrency(investedAmount)}.
                    This achieves a gross return of {grossReturnPercentage}% over the loan term.
                </Text>
                {/* END: HELPER TEXT ADDITION */}

                <View style={performanceStyles.cardRow}>
                    <View style={performanceStyles.cardMetric}>
                        <Text style={performanceStyles.metricLabel}>Invested Principal</Text>
                        <Text style={performanceStyles.metricValue}>{formatCurrency(investedAmount)}</Text>
                    </View>
                    <View style={performanceStyles.metricDivider} />
                    <View style={performanceStyles.cardMetric}>
                        <Text style={performanceStyles.metricLabel}>Total Paid</Text>
                        <Text style={[performanceStyles.metricValue, { color: ACCENT_GREEN }]}>{formatCurrency(totalPrincipalPaid + totalInterestPaid)}</Text>
                    </View>
                </View>
                
                {/* Status at the bottom - NOW USING DEDICATED DARK CARD STYLE */}
                <View style={performanceStyles.cardStatusRow}>
                    <Text style={performanceStyles.cardStatusLabel}>Investment Status</Text>
                    <Text 
                        style={[
                            performanceStyles.cardStatusValue, 
                            { color: getStatusColor(data.investment.status) }
                        ]}
                    >
                        {data.investment.status.toUpperCase()}
                    </Text>
                </View>
            </View>

            {/* 2. LOAN SUMMARY CARD */}
            <LoanSummaryCard />
        </ScrollView>
    );
};

const BorrowerTab = ({ data }: { data: FullLoanDetails }) => {
    const handleDocumentPress = (url: string) => {
        Alert.alert("View Document", `Simulating opening document: ${url}`);
    };
    
    // Filter out 'Scheduled' repayments if they exist, to focus on history
    const historyRepayments = data.repayments.filter(r => r.status !== 'Scheduled').sort((a, b) => b.installment_number - a.installment_number);


    return (
        <ScrollView contentContainerStyle={styles.tabContent}>
            {/* BORROWER DETAILS (Grouped Card) */}
            <SectionWrapper style={styles.standardCardWrapper}>
                <Text style={styles.sectionHeaderTitle}>Borrower Information</Text>
                <DetailRow label="Name" value={data.loan.borrower_name} />
                <DetailRow label="Loan Purpose" value={data.loan.purpose} />
                <DetailRow label="Term" value={`${data.loan.term_months} Months`} />
                <View style={styles.lastDetailRow} />
            </SectionWrapper>

            {/* REPAYMENT HISTORY LIST (Grouped Card with Separators/Side Bar) */}
            <View style={styles.repaymentSection}>
                <Text style={styles.sectionHeaderTitle}>Repayment History ({historyRepayments.length} Completed/Due)</Text>
                
                <SectionWrapper>
                    {historyRepayments.length > 0 ? (
                        historyRepayments.map((item, index) => (
                            <View key={item.installment_number}>
                                <RepaymentItemRow item={item} />
                                {/* Separator only if not the last item */}
                                {index < historyRepayments.length - 1 && <ItemSeparator leftMargin={25} />} 
                            </View>
                        ))
                    ) : (
                        <Text style={[styles.emptyText, { paddingHorizontal: 15 }]}>No completed or due repayment history available yet.</Text>
                    )}
                </SectionWrapper>
            </View>
            
            {/* BORROWER DOCUMENTS (Grouped Card) */}
            <View style={styles.documentSection}>
                <Text style={styles.sectionHeaderTitle}>Borrower Documents</Text>
                
                <SectionWrapper>
                    {data.loan.borrower_documents && data.loan.borrower_documents.length > 0 ? (
                        data.loan.borrower_documents.map((doc, index) => (
                            <TouchableOpacity 
                                key={index} 
                                style={styles.documentLink} 
                                onPress={() => handleDocumentPress(doc.url)}
                            >
                                <Feather name="file-text" size={18} color={THEME_PRIMARY} />
                                <Text style={styles.documentText}> {doc.type}</Text>
                                <Feather name="download" size={16} color={THEME_PRIMARY} style={{ marginLeft: 'auto' }} />
                                {/* Separator only if not the last item */}
                                {index < data.loan.borrower_documents.length - 1 && <ItemSeparator leftMargin={20} />} 
                            </TouchableOpacity>
                        ))
                    ) : (
                        <Text style={[styles.emptyText, { paddingHorizontal: 15 }]}>No supporting documents available.</Text>
                    )}
                </SectionWrapper>
            </View>
        </ScrollView>
    );
};


// --- MAIN COMPONENT ---
const InvestmentDetailScreen = () => {
    const params = useLocalSearchParams();
    const { token } = useAuth();
    const [activeTab, setActiveTab] = useState<'Investment' | 'Borrower'>('Investment');

    const rawId = params.id;
    const loanId = (Array.isArray(rawId) ? rawId[0] : rawId) ?? null;
    
    const [loanDetails, setLoanDetails] = useState<FullLoanDetails | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const router = useRouter();

    useEffect(() => {
        let isMounted = true;
        
        const loadLoanDetails = async () => {
            if (!loanId || !token) {
                if (isMounted) {
                    setIsLoading(false);
                    setError("Missing loan ID or authentication token.");
                }
                return;
            }

            try {
                const idString = loanId.toString(); 
                const data: FullLoanDetails = await fetchInvestmentDetails(idString);
                
                if (isMounted) {
                    setLoanDetails(data);
                    setError(null);
                }
            } catch (err: any) {
                console.error("Failed to fetch loan details:", err);
                const message = err.response?.data?.message || "Failed to load investment data.";
                
                if (isMounted) {
                    setError(message);
                    Toast.show({ type: 'error', text1: 'Load Failed', text2: message });
                }
            } finally {
                if (isMounted) {
                    setIsLoading(false);
                }
            }
        };

        loadLoanDetails();
        
        return () => {
            isMounted = false;
        };
    }, [loanId, token]);


    if (isLoading) {
        return <ActivityIndicator size="large" color={THEME_PRIMARY} style={styles.loading} />;
    }
    
    if (error || !loanDetails) {
        return (
            <View style={styles.errorContainer}>
                <Text style={styles.errorTextHeader}>Could Not Load Data</Text>
                <Text style={styles.errorText}>{error || "Failed to retrieve investment details."}</Text>
                <Text style={styles.errorTextSmall}>ID requested: {loanId ?? 'N/A'}</Text>
                <TouchableOpacity onPress={() => router.replace('/lender/portfolio')} style={styles.errorGoBackButton}>
                    <Text style={styles.errorGoBackText}>Go Back to Portfolio</Text>
                </TouchableOpacity>
            </View>
        );
    }

    // SUCCESSFUL RENDER
    return (
        <View style={styles.container}>
            {/* HEADER (Fixed and flat) */}
            <View style={[styles.screenHeader, { height: HEADER_HEIGHT_FLAT }]}>
                <Pressable onPress={() => router.replace('/lender/portfolio')} style={styles.backButton} >
                    <MaterialIcons name="arrow-back" size={24} color={SURFACE_WHITE} />
                </Pressable>
                <Text style={styles.screenHeaderText} numberOfLines={1}>{loanDetails.loan.purpose || "Investment Details"}</Text>
                <Text style={styles.loanIdText}>In Loan #{loanDetails.loan?.id}</Text>
            </View>
            
            {/* TAB BAR NAVIGATION */}
            <View style={styles.tabBar}>
                <TabButton 
                    title="Investment Performance" 
                    isActive={activeTab === 'Investment'} 
                    onPress={() => setActiveTab('Investment')} 
                />
                <TabButton 
                    title="Repayment Schedule" 
                    isActive={activeTab === 'Borrower'} 
                    onPress={() => setActiveTab('Borrower')} 
                />
            </View>

            {/* TAB CONTENT */}
            <View style={styles.content}>
                {activeTab === 'Investment' && <InvestmentTab data={loanDetails} />}
                {activeTab === 'Borrower' && <BorrowerTab data={loanDetails} />}
            </View>
        </View>
    );
};

// --- DEDICATED PERFORMANCE CARD STYLES ---
const performanceStyles = StyleSheet.create({
    cardHeader: {
        fontSize: 14,
        color: ACCENT_SILVER, // Silver accent
        marginBottom: 5,
        textAlign: 'center',
        fontWeight: '500',
    },
    cardAmount: {
        fontSize: 32, // Larger, more commanding size
        fontWeight: '900',
        color: SURFACE_WHITE,
        textAlign: 'center',
        marginBottom: 8, // Reduced margin to fit helper text
    },
    // NEW: Helper text style
    helperText: {
        fontSize: 13,
        color: ACCENT_SILVER, // Use silver for a muted, premium look
        textAlign: 'center',
        marginBottom: 15,
        paddingHorizontal: 10, 
        lineHeight: 18,
    },
    // END NEW
    cardRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: 10,
        borderTopWidth: 1,
        borderTopColor: 'rgba(255, 255, 255, 0.2)',
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255, 255, 255, 0.2)',
        marginHorizontal: -20,
        paddingHorizontal: 20,
    },
    cardMetric: {
        alignItems: 'center',
        flex: 1, 
    },
    metricDivider: {
        width: 1,
        backgroundColor: 'rgba(255, 255, 255, 0.3)',
        marginHorizontal: 10,
    },
    metricLabel: {
        fontSize: 12,
        color: ACCENT_SILVER, // Silver accent for a "tech display" look
        fontWeight: '500',
    },
    metricValue: {
        fontSize: 18,
        fontWeight: '800',
        color: SURFACE_WHITE,
        marginTop: 4,
    },
    // New styles for the premium integrated status row
    cardStatusRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 15,
        paddingHorizontal: 5,
    },
    cardStatusLabel: {
        fontSize: 14,
        color: ACCENT_SILVER,
        fontWeight: '600',
    },
    cardStatusValue: {
        fontSize: 16,
        fontWeight: '800',
    }
});


// --- FUTURISTIC MODERN UI STYLES ---

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: BACKGROUND_LIGHT, },
    loading: { flex: 1, justifyContent: 'center' },
    errorContainer: { flex: 1, padding: 20, justifyContent: 'center', alignItems: 'center', backgroundColor: BACKGROUND_LIGHT },
    errorTextHeader: { fontSize: 20, fontWeight: 'bold', color: ACCENT_RED, marginBottom: 10 },
    errorText: { fontSize: 16, color: TEXT_BODY, textAlign: 'center' },
    errorTextSmall: { fontSize: 14, color: TEXT_MUTED_GREY, marginTop: 5 },
    errorGoBackButton: {
        marginTop: 20,
        paddingHorizontal: 20,
        paddingVertical: 10,
        backgroundColor: THEME_PRIMARY,
        borderRadius: 8,
    },
    errorGoBackText: {
        color: SURFACE_WHITE,
        fontWeight: '600',
    },

    // --- Header Styles (Fixed, High Contrast) ---
    screenHeader: { 
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: HEADER_HEIGHT_FLAT, 
        backgroundColor: THEME_PRIMARY,
        paddingTop: STATUS_BAR_HEIGHT,
        paddingHorizontal: 20,
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 10, 
    },
    backButton: {
        position: 'absolute',
        top: STATUS_BAR_HEIGHT + 15, 
        left: 20,
        padding: 5,
        zIndex: 11,
    },
    screenHeaderText: {
        fontSize: 20, 
        fontWeight: '900', // Extra bold for modern look
        textAlign: 'center',
        color: SURFACE_WHITE,
        marginTop: 5,
    },
    loanIdText: {
        fontSize: 14, 
        textAlign: 'center',
        color: ACCENT_SILVER, // Silver accent for futuristic feel
        fontWeight: '500',
        marginTop: 4,
    },

    // --- Tab Bar Styles (Clean and Crisp) ---
    tabBar: {
        flexDirection: 'row',
        backgroundColor: SURFACE_WHITE,
        borderBottomWidth: 1,
        borderBottomColor: BORDER_LIGHT,
        marginTop: HEADER_HEIGHT_FLAT, 
    },
    tabButton: {
        flex: 1,
        paddingVertical: 15,
        alignItems: 'center',
        borderBottomWidth: 3,
        borderBottomColor: 'transparent',
    },
    tabButtonActive: {
        borderBottomColor: THEME_PRIMARY,
    },
    tabButtonText: {
        fontSize: 14,
        fontWeight: '700', // Bolder tabs
        color: TEXT_BODY,
    },
    tabButtonTextActive: {
        color: THEME_PRIMARY,
    },
    content: { 
        flex: 1 
    },
    tabContent: { 
        padding: 20 
    },

    // --- Card/Wrapper Styles (Consistent Grouping) ---
    sectionContent: {
        backgroundColor: SURFACE_WHITE,
        borderRadius: 15, 
        overflow: 'hidden',
        shadowColor: SHADOW_COLOR,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.8,
        shadowRadius: 4,
        elevation: 2,
        marginBottom: 20,
    },
    standardCardWrapper: {
        paddingTop: 15,
        paddingHorizontal: 18,
    },
    sectionHeaderTitle: {
        fontSize: 15,
        fontWeight: '700',
        color: TEXT_MUTED_GREY, 
        marginBottom: 10,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    itemSeparator: {
        height: 1,
        backgroundColor: BORDER_LIGHT,
        marginRight: 0,
    },

    // --- Detail Rows ---
    detailRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: 12, // Increased padding
        borderBottomWidth: 1,
        borderBottomColor: BORDER_LIGHT,
    },
    detailLabel: { 
        fontSize: 15, // Slightly larger font
        color: TEXT_BODY,
        fontWeight: '500',
    },
    detailValue: { 
        fontSize: 15, 
        fontWeight: '800', // Bolder value
        color: TEXT_HEADER,
    },
    lastDetailRow: {
        height: 10, 
    },
    
    divider: {
        height: 1,
        backgroundColor: 'rgba(255, 255, 255, 0.2)',
        marginVertical: 10,
    },

    // --- FUTURISTIC Performance Card Specific Styles ---
    performanceCard: {
        backgroundColor: THEME_PRIMARY,
        borderRadius: 15,
        padding: 20,
        marginBottom: 25,
        // Using stronger shadow on the primary card for emphasis
        shadowColor: 'rgba(30, 58, 138, 0.5)',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 1,
        shadowRadius: 10,
        elevation: 10,
    },
    
    // --- Repayment List & Document Sections ---
    repaymentSection: {
        marginBottom: 25, 
    },
    documentSection: {
        marginBottom: 25, 
    },
    // Side Color Bar
    loanColorBar: {
        position: 'absolute',
        left: 0,
        top: 0,
        bottom: 0,
        width: 6, 
    },
    // Repayment List Item Style
    repaymentRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 14,
        paddingLeft: 25, 
        paddingRight: 18,
        position: 'relative', 
    },
    repaymentInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 2,
    },
    repaymentInstallmentText: {
        fontSize: 15,
        fontWeight: '700', // Bolder
        color: TEXT_HEADER,
    },
    repaymentStatusText: {
        fontSize: 12,
        fontWeight: '600',
        marginTop: 2,
    },
    repaymentAmountContainer: {
        flex: 1,
        alignItems: 'flex-end',
    },
    repaymentAmountText: {
        fontSize: 15,
        fontWeight: '900', // Extra bold
        color: TEXT_HEADER,
    },
    emptyText: {
        textAlign: 'center',
        color: TEXT_BODY,
        fontStyle: 'italic',
        paddingVertical: 15,
    },

    // Document Link Style
    documentLink: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 14,
        paddingHorizontal: 18,
    },
    documentText: {
        color: THEME_PRIMARY, 
        fontWeight: '600',
        marginLeft: 5,
    },
});

export default InvestmentDetailScreen;