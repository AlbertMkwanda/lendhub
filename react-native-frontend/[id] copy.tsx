// File: app/loan/[id].tsx

import { useLocalSearchParams, router } from 'expo-router'; 
import React, { useState, useEffect, useMemo } from 'react'; // Removed useCallback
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
import { fetchMarketLoanDetails, submitInvestment, getMobileMoneyProviders } from '../../services/api'; 
import Toast from 'react-native-toast-message'; 
import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';

// --- CONSTANTS ---
const { height } = Dimensions.get('window');
const MODAL_HEIGHT_PERCENTAGE = 0.75; 
const MODAL_HEIGHT = height * MODAL_HEIGHT_PERCENTAGE;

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
    installment_number: number;
    scheduled_amount: number;
    due_date: string;
    status: string;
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
    documents: { title: string, url: string }[];
    repayment_schedule: RepaymentScheduleItem[];
}

interface MarketLoanResponse {
    loan: Omit<LoanDetails, 'description' | 'documents' | 'repayment_schedule'> & { 
        total_invested_calculated: number; 
    };
    investments_for_disbursement: any[]; 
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

/**
 * Formats a raw string of credit card digits into groups of 4 separated by spaces.
 * @param digits The raw string of digits.
 */
const formatCardNumber = (digits: string): string => {
    const clean = digits.replace(/[^0-9]/g, '');
    return clean.match(/.{1,4}/g)?.join(' ') || clean;
};

/**
 * Formats a raw string of card expiry digits (MMYY) into MM/YY.
 * @param digits The raw string of 4 or fewer digits.
 */
const formatCardExpiry = (digits: string): string => {
    const clean = digits.replace(/[^0-9]/g, '');
    if (clean.length > 2) {
        return `${clean.slice(0, 2)}/${clean.slice(2, 4)}`;
    }
    return clean;
};

// --- MODAL SUB-COMPONENTS (HOISTED AND MEMOIZED FOR STABILITY) ---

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
        style={[modalStyles.tabButton, active && modalStyles.tabButtonActive]}
        onPress={onPress}
    >
        <MaterialCommunityIcons 
            name={iconName as any} 
            size={20} 
            color={active ? SURFACE_WHITE : THEME_PRIMARY} 
            style={{ marginRight: 5 }}
        />
        <Text style={[modalStyles.tabText, active && modalStyles.tabTextActive]}>{title}</Text>
    </TouchableOpacity>
);

// --- Card Form Component (Now receives handlers and values as simple props) ---

interface CardPaymentFormProps {
    holderName: string; setHolderName: (text: string) => void; 
    number: string; setNumber: (text: string) => void; 
    expiry: string; setExpiry: (text: string) => void; 
    cvc: string; setCvc: (text: string) => void; 
    // Removed React.memo wrapper as the props are now unstable functions (due to no useCallback)
    // The focus fix relies on state isolation in the parent component, not memoization here.
}

const CardPaymentForm: React.FC<CardPaymentFormProps> = ({ 
    holderName, setHolderName, 
    number, setNumber, 
    expiry, setExpiry, 
    cvc, setCvc 
}) => {
    
    return (
        <View style={modalStyles.formContainer}>
            {/* Card Holder Name Input */}
            <Text style={modalStyles.formLabel}>Card Holder Name</Text>
            <TextInput 
                style={modalStyles.inputSmall} 
                placeholder="Name on Card" 
                keyboardType="default" 
                value={holderName}
                onChangeText={setHolderName} 
                autoCapitalize="words"
                maxLength={50}
            />

            <Text style={modalStyles.formLabel}>Card Number</Text>
            <TextInput 
                style={modalStyles.inputSmall} 
                placeholder="Enter 16 Digits" 
                keyboardType="numeric" 
                value={formatCardNumber(number)} // Display formatted number
                onChangeText={setNumber} 
                maxLength={19} 
            />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <View style={{ flex: 1, marginRight: 10 }}>
                    <Text style={modalStyles.formLabel}>Expiry (MM/YY)</Text>
                    <TextInput 
                        style={modalStyles.inputSmall} 
                        placeholder="MM/YY" 
                        keyboardType="numeric" 
                        value={formatCardExpiry(expiry)} // <--- UPDATED: Display formatted MM/YY
                        onChangeText={setExpiry} 
                        maxLength={5} // <--- UPDATED: Max length 5 to accommodate the '/'
                    />
                </View>
                <View style={{ flex: 1 }}>
                    <Text style={modalStyles.formLabel}>CVC</Text>
                    <TextInput 
                        style={modalStyles.inputSmall} 
                        placeholder="123" 
                        keyboardType="numeric" 
                        value={cvc}
                        onChangeText={setCvc} 
                        maxLength={3} 
                    />
                </View>
            </View>
        </View>
    );
};


// --- Mobile Money Form Component ---

interface MobileMoneyPaymentFormProps {
    providers: MobileMoneyProvider[];
    mobileNumber: string; 
    setMobileNumber: (text: string) => void; 
    mobileRefId: string | null; 
    handleOperatorPress: (refId: string) => void; 
    isProvidersLoading: boolean;
}

const MobileMoneyPaymentForm: React.FC<MobileMoneyPaymentFormProps> = ({ 
    providers, 
    mobileNumber, 
    setMobileNumber,
    mobileRefId,
    handleOperatorPress,
    isProvidersLoading
}) => {
    
    if (isProvidersLoading) {
        return (
            <View style={{ padding: 20, alignItems: 'center' }}>
                <ActivityIndicator size="small" color={THEME_PRIMARY} />
                <Text style={{ marginTop: 10, color: TEXT_MUTED }}>Loading operators...</Text>
            </View>
        );
    }
    
    return (
        <View style={modalStyles.formContainer}>
            <Text style={modalStyles.formLabel}>Select Mobile Operator</Text>
            <View style={modalStyles.operatorContainer}>
                {Array.isArray(providers) && providers.length > 0 ? (
                    providers.map(provider => ( 
                        <TouchableOpacity
                            key={provider.id}
                            style={[
                                modalStyles.operatorButton,
                                mobileRefId === provider.ref_id && modalStyles.operatorButtonActive
                            ]}
                            onPress={() => handleOperatorPress(provider.ref_id)} 
                        >
                            <Text style={[
                                modalStyles.operatorText,
                                mobileRefId === provider.ref_id && modalStyles.operatorTextActive
                            ]}>{provider.name}</Text>
                        </TouchableOpacity>
                    ))
                ) : (
                    <Text style={modalStyles.hintText}>No mobile money operators available.</Text>
                )}
            </View>

            <Text style={modalStyles.formLabel}>Mobile Money Number</Text>
            <TextInput 
                style={modalStyles.inputSmall} 
                placeholder="e.g. 099xxxxxxx" 
                keyboardType="phone-pad" 
                value={mobileNumber}
                onChangeText={setMobileNumber} 
                maxLength={10} 
            />
            <Text style={modalStyles.hintText}>
                You will receive a prompt on your phone to confirm the payment.
            </Text>
        </View>
    );
};

// --- INVESTMENT AMOUNT STEP (Unchanged, only removes useCallback) ---

interface InvestmentAmountStepProps {
    loan: LoanDetails;
    amountRemaining: number;
    investmentAmount: string;
    numericAmount: number;
    expectedInterest: number;
    totalReturn: number;
    handleInvestmentAmountChange: (text: string) => void;
    handleAmountContinue: () => void;
}

const InvestmentAmountStep: React.FC<InvestmentAmountStepProps> = ({ 
    loan, 
    amountRemaining, 
    investmentAmount, 
    numericAmount, 
    expectedInterest, 
    totalReturn, 
    handleInvestmentAmountChange, 
    handleAmountContinue 
}) => (
    <View style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={modalStyles.contentScroll}>
            <Text style={modalStyles.loanTitle}>{loan.purpose}</Text>
            <View style={modalStyles.summaryBlock}>
                <SummaryItem label="Amount Remaining" value={formatCurrency(amountRemaining)} color={THEME_PRIMARY} />
                <SummaryItem label="Target APR" value={`${loan.annual_percentage_rate.toFixed(1)}%`} color={RISK_A} />
                <SummaryItem label="Term" value={`${loan.term_months} Months`} color={TEXT_DARK} />
            </View>
            
            <Text style={modalStyles.sectionLabel}>Your Investment Amount</Text>
            <TextInput
                style={modalStyles.input}
                placeholder={formatCurrency(10000)}
                placeholderTextColor={TEXT_MUTED}
                value={investmentAmount}
                onChangeText={handleInvestmentAmountChange} 
                keyboardType="numeric"
            />
            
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
            <TouchableOpacity 
                style={modalStyles.continueButton} 
                onPress={handleAmountContinue}
                disabled={numericAmount <= 0}
            >
                <Text style={modalStyles.continueButtonText}>Continue to Payment</Text>
            </TouchableOpacity>
        </View>
    </View>
);


// --- NEW: Payment Details Form (Self-Contained State) ---

interface PaymentDetailsFormProps {
    loanId: string;
    numericAmount: number;
    onPaymentSuccess: () => void;
    onClose: () => void;
    setIsProcessing: (isProcessing: boolean) => void;
    isProcessing: boolean;
}

// This new component contains all payment-related volatile state, isolating re-renders
const PaymentDetailsForm: React.FC<PaymentDetailsFormProps> = ({ 
    loanId, 
    numericAmount, 
    onPaymentSuccess, 
    onClose,
    setIsProcessing,
    isProcessing
}) => {
    
    const [paymentMethod, setPaymentMethod] = useState<'Card' | 'MobileMoney'>('Card');
    
    // Mobile Money State (Individual Primitive States)
    const [providers, setProviders] = useState<MobileMoneyProvider[]>([]);
    const [isProvidersLoading, setIsProvidersLoading] = useState(true);
    const [mobileNumber, setMobileNumber] = useState(''); 
    const [mobileRefId, setMobileRefId] = useState<string | null>(null); 
    
    // Card State (Individual Primitive States)
    const [cardHolderName, setCardHolderName] = useState(''); 
    const [cardNumber, setCardNumber] = useState(''); 
    const [cardExpiry, setCardExpiry] = useState(''); // Stores raw MMYY
    const [cardCvc, setCardCvc] = useState(''); 

    // --- TYPING STABILITY FIX: Simple Functions with Explicit Bailout ---
    
    // Card Number: Stores clean digits (max 16)
    const handleCardNumberChange = (text: string) => {
        const cleanText = text.replace(/[^0-9]/g, '').slice(0, 16); 
        // 🔑 FIX: Explicit check to prevent state update if value is filtered out
        if (cleanText !== cardNumber) { 
            setCardNumber(cleanText);
        }
    };
    
    // Card Expiry: Stores clean digits (max 4)
    const handleCardExpiryChange = (text: string) => {
        // We only store the raw digits (MMYY) in state. The UI handles the MM/YY formatting.
        const cleanText = text.replace(/[^0-9]/g, '').slice(0, 4);
        // 🔑 FIX: Explicit check
        if (cleanText !== cardExpiry) {
            setCardExpiry(cleanText);
        }
    };
    
    // Card CVC: Stores clean digits (max 3)
    const handleCardCVCChange = (text: string) => {
        const cleanText = text.replace(/[^0-9]/g, '').slice(0, 3);
        // 🔑 FIX: Explicit check
        if (cleanText !== cardCvc) {
            setCardCvc(cleanText);
        }
    };
    
    // Card Holder Name: Filters non-name characters (max 50)
    const handleCardHolderNameChange = (text: string) => {
        const cleanText = text.replace(/[^a-zA-Z\s\-\']/g, '').slice(0, 50); 
        // 🔑 FIX: Explicit check
        if (cleanText.toLowerCase() !== cardHolderName.toLowerCase()) {
            setCardHolderName(cleanText);
        }
    };

    // Mobile Money Number: Stores clean digits (max 10)
    const handleMobileNumberChange = (text: string) => {
        const cleanText = text.replace(/[^0-9]/g, '').slice(0, 10);
        // 🔑 FIX: Explicit check
        if (cleanText !== mobileNumber) {
            setMobileNumber(cleanText);
        }
    };
    
    const handleOperatorPress = (refId: string) => {
        setMobileRefId(refId);
    };
    
    // --- API & Validation Logic ---

    // Note: Kept useEffect for mandatory API data fetching, not for handling input changes
    useEffect(() => {
        const fetchProviders = async () => {
            setIsProvidersLoading(true);
            try {
                const response = await getMobileMoneyProviders();
                const operatorData = response.data?.data?.data || []; 
                setProviders(operatorData);
                if (operatorData.length > 0 && !mobileRefId) {
                    setMobileRefId(operatorData[0].ref_id); 
                }
            } catch (error) {
                console.error("Failed to fetch mobile money providers:", error);
                Toast.show({ type: 'error', text1: 'Could not load payment options.' });
                setProviders([]); 
            } finally {
                setIsProvidersLoading(false);
            }
        };
        fetchProviders(); 
    }, [mobileRefId]); // Rerun only if mobileRefId changes after providers are loaded


    const validatePaymentDetails = (): boolean => {
        if (paymentMethod === 'Card') {
            if (!cardHolderName.trim()) { 
                Alert.alert("Missing Details", "Please enter the card holder's name.");
                return false;
            }
            // Check for raw length (MMYY is 4 digits)
            if (cardNumber.length !== 16 || cardExpiry.length !== 4 || cardCvc.length !== 3) {
                Alert.alert("Missing Details", "Please enter a valid 16-digit card number, 4-digit expiry (MMYY), and 3-digit CVC.");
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
            loan_id: loanId,
            amount: numericAmount,
            payment_method: paymentMethod,
            payment_details: paymentMethod === 'Card' ? {
                card_number: cardNumber, 
                expiry: cardExpiry, // Send the raw MMYY
                cvc: cardCvc,
                card_holder_name: cardHolderName, 
            } : {
                phone_number: mobileNumber,
                operator_ref_id: mobileRefId
            }
        };

        try {
            const response = await submitInvestment(investmentPayload);
            
            if (response.status) {
                if(response.status === 'processing'){
                    Toast.show({
                        type: 'info',
                        text1: `${response.status}`,
                        text2: `${response.message}`,
                    });
                }
                else{
                    Toast.show({
                        type: 'success',
                        text1: 'Investment Successful',
                        text2: `You have successfully invested ${formatCurrency(numericAmount)}.`,
                    });
                }
                
                
                if (paymentMethod === 'Card' && response.data?.redirect_url) {
                    Alert.alert(
                        "Payment Redirect", 
                        `Simulating opening 3D Secure URL: ${response.data.redirect_url}`
                    );
                    Linking.openURL(response.data.redirect_url);
                } 
                else if (paymentMethod === 'MobileMoney') {
                    // Navigate to portfolio/lender list if mobile money payment is successful
                    //set delay
                    setTimeout(() => {
                       // router.replace('/lender');
                    }, 10000); // 10-second delay
                }
                
                onPaymentSuccess(); 
                onClose();
            } else {
                throw new Error(response.message || "Unknown error during investment.");
            }

        } catch (error) {
            console.error("Investment submission failed:", error);
            Toast.show({
                type: 'error',
                text1: 'Investment Failed',
                text2: error instanceof Error ? error.message : 'There was an error processing your investment.',
            });
        } finally {
            setIsProcessing(false);
        }
    };
    
    return (
        <View style={{ flex: 1 }}>
            <View style={modalStyles.paymentTabs}>
                <PaymentTab 
                    title="Card Payment" 
                    iconName="credit-card-outline"
                    active={paymentMethod === 'Card'}
                    onPress={() => setPaymentMethod('Card')}
                />
                <PaymentTab 
                    title="Mobile Money" 
                    iconName="cellphone-check"
                    active={paymentMethod === 'MobileMoney'}
                    onPress={() => setPaymentMethod('MobileMoney')}
                />
            </View>

            <ScrollView contentContainerStyle={modalStyles.contentScroll}>
                <Text style={modalStyles.sectionLabel}>Confirm and Pay</Text>
                <CalculationRow 
                    label="Investment Amount" 
                    value={formatCurrency(numericAmount)} 
                    isTotal={false} 
                />
                
                {paymentMethod === 'Card' ? (
                    <CardPaymentForm 
                        holderName={cardHolderName}
                        setHolderName={handleCardHolderNameChange}
                        number={cardNumber} // Pass raw digits for internal state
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
                            Process Payment ({formatCurrency(numericAmount)})
                        </Text>
                    )}
                </TouchableOpacity>
            </View>
        </View>
    );
};


// --- INVESTMENT MODAL COMPONENT ---

interface InvestmentModalProps {
    visible: boolean;
    onClose: () => void;
    loan: LoanDetails;
    onInvestmentSuccess: () => void; 
    amountRemaining: number;
}

const InvestmentModal: React.FC<InvestmentModalProps> = ({ 
    visible, 
    onClose, 
    loan, 
    onInvestmentSuccess,
    amountRemaining
}) => {
    const [step, setStep] = useState<'amount' | 'payment'>('amount');
    const [investmentAmount, setInvestmentAmount] = useState<string>('');
    const [isProcessing, setIsProcessing] = useState(false);
    
    // Note: All payment details state has been moved to PaymentDetailsForm

    // --- Investment Amount Handler (No useCallback, still stable as it doesn't change other components) ---
    const handleInvestmentAmountChange = (text: string) => {
        const cleanText = text.replace(/[^0-9.]/g, '');
        if (cleanText.split('.').length <= 2) {
            setInvestmentAmount(cleanText);
        }
    }; 

    // Reset state when modal is opened (Kept useEffect for necessary initialization logic)
    useEffect(() => {
        if (visible) {
            setStep('amount');
            setInvestmentAmount('');
            setIsProcessing(false);
            // Note: Payment form state is now reset automatically when it is unmounted
            // and re-initializes when the step is changed back to 'payment'.
        }
    }, [visible]);


    const numericAmount = parseFloat(investmentAmount) || 0;

    const { expectedInterest, totalReturn } = useMemo(() => calculateReturn(
        numericAmount, 
        loan.annual_percentage_rate, 
        loan.term_months
    ), [numericAmount, loan.annual_percentage_rate, loan.term_months]);
    

    const handleAmountContinue = () => {
        if (numericAmount <= 0) {
            Alert.alert("Invalid Amount", "Please enter a positive investment amount.");
            return;
        }
        if (numericAmount > amountRemaining) {
            Alert.alert("Amount Too High", `The maximum amount remaining to fund is ${formatCurrency(amountRemaining)}.`);
            return;
        }
        setStep('payment');
    };

    const Header = () => (
        <View style={modalStyles.header}>
            <Text style={modalStyles.headerTitle}>Invest in {loan.purpose}</Text>
            <TouchableOpacity onPress={onClose} style={modalStyles.closeButton}>
                <Feather name="x" size={24} color={TEXT_DARK} />
            </TouchableOpacity>
        </View>
    );
    
    return (
        <Modal
            animationType="slide"
            transparent={true}
            visible={visible}
            onRequestClose={onClose}
        >
            <View style={modalStyles.backdrop}>
                <View style={modalStyles.modalView}>
                    <Header />
                    {step === 'amount' ? (
                        <InvestmentAmountStep 
                            loan={loan}
                            amountRemaining={amountRemaining}
                            investmentAmount={investmentAmount}
                            numericAmount={numericAmount}
                            expectedInterest={expectedInterest}
                            totalReturn={totalReturn}
                            handleInvestmentAmountChange={handleInvestmentAmountChange}
                            handleAmountContinue={handleAmountContinue}
                        />
                    ) : (
                        <PaymentDetailsForm 
                            loanId={loan.id}
                            numericAmount={numericAmount}
                            onPaymentSuccess={onInvestmentSuccess}
                            onClose={onClose}
                            isProcessing={isProcessing}
                            setIsProcessing={setIsProcessing}
                        />
                    )}
                </View>
            </View>
        </Modal>
    );
};


// --- MAIN SCREEN COMPONENT ---

export default function LoanDetailScreen() {
    const { id } = useLocalSearchParams();
    const loanId = Array.isArray(id) ? id[0] : id;
    const { isAuthenticated, user } = useAuth();

    const [loan, setLoan] = useState<LoanDetails | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isModalVisible, setIsModalVisible] = useState(false);
    const [amountRemaining, setAmountRemaining] = useState(0);

    const loadLoanDetails = React.useCallback(async (isInitialLoad: boolean = false) => {
        if (!loanId) return;
        
        if (isInitialLoad) {
            setIsLoading(true);
        }

        try {
            const response: MarketLoanResponse = await fetchMarketLoanDetails(loanId);
            const apiLoanData = response.loan;

            const MOCK_DESCRIPTION = `This loan for ${apiLoanData.purpose} will allow the borrower, ${apiLoanData.borrower_name || 'a private individual'}, to achieve a significant personal or business goal. The repayment is structured over ${apiLoanData.term_months} months with a strong credit review process.`;
            const MOCK_DOCUMENTS = [
                { title: 'Identity Verification', url: 'mock_url_1' },
                { title: 'Income Verification', url: 'mock_url_2' },
                { title: 'Credit Report Summary', url: 'mock_url_3' },
            ];
            const MOCK_REPAYMENT_SCHEDULE: RepaymentScheduleItem[] = [
                { installment_number: 1, scheduled_amount: 50, due_date: "2024-01-20T00:00:00Z", status: "Paid" },
                { installment_number: 2, scheduled_amount: 50, due_date: "2024-02-20T00:00:00Z", status: "Paid" },
                { installment_number: 3, scheduled_amount: 50, due_date: "2024-03-20T00:00:00Z", status: "Pending" },
                { installment_number: 4, scheduled_amount: 50, due_date: "2024-04-20T00:00:00Z", status: "Upcoming" },
                { installment_number: 5, scheduled_amount: 50, due_date: "2024-05-20T00:00:00Z", status: "Upcoming" },
            ];


            const fullLoanData: LoanDetails = {
                ...apiLoanData,
                id: apiLoanData.id.toString(), 
                description: MOCK_DESCRIPTION,
                documents: MOCK_DOCUMENTS,
                repayment_schedule: MOCK_REPAYMENT_SCHEDULE,
            };

            setLoan(fullLoanData);
            setAmountRemaining(apiLoanData.amount_requested - apiLoanData.amount_funded);

        } catch (error) {
            console.error("Failed to fetch loan details:", error);
            if (isInitialLoad) {
                 Alert.alert("Error", "Could not load loan details. Check connection.");
            }
        } finally {
            if (isInitialLoad) {
                setIsLoading(false);
            }
        }
    }, [loanId]); 

    useEffect(() => {
        loadLoanDetails(true);
    }, [loadLoanDetails]);

    const handleInvestmentSuccess = () => {
        loadLoanDetails(false);
    };
    
    const renderRiskBadge = (risk: string) => {
        let riskColor = RISK_C;
        if (risk.startsWith('A')) riskColor = RISK_A;
        else if (risk === 'B') riskColor = RISK_B;

        return (
            <Text style={[styles.riskBadge, { backgroundColor: riskColor + '20', color: riskColor }]}>
                Risk {risk}
            </Text>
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

    const progress = (loan.amount_requested > 0) 
        ? loan.amount_funded / loan.amount_requested 
        : 0;

    const progressBarWidth = `${Math.min(progress * 100, 100)}%`;
    const isFunded = amountRemaining <= 0;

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
                
                <View style={styles.summaryCard}>
                    <View style={styles.summaryHeader}>
                        <Text style={styles.summaryTitle} numberOfLines={2}>{loan.purpose}</Text>
                        {renderRiskBadge(loan.risk_rating)}
                    </View>
                    
                    <View style={styles.progressBarContainer}>
                        <View style={[styles.progressBar, { width: progressBarWidth }]} />
                    </View>
                    <Text style={styles.progressText}>
                        {formatCurrency(loan.amount_funded)} of {formatCurrency(loan.amount_requested)} Funded 
                        ({(progress * 100).toFixed(1)}%)
                    </Text>

                    <View style={styles.detailRow}>
                        <View style={styles.detailItem}>
                            <Text style={styles.detailLabel}>Amount Remaining</Text>
                            <Text style={[styles.detailValue, { color: amountRemaining > 0 ? THEME_PRIMARY : ACCENT_SUCCESS }]}>
                                {formatCurrency(amountRemaining)}
                            </Text>
                        </View>
                        <View style={styles.detailItem}>
                            <Text style={styles.detailLabel}>Target APR</Text>
                            <Text style={[styles.detailValue, { color: RISK_A }]}>
                                {loan.annual_percentage_rate.toFixed(1)}%
                            </Text>
                        </View>
                        <View style={styles.detailItem}>
                            <Text style={styles.detailLabel}>Term</Text>
                            <Text style={styles.detailValue}>{loan.term_months} Months</Text>
                        </View>
                    </View>
                </View>

                <Text style={styles.sectionTitle}>Loan Purpose</Text>
                <Text style={styles.bioText}>{loan.description}</Text>

                <Text style={styles.sectionTitle}>Documents</Text>
                {loan.documents && loan.documents.length > 0 ? (
                    loan.documents.map((doc, index) => (
                        <TouchableOpacity key={index} style={styles.documentLink} onPress={() => Alert.alert("Document View", `Simulating opening document: ${doc.title}`)}>
                            <Feather name="file-text" size={18} color={THEME_PRIMARY} style={{ marginRight: 10 }} />
                            <Text style={styles.documentText}>{doc.title}</Text>
                        </TouchableOpacity>
                    ))
                ) : (
                    <Text style={styles.detailText}>No documents provided for this loan.</Text>
                )}

                <Text style={styles.sectionTitle}>Repayment Schedule (First 3 Installments)</Text>
                <View style={styles.repaymentTable}>
                    <View style={styles.repaymentHeaderRow}>
                        <Text style={[styles.repaymentHeaderCell, { flex: 0.5 }]}>#</Text>
                        <Text style={styles.repaymentHeaderCell}>Due Date</Text>
                        <Text style={styles.repaymentHeaderCell}>Amount</Text>
                        <Text style={styles.repaymentHeaderCell}>Status</Text>
                    </View>
                    {loan.repayment_schedule.slice(0, 3).map((item, index) => (
                        <View key={index} style={styles.repaymentRow}>
                            <Text style={[styles.repaymentCell, { flex: 0.5 }]}>{item.installment_number}</Text>
                            <Text style={styles.repaymentCell}>{new Date(item.due_date).toLocaleDateString()}</Text>
                            <Text style={[styles.repaymentCell, { fontWeight: '700' }]}>{formatCurrency(item.scheduled_amount)}</Text>
                            <Text style={[styles.repaymentCell, { color: item.status === 'Paid' ? ACCENT_SUCCESS : (item.status === 'Pending' ? RISK_B : ACCENT_DANGER) }]}>
                                {item.status}
                            </Text>
                        </View>
                    ))}
                    {loan.repayment_schedule.length > 3 && (
                        <Text style={styles.detailText}>... and {loan.repayment_schedule.length - 3} more installments.</Text>
                    )}
                </View>
                
                <View style={{ height: 100 }} /> 
            </ScrollView>

            {!isFunded && (
                <View style={styles.bottomBar}>
                    <View style={styles.bottomBarInfo}>
                        <Text style={styles.bottomBarLabel}>Min. Investment</Text>
                        <Text style={styles.bottomBarValue}>{formatCurrency(1000)}</Text>
                    </View>
                    <TouchableOpacity 
                        style={styles.investButton} 
                        onPress={() => setIsModalVisible(true)}
                    >
                        <Text style={styles.investButtonText}>Invest Now</Text>
                    </TouchableOpacity>
                </View>
            )}
            
            {loan && (
                <InvestmentModal 
                    visible={isModalVisible}
                    onClose={() => setIsModalVisible(false)}
                    loan={loan}
                    onInvestmentSuccess={handleInvestmentSuccess}
                    amountRemaining={amountRemaining}
                />
            )}
            
            <Toast />
        </View>
    );
}

// --- STYLES (Kept for completeness) ---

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
        color: TEXT_DARK,
    },
    operatorTextActive: {
        color: THEME_PRIMARY,
    }
});