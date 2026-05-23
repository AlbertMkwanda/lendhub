// File: app/loan/[id].tsx

import { useLocalSearchParams, router } from 'expo-router'; 
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { 
    View, 
    Text, 
    StyleSheet, 
    ActivityIndicator, 
    ScrollView, 
    TouchableOpacity, 
    TextInput,
    Modal, 
    Dimensions,
    Alert,
    Linking,
} from 'react-native';
import { useAuth } from '../../hooks/useAuth'; 
import { 
    fetchMarketLoanDetails, 
    submitInvestment, 
    getMobileMoneyProviders,
    cancelLoan, 
    submitRepayment, apiUrl
} from '../../services/api'; 
import Toast from 'react-native-toast-message'; 
import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';

// --- CONSTANTS ---
const { height } = Dimensions.get('window');
const MODAL_HEIGHT_PERCENTAGE = 0.75; 
const MODAL_HEIGHT = height * MODAL_HEIGHT_PERCENTAGE;
const MIN_INVESTMENT = 1000;
const API_BASE_URL = apiUrl.replace('/api/', ''); 

// --- CURRENCY & THEME COLOR CONSTANTS ---
const CURRENCY_SYMBOL = 'MK';
const THEME_PRIMARY = '#3F51B5'; 
const THEME_ACCENT = '#4A90E2'; 
const BACKGROUND_LIGHT = '#F5F7FA'; 
const SURFACE_WHITE = '#FFFFFF'; 
const TEXT_DARK = '#1C1C3A'; 
const TEXT_MUTED = '#9AA0B0'; 
const BORDER_LIGHT = '#EEEEEE';
const ACCENT_SUCCESS = '#4CAF50';
const ACCENT_DANGER = '#D32F2F';

const RISK_A = '#388E3C'; 
const RISK_B = '#FFC107'; 
const RISK_C = '#D32F2F'; 

// --- INTERFACES ---
interface RepaymentScheduleItem {
    id: number; 
    installment_number: number;
    scheduled_amount: number;
    due_date: string;
    principal_paid: number; 
    interest_paid: number;  
    fee_paid: number;       
    status: string;
    payment_date: string | null;
}

interface LoanDetails {
    id: string;
    borrower_id: number;
    borrower_name: string; 
    amount_requested: number;
    amount_funded: number;
    annual_percentage_rate: number;
    term_months: number;
    risk_rating: string;
    purpose: string;
    status: string;
    funding_deadline: string;
    description: string; 
    repayment_schedule: RepaymentScheduleItem[];
}

interface MobileMoneyProvider {
    id: number;
    name: string;
    ref_id: string;
    short_code: string;
}

// --- UTILITY FUNCTIONS ---
const formatCurrency = (amount: number | string, shorten: boolean = false): string => {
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

const calculateReturn = (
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

const formatCardNumber = (digits: string): string => {
    const clean = digits.replace(/[^0-9]/g, '');
    return clean.match(/.{1,4}/g)?.join(' ') || clean;
};

const formatCardExpiry = (digits: string): string => {
    const clean = digits.replace(/[^0-9]/g, '');
    if (clean.length > 2) {
        return `${clean.slice(0, 2)}/${clean.slice(2, 4)}`;
    }
    return clean;
};

const calculateTotalRemainingPrincipal = (loanDetails: LoanDetails): number => {
    if (loanDetails.status !== 'Active') {
        return 0;
    }

    const totalPrincipalPaid = loanDetails.repayment_schedule
        .filter(item => item.status.toLowerCase() === 'paid')
        .reduce((sum, item) => sum + item.principal_paid, 0);

    return Math.max(0, loanDetails.amount_funded - totalPrincipalPaid);
};

const getNextScheduledPayment = (loanDetails: LoanDetails): number => {
    if (loanDetails.status !== 'Active' || !loanDetails.repayment_schedule) {
        return 0; 
    }
    
    const nextPayment = loanDetails.repayment_schedule.find(item => item.status.toLowerCase() !== 'paid');
    
    return nextPayment ? nextPayment.scheduled_amount : 0;
}

// =========================================================
// --- START: STYLES ---
// =========================================================

const styles = StyleSheet.create({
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
    
    // --- UPDATED REPAYMENT STYLES ---
    repaymentListContainer: {
        marginTop: 5,
        // Remove summaryCard style here as parent will use it
    },
    repaymentCard: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 15,
        paddingHorizontal: 10,
        backgroundColor: SURFACE_WHITE,
        borderRadius: 10,
        marginBottom: 8,
        borderWidth: 1,
        borderColor: BORDER_LIGHT,
    },
    repaymentInfo: {
        flex: 1,
        marginLeft: 10,
    },
    repaymentNumber: {
        fontSize: 18,
        fontWeight: '900',
        color: THEME_PRIMARY,
        marginRight: 10,
    },
    repaymentDate: {
        fontSize: 14,
        color: TEXT_MUTED,
    },
    repaymentAmount: {
        fontSize: 17,
        fontWeight: '700',
        color: TEXT_DARK,
        marginTop: 4,
    },
    repaymentStatus: {
        fontWeight: '700',
        fontSize: 14,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 20,
        textAlign: 'center',
        minWidth: 90,
    },
    // --- END UPDATED REPAYMENT STYLES ---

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
});

const modalStyles = StyleSheet.create({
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
    },
    tabText: {
        fontSize: 15,
        fontWeight: '600',
        color: THEME_PRIMARY,
    },
    tabTextActive: {
        color: THEME_PRIMARY,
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
        color: TEXT_DARK,
    },
    operatorTextActive: {
        color: THEME_PRIMARY, 
    },
    
    // --- UPDATED MODAL DETAIL STYLES ---
    detailModalRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: 12, // Increased padding
        borderBottomWidth: 1,
        borderBottomColor: BORDER_LIGHT,
    },
    detailModalLabel: {
        fontSize: 15,
        color: TEXT_MUTED,
        flex: 1,
    },
    detailModalValue: {
        fontSize: 15,
        fontWeight: '600',
        color: TEXT_DARK,
        textAlign: 'right',
        flex: 1,
    },
    statusPaid: { color: ACCENT_SUCCESS },
    statusDue: { color: ACCENT_DANGER },
    statusPending: { color: THEME_PRIMARY },
    
    // New styles for section breakdown in modal
    breakdownSection: {
        marginTop: 15,
        marginBottom: 5,
        paddingTop: 10,
    },
    breakdownTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: THEME_PRIMARY,
        marginBottom: 10,
        borderBottomWidth: 2,
        borderBottomColor: THEME_PRIMARY + '20',
        paddingBottom: 5,
    }
    // --- END UPDATED MODAL DETAIL STYLES ---
});

