// File: portfolio.tsx

import React, { useState, useEffect, useCallback } from 'react';
import { 
    View, 
    Text, 
    StyleSheet, 
    ScrollView, 
    ActivityIndicator, 
    TouchableOpacity, 
    Dimensions,
    Platform, 
    StatusBar, 
} from 'react-native';
import { router } from 'expo-router'; 
import { Ionicons, MaterialCommunityIcons, Feather } from '@expo/vector-icons'; 
import Toast from 'react-native-toast-message'; 
import { fetchBorrowerPortfolio} from '../../../services/api'; 
import { useAuth } from '../../../hooks/useAuth'; 

// --- TYPE DEFINITIONS (From the original file snippet) ---
interface LoanCardProps {
    loan: BorrowerLoanItem;
}

interface BorrowerLoanItem {
    id: number;
    borrower_id: number;
    amount_requested: number;
    amount_funded: number;
    annual_percentage_rate: number;
    term_months: number;
    risk_rating: string;
    purpose: string;
    status: 'Pending' | 'Funded' | 'Active' | 'Paid Off' | 'Canceled' | string;
    funding_deadline: string | null;
    // ... other properties
}
// Assuming HistoryItem and TransactionHistoryItem are defined elsewhere
interface TransactionHistoryItem {
    id: number;
    type: 'deposit' | 'withdrawal' | 'repayment' | 'investment';
    amount: number;
    reference_id: string;
    transaction_date: string; // ISO string or similar
    is_successful: boolean;
}

// Assuming these utility components and functions are available
const formatCurrency = (amount: number) => `MK ${amount.toLocaleString()}`; // Simplified for example
const BaseCard = (props: any) => <TouchableOpacity activeOpacity={0.8} style={[styles.baseCard, props.style]} onPress={props.onPress}>{props.children}</TouchableOpacity>;


// --- ELEGANT THEME CONSTANTS (Upgraded to Deep Navy/Off-White) ---
const THEME_PRIMARY_DARK = '#1E3A8A'; // Deep Navy (Header, Primary Buttons)
const BACKGROUND_LIGHT = '#F4F7FB'; // Very Light Gray/Blue for Background
const SURFACE_WHITE = '#FFFFFF'; // Card/Surface Background
const TEXT_DARK = '#1F2937'; // Almost Black for Headings
const TEXT_MUTED = '#6B7280'; // Medium Gray for Subtext
const ACCENT_SUCCESS = '#065F46'; // Dark Green for Positive/Success
const ACCENT_DANGER = '#D93025'; // Rich Red for Debt/Warning

// --- DUMMY DATA STRUCTURE (Replace with actual data) ---
const PORTFOLIO_SUMMARY = {
    totalValue: 2850000.00,
    investedLoans: 3,
    activeLoans: 4,
    recentHistory: [
        { id: 1, type: 'repayment', amount: 150000, reference_id: 'R12345', transaction_date: '2025-11-20', is_successful: true },
        { id: 2, type: 'investment', amount: -250000, reference_id: 'I67890', transaction_date: '2025-11-18', is_successful: true },
        { id: 3, type: 'deposit', amount: 500000, reference_id: 'D11223', transaction_date: '2025-11-15', is_successful: true },
    ] as TransactionHistoryItem[],
};


// --- LOAN CARD COMPONENT (Refined Style) ---
const LoanCard: React.FC<LoanCardProps> = ({ loan }) => {
    const handlePress = () => {
        router.push(`/loan/${loan.id}`);
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'Active':
            case 'Funded':
                return THEME_PRIMARY_DARK;
            case 'Paid Off':
                return ACCENT_SUCCESS;
            case 'Canceled':
                return ACCENT_DANGER;
            default:
                return TEXT_MUTED;
        }
    };
    
    // Icon based on purpose
    const getIconName = (purpose: string) => {
        if (purpose.toLowerCase().includes('business')) return 'briefcase-outline';
        if (purpose.toLowerCase().includes('education')) return 'school-outline';
        if (purpose.toLowerCase().includes('car')) return 'car-outline';
        return 'credit-card-outline';
    }

    return (
        <BaseCard onPress={handlePress} style={styles.loanListItem}>
             <View style={[styles.loanIconContainer, { backgroundColor: getStatusColor(loan.status) }]}>
                 <MaterialCommunityIcons name={getIconName(loan.purpose)} size={22} color={SURFACE_WHITE} />
             </View>
             <View style={styles.loanTextContainer}>
                 <Text style={styles.loanTitle}>{loan.purpose}</Text>
                 <Text style={styles.loanSubtitle}>APR: {loan.annual_percentage_rate}% | Term: {loan.term_months} Months</Text>
             </View>
             <View style={styles.loanStatusContainer}>
                 <Text style={styles.loanPrincipalActive}>{formatCurrency(loan.amount_requested)}</Text>
                 <Text style={[styles.viewDetailsText, { color: getStatusColor(loan.status) }]}>
                     {loan.status} &gt;
                 </Text>
             </View>
        </BaseCard>
    );
};


