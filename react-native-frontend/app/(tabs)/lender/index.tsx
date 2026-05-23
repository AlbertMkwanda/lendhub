// File: (tabs)/index.tsx - Consolidated Lender Dashboard

import React, { useEffect, useState } from "react";
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    Dimensions,
    Platform,
    ActivityIndicator,
    Image, // <--- ADDED: Image import
} from "react-native";
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router'; 
import { fetchHomeData } from '../../../services/api'; 
import { useAccount } from '../../../hooks/useAccount'; // Assuming useAccount is used
import WithdrawalModal from '../../../components/WithdrawalModal'; 

// --- IMAGE IMPORT ---
const P2PLendhubLogo = require('../../../assets/images/logo-icon.png'); // <--- ADDED: Logo reference

// --- PREMIUM ELEGANT THEME CONSTANTS ---
const { width } = Dimensions.get('window');
const STATUS_BAR_HEIGHT = Platform.OS === 'ios' ? 44 : 24; 
const HEADER_HEIGHT_FLAT = STATUS_BAR_HEIGHT + 65; 

const THEME_PRIMARY = '#1E3A8A';        // Deep Navy Blue
const ACCENT_GREEN = '#4CAF50';         // Success
const ACCENT_RED = '#F44336';           // Error/Default
const ACCENT_AMBER = '#FFC107';         // Warning/Late
const TEXT_HEADER = '#1F2937';          // Dark Grey for Titles
const TEXT_BODY = '#4B5563';            // Medium Grey for Subtitles/Body
const TEXT_MUTED = '#9CA3AF';           // Light Muted Grey
const BACKGROUND_LIGHT = '#F9FAFB';     // Screen Background
const SURFACE_WHITE = '#FFFFFF';        // Card Background
const BORDER_LIGHT = '#E5E7EB';         // Light Border/Separator
const SHADOW_COLOR = 'rgba(0, 0, 0, 0.3)'; 

// --- TYPE DEFINITIONS ---
interface LoanPortfolioItem {
    investment_id: number;
    loan_id: number;
    title: string;
    amount_invested: string;
    investment_status: 'Active' | 'Late' | 'In Default' | 'Repaid' | string;
    loan_apr: string;
    next_payment_due: string | null;
    expected_repayment_amount: string;
}

interface ActivityItem {
    date: string | null;
    description: string;
    type: string;
    amount: string;
    icon: string;
    iconColor: string;
}

interface OpportunityItem {
    id: number;
    title: string;
    subtitle: string;
    icon: string;
    color: string;
    risk_rating: string;
}

interface SummaryData {
    total_invested: string;
    total_returns: string;
    total_interest_earned: string;
    total_principal_returned: string; 
    current_portfolio_value: string;
    current_roi: string;
    withdrawable_balance: string; 
}

interface User {
    id: number;
    name: string;
    profile_type: 'lender' | 'borrower' | string; 
}

interface DashboardData {
    user: User;
    summary: SummaryData;
    opportunities: OpportunityItem[]; 
    recentActivities: ActivityItem[]; 
    loanPortfolio: LoanPortfolioItem[];
}