// =========================================================
// --- END: STYLES ---
// =========================================================

// --- MODAL SUB-COMPONENTS (REUSED/UPDATED) ---

const SummaryItem = ({ label, value, color }: { label: string, value: string, color: string }) => (
    <View style={modalStyles.summaryItem}>
        <Text style={modalStyles.summaryLabel}>{label}</Text>
        <Text style={[modalStyles.summaryValue, { color }]}>{value}</Text>
    </View>
);

const CalculationRow = ({ label, value, isTotal }: { label: string, value: string, isTotal: boolean }) => (
    <View style={modalStyles.calculationRow}>
        <Text style={[modalStyles.calcLabel, isTotal && modalStyles.calcLabelTotal]}>{label}</Text>
        <Text style={[modalStyles.calcValue, isTotal && modalStyles.calcValueTotal]}>{value}</Text>
    </View>
);

const PaymentTab = ({ title, active, onPress, iconName }: { title: string, active: boolean, onPress: () => void, iconName: string }) => (
    <TouchableOpacity
        style={[modalStyles.tabButton, active && { borderBottomColor: THEME_PRIMARY }]}
        onPress={onPress}
    >
        <MaterialCommunityIcons 
            name={iconName as any} 
            size={20} 
            color={active ? THEME_PRIMARY : TEXT_MUTED} 
            style={{ marginRight: 5 }}
        />
        <Text style={[modalStyles.tabText, { color: active ? THEME_PRIMARY : TEXT_MUTED }]}>{title}</Text>
    </TouchableOpacity>
);

// --- Card Form Component (REUSED) ---
interface CardPaymentFormProps {
    holderName: string;
    setHolderName: (text: string) => void;
    number: string;
    setNumber: (text: string) => void;
    expiry: string;
    setExpiry: (text: string) => void;
    cvc: string;
    setCvc: (text: string) => void;
}
const CardPaymentForm: React.FC<CardPaymentFormProps> = ({ holderName, setHolderName, number, setNumber, expiry, setExpiry, cvc, setCvc }) => {
    const handleNumberChange = (text: string) => setNumber(text.replace(/\s/g, ''));
    const handleExpiryChange = (text: string) => setExpiry(text.replace('/', ''));

    return (
        <View style={modalStyles.formContainer}>
            <Text style={modalStyles.formLabel}>Card Holder Name</Text>
            <TextInput style={modalStyles.inputSmall} placeholder="Name on Card" keyboardType="default" value={holderName} onChangeText={setHolderName} autoCapitalize="words" maxLength={50} />
            
            <Text style={modalStyles.formLabel}>Card Number</Text>
            <TextInput 
                style={modalStyles.inputSmall} 
                placeholder="Enter 16 Digits" 
                keyboardType="numeric" 
                value={formatCardNumber(number)} 
                onChangeText={handleNumberChange} 
                maxLength={19} 
            />
            
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <View style={{ flex: 1, marginRight: 10 }}>
                    <Text style={modalStyles.formLabel}>Expiry (MM/YY)</Text>
                    <TextInput 
                        style={modalStyles.inputSmall} 
                        placeholder="MM/YY" 
                        keyboardType="numeric" 
                        value={formatCardExpiry(expiry)} 
                        onChangeText={handleExpiryChange} 
                        maxLength={5} 
                    />
                </View>
                <View style={{ flex: 1 }}>
                    <Text style={modalStyles.formLabel}>CVC</Text>
                    <TextInput style={modalStyles.inputSmall} placeholder="123" keyboardType="numeric" value={cvc} onChangeText={setCvc} maxLength={3} />
                </View>
            </View>
        </View>
    );
};

// --- Mobile Money Form Component (FIXED for providers.map) ---
interface MobileMoneyPaymentFormProps {
    providers: MobileMoneyProvider[];
    mobileNumber: string;
    setMobileNumber: (text: string) => void;
    mobileRefId: string | null;
    handleOperatorPress: (refId: string) => void;
    isProvidersLoading: boolean;
}
const MobileMoneyPaymentForm: React.FC<MobileMoneyPaymentFormProps> = ({ providers, mobileNumber, setMobileNumber, mobileRefId, handleOperatorPress, isProvidersLoading }) => {
    if (isProvidersLoading) {
        return (
            <View style={{ padding: 20, alignItems: 'center' }}>
                <ActivityIndicator size="small" color={THEME_PRIMARY} />
                <Text style={{ marginTop: 10, color: TEXT_MUTED }}>Loading mobile payment options...</Text>
            </View>
        );
    }
    console.log(providers);
    return (
        <View style={modalStyles.formContainer}>
            <Text style={modalStyles.sectionLabel}>Select Operator</Text>
            <View style={modalStyles.operatorContainer}>
                {/* Ensure providers is an array before mapping */}
                {Array.isArray(providers) && providers.map(provider => (
                    <TouchableOpacity
                        key={provider.id}
                        style={[
                            modalStyles.operatorButton,
                            provider.ref_id === mobileRefId && modalStyles.operatorButtonActive,
                        ]}
                        onPress={() => handleOperatorPress(provider.ref_id)}
                    >
                        <Text 
                            style={[
                                modalStyles.operatorText,
                                provider.ref_id === mobileRefId && modalStyles.operatorTextActive,
                                { textAlign: 'center' }
                            ]}
                            numberOfLines={1}
                        >
                            {provider.name}
                        </Text>
                    </TouchableOpacity>
                ))}
                {/* Show error message if array is empty */}
                {Array.isArray(providers) && providers.length === 0 && (
                     <Text style={[modalStyles.hintText, { backgroundColor: SURFACE_WHITE, flex: 1, color: ACCENT_DANGER }]}>
                        No mobile money providers are available.
                    </Text>
                )}
            </View>
            
            <Text style={modalStyles.sectionLabel}>Mobile Number (10 Digits)</Text>
            <TextInput 
                style={modalStyles.inputSmall} 
                placeholder="e.g. 099xxxxxxx" 
                keyboardType="phone-pad" 
                value={mobileNumber} 
                onChangeText={setMobileNumber} 
                maxLength={10} 
            />
            <Text style={modalStyles.hintText}>
                You will receive a prompt on your phone to confirm payment.
            </Text>
        </View>
    );
};