// --- HISTORY ITEM COMPONENT (Refined Style) ---
const HistoryItem: React.FC<{ item: TransactionHistoryItem }> = ({ item }) => {
    const isPositive = ['deposit', 'repayment'].includes(item.type);
    const amountSign = isPositive ? '+' : '-';
    const amountColor = isPositive ? ACCENT_SUCCESS : ACCENT_DANGER;
    const iconName = item.type === 'deposit' ? 'cash-plus' : 
                     item.type === 'withdrawal' ? 'cash-minus' : 
                     item.type === 'repayment' ? 'cash-check' : 'bank';

    return (
        <View style={styles.historyItem}>
            <View style={styles.historyIcon}>
                <MaterialCommunityIcons name={iconName} size={24} color={THEME_PRIMARY_DARK} />
            </View>
            <View style={styles.historyDetails}>
                <Text style={styles.historyPurpose}>
                    {item.type.charAt(0).toUpperCase() + item.type.slice(1)} Transaction
                </Text>
                <Text style={styles.historyDate}>Ref: {item.reference_id}</Text>
            </View>
            <Text style={[styles.historyStatus, { color: amountColor }]}>
                {amountSign} {formatCurrency(Math.abs(item.amount))}
            </Text>
        </View>
    );
};


// --- MAIN PORTFOLIO COMPONENT ---
const PortfolioScreen: React.FC = () => {
    const [isLoading, setIsLoading] = useState(false);
    // Assuming you have state for loans/history from fetchBorrowerPortfolio
    const [loanList, setLoanList] = useState<BorrowerLoanItem[]>([]); 
    const [loanBalance,setLoanBalance]=useState(0);
  
    // In a real scenario, this useEffect would fetch the data
    useEffect(() => {
        // Placeholder for API call
        setIsLoading(true);
        const getData= async ()=>{
        try{
            const data=await fetchBorrowerPortfolio();
            if(data!=null)
            {
                setLoanList(data.loans);
                setLoanBalance(data.summary.total_outstanding_balance);
            }
            else{
                //throw an exception
                setLoanList([]);
                setLoanBalance(0);
                console.log("Error: Could not fetch data");
            }
        }
        catch(e){
            console.log("Error:"+e);
            setLoanList([]);
            setLoanBalance([]);
        }
        setIsLoading(false);
    }
     getData();   
    }, []);

    // Placeholder for actual data or logic to determine if user is borrower/lender
    

    if (isLoading) {
        return (
            <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={THEME_PRIMARY_DARK} />
                <Text style={styles.loadingText}>Loading portfolio data...</Text>
            </View>
        );
    }

    return (
        <View style={styles.safeArea}>
            <StatusBar barStyle="light-content" backgroundColor={THEME_PRIMARY_DARK} />

            {/* 2. FIXED KEY METRIC BAR (White Background) */}
            <View style={styles.fixedMetricBar}>
                <Text style={styles.metricLabel}>Total Outstanding Loan</Text>
                <Text style={styles.metricValue}>{formatCurrency(loanBalance)}</Text>
            </View>

            <ScrollView 
                style={styles.container} 
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent} 
            >
                {/* 3. Loan/Investment Summary Section */}
                <Text style={styles.sectionHeader}>Active Loans & Investments</Text>
                <View style={styles.summaryGrid}>
                    <BaseCard style={styles.summaryGridItem}>
                        <Text style={styles.gridValue}>0</Text>
                        <Text style={styles.gridLabel}>Active Loans</Text>
                    </BaseCard>
                    <BaseCard style={styles.summaryGridItem}>
                        <Text style={styles.gridValue}>0</Text>
                        <Text style={styles.gridLabel}>Paid Loans</Text>
                    </BaseCard>
                </View>

                {/* 4. LOAN LIST */}
                <Text style={styles.sectionHeader}>Borrower Loans ({loanList.length})</Text>
                {loanList.map(loan => (
                    <LoanCard key={loan.id} loan={loan} />
                ))}

                <View style={{ height: 50 }} />
            </ScrollView>
        </View>
    );
};


