// File: components/LoanDetail/LenderLoanDetailScreen.tsx
import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  Linking,
  ActivityIndicator,
  Dimensions,
  Image,
  Platform,
} from 'react-native';
import { router } from 'expo-router';
import {
  LoanDetails,
  RepaymentScheduleItem,
  MobileMoneyProvider,
  formatCurrency,
  calculateReturn,
  formatCardNumber,
  formatCardExpiry,
  // Keep the original tokens in case other files depend on them
  CURRENCY_SYMBOL,
  THEME_PRIMARY,
  THEME_ACCENT,
  SURFACE_WHITE,
  TEXT_DARK,
  TEXT_MUTED,
  BORDER_LIGHT,
  ACCENT_SUCCESS,
  ACCENT_DANGER,
  RISK_A,
  RISK_B,
  RISK_C,
  BACKGROUND_LIGHT,
} from './SharedStyles';
import { getMobileMoneyProviders, submitInvestment } from '../../services/api';
import Toast from 'react-native-toast-message';
import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';

// Local avatar path (user-provided file)
const AVATAR_SRC = '/mnt/data/original-1efd5ae99525b242fb657c9c1d0cbc9f.webp';

// Modal sizing
const { height } = Dimensions.get('window');
const MODAL_HEIGHT_PERCENTAGE = 0.78;
const MODAL_HEIGHT = height * MODAL_HEIGHT_PERCENTAGE;

/* -------------------------------------------
   THEME-ALIGNED PRESENTATIONAL STYLES
   (Replaces previous styles/modalStyles with
   theme-friendly cards, rounded radii, shadows)
   ------------------------------------------- */

const cardRadius = 28;
const shadowBase = {
  ...Platform.select({
    ios: { shadowColor: '#000', shadowOpacity: 0.08, shadowOffset: { width: 0, height: 8 }, shadowRadius: 20 },
    android: { elevation: 6 },
  }),
};

const themeStyles = StyleSheet.create({
  fullScreen: { flex: 1, backgroundColor: BACKGROUND_LIGHT || '#F5F7FA' },
  header: {
    height: 64,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'transparent',
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: SURFACE_WHITE || '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...shadowBase,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: TEXT_DARK || '#0F1724',
    flex: 1,
    marginHorizontal: 12,
    textAlign: 'center',
  },

  container: {
    padding: 16,
    paddingBottom: 140,
  },

  // Summary Card (big white rounded card)
  summaryCard: {
    backgroundColor: SURFACE_WHITE || '#fff',
    borderRadius: cardRadius,
    padding: 18,
    marginBottom: 16,
    ...shadowBase,
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryTitle: { fontSize: 18, fontWeight: '800', color: TEXT_DARK || '#0f1724', flex: 1 },
  riskBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    fontSize: 12,
    fontWeight: '700',
    overflow: 'hidden',
  },

  progressBarContainer: {
    height: 8,
    backgroundColor: BORDER_LIGHT || '#EEF2F7',
    borderRadius: 12,
    overflow: 'hidden',
    marginTop: 12,
  },
  progressBar: {
    height: 8,
    backgroundColor: THEME_PRIMARY || '#60A5FA',
    borderRadius: 12,
  },
  progressText: {
    marginTop: 8,
    fontSize: 12,
    color: TEXT_MUTED || '#94A3B8',
  },

  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  detailItem: { flex: 1, alignItems: 'flex-start' },
  detailLabel: { fontSize: 12, color: TEXT_MUTED || '#94A3B8' },
  detailValue: { fontSize: 14, fontWeight: '700', color: TEXT_DARK || '#0F1724', marginTop: 4 },

  sectionTitle: { marginTop: 18, fontSize: 14, fontWeight: '700', color: TEXT_DARK || '#0F1724' },
  detailText: { marginTop: 8, fontSize: 13, color: TEXT_MUTED || '#6B7280', lineHeight: 20 },

  documentLink: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: SURFACE_WHITE || '#fff',
    borderRadius: 16,
    marginTop: 10,
    ...shadowBase,
  },
  documentText: { fontSize: 13, color: THEME_PRIMARY || '#2563EB' },

  repaymentTable: {
    marginTop: 10,
    backgroundColor: SURFACE_WHITE || '#fff',
    borderRadius: 16,
    padding: 12,
    ...shadowBase,
  },
  repaymentHeaderRow: { flexDirection: 'row', marginBottom: 8 },
  repaymentHeaderText: { fontSize: 12, color: TEXT_MUTED || '#94A3B8', fontWeight: '700' },
  repaymentRow: { flexDirection: 'row', paddingVertical: 8, borderTopWidth: 1, borderTopColor: BORDER_LIGHT || '#F1F5F9' },
  repaymentCellText: { fontSize: 13, color: TEXT_DARK || '#0F1724' },

  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    fontWeight: '700',
    fontSize: 12,
  },

  // Bottom bar
  bottomBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 18,
    height: 76,
    backgroundColor: SURFACE_WHITE || '#fff',
    borderRadius: 24,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...shadowBase,
  },
  bottomBarInfo: {},
  bottomBarLabel: { fontSize: 12, color: TEXT_MUTED || '#94A3B8' },
  bottomBarValue: { fontSize: 16, fontWeight: '800', color: TEXT_DARK || '#0F1724' },
  investButton: {
    backgroundColor: TEXT_DARK || '#111827',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 16,
  },
  investButtonText: { color: SURFACE_WHITE || '#fff', fontWeight: '800', fontSize: 14 },

  // Reusable small avatar
  avatarSmall: { width: 42, height: 42, borderRadius: 10, overflow: 'hidden', borderWidth: 2, borderColor: SURFACE_WHITE || '#fff' },
});

/* -------------------------------------------
   Modal / Form themed styles
   ------------------------------------------- */

const themeModalStyles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(12, 14, 20, 0.35)', justifyContent: 'flex-end' },
  modalView: {
    backgroundColor: SURFACE_WHITE || '#fff',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 12,
    paddingHorizontal: 16,
    height: MODAL_HEIGHT,
    ...shadowBase,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 6 },
  headerTitle: { fontSize: 16, fontWeight: '800', color: TEXT_DARK || '#0F1724' },
  closeButton: {
    position: 'absolute',
    right: 14,
    top: 8,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },

  contentScroll: { paddingBottom: 30 },

  loanTitle: { fontSize: 18, fontWeight: '800', color: TEXT_DARK || '#0F1724', marginBottom: 8 },

  summaryBlock: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  summaryItem: { flex: 1, backgroundColor: BACKGROUND_LIGHT || '#F8FAFF', padding: 12, borderRadius: 14, marginHorizontal: 4 },
  summaryLabel: { fontSize: 12, color: TEXT_MUTED || '#94A3B8' },
  summaryValue: { fontSize: 16, fontWeight: '800', marginTop: 6 },

  sectionLabel: { marginTop: 18, fontSize: 13, color: TEXT_MUTED || '#6B7280', fontWeight: '700' },

  input: {
    backgroundColor: BACKGROUND_LIGHT || '#F3F6F9',
    padding: 14,
    borderRadius: 14,
    marginTop: 10,
    fontSize: 16,
    color: TEXT_DARK || '#0F1724',
  },

  inputSmall: {
    backgroundColor: BACKGROUND_LIGHT || '#F3F6F9',
    padding: 10,
    borderRadius: 12,
    marginTop: 6,
    fontSize: 14,
    color: TEXT_DARK || '#0F1724',
  },

  formContainer: { marginTop: 10 },

  formLabel: { fontSize: 12, color: TEXT_MUTED || '#94A3B8' },
  hintText: { fontSize: 12, color: TEXT_MUTED || '#94A3B8', marginTop: 8 },

  operatorContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 8,
  },
  operatorButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: SURFACE_WHITE || '#fff',
    marginRight: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: BORDER_LIGHT || '#EEF2F7',
  },
  operatorButtonActive: {
    backgroundColor: THEME_PRIMARY || '#60A5FA',
  },
  operatorText: { fontSize: 13, color: TEXT_DARK || '#0F1724' },
  operatorTextActive: { color: SURFACE_WHITE || '#fff', fontWeight: '800' },

  calculationContainer: { marginTop: 12, backgroundColor: SURFACE_WHITE || '#fff', borderRadius: 12, padding: 10, ...shadowBase },
  calculationRow: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 6 },
  calcLabel: { fontSize: 13, color: TEXT_MUTED || '#94A3B8' },
  calcValue: { fontSize: 13, fontWeight: '700', color: TEXT_DARK || '#0F1724' },
  calcLabelTotal: { color: TEXT_DARK || '#0F1724' },
  calcValueTotal: { fontSize: 16, fontWeight: '900' },

  divider: { height: 1, backgroundColor: BORDER_LIGHT || '#EEF2F7', marginVertical: 8 },

  paymentTabs: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  tabButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: BACKGROUND_LIGHT || '#F6F9FF',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  tabButtonActive: { backgroundColor: THEME_PRIMARY || '#60A5FA' },
  tabText: { fontSize: 13, color: TEXT_DARK || '#0F1724', marginLeft: 6 },
  tabTextActive: { color: SURFACE_WHITE || '#fff', fontWeight: '800' },

  fixedBottomBar: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 12,
    padding: 12,
    borderRadius: 16,
    backgroundColor: SURFACE_WHITE || '#fff',
    ...shadowBase,
  },

  continueButton: {
    backgroundColor: THEME_ACCENT || THEME_PRIMARY || '#2563EB',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  continueButtonText: { color: SURFACE_WHITE || '#fff', fontSize: 15, fontWeight: '800' },

  processButton: {
    backgroundColor: TEXT_DARK || '#111827',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  processButtonText: { color: SURFACE_WHITE || '#fff', fontSize: 15, fontWeight: '800' },
});

/* -------------------------------------------
   Utility subcomponents (same behavior)
   ------------------------------------------- */

const SummaryItem: React.FC<{ label: string; value: string; color: string }> = ({ label, value, color }) => (
  <View style={[themeModalStyles.summaryItem]}>
    <Text style={themeModalStyles.summaryLabel}>{label}</Text>
    <Text style={[themeModalStyles.summaryValue, { color }]}>{value}</Text>
  </View>
);

const CalculationRow: React.FC<{ label: string; value: string; isTotal: boolean }> = ({ label, value, isTotal }) => (
  <View style={themeModalStyles.calculationRow}>
    <Text style={[themeModalStyles.calcLabel, isTotal && themeModalStyles.calcLabelTotal]}>{label}</Text>
    <Text style={[themeModalStyles.calcValue, isTotal && themeModalStyles.calcValueTotal]}>{value}</Text>
  </View>
);

const PaymentTab: React.FC<{ title: string; active: boolean; onPress: () => void; iconName: string }> = ({
  title,
  active,
  onPress,
  iconName,
}) => (
  <TouchableOpacity style={[themeModalStyles.tabButton, active && themeModalStyles.tabButtonActive]} onPress={onPress}>
    <MaterialCommunityIcons name={iconName as any} size={18} color={active ? SURFACE_WHITE : THEME_PRIMARY} />
    <Text style={[themeModalStyles.tabText, active && themeModalStyles.tabTextActive]}>{title}</Text>
  </TouchableOpacity>
);

/* -------------------------------------------
   Payment Forms (kept logic, styling updated)
   ------------------------------------------- */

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
  return (
    <View style={themeModalStyles.formContainer}>
      <Text style={themeModalStyles.formLabel}>Card Holder Name</Text>
      <TextInput style={themeModalStyles.inputSmall} placeholder="Name on Card" keyboardType="default" value={holderName} onChangeText={setHolderName} autoCapitalize="words" maxLength={50} />

      <Text style={themeModalStyles.formLabel}>Card Number</Text>
      <TextInput style={themeModalStyles.inputSmall} placeholder="Enter 16 Digits" keyboardType="numeric" value={formatCardNumber(number)} onChangeText={setNumber} maxLength={19} />

      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <View style={{ flex: 1, marginRight: 10 }}>
          <Text style={themeModalStyles.formLabel}>Expiry (MM/YY)</Text>
          <TextInput style={themeModalStyles.inputSmall} placeholder="MM/YY" keyboardType="numeric" value={formatCardExpiry(expiry)} onChangeText={setExpiry} maxLength={5} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={themeModalStyles.formLabel}>CVC</Text>
          <TextInput style={themeModalStyles.inputSmall} placeholder="123" keyboardType="numeric" value={cvc} onChangeText={setCvc} maxLength={3} />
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

const MobileMoneyPaymentForm: React.FC<MobileMoneyPaymentFormProps> = ({ providers, mobileNumber, setMobileNumber, mobileRefId, handleOperatorPress, isProvidersLoading }) => {
  if (isProvidersLoading) {
    return (
      <View style={{ padding: 20, alignItems: 'center' }}>
        <ActivityIndicator size="small" color={THEME_PRIMARY} />
        <Text style={{ marginTop: 10, color: TEXT_MUTED }}>Loading operators...</Text>
      </View>
    );
  }

  return (
    <View style={themeModalStyles.formContainer}>
      <Text style={themeModalStyles.formLabel}>Select Mobile Operator</Text>
      <View style={themeModalStyles.operatorContainer}>
        {Array.isArray(providers) && providers.length > 0 ? (
          providers.map((provider) => (
            <TouchableOpacity
              key={provider.id}
              style={[themeModalStyles.operatorButton, mobileRefId === provider.ref_id && themeModalStyles.operatorButtonActive]}
              onPress={() => handleOperatorPress(provider.ref_id)}
            >
              <Text style={[themeModalStyles.operatorText, mobileRefId === provider.ref_id && themeModalStyles.operatorTextActive]}>{provider.name}</Text>
            </TouchableOpacity>
          ))
        ) : (
          <Text style={themeModalStyles.hintText}>No mobile money operators available.</Text>
        )}
      </View>

      <Text style={themeModalStyles.formLabel}>Mobile Money Number</Text>
      <TextInput style={themeModalStyles.inputSmall} placeholder="e.g. 099xxxxxxx" keyboardType="phone-pad" value={mobileNumber} onChangeText={setMobileNumber} maxLength={10} />
      <Text style={themeModalStyles.hintText}>You will receive a prompt on your phone to confirm the payment.</Text>
    </View>
  );
};

/* -------------------------------------------
   Investment Steps & Modal (same behavior,
   styling swapped to themeModalStyles)
   ------------------------------------------- */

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
  handleAmountContinue,
}) => (
  <View style={{ flex: 1 }}>
    <ScrollView contentContainerStyle={themeModalStyles.contentScroll}>
      <Text style={themeModalStyles.loanTitle}>{loan.purpose}</Text>
      <View style={themeModalStyles.summaryBlock}>
        <SummaryItem label="Amount Remaining" value={formatCurrency(amountRemaining)} color={THEME_PRIMARY} />
        <SummaryItem label="Target APR" value={`${loan.annual_percentage_rate.toFixed(1)}%`} color={RISK_A} />
        <SummaryItem label="Term" value={`${loan.term_months} Months`} color={TEXT_DARK} />
      </View>

      <Text style={themeModalStyles.sectionLabel}>Your Investment Amount</Text>
      <TextInput style={themeModalStyles.input} placeholder={formatCurrency(10000)} placeholderTextColor={TEXT_MUTED} value={investmentAmount} onChangeText={handleInvestmentAmountChange} keyboardType="numeric" />

      {numericAmount > 0 && (
        <View style={themeModalStyles.calculationContainer}>
          <CalculationRow label="Principal Investment" value={formatCurrency(numericAmount)} isTotal={false} />
          <CalculationRow label="Expected Interest" value={formatCurrency(expectedInterest)} isTotal={false} />
          <View style={themeModalStyles.divider} />
          <CalculationRow label="Total Expected Return" value={formatCurrency(totalReturn)} isTotal={true} />
        </View>
      )}
      <View style={{ height: 40 }} />
    </ScrollView>

    <View style={themeModalStyles.fixedBottomBar}>
      <TouchableOpacity style={[themeModalStyles.continueButton, { opacity: numericAmount <= 0 ? 0.5 : 1 }]} onPress={handleAmountContinue} disabled={numericAmount <= 0}>
        <Text style={themeModalStyles.continueButtonText}>Continue to Payment</Text>
      </TouchableOpacity>
    </View>
  </View>
);

interface PaymentDetailsFormProps {
  loanId: string;
  numericAmount: number;
  onPaymentSuccess: () => void;
  onClose: () => void;
  setIsProcessing: (isProcessing: boolean) => void;
  isProcessing: boolean;
}

const PaymentDetailsForm: React.FC<PaymentDetailsFormProps> = ({ loanId, numericAmount, onPaymentSuccess, onClose, setIsProcessing, isProcessing }) => {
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

  // Input handlers
  const handleCardNumberChange = (text: string) => {
    const cleanText = text.replace(/[^0-9]/g, '').slice(0, 16);
    setCardNumber(cleanText);
  };

  const handleCardExpiryChange = (text: string) => {
    const cleanText = text.replace(/[^0-9]/g, '').slice(0, 4);
    setCardExpiry(cleanText);
  };

  const handleCardCVCChange = (text: string) => {
    const cleanText = text.replace(/[^0-9]/g, '').slice(0, 3);
    setCardCvc(cleanText);
  };

  const handleCardHolderNameChange = (text: string) => {
    const cleanText = text.replace(/[^a-zA-Z\s\-']/g, '').slice(0, 50);
    setCardHolderName(cleanText);
  };

  const handleMobileNumberChange = (text: string) => {
    const cleanText = text.replace(/[^0-9]/g, '').slice(0, 10);
    setMobileNumber(cleanText);
  };

  const handleOperatorPress = (refId: string) => {
    setMobileRefId(refId);
  };

  // Fetch providers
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
        console.error('Failed to fetch mobile money providers:', error);
        Toast.show({ type: 'error', text1: 'Could not load payment options.' });
        setProviders([]);
      } finally {
        setIsProvidersLoading(false);
      }
    };
    fetchProviders();
  }, []);

  const validatePaymentDetails = (): boolean => {
    if (paymentMethod === 'Card') {
      if (!cardHolderName.trim()) {
        Alert.alert("Missing Details", "Please enter the card holder's name.");
        return false;
      }
      if (cardNumber.length !== 16 || cardExpiry.length !== 4 || cardCvc.length !== 3) {
        Alert.alert('Missing Details', 'Please enter valid card details (Number, Expiry, and CVC).');
        return false;
      }
    } else if (paymentMethod === 'MobileMoney') {
      if (!mobileRefId || mobileNumber.length !== 10) {
        Alert.alert('Missing Details', 'Please select a mobile operator and enter a valid 10-digit mobile number.');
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
      payment_details:
        paymentMethod === 'Card'
          ? {
              card_number: cardNumber,
              expiry: cardExpiry,
              cvc: cardCvc,
              card_holder_name: cardHolderName,
            }
          : {
              phone_number: mobileNumber,
              operator_ref_id: mobileRefId,
            },
    };

    try {
      const response = await submitInvestment(investmentPayload);

      if (response.status) {
        if (response.status === 'processing') {
          Toast.show({ type: 'info', text1: 'Payment Processing', text2: response.message });
        } else {
          Toast.show({ type: 'success', text1: 'Investment Successful', text2: `You have successfully invested ${formatCurrency(numericAmount)}.` });
        }

        if (paymentMethod === 'Card' && response.data?.redirect_url) {
          Alert.alert('Payment Redirection Required', "You will now be redirected to your bank's 3D Secure page for verification.");
          Linking.openURL(response.data.redirect_url);
        }

        onPaymentSuccess();
        onClose();
      } else {
        throw new Error(response.message || 'Unknown error during investment.');
      }
    } catch (error) {
      console.error('Investment submission failed:', error);
      Toast.show({ type: 'error', text1: 'Investment Failed', text2: error instanceof Error ? error.message : 'There was an error processing your investment.' });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={themeModalStyles.paymentTabs}>
        <PaymentTab title="Card Payment" iconName="credit-card-outline" active={paymentMethod === 'Card'} onPress={() => setPaymentMethod('Card')} />
        <PaymentTab title="Mobile Money" iconName="cellphone-check" active={paymentMethod === 'MobileMoney'} onPress={() => setPaymentMethod('MobileMoney')} />
      </View>
      <ScrollView contentContainerStyle={themeModalStyles.contentScroll}>
        <Text style={themeModalStyles.sectionLabel}>Confirm and Pay</Text>
        <CalculationRow label="Investment Amount" value={formatCurrency(numericAmount)} isTotal={false} />

        {paymentMethod === 'Card' ? (
          <CardPaymentForm holderName={cardHolderName} setHolderName={handleCardHolderNameChange} number={cardNumber} setNumber={handleCardNumberChange} expiry={cardExpiry} setExpiry={handleCardExpiryChange} cvc={cardCvc} setCvc={handleCardCVCChange} />
        ) : (
          <MobileMoneyPaymentForm providers={providers} mobileNumber={mobileNumber} setMobileNumber={handleMobileNumberChange} mobileRefId={mobileRefId} handleOperatorPress={handleOperatorPress} isProvidersLoading={isProvidersLoading} />
        )}
        <View style={{ height: 40 }} />
      </ScrollView>

      <View style={themeModalStyles.fixedBottomBar}>
        <TouchableOpacity style={[themeModalStyles.processButton, { opacity: isProcessing ? 0.7 : 1 }]} onPress={handlePaymentProcess} disabled={isProcessing}>
          {isProcessing ? <ActivityIndicator color={SURFACE_WHITE} /> : <Text style={themeModalStyles.processButtonText}>Process Payment ({formatCurrency(numericAmount)})</Text>}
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

const InvestmentModal: React.FC<InvestmentModalProps> = ({ visible, onClose, loan, onInvestmentSuccess, amountRemaining }) => {
  const [step, setStep] = useState<'amount' | 'payment'>('amount');
  const [investmentAmount, setInvestmentAmount] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    if (visible) {
      setStep('amount');
      setInvestmentAmount('');
      setIsProcessing(false);
    }
  }, [visible]);

  const numericAmount = parseFloat(investmentAmount) || 0;
  const { expectedInterest, totalReturn } = useMemo(
    () =>
      calculateReturn(numericAmount, loan.annual_percentage_rate, loan.term_months),
    [numericAmount, loan.annual_percentage_rate, loan.term_months]
  );

  const handleInvestmentAmountChange = (text: string) => {
    const cleanText = text.replace(/[^0-9.]/g, '');
    setInvestmentAmount(cleanText);
  };

  const handleAmountContinue = () => {
    if (numericAmount <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a positive investment amount.');
      return;
    }
    if (numericAmount > amountRemaining) {
      Alert.alert('Amount Too High', `The maximum amount remaining to fund is ${formatCurrency(amountRemaining)}.`);
      return;
    }
    setStep('payment');
  };

  const Header = () => (
    <View style={themeModalStyles.header}>
      <Text style={themeModalStyles.headerTitle}>Invest in {loan.purpose}</Text>
      <TouchableOpacity onPress={onClose} style={themeModalStyles.closeButton}>
        <Feather name="x" size={20} color={TEXT_DARK} />
      </TouchableOpacity>
    </View>
  );

  return (
    <Modal animationType="slide" transparent={true} visible={visible} onRequestClose={onClose}>
      <View style={themeModalStyles.backdrop}>
        <View style={themeModalStyles.modalView}>
          <Header />
          {step === 'amount' ? (
            <InvestmentAmountStep loan={loan} amountRemaining={amountRemaining} investmentAmount={investmentAmount} numericAmount={numericAmount} expectedInterest={expectedInterest} totalReturn={totalReturn} handleInvestmentAmountChange={handleInvestmentAmountChange} handleAmountContinue={handleAmountContinue} />
          ) : (
            <PaymentDetailsForm loanId={loan.id} numericAmount={numericAmount} onPaymentSuccess={onInvestmentSuccess} onClose={onClose} isProcessing={isProcessing} setIsProcessing={setIsProcessing} />
          )}
        </View>
      </View>
    </Modal>
  );
};

/* -------------------------------------------
   MAIN SCREEN (keeps all logic, updated visuals)
   ------------------------------------------- */

interface LenderLoanDetailScreenProps {
  loan: LoanDetails;
  amountRemaining: number;
  onInvestmentSuccess: () => void;
}

const LenderLoanDetailScreen: React.FC<LenderLoanDetailScreenProps> = ({ loan, amountRemaining, onInvestmentSuccess }) => {
  const [isModalVisible, setIsModalVisible] = useState(false);

  const renderRiskBadge = (risk: string) => {
    let riskColor = RISK_C;
    if (risk.startsWith('A')) riskColor = RISK_A;
    else if (risk === 'B') riskColor = RISK_B;
    return (
      <View style={{ backgroundColor: `${riskColor}20`, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 12 }}>
        <Text style={{ color: riskColor, fontWeight: '800', fontSize: 12 }}>{`Risk ${risk}`}</Text>
      </View>
    );
  };

  const isFunded = amountRemaining <= 0;
  const progress = loan.amount_requested > 0 ? loan.amount_funded / loan.amount_requested : 0;
  const progressBarWidth = `${Math.min(progress * 100, 100)}%`;

  return (
    <View style={themeStyles.fullScreen}>
      <View style={themeStyles.header}>
        <TouchableOpacity onPress={() => router.back()} style={themeStyles.backButton}>
          <Ionicons name="arrow-back" size={20} color={SURFACE_WHITE || '#fff'} />
        </TouchableOpacity>
        <Text style={themeStyles.headerTitle} numberOfLines={1}>
          {loan.purpose}
        </Text>
        <Image source={{ uri: AVATAR_SRC }} style={themeStyles.avatarSmall as any} />
      </View>

      <ScrollView contentContainerStyle={themeStyles.container}>
        <View style={themeStyles.summaryCard}>
          <View style={themeStyles.summaryHeader}>
            <Text style={themeStyles.summaryTitle} numberOfLines={2}>
              {loan.purpose}
            </Text>
            {renderRiskBadge(loan.risk_rating)}
          </View>

          <View style={[themeStyles.progressBarContainer, { marginTop: 12 }]}>
            <View style={[themeStyles.progressBar, { width: progressBarWidth }]} />
          </View>

          <Text style={themeStyles.progressText}>
            {formatCurrency(loan.amount_funded)} of {formatCurrency(loan.amount_requested)} Funded ({(progress * 100).toFixed(1)}%)
          </Text>

          <View style={themeStyles.detailRow}>
            <View style={{ flex: 1 }}>
              <Text style={themeStyles.detailLabel}>Amount Remaining</Text>
              <Text style={[themeStyles.detailValue, { color: amountRemaining > 0 ? THEME_PRIMARY : ACCENT_SUCCESS }]}>{formatCurrency(amountRemaining)}</Text>
            </View>

            <View style={{ flex: 1 }}>
              <Text style={themeStyles.detailLabel}>Target APR</Text>
              <Text style={[themeStyles.detailValue, { color: RISK_A }]}>{loan.annual_percentage_rate.toFixed(1)}%</Text>
            </View>

            <View style={{ flex: 1 }}>
              <Text style={themeStyles.detailLabel}>Term</Text>
              <Text style={themeStyles.detailValue}>{loan.term_months} months</Text>
            </View>
          </View>
        </View>

        <Text style={themeStyles.sectionTitle}>Loan Purpose</Text>
        <Text style={themeStyles.detailText}>{loan.description}</Text>

        <Text style={themeStyles.sectionTitle}>Documents</Text>
        {Array.isArray(loan.documents) && loan.documents.length > 0 ? (
          loan.documents.map((doc, index) => (
            <TouchableOpacity
              key={index}
              style={themeStyles.documentLink}
              onPress={() => Alert.alert('Document View', `Simulating opening document: ${doc.title}`)}
            >
              <Feather name="file-text" size={18} color={THEME_PRIMARY} style={{ marginRight: 12 }} />
              <Text style={themeStyles.documentText}>{doc.title}</Text>
            </TouchableOpacity>
          ))
        ) : (
          <Text style={themeStyles.detailText}>No documents provided for this loan.</Text>
        )}

        <Text style={themeStyles.sectionTitle}>Repayment Schedule (First 3 Installments)</Text>
        <View style={themeStyles.repaymentTable}>
          <View style={themeStyles.repaymentHeaderRow}>
            <Text style={[themeStyles.repaymentHeaderText, { flex: 0.5 }]}>#</Text>
            <Text style={[themeStyles.repaymentHeaderText, { flex: 1.5 }]}>Due Date</Text>
            <Text style={[themeStyles.repaymentHeaderText, { flex: 1.5, textAlign: 'right' }]}>Amount</Text>
            <Text style={[themeStyles.repaymentHeaderText, { flex: 1.5, textAlign: 'center' }]}>Status</Text>
          </View>

          {loan.repayment_schedule.slice(0, 3).map((item: RepaymentScheduleItem, idx: number) => (
            <View key={item.installment_number} style={themeStyles.repaymentRow}>
              <Text style={[themeStyles.repaymentCellText, { flex: 0.5 }]}>{item.installment_number}</Text>
              <Text style={[themeStyles.repaymentCellText, { flex: 1.5 }]}>{item.due_date}</Text>
              <Text style={[themeStyles.repaymentCellText, { flex: 1.5, textAlign: 'right' }]}>{formatCurrency(item.scheduled_amount)}</Text>
              <View style={[themeStyles.repaymentCellText, { flex: 1.5, alignItems: 'center' }]}>
                <Text
                  style={[
                    themeStyles.statusBadge,
                    {
                      backgroundColor: item.status === 'Paid' ? `${ACCENT_SUCCESS}20` : `${TEXT_MUTED}20`,
                      color: item.status === 'Paid' ? ACCENT_SUCCESS : TEXT_MUTED,
                    },
                  ]}
                >
                  {item.status}
                </Text>
              </View>
            </View>
          ))}
          {loan.repayment_schedule.length > 3 && <Text style={themeStyles.detailText}>... and {loan.repayment_schedule.length - 3} more installments.</Text>}
        </View>

        <View style={{ height: 120 }} />
      </ScrollView>

      {!isFunded && (
        <View style={themeStyles.bottomBar}>
          <View>
            <Text style={themeStyles.bottomBarLabel}>Min. Investment</Text>
            <Text style={themeStyles.bottomBarValue}>{formatCurrency(1000)}</Text>
          </View>
          <TouchableOpacity style={themeStyles.investButton} onPress={() => setIsModalVisible(true)}>
            <Text style={themeStyles.investButtonText}>Invest Now</Text>
          </TouchableOpacity>
        </View>
      )}

      <InvestmentModal visible={isModalVisible} onClose={() => setIsModalVisible(false)} loan={loan} onInvestmentSuccess={onInvestmentSuccess} amountRemaining={amountRemaining} />

      <Toast />
    </View>
  );
};

export default LenderLoanDetailScreen;
