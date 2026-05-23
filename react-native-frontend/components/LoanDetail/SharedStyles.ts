// File: components/LoanDetail/SharedStyles.ts

import { StyleSheet, Dimensions } from 'react-native';

// --- CONSTANTS ---
const { height } = Dimensions.get('window');
export const MODAL_HEIGHT_PERCENTAGE = 0.75; 
export const MODAL_HEIGHT = height * MODAL_HEIGHT_PERCENTAGE;

// --- CURRENCY & THEME COLOR CONSTANTS ---
export const CURRENCY_SYMBOL = 'MK';
export const THEME_PRIMARY = '#3F51B5'; // Indigo
export const THEME_ACCENT = '#4A90E2'; // Light Blue
export const BACKGROUND_LIGHT = '#F5F7FA'; // Off-White Background
export const SURFACE_WHITE = '#FFFFFF'; // Card/Surface Color
export const TEXT_DARK = '#1C1C3A'; // Primary Dark Text
export const TEXT_MUTED = '#9AA0B0'; // Muted Text/Labels
export const BORDER_LIGHT = '#EEEEEE'; // Light Border
export const ACCENT_SUCCESS = '#4CAF50'; // Green
export const ACCENT_DANGER = '#D32F2F'; // Red
export const ACCENT_WARNING = '#FF9800'; // Orange/Amber

export const RISK_A = '#388E3C'; // Dark Green (A)
export const RISK_B = '#FFC107'; // Yellow (B)
export const RISK_C = '#D32F2F'; // Red (C)

// --- INTERFACES ---
export interface RepaymentScheduleItem {
    installment_number: number;
    scheduled_amount: number;
    due_date: string;
    status: 'Paid' | 'Pending' | 'Upcoming' | 'Overdue';
    principal_paid?: number;
    interest_paid?: number;
}

export interface Investor {
    id: number;
    name: string;
    invested_amount: number;
    expected_return: number;
}

export interface LoanDetails {
    id: string;
    borrower_id: number;
    borrower_name: string; 
    amount_requested: number;
    amount_funded: number; // Total invested
    annual_percentage_rate: number;
    term_months: number;
    risk_rating: string;
    purpose: string;
    status: string;
    funding_deadline: string;
    description: string; 
    documents: { title: string, url: string }[];
    repayment_schedule: RepaymentScheduleItem[];
    // New fields for Borrower/Lender view
    outstanding_balance: number; // The remaining principal + interest to be paid by the borrower
    total_expected_repayment: number;
    investors?: Investor[];
}

export interface MarketLoanResponse {
    loan: Omit<LoanDetails, 'description' | 'documents' | 'repayment_schedule' | 'outstanding_balance' | 'total_expected_repayment' | 'investors'> & { 
        total_invested_calculated: number; 
    };
    investments_for_disbursement: any[]; 
}

export interface MobileMoneyProvider {
    id: number;
    name: string;
    ref_id: string;
    short_code: string;
}

// --- UTILITY FUNCTIONS ---
export const formatCurrency = (amount: number | string, shorten: boolean = false): string => {
    const numericAmount = typeof amount === 'string' ? parseFloat(amount) : amount;
    if (isNaN(numericAmount) || numericAmount < 0) return `${CURRENCY_SYMBOL} 0`;

    if (shorten && numericAmount >= 1000000) {
        const millions = numericAmount / 1000000;
        const formatted = millions.toFixed(millions < 10 ? 1 : 0); 
        return `${CURRENCY_SYMBOL} ${formatted}M`;
    }
    
    if (shorten && numericAmount >= 1000) {
        const thousands = numericAmount / 1000;
        const formatted = thousands.toFixed(thousands < 10 ? 1 : 0);
        return `${CURRENCY_SYMBOL} ${formatted}K`;
    }

    const formatted = numericAmount.toLocaleString('en-MW', {
        minimumFractionDigits: 0, 
        maximumFractionDigits: 0,
    });
    return `${CURRENCY_SYMBOL} ${formatted}`;
};