// --- REVISED PREMIUM STYLES ---
const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: BACKGROUND_LIGHT, 
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: BACKGROUND_LIGHT,
    },
    loadingText: {
        marginTop: 10,
        fontSize: 16,
        color: TEXT_MUTED,
    },

    // 1. FIXED NAV BAR STYLES (Deep Navy)
    headerBar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        height: 60, 
        paddingHorizontal: 15,
        backgroundColor: THEME_PRIMARY_DARK, 
        elevation: 4, 
        zIndex: 10,
    },
    headerTitle: {
        fontSize: 18, 
        fontWeight: '800', 
        color: SURFACE_WHITE, 
        flex: 1, 
        textAlign: 'center',
    },
    headerIconPlaceholder: {
        width: 40, 
        height: 40,
        alignItems: 'center',
        justifyContent: 'center',
    },
    
    // 2. FIXED KEY METRIC BAR (Outstanding Debt)
    fixedMetricBar: {
        paddingHorizontal: 20,
        paddingVertical: 15,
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
        color: THEME_PRIMARY_DARK, // Primary color for total value
        letterSpacing: 0.5, 
    },

    // 3. MAIN CONTAINER
    container: {
        flex: 1,
        backgroundColor: BACKGROUND_LIGHT, 
    },
    scrollContent: {
        paddingHorizontal: 15,
        paddingTop: 20, 
    },
    sectionHeader: {
        fontSize: 18, 
        fontWeight: '800',
        color: TEXT_DARK,
        marginTop: 15, 
        marginBottom: 10, 
    },
    
    // 3. SUMMARY GRID
    summaryGrid: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 10,
    },
    summaryGridItem: {
        flex: 1,
        backgroundColor: SURFACE_WHITE,
        borderRadius: 12,
        padding: 15,
        alignItems: 'center',
        marginHorizontal: 5,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 }, 
        shadowOpacity: 0.3,
        shadowRadius: 3,
        elevation: 1,
    },
    gridValue: {
        fontSize: 24,
        fontWeight: '900',
        color: THEME_PRIMARY_DARK,
        marginBottom: 4,
    },
    gridLabel: {
        fontSize: 13,
        color: TEXT_MUTED,
        fontWeight: '600',
        textAlign: 'center',
    },

    // BASE CARD STYLE
    baseCard: {
        borderRadius: 12,
    },

    // 4. LOAN LIST ITEM STYLES (Reused from BorrowerPortfolio)
    loanIconContainer: { 
        width: 44, 
        height: 44,
        borderRadius: 10,
        backgroundColor: THEME_PRIMARY_DARK, 
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: THEME_PRIMARY_DARK,
        shadowOffset: { width: 0, height: 4 }, 
        shadowOpacity: 0.3,
        shadowRadius: 6,
    },
    loanTextContainer: {
        flex: 1,
        paddingHorizontal: 15,
    },
    loanTitle: {
        fontSize: 16, 
        fontWeight: '700',
        color: TEXT_DARK,
        marginBottom: 2,
    },
    loanSubtitle: {
        fontSize: 13, 
        color: TEXT_MUTED,
    },
    loanListItem: {
        backgroundColor: SURFACE_WHITE,
        borderRadius: 12,
        marginBottom: 10,
        padding: 15, 
        flexDirection: 'row',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 }, 
        shadowOpacity: 0.3,
        shadowRadius: 3,
        elevation: 1,
    },
    loanStatusContainer: {
        alignItems: 'flex-end',
    },
    loanPrincipalActive: { 
        fontSize: 16, 
        fontWeight: '800',
        color: TEXT_DARK,
        marginBottom: 4,
    },
    viewDetailsText: {
        fontSize: 12, 
        color: THEME_PRIMARY_DARK, 
        fontWeight: '700',
        marginTop: 2,
    },

    // 5. HISTORY ITEM STYLES
    historyList: {
        backgroundColor: SURFACE_WHITE,
        borderRadius: 12,
        marginBottom: 20,
        overflow: 'hidden', // Ensures borders/shadows are clean
    },
    historyItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 15,
        paddingHorizontal: 15,
        borderBottomWidth: 1,
        borderBottomColor: '#F0F0F0',
    },
    historyIcon: {
        marginRight: 15,
        width: 30, // Fixed width for alignment
    },
    historyDetails: {
        flex: 1,
    },
    historyPurpose: {
        fontSize: 15,
        fontWeight: '600',
        color: TEXT_DARK,
    },
    historyDate: {
        fontSize: 12,
        color: TEXT_MUTED,
        marginTop: 2,
    },
    historyStatus: {
        fontSize: 16, // Slightly larger amount
        fontWeight: '700',
    },
    viewAllButton: {
        padding: 15,
        alignItems: 'center',
        borderTopWidth: 1,
        borderTopColor: BACKGROUND_LIGHT,
    },
    viewAllText: {
        fontSize: 14,
        fontWeight: '700',
        color: THEME_PRIMARY_DARK,
    },
});

export default PortfolioScreen;