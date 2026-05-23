// File: app/loan/[id].tsx (Refactored to Elegant Business UI using support.tsx theme)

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
    Platform,
} from 'react-native';
import Toast from 'react-native-toast-message'; 
import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons'; 
import { useAuth } from '../../hooks/useAuth'; 
import { 
    fetchMarketLoanDetails, 
    submitInvestment, 
    getMobileMoneyProviders,
    cancelLoan, 
    submitRepayment, 
} from '../../services/api'; 

// --- PREMIUM ELEGANT THEME CONSTANTS (Copied from support.tsx) ---
const { height } = Dimensions.get('window');

const CURRENCY_SYMBOL = 'MK';
const MIN_INVESTMENT = 1000;
const TEXT_DARK='#000';
const THEME_PRIMARY = '#1E3A8A';        // Deep Navy Blue (Primary Brand Accent)
const ACCENT_DANGER = '#D32F2F';        // Red for Logout/Danger/Missed
const ACCENT_GREEN = '#4CAF50';         // Success (Paid)
const ACCENT_AMBER = '#FFC107';         // Warning (Late)
const TEXT_HEADER = '#1F2937';          // Dark Grey for Titles (High Contrast)
const TEXT_BODY = '#4B5563';            // Medium Grey for Labels/Body
const TEXT_MUTED = '#9CA3AF';           // Light Muted Grey
const BACKGROUND_LIGHT = '#F9FAFB';     // Very Light Background
const SURFACE_WHITE = '#FFFFFF';        // Pure White Surfaces
const BORDER_LIGHT = '#E5E7EB';         // Light Border
const SHADOW_COLOR = 'rgba(0, 0, 0, 0.06)'; // Subtle shadow color

// **FIX: Bottom clearance to avoid overlap with sticky bar and bottom navigator/safe area**
const BOTTOM_NAV_CLEARANCE_HEIGHT = Platform.OS === 'ios' ? 120 : 80;

// Risk Colors (Aligned with business theme)
const RISK_A = '#388E3C'; 
const RISK_B = ACCENT_AMBER; 
const RISK_C = ACCENT_DANGER; 
const RISK_D = ACCENT_DANGER; 

// --- INTERFACE DEFINITIONS ---
interface RepaymentScheduleItem {
    id: number;
    installment_number: number;
    scheduled_amount: number;
    due_date: string;
    principal_paid: number;
    interest_paid: number;
    fee_paid: number;
    status: 'Scheduled' | 'Paid' | 'Late' | 'Missed' | 'Due' | 'Overdue' | string;
    payment_date: string | null;
}

