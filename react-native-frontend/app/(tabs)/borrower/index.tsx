// File: (tabs)/index.tsx (Now includes all Borrower Dashboard logic)

import React, { useEffect, useState, useCallback } from 'react'; 
import { 
    View, 
    Text, 
    StyleSheet, 
    ScrollView, 
    TouchableOpacity, 
    Dimensions,
    StatusBar, 
    Image, // <--- ADDED: For logo display
    ActivityIndicator, 
} from 'react-native';

// External Icon and Utility Imports
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { Feather } from '@expo/vector-icons';
import Toast from 'react-native-toast-message'; 
import { useRouter } from 'expo-router'; 

// API, Hook, and Modal Imports (Paths adjusted from original 'components/borrower/index.tsx' location)
import { fetchHomeData } from '../../../services/api'; // Original indexb.tsx path
import LenderDashboard from '../../../components/lender/index'; // Original indexb.tsx path
import ConsolidatedPaymentModal from '../../../components/ConsolidatedPaymentModal'; // Adjusted path
import WithdrawalModal from '../../../components/WithdrawalModal'; // Adjusted path
import {useAccount} from '../../../hooks/useAccount'; // Adjusted path
import { makeConsolidatedPayment, openCheckoutUrl } from '../../../services/payments'; // Adjusted path

// --- IMAGE IMPORT ---
// NOTE: Assuming the logo file is now accessible relative to this file's location.
const P2PLendhubLogo = require('../../../assets/images/logo-icon.png'); 


// --- CONSTANTS & TYPES (Combined from both files) ---
const { width } = Dimensions.get('window');

// REFINED ELEGANT THEME CONSTANTS 
const THEME_PRIMARY_DARK = '#1E3A8A'; // Deep Navy (New Header/Primary Color)
const BACKGROUND_LIGHT = '#F4F7FB'; // Very Light Gray/Blue for Background
const SURFACE_WHITE = '#FFFFFF'; // Card/Surface Background
const TEXT_DARK = '#1F2937'; // Almost Black for Headings
const TEXT_MUTED = '#6B7280'; // Medium Gray for Muted text
const ACCENT_AMBER = '#FFC107'; // Warning/Late

// Types for Borrower-specific data
interface BorrowerLoanItem {
    id: number;
    title: string;
    current_balance?: string;
    next_repayment_amount?: string;
    next_repayment_date?: string;
    status?: 'Current' | 'Late' | 'Paid Off' | string;
}

interface BorrowerActivityItem {
    id: number;
    description: string;
    type: string;
    amount: string;
    date: string;
    icon: string;
    iconColor: string;
}
interface User{
    id:number;
    name:string;
    profile_type: 'lender' | 'borrower';
}

// Combined Dashboard Data Structure
interface DashboardData {
    user: User;
    summary: {
        total_loan_balance: string;
        withdrawable_balance: string; 
        balance_change_percentage: number;
        balance_change_direction: 'up' | 'down' | 'neutral';
    };
    opportunities: any[]; 
    recentActivities?: BorrowerActivityItem[]; // Used for Borrower repaymentHistory
    loanPortfolio?: BorrowerLoanItem[]; // Used for both
}