export const calculateReturn = (
    principal: number, 
    apr: number, 
    termMonths: number
) => {
    if (principal <= 0 || apr <= 0 || termMonths <= 0) {
        return { expectedInterest: 0, totalReturn: principal };
    }
    
    const simpleInterest = principal * (apr / 100) * (termMonths / 12);
    const totalReturn = principal + simpleInterest;

    return { 
        expectedInterest: Math.round(simpleInterest), 
        totalReturn: Math.round(totalReturn) 
    };
};

export const formatCardNumber = (digits: string): string => {
    const clean = digits.replace(/[^0-9]/g, '');
    return clean.match(/.{1,4}/g)?.join(' ') || clean;
};

export const formatCardExpiry = (digits: string): string => {
    const clean = digits.replace(/[^0-9]/g, '');
    if (clean.length > 2) {
        return `${clean.slice(0, 2)}/${clean.slice(2, 4)}`;
    }
    return clean;
};


// --- STYLES (Kept for completeness and shared usage) ---

export const styles = StyleSheet.create({
    fullScreen: {
        flex: 1,
        backgroundColor: BACKGROUND_LIGHT,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: BACKGROUND_LIGHT,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 15,
        paddingVertical: 15,
        paddingTop: 50,
        backgroundColor: THEME_PRIMARY,
        borderBottomLeftRadius: 10,
        borderBottomRightRadius: 10,
    },
    backButton: {
        paddingRight: 15,
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: SURFACE_WHITE,
        flex: 1,
        textAlign: 'center',
    },
    container: {
        paddingHorizontal: 15,
        paddingVertical: 20,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: TEXT_DARK,
        marginTop: 20,
        marginBottom: 10,
    },
    summaryCard: {
        backgroundColor: SURFACE_WHITE,
        borderRadius: 12,
        padding: 20,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 5,
        elevation: 3,
        marginBottom: 10,
    },
    summaryHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 15,
    },
    summaryTitle: {
        fontSize: 20,
        fontWeight: '900',
        color: TEXT_DARK,
        flex: 1,
    },
    riskBadge: {
        fontSize: 14,
        fontWeight: 'bold',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 20,
        marginLeft: 10,
    },
    progressBarContainer: {
        height: 8,
        backgroundColor: BORDER_LIGHT,
        borderRadius: 4,
        marginBottom: 8,
        overflow: 'hidden',
    },
    progressBar: {
        height: '100%',
        borderRadius: 4,
        backgroundColor: THEME_ACCENT,
    },
    progressText: {
        fontSize: 13,
        color: TEXT_MUTED,
        alignSelf: 'flex-end',
        marginBottom: 15,
    },
    detailRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        borderTopWidth: 1,
        borderTopColor: BORDER_LIGHT,
        paddingTop: 15,
    },
    detailItem: {
        flex: 1,
        alignItems: 'center',
    },
    detailLabel: {
        fontSize: 13,
        color: TEXT_MUTED,
    },
    detailValue: {
        fontSize: 17,
        fontWeight: '700',
        marginTop: 4,
        color: TEXT_DARK,
    },
    bioText: {
        fontSize: 15,
        color: TEXT_MUTED,
        lineHeight: 22,
        marginTop: 5,
    },
    documentLink: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: BORDER_LIGHT,
    },
    documentText: {
        color: THEME_PRIMARY, 
        fontSize: 15,
        fontWeight: '500',
    },
    detailText: {
        fontSize: 15,
        color: TEXT_MUTED,
        paddingVertical: 10,
    },
    repaymentTable: {
        marginTop: 5,
        backgroundColor: SURFACE_WHITE,
        borderRadius: 8,
        overflow: 'hidden',
    },
    repaymentHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: 10,
        backgroundColor: BACKGROUND_LIGHT,
    },
    repaymentHeaderCell: {
        fontSize: 13,
        fontWeight: 'bold',
        flex: 1,
        textAlign: 'center',
        color: TEXT_DARK,
        textTransform: 'uppercase',
    },
    repaymentRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: BORDER_LIGHT,
    },
    repaymentCell: {
        fontSize: 14,
        flex: 1,
        textAlign: 'center',
        color: TEXT_DARK,
    },
    bottomBar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingVertical: 15,
        backgroundColor: SURFACE_WHITE,
        borderTopWidth: 1,
        borderTopColor: BORDER_LIGHT,
        paddingBottom: 25, 
    },
    bottomBarInfo: {
        flex: 1,
        marginRight: 15,
    },
    bottomBarLabel: {
        fontSize: 13,
        color: TEXT_MUTED,
    },
    bottomBarValue: {
        fontSize: 18,
        fontWeight: 'bold',
        color: THEME_PRIMARY,
        marginTop: 2,
    },
    investButton: {
        backgroundColor: THEME_PRIMARY,
        paddingVertical: 15,
        paddingHorizontal: 30,
        borderRadius: 10,
        minWidth: 150,
        alignItems: 'center',
    },
    investButtonText: {
        color: SURFACE_WHITE,
        fontSize: 16,
        fontWeight: 'bold',
    },
    // Borrower specific styles
    repayButton: {
        backgroundColor: ACCENT_WARNING,
        paddingVertical: 15,
        paddingHorizontal: 30,
        borderRadius: 10,
        minWidth: 150,
        alignItems: 'center',
        marginLeft: 10,
    },
    repayButtonText: {
        color: TEXT_DARK,
        fontSize: 16,
        fontWeight: 'bold',
    },
    balanceCard: {
        backgroundColor: THEME_PRIMARY,
        borderRadius: 12,
        padding: 20,
        alignItems: 'center',
        marginBottom: 20,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 5,
        elevation: 6,
    },
    balanceLabel: {
        fontSize: 14,
        color: BACKGROUND_LIGHT,
        marginBottom: 5,
    },
    balanceValue: {
        fontSize: 30,
        fontWeight: '900',
        color: SURFACE_WHITE,
    },
    investorRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: BORDER_LIGHT,
        paddingHorizontal: 15,
    },
    investorCell: {
        fontSize: 14,
        flex: 1,
        color: TEXT_DARK,
    },
});