interface LoanDetails {
    id: string;
    borrower_id: number;
    borrower_name: string;
    // Assuming documents are structured like this
    borrower_documents?: { type: string, url: string }[];
    status: 'Pending' | 'Active' | 'Defaulted' | 'Repaid' | string;
    amount_requested: number; 
    amount_funded: number; 
    annual_percentage_rate: number;
    term_months: number;
    risk_rating: 'A' | 'B' | 'C' | 'D' | string;
    purpose: string;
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
const formatCurrency = (amount: number | string): string => {
    const numericAmount = typeof amount === 'string' ? parseFloat(amount) : amount;
    if (isNaN(numericAmount) || numericAmount < 0) return `${CURRENCY_SYMBOL} 0.00`;
    
    return `${CURRENCY_SYMBOL}${numericAmount.toLocaleString('en-MW', {
        minimumFractionDigits: 2, 
        maximumFractionDigits: 2,
    })}`;
};

const getStatusColor = (status: string, risk?: string): string => {
    const statusLower = status.toLowerCase();
    if (statusLower.includes('paid') || statusLower.includes('repaid')) return ACCENT_GREEN;
    if (statusLower.includes('late') || statusLower.includes('overdue')) return ACCENT_AMBER;
    if (statusLower.includes('missed') || statusLower.includes('defaulted')) return ACCENT_DANGER;
    if (statusLower.includes('pending') || statusLower.includes('scheduled')) return THEME_PRIMARY; 
    
    if (risk) {
        if (risk === 'A') return RISK_A;
        if (risk === 'B') return RISK_B;
        if (risk === 'C' || risk === 'D') return RISK_C;
    }
    return TEXT_MUTED;
};

const calculateTotalRemainingPrincipal = (loanDetails: LoanDetails): number => {
    if (loanDetails.status !== 'Active' && loanDetails.status !== 'Funded') {
        return 0;
    }

    const totalPrincipalPaid = loanDetails.repayment_schedule?.reduce((sum, item) => {
        if (item.status.toLowerCase() === 'paid') {
            return sum + item.principal_paid;
        }
        return sum;
    }, 0) || 0; 

    return Math.max(0, loanDetails.amount_funded - totalPrincipalPaid);
};

const getNextScheduledPayment = (loanDetails: LoanDetails): RepaymentScheduleItem | null => {
    return loanDetails.repayment_schedule?.find(item => item.status.toLowerCase() !== 'paid') || null;
}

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


// --- BASE/HELPER COMPONENTS ---

// Refactored SectionWrapper to adopt the elevated card style
const SectionWrapper: React.FC<{ children: React.ReactNode; style?: object }> = ({ children, style }) => (
    <View style={[styles.sectionContent, style]}>
        {children}
    </View>
);

const ItemSeparator: React.FC<{ leftMargin?: number }> = ({ leftMargin = 20 }) => (
    <View style={[styles.itemSeparator, { marginLeft: leftMargin }]} />
);

// Refactored DetailRow to remove individual borders, relying on ItemSeparator
const DetailRow = ({ label, value, highlightColor }: { label: string, value: string | number, highlightColor?: string }) => (
    <View style={styles.detailRow}>
        <Text style={styles.detailLabel}>{label}</Text>
        <Text style={[styles.detailValue, highlightColor ? { color: highlightColor } : {}]}>{value}</Text>
    </View>
);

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

const RepaymentScheduleCard: React.FC<{ item: RepaymentScheduleItem; onPress: (item: RepaymentScheduleItem) => void; }> = ({ item, onPress }) => {
    const getStatusStyle = (status: string) => {
        const lowerStatus = status.toLowerCase();
        let color = TEXT_HEADER;
        if (lowerStatus === 'paid') color = ACCENT_GREEN;
        else if (lowerStatus === 'late' || lowerStatus === 'overdue') color = ACCENT_AMBER;
        else if (lowerStatus === 'missed' || lowerStatus === 'defaulted') color = ACCENT_DANGER;
        else if (lowerStatus === 'pending' || lowerStatus === 'scheduled') color = THEME_PRIMARY;
        return { backgroundColor: color + '15', color: color };
    };
    
    return (
        <TouchableOpacity style={styles.repaymentCard} onPress={() => onPress(item)} activeOpacity={0.7}>
            <Text style={styles.repaymentNumber}>#{item.installment_number}</Text>
            <View style={styles.repaymentInfo}>
                <Text style={styles.repaymentDate}>Due: {new Date(item.due_date).toLocaleDateString()}</Text>
                <Text style={styles.repaymentAmount}>{formatCurrency(item.scheduled_amount)}</Text>
            </View>
            <Text style={[styles.repaymentStatus, getStatusStyle(item.status)]}>
                {item.status}
            </Text>
            <Ionicons name="chevron-forward-outline" size={20} color={TEXT_MUTED} style={{ marginLeft: 10 }} />
        </TouchableOpacity>
    );
};

// --- MODAL SUB-COMPONENTS (Updated colors) ---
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

const PaymentTab = ({ title, active, onPress, iconName }: { title: string, active: boolean, onPress: () => void, iconName: keyof typeof MaterialCommunityIcons.glyphMap }) => (
    <TouchableOpacity style={[modalStyles.tabButton, active && modalStyles.tabButtonActive]} onPress={onPress} activeOpacity={0.8} >
        <MaterialCommunityIcons name={iconName} size={20} color={active ? THEME_PRIMARY : TEXT_MUTED} style={{ marginRight: 5 }} />
        <Text style={[modalStyles.tabText, active && modalStyles.tabTextActive]}>{title}</Text>
    </TouchableOpacity>
);

// --- MODAL FORMS ---
// ***************************************************************************************
// FIX: HOISTED components OUTSIDE of the modal to prevent re-rendering and losing focus
// ***************************************************************************************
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
const CardPaymentForm: React.FC<CardPaymentFormProps> = React.memo(({
    holderName, setHolderName, number, setNumber, expiry, setExpiry, cvc, setCvc
}) => (
    <View style={modalStyles.formContainer}>
        <Text style={modalStyles.sectionLabel}>Card Holder Name</Text>
        <TextInput 
            style={modalStyles.inputSmall} 
            placeholder="Jane Doe" 
            placeholderTextColor={TEXT_MUTED}
            value={holderName} 
            onChangeText={setHolderName} 
            // FIX: Ensure no unnecessary key or ref changes here, input state is managed by parent
        />
        <Text style={modalStyles.sectionLabel}>Card Number</Text>
        <TextInput 
            style={modalStyles.inputSmall} 
            placeholder="XXXX XXXX XXXX XXXX" 
            placeholderTextColor={TEXT_MUTED}
            value={formatCardNumber(number)} 
            onChangeText={setNumber} 
            keyboardType="numeric" 
            maxLength={19}
            // FIX: Ensure no unnecessary key or ref changes here
        />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <View style={{ flex: 1, marginRight: 10 }}>
                <Text style={modalStyles.sectionLabel}>Expiry (MM/YY)</Text>
                <TextInput 
                    style={modalStyles.inputSmall} 
                    placeholder="MM/YY" 
                    placeholderTextColor={TEXT_MUTED}
                    value={formatCardExpiry(expiry)} 
                    onChangeText={setExpiry} 
                    keyboardType="numeric" 
                    maxLength={5} 
                    // FIX: Ensure no unnecessary key or ref changes here
                />
            </View>
            <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={modalStyles.sectionLabel}>CVC</Text>
                <TextInput 
                    style={modalStyles.inputSmall} 
                    placeholder="CVC" 
                    placeholderTextColor={TEXT_MUTED}
                    value={cvc} 
                    onChangeText={setCvc} 
                    keyboardType="numeric" 
                    maxLength={3}
                    secureTextEntry
                    // FIX: Ensure no unnecessary key or ref changes here
                />
            </View>
        </View>
    </View>
));


interface MobileMoneyPaymentFormProps {
    providers: MobileMoneyProvider[];
    mobileNumber: string;
    setMobileNumber: (text: string) => void;
    mobileRefId: string | null;
    handleOperatorPress: (refId: string) => void;
    isProvidersLoading: boolean;
}
const MobileMoneyPaymentForm: React.FC<MobileMoneyPaymentFormProps> = React.memo(({ 
    providers, mobileNumber, setMobileNumber, mobileRefId, handleOperatorPress, isProvidersLoading 
}) => {
    if (isProvidersLoading) {
        return (
            <View style={{ padding: 20, alignItems: 'center' }}>
                <ActivityIndicator size="small" color={THEME_PRIMARY} />
                <Text style={{ marginTop: 10, color: TEXT_BODY }}>Loading mobile payment options...</Text>
            </View>
        );
    }
    
    return (
        <View style={modalStyles.formContainer}>
            <Text style={modalStyles.sectionLabel}>Select Operator</Text>
            <View style={modalStyles.operatorContainer}>
                {Array.isArray(providers) && providers.length > 0 ? (
                    providers.map(provider => (
                        <TouchableOpacity key={provider.id} style={[ 
                            modalStyles.operatorButton, 
                            provider.ref_id === mobileRefId && modalStyles.operatorButtonActive, 
                        ]} onPress={() => handleOperatorPress(provider.ref_id)} activeOpacity={0.8}>
                            <Text style={[ 
                                modalStyles.operatorText, 
                                provider.ref_id === mobileRefId && modalStyles.operatorTextActive, 
                                { textAlign: 'center' } 
                            ]} numberOfLines={1} > 
                                {provider.name} 
                            </Text>
                        </TouchableOpacity>
                    ))
                ) : (
                    <Text style={[modalStyles.hintText, { backgroundColor: SURFACE_WHITE, flex: 1, color: ACCENT_DANGER }]}>
                         No mobile money providers are available. 
                    </Text>
                )}
            </View>

            <Text style={modalStyles.sectionLabel}>Mobile Number (e.g., 10 Digits)</Text>
            <TextInput 
                style={modalStyles.inputSmall} 
                placeholder="e.g. 0999123456" 
                placeholderTextColor={TEXT_MUTED}
                value={mobileNumber} 
                onChangeText={setMobileNumber} 
                keyboardType="numeric" 
                maxLength={10} 
                // FIX: Ensure no unnecessary key or ref changes here
            />
        </View>
    );
});


// --- MODAL WRAPPER COMPONENTS (InvestmentModal, RepaymentModal, RepaymentDetailModal) ---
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

interface InvestmentModalProps {
    visible: boolean;
    onClose: () => void;
    loan: LoanDetails;
    onInvestmentSuccess: () => void;
    amountRemaining: number;
}
// Investment Modal (Logic preserved, UI updated for theme)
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


interface RepaymentModalProps {
    visible: boolean;
    onClose: () => void;
    loan: LoanDetails;
    onRepaymentSuccess: () => void;
    totalRemainingPrincipal: number;
    nextScheduledPayment: RepaymentScheduleItem | null;
}

// Repayment Modal (Logic preserved, UI updated for theme)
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
        if (lowerStatus === 'late' || lowerStatus === 'overdue') return { color: ACCENT_AMBER };
        if (lowerStatus === 'missed' || lowerStatus === 'defaulted') return modalStyles.statusDue; 
        if (lowerStatus === 'scheduled' || lowerStatus === 'due') return modalStyles.statusPending; 
        return { color: TEXT_HEADER }; 
    };

    const DetailModalRow = ({ label, value, style }: { label: string, value: string | number | null, style?: object }) => (
        <View style={modalStyles.detailModalRow}>
            <Text style={modalStyles.detailModalLabel}>{label}</Text>
            <Text style={[modalStyles.detailModalValue, style]}>{value ? value : 'N/A'}</Text>
        </View>
    );

    return (
        <Modal animationType="slide" transparent={true} visible={visible} onRequestClose={onClose} >
            <View style={modalStyles.backdrop}>
                <View style={[modalStyles.modalView, { height: height * 0.5 }]}>
                    <View style={modalStyles.header}>
                        <Text style={modalStyles.headerTitle}>Installment #{item.installment_number} Details</Text>
                        <TouchableOpacity onPress={onClose} style={modalStyles.closeButton}>
                            <Ionicons name="close" size={24} color={TEXT_HEADER} />
                        </TouchableOpacity>
                    </View>

                    <ScrollView contentContainerStyle={modalStyles.contentScroll}>
                        <DetailModalRow label="Scheduled Due Date" value={new Date(item.due_date).toLocaleDateString()} />
                        <DetailModalRow label="Status" value={item.status} style={getStatusStyle(item.status)} />
                        {item.payment_date && <DetailModalRow label="Payment Date" value={new Date(item.payment_date).toLocaleDateString()} />}

                        <View style={modalStyles.breakdownSection}>
                            <Text style={modalStyles.breakdownTitle}>Scheduled Amount</Text>
                            <DetailModalRow label="Total Scheduled" value={formatCurrency(item.scheduled_amount)} style={{ color: THEME_PRIMARY }} />
                        </View>
                        
                        <View style={modalStyles.breakdownSection}>
                            <Text style={modalStyles.breakdownTitle}>Amounts Paid</Text>
                            <DetailModalRow label="Principal Paid" value={formatCurrency(item.principal_paid)} />
                            <DetailModalRow label="Interest Paid" value={formatCurrency(item.interest_paid)} />
                            <DetailModalRow label="Fee Paid" value={formatCurrency(item.fee_paid)} />
                        </View>
                        
                        <View style={{ height: 40 }} />
                    </ScrollView>
                </View>
            </View>
        </Modal>
    );
};


// --- MAIN SCREEN COMPONENT ---
const LoanDetailScreen = () => {
    const params = useLocalSearchParams();
    const { token, user } = useAuth();
    
    const rawId = params.id;
    const loanId = (Array.isArray(rawId) ? rawId[0] : rawId) ?? null;
    
    const [loan, setLoan] = useState<LoanDetails | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [selectedRepayment, setSelectedRepayment] = useState<RepaymentScheduleItem | null>(null); // For Repayment Detail Modal
    const [isInvestmentModalVisible, setIsInvestmentModalVisible] = useState(false); 
    const [isRepaymentModalVisible, setIsRepaymentModalVisible] = useState(false); 

    const amountRemaining = useMemo(() => {
        if (!loan) return 0;
        return Math.max(0, loan.amount_requested - loan.amount_funded);
    }, [loan]);

    const totalRemainingPrincipal = useMemo(() => {
        if (!loan) return 0;
        return calculateTotalRemainingPrincipal(loan);
    }, [loan]);

    const nextScheduledPayment = useMemo(() => {
        if (!loan) return null;
        return getNextScheduledPayment(loan);
    }, [loan]);


    const fetchLoanData = useCallback(async () => {
        if (!loanId || !token) {
            setIsLoading(false);
            return;
        }

        setIsLoading(true);
        try {
            const idString = loanId.toString(); 
            const apiData = await fetchMarketLoanDetails(idString);
            const apiLoanData=apiData.data.loan;
            // Simulate calculation/data structure mapping for consistency
            const calculatedFunded = apiLoanData.amount_funded || 0;
            const descriptionToUse = apiLoanData.description || `This loan, requested by ${apiLoanData.borrower_name}, is structured over ${apiLoanData.term_months} months with a strong credit review process.`;
            
            const fullLoanData: LoanDetails = {
                ...apiLoanData,
                id: apiLoanData.id.toString(),
                amount_funded: calculatedFunded,
                description: descriptionToUse,
                repayment_schedule: apiLoanData.repayment_schedule || [],
            };
            
            setLoan(fullLoanData);
        } catch (error: any) {
            console.error("Failed to fetch loan details:", error);
            Toast.show({ type: 'error', text1: 'Error', text2: error.response?.data?.message || 'Failed to load loan details.' });
        } finally {
            setIsLoading(false);
        }
    }, [loanId, token]);

    // Handle Loan Cancellation
    const handleCancelLoan = useCallback(() => {
        Alert.alert(
            "Confirm Cancellation",
            "Are you sure you want to cancel this loan request? This action cannot be undone.",
            [
                { text: "No", style: "cancel" },
                { 
                    text: "Yes, Cancel", 
                    style: "destructive", 
                    onPress: async () => {
                        setIsLoading(true); 
                        try {
                            const response = await cancelLoan(loanId!.toString());
                            if (response.status === 'success' || response.data?.status === 'cancelled') {
                                Toast.show({ type: 'success', text1: 'Loan Cancelled', text2: 'The loan request has been successfully cancelled.' });
                                router.back(); 
                            } else {
                                throw new Error(response.message || "Failed to cancel loan.");
                            }
                        } catch (error: any) {
                            Toast.show({ type: 'error', text1: 'Cancellation Failed', text2: error.message || 'Could not process loan cancellation.' });
                        } finally {
                            setIsLoading(false);
                            fetchLoanData(); 
                        }
                    } 
                },
            ]
        );
    }, [loanId, fetchLoanData]);
    
    useEffect(() => {
        fetchLoanData();
    }, [fetchLoanData]);

    const handleActionSuccess = () => {
        setIsInvestmentModalVisible(false);
        setIsRepaymentModalVisible(false);
        fetchLoanData(); // Refresh data
    };
    
    const handleRepaymentRowPress = (item: RepaymentScheduleItem) => {
        setSelectedRepayment(item);
    };

    if (isLoading) {
        return <ActivityIndicator size="large" color={THEME_PRIMARY} style={styles.loadingContainer} />;
    }
    
    if (!loan) {
        return (
            <View style={styles.errorContainer}>
                <Text style={styles.errorTextHeader}>Could Not Load Loan</Text>
                <Text style={styles.errorText}>Loan details could not be retrieved. Please try again later.</Text>
                <TouchableOpacity onPress={() => router.back()} style={styles.errorGoBackButton}>
                    <Text style={styles.errorGoBackText}>Go Back</Text>
                </TouchableOpacity>
            </View>
        );
    }
    
    // Determine user roles and loan status for actions
    const isBorrower = user?.profile_type === 'borrower' && user.id === loan.borrower_id;
    const isLender = user?.profile_type === 'lender';
    
    const isInvestmentAvailable = loan.status.toLowerCase() === 'pending' && amountRemaining > 0 && isLender;
    const isRepaymentDue = (loan.status.toLowerCase() === 'active' || loan.status.toLowerCase() === 'funded') && isBorrower && totalRemainingPrincipal > 0;
    
    // Cancelation logic
    const isCancelable = loan.status.toLowerCase() === 'pending' && isBorrower; 
    
    const completionPercentage = (loan.amount_requested > 0) ? loan.amount_funded / loan.amount_requested * 100 : 0;
    const progressBarWidth = `${Math.min(completionPercentage, 100)}%`;

    // --- RENDER HELPERS ---
    
    // Refactored: Header Placeholder now uses the Navy Blue theme style
    const renderHeaderPlaceholder = () => (
        <View style={styles.header}>
            <TouchableOpacity 
                onPress={() => router.back()} 
                style={styles.backButton}
                hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }} // Increase touchable area
            >
                <Ionicons name="arrow-back" size={26} color={styles.headerTitleStyle.color} />
            </TouchableOpacity>
            <View style={styles.headerTextContainer}>
                <Text style={styles.headerTitleStyle}>Loan Details</Text>
                <Text style={styles.loanIdTextStyle}>ID: {loan?.id ?? '...'}</Text>
            </View>
        </View>
    );

    const renderLoanDetails = () => (
        <SectionWrapper style={styles.summaryCard}>
            <View style={styles.summaryHeader}>
                <Text style={styles.summaryTitle} numberOfLines={2}>{loan.purpose}</Text>
                {renderRiskBadge(loan.risk_rating)}
            </View>

            <View style={styles.progressBarContainer}>
                <View style={[styles.progressBar, { width: progressBarWidth, backgroundColor: getStatusColor(loan.status, loan.risk_rating) }]} />
            </View>
            <Text style={styles.progressText}>
                {formatCurrency(loan.amount_funded)} funded of {formatCurrency(loan.amount_requested)} ({completionPercentage.toFixed(1)}%)
            </Text>

            <View style={styles.detailRowMainMetrics}>
                <View style={styles.detailItem}>
                    <Text style={styles.detailLabel}>APR</Text>
                    <Text style={[styles.detailValueMetric, { color: getStatusColor('A', loan.risk_rating) }]}>{loan.annual_percentage_rate.toFixed(2)}%</Text>
                </View>
                <View style={styles.detailItem}>
                    <Text style={styles.detailLabel}>Term</Text>
                    <Text style={styles.detailValueMetric}>{loan.term_months} Mths</Text>
                </View>
                <View style={styles.detailItem}>
                    <Text style={styles.detailLabel}>Deadline</Text>
                    <Text style={styles.detailValueMetric}>{new Date(loan.funding_deadline).toLocaleDateString()}</Text>
                </View>
            </View>
        </SectionWrapper>
    );

    // Refactored: Uses ItemSeparator for clean look inside the card
    const renderBorrowerInfo = () => (
        <SectionWrapper>
            <DetailRow label="Borrower" value={loan.borrower_name} />
            <ItemSeparator leftMargin={18} />
            <DetailRow 
                label="Loan Status" 
                value={loan.status} 
                highlightColor={getStatusColor(loan.status)} 
            />
            <ItemSeparator leftMargin={18} />
            {nextScheduledPayment && (
                <>
                    <DetailRow 
                        label="Next Payment" 
                        value={`${new Date(nextScheduledPayment.due_date).toLocaleDateString()} (${formatCurrency(nextScheduledPayment.scheduled_amount)})`} 
                        highlightColor={getStatusColor(nextScheduledPayment.status)}
                    />
                    <ItemSeparator leftMargin={18} />
                </>
            )}
            {/* Description as a separate, full-width item */}
            <View style={styles.descriptionContainer}>
                <Text style={styles.descriptionHeader}>Description</Text>
                <Text style={styles.descriptionText}>{loan.description}</Text>
            </View>
        </SectionWrapper>
    );

    // Refactored: Uses ItemSeparator for clean look inside the card
    const renderRepaymentSchedule = () => (
        <SectionWrapper style={{ paddingVertical: 0 }}>
            {loan.repayment_schedule && loan.repayment_schedule.length > 0 ? (
                loan.repayment_schedule
                    .sort((a, b) => a.installment_number - b.installment_number)
                    .map((item, index, arr) => (
                        <React.Fragment key={item.id}>
                            <RepaymentScheduleCard item={item} onPress={handleRepaymentRowPress} />
                            {index < arr.length - 1 && <ItemSeparator leftMargin={18} />}
                        </React.Fragment>
                    ))
            ) : (
                <Text style={styles.emptyText}>Repayment schedule not yet generated.</Text>
            )}
        </SectionWrapper>
    );

    // Refactored: Uses ItemSeparator for clean look inside the card
    const renderDocuments = () => (
        <SectionWrapper style={{ paddingHorizontal: 0, paddingVertical: 0 }}>
            {loan.borrower_documents && loan.borrower_documents.length > 0 ? (
                loan.borrower_documents.map((doc, index, arr) => (
                    <React.Fragment key={index}>
                        <TouchableOpacity 
                            style={styles.documentLinkContainer} // Use a container with padding
                            onPress={() => Linking.openURL(doc.url)}
                            activeOpacity={0.7}
                        >
                            <Feather name="file-text" size={18} color={THEME_PRIMARY} />
                            <Text style={styles.documentText}> {doc.type}</Text>
                            <Feather name="download" size={16} color={THEME_PRIMARY} style={{ marginLeft: 'auto' }} />
                        </TouchableOpacity>
                        {index < arr.length - 1 && <ItemSeparator leftMargin={18} />}
                    </React.Fragment>
                ))
            ) : (
                <Text style={styles.emptyText}>No supporting documents available.</Text>
            )}
        </SectionWrapper>
    );

    const hasPrimaryAction = isInvestmentAvailable || isRepaymentDue;
    const needsTwoButtons = hasPrimaryAction && isCancelable;

    return (
        <View style={styles.fullScreen}>
            
            {/* Header matches support.tsx style */}
            {renderHeaderPlaceholder()}

            <ScrollView contentContainerStyle={styles.scrollContent}>
                
                {/* 1. KEY LOAN DETAILS */}
                <Text style={styles.sectionHeaderTitle}>Funding Summary</Text>
                {renderLoanDetails()}

                {/* 2. BORROWER INFO & DESCRIPTION */}
                <Text style={styles.sectionHeaderTitle}>Loan & Borrower Details</Text>
                {renderBorrowerInfo()}
                
                {/* 3. REPAYMENT SCHEDULE */}
                <Text style={styles.sectionHeaderTitle}>Repayment Schedule ({loan.repayment_schedule?.length || 0} Installments)</Text>
                {renderRepaymentSchedule()}
                
                {/* 4. BORROWER DOCUMENTS */}
                <Text style={styles.sectionHeaderTitle}>Borrower Documents</Text>
                {renderDocuments()}

                {/* FIX: Use the calculated clearance height to push the scroll view content above the sticky action bar and bottom navigator */}
                <View style={{ height: BOTTOM_NAV_CLEARANCE_HEIGHT }} /> 
            </ScrollView>

            {/* FIXED: STICKY ACTION BUTTONS */}
            {(hasPrimaryAction || isCancelable) && (
                <View style={styles.actionButtonContainer}>
                    {/* Info Bar (Only visible if a primary action exists) */}
                    {hasPrimaryAction && (
                        <View style={styles.bottomBarInfo}>
                            <Text style={styles.bottomBarLabel}>
                                {isInvestmentAvailable ? 'Remaining to Fund:' : 'Remaining Principal:'}
                            </Text>
                            <Text style={styles.bottomBarValue}>
                                {formatCurrency(isInvestmentAvailable ? amountRemaining : totalRemainingPrincipal)}
                            </Text>
                        </View>
                    )}

                    {/* Primary Action Button (Invest or Repay) */}
                    {isInvestmentAvailable && (
                        <TouchableOpacity 
                            style={[styles.investButton, needsTwoButtons ? styles.primaryActionButtonHalf : styles.primaryActionButtonFull]} 
                            onPress={() => setIsInvestmentModalVisible(true)}
                        >
                            <Text style={styles.investButtonText}>Invest Now</Text>
                        </TouchableOpacity>
                    )}
                    
                    {isRepaymentDue && (
                        <TouchableOpacity 
                            style={[styles.payRepaymentButton, needsTwoButtons ? styles.primaryActionButtonHalf : styles.primaryActionButtonFull]} 
                            onPress={() => setIsRepaymentModalVisible(true)}
                        >
                            <Text style={styles.investButtonText}>Make Repayment</Text>
                        </TouchableOpacity>
                    )}

                    {/* Secondary Action (Cancel) - Appears next to primary, or as the only button */}
                    {isCancelable && (
                        <TouchableOpacity 
                            style={[
                                styles.cancelButton, 
                                hasPrimaryAction ? styles.secondaryCancelButton : styles.mainCancelButton
                            ]} 
                            onPress={handleCancelLoan}
                        >
                             {hasPrimaryAction ? (
                                <Feather name="x-circle" size={24} color={ACCENT_DANGER} />
                             ) : (
                                <Text style={styles.cancelButtonText}>Cancel Loan</Text>
                             )}
                        </TouchableOpacity>
                    )}
                </View>
            )}
            
            {/* Modals Maintained */}
            {loan && (
                <InvestmentModal 
                    visible={isInvestmentModalVisible}
                    onClose={() => setIsInvestmentModalVisible(false)}
                    loan={loan}
                    onInvestmentSuccess={handleActionSuccess}
                    amountRemaining={amountRemaining}
                />
            )}

            {loan && isBorrower && ( 
                <RepaymentModal
                    visible={isRepaymentModalVisible}
                    onClose={() => setIsRepaymentModalVisible(false)}
                    loan={loan}
                    onRepaymentSuccess={handleActionSuccess}
                    totalRemainingPrincipal={totalRemainingPrincipal}
                    nextScheduledPayment={nextScheduledPayment}
                />
            )}

            <RepaymentDetailModal
                visible={!!selectedRepayment}
                onClose={() => setSelectedRepayment(null)}
                item={selectedRepayment}
            />
            
            <Toast />
        </View>
    );
}


// --- REFACTORED STYLES ---
const styles = StyleSheet.create({
    fullScreen: { flex: 1, backgroundColor: BACKGROUND_LIGHT },
    loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    errorContainer: { flex: 1, padding: 20, justifyContent: 'center', alignItems: 'center', backgroundColor: BACKGROUND_LIGHT },
    errorTextHeader: { fontSize: 20, fontWeight: 'bold', color: ACCENT_DANGER, marginBottom: 10 },
    errorText: { fontSize: 16, color: TEXT_BODY, textAlign: 'center' },
    errorGoBackButton: {
        marginTop: 20,
        paddingHorizontal: 20,
        paddingVertical: 10,
        backgroundColor: THEME_PRIMARY,
        borderRadius: 8,
    },
    errorGoBackText: { color: SURFACE_WHITE, fontWeight: '600' },

    // REFACTORED: Header Placeholder Styles (Matches support.tsx)
    header: {
        paddingTop: 55, 
        paddingBottom: 20,
        paddingHorizontal: 25,
        backgroundColor: THEME_PRIMARY,
        flexDirection: 'row', // Added to align back button and text
        alignItems: 'center', // Added for vertical alignment
    },
    headerTextContainer: {
        marginLeft: 15, // Space between back button and text
        flex: 1,
    },
    backButton: {
        // Keeps the button size contained and aligns it
        padding: 5, 
    },
    headerTitleStyle: {
        fontSize: 24, 
        fontWeight: '800', 
        color: SURFACE_WHITE,
    },
    loanIdTextStyle: { 
        fontSize: 14, 
        color: SURFACE_WHITE, 
        opacity: 0.8,
        fontWeight: '500', 
        marginTop: 5,
    },
    scrollContent: { paddingVertical: 20, paddingHorizontal: 20, },

    // REFACTORED: Card/Wrapper Styles (Elegant Shadowed Card from support.tsx)
    sectionContent: {
        backgroundColor: SURFACE_WHITE,
        borderRadius: 15, 
        overflow: 'hidden',
        marginBottom: 25,
        shadowColor: SHADOW_COLOR,
        shadowOffset: { width: 0, height: 4 }, 
        shadowOpacity: 1,
        shadowRadius: 8,
        elevation: 5,
    },
    summaryCard: { padding: 20, },
    sectionHeaderTitle: {
        fontSize: 15,
        fontWeight: '700',
        color: TEXT_MUTED, 
        marginBottom: 10,
        marginLeft: 5, // slight margin to visually align with card content
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    itemSeparator: { height: 1, backgroundColor: BORDER_LIGHT, marginHorizontal: 0 }, // Separator width is full card width

    // Key Loan Panel Styles
    summaryHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15, },
    summaryTitle: { fontSize: 20, fontWeight: '800', color: TEXT_HEADER, flex: 1, marginRight: 10 },
    riskBadge: { fontWeight: '700', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, fontSize: 12, },
    progressBarContainer: { height: 8, backgroundColor: BORDER_LIGHT, borderRadius: 4, marginBottom: 8, overflow: 'hidden', },
    progressBar: { height: '100%', borderRadius: 4, },
    progressText: { fontSize: 12, color: TEXT_BODY, fontWeight: '500', alignSelf: 'flex-end', marginBottom: 15, },
    
    // Main Metrics Row (for Term, APR, Deadline)
    detailRowMainMetrics: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: BORDER_LIGHT, paddingTop: 15, marginTop: 5, },
    detailItem: { flex: 1, alignItems: 'center', },
    detailLabel: { fontSize: 13, color: TEXT_MUTED, },
    detailValueMetric: { fontSize: 17, fontWeight: '700', marginTop: 4, color: TEXT_HEADER, textAlign: 'center' }, 

    // Detail Row Styles (For Borrower Info - Removed bottom border)
    detailRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 14, paddingHorizontal: 18, },
    detailValue: { fontSize: 14, fontWeight: '700', color: TEXT_HEADER, flexShrink: 1, maxWidth: '60%', textAlign: 'right' },
    descriptionContainer: { paddingVertical: 14, paddingHorizontal: 18, },
    descriptionHeader: { fontSize: 13, color: TEXT_MUTED, marginBottom: 5, },
    descriptionText: { fontSize: 14, color: TEXT_BODY, lineHeight: 20, },

    // Repayment List Styles
    repaymentCard: { 
        flexDirection: 'row', 
        alignItems: 'center',
        paddingVertical: 15, 
        paddingHorizontal: 18, 
        backgroundColor: SURFACE_WHITE, 
        // borderBottom removed, using ItemSeparator
    },
    repaymentNumber: { fontSize: 18, fontWeight: '900', color: THEME_PRIMARY, marginRight: 15, },
    repaymentInfo: { flex: 1, flexDirection: 'column', justifyContent: 'center', },
    repaymentDate: { fontSize: 13, color: TEXT_MUTED, },
    repaymentAmount: { fontSize: 16, fontWeight: '700', color: TEXT_HEADER, marginTop: 2, },
    repaymentStatus: { fontWeight: '700', fontSize: 12, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, textAlign: 'center', minWidth: 90, },
    emptyText: { textAlign: 'center', color: TEXT_MUTED, fontStyle: 'italic', paddingVertical: 20, },

    // Document Link Styles (Updated with correct horizontal padding)
    documentLinkContainer: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 18, },
    documentText: { color: TEXT_BODY, fontWeight: '600', marginLeft: 10, flex: 1, },

    // Sticky Action Buttons
    actionButtonContainer: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        height:120,
        backgroundColor: SURFACE_WHITE,
        paddingHorizontal: 20,
        paddingTop: 10,
        paddingBottom: Platform.OS === 'ios' ? 70 : 60,
        borderBottomColor:'#000000',
        borderTopWidth: 1,
        borderTopColor: BORDER_LIGHT,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 15,
    },
    bottomBarInfo: { flex: 1, marginRight: 15, },
    bottomBarLabel: { fontSize: 13, color: TEXT_MUTED, },
    bottomBarValue: { fontSize: 18, fontWeight: 'bold', color: THEME_PRIMARY, marginTop: 2, },
    
    // Action Button Styles
    investButton: {
        paddingVertical: 14,
        backgroundColor: THEME_PRIMARY,
        borderRadius: 10,
        alignItems: 'center',
    },
    payRepaymentButton: {
        paddingVertical: 14,
        backgroundColor: ACCENT_GREEN, 
        borderRadius: 10,
        alignItems: 'center',
    },
    investButtonText: { color: SURFACE_WHITE, fontSize: 16, fontWeight: '800', },
    
    // Styles for handling two buttons in the action bar
    primaryActionButtonFull: { flex: 1 }, 
    primaryActionButtonHalf: { flex: 2.5 }, 
    
    // Cancel Button Styles
    cancelButton: {
        paddingVertical: 14,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    mainCancelButton: {
        flex: 1,
        backgroundColor: ACCENT_DANGER,
    },
    secondaryCancelButton: {
        width: 50, // Fixed width
        height: 50, // Fixed height
        borderWidth: 1,
        borderColor: ACCENT_DANGER,
        backgroundColor: ACCENT_DANGER + '10',
    },
    cancelButtonText: { color: SURFACE_WHITE, fontSize: 16, fontWeight: '800' },
});

// --- MODAL STYLES (Refactored to use new constants) ---
const modalStyles = StyleSheet.create({
    backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0, 0, 0, 0.5)', },
    modalView: {
        backgroundColor: BACKGROUND_LIGHT,
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        height: height * 0.75, 
        overflow: 'hidden',
        borderTopWidth: 1, 
        borderLeftWidth: 1,
        borderRightWidth: 1,
        borderColor: BORDER_LIGHT,
    },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 15, borderBottomWidth: 1, borderBottomColor: BORDER_LIGHT, backgroundColor: SURFACE_WHITE, },
    headerTitle: { fontSize: 18, fontWeight: '700', color: TEXT_HEADER, },
    closeButton: { padding: 5, },
    contentScroll: { padding: 20, paddingBottom: 0, flexGrow: 1, },
    loanTitle: { fontSize: 20, fontWeight: '800', color: TEXT_HEADER, marginBottom: 15, },
    
    summaryBlock: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: BORDER_LIGHT, marginBottom: 20, },
    summaryItem: { alignItems: 'center', flex: 1, },
    summaryLabel: { fontSize: 12, color: TEXT_MUTED, },
    summaryValue: { fontSize: 16, fontWeight: '700', marginTop: 5, },
    
    sectionLabel: { fontSize: 15, fontWeight: '600', color: TEXT_HEADER, marginBottom: 8, },
    input: { backgroundColor: SURFACE_WHITE, borderWidth: 1, borderColor: BORDER_LIGHT, borderRadius: 8, paddingHorizontal: 15, paddingVertical: 12, fontSize: 16, color: TEXT_HEADER, marginBottom: 20, },
    inputSmall: { backgroundColor: SURFACE_WHITE, borderWidth: 1, borderColor: BORDER_LIGHT, borderRadius: 8, paddingHorizontal: 15, paddingVertical: 10, fontSize: 15, color: TEXT_HEADER, marginTop: 5, marginBottom: 15, },
    
    calculationContainer: { backgroundColor: SURFACE_WHITE, borderRadius: 10, padding: 15, marginBottom: 20, borderWidth: 1, borderColor: BORDER_LIGHT, },
    calculationRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5, },
    calcLabel: { fontSize: 15, color: TEXT_BODY, },
    calcValue: { fontSize: 15, fontWeight: '500', color: TEXT_HEADER, },
    calcLabelTotal: { fontSize: 16, fontWeight: '700', color: THEME_PRIMARY, },
    calcValueTotal: { fontSize: 16, fontWeight: '700', color: THEME_PRIMARY, },
    divider: { height: 1, backgroundColor: BORDER_LIGHT, marginVertical: 5, },

    fixedBottomBar: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: Platform.OS === 'ios' ? 30 : 20, backgroundColor: SURFACE_WHITE, borderTopWidth: 1, borderTopColor: BORDER_LIGHT, },
    continueButton: { backgroundColor: THEME_PRIMARY, paddingVertical: 16, borderRadius: 10, alignItems: 'center', },
    continueButtonText: { color: SURFACE_WHITE, fontSize: 17, fontWeight: 'bold', },
    processButton: { backgroundColor: ACCENT_GREEN, paddingVertical: 16, borderRadius: 10, alignItems: 'center', },
    processButtonText: { color: SURFACE_WHITE, fontSize: 17, fontWeight: 'bold', },
    
    paymentTabs: { flexDirection: 'row', backgroundColor: SURFACE_WHITE, borderBottomWidth: 1, borderBottomColor: BORDER_LIGHT, marginBottom: 15, },
    tabButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 15, borderBottomWidth: 3, borderBottomColor: 'transparent', },
    tabButtonActive: { borderBottomColor: THEME_PRIMARY, },
    tabText: { fontSize: 15, fontWeight: '600', color: TEXT_BODY, },
    tabTextActive: { color: THEME_PRIMARY, },
    formContainer: { paddingVertical: 10 },
    
    operatorContainer: { flexDirection: 'row', justifyContent: 'space-around', marginVertical: 10, marginBottom: 20, },
    operatorButton: { padding: 15, borderRadius: 10, borderWidth: 2, borderColor: BORDER_LIGHT, backgroundColor: SURFACE_WHITE, flex: 1, marginHorizontal: 5, },
    operatorButtonActive: { borderColor: THEME_PRIMARY, backgroundColor: THEME_PRIMARY + '10', },
    operatorText: { fontWeight: '600', color: TEXT_HEADER, },
    operatorTextActive: { color: THEME_PRIMARY, },
    hintText: { fontSize: 13, color: TEXT_BODY, marginTop: 10, textAlign: 'center', backgroundColor: BACKGROUND_LIGHT, padding: 10, borderRadius: 5, },

    detailModalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: BORDER_LIGHT, paddingHorizontal: 5 },
    detailModalLabel: { fontSize: 15, color: TEXT_MUTED, flex: 1, },
    detailModalValue: { fontSize: 15, fontWeight: '600', color: TEXT_HEADER, textAlign: 'right', flex: 1, },
    statusPaid: { color: ACCENT_GREEN },
    statusDue: { color: ACCENT_DANGER },
    statusPending: { color: THEME_PRIMARY },
    breakdownSection: { marginTop: 15, marginBottom: 5, paddingTop: 10, },
    breakdownTitle: { fontSize: 16, fontWeight: '700', color: THEME_PRIMARY, marginBottom: 10, borderBottomWidth: 2, borderBottomColor: THEME_PRIMARY + '20', paddingBottom: 5, }
});

export default LoanDetailScreen;