// --- INVESTMENT MODAL (FIXED API RESPONSE ACCESS) ---
interface InvestmentModalProps {
    visible: boolean;
    onClose: () => void;
    loan: LoanDetails;
    onInvestmentSuccess: () => void;
    amountRemaining: number;
}
const InvestmentModal: React.FC<InvestmentModalProps> = ({ visible, onClose, loan, onInvestmentSuccess, amountRemaining }) => {
    const [step, setStep] = useState<'amount' | 'payment'>('amount');
    const [investmentAmount, setInvestmentAmount] = useState<string>('');
    const [isProcessing, setIsProcessing] = useState(false);

    const handleInvestmentAmountChange = (text: string) => {
        const cleanText = text.replace(/[^0-9.]/g, '');
        if (cleanText.split('.').length <= 2) {
            setInvestmentAmount(cleanText);
        }
    };

    useEffect(() => {
        if (visible) {
            setStep('amount');
            setInvestmentAmount('');
            setIsProcessing(false);
        }
    }, [visible]);

    const numericAmount = parseFloat(investmentAmount) || 0;
    const { expectedInterest, totalReturn } = useMemo(() => calculateReturn(
        numericAmount, 
        loan.annual_percentage_rate, 
        loan.term_months
    ), [numericAmount, loan.annual_percentage_rate, loan.term_months]);

    const handleAmountContinue = () => {
        if (numericAmount < MIN_INVESTMENT) {
            Alert.alert("Invalid Amount", `The minimum investment amount is ${formatCurrency(MIN_INVESTMENT)}.`);
            return;
        }
        if (numericAmount > amountRemaining) {
            Alert.alert("Amount Too High", `The maximum amount remaining to fund is ${formatCurrency(amountRemaining)}.`);
            return;
        }
        setStep('payment');
    };

    // Card State
    const [cardHolderName, setCardHolderName] = useState('');
    const [cardNumber, setCardNumber] = useState('');
    const [cardExpiry, setCardExpiry] = useState('');
    const [cardCvc, setCardCvc] = useState('');
    
    // Mobile Money State
    const [providers, setProviders] = useState<MobileMoneyProvider[]>([]);
    const [isProvidersLoading, setIsProvidersLoading] = useState(true);
    const [mobileNumber, setMobileNumber] = useState('');
    const [mobileRefId, setMobileRefId] = useState<string | null>(null);
    const [paymentMethod, setPaymentMethod] = useState<'Card' | 'MobileMoney'>('Card');

    // Handlers (using local copies for clarity)
    const handleCardNumberChange = (text: string) => setCardNumber(text.replace(/\s/g, ''));
    const handleCardExpiryChange = (text: string) => setCardExpiry(text.replace('/', ''));
    const handleCardCVCChange = (text: string) => setCardCvc(text);
    const handleMobileNumberChange = (text: string) => setMobileNumber(text.replace(/[^0-9]/g, ''));
    const handleOperatorPress = (refId: string) => setMobileRefId(refId);

    // Fetch providers on mount
    useEffect(() => {
        if (visible) {
            const fetchProviders = async () => {
                setIsProvidersLoading(true);
                try {
                    const response = await getMobileMoneyProviders(); // This receives the full object
                    // FIX: Correctly extract the nested array from the response object
                    const providersData = response.data.data || [];
                    
                    console.log("Fetched Providers Data:", providersData.data);
                    
                    if (Array.isArray(providersData.data)) {
                        setProviders(providersData.data); 
                    } else {
                        console.error("API returned non-array for mobile money providers:", providersData);
                        setProviders([]);
                    }
                } catch (error) {
                    console.error("Failed to fetch mobile money providers:", error);
                    setProviders([]);
                } finally {
                    setIsProvidersLoading(false);
                }
            };
            fetchProviders();
        }
    }, [visible]);

    const validatePaymentDetails = (): boolean => {
        if (paymentMethod === 'Card') {
            if (!cardHolderName.trim() || cardNumber.length !== 16 || cardExpiry.length !== 4 || cardCvc.length !== 3) {
                Alert.alert("Missing Details", "Please enter valid card details: name, 16-digit number, MMYY expiry, and 3-digit CVC.");
                return false;
            }
        } else if (paymentMethod === 'MobileMoney') {
            if (!mobileRefId || mobileNumber.length !== 10) {
                Alert.alert("Missing Details", "Please select a mobile operator and enter a valid 10-digit mobile number.");
                return false;
            }
        }
        return true;
    };

    const handlePaymentProcess = async () => {
        if (!validatePaymentDetails()) return;
        setIsProcessing(true);

        const investmentPayload = {
            loan_id: loan.id,
            amount: numericAmount,
            payment_method: paymentMethod,
            payment_details: paymentMethod === 'Card' 
                ? { card_number: cardNumber, expiry: cardExpiry, cvc: cardCvc, card_holder_name: cardHolderName } 
                : { phone_number: mobileNumber, operator_ref_id: mobileRefId }
        };

        try {
            const response = await submitInvestment(investmentPayload);
            if (response.status) {
                const statusType = response.status === 'success' ? 'success' : 'info';
                Toast.show({ 
                    type: statusType, 
                    text1: statusType === 'success' ? 'Investment Successful' : `${response.status}`, 
                    text2: response.message || `You have successfully invested ${formatCurrency(numericAmount)}.`,
                });
                
                if (paymentMethod === 'Card' && response.data?.redirect_url) {
                    Alert.alert("Payment Redirect", `Simulating opening 3D Secure URL: ${response.data.redirect_url}`);
                }

                onInvestmentSuccess();
            } else {
                throw new Error(response.message || "Unknown error during investment processing.");
            }
        } catch (error: any) {
            Toast.show({ type: 'error', text1: 'Investment Failed', text2: error.message || "Could not process your investment." });
        } finally {
            setIsProcessing(false);
        }
    };


    return (
        <Modal
            animationType="slide"
            transparent={true}
            visible={visible}
            onRequestClose={onClose}
        >
            <View style={modalStyles.backdrop}>
                <View style={modalStyles.modalView}>
                    <View style={modalStyles.header}>
                        <Text style={modalStyles.headerTitle}>
                            {step === 'amount' ? 'Enter Investment Amount' : 'Confirm Payment'}
                        </Text>
                        <TouchableOpacity onPress={onClose} style={modalStyles.closeButton}>
                            <Ionicons name="close" size={24} color={TEXT_DARK} />
                        </TouchableOpacity>
                    </View>
                    
                    {step === 'amount' && (
                        <View style={{ flex: 1 }}>
                            <ScrollView contentContainerStyle={modalStyles.contentScroll}>
                                <Text style={modalStyles.loanTitle}>Invest in: {loan.purpose}</Text>
                                <View style={modalStyles.summaryBlock}>
                                    <SummaryItem label="Remaining to Fund" value={formatCurrency(amountRemaining)} color={THEME_PRIMARY} />
                                    <SummaryItem label="Target APR" value={`${loan.annual_percentage_rate.toFixed(1)}%`} color={RISK_A} />
                                    <SummaryItem label="Term" value={`${loan.term_months} Months`} color={TEXT_DARK} />
                                </View>
                                
                                <Text style={modalStyles.sectionLabel}>Your Investment Amount</Text>
                                <TextInput style={modalStyles.input} placeholder={formatCurrency(MIN_INVESTMENT)} placeholderTextColor={TEXT_MUTED} value={investmentAmount} onChangeText={handleInvestmentAmountChange} keyboardType="numeric" />
                                
                                {numericAmount > 0 && (
                                    <View style={modalStyles.calculationContainer}>
                                        <CalculationRow label="Principal Investment" value={formatCurrency(numericAmount)} isTotal={false} />
                                        <CalculationRow label="Expected Interest" value={formatCurrency(expectedInterest)} isTotal={false} />
                                        <View style={modalStyles.divider} />
                                        <CalculationRow label="Total Expected Return" value={formatCurrency(totalReturn)} isTotal={true} />
                                    </View>
                                )}
                                <View style={{ height: 40 }} />
                            </ScrollView>
                            <View style={modalStyles.fixedBottomBar}>
                                <TouchableOpacity style={modalStyles.continueButton} onPress={handleAmountContinue} disabled={numericAmount < MIN_INVESTMENT} >
                                    <Text style={modalStyles.continueButtonText}>Continue to Payment</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    )}
                    
                    {step === 'payment' && (
                        <View style={{ flex: 1 }}>
                            <ScrollView contentContainerStyle={modalStyles.contentScroll}>
                                <View style={modalStyles.paymentTabs}>
                                    <PaymentTab 
                                        title="Card Payment" 
                                        iconName="credit-card-outline" 
                                        active={paymentMethod === 'Card'} 
                                        onPress={() => setPaymentMethod('Card')} 
                                    />
                                    <PaymentTab 
                                        title="Mobile Money" 
                                        iconName="cellphone" 
                                        active={paymentMethod === 'MobileMoney'} 
                                        onPress={() => setPaymentMethod('MobileMoney')} 
                                    />
                                </View>
                                
                                {paymentMethod === 'Card' ? (
                                    <CardPaymentForm 
                                        holderName={cardHolderName} 
                                        setHolderName={setCardHolderName}
                                        number={cardNumber}
                                        setNumber={handleCardNumberChange}
                                        expiry={cardExpiry}
                                        setExpiry={handleCardExpiryChange}
                                        cvc={cardCvc}
                                        setCvc={handleCardCVCChange}
                                    />
                                ) : (
                                    <MobileMoneyPaymentForm 
                                        providers={providers}
                                        mobileNumber={mobileNumber}
                                        setMobileNumber={handleMobileNumberChange}
                                        mobileRefId={mobileRefId}
                                        handleOperatorPress={handleOperatorPress}
                                        isProvidersLoading={isProvidersLoading}
                                    />
                                )}
                                
                                <View style={{ height: 40 }} />
                            </ScrollView>
                            <View style={modalStyles.fixedBottomBar}>
                                <TouchableOpacity 
                                    style={[modalStyles.processButton, { opacity: isProcessing ? 0.7 : 1 }]} 
                                    onPress={handlePaymentProcess}
                                    disabled={isProcessing}
                                >
                                    {isProcessing ? (
                                        <ActivityIndicator color={SURFACE_WHITE} />
                                    ) : (
                                        <Text style={modalStyles.processButtonText}>
                                            Process Investment ({formatCurrency(numericAmount)})
                                        </Text>
                                    )}
                                </TouchableOpacity>
                            </View>
                        </View>
                    )}
                </View>
            </View>
        </Modal>
    );
};