export const modalStyles = StyleSheet.create({
    backdrop: {
        flex: 1,
        justifyContent: 'flex-end',
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
    },
    modalView: {
        backgroundColor: BACKGROUND_LIGHT,
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        height: MODAL_HEIGHT,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -2 },
        shadowOpacity: 0.25,
        shadowRadius: 4,
        elevation: 5,
        overflow: 'hidden',
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 15,
        borderBottomWidth: 1,
        borderBottomColor: BORDER_LIGHT,
        backgroundColor: SURFACE_WHITE,
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: TEXT_DARK,
    },
    closeButton: {
        padding: 5,
    },
    contentScroll: {
        padding: 20,
        paddingBottom: 0, 
        flexGrow: 1,
    },
    loanTitle: {
        fontSize: 20,
        fontWeight: '800',
        color: TEXT_DARK,
        marginBottom: 15,
    },
    summaryBlock: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: 15,
        borderBottomWidth: 1,
        borderBottomColor: BORDER_LIGHT,
        marginBottom: 20,
    },
    summaryItem: {
        alignItems: 'center',
        flex: 1,
    },
    summaryLabel: {
        fontSize: 12,
        color: TEXT_MUTED,
    },
    summaryValue: {
        fontSize: 16,
        fontWeight: '700',
        marginTop: 5,
    },
    sectionLabel: {
        fontSize: 15,
        fontWeight: '600',
        color: TEXT_DARK,
        marginBottom: 8,
    },
    input: {
        backgroundColor: SURFACE_WHITE,
        borderWidth: 1,
        borderColor: BORDER_LIGHT,
        borderRadius: 8,
        paddingHorizontal: 15,
        paddingVertical: 12,
        fontSize: 16,
        color: TEXT_DARK,
        marginBottom: 20,
    },
    inputSmall: {
        backgroundColor: SURFACE_WHITE,
        borderWidth: 1,
        borderColor: BORDER_LIGHT,
        borderRadius: 8,
        paddingHorizontal: 15,
        paddingVertical: 10,
        fontSize: 15,
        color: TEXT_DARK,
        marginTop: 5,
        marginBottom: 15,
    },
    calculationContainer: {
        backgroundColor: SURFACE_WHITE,
        borderRadius: 10,
        padding: 15,
        marginBottom: 20,
        borderWidth: 1,
        borderColor: BORDER_LIGHT,
    },
    calculationRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: 5,
    },
    calcLabel: {
        fontSize: 15,
        color: TEXT_MUTED,
    },
    calcValue: {
        fontSize: 15,
        fontWeight: '500',
        color: TEXT_DARK,
    },
    calcLabelTotal: {
        fontSize: 16,
        fontWeight: '700',
        color: THEME_PRIMARY,
    },
    calcValueTotal: {
        fontSize: 16,
        fontWeight: '700',
        color: THEME_PRIMARY,
    },
    divider: {
        height: 1,
        backgroundColor: BORDER_LIGHT,
        marginVertical: 5,
    },
    fixedBottomBar: {
        paddingHorizontal: 20,
        paddingTop: 10,
        paddingBottom: 30, 
        backgroundColor: SURFACE_WHITE,
        borderTopWidth: 1,
        borderTopColor: BORDER_LIGHT,
    },
    continueButton: {
        backgroundColor: THEME_PRIMARY,
        paddingVertical: 16,
        borderRadius: 10,
        alignItems: 'center',
    },
    continueButtonText: {
        color: SURFACE_WHITE,
        fontSize: 17,
        fontWeight: 'bold',
    },
    paymentTabs: {
        flexDirection: 'row',
        backgroundColor: SURFACE_WHITE,
        borderBottomWidth: 1,
        borderBottomColor: BORDER_LIGHT,
    },
    tabButton: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 15,
        borderBottomWidth: 3,
        borderBottomColor: 'transparent',
    },
    tabButtonActive: {
        borderBottomColor: THEME_PRIMARY,
        backgroundColor: THEME_PRIMARY,
    },
    tabText: {
        fontSize: 15,
        fontWeight: '600',
        color: THEME_PRIMARY,
    },
    tabTextActive: {
        color: SURFACE_WHITE,
    },
    formContainer: {
        paddingVertical: 10 
    },
    processButton: {
        backgroundColor: ACCENT_SUCCESS,
        paddingVertical: 16,
        borderRadius: 10,
        alignItems: 'center',
    },
    processButtonText: {
        color: SURFACE_WHITE,
        fontSize: 17,
        fontWeight: 'bold',
    },
    formLabel: {
        fontSize: 13,
        color: TEXT_MUTED,
        marginTop: 5,
    },
    hintText: {
        fontSize: 13,
        color: TEXT_MUTED,
        marginTop: 10,
        textAlign: 'center',
        backgroundColor: BACKGROUND_LIGHT,
        padding: 10,
        borderRadius: 5,
    },
    operatorContainer: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        marginVertical: 10,
        marginBottom: 20,
    },
    operatorButton: {
        padding: 15,
        borderRadius: 10,
        borderWidth: 2,
        borderColor: BORDER_LIGHT,
        backgroundColor: SURFACE_WHITE,
        flex: 1,
        marginHorizontal: 5,
    },
    operatorButtonActive: {
        borderColor: THEME_PRIMARY,
        backgroundColor: THEME_PRIMARY + '10',
    },
    operatorText: {
        fontWeight: '600',
        color: TEXT_PRIMARY,
    },
    operatorTextActive: {
        color: THEME_PRIMARY,
    },
    
    // Repayment Modal Styles
    repaymentInput: {
        textAlign: 'center',
        fontSize: 24,
        fontWeight: 'bold',
        color: TEXT_DARK,
        marginBottom: 20,
        paddingVertical: 10,
        borderBottomWidth: 2,
        borderBottomColor: THEME_PRIMARY,
    },
    repaymentInfo: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: BORDER_LIGHT,
    },
    repaymentInfoLabel: {
        fontSize: 15,
        color: TEXT_MUTED,
    },
    repaymentInfoValue: {
        fontSize: 15,
        fontWeight: '600',
        color: TEXT_DARK,
    },
    repayButtonModal: {
        backgroundColor: ACCENT_WARNING,
        paddingVertical: 16,
        borderRadius: 10,
        alignItems: 'center',
        marginTop: 20,
    },
    repayButtonTextModal: {
        color: TEXT_DARK,
        fontSize: 17,
        fontWeight: 'bold',
    },
});