// --- UTILITIES ---
const formatCompactCurrency = (amountString: string | undefined): string => {
    console.log(amountString);
    if (!amountString) return 'MK 0';
    const cleaned = Number(String(amountString).replace(/[^0-9.]/g, '')) || 0; 
    if (cleaned >= 1000000000)return `MK ${(cleaned / 1000000000).toFixed(2)}B`;
    if (cleaned >= 1000000) return `MK ${(cleaned / 1000000).toFixed(2)}M`;
    return `MK ${cleaned.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const formatCurrency = (amountString: string | undefined): string => {
    if (!amountString) return 'MK 0.00';
    const cleaned = String(amountString).replace(/[^0-9.]/g, '');
    const n = Number(cleaned) || 0;
    return `MK ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const parseRoi = (roiString: string): number => parseFloat(roiString) || 0;
const getROIColor = (roi: number): string => (roi < 0 ? ACCENT_RED : roi > 0 ? ACCENT_GREEN : THEME_PRIMARY);
const parseNumber = (s?: string) => {
    if (!s) return 0;
    const cleaned = String(s).replace(/[^0-9.-]+/g, '');
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
};    
// --- BASE COMPONENTS ---

const ItemSeparator: React.FC<{ leftMargin?: number }> = ({ leftMargin = 55 }) => (
    <View style={[styles.itemSeparator, { marginLeft: leftMargin }]} />
);

const SectionWrapper: React.FC<{ children: React.ReactNode; style?: object }> = ({ children, style }) => (
    <View style={[styles.sectionContent, style]}>
        {children}
    </View>
);

const BaseCard: React.FC<{children: React.ReactNode; onPress?: () => void; style?: object; }> = ({ children, onPress, style }) => {
    const Wrapper = onPress ? TouchableOpacity : View;
    return (
        <Wrapper style={[styles.baseCard, style]} onPress={onPress} activeOpacity={onPress ? 0.8 : 1}>
            {children}
        </Wrapper>
    );
};

const IconContainer: React.FC<{iconName: string; color: string;}> = ({ iconName, color }) => (
    <View style={[styles.baseIconContainer, { backgroundColor: color + '15' }]}>
        <Feather name={iconName as any} size={20} color={color} />
    </View>
);

// Summary Panel
const SummaryPanel: React.FC<{ summary: SummaryData; style?: object; }> = ({ summary, style }) => {
    const roi = parseRoi(summary.current_roi);
    const roiColor = getROIColor(roi);
    const isPositive = roi >= 0;

    return (
        <BaseCard style={[summaryStyles.summaryCard, style]}> 
            <Text style={summaryStyles.mainLabel}>Current Portfolio Value</Text>
            <Text style={summaryStyles.mainValue}>{formatCompactCurrency(summary.current_portfolio_value)}</Text>
            
            <View style={summaryStyles.divider} />
            
            <View style={summaryStyles.row}>
                <View style={summaryStyles.col}>
                    <Text style={summaryStyles.smallLabel}>Total Invested</Text>
                    <Text style={summaryStyles.detailValue}>{formatCompactCurrency(summary.total_invested)}</Text> 
                </View>
                <View style={summaryStyles.col}>
                    <Text style={summaryStyles.smallLabel}>Total Returns</Text>
                    <Text style={[summaryStyles.detailValue, { color: ACCENT_GREEN }]}>{formatCompactCurrency(summary.total_returns)}</Text>
                </View>
            </View>

            <View style={summaryStyles.row}>
                <View style={summaryStyles.col}>
                    <Text style={summaryStyles.smallLabel}>Interest Earned</Text>
                    <Text style={[summaryStyles.detailValue, { color: roiColor }]}>{formatCompactCurrency(summary.total_interest_earned)}</Text>
                </View>
                <View style={summaryStyles.col}>
                    <View style={summaryStyles.roiContainer}>
                        <MaterialIcons name={isPositive ? 'trending-up' : 'trending-down'} size={18} color={roiColor} />
                        <Text style={[summaryStyles.roiText, { color: roiColor }]}>{isPositive ? '+' : ''}{summary.current_roi}% ROI</Text>
                    </View>
                </View>
            </View>
        </BaseCard>
    );
};

// Loan list 
const LoanList: React.FC<{ loans: LoanPortfolioItem[] }> = ({ loans }) => {
    const STATUS_COLORS: { [key: string]: string } = {
        'Active': ACCENT_GREEN,
        'Late': ACCENT_AMBER,
        'In Default': ACCENT_RED,
        'Repaid': THEME_PRIMARY,
    };
    const safeLoans = loans || [];
    const router = useRouter();
    
    const navigateToInvestment = (loanId: number) => {
        router.push(`/investment/${loanId}`);
    };

    return (
        <View style={styles.listSectionWrapper}>
            <Text style={styles.sectionHeader}>Your Active Investment Assets</Text>
            {safeLoans.length === 0 ? (
                <Text style={styles.noDataText}>You have no active investments in your portfolio.</Text>
            ) : (
                <SectionWrapper>
                    {safeLoans.map((loan, index) => (
                        <View key={loan.investment_id}>
                            <TouchableOpacity onPress={() => navigateToInvestment(loan.investment_id)} style={styles.loanCardItem} activeOpacity={0.8}>
                                <View style={styles.loanIconContainer}>
                                    <IconContainer iconName="dollar-sign" color={THEME_PRIMARY} /> 
                                </View>

                                <View style={styles.loanTextContainer}>
                                    <Text style={styles.loanTitle} numberOfLines={1}>{loan.title}</Text>
                                    <Text style={styles.loanSubtitle}>APR: {loan.loan_apr} | Invested: {formatCompactCurrency(loan.amount_invested)}</Text>
                                    <Text style={styles.loanDueDate}>Next Due: {loan.next_payment_due ?? 'N/A'}</Text>
                                </View>

                                <View style={styles.loanStatusContainer}>
                                    <Text style={styles.loanPrincipal}>{formatCurrency(loan.expected_repayment_amount)}</Text>
                                    <View style={[
                                        styles.loanStatusPill,
                                        { backgroundColor: STATUS_COLORS[loan.investment_status] || THEME_PRIMARY }
                                    ]}>
                                        <Text style={styles.loanStatusText}>
                                            {loan.investment_status.toUpperCase()}
                                        </Text>
                                    </View>
                                </View>
                            </TouchableOpacity>
                            {index < safeLoans.length - 1 && <ItemSeparator leftMargin={55} />}
                        </View>
                    ))}
                </SectionWrapper>
            )}
        </View>
    );
};

// Recent activities list
const RecentActivities: React.FC<{ activities: ActivityItem[]; onViewAll: () => void }> = ({ activities, onViewAll }) => {
    const safe = activities || [];
    const displayedActivities = safe.slice(0, 3);

    return (
        <View style={styles.listSectionWrapper}>
            <Text style={styles.sectionHeader}>Transaction History</Text>
            <SectionWrapper>
                {displayedActivities.length === 0 ? (
                    <Text style={[styles.noDataText, { marginHorizontal: 0, marginTop: 15 }]}>No recent activities to show.</Text>
                ) : (
                    displayedActivities.map((a, i) => (
                        <View key={i}>
                            <View style={styles.activityCardItem}>
                                <IconContainer iconName={a.icon || 'activity'} color={a.iconColor || THEME_PRIMARY} />
                                <View style={styles.activityTextContent}>
                                    <Text style={styles.activityDescription} numberOfLines={2} ellipsizeMode="tail">
                                        {a.description}
                                    </Text>
                                    <Text style={styles.activityDate}>{a.date ?? '—'}</Text>
                                </View>
                                <Text style={[
                                    styles.activityAmount, 
                                    { color: a.type === 'Return' ? ACCENT_GREEN : TEXT_HEADER }
                                ]}>
                                    {a.type === 'Return' ? '+' : ''}{formatCurrency(a.amount)}
                                </Text>
                            </View>
                            {i < displayedActivities.length - 1 && <ItemSeparator leftMargin={55} />}
                        </View>
                    ))
                )}
            </SectionWrapper>
            {safe.length > displayedActivities.length && (
                <TouchableOpacity onPress={onViewAll} style={styles.viewAllButton}>
                    <Text style={styles.viewAllText}>View All Activities ({safe.length}) <MaterialIcons name="chevron-right" size={18} color={THEME_PRIMARY} /></Text>
                </TouchableOpacity>
            )}
        </View>
    );
};


// MAIN COMPONENT
export default function TabOneScreen() {
    const [data, setData] = useState<DashboardData | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const router = useRouter();
    const [activeTab, setActiveTab] = useState<'overview' | 'investments'>('overview');
    const { updateBalance } = useAccount(); 
    const [withdrawalModalVisible, setWithdrawalModalVisible] = React.useState(false);
    
    useEffect(() => {
        const loadDashboard = async () => {
            try {
                const response = await fetchHomeData();
                const profileType = response.data.user.profile_type;
                
                // Only proceed if it is a lender (as requested by removing borrower section)
                if (profileType !== 'lender') {
                    setError(`Access Denied: Logged in as ${profileType}. This dashboard is for Lenders only.`);
                } else {
                    setData(response.data); 
                }
            } catch (err) {
                console.error("Dashboard API Error:", err);
                setError("Failed to load dashboard. Please check API status or authentication.");
            } finally {
                setIsLoading(false);
            }
        };

        loadDashboard();
    }, []);
    
     const handleWithdrawalSuccess = (newBalance: number) => {
        const balanceValue = parseFloat(String(newBalance).replace(/[^0-9.]/g, '')) || 0;        
        updateBalance(balanceValue);

        setData(prevData => {
            if (!prevData) return null;
            // The local state expects a string formatted like the API response (e.g., '123.45')
            const newBalanceString = balanceValue.toFixed(2); 

            return {
                ...prevData,
                summary: {
                    ...prevData.summary,
                    withdrawable_balance: newBalanceString, 
                }
            };
        });
    };

    // Update account balance hook when data changes
    useEffect(() => {
        if (data?.summary?.withdrawable_balance) {
            const balanceValue = parseFloat(String(data.summary.withdrawable_balance).replace(/[^0-9.]/g, '')) || 0;
            updateBalance(balanceValue);
        }
    }, [data?.summary?.withdrawable_balance, updateBalance]);

    // 1. LOADING STATE
    if (isLoading) {
        return (
            <View style={styles.center}>
                <ActivityIndicator size="large" color="#3F51B5" />
                <Text style={{ marginTop: 10 }}>Loading Dashboard...</Text>
            </View>
        );
    }

    // 2. ERROR/ACCESS DENIED STATE
    if (error || !data) {
        return (
            <View style={styles.center}>
                <Text style={styles.errorText}>{error || 'Error: Dashboard data is missing.'}</Text>
            </View>
        );
    }
    
    // Data is loaded and confirmed to be a Lender
    const summary = data.summary;
    const loanPortfolio = data.loanPortfolio || [];
    const recentActivities = data.recentActivities || [];
    const opportunities = data.opportunities || [];
    const user = data.user;
    
    const withdrawable_balance = summary?.withdrawable_balance || '0.00'; 
    const scrollViewPaddingTop = HEADER_HEIGHT_FLAT;
    
    const navigateToWithdrawal = () => {
        const rawAmount = String(withdrawable_balance).replace(/[^0-9.]/g, ''); 
        router.push({
            pathname: '/payments',
            params: { maxAmount: rawAmount }, 
        });
    };
    
    const navigateToAllActivities = () => router.push('/activities');
    const navigateToAllOpportunities = () => router.push('/market'); 
    const handleMenuPress = () => router.push('/settings'); 

    // 3. MAIN RENDER
    return (
        <View style={styles.mainContainer}>
            <View style={[styles.fixedHeader, { height: HEADER_HEIGHT_FLAT }]}>
                <View style={styles.headerContentWrapper}> 
                    {/* Left side: Logo */}
                    <View style={styles.headerLogoContainer}>
                        <Image
                            source={P2PLendhubLogo} 
                            style={styles.headerLogo}
                            resizeMode="contain"
                        />
                    </View>

                    {/* Right side: Greeting and Menu/Settings Icon */}
                    <View style={styles.headerRightGroup}>
                        <Text style={styles.greetingText}>Hello, {user?.name?.split(' ')[0] || 'Lender'}!</Text>
                    </View>
                </View>
            </View>

            {/* SCROLLABLE CONTENT AREA */}
            <ScrollView 
                contentContainerStyle={[styles.contentContainer, { paddingTop: scrollViewPaddingTop }]}
                showsVerticalScrollIndicator={false}
            >
                <SummaryPanel 
                    summary={summary} 
                    style={{ marginTop: 20 }} 
                />
                
                {/* SEGMENTED CONTROL */}
                <View style={styles.segmentedControlWrapper}>
                    <View style={styles.segmentedControl}>
                        <TouchableOpacity
                            style={[styles.segmentButton, activeTab === 'overview' && styles.segmentButtonActive]}
                            onPress={() => setActiveTab('overview')}
                        >
                            <Text style={[styles.segmentButtonText, activeTab === 'overview' && styles.segmentButtonTextActive]}>Overview</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.segmentButton, activeTab === 'investments' && styles.segmentButtonActive]}
                            onPress={() => setActiveTab('investments')}
                        >
                            <Text style={[styles.segmentButtonText, activeTab === 'investments' && styles.segmentButtonTextActive]}>My Investments</Text>
                        </TouchableOpacity>
                    </View>
                </View>

                {activeTab === 'investments' ? (
                    <LoanList loans={loanPortfolio} />
                ) : (
                    <>
                        {/* Wallet Section */}
                        <View style={styles.listSectionWrapper}>
                            <Text style={styles.sectionHeader}>Wallet</Text>
                            <BaseCard style={styles.portfolioSnapshotCard}>
                                <View style={styles.availableWalletContainer}>
                                    <Text style={styles.availableWalletLabel}>Available Wallet Balance</Text>
                                    <Text style={styles.availableWalletValue}>{formatCompactCurrency(withdrawable_balance)}</Text>
                                </View>
                                
                                {/* WITHDRAWAL BUTTON */}
                                <TouchableOpacity style={styles.withdrawalButton} onPress={() => setWithdrawalModalVisible(true)} >
                                    <Feather name="send" size={16} color={SURFACE_WHITE} />
                                    <Text style={styles.withdrawalButtonText}> Withdraw</Text>
                                </TouchableOpacity>
                            </BaseCard>
                        </View>

                        <RecentActivities activities={recentActivities} onViewAll={navigateToAllActivities} />
                        
                        
                    </>
                )}

                <View style={{ height: 40 }} />
                {/* WITHDRAWAL MODAL COMPONENT */}
                    <WithdrawalModal
                        visible={withdrawalModalVisible}
                        availableBalance={parseNumber(withdrawable_balance)}
                        onClose={(didComplete) => {
                            setWithdrawalModalVisible(false);
                            if (didComplete) { /* optional success toast */ }
                        }}
                        onWithdrawalSuccess={handleWithdrawalSuccess}
                    />
            </ScrollView>
        </View>
    );
}

// --- STYLES ---
const summaryStyles = StyleSheet.create({
    summaryCard: {
        backgroundColor: SURFACE_WHITE,
        borderRadius: 15,
        padding: 20,
        marginHorizontal: 20, 
    },
    mainLabel: { fontSize: 13, color: TEXT_BODY, marginBottom: 5, fontWeight: '500' },
    mainValue: { fontSize: 26, fontWeight: '900', color: TEXT_HEADER, marginBottom: 15 },
    divider: { height: 1, backgroundColor: BACKGROUND_LIGHT, marginVertical: 10 },
    row: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 10,
    },
    col: { flex: 1, paddingHorizontal: 5 },
    smallLabel: { fontSize: 12, color: TEXT_BODY, marginBottom: 4, fontWeight: '500' },
    detailValue: { fontSize: 15, fontWeight: '800', color: TEXT_HEADER },
    roiContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', marginTop: 5 },
    roiText: { marginLeft: 6, fontWeight: '700', fontSize: 14 },
});

const styles = StyleSheet.create({
    mainContainer: { 
        flex: 1, 
        backgroundColor: THEME_PRIMARY, 
    },
    contentContainer: {
        paddingBottom: 20,
        backgroundColor:BACKGROUND_LIGHT,
        minHeight: '100%',
    },

    // --- FIXED HEADER STYLES (FLAT) ---
    fixedHeader: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: HEADER_HEIGHT_FLAT, 
        backgroundColor: THEME_PRIMARY, 
        zIndex: 10, 
    },
    headerContentWrapper: { 
        position: 'absolute',
        top: STATUS_BAR_HEIGHT,
        left: 0,
        right: 0,
        flexDirection: 'row',
        justifyContent: 'space-between', 
        alignItems: 'center',
        paddingHorizontal: 25, 
        paddingVertical: 18, 
        zIndex: 11, 
    },
    greetingText: {
        fontSize: 14,
        color: 'rgba(255, 255, 255, 0.8)',
        fontWeight: '500',
    },
    // <--- ADDED LOGO STYLE --->
    headerLogo: {
        width: 160, 
        height: 30,
        marginTop: 4, 
    },
    // <--- REMOVED headerTitleContainer and headerTitle as they are replaced by headerLogo --->
    
    headerIconRight: { 
        padding: 5,
    },
    
    // --- MAIN CONTENT STYLES ---
    listSectionWrapper: {
        paddingTop: 25, 
        marginTop:-10,
    },
    sectionHeader: { 
        fontSize: 15, 
        fontWeight: '700',
        color: TEXT_MUTED, 
        marginBottom: 10, 
        marginLeft: 25, 
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    errorText: {
        color: ACCENT_RED,
        fontSize: 16,
    },
    noDataText: { 
        textAlign: 'center', 
        color: TEXT_BODY, 
        marginTop: 10, 
        marginBottom: 15, 
        fontSize: 14 
    },
    
    sectionContent: {
        backgroundColor: SURFACE_WHITE,
        borderRadius: 15, 
        overflow: 'hidden',
        marginHorizontal: 20, 
        shadowColor: SHADOW_COLOR,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.8,
        shadowRadius: 6,
        elevation: 4,
    },
    headerLogoContainer: { 
        flexDirection: 'row',
        alignItems: 'center',
    },
    headerRightGroup: {
        flexDirection: 'row',
        alignItems: 'center',
         marginTop:-5,
    },
    baseCard: { 
        backgroundColor: SURFACE_WHITE, 
        borderRadius: 15, 
        padding: 18, 
        marginHorizontal: 20,
        shadowColor: SHADOW_COLOR,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.8,
        shadowRadius: 6,
        elevation: 4,
    },

    itemSeparator: {
        height: 1,
        backgroundColor: BORDER_LIGHT,
        marginRight: 0,
    },

    baseIconContainer: { 
        width: 36, 
        height: 36, 
        borderRadius: 18, 
        justifyContent: 'center', 
        alignItems: 'center', 
        marginRight: 15 
    },

    // Segmented Control Styles 
    segmentedControlWrapper: {
        marginTop: 15, 
        marginBottom: 0,
        marginHorizontal: 20,
    },
    segmentedControl: { 
        flexDirection: 'row', 
        backgroundColor: BACKGROUND_LIGHT, 
        borderRadius: 12, 
        padding: 4,
        borderWidth: 1,
        borderColor: BORDER_LIGHT,
    },
    segmentButton: { 
        flex: 1, 
        paddingVertical: 10, 
        borderRadius: 10, 
        alignItems: 'center', 
        justifyContent: 'center' 
    },
    segmentButtonActive: { 
        backgroundColor: THEME_PRIMARY, 
        elevation: 0, 
    },
    segmentButtonText: { 
        fontSize: 15, 
        fontWeight: '600', 
        color: TEXT_BODY 
    },
    segmentButtonTextActive: { 
        color: SURFACE_WHITE 
    },
    
    // Portfolio Snapshot Styles (Wallet)
    portfolioSnapshotCard: {
        flexDirection: 'row', 
        justifyContent: 'space-between', 
        alignItems: 'center',
        paddingVertical: 18,
    },
    availableWalletContainer: {
        flexShrink: 1,
    },
    availableWalletLabel: { 
        color: TEXT_BODY, 
        fontSize: 13,
    },
    availableWalletValue: { 
        fontSize: 20, 
        fontWeight: '800', 
        color: THEME_PRIMARY,
        marginTop: 2,
    },
    withdrawalButton: {
        minWidth: 120, 
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 10,
        backgroundColor: THEME_PRIMARY,
        borderRadius: 10,
        elevation: 3,
    },
    withdrawalButtonText: { 
        color: SURFACE_WHITE, 
        fontSize: 14, 
        fontWeight: '700', 
        marginLeft: 5,
    },
    
    // List Item Styles (Loan Card)
    loanCardItem: { 
        flexDirection: 'row', 
        alignItems: 'center', 
        justifyContent: 'space-between', 
        paddingVertical: 14, 
        paddingHorizontal: 18, 
    },
    loanIconContainer: {
        alignSelf: 'center',
    },
    loanTextContainer: { 
        flex: 2, 
        justifyContent: 'center', 
        paddingRight: 10 
    },
    loanTitle: { 
        fontSize: 16, 
        fontWeight: '700', 
        color: TEXT_HEADER 
    },
    loanSubtitle: { 
        fontSize: 12, 
        color: TEXT_BODY, 
        marginTop: 2 
    },
    loanDueDate: { 
        fontSize: 12, 
        color: THEME_PRIMARY, 
        marginTop: 2, 
        fontWeight: '600'
    },
    loanStatusContainer: { 
        alignItems: 'flex-end', 
        marginLeft: 5, 
        flex: 1 
    },
    loanPrincipal: { 
        fontSize: 16, 
        fontWeight: '800', 
        color: TEXT_HEADER,
        marginBottom: 5,
    },
    loanStatusPill: {
        paddingHorizontal: 8, 
        paddingVertical: 4, 
        borderRadius: 15, 
    },
    loanStatusText: { 
        fontSize: 10, 
        fontWeight: '700', 
        color: SURFACE_WHITE,
        textTransform: 'uppercase',
    },
    
    // Activity Card Item
    activityCardItem: {
        flexDirection: 'row', 
        alignItems: 'center', 
        justifyContent: 'space-between',
        paddingVertical: 14,
        paddingHorizontal: 18,
    },
    activityTextContent: {
        flex: 1, 
        flexShrink: 1, 
        justifyContent: 'center', 
        paddingRight: 10,
    },
    activityDescription: { 
        fontWeight: '600', 
        color: TEXT_HEADER 
    },
    activityDate: { 
        color: TEXT_BODY, 
        fontSize: 12, 
        marginTop: 2 
    },
    activityAmount: { 
        fontWeight: '800', 
        fontSize: 15,
    },

    // Opportunities Card Item
    opportunityCardItem: {
        flexDirection: 'row', 
        alignItems: 'center', 
        justifyContent: 'space-between', 
        paddingVertical: 14,
        paddingHorizontal: 18,
    },
    opportunityTextContent: {
        flex: 1, 
        marginLeft: 10 
    },
    opportunityTitle: { 
        fontWeight: '700', 
        color: TEXT_HEADER 
    },
    opportunitySubtitle: { 
        color: TEXT_BODY, 
        fontSize: 12 
    },
    opportunityRiskBadge: {
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 20,
        marginLeft: 10,
    },
    opportunityRiskText: {
        fontWeight: '700',
        fontSize: 12,
        color: SURFACE_WHITE,
    },

    // View All Button
    viewAllButton: {
        paddingVertical: 10,
        alignItems: 'center',
        marginTop: 5,
        marginBottom: 10,
        marginHorizontal: 20,
        flexDirection: 'row',
        justifyContent: 'center',
    },
    viewAllText: {
        color: THEME_PRIMARY,
        fontSize: 14,
        fontWeight: '600',
    },
    
    center: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: BACKGROUND_LIGHT,
    },
});