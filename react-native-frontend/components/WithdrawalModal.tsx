// components/WithdrawalModal.tsx
import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    Pressable,
    ScrollView,
    StyleSheet,
    ActivityIndicator,
    Platform,
    Modal,
    Dimensions,
} from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { Picker } from '@react-native-picker/picker';
import Toast from 'react-native-toast-message'; 
import { useAuth } from '../hooks/useAuth'; 
import { sendWithdrawalRequest, getMobileMoneyProviders, getBanks } from '../services/api'; 

// --- CONSTANTS & ELEGANT THEME COLORS (Consistent with reference) ---
const THEME_PRIMARY = '#3F51B5';        // Indigo Blue (General Theme Color)
const ACCENT_DANGER = '#D32F2F';        // Red for Withdrawal Action & Errors
const TEXT_DARK = '#1C1C3A';            // Dark Text for Headers and Amounts
const TEXT_MUTED = '#9AA0B0';           // Muted Gray Text
const BACKGROUND_LIGHT = '#F5F7FA';     // Off-White Page Background
const SURFACE_WHITE = '#FFFFFF';        // White surfaces
const BORDER_LIGHT = '#EEEEEE';         // Very Light Gray Border (Used for inputs and headers)

// --- TYPE DEFINITIONS (Unchanged) ---
interface Message { type: 'success' | 'error'; text: string; }
type WithdrawalType = 'Bank Withdrawal' | 'Mobile Money';
interface BankDetails { bankUuid: string; bankName: string; accountNumber: string; accountHolderName: string; email: string; }
interface MobileMoneyDetails { mobileNumber: string; operatorRefId: string; operatorName: string; email: string; }
type WithdrawalDetails = BankDetails | MobileMoneyDetails;
export interface WithdrawalPayload {
    amount: number;
    method: 'bank_withdrawal' | 'mobile_money';
    user_id: string;
    details: WithdrawalDetails;
}
interface ProviderRaw { id?: number; name?: string; ref_id?: string; short_code?: string; supports_withdrawals?: boolean; [k: string]: any; }
interface BankRaw { uuid?: string; name?: string; [k: string]: any; }
interface Provider { id?: number | string; name: string; ref_id?: string; short_code?: string; supports_withdrawals?: boolean; }
interface Bank { uuid: string; name: string; }
interface WithdrawalResponse {
    success: boolean;
    message?: string;
    newBalance?: number;
    [key: string]: any;
}
const extractArray = (res: any): any[] => {
    if (!res) return [];
    if (Array.isArray(res.data)) return res.data;
    if (Array.isArray(res.data?.data)) return res.data.data;
    return [];
};
const formatWithdrawalCurrency = (amount: number | string | undefined): string => {
    const n = Number(amount) || 0;
    return `MK ${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

/* ---------------------------
   Small UI components 
   --------------------------- */
interface FormInputProps {
    label: string; value: string; onChangeText: (text: string) => void; placeholder?: string;
    keyboardType?: 'default' | 'numeric' | 'email-address' | 'phone-pad'; maxLength?: number;
    iconName: string; inputRef?: React.RefObject<TextInput>; onFocus?: () => void; editable?: boolean;
}
const FormInput: React.FC<FormInputProps> = ({ label, value, onChangeText, placeholder, keyboardType = 'default', maxLength, iconName, inputRef, onFocus, editable = true }) => {
    const [isFocused, setIsFocused] = useState(false);
    
    const wrapperStyle = [
        modalStyles.textInputWrapper, 
        !editable && modalStyles.textInputWrapperDisabled, 
        isFocused && modalStyles.textInputWrapperFocused
    ];
    const iconColor = isFocused ? THEME_PRIMARY : TEXT_MUTED; 

    return (
        <View style={modalStyles.inputContainer}>
            <Text style={[modalStyles.label, isFocused && modalStyles.labelFocused]}>{label}</Text>
            <View style={wrapperStyle}>
                <View style={modalStyles.iconWrapperLeft}>
                    <MaterialIcons name={iconName as any} size={20} color={iconColor} />
                </View>
                <TextInput
                    ref={inputRef}
                    style={[modalStyles.textInput, !editable && modalStyles.textInputDisabled]}
                    value={value}
                    onChangeText={onChangeText}
                    placeholder={placeholder}
                    placeholderTextColor={TEXT_MUTED + '80'}
                    keyboardType={keyboardType}
                    maxLength={maxLength}
                    onFocus={() => { setIsFocused(true); onFocus?.(); }}
                    onBlur={() => setIsFocused(false)}
                    selectionColor={THEME_PRIMARY} 
                    editable={editable}
                />
            </View>
        </View>
    );
};

interface MessageBoxProps { message: Message | null; }
const MessageBox: React.FC<MessageBoxProps> = ({ message }) => {
    if (!message) return null;
    const isError = message.type === 'error';
    
    const successColor = THEME_PRIMARY; 

    const boxStyle = isError 
        ? { borderColor: ACCENT_DANGER, backgroundColor: ACCENT_DANGER + '10' } 
        : { borderColor: successColor, backgroundColor: successColor + '10' }; 

    const textStyle = { color: isError ? ACCENT_DANGER : successColor }; 
    const iconName = isError ? 'error-outline' : 'check-circle-outline'; 
    return (
        <View style={[modalStyles.messageBox, boxStyle]}>
            <MaterialIcons name={iconName as any} size={20} style={modalStyles.messageIcon} color={textStyle.color} />
            <Text style={[modalStyles.messageText, textStyle]}>
                {message.text}
            </Text>
        </View>
    );
};
/* ---------------------------
   END Small UI components
   --------------------------- */

/* ---------------------------
   Withdrawal Modal Component (Main)
   --------------------------- */
interface WithdrawalModalProps {
    visible: boolean;
    availableBalance: number; 
    onClose: (didComplete?: boolean) => void;
    onWithdrawalSuccess: (newBalance: number) => void;
}

const WithdrawalModal: React.FC<WithdrawalModalProps> = ({ visible, availableBalance, onClose, onWithdrawalSuccess }) => {
    
    // --- STATE & DATA ---
    const [step, setStep] = useState<1 | 2>(1); 
    const [amount, setAmount] = useState<string>('');
    const [withdrawalAmount, setWithdrawalAmount] = useState<number>(0);
    const [message, setMessage] = useState<Message | null>(null);

    const [method, setMethod] = useState<WithdrawalType>('Bank Withdrawal');
    const [isProcessing, setIsProcessing] = useState<boolean>(false);

    // Details state (for Step 2)
    const [bankDisplayName, setBankDisplayName] = useState<string>('');
    const [bankUuid, setBankUuid] = useState<string>('');
    const [accountNumber, setAccountNumber] = useState<string>('');
    const [accountHolderName, setAccountHolderName] = useState<string>('');
    const [mobileNumber, setMobileNumber] = useState<string>('');
    const [operatorName, setOperatorName] = useState<string>('');
    const [operatorRefId, setOperatorRefId] = useState<string>('');
    const [providers, setProviders] = useState<Provider[]>([]);
    const [banksList, setBanksList] = useState<Bank[]>([]);
    const [loadingProviders, setLoadingProviders] = useState<boolean>(false);
    const [loadingBanks, setLoadingBanks] = useState<boolean>(false);

    const user = useAuth().user;
    const available = Math.max(0, availableBalance || 0); 
    
    // Refs
    const accountNumberRef = useRef<TextInput>(null);
    const accountHolderNameRef = useRef<TextInput>(null);

    // --- HOOKS (Logic Unchanged) ---
    useEffect(() => {
        if (!visible) {
            setStep(1);
            setAmount('');
            setWithdrawalAmount(0);
            setMessage(null);
        }
    }, [visible]);

    useEffect(() => {
        let mounted = true;
        (async function loadLists() {
            setLoadingProviders(true);
            setLoadingBanks(true);
            try {
                const pRaw = await getMobileMoneyProviders();
                const pArr = extractArray(pRaw.data.data);
                const normalized: Provider[] = pArr.map((it: ProviderRaw) => ({
                    id: it.id ?? it.ref_id, name: it.name || it.short_code || String(it.id || ''), ref_id: it.ref_id, short_code: it.short_code, supports_withdrawals: it.supports_withdrawals,
                }));
                if (mounted) {
                    setProviders(normalized);
                    if (!operatorRefId && normalized.length) {
                        const first = normalized[0];
                        setOperatorName(first.name);
                        setOperatorRefId(first.ref_id ?? String(first.id ?? ''));
                    }
                }
            } catch (e) { console.error('Failed to load mobile money providers:', e); } finally { if (mounted) setLoadingProviders(false); }

            try {
                const bRaw = await getBanks();
                const bArr = extractArray(bRaw.data.data);
                const normalizedBanks: Bank[] = bArr.map((it: BankRaw) => ({
                    uuid: it.uuid || it.ref_id || String(it.id || ''), name: it.name || String(it.uuid || it.ref_id || ''),
                }));
                if (mounted) {
                    setBanksList(normalizedBanks);
                    if (!bankUuid && normalizedBanks.length) {
                        setBankUuid(normalizedBanks[0].uuid);
                        setBankDisplayName(normalizedBanks[0].name);
                    }
                }
            } catch (e) { console.error('Failed to load banks:', e); } finally { if (mounted) setLoadingBanks(false); }
        })();
        return () => { mounted = false; };
    }, []); 

    // --- HANDLERS (Step 1 - Logic Unchanged) ---
    const handleAmountChange = (text: string) => {
        const sanitized = text.replace(/[^0-9.]/g, '');
        const parts = sanitized.split('.');
        if (parts.length > 2) { setAmount(amount); return; }
        setAmount(sanitized);
    };

    const handleAmountSubmit = () => {
        const amt = Number(amount || '0');
        if (isNaN(amt) || amt <= 0) {
            setMessage({ type: 'error', text: 'Please enter a valid withdrawal amount.' });
            return;
        }
        if (amt > available) {
            setMessage({ type: 'error', text: 'Amount exceeds available balance.' });
            return;
        }
        setMessage(null);
        setWithdrawalAmount(amt);
        setStep(2); // Move to Step 2
    };

    // --- VALIDATION & SUBMIT (Step 2 - Logic Unchanged) ---
    const checkDetailsValidity = useCallback((): boolean => {
        if (method === 'Bank Withdrawal') {
            return !!bankUuid && !!accountNumber && accountNumber.length >= 5 && !!accountHolderName.trim();
        } else { // Mobile Money
            return !!mobileNumber && mobileNumber.length >= 9 && !!operatorRefId;
        }
    }, [method, bankUuid, accountNumber, accountHolderName, mobileNumber, operatorRefId]);

    const validateAndShowError = useCallback(() => {
        setMessage(null); 
        if (checkDetailsValidity()) {
            return true;
        }
        
        let errorText = 'Please provide all required account details.';
        if (method === 'Bank Withdrawal') {
            errorText = 'Please provide valid bank account details (select bank, account number, and holder name).';
        } else {
            errorText = 'Please provide a valid mobile number and select an operator.';
        }

        setMessage({ type: 'error', text: errorText });
        return false;
    }, [checkDetailsValidity, method]);

    const handleWithdrawal = async () => {
        if (!validateAndShowError()) return; 

        const payload: WithdrawalPayload = {
            amount: withdrawalAmount,
            method: method === 'Bank Withdrawal' ? 'bank_withdrawal' : 'mobile_money',
            user_id: user?.id ? String(user.id) : 'current_lender_id',
            details: method === 'Bank Withdrawal' ? { 
                bankUuid: bankUuid, bankName: bankDisplayName.trim(), 
                accountNumber: accountNumber.replace(/\D/g, ''), 
                accountHolderName: accountHolderName.trim(), 
                email: user?.email || '' 
            } as BankDetails : { 
                mobileNumber: mobileNumber.replace(/\D/g, ''), 
                operatorRefId: operatorRefId, 
                operatorName: operatorName, 
                email: user?.email || ''
            } as MobileMoneyDetails,
        };

        setIsProcessing(true);
        setMessage(null);
        
        try {
            const result: WithdrawalResponse = await sendWithdrawalRequest(payload);
            
            if (result && result.success) {
                const newBalance = result.newBalance ?? (result as any).current_balance;
                if (newBalance !== undefined && newBalance !== null) {
                    onWithdrawalSuccess(newBalance); 
                }
                Toast.show({ type: 'success', text1: 'Request Sent', text2: result.message || "Withdrawal request submitted successfully.", visibilityTime: 4000 });
                onClose(true); 
            } else {
                setMessage({ type: 'error', text: (result && result.message) || "Withdrawal submission failed. Please try again." });
            }
        } catch (e: any) {
            console.error("Withdrawal Error:", e);
            setMessage({ type: 'error', text: e?.message || 'An unexpected network error occurred.' });
        } finally {
            setIsProcessing(false);
        }
    };
    
    // --- RENDER FUNCTIONS ---
    
    const renderStep1Amount = () => (
        <>
            <View style={modalStyles.header}>
                <Text style={modalStyles.headerTitle}>Withdrawal Amount</Text>
                <TouchableOpacity onPress={() => onClose(false)} style={modalStyles.closeButton}>
                    <MaterialIcons name="close" size={24} color={TEXT_MUTED} />
                </TouchableOpacity>
            </View>
            <ScrollView style={modalStyles.scrollViewBase} contentContainerStyle={modalStyles.scrollViewContent} keyboardShouldPersistTaps="handled">
                <View style={modalStyles.formWrapper}>
                    <MessageBox message={message} />
                    
                    {/* Available Balance row (Step 1) - Now a simple detail row */}
                    <View style={[modalStyles.detailRow, { marginBottom: 20 }]}> 
                        <Text style={modalStyles.detailLabel}>Available Balance</Text>
                        <Text style={modalStyles.detailValue}>
                            {formatWithdrawalCurrency(available)}
                        </Text>
                    </View>
                    
                    <View style={modalStyles.inputSection}>
                        <FormInput 
                            label="Enter Withdrawal Amount (MWK)" 
                            value={amount} 
                            onChangeText={handleAmountChange} 
                            placeholder={`Maximum: ${available.toFixed(2)}`} 
                            keyboardType="numeric" 
                            //iconName="attach-money" 
                        />
                    </View>

                    {/* Submit button uses THEME_PRIMARY for continuation */}
                    <TouchableOpacity 
                        style={[ 
                            modalStyles.submitButtonBase, 
                            (Number(amount) <= 0 || Number(amount) > available) ? modalStyles.submitButtonDisabled : modalStyles.submitButtonActivePrimary 
                        ]} 
                        onPress={handleAmountSubmit}
                        disabled={Number(amount) <= 0 || Number(amount) > available}
                    >
                        <MaterialIcons name="arrow-forward" size={20} color="#fff" style={modalStyles.loader} />
                        <Text style={modalStyles.submitTextActive}>
                            Continue to Details
                        </Text>
                    </TouchableOpacity>
                </View>
                <View style={{ height: 30 }} />
            </ScrollView>
        </>
    );

    const renderStep2Details = () => {

        const renderBankInputs = (
            <View style={modalStyles.detailsWrapper}>
                {loadingBanks ? (
                    <View style={modalStyles.loaderBox}><ActivityIndicator color={THEME_PRIMARY} /><Text style={modalStyles.loaderText}>Loading banks...</Text></View>
                ) : banksList && banksList.length ? (
                    // 🔑 FIX: Bank Select Field Styled Like FormInput
                    <View style={modalStyles.inputContainer}>
                        <Text style={[modalStyles.label]}>Select Bank</Text>
                        <View style={modalStyles.textInputWrapper}> 
                            <View style={modalStyles.iconWrapperLeft}>
                                <MaterialIcons name="account-balance" size={20} color={TEXT_MUTED} />
                            </View>
                            <Picker 
                                selectedValue={bankUuid} 
                                onValueChange={(val) => { 
                                    const valStr = String(val);
                                    setBankUuid(valStr);
                                    const found = banksList.find(b => b.uuid === valStr);
                                    setBankDisplayName(found ? found.name : ''); 
                                }} 
                                mode={Platform.OS === 'ios' ? 'dropdown' : 'dropdown'} 
                                style={modalStyles.pickerStyle}
                            >
                                {banksList.map(b => (
                                    <Picker.Item label={b.name} value={b.uuid} key={b.uuid} />
                                ))}
                            </Picker>
                            <View style={modalStyles.iconWrapperRight}>
                                <MaterialIcons name="keyboard-arrow-down" size={24} color={TEXT_MUTED} />
                            </View>
                        </View>
                    </View>
                ) : <Text style={modalStyles.emptyListText}>No banks found.</Text>}
                <FormInput label="Account Number" value={accountNumber} onChangeText={(text) => setAccountNumber(text.replace(/[^0-9]/g, ''))} placeholder="e.g., 1234567890" keyboardType="numeric" iconName="receipt-long" inputRef={accountNumberRef} />
                <FormInput label="Account Holder Name" value={accountHolderName} onChangeText={setAccountHolderName} placeholder="Name as on account" iconName="person" inputRef={accountHolderNameRef} />
            </View>
        );

        const renderMobileMoneyInputs = (
            <View style={modalStyles.detailsWrapper}>
                <FormInput label="Mobile Number" value={mobileNumber} onChangeText={(text) => setMobileNumber(text.replace(/\D/g, '').slice(0, 10))} placeholder="e.g., 099xxxxxxx" maxLength={10} iconName="smartphone" keyboardType="numeric" />
                {loadingProviders ? (
                     <View style={modalStyles.loaderBox}><ActivityIndicator color={THEME_PRIMARY} /><Text style={modalStyles.loaderText}>Loading providers...</Text></View>
                ) : providers && providers.length ? (
                    // 🔑 FIX: Mobile Operator Select Field Styled Like FormInput
                    <View style={modalStyles.inputContainer}>
                        <Text style={[modalStyles.label]}>Select Mobile Operator</Text>
                        <View style={modalStyles.textInputWrapper}>
                            <View style={modalStyles.iconWrapperLeft}>
                                <MaterialIcons name="settings-cell" size={20} color={TEXT_MUTED} />
                            </View>
                            <Picker 
                                selectedValue={operatorRefId} 
                                onValueChange={(val) => {
                                    const valStr = String(val);
                                    setOperatorRefId(valStr);
                                    const found = providers.find(p => (p.ref_id || String(p.id)) === valStr);
                                    setOperatorName(found ? found.name : '');
                                }} 
                                mode={Platform.OS === 'ios' ? 'dropdown' : 'dropdown'} 
                                style={modalStyles.pickerStyle}
                            >
                                {providers.map(p => (
                                    <Picker.Item label={p.name} value={p.ref_id ?? String(p.id)} key={p.ref_id ?? p.id} />
                                ))}
                            </Picker>
                            <View style={modalStyles.iconWrapperRight}>
                                <MaterialIcons name="keyboard-arrow-down" size={24} color={TEXT_MUTED} />
                            </View>
                        </View>
                    </View>
                ) : <Text style={modalStyles.emptyListText}>No mobile money providers found.</Text>}
            </View>
        );
        
        const isSubmitDisabled = isProcessing || !checkDetailsValidity(); 
        const submitButtonText = isProcessing ? 'Processing Withdrawal...' : 'Confirm Withdrawal';
        
        return (
            <>
                <View style={modalStyles.header}>
                    <TouchableOpacity onPress={() => { setStep(1); setMessage(null); }} style={modalStyles.closeButton}>
                        <MaterialIcons name="arrow-back" size={24} color={TEXT_DARK} />
                    </TouchableOpacity>
                    <Text style={modalStyles.headerTitle}>Confirm Details</Text>
                    <TouchableOpacity onPress={() => onClose(false)} style={modalStyles.closeButton}>
                        <MaterialIcons name="close" size={24} color={TEXT_MUTED} />
                    </TouchableOpacity>
                </View>
                <View style={modalStyles.tabBarContainer}>
                    {(['Bank Withdrawal', 'Mobile Money'] as WithdrawalType[]).map((type) => (
                        <Pressable 
                            key={type} 
                            style={[
                                modalStyles.tabButtonBase, 
                                method === type ? modalStyles.tabButtonActive : modalStyles.tabButtonInactive
                            ]} 
                            onPress={() => { setMethod(type); setMessage(null); }}
                            disabled={isProcessing}
                        >
                            <MaterialIcons 
                                name={type === 'Bank Withdrawal' ? 'account-balance' : 'phone-android'} 
                                size={18} 
                                color={method === type ? SURFACE_WHITE : THEME_PRIMARY} 
                            />
                            <Text style={method === type ? modalStyles.tabTextActive : modalStyles.tabTextInactive}>
                                {type}
                            </Text>
                        </Pressable>
                    ))}
                </View>
                <ScrollView 
                    style={modalStyles.scrollViewBase} 
                    contentContainerStyle={modalStyles.scrollViewContent} 
                    keyboardShouldPersistTaps="handled"
                >
                    <View style={modalStyles.formWrapper}>
                        <MessageBox message={message} />
                        
                        {/* Withdrawal Amount Summary */}
                        <View style={[modalStyles.detailRow, { marginBottom: 20 }]}>
                            <Text style={modalStyles.detailLabel}>Withdrawal Amount</Text>
                            <Text style={modalStyles.detailValue}>{formatWithdrawalCurrency(withdrawalAmount)}</Text>
                        </View>

                        <View style={modalStyles.inputSection}>
                            <Text style={modalStyles.detailsHeader}> 
                                {method} Account Details 
                            </Text>
                            {method === 'Bank Withdrawal' ? renderBankInputs : renderMobileMoneyInputs}
                        </View>
                        
                        {/* Instructions Block */}
                        <View style={modalStyles.instructionBox}>
                            <MaterialIcons name="info-outline" size={16} color={THEME_PRIMARY} />
                            <Text style={modalStyles.instructionText}>
                                Withdrawals are typically processed within at a maximum of <Text style={{fontWeight:800}}>1-2 business days</Text>. Please double-check your account details carefully before confirming to avoid delays.
                            </Text>
                        </View>

                        {/* Submit Button uses ACCENT_DANGER for the withdrawal action */}
                        <TouchableOpacity 
                            style={[ 
                                modalStyles.submitButtonBase, 
                                isSubmitDisabled ? modalStyles.submitButtonDisabled : modalStyles.submitButtonActiveDanger 
                            ]} 
                            onPress={handleWithdrawal}
                            disabled={isSubmitDisabled}
                        >
                            <View style={modalStyles.submitContent}>
                                {isProcessing && <ActivityIndicator color="#fff" style={modalStyles.loader} />}
                                {!isProcessing && <MaterialIcons name="check-circle-outline" size={20} color="#fff" style={modalStyles.loader} />}
                                <Text style={modalStyles.submitTextActive}>
                                    {submitButtonText}
                                </Text>
                            </View>
                        </TouchableOpacity>
                    </View>
                    <View style={{ height: 30 }} />
                </ScrollView>
            </>
        );
    };

    return (
        <Modal
            animationType="slide"
            transparent={true}
            visible={visible}
            onRequestClose={() => onClose(false)}
        >
            <Pressable style={modalStyles.centeredView} onPress={() => onClose(false)}>
                <Pressable style={modalStyles.modalView} onPress={(e) => e.stopPropagation()}>
                    {step === 1 ? renderStep1Amount() : renderStep2Details()}
                </Pressable>
            </Pressable>
        </Modal>
    );
};

export default WithdrawalModal;

// --- REFINED STYLES MATCHING CONSOLIDATEDPAYMENTMODAL.TSX DETAILS ---
const modalStyles = StyleSheet.create({
    centeredView: {
        flex: 1,
        justifyContent: 'flex-end',
        alignItems: 'center',
        backgroundColor: 'rgba(0, 0, 0, 0.6)', 
    },
    modalView: {
        width: '100%',
        maxHeight: Dimensions.get('window').height * 0.9,
        backgroundColor: SURFACE_WHITE,
        borderTopLeftRadius: 24, 
        borderTopRightRadius: 24, 
        paddingTop: 10,
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.15, 
        shadowRadius: 10,
        elevation: 10,
    },
    header: {
        width: '100%',
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 15, 
        borderBottomWidth: 1,
        borderBottomColor: BORDER_LIGHT, 
    },
    headerTitle: {
        fontSize: 18, 
        fontWeight: '800', 
        color: TEXT_DARK, 
        flex: 1, 
        textAlign: 'center',
        marginLeft: -30, 
    },
    closeButton: {
        padding: 5,
        width: 30, 
        alignItems: 'center',
        justifyContent: 'center',
    },
    scrollViewBase: {
        width: '100%',
        backgroundColor: BACKGROUND_LIGHT, 
        flexGrow: 1,
    },
    scrollViewContent: {
        paddingBottom: 20,
    },
    formWrapper: {
        width: '100%',
        paddingHorizontal: 20,
        paddingTop: 15, 
    },
    
    // Detail/Summary Row (Used for Available Balance and Withdrawal Amount)
    detailRow: { 
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: 10, 
        marginVertical: 5, 
    },
    detailLabel: {
        fontSize: 15, 
        fontWeight: '500',
        color: TEXT_MUTED,
    },
    detailValue: {
        fontSize: 15,
        fontWeight: '600',
        color: TEXT_DARK,
    },

    // Text elements
    detailsHeader: {
        fontSize: 16, 
        fontWeight: '700',
        color: TEXT_DARK,
        marginBottom: 15,
        marginTop: 10,
    },
    inputSection: {
        paddingTop: 5,
    },
    // Form Input Styles
    inputContainer: { marginBottom: 20 },
    label: { fontSize: 14, color: TEXT_MUTED, marginBottom: 8, fontWeight: '600' },
    labelFocused: { color: THEME_PRIMARY }, 
    textInputWrapper: {
        flexDirection: 'row', alignItems: 'center', backgroundColor: SURFACE_WHITE, 
        borderRadius: 10, borderWidth: 1, borderColor: BORDER_LIGHT, overflow: 'hidden', 
    },
    textInputWrapperFocused: { borderColor: THEME_PRIMARY, backgroundColor: BACKGROUND_LIGHT }, 
    textInputWrapperDisabled: { backgroundColor: BACKGROUND_LIGHT, borderColor: BORDER_LIGHT },
    iconWrapperLeft: { paddingHorizontal: 12, justifyContent: 'center' }, // Renamed from iconWrapper
    textInput: { flex: 1, height: 50, paddingVertical: 10, paddingRight: 15, fontSize: 15, color: TEXT_DARK }, 
    textInputDisabled: { color: TEXT_MUTED },
    
    // 🔑 NEW/UPDATED: Picker specific styles to match FormInput
    pickerStyle: {
        flex: 1, 
        color: TEXT_DARK, 
        // Ensures clean background on Android when flex: 1 is used
        backgroundColor: Platform.OS === 'android' ? 'transparent' : SURFACE_WHITE, 
        height: 50, // Match TextInput height
        // Adjust padding for Android to align text closer to iOS/TextInput
        ...(Platform.OS === 'android' && { paddingLeft: 0, marginLeft: -5, paddingVertical: 0 }),
    },
    iconWrapperRight: { 
        paddingRight: 12, 
        justifyContent: 'center',
    },
    // Tab/Method Selection (Full-width, non-rounded bar)
    tabBarContainer: {
        flexDirection: 'row', 
        backgroundColor: BACKGROUND_LIGHT, 
        width: '100%',
        paddingHorizontal: 10, 
        paddingVertical: 5,
        borderBottomWidth: 1,
        borderColor: BORDER_LIGHT,
    },
    tabButtonBase: {
        flex: 1, 
        flexDirection: 'row', 
        alignItems: 'center', 
        justifyContent: 'center', 
        paddingVertical: 10, 
        borderRadius: 8, 
        marginHorizontal: 4, 
    },
    tabButtonActive: {
        backgroundColor: THEME_PRIMARY, 
        elevation: 2, 
        shadowColor: THEME_PRIMARY, 
        shadowOffset: { width: 0, height: 1 }, 
        shadowOpacity: 0.1, 
        shadowRadius: 2,
    },
    tabButtonInactive: { backgroundColor: 'transparent' },
    tabTextActive: { fontSize: 14, fontWeight: '700', color: SURFACE_WHITE, marginLeft: 8 },
    tabTextInactive: { fontSize: 14, fontWeight: '600', color: THEME_PRIMARY, marginLeft: 8 }, 
    detailsWrapper: { paddingTop: 5 },
    // Instructions Box
    instructionBox: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        backgroundColor: THEME_PRIMARY + '10', 
        borderRadius: 8,
        padding: 12,
        marginTop: 15, 
        marginBottom: 10,
        borderLeftWidth: 3,
        borderLeftColor: THEME_PRIMARY,
    },
    instructionText: {
        flex: 1,
        marginLeft: 10,
        fontSize: 13, 
        color: TEXT_DARK,
        lineHeight: 18,
        fontWeight: '500',
    },
    // Submit button styles
    submitButtonBase: {
        width: '100%', flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
        paddingVertical: 14, 
        borderRadius: 12, marginTop: 30,
    },
    submitButtonActiveDanger: { 
        backgroundColor: ACCENT_DANGER 
    },
    submitButtonActivePrimary: { 
        backgroundColor: THEME_PRIMARY 
    },
    submitButtonDisabled: { 
        backgroundColor: TEXT_MUTED 
    },
    submitContent: { flexDirection: 'row', alignItems: 'center' },
    submitTextActive: { fontSize: 16, fontWeight: '800', color: SURFACE_WHITE, marginLeft: 10 }, 
    loader: { marginRight: 10 },
    // Message Box styles
    messageBox: {
        padding: 15, borderRadius: 10, borderWidth: 1, flexDirection: 'row', 
        alignItems: 'center', marginBottom: 15,
    },
    messageIcon: { marginRight: 12 },
    messageText: { flex: 1, fontSize: 14, fontWeight: '600' },
    // New styles for loading/empty lists
    loaderBox: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', 
        paddingVertical: 15, backgroundColor: SURFACE_WHITE, borderRadius: 8, marginBottom: 15,
        borderWidth: 1, borderColor: BORDER_LIGHT,
    },
    loaderText: { marginLeft: 10, color: TEXT_DARK, fontWeight: '500' },
    emptyListText: { color: TEXT_MUTED, textAlign: 'center', paddingVertical: 15, marginBottom: 15, fontSize: 14 },
});