// --- REPAYMENT MODAL COMPONENTS (NEW) ---

interface RepaymentAmountFormProps {
    loan: LoanDetails;
    repaymentAmount: string;
    handleRepaymentAmountChange: (text: string) => void;
    handleAmountContinue: () => void;
    totalRemainingPrincipal: number;
    nextScheduledPayment: number;
}
const RepaymentAmountForm: React.FC<RepaymentAmountFormProps> = ({
    loan,
    repaymentAmount,
    handleRepaymentAmountChange,
    handleAmountContinue,
    totalRemainingPrincipal,
    nextScheduledPayment,
}) => {
    const numericAmount = parseFloat(repaymentAmount) || 0;
    
    return (
        <View style={{ flex: 1 }}>
            <ScrollView contentContainerStyle={modalStyles.contentScroll}>
                <Text style={modalStyles.loanTitle}>Repay Loan: {loan.purpose}</Text>
                
                <View style={modalStyles.summaryBlock}>
                    <SummaryItem 
                        label="Total Remaining Principal" 
                        value={formatCurrency(totalRemainingPrincipal)} 
                        color={THEME_PRIMARY} 
                    />
                    <SummaryItem 
                        label="Next Scheduled Payment" 
                        value={formatCurrency(nextScheduledPayment)} 
                        color={TEXT_DARK} 
                    />
                </View>
                
                <Text style={modalStyles.sectionLabel}>Amount to Pay ({`Max: ${formatCurrency(totalRemainingPrincipal)}`})</Text>
                <TextInput 
                    style={modalStyles.input} 
                    placeholder={formatCurrency(nextScheduledPayment) || formatCurrency(100)} 
                    placeholderTextColor={TEXT_MUTED} 
                    value={repaymentAmount} 
                    onChangeText={handleRepaymentAmountChange} 
                    keyboardType="numeric" 
                />
                
                {numericAmount > totalRemainingPrincipal && (
                     <Text style={[modalStyles.hintText, { color: ACCENT_DANGER }]}>
                        Amount exceeds the total remaining principal balance. Please pay {formatCurrency(totalRemainingPrincipal)} or less.
                     </Text>
                )}
                
                <View style={{ height: 40 }} />
            </ScrollView>
            <View style={modalStyles.fixedBottomBar}>
                <TouchableOpacity 
                    style={modalStyles.continueButton} 
                    onPress={handleAmountContinue} 
                    disabled={numericAmount <= 0 || numericAmount > totalRemainingPrincipal}
                >
                    <Text style={modalStyles.continueButtonText}>Continue to Payment</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
};


interface RepaymentPaymentDetailsFormProps {
    loanId: string;
    numericAmount: number;
    onPaymentSuccess: () => void;
    setIsProcessing: (isProcessing: boolean) => void;
    isProcessing: boolean;
    onClose: () => void;
}
const RepaymentPaymentDetailsForm: React.FC<RepaymentPaymentDetailsFormProps> = ({
    loanId,
    numericAmount,
    onPaymentSuccess,
    setIsProcessing,
    isProcessing,
    onClose,
}) => {
    const [paymentMethod, setPaymentMethod] = useState<'Card' | 'MobileMoney'>('Card');
    
    // Mobile Money State
    const [providers, setProviders] = useState<MobileMoneyProvider[]>([]);
    const [isProvidersLoading, setIsProvidersLoading] = useState(true);
    const [mobileNumber, setMobileNumber] = useState('');
    const [mobileRefId, setMobileRefId] = useState<string | null>(null);

    // Card State
    const [cardHolderName, setCardHolderName] = useState('');
    const [cardNumber, setCardNumber] = useState('');
    const [cardExpiry, setCardExpiry] = useState('');
    const [cardCvc, setCardCvc] = useState('');

    // Handlers
    const handleCardNumberChange = (text: string) => setCardNumber(text.replace(/\s/g, ''));
    const handleCardExpiryChange = (text: string) => setCardExpiry(text.replace('/', ''));
    const handleCardCVCChange = (text: string) => setCvc(text);
    const handleMobileNumberChange = (text: string) => setMobileNumber(text.replace(/[^0-9]/g, ''));
    const handleOperatorPress = (refId: string) => setMobileRefId(refId);

    // Fetch providers on mount
    useEffect(() => {
        const fetchProviders = async () => {
            setIsProvidersLoading(true);
            try {
                const response = await getMobileMoneyProviders();
                // FIX: Correctly extract the nested array from the response object
                const providersData = response?.data?.data || [];
                
                if (Array.isArray(providersData.data)) {
                    setProviders(providersData.data);
                } else {
                    console.error("API returned non-array for mobile money providers:", providersData);
                    setProviders([]);
                }
            } catch (error) {
                console.error("Failed to fetch mobile money providers:", error);
                setProviders([]);
            } finally {
                setIsProvidersLoading(false);
            }
        };
        fetchProviders();
    }, []);

    const validatePaymentDetails = (): boolean => {
        if (paymentMethod === 'Card') {
            if (!cardHolderName.trim() || cardNumber.length !== 16 || cardExpiry.length !== 4 || cardCvc.length !== 3) {
                Alert.alert("Missing Details", "Please enter valid card details: name, 16-digit number, MMYY expiry, and 3-digit CVC.");
                return false;
            }
        } else if (paymentMethod === 'MobileMoney') {
            if (!mobileRefId || mobileNumber.length !== 10) {
                Alert.alert("Missing Details", "Please select a mobile operator and enter a valid 10-digit mobile number.");
                return false;
            }
        }
        return true;
    };

    const handleRepaymentProcess = async () => {
        if (!validatePaymentDetails()) return;

        setIsProcessing(true);
        const repaymentPayload = {
            loan_id: loanId,
            amount: numericAmount,
            payment_method: paymentMethod,
            payment_details: paymentMethod === 'Card' 
                ? { card_number: cardNumber, expiry: cardExpiry, cvc: cardCvc, card_holder_name: cardHolderName } 
                : { phone_number: mobileNumber, operator_ref_id: mobileRefId }
        };

        try {
            const response = await submitRepayment(repaymentPayload);
            if (response.status) {
                const statusType = response.status === 'success' ? 'success' : 'info';
                Toast.show({ 
                    type: statusType, 
                    text1: statusType === 'success' ? 'Repayment Successful' : `${response.status}`, 
                    text2: response.message || `You have successfully repaid ${formatCurrency(numericAmount)}.`,
                });
                
                if (paymentMethod === 'Card' && response.data?.redirect_url) {
                    Alert.alert("Payment Redirect", `Simulating opening 3D Secure URL: ${response.data.redirect_url}`);
                }

                onPaymentSuccess(); 
                onClose(); 
            } else {
                throw new Error(response.message || "Unknown error during repayment processing.");
            }
        } catch (error: any) {
            Toast.show({ type: 'error', text1: 'Repayment Failed', text2: error.message || "Could not process your repayment." });
        } finally {
            setIsProcessing(false);
        }
    };
    
    return (
        <View style={{ flex: 1 }}>
            <ScrollView contentContainerStyle={modalStyles.contentScroll}>
                <View style={modalStyles.paymentTabs}>
                    <PaymentTab 
                        title="Card Payment" 
                        iconName="credit-card-outline" 
                        active={paymentMethod === 'Card'} 
                        onPress={() => setPaymentMethod('Card')} 
                    />
                    <PaymentTab 
                        title="Mobile Money" 
                        iconName="cellphone" 
                        active={paymentMethod === 'MobileMoney'} 
                        onPress={() => setPaymentMethod('MobileMoney')} 
                    />
                </View>
                
                {paymentMethod === 'Card' ? (
                    <CardPaymentForm 
                        holderName={cardHolderName} 
                        setHolderName={setCardHolderName}
                        number={cardNumber}
                        setNumber={handleCardNumberChange}
                        expiry={cardExpiry}
                        setExpiry={handleCardExpiryChange}
                        cvc={cardCvc}
                        setCvc={handleCardCVCChange}
                    />
                ) : (
                    <MobileMoneyPaymentForm 
                        providers={providers}
                        mobileNumber={mobileNumber}
                        setMobileNumber={handleMobileNumberChange}
                        mobileRefId={mobileRefId}
                        handleOperatorPress={handleOperatorPress}
                        isProvidersLoading={isProvidersLoading}
                    />
                )}
                
                <View style={{ height: 40 }} />
            </ScrollView>
            <View style={modalStyles.fixedBottomBar}>
                <TouchableOpacity 
                    style={[modalStyles.processButton, { opacity: isProcessing ? 0.7 : 1 }]} 
                    onPress={handleRepaymentProcess}
                    disabled={isProcessing}
                >
                    {isProcessing ? (
                        <ActivityIndicator color={SURFACE_WHITE} />
                    ) : (
                        <Text style={modalStyles.processButtonText}>
                            Process Repayment ({formatCurrency(numericAmount)})
                        </Text>
                    )}
                </TouchableOpacity>
            </View>
        </View>
    );
};


interface RepaymentModalProps {
    visible: boolean;
    onClose: () => void;
    loan: LoanDetails;
    onRepaymentSuccess: () => void;
    totalRemainingPrincipal: number;
    nextScheduledPayment: number;
}
const RepaymentModal: React.FC<RepaymentModalProps> = ({ 
    visible, 
    onClose, 
    loan, 
    onRepaymentSuccess,
    totalRemainingPrincipal,
    nextScheduledPayment,
}) => {
    const [step, setStep] = useState<'amount' | 'payment'>('amount');
    const [repaymentAmount, setRepaymentAmount] = useState<string>('');
    const [isProcessing, setIsProcessing] = useState(false);

    const handleRepaymentAmountChange = (text: string) => {
        const cleanText = text.replace(/[^0-9.]/g, '');
        if (cleanText.split('.').length <= 2) {
            setRepaymentAmount(cleanText);
        }
    };

    useEffect(() => {
        if (visible) {
            setStep('amount');
            setRepaymentAmount(nextScheduledPayment > 0 ? nextScheduledPayment.toFixed(0) : ''); 
            setIsProcessing(false);
        }
    }, [visible, nextScheduledPayment]);

    const numericAmount = parseFloat(repaymentAmount) || 0;

    const handleAmountContinue = () => {
        if (numericAmount <= 0) {
            Alert.alert("Invalid Amount", "Please enter a payment amount greater than zero.");
            return;
        }
        if (numericAmount > totalRemainingPrincipal) {
            Alert.alert("Amount Too High", `The maximum amount to pay is the total remaining principal: ${formatCurrency(totalRemainingPrincipal)}.`);
            return;
        }
        setStep('payment');
    };

    return (
        <Modal
            animationType="slide"
            transparent={true}
            visible={visible}
            onRequestClose={onClose}
        >
            <View style={modalStyles.backdrop}>
                <View style={modalStyles.modalView}>
                    <View style={modalStyles.header}>
                        <Text style={modalStyles.headerTitle}>
                            {step === 'amount' ? 'Enter Repayment Amount' : 'Confirm Payment'}
                        </Text>
                        <TouchableOpacity onPress={onClose} style={modalStyles.closeButton}>
                            <Ionicons name="close" size={24} color={TEXT_DARK} />
                        </TouchableOpacity>
                    </View>
                    
                    {step === 'amount' && (
                        <RepaymentAmountForm 
                            loan={loan}
                            repaymentAmount={repaymentAmount}
                            handleRepaymentAmountChange={handleRepaymentAmountChange}
                            handleAmountContinue={handleAmountContinue}
                            totalRemainingPrincipal={totalRemainingPrincipal}
                            nextScheduledPayment={nextScheduledPayment}
                        />
                    )}
                    
                    {step === 'payment' && (
                        <RepaymentPaymentDetailsForm 
                            loanId={loan.id}
                            numericAmount={numericAmount}
                            onPaymentSuccess={onRepaymentSuccess}
                            setIsProcessing={setIsProcessing}
                            isProcessing={isProcessing}
                            onClose={onClose}
                        />
                    )}
                </View>
            </View>
        </Modal>
    );
};


// --- REPAYMENT DETAIL MODAL (UPDATED) ---
interface RepaymentDetailModalProps {
    visible: boolean;
    onClose: () => void;
    item: RepaymentScheduleItem | null;
}
const RepaymentDetailModal: React.FC<RepaymentDetailModalProps> = ({ visible, onClose, item }) => {
    if (!item) return null;

    const getStatusStyle = (status: string) => {
        const lowerStatus = status.toLowerCase();
        if (lowerStatus === 'paid') return modalStyles.statusPaid;
        if (lowerStatus === 'overdue') return modalStyles.statusDue;
        if (lowerStatus === 'pending' || lowerStatus === 'due') return modalStyles.statusPending;
        return { color: TEXT_DARK };
    };

    const DetailRow = ({ label, value, isCurrency = true, isStatus = false, isTotal = false }: { label: string, value: string, isCurrency?: boolean, isStatus?: boolean, isTotal?: boolean }) => (
        <View style={modalStyles.detailModalRow}>
            <Text style={[modalStyles.detailModalLabel, isTotal && {fontWeight: '700', color: THEME_PRIMARY}]}>{label}</Text>
            <Text style={[
                modalStyles.detailModalValue, 
                isStatus && getStatusStyle(value),
                isTotal && {fontWeight: '700', color: THEME_PRIMARY}
            ]}>
                {isCurrency ? formatCurrency(value) : value}
            </Text>
        </View>
    );
    
    // Scheduled Principal Calculation (approximation for detailed view)
    const scheduledPrincipal = item.scheduled_amount - item.interest_paid - item.fee_paid;

    return (
        <Modal
            animationType="slide"
            transparent={true}
            visible={visible}
            onRequestClose={onClose}
        >
            <View style={modalStyles.backdrop}>
                <View style={modalStyles.modalView}>
                    <View style={modalStyles.header}>
                        <Text style={modalStyles.headerTitle}>Installment #{item.installment_number} Summary</Text>
                        <TouchableOpacity onPress={onClose} style={modalStyles.closeButton}>
                            <Ionicons name="close" size={24} color={TEXT_DARK} />
                        </TouchableOpacity>
                    </View>
                    <ScrollView contentContainerStyle={modalStyles.contentScroll}>
                        <DetailRow label="Status" value={item.status} isCurrency={false} isStatus={true} />
                        <DetailRow label="Due Date" value={item.due_date.substring(0, 10)} isCurrency={false} />
                        <DetailRow label="Payment Date" value={item.payment_date ? item.payment_date.substring(0, 10) : 'N/A'} isCurrency={false} />
                        
                        <View style={modalStyles.breakdownSection}>
                            <Text style={modalStyles.breakdownTitle}>Scheduled Breakdown</Text>
                            <DetailRow label="Principal" value={scheduledPrincipal.toString()} />
                            <DetailRow label="Interest" value={item.interest_paid.toString()} />
                            <DetailRow label="Fees/Taxes" value={item.fee_paid.toString()} />
                            <View style={modalStyles.divider} />
                            <DetailRow label="Scheduled Total" value={item.scheduled_amount.toString()} isTotal={true} />
                        </View>

                        <View style={modalStyles.breakdownSection}>
                            <Text style={modalStyles.breakdownTitle}>Actual Paid Amounts</Text>
                            <DetailRow label="Principal Paid" value={item.principal_paid.toString()} />
                            <DetailRow label="Interest Paid" value={item.interest_paid.toString()} />
                            <DetailRow label="Fee Paid" value={item.fee_paid.toString()} />
                        </View>
                        
                        <View style={{ height: 40 }} />
                    </ScrollView>
                </View>
            </View>
        </Modal>
    );
};


// --- MAIN SCREEN COMPONENTS (UPDATED HELPERS) ---

const renderRiskBadge = (risk: string) => {
    let color = RISK_A;
    if (risk === 'B') color = RISK_B;
    if (risk === 'C' || risk === 'D') color = RISK_C;
    
    return (
        <Text style={[styles.riskBadge, { backgroundColor: color + '20', color: color }]}>
            {risk} Risk
        </Text>
    );
};

// UPDATED: Card-based Repayment Row for the main screen
const RepaymentScheduleCard: React.FC<{ item: RepaymentScheduleItem; onPress: (item: RepaymentScheduleItem) => void; }> = ({ item, onPress }) => {
    const getStatusStyle = (status: string) => {
        const lowerStatus = status.toLowerCase();
        let color = TEXT_DARK;
        if (lowerStatus === 'paid') color = ACCENT_SUCCESS;
        else if (lowerStatus === 'overdue') color = ACCENT_DANGER;
        else if (lowerStatus === 'pending' || lowerStatus === 'due') color = THEME_PRIMARY;

        return { 
            backgroundColor: color + '15', 
            color: color 
        };
    };

    return (
        <TouchableOpacity style={styles.repaymentCard} onPress={() => onPress(item)}>
            <Text style={styles.repaymentNumber}>#{item.installment_number}</Text>
            <View style={styles.repaymentInfo}>
                <Text style={styles.repaymentDate}>Due: {item.due_date.substring(0, 10)}</Text>
                <Text style={styles.repaymentAmount}>{formatCurrency(item.scheduled_amount)}</Text>
            </View>
            <Text style={[styles.repaymentStatus, getStatusStyle(item.status)]}>
                {item.status}
            </Text>
            <Ionicons name="chevron-forward" size={20} color={TEXT_MUTED} style={{ marginLeft: 5 }} />
        </TouchableOpacity>
    );
};


// =========================================================
// --- MAIN SCREEN COMPONENT ---
// =========================================================

export default function LoanDetailScreen() {
    const { id } = useLocalSearchParams();
    const loanId = Array.isArray(id) ? id[0] : id;

    const { user } = useAuth();
    const [loan, setLoan] = useState<LoanDetails | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isModalVisible, setIsModalVisible] = useState(false);
    const [isRepaymentModalVisible, setIsRepaymentModalVisible] = useState(false); 
    const [selectedRepayment, setSelectedRepayment] = useState<RepaymentScheduleItem | null>(null); // NEW: For detail modal

    const amountRemaining = useMemo(() => {
        if (!loan) return 0;
        return Math.max(0, loan.amount_requested - loan.amount_funded);
    }, [loan]);

    const isFunded = amountRemaining <= 0;

    const handleInvestmentSuccess = () => {
        fetchLoanData(); 
        setIsModalVisible(false);
    };

    const handleRepaymentSuccess = () => { 
        fetchLoanData(); 
        setIsRepaymentModalVisible(false);
    };

    const fetchLoanData = useCallback(async () => {
        if (!loanId) return;

        setIsLoading(true);
        try {
            const axiosResponse = await fetchMarketLoanDetails(loanId); 
            const responseBody = axiosResponse.data;
            const apiPayload = responseBody?.data || responseBody;

            if (!apiPayload || !apiPayload.loan) {
                throw new Error("Invalid API response structure or missing loan data.");
            }

            const apiLoanData = (apiPayload.loan as any);

            const calculatedFunded = apiLoanData.total_invested_calculated || apiLoanData.amount_funded;

            const descriptionToUse = apiLoanData.description || 
                `This loan for ${apiLoanData.purpose} will allow the borrower, ${apiLoanData.borrower_name || 'a private individual'}, to achieve a significant personal or business goal. The repayment is structured over ${apiLoanData.term_months} months with a strong credit review process.`;

            const fullLoanData: LoanDetails = {
                ...apiLoanData, 
                id: apiLoanData.id.toString(),
                amount_funded: calculatedFunded, 
                description: descriptionToUse,
                repayment_schedule: apiLoanData.repayment_schedule || [], 
            };

            setLoan(fullLoanData);
        } catch (error) {
            console.error("Failed to fetch loan details:", error);
            Toast.show({ type: 'error', text1: 'Error', text2: 'Failed to load loan details.' });
        } finally {
            setIsLoading(false);
        }
    }, [loanId]);

    useEffect(() => {
        fetchLoanData();
    }, [fetchLoanData]);

    const handleCancelLoan = async () => { 
        Alert.alert(
            "Confirm Cancellation",
            "Are you sure you want to cancel this loan request? This action cannot be undone.",
            [
                { text: "No, Keep Loan", style: "cancel" },
                {
                    text: "Yes, Cancel",
                    style: "destructive",
                    onPress: async () => {
                        setIsLoading(true); 
                        try {
                            const response = await cancelLoan(loanId);
                            if (response.status === 'success') {
                                Toast.show({ type: 'success', text1: 'Loan Cancelled', text2: response.message || 'Your loan request has been successfully cancelled.' });
                                router.back(); 
                            } else {
                                Toast.show({ type: 'error', text1: 'Cancellation Failed', text2: response.message || 'There was an error cancelling the loan.' });
                            }
                        } catch (error) {
                            Toast.show({ type: 'error', text1: 'API Error', text2: 'Could not connect to server to cancel loan.' });
                        } finally {
                            setIsLoading(false);
                        }
                    }
                }
            ]
        );
    };

    const handleRepaymentRowPress = (item: RepaymentScheduleItem) => {
        setSelectedRepayment(item);
    };

    // --- RENDER HELPERS ---

    // NEW: Loan Details section as requested
    const renderLoanDetails = () => (
        <View style={styles.summaryCard}>
            <Text style={[styles.summaryTitle, { marginBottom: 15 }]}>Loan Terms</Text>
            <View style={styles.detailRow}>
                <View style={styles.detailItem}>
                    <Text style={styles.detailLabel}>Term</Text>
                    <Text style={styles.detailValue}>{loan!.term_months} Months</Text>
                </View>
                <View style={styles.detailItem}>
                    <Text style={styles.detailLabel}>APR</Text>
                    <Text style={styles.detailValue}>{loan!.annual_percentage_rate.toFixed(1)}%</Text>
                </View>
                <View style={styles.detailItem}>
                    <Text style={styles.detailLabel}>Deadline</Text>
                    <Text style={styles.detailValue}>{loan!.funding_deadline.substring(0, 10)}</Text>
                </View>
            </View>
        </View>
    );

    // UPDATED: Repayment Schedule section to use list design
    const renderRepaymentSchedule = () => {
        if (loan!.repayment_schedule.length === 0) {
            return (
                <View style={styles.summaryCard}>
                    <Text style={styles.detailText}>The repayment schedule will be generated once the loan is fully funded and disbursed.</Text>
                </View>
            );
        }

        return (
            <View style={[styles.summaryCard, styles.repaymentListContainer]}>
                {loan!.repayment_schedule.map((item, index) => (
                    <RepaymentScheduleCard 
                        key={item.id || index} 
                        item={item} 
                        onPress={handleRepaymentRowPress} 
                    />
                ))}
                <Text style={[styles.detailText, { marginTop: 10, textAlign: 'center' }]}>
                    Tap an installment card for full breakdown.
                </Text>
            </View>
        );
    };

    if (isLoading || !loan) {
        return (
            <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={THEME_PRIMARY} />
                <Text style={{ marginTop: 10, color: TEXT_MUTED }}>Loading loan details...</Text>
            </View>
        );
    }
    
    if (!user) {
        return (
            <View style={styles.loadingContainer}>
                <Text style={{ fontSize: 16, color: TEXT_DARK }}>Please log in to view loan details.</Text>
            </View>
        );
    }

    const progress = (loan.amount_requested > 0) ? loan.amount_funded / loan.amount_requested : 0;
    const progressBarWidth = `${Math.min(progress * 100, 100)}%`;
    
    const isBorrower = user?.profile_type === 'borrower' && user.id === loan.borrower_id;
    const isLender = user?.profile_type === 'lender';
    const isLoanPending = loan.status.toLowerCase() === 'pending' && loan.amount_funded === 0;
    const isLoanActive = loan.status.toLowerCase() === 'active';

    return (
        <View style={styles.fullScreen}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                    <Ionicons name="arrow-back" size={24} color={SURFACE_WHITE} />
                </TouchableOpacity>
                <Text style={styles.headerTitle} numberOfLines={1}>{loan.purpose}</Text>
                <View style={{ width: 24 }} />
            </View>

            <ScrollView contentContainerStyle={styles.container}>
                {/* 1. Loan Summary Card */}
                <View style={styles.summaryCard}>
                    <View style={styles.summaryHeader}>
                        <Text style={styles.summaryTitle} numberOfLines={2}>{loan.purpose}</Text>
                        {renderRiskBadge(loan.risk_rating)}
                    </View>
                    <View style={styles.progressBarContainer}>
                        <View style={[styles.progressBar, { width: progressBarWidth }]} />
                    </View>
                    <Text style={styles.progressText}>
                        {formatCurrency(loan.amount_funded, true)} of {formatCurrency(loan.amount_requested, true)} Funded
                    </Text>
                    <View style={styles.detailRow}>
                        <View style={styles.detailItem}>
                            <Text style={styles.detailLabel}>Funded Amount</Text>
                            <Text style={styles.detailValue}>{formatCurrency(loan.amount_funded)}</Text>
                        </View>
                        <View style={styles.detailItem}>
                            <Text style={styles.detailLabel}>Status</Text>
                            <Text style={[styles.detailValue, { color: isFunded ? ACCENT_SUCCESS : THEME_PRIMARY }]}>{loan.status}</Text>
                        </View>
                    </View>
                </View>

                {/* 2. Loan Details Card (New Section) */}
                {renderLoanDetails()}

                {/* 3. Loan Description */}
                <Text style={styles.sectionTitle}>Loan Description</Text>
                <View style={styles.summaryCard}>
                    <Text style={styles.bioText}>{loan.description}</Text>
                </View>

                {/* 5. Repayment Schedule Section (Updated List Design) */}
                <Text style={styles.sectionTitle}>Repayment Schedule</Text>
                {renderRepaymentSchedule()}
                
                <View style={{ height: 100 }} /> 
            </ScrollView>

            {/* Bottom Bar: Lender (Invest) */}
            {isLender && !isFunded && ( 
                <View style={styles.bottomBar}>
                    <View style={styles.bottomBarInfo}>
                        <Text style={styles.bottomBarLabel}>Remaining to Fund</Text>
                        <Text style={styles.bottomBarValue}>{formatCurrency(amountRemaining)}</Text>
                    </View>
                    <TouchableOpacity 
                        style={styles.investButton} 
                        onPress={() => setIsModalVisible(true)}
                    >
                        <Text style={styles.investButtonText}>Invest Now</Text>
                    </TouchableOpacity>
                </View>
            )}

            {/* Bottom Bar: Borrower (Cancel Loan) */}
            {isBorrower && isLoanPending && ( 
                <View style={styles.bottomBar}>
                    <View style={styles.bottomBarInfo}>
                        <Text style={[styles.bottomBarLabel, { color: TEXT_DARK, fontSize: 16, fontWeight: '500' }]}>Loan Status: Pending</Text>
                        <Text style={[styles.bottomBarValue, { fontSize: 14 }]}>Cancel before funding.</Text>
                    </View>
                    <TouchableOpacity 
                        style={[styles.investButton, { backgroundColor: ACCENT_DANGER, minWidth: 100 }]}
                        onPress={handleCancelLoan}
                    >
                        <Text style={styles.investButtonText}>Cancel Loan</Text>
                    </TouchableOpacity>
                </View>
            )}

            {/* Bottom Bar: Borrower (Pay Repayment) */}
            {isBorrower && isLoanActive && ( 
                <View style={styles.bottomBar}>
                    <View style={styles.bottomBarInfo}>
                        <Text style={styles.bottomBarLabel}>Remaining Principal</Text>
                        <Text style={styles.bottomBarValue}>
                            {formatCurrency(calculateTotalRemainingPrincipal(loan))}
                        </Text>
                    </View>
                    <TouchableOpacity 
                        style={styles.investButton} 
                        onPress={() => setIsRepaymentModalVisible(true)}
                    >
                        <Text style={styles.investButtonText}>Pay Repayment</Text>
                    </TouchableOpacity>
                </View>
            )}
            
            {/* Modals */}
            {loan && (
                <InvestmentModal 
                    visible={isModalVisible}
                    onClose={() => setIsModalVisible(false)}
                    loan={loan}
                    onInvestmentSuccess={handleInvestmentSuccess}
                    amountRemaining={amountRemaining}
                />
            )}

            {loan && isBorrower && ( 
                <RepaymentModal
                    visible={isRepaymentModalVisible}
                    onClose={() => setIsRepaymentModalVisible(false)}
                    loan={loan}
                    onRepaymentSuccess={handleRepaymentSuccess}
                    totalRemainingPrincipal={calculateTotalRemainingPrincipal(loan)}
                    nextScheduledPayment={getNextScheduledPayment(loan)}
                />
            )}

            {/* NEW: Repayment Detail Modal */}
            <RepaymentDetailModal
                visible={!!selectedRepayment}
                onClose={() => setSelectedRepayment(null)}
                item={selectedRepayment}
            />
            
            <Toast />
        </View>
    );
}