// --- UTILITIES (Unchanged) ---
const formatCurrency = (amountString: string | undefined): string => {
    if (!amountString) return 'MK 0.00';
    const cleaned = String(amountString).replace(/[^0-9.]/g, '');
    const n = Number(cleaned) || 0;
    return `MK ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};
const formatCompactCurrency = (amountString: string | undefined): string => {
    if (!amountString) return 'MK 0';
    const cleaned = Number(String(amountString).replace(/[^0-9.]/g, '')) || 0; 
    
    if (cleaned >= 1000000000) return `MK ${(cleaned / 1000000000).toFixed(2)}B`;
    if (cleaned >= 1000000) return `MK ${(cleaned / 1000000).toFixed(2)}M`;
    
    return `MK ${cleaned.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const parseNumber = (s?: string) => {
    if (!s) return 0;
    const cleaned = String(s).replace(/[^0-9.-]+/g, '');
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
};

const getBalanceChangeColor = (direction: 'up' | 'down' | 'neutral') => {
    if (direction === 'down') return THEME_PRIMARY_DARK; // Downward arrow is good for debt
    if (direction === 'up') return TEXT_DARK;    // Upward arrow is bad for debt
    return TEXT_MUTED;
};

const getBalanceChangeIcon = (direction: 'up' | 'down' | 'neutral') => {
    if (direction === 'down') return 'arrow-downward';
    if (direction === 'up') return 'arrow-upward';
    return 'remove';
};

// BASE CARD COMPONENT 
const BaseCard: React.FC<{children: React.ReactNode; onPress?: () => void; style?: object; }> = ({ children, onPress, style }) => {
    const Wrapper = onPress ? TouchableOpacity : View;
    return (
        <Wrapper style={[styleBase.baseCard, style]} onPress={onPress} activeOpacity={onPress ? 0.8 : 1}>
            {children}
        </Wrapper>
    );
};


// ==========================================================
// MAIN DASHBOARD COMPONENT (Combining TabOneScreen and BorrowerDashboard)
// ==========================================================
export default function TabOneScreen() {
    const [data, setData] = useState<DashboardData | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    
    const router = useRouter(); 
    const { updateBalance } = useAccount(); 

    // --- STATE FOR BORROWER DASHBOARD ---
    const [activeTab, setActiveTab] = useState<'myLoans' | 'repaymentHistory'>('myLoans');
    const [modalVisible, setModalVisible] = useState(false);
    const [consolidationItems, setConsolidationItems] = useState<BorrowerLoanItem[]>([]);
    const [consolidationTotal, setConsolidationTotal] = useState<number>(0);
    const [withdrawalModalVisible, setWithdrawalModalVisible] = useState(false);

    const safeLoanPortfolio = data?.loanPortfolio || [];
    const safeRepaymentHistory = data?.recentActivities || [];
    const summary = data?.summary;
    const user = data?.user;

    // --- DATA FETCHING (from original indexb.tsx) ---
    useEffect(() => {
        const loadDashboard = async () => {
            try {
                const response = await fetchHomeData();
                setData(response.data); 
            } catch (err) {
                console.error("Dashboard API Error:", err);
                setError("Failed to load dashboard. Please check API status or authentication.");
            } finally {
                setIsLoading(false);
            }
        };

        loadDashboard();
    }, []);

    // Update balance hook when data is fetched/changes
    useEffect(() => {
        const withdrawable_balance = summary?.withdrawable_balance || '0.00'; 
        updateBalance(withdrawable_balance);
    }, [summary?.withdrawable_balance, updateBalance]);
    
    // --- BORROWER ACTION HANDLERS ---
    const handleMenuPress = useCallback(() => router.push('/settings'), [router]); 

    const openConsolidation = useCallback(() => {
        if (!safeLoanPortfolio || safeLoanPortfolio.length === 0) {
            Toast.show({ type: 'info', text1: 'No Payments Due', text2: 'No upcoming repayments to consolidate.' });
            return;
        }
        const items = safeLoanPortfolio.filter(
            (l) => l.next_repayment_amount && parseNumber(l.next_repayment_amount) > 0
        );
        if (items.length === 0) {
             Toast.show({ type: 'info', text1: 'No Payments Due', text2: 'No upcoming repayments to consolidate.' });
            return;
        }
        const total = items.reduce((s, it) => s + parseNumber(it.next_repayment_amount), 0);
        setConsolidationItems(items);
        setConsolidationTotal(total);
        setModalVisible(true);
    }, [safeLoanPortfolio]);

    const handlePaymentSuccess = useCallback(() => {
        Toast.show({ type: 'success', text1: 'Repayment Successful', text2: 'Your loans have been successfully repaid.' });
        setModalVisible(false);
        // Add logic to refresh data here
    }, []);
    
    const handleWithdrawalSuccess = useCallback((newBalance: number) => {
        updateBalance(String(newBalance)); 
    }, [updateBalance]);
    
    const availableBalanceNumber = parseNumber(summary?.withdrawable_balance); 


    // --- BORROWER RENDER FUNCTIONS ---
    const renderMyLoansTab = () => {
        if (!summary) return null;
        
        const LOAN_STATUS_COLORS: Record<string, string> = {
            Current: THEME_PRIMARY_DARK, 
            Late: ACCENT_AMBER,
            'Paid Off': THEME_PRIMARY_DARK,
        };

        return (
            <>
                {/* Withdrawable Balance Action Card */}
                <Text style={styleBase.sectionHeader}>Wallet & Actions</Text>
                <BaseCard style={styles.withdrawableCard}>
                    <View style={styles.withdrawableRow}>
                        <View>
                            <Text style={styles.withdrawableLabel}>Available for Withdrawal</Text>
                            <Text style={styles.withdrawableValue}>{formatCompactCurrency(summary.withdrawable_balance)}</Text>
                        </View>
                        
                        <TouchableOpacity 
                            style={[
                                styles.withdrawButton, 
                                parseNumber(summary.withdrawable_balance) <= 0 && styles.withdrawButtonDisabled
                            ]}
                            onPress={() => setWithdrawalModalVisible(true)} 
                            disabled={parseNumber(summary.withdrawable_balance) <= 0}
                        >
                            <Text style={styles.withdrawButtonText}>Withdraw</Text>
                            <MaterialIcons name="chevron-right" size={20} color={SURFACE_WHITE} />
                        </TouchableOpacity>
                    </View>
                </BaseCard>


                <Text style={styleBase.sectionHeader}>Your Active Loans</Text>
                {safeLoanPortfolio.length === 0 ? (
                    <Text style={styleBase.noDataText}>You have no active loans with us.</Text>
                ) : (
                    safeLoanPortfolio.map((loan) => (
                        <BaseCard key={loan.id} onPress={() => router.push(`/loan/${loan.id}`)} style={styles.loanCard}>
                            <View style={styles.loanTextContent}>
                                <Text style={styles.loanTitle}>{loan.title}</Text>
                                <Text style={styles.loanSubtitle}>
                                    Next Repayment: {loan.next_repayment_date || 'N/A'}
                                </Text>
                            </View>
                            <View style={styles.loanStatusContainer}>
                                <View style={[
                                    styles.loanStatusPill, 
                                    { backgroundColor: LOAN_STATUS_COLORS[loan.status || 'Current'] || THEME_PRIMARY_DARK }
                                ]}>
                                    <Text style={styles.loanStatusText}>
                                        {loan.status?.toUpperCase() || 'CURRENT'}
                                    </Text>
                                </View>
                                <Text style={styles.loanAmount}>
                                    {formatCurrency(loan.next_repayment_amount)}
                                </Text>
                            </View>
                        </BaseCard>
                    ))
                )}

                <Text style={styleBase.sectionHeader}>Consolidate Payments</Text>

                <TouchableOpacity 
                    style={styles.makePaymentButton} 
                    onPress={openConsolidation}
                >
                    <MaterialIcons name={'payment'} size={24} color={SURFACE_WHITE} />
                    <Text style={styles.makePaymentButtonText}>
                        Make a Consolidated Payment
                    </Text>
                </TouchableOpacity>

                <ConsolidatedPaymentModal
                    visible={modalVisible}
                    items={consolidationItems.map((i) => ({
                        id: i.id,
                        title: i.title,
                        amount: parseNumber(i.next_repayment_amount || '0'), 
                    }))}
                    totalAmount={consolidationTotal}
                    onClose={() => setModalVisible(false)}
                    onPaymentSuccess={handlePaymentSuccess} 
                />
            </>
        );
    };

    const renderRepaymentHistoryTab = () => {
        
        return (
            <View>
                <Text style={styleBase.sectionHeader}>Recent Repayment History</Text>
                {safeRepaymentHistory.length === 0 ? (
                    <Text style={styleBase.noDataText}>No recent repayment transactions found.</Text>
                ) : (
                    safeRepaymentHistory.map((activity) => (
                        <BaseCard key={activity.id} style={styles.activityCard}>
                            <View style={[
                                styles.activityIconContainer, 
                                { backgroundColor: activity.iconColor + '15' || `${THEME_PRIMARY_DARK}15` }, 
                            ]} >
                                <MaterialIcons 
                                    name={activity.icon as any} 
                                    size={20} 
                                    color={activity.iconColor || THEME_PRIMARY_DARK}
                                />
                            </View>
                            <View style={styles.activityDescriptionContainer}>
                                <Text style={styles.activityDescription} numberOfLines={1}>
                                    {activity.description}
                                </Text>
                                <Text style={styles.activityType}>
                                    {activity.type} - {activity.date}
                                </Text>
                            </View>
                            <Text style={[styles.activityAmount, { 
                                color: activity.type === 'Repayment' ? THEME_PRIMARY_DARK : TEXT_DARK 
                            }]}>
                                {activity.type === 'Repayment' ? '+' : '-'}
                                {formatCurrency(activity.amount)}
                            </Text>
                        </BaseCard>
                    ))
                )}
            </View>
        );
    };

    // --- MAIN RENDER LOGIC (from original indexb.tsx) ---
    if (isLoading) {
        return (
            <View style={styleBase.center}>
                <ActivityIndicator size="large" color="#3F51B5" />
                <Text style={{ marginTop: 10 }}>Loading Dashboard...</Text>
            </View>
        );
    }

    if (error) {
        return (
            <View style={styleBase.center}>
                <Text style={styleBase.errorText}>{error}</Text>
            </View>
        );
    }
    
    const profileType = user?.profile_type;
    
    // RENDER LENDER DASHBOARD
    if (profileType === 'lender') {
        // Assuming data structure matches LenderDashboard props
        return (
            <LenderDashboard 
                summary={data!.summary} 
                opportunities={data!.opportunities} 
                recentActivities={data!.recentActivities}
                loanPortfolio={data!.loanPortfolio}
            />
        );
    }

    // RENDER BORROWER DASHBOARD (Integrated Logic)
    if (profileType === 'borrower' && summary && user) {
        return (
            <View style={styleBase.mainContainer}>
                <StatusBar barStyle="light-content" backgroundColor={THEME_PRIMARY_DARK} />
                
                {/* 1. FIXED NAV BAR (Deep Navy) - Updated for Logo */}
                <View style={styles.headerBar}>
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
                            <Text style={styles.greetingText}>Hello, {user.name.split(' ')[0] || 'Borrower'}!</Text>
                        </View>
                    </View>
                </View>
                
                {/* 2. FIXED KEY METRIC BAR (White Background) */}
                <View style={styles.fixedMetricBar}>
                    <Text style={styles.metricLabel}>Total Loan Balance</Text>
                    <Text style={styles.metricValue}>{formatCompactCurrency(summary.total_loan_balance)}</Text>
                    
                    {/* Balance Change Row moved here to be a fixed metric */}
                    <View style={styles.balanceChangeRow}>
                        <View style={[
                            styles.balanceChangeContainer, 
                            { backgroundColor: getBalanceChangeColor(summary.balance_change_direction) + '20' }
                        ]}>
                            <MaterialIcons 
                                name={getBalanceChangeIcon(summary.balance_change_direction)} 
                                size={18} 
                                color={getBalanceChangeColor(summary.balance_change_direction)} 
                            />
                            <Text style={[
                                styles.balanceChangeText, 
                                { color: getBalanceChangeColor(summary.balance_change_direction) },
                            ]}
                            >
                                {summary.balance_change_percentage}% Last Month 
                            </Text>
                        </View>
                    </View>
                </View>


                <ScrollView 
                    style={styleBase.contentContainer}
                    contentContainerStyle={[styleBase.scrollViewContent, { paddingTop: 20 }]} 
                    showsVerticalScrollIndicator={false}
                >
                    
                    {/* SEGMENTED CONTROL */}
                    <View style={styles.segmentedControlWrapper}>
                        <View style={styleBase.segmentedControl}>
                            <TouchableOpacity
                                style={[styleBase.segmentButton, activeTab === 'myLoans' && styles.segmentButtonActive]}
                                onPress={() => setActiveTab('myLoans')}
                            >
                                <Text style={[styleBase.segmentButtonText, activeTab === 'myLoans' && styles.segmentButtonTextActive]}>My Loans</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styleBase.segmentButton, activeTab === 'repaymentHistory' && styles.segmentButtonActive]}
                                onPress={() => setActiveTab('repaymentHistory')}
                            >
                                <Text style={[styleBase.segmentButtonText, activeTab === 'repaymentHistory' && styles.segmentButtonTextActive]}>History</Text>
                            </TouchableOpacity>
                        </View>
                    </View>

                    {/* RENDER CONTENT BASED ON TAB */}
                    {activeTab === 'myLoans' ? renderMyLoansTab() : renderRepaymentHistoryTab()}
                    <View style={{ height: 30 }} />

                </ScrollView>
                
                {/* MODALS */}
                <WithdrawalModal
                    visible={withdrawalModalVisible}
                    availableBalance={availableBalanceNumber}
                    onClose={() => setWithdrawalModalVisible(false)}
                    onWithdrawalSuccess={handleWithdrawalSuccess}
                />
                {/* Note: ConsolidatedPaymentModal is rendered inside renderMyLoansTab */}

                <Toast />
            </View>
        );
    }

    // Fallback for an unknown profile type (also catches null summary/user)
    return (
        <View style={styleBase.center}>
            <Text style={styleBase.errorText}>Error: Unknown user profile type.</Text>
        </View>
    );
}

// --- STYLES (Combined and renamed for better organization) ---
const styleBase = StyleSheet.create({
    // Styles moved from original indexb.tsx
    center: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#f9f9f9',
    },
    errorText: {
        color: 'red',
        fontSize: 16,
    },
    // Styles moved from original index.tsx
    mainContainer: { flex: 1, backgroundColor: BACKGROUND_LIGHT },
    contentContainer: { flex: 1, position: 'relative' },
    scrollViewContent: { paddingHorizontal: 0, paddingBottom: 20 },
    sectionHeader: { 
        fontSize: 18, 
        fontWeight: '800',
        color: TEXT_DARK, 
        paddingHorizontal: 15, 
        marginTop: 15,
        marginBottom: 10 
    },
    noDataText: { 
        textAlign: 'center', 
        color: TEXT_MUTED,
        paddingVertical: 20, 
        fontSize: 14 
    },
    baseCard: {
        backgroundColor: SURFACE_WHITE,
        borderRadius: 12,
        marginHorizontal: 15,
        padding: 16,
        marginBottom: 10,
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 3,
    },
    segmentedControl: {
        flexDirection: 'row',
        backgroundColor: BACKGROUND_LIGHT,
        borderRadius: 10,
        padding: 4,
        borderWidth: 1,
        borderColor: '#E5E7EB',
    },
    segmentButton: {
        flex: 1,
        paddingVertical: 10,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center'
    },
    segmentButtonText: { fontSize: 15, fontWeight: '700', color: TEXT_MUTED },
    segmentButtonTextActive: { color: SURFACE_WHITE },
});

// Specific styles for Borrower content
const styles = StyleSheet.create({
    // --- 1. FIXED NAV BAR (Deep Navy) ---
    headerBar: {
        height: 80,
        backgroundColor: THEME_PRIMARY_DARK,
        elevation: 4, 
        zIndex: 10,
    },
    headerContentWrapper: { 
        flexDirection: 'row',
        justifyContent: 'space-between', 
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingTop: 30, 
        paddingBottom: 15,
        marginTop:15, 
    },
    headerLogo: {
        width: 150, 
        height: 30, 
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
    greetingText: {
        fontSize: 14,
        color: 'rgba(255, 255, 255, 0.8)',
        fontWeight: '500',
        marginRight: 10, 
    },
    headerIconRight: { 
        padding: 5,
    },

    // --- 2. FIXED KEY METRIC BAR (White Background) ---
    fixedMetricBar: {
        paddingHorizontal: 20,
        paddingVertical: 20,
        backgroundColor: SURFACE_WHITE, 
        borderBottomWidth: 1,
        borderBottomColor: '#EAEAEA',
        elevation: 2, 
        zIndex: 5, 
    },
    metricLabel: {
        fontSize: 13,
        color: TEXT_MUTED,
        fontWeight: '600',
        marginBottom: 2,
    },
    metricValue: {
        fontSize: 26, 
        fontWeight: '900',
        color: TEXT_DARK,
        letterSpacing: 0.5, 
    },
    balanceChangeRow: {
        flexDirection: 'row',
        justifyContent: 'flex-start',
        marginTop: 5,
    },
    balanceChangeContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 20,
        paddingHorizontal: 8,
        paddingVertical: 4,
    },
    balanceChangeText: {
        fontSize: 12,
        fontWeight: '600',
        marginLeft: 4,
    },
    
    // --- WITHDRAWABLE CARD ---
    withdrawableCard: {
        paddingVertical: 20,
    },
    withdrawableRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    withdrawableLabel: {
        fontSize: 14,
        color: TEXT_MUTED,
        fontWeight: '500',
    },
    withdrawableValue: {
        fontSize: 20,
        fontWeight: '700',
        color: THEME_PRIMARY_DARK,
        marginTop: 4,
    },
    withdrawButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: THEME_PRIMARY_DARK,
        borderRadius: 20,
        paddingVertical: 8,
        paddingHorizontal: 15,
        elevation: 1,
    },
    withdrawButtonDisabled: {
        backgroundColor: TEXT_MUTED,
        opacity: 0.8,
    },
    withdrawButtonText: {
        color: SURFACE_WHITE,
        fontSize: 14,
        fontWeight: '600',
        marginRight: 2,
    },

    // Segmented Control Wrapper & Colors
    segmentedControlWrapper: { 
        marginTop: 20, 
        marginBottom: 15, 
        marginHorizontal: 15, 
    },
    segmentButtonActive: {
        backgroundColor: THEME_PRIMARY_DARK,
        shadowColor: THEME_PRIMARY_DARK,
        shadowOpacity: 0.2,
        elevation: 3,
    },

    // Loan Card Styles
    loanCard: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 15,
    },
    loanTextContent: {
        flex: 1,
        marginRight: 10,
    },
    loanTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: TEXT_DARK,
    },
    loanSubtitle: {
        fontSize: 12,
        color: TEXT_MUTED,
        marginTop: 4,
    },
    loanStatusContainer: {
        alignItems: 'flex-end',
    },
    loanStatusPill: {
        borderRadius: 15,
        paddingHorizontal: 8,
        paddingVertical: 3,
        marginBottom: 4,
    },
    loanStatusText: {
        fontSize: 10,
        fontWeight: '700',
        color: SURFACE_WHITE,
    },
    loanAmount: {
        fontSize: 16,
        fontWeight: '800',
        color: TEXT_DARK,
    },
    
    // Make Payment Button
    makePaymentButton: {
        backgroundColor: THEME_PRIMARY_DARK,
        borderRadius: 12,
        paddingVertical: 15,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 10,
        marginBottom: 20,
        marginHorizontal: 15,
        elevation: 3,
        shadowColor: THEME_PRIMARY_DARK,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 3,
    },
    makePaymentButtonText: {
        color: SURFACE_WHITE,
        fontSize: 16,
        fontWeight: '700',
        marginLeft: 10, 
    },

    // Activity Card Styles
    activityCard: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 10,
    },
    activityIconContainer: {
        width: 38,
        height: 38,
        borderRadius: 19,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    activityDescriptionContainer: {
        flex: 1,
        justifyContent: 'center',
    },
    activityDescription: {
        fontSize: 15,
        fontWeight: '600',
        color: TEXT_DARK,
    },
    activityType: {
        fontSize: 12,
        color: TEXT_MUTED,
        marginTop: 2,
    },
    activityAmount: {
        fontSize: 15,
        fontWeight: '700',
        marginLeft: 10,
    },
});