// File: components/ConsolidatedPaymentModal.tsx (Suggested location)

import React, { useState, useEffect, useMemo } from 'react';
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
// NOTE: Assuming Toast and Icons are installed as per your project setup
import Toast from 'react-native-toast-message'; 
import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';

// --- CONSTANTS (Extracted from [id].tsx) ---
const { height, width } = Dimensions.get('window');
const MODAL_HEIGHT_PERCENTAGE = 0.85; 
const MODAL_HEIGHT = height * MODAL_HEIGHT_PERCENTAGE;

const CURRENCY_SYMBOL = 'MK';
const THEME_PRIMARY = '#1A237E'; 
const BACKGROUND_LIGHT = '#F5F7FA'; 
const SURFACE_WHITE = '#FFFFFF'; 
const TEXT_DARK = '#1C1C3A'; 
const TEXT_MUTED = '#9AA0B0'; 
const BORDER_LIGHT = '#EEEEEE';
const ACCENT_SUCCESS = '#4CAF50';
const ACCENT_DANGER = '#D32F2F';

// --- INTERFACES (Extracted/Adapted from [id].tsx and User Context) ---

interface LoanItem {
    id: string | number;
    title: string;
    amount: number; // The amount to be repaid for this loan
}

interface MobileMoneyProvider {
    id: number;
    name: string;
    ref_id: string; // Crucial for payment submission
    short_code: string;
}

interface ConsolidatedPaymentModalProps {
    visible: boolean;
    items: LoanItem[]; // List of loans/repayments to be consolidated
    totalAmount: number; // The sum of all repayment amounts
    onClose: () => void;
    onPaymentSuccess: () => void;
}

// --- UTILITY FUNCTIONS (Extracted from [id].tsx) ---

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

/**
 * Formats a raw string of credit card digits into groups of 4 separated by spaces.
 */
const formatCardNumber = (digits: string): string => {
    const clean = digits.replace(/[^0-9]/g, '');
    return clean.match(/.{1,4}/g)?.join(' ') || clean;
};

/**
 * Formats a raw string of card expiry digits (MMYY) into MM/YY.
 */
const formatCardExpiry = (digits: string): string => {
    const clean = digits.replace(/[^0-9]/g, '');
    if (clean.length > 2) {
        return `${clean.slice(0, 2)}/${clean.slice(2, 4)}`;
    }
    return clean;
};

// --- MOCK/PLACEHOLDER API FUNCTIONS ---
// IMPORTANT: Replace these mocks with actual imports from '../../services/api'
// once you have implemented `getMobileMoneyProviders` and `consolidatedPayment`.

const getMobileMoneyProviders = async (): Promise<{ data: { data: { data: MobileMoneyProvider[] } } }> => {
    // MOCK: Simulates the successful fetch of providers
    await new Promise(resolve => setTimeout(resolve, 500));
    return {
        data: {
            data: {
                data: [
                    { id: 2, name: "Airtel Money", ref_id: "20be6c20-adeb-4b5b-a7ba-0769820df4fb", short_code: "airtel" },
                    { id: 1, name: "TNM Mpamba", ref_id: "27494cb5-ba9e-437f-a114-4e7a7686bcca", short_code: "tnm" },
                ]
            }
        }
    };
};

// You need to implement this function in ../../services/api.js
const consolidatedPayment = async (payload: any): Promise<any> => {
    console.log("Submitting Consolidated Payment:", payload);
    // MOCK: Simulates API call delay and success
    await new Promise(resolve => setTimeout(resolve, 1500));
    return { status: true, message: "Consolidated payment processed successfully.", status_code: 200 };
};


// --- MODAL SUB-COMPONENTS (Extracted from [id].tsx) ---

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

interface CardPaymentFormProps {
    holderName: string; setHolderName: (text: string) => void; 
    number: string; setNumber: (text: string) => void; 
    expiry: string; setExpiry: (text: string) => void; 
    cvc: string; setCvc: (text: string) => void; 
}

const CardPaymentForm: React.FC<CardPaymentFormProps> = ({ 
    holderName, setHolderName, 
    number, setNumber, 
    expiry, setExpiry, 
    cvc, setCvc 
}) => {
    
    return (
        <View style={modalStyles.formContainer}>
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
                value={formatCardNumber(number)}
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
                        value={formatCardExpiry(expiry)}
                        onChangeText={setExpiry} 
                        maxLength={5}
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
                        maxLength={4} // Max length changed to 4 to support common CVC lengths
                    />
                </View>
            </View>
        </View>
    );
};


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

// --- MAIN CONSOLIDATED PAYMENT MODAL COMPONENT ---

const ConsolidatedPaymentModal: React.FC<ConsolidatedPaymentModalProps> = ({
    visible,
    items,
    totalAmount,
    onClose,
    onPaymentSuccess,
}) => {
    const [step, setStep] = useState<'review' | 'payment'>('review');
    const [isProcessing, setIsProcessing] = useState(false);
    
    // --- Payment State (Mirrored from [id].tsx's PaymentDetailsForm) ---
    const [paymentMethod, setPaymentMethod] = useState<'Card' | 'MobileMoney'>('MobileMoney');
    
    // Mobile Money State
    const [providers, setProviders] = useState<MobileMoneyProvider[]>([]);
    const [isProvidersLoading, setIsProvidersLoading] = useState(true);
    const [mobileNumber, setMobileNumber] = useState(''); 
    const [mobileRefId, setMobileRefId] = useState<string | null>(null); 
    
    // Card State
    const [cardHolderName, setCardHolderName] = useState(''); 
    const [cardNumber, setCardNumber] = useState(''); // Raw digits
    const [cardExpiry, setCardExpiry] = useState(''); // Raw MMYY
    const [cardCvc, setCardCvc] = useState(''); 

    // --- Handlers (Adapted from [id].tsx with clean text filtering) ---
    const handleCardNumberChange = (text: string) => {
        const cleanText = text.replace(/[^0-9]/g, '').slice(0, 16); 
        if (cleanText !== cardNumber) setCardNumber(cleanText);
    };
    const handleCardExpiryChange = (text: string) => {
        const cleanText = text.replace(/[^0-9]/g, '').slice(0, 4);
        if (cleanText !== cardExpiry) setCardExpiry(cleanText);
    };
    const handleCardCVCChange = (text: string) => {
        const cleanText = text.replace(/[^0-9]/g, '').slice(0, 4);
        if (cleanText !== cardCvc) setCardCvc(cleanText);
    };
    const handleCardHolderNameChange = (text: string) => {
        const cleanText = text.replace(/[^a-zA-Z\s\-\']/g, '').slice(0, 50); 
        if (cleanText.toLowerCase() !== cardHolderName.toLowerCase()) setCardHolderName(cleanText);
    };
    const handleMobileNumberChange = (text: string) => {
        const cleanText = text.replace(/[^0-9]/g, '').slice(0, 10);
        if (cleanText !== mobileNumber) setMobileNumber(cleanText);
    };
    const handleOperatorPress = (refId: string) => {
        setMobileRefId(refId);
    };

    // --- Effects ---
    useEffect(() => {
        if (visible) {
            // Reset modal state on open
            setStep('review');
            setIsProcessing(false);
            // Reset payment-specific state if needed, or rely on useEffect below
        }
    }, [visible]);

    // Load mobile money providers when modal is visible and step is 'payment'
    useEffect(() => {
        if (visible && step === 'payment') {
            const fetchProviders = async () => {
                setIsProvidersLoading(true);
                try {
                    // Using the mock function defined above, replace with actual import
                    const response = await getMobileMoneyProviders();
                    const operatorData = response.data?.data?.data || []; 
                    setProviders(operatorData);
                    if (operatorData.length > 0 && !mobileRefId) {
                        // Select Airtel Money if available, otherwise the first one.
                        const airtel = operatorData.find(p => p.name.includes('Airtel Money'));
                        setMobileRefId(airtel?.ref_id || operatorData[0].ref_id); 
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
        }
    }, [visible, step]);

    // --- Validation and Submission Logic ---

    const validatePaymentDetails = (): boolean => {
        if (paymentMethod === 'Card') {
            if (!cardHolderName.trim()) { 
                Alert.alert("Missing Details", "Please enter the card holder's name.");
                return false;
            }
            if (cardNumber.length !== 16 || cardExpiry.length !== 4 || cardCvc.length < 3) {
                Alert.alert("Missing Details", "Please enter a valid 16-digit card number, 4-digit expiry (MMYY), and 3/4-digit CVC.");
                return false;
            }
        } else if (paymentMethod === 'MobileMoney') {
            if (!mobileRefId || mobileNumber.length !== 10) {
                Alert.alert("Missing Details", "Please select an operator and enter a valid 10-digit mobile number.");
                return false;
            }
        }
        return true;
    };

    const handleNextStep = () => {
        if (step === 'review') {
            if (totalAmount <= 0) {
                 Alert.alert("Invalid Amount", "The total repayment amount must be greater than zero.");
                 return;
            }
            setStep('payment');
        } else {
            handleConsolidationPayment();
        }
    };

    const handleConsolidationPayment = async () => {
        if (!validatePaymentDetails()) return;
        
        setIsProcessing(true);

        const paymentPayload = {
            loan_ids: items.map(i => i.id), // Pass the IDs of loans being paid
            total_amount: totalAmount,
            payment_method: paymentMethod === 'Card' ? 'Card' : 'MobileMoney',
            payment_details: paymentMethod === 'Card' ? {
                card_number: cardNumber, 
                expiry: cardExpiry, 
                cvc: cardCvc,
                card_holder_name: cardHolderName, 
            } : {
                phone_number: mobileNumber,
                operator_ref_id: mobileRefId // This is the required ref_id
            }
        };

        try {
            // Using the mock function, replace with actual import
            const response = await consolidatedPayment(paymentPayload);
            
            if (response.status) {
                if (response.status_code === 202) { // Processing status for Mobile Money
                    Toast.show({ type: 'info', text1: 'Payment Processing', text2: response.message });
                } else {
                    Toast.show({ type: 'success', text1: 'Payment Successful', text2: response.message });
                }
                
                if (paymentMethod === 'Card' && response.data?.redirect_url) {
                    Alert.alert("3D Secure Redirect", "Opening bank verification page...");
                    Linking.openURL(response.data.redirect_url);
                }
                
                onPaymentSuccess(); 
                onClose();
            } else {
                throw new Error(response.message || "Unknown error during payment submission.");
            }

        } catch (error) {
            console.error("Consolidated payment failed:", error);
            Toast.show({
                type: 'error',
                text1: 'Payment Failed',
                text2: error instanceof Error ? error.message : 'There was an error processing your consolidated payment.',
            });
        } finally {
            setIsProcessing(false);
        }
    };
    
    // --- Render Methods ---
    
    const renderReviewTab = () => (
        <View style={consolidatedStyles.tabContent}>
            <Text style={modalStyles.sectionLabel}>Loan Repayments to Consolidate</Text>
            <View style={consolidatedStyles.reviewListContainer}>
                {items.map((item, index) => (
                    <View key={item.id} style={consolidatedStyles.loanRow}>
                        <Text style={consolidatedStyles.loanTitleText} numberOfLines={1}>{item.title}</Text>
                        <Text style={consolidatedStyles.loanAmountText}>{formatCurrency(item.amount)}</Text>
                    </View>
                ))}
            </View>
            
            <View style={consolidatedStyles.separator} />
            
            <CalculationRow 
                label="Total Payment Due" 
                value={formatCurrency(totalAmount)} 
                isTotal={true} 
            />
        </View>
    );

    const renderPaymentTab = () => (
        <View style={consolidatedStyles.tabContent}>
            
            {/* Payment Method Selector */}
            <View style={modalStyles.paymentTabs}>
                <PaymentTab 
                    title="Mobile Money" 
                    iconName="cellphone-check"
                    active={paymentMethod === 'MobileMoney'}
                    onPress={() => setPaymentMethod('MobileMoney')}
                />
                <PaymentTab 
                    title="Card Payment" 
                    iconName="credit-card-outline"
                    active={paymentMethod === 'Card'}
                    onPress={() => setPaymentMethod('Card')}
                />
            </View>
            
            <ScrollView contentContainerStyle={{ paddingHorizontal: 20 }}>
                {paymentMethod === 'Card' ? (
                    <CardPaymentForm 
                        holderName={cardHolderName}
                        setHolderName={handleCardHolderNameChange}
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
                    {/* Header */}
                    <View style={modalStyles.header}>
                        <Text style={modalStyles.headerTitle}>Consolidated Repayment</Text>
                        <TouchableOpacity onPress={onClose} style={modalStyles.closeButton}>
                            <Feather name="x" size={24} color={TEXT_DARK} />
                        </TouchableOpacity>
                    </View>
                    
                    {/* Tabs (Review vs Payment) */}
                    <View style={consolidatedStyles.stepTabsContainer}>
                        <TouchableOpacity
                            style={[consolidatedStyles.stepTab, step === 'review' && consolidatedStyles.stepTabActive]}
                            onPress={() => setStep('review')}
                        >
                            <Text style={[consolidatedStyles.stepTabText, step === 'review' && consolidatedStyles.stepTabTextActive]}>1. Review</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[consolidatedStyles.stepTab, step === 'payment' && consolidatedStyles.stepTabActive]}
                            onPress={() => setStep('payment')}
                        >
                            <Text style={[consolidatedStyles.stepTabText, step === 'payment' && consolidatedStyles.stepTabTextActive]}>2. Payment</Text>
                        </TouchableOpacity>
                    </View>

                    {/* Content */}
                    <View style={{ flex: 1 }}>
                        {step === 'review' ? renderReviewTab() : renderPaymentTab()}
                    </View>

                    {/* Footer Button */}
                    <View style={modalStyles.fixedBottomBar}>
                        <TouchableOpacity 
                            style={[
                                modalStyles.continueButton, 
                                step === 'payment' && { backgroundColor: ACCENT_SUCCESS },
                                { opacity: isProcessing ? 0.7 : 1 }
                            ]} 
                            onPress={handleNextStep}
                            disabled={isProcessing || totalAmount <= 0}
                        >
                            {isProcessing ? (
                                <ActivityIndicator color={SURFACE_WHITE} />
                            ) : (
                                <Text style={modalStyles.continueButtonText}>
                                    {step === 'review' 
                                        ? 'Proceed to Payment' 
                                        : `Pay ${formatCurrency(totalAmount)} Now`
                                    }
                                </Text>
                            )}
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    );
};

export default ConsolidatedPaymentModal;


// --- STYLES (Extracted from [id].tsx and adapted for consolidation flow) ---

const consolidatedStyles = StyleSheet.create({
    stepTabsContainer: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        backgroundColor: SURFACE_WHITE,
        paddingHorizontal: 20,
        paddingTop: 10,
        borderBottomWidth: 1,
        borderBottomColor: BORDER_LIGHT,
    },
    stepTab: {
        flex: 1,
        alignItems: 'center',
        paddingVertical: 10,
        borderBottomWidth: 3,
        borderBottomColor: 'transparent',
    },
    stepTabActive: {
        borderBottomColor: THEME_PRIMARY,
    },
    stepTabText: {
        fontSize: 15,
        fontWeight: '600',
        color: TEXT_MUTED,
    },
    stepTabTextActive: {
        color: THEME_PRIMARY,
    },
    tabContent: {
        flex: 1,
        paddingVertical: 20,
        backgroundColor: BACKGROUND_LIGHT,
    },
    reviewListContainer: {
        backgroundColor: SURFACE_WHITE,
        borderRadius: 8,
        marginHorizontal: 20,
        marginBottom: 15,
        borderWidth: 1,
        borderColor: BORDER_LIGHT,
    },
    loanRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingHorizontal: 15,
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: BORDER_LIGHT,
    },
    loanTitleText: {
        fontSize: 14,
        color: TEXT_DARK,
        flex: 1,
        marginRight: 10,
    },
    loanAmountText: {
        fontSize: 14,
        fontWeight: '700',
        color: THEME_PRIMARY,
    },
    separator: {
        height: 1,
        backgroundColor: BORDER_LIGHT,
        marginHorizontal: 20,
        marginVertical: 15,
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
    sectionLabel: {
        fontSize: 15,
        fontWeight: '600',
        color: TEXT_DARK,
        marginBottom: 8,
        paddingHorizontal: 20,
    },
    
    // Forms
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
    formContainer: {
        paddingVertical: 10,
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
        backgroundColor: SURFACE_WHITE,
        padding: 10,
        borderRadius: 5,
        borderWidth: 1,
        borderColor: BORDER_LIGHT,
    },
    operatorContainer: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        marginVertical: 10,
        marginBottom: 20,
    },
    operatorButton: {
        padding: 10,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: BORDER_LIGHT,
        backgroundColor: SURFACE_WHITE,
        flex: 1,
        marginHorizontal: 5,
        alignItems: 'center',
    },
    operatorButtonActive: {
        borderColor: THEME_PRIMARY,
        backgroundColor: THEME_PRIMARY + '10',
    },
    operatorText: {
        fontWeight: '600',
        color: TEXT_DARK,
        fontSize: 14,
    },
    operatorTextActive: {
        color: THEME_PRIMARY,
    },
    
    // Tabs (For Card vs Mobile Money selection)
    paymentTabs: {
        flexDirection: 'row',
        backgroundColor: SURFACE_WHITE,
        borderBottomWidth: 1,
        borderBottomColor: BORDER_LIGHT,
        paddingHorizontal: 20,
        paddingTop: 10,
        marginBottom: 10,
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
    
    // Calculation/Summary Row
    calculationRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: 5,
        marginHorizontal: 20,
        padding: 15,
        backgroundColor: SURFACE_WHITE,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: BORDER_LIGHT,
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
        fontSize: 18,
        fontWeight: '700',
        color: THEME_PRIMARY,
    },
    calcValueTotal: {
        fontSize: 18,
        fontWeight: '700',
        color: THEME_PRIMARY,
    },
    
    // Footer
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
});