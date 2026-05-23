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
    Alert,
    Platform,
    Modal, // <-- Added Modal import
} from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { Picker } from '@react-native-picker/picker';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';
import {getFromStorage, useAccount} from '@/hooks/useAccount'
import { sendWithdrawalRequest, getMobileMoneyProviders, getBanks, getWithdrawalHistory } from '../../services/api';
import { Ionicons } from '@expo/vector-icons';

// --- CONSTANTS & COLORS ---
const PRIMARY_BLUE = '#3F51B5';
const ACCENT_GREEN = '#4CAF50';
const ACCENT_RED = '#F44336';
const NEUTRAL_GRAY = '#9CA3AF';

const BACKGROUND_COLOR = '#F0F2F5';
const WHITE_COLOR = '#FFFFFF';

// --- TYPE DEFINITIONS ---
interface Message {
    type: 'success' | 'error';
    text: string;
}
type WithdrawalType = 'Bank Withdrawal' | 'Mobile Money';
interface BankDetails { bankUuid: string; bankName: string; accountNumber: string; accountHolderName: string; }
interface MobileMoneyDetails { mobileNumber: string; operatorRefId: string; operatorName: string; }
type WithdrawalDetails = BankDetails | MobileMoneyDetails;
export interface WithdrawalPayload {
    amount: number;
    method: 'bank_withdrawal' | 'mobile_money';
    user_id: string;
    details: WithdrawalDetails;
}

interface ProviderRaw {
    id?: number;
    name?: string;
    ref_id?: string;
    short_code?: string;
    supports_withdrawals?: boolean;
    [k: string]: any;
}
interface BankRaw {
    uuid?: string;
    name?: string;
    [k: string]: any;
}
interface Provider {
    id?: number | string;
    name: string;
    ref_id?: string;
    short_code?: string;
    supports_withdrawals?: boolean;
}
interface Bank {
    uuid: string;
    name: string;
}

/* ---------------------------
   API History Types (Based on Transaction Schema)
   --------------------------- */
interface HistoryItem {
    id: number;
    user_id: number;
    amount: number; // Will be negative for withdrawals
    type: 'Withdrawal' | 'Deposit';
    loan_id: number | null;
    is_successful: boolean;
    status: 'success' | 'failed' | 'processing';
    reference_id: string;
    // Details can contain specific withdrawal info (e.g., bankName, mobileNumber)
    details: { 
        subtype?: 'bank_withdrawal' | 'mobile_money', 
        bankName?: string, 
        accountNumber?: string,
        accountHolderName?: string,
        operatorName?: string,
        mobileNumber?: string,
        [key: string]: any 
    };
    created_at: string; // Use this for the date
    updated_at: string;
}

// NOTE: Added optional newBalance to reflect the expected API change
interface WithdrawalResponse {
    success: boolean;
    message?: string;
    newBalance?: number; 
    [key: string]: any;
}

interface HistoryResponse {
    success: boolean;
    data: HistoryItem[];
    pagination: {
        total: number;
        per_page: number;
        current_page: number;
        last_page: number;
        next_page_url: string | null;
        prev_page_url: string | null;
    };
}


/* ---------------------------
   Helpers & Utilities
   --------------------------- */
const extractArray = (res: any): any[] => {
    if (!res) return [];
    if (Array.isArray(res)) return res;
    if (Array.isArray(res.data)) return res.data;
    if (Array.isArray(res.data?.data)) return res.data.data;
    if (Array.isArray(res.data?.data?.data)) return res.data.data.data;
    return [];
};

/**
 * Ensures the amount is parsed as a number and formatted as MWK currency string.
 * This function handles large numbers and floating points correctly.
 * @param amount The amount as string or number.
 * @returns Formatted MWK string.
 */
const formatWithdrawalCurrency = (amount: number | string | undefined): string => {
    const n = Number(amount) || 0;
    // Uses locale string for standard formatting, handles large numbers well, and shows absolute value
    return `MWK ${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};


/* ---------------------------
   Small UI components
   --------------------------- */
interface FormInputProps {
    label: string;
    value: string;
    onChangeText: (text: string) => void;
    placeholder?: string;
    keyboardType?: 'default' | 'numeric' | 'email-address' | 'phone-pad';
    maxLength?: number;
    iconName: string;
    inputRef?: React.RefObject<TextInput>;
    onFocus?: () => void;
    editable?: boolean;
}
const FormInput: React.FC<FormInputProps> = ({ label, value, onChangeText, placeholder, keyboardType = 'default', maxLength, iconName, inputRef, onFocus, editable = true }) => (
    <View style={screenStyles.inputContainer}>
        <Text style={screenStyles.label}>{label}</Text>
        <View style={[screenStyles.textInputWrapper, !editable && screenStyles.textInputWrapperDisabled]}>
            <View style={screenStyles.iconWrapper}>
                <MaterialIcons name={iconName as any} size={20} color={PRIMARY_BLUE} />
            </View>
            <TextInput
                ref={inputRef}
                style={[screenStyles.textInput, !editable && screenStyles.textInputDisabled]}
                value={value}
                onChangeText={onChangeText}
                placeholder={placeholder}
                placeholderTextColor={NEUTRAL_GRAY}
                keyboardType={keyboardType}
                maxLength={maxLength}
                onFocus={onFocus}
                selectionColor={PRIMARY_BLUE}
                editable={editable}
            />
        </View>
    </View>
);

interface MessageBoxProps {
    message: Message | null;
}
const MessageBox: React.FC<MessageBoxProps> = ({ message }) => {
    if (!message) return null;

    const boxStyle = message.type === 'success'
        ? { borderColor: ACCENT_GREEN, backgroundColor: ACCENT_GREEN + '10' }
        : { borderColor: ACCENT_RED, backgroundColor: ACCENT_RED + '10' };

    const textStyle = { color: message.type === 'success' ? ACCENT_GREEN : ACCENT_RED };
    const iconName = message.type === 'success' ? 'check-circle' : 'error';

    return (
        <View style={[screenStyles.messageBox, boxStyle]}>
            <MaterialIcons name={iconName as any} size={20} style={screenStyles.messageIcon} color={textStyle.color} />
            <Text style={[screenStyles.messageText, textStyle]}>
                {message.text}
            </Text>
        </View>
    );
};


/* ---------------------------
   Details Modal Component
   --------------------------- */
interface DetailsModalProps {
    isVisible: boolean;
    item: HistoryItem | null;
    onClose: () => void;
}

const WithdrawalDetailsModal: React.FC<DetailsModalProps> = ({ isVisible, item, onClose }) => {
    if (!item) return null;

    // Helper to determine the status text and style (using API status)
    const getStatusStyle = (status: HistoryItem['status']) => {
        switch (status) {
            case 'success': return { color: ACCENT_GREEN, icon: 'check-circle' };
            case 'processing': return { color: PRIMARY_BLUE, icon: 'pending' };
            case 'failed': return { color: ACCENT_RED, icon: 'error' };
            default: return { color: NEUTRAL_GRAY, icon: 'help' };
        }
    };
    
    // Helper to get the display method from the details object
    const getDisplayMethod = (item: HistoryItem): string => {
        const subtype = item.details?.subtype;
        if (subtype === 'bank_withdrawal') return 'Bank Withdrawal';
        if (subtype === 'mobile_money') return 'Mobile Money';
        return 'Withdrawal';
    };
    
    const statusStyle = getStatusStyle(item.status);
    const displayMethod = getDisplayMethod(item);
    const amount = formatWithdrawalCurrency(item.amount);

    return (
        <Modal
            animationType="fade"
            transparent={true}
            visible={isVisible}
            onRequestClose={onClose}
        >
            <View style={modalStyles.centeredView}>
                <View style={modalStyles.modalView}>
                    <Text style={modalStyles.modalTitle}>Withdrawal Details</Text>
                    
                    <View style={modalStyles.detailRow}>
                        <Text style={modalStyles.detailLabel}>Amount:</Text>
                        <Text style={modalStyles.detailValue}>{amount}</Text>
                    </View>
                    <View style={modalStyles.detailRow}>
                        <Text style={modalStyles.detailLabel}>Method:</Text>
                        <Text style={modalStyles.detailValue}>{displayMethod}</Text>
                    </View>
                    <View style={modalStyles.detailRow}>
                        <Text style={modalStyles.detailLabel}>Status:</Text>
                        <Text style={[modalStyles.detailValue, { color: statusStyle.color, fontWeight: '700' }]}>
                            {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
                        </Text>
                    </View>
                    <View style={modalStyles.detailRow}>
                        <Text style={modalStyles.detailLabel}>Transaction Date:</Text>
                        <Text style={modalStyles.detailValue}>{new Date(item.created_at).toLocaleDateString('en-US', { dateStyle: 'medium'})}</Text>
                    </View>
                    <View style={modalStyles.detailRow}>
                        <Text style={modalStyles.detailLabel}>Reference ID:</Text>
                        <Text style={modalStyles.detailValue}>{item.reference_id || 'N/A'}</Text>
                    </View>
                    
                    <View style={modalStyles.detailSeparator} />
                    
                    <Text style={modalStyles.detailsHeader}>Account Information</Text>
                    {displayMethod === 'Bank Withdrawal' && (
                        <>
                            <View style={modalStyles.detailRow}>
                                <Text style={modalStyles.detailLabel}>Bank Name:</Text>
                                <Text style={modalStyles.detailValue}>{item.details?.bankName || 'N/A'}</Text>
                            </View>
                            <View style={modalStyles.detailRow}>
                                <Text style={modalStyles.detailLabel}>Account Number:</Text>
                                <Text style={modalStyles.detailValue}>{item.details?.accountNumber || 'N/A'}</Text>
                            </View>
                            <View style={modalStyles.detailRow}>
                                <Text style={modalStyles.detailLabel}>Account Holder:</Text>
                                <Text style={modalStyles.detailValue}>{item.details?.accountHolderName || 'N/A'}</Text>
                            </View>
                        </>
                    )}
                    {displayMethod === 'Mobile Money' && (
                        <>
                            <View style={modalStyles.detailRow}>
                                <Text style={modalStyles.detailLabel}>Operator:</Text>
                                <Text style={modalStyles.detailValue}>{item.details?.operatorName || 'N/A'}</Text>
                            </View>
                            <View style={modalStyles.detailRow}>
                                <Text style={modalStyles.detailLabel}>Mobile Number:</Text>
                                <Text style={modalStyles.detailValue}>{item.details?.mobileNumber || 'N/A'}</Text>
                            </View>
                        </>
                    )}


                    <TouchableOpacity
                        style={modalStyles.closeButton}
                        onPress={onClose}
                    >
                        <Text style={modalStyles.closeButtonText}>Close</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </Modal>
    );
};


/* ---------------------------
   History Tab
   --------------------------- */
const WithdrawalHistoryTab: React.FC<{ refreshKey: number }> = ({ refreshKey }) => {
    // State to hold the fetched history and loading status
    const [history, setHistory] = useState<HistoryItem[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [page, setPage] = useState<number>(1);
    const [total, setTotal] = useState<number>(0);
    const [lastPage, setLastPage] = useState<number>(1);
    const scrollViewRef = useRef<ScrollView>(null);
    
    // State for modal
    const [selectedItem, setSelectedItem] = useState<HistoryItem | null>(null);

    // Function to fetch the withdrawal history
    const fetchHistory = useCallback(async (pageToFetch: number) => {
        setIsLoading(true);
        try {
            // Assume getWithdrawalHistory handles pagination parameters
            const result: HistoryResponse = await getWithdrawalHistory({ page: pageToFetch });

            if (result && result.success && result.data) {
                setHistory(prev => pageToFetch === 1 ? result.data : [...prev, ...result.data]);
                setTotal(result.pagination.total);
                setLastPage(result.pagination.last_page);
                setPage(pageToFetch);
            } else {
                Alert.alert("Error", "Could not load withdrawal history.");
            }
        } catch (e) {
            console.error('Failed to fetch withdrawal history:', e);
            // Optionally, show an error message in the UI if needed
        } finally {
            setIsLoading(false);
        }
    }, []);

    // Effect to fetch history on mount, tab switch, or after a withdrawal (via refreshKey)
    useEffect(() => {
        // Always fetch page 1 when the key changes or component mounts
        fetchHistory(1);
        // Optionally scroll to top on refresh
        scrollViewRef.current?.scrollTo({ y: 0, animated: false });
    }, [refreshKey, fetchHistory]);
    
    // Helper function to load the next page
    const loadMoreHistory = () => {
        if (page < lastPage && !isLoading) {
            fetchHistory(page + 1);
        }
    };

    // Helper to determine the status text and style
    const getStatusStyle = (status: HistoryItem['status']) => {
        switch (status) {
            case 'success': return { color: ACCENT_GREEN, icon: 'check-circle' };
            case 'processing': return { color: PRIMARY_BLUE, icon: 'pending' };
            case 'failed': return { color: ACCENT_RED, icon: 'error' };
            default: return { color: NEUTRAL_GRAY, icon: 'help' };
        }
    };
    
    // Helper to get the display method from the details object
    const getDisplayMethod = (item: HistoryItem): string => {
        const subtype = item.details?.subtype;
        if (subtype === 'bank_withdrawal') return 'Bank Withdrawal';
        if (subtype === 'mobile_money') return 'Mobile Money';
        return 'Withdrawal';
    };

    // Helper to format the date
    const formatDate = (dateString: string): string => {
        const d = new Date(dateString);
        return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
    };

    return (
        <>
            <ScrollView
                ref={scrollViewRef}
                style={{ width: '100%' }}
                contentContainerStyle={historyStyles.container}
                onScroll={({ nativeEvent }) => {
                    // Simple check for end of scroll
                    const isCloseToBottom = nativeEvent.layoutMeasurement.height + nativeEvent.contentOffset.y >= nativeEvent.contentSize.height - 20;
                    if (isCloseToBottom) {
                        loadMoreHistory();
                    }
                }}
                scrollEventThrottle={400} // Throttle scroll event
            >
                <Text style={historyStyles.header}>Transaction History ({total} total)</Text>
                
                {isLoading && history.length === 0 ? (
                    <View style={historyStyles.emptyState}>
                        <ActivityIndicator size="large" color={PRIMARY_BLUE} />
                        <Text style={historyStyles.emptyText}>Loading history...</Text>
                    </View>
                ) : history.length === 0 ? (
                    <View style={historyStyles.emptyState}>
                        <MaterialIcons name="inbox" size={50} color={NEUTRAL_GRAY} />
                        <Text style={historyStyles.emptyText}>No withdrawal history found.</Text>
                    </View>
                ) : (
                    history.map((item, index) => {
                        const statusStyle = getStatusStyle(item.status);
                        const displayMethod = getDisplayMethod(item);
                        return (
                            <Pressable
                                key={item.id}
                                style={[
                                    historyStyles.itemRow,
                                    index < history.length - 1 && historyStyles.itemSeparator
                                ]}
                                onPress={() => setSelectedItem(item)} // <-- Set selected item on press
                            >
                                <View style={historyStyles.itemIconWrapper}>
                                    <MaterialIcons
                                        name={displayMethod === 'Bank Withdrawal' ? 'account-balance' : 'phone-android'}
                                        size={24}
                                        color={PRIMARY_BLUE}
                                    />
                                </View>
                                <View style={historyStyles.itemDetails}>
                                    <Text style={historyStyles.itemAmount}>
                                        {/* Display absolute value of amount */}
                                        {formatWithdrawalCurrency(item.amount)} 
                                    </Text>
                                    <Text style={historyStyles.itemDate}>{displayMethod} - {formatDate(item.created_at)}</Text>
                                </View>
                                <View style={historyStyles.itemStatus}>
                                    <MaterialIcons name={statusStyle.icon as any} size={16} color={statusStyle.color} />
                                    <Text style={[historyStyles.itemStatusText, { color: statusStyle.color }]}>
                                        {/* Convert status string to proper case display */}
                                        {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
                                    </Text>
                                </View>
                            </Pressable>
                        );
                    })
                )}
                
                {/* Show loading indicator when loading more data */}
                {isLoading && page > 0 && page < lastPage && (
                    <View style={{ paddingVertical: 20 }}>
                        <ActivityIndicator size="small" color={PRIMARY_BLUE} />
                    </View>
                )}

                {/* Show end of list text */}
                {!isLoading && page === lastPage && history.length > 0 && (
                    <Text style={[historyStyles.emptyText, {paddingBottom: 20}]}>--- End of history ---</Text>
                )}

            </ScrollView>

            <WithdrawalDetailsModal
                isVisible={!!selectedItem}
                item={selectedItem}
                onClose={() => setSelectedItem(null)}
            />
        </>
    );
};


/* ---------------------------
   Withdrawal Form Tab (MAIN)
   --------------------------- */
interface WithdrawalFormTabProps {
    availableBalance: number; // Renamed from maxAmount for clarity
    onWithdrawalComplete: () => void;
    onBalanceUpdate: (newBalance: number) => void; // New prop for balance update
}

const WithdrawalFormTab: React.FC<WithdrawalFormTabProps> = ({ availableBalance, onWithdrawalComplete, onBalanceUpdate }) => {
    const [method, setMethod] = useState<WithdrawalType>('Bank Withdrawal');
    const [amount, setAmount] = useState<string>(''); // Keep as string for input
    const [isProcessing, setIsProcessing] = useState<boolean>(false);
    const [message, setMessage] = useState<Message | null>(null);

    const [bankDisplayName, setBankDisplayName] = useState<string>('');
    const [bankUuid, setBankUuid] = useState<string>('');
    const [accountNumber, setAccountNumber] = useState<string>('');
    const [accountHolderName, setAccountHolderName] = useState<string>('');

    const [mobileNumber, setMobileNumber] = useState<string>('');
    const [operatorName, setOperatorName] = useState<string>('');
    const [operatorRefId, setOperatorRefId] = useState<string>('');

    const accountNumberRef = useRef<TextInput>(null);
    const accountHolderNameRef = useRef<TextInput>(null);

    const [providers, setProviders] = useState<Provider[]>([]);
    const [banksList, setBanksList] = useState<Bank[]>([]);
    const [loadingProviders, setLoadingProviders] = useState<boolean>(false);
    const [loadingBanks, setLoadingBanks] = useState<boolean>(false);

    const user = useAuth().user;
    // Use the availableBalance prop
    const available = Math.max(0, Number(useAccount().availableBalance) || 0); 

    // Load providers and banks on mount and set sensible defaults
    useEffect(() => {
        let mounted = true;
        (async function loadLists() {
            setLoadingProviders(true);
            setLoadingBanks(true);
            try {
                const pRaw = await getMobileMoneyProviders();
                const pArr = extractArray(pRaw);
                const normalized: Provider[] = pArr.map((it: ProviderRaw) => ({
                    id: it.id ?? it.ref_id ?? it.uuid ?? it.short_code ?? it.name,
                    name: it.name || it.short_code || String(it.id || ''),
                    ref_id: it.ref_id,
                    short_code: it.short_code,
                    supports_withdrawals: it.supports_withdrawals,
                }));
                if (mounted) {
                    setProviders(normalized);
                    if (!operatorRefId && normalized.length) {
                        const first = normalized[0];
                        setOperatorName(first.name);
                        setOperatorRefId(first.ref_id ?? String(first.id ?? ''));
                    }
                }
            } catch (e) {
                console.error('Failed to load mobile money providers:', e);
            } finally {
                if (mounted) setLoadingProviders(false);
            }

            try {
                const bRaw = await getBanks();
                const bArr = extractArray(bRaw);
                const normalizedBanks: Bank[] = bArr.map((it: BankRaw) => ({
                    uuid: it.uuid || it.ref_id || String(it.id || ''),
                    name: it.name || String(it.uuid || it.ref_id || ''),
                }));
                if (mounted) {
                    setBanksList(normalizedBanks);
                    if (!bankUuid && normalizedBanks.length) {
                        setBankUuid(normalizedBanks[0].uuid);
                        setBankDisplayName(normalizedBanks[0].name);
                    }
                }
            } catch (e) {
                console.error('Failed to load banks:', e);
            } finally {
                if (mounted) setLoadingBanks(false);
            }
        })();

        return () => { mounted = false; };
    }, []);

    // Helper to handle currency input string, allowing only numbers and one decimal
    const handleAmountChange = (text: string) => {
        // Allow digits, and max one decimal point
        const sanitized = text.replace(/[^0-9.]/g, '');
        // Split by decimal point
        const parts = sanitized.split('.');
        if (parts.length > 2) {
            // If more than one decimal, keep the original text
            setAmount(amount);
            return;
        }
        setAmount(sanitized);
    };

    const validateForm = useCallback(() => {
        const amt = Number(amount || '0');
        if (isNaN(amt) || amt <= 0) {
            setMessage({ type: 'error', text: 'Enter a valid withdrawal amount.' });
            return false;
        }
        if (amt > available) {
            setMessage({ type: 'error', text: `Amount exceeds available withdrawal balance: ${formatWithdrawalCurrency(available)}.` });
            return false;
        }

        if (method === 'Bank Withdrawal') {
            if (!bankUuid || !bankDisplayName.trim() || !accountNumber.trim() || !accountHolderName.trim()) {
                setMessage({ type: 'error', text: 'Fill in complete bank account details.' });
                return false;
            }
            if (accountNumber.replace(/\D/g, '').length < 5) {
                setMessage({ type: 'error', text: 'Account number seems too short. Please verify.' });
                return false;
            }
        } else {
            if (!mobileNumber.trim() || mobileNumber.replace(/\D/g, '').length < 7 || mobileNumber.replace(/\D/g, '').length > 10) {
                setMessage({ type: 'error', text: 'Enter a valid mobile number (7-10 digits usually).' });
                return false;
            }
            if (!operatorRefId) {
                setMessage({ type: 'error', text: 'Select a mobile money operator.' });
                return false;
            }
        }
        setMessage(null);
        return true;
    }, [amount, method, bankUuid, bankDisplayName, accountNumber, accountHolderName, mobileNumber, operatorRefId, available]);

    const clearForm = useCallback(() => {
        setAmount('');
        // No need to clear bank/operator details, they can persist for convenience
    }, []);

    const handleWithdrawal = async () => {
        if (!validateForm()) return;
        
        // Ensure the amount is parsed as a float just before submission
        const amt = parseFloat(amount);

        const payload: WithdrawalPayload = {
            amount: amt,
            method: method === 'Bank Withdrawal' ? 'bank_withdrawal' : 'mobile_money',
            user_id: user?.id ? String(user.id) : 'current_lender_id',
            details: method === 'Bank Withdrawal'
                ? {
                    bankUuid: bankUuid,
                    bankName: bankDisplayName.trim(),
                    accountNumber: accountNumber.replace(/\D/g, ''),
                    accountHolderName: accountHolderName.trim(),
                    email:user.email
                } as BankDetails 
                : {
                    mobileNumber: mobileNumber.replace(/\D/g, ''),
                    operatorRefId: operatorRefId,
                    operatorName: operatorName,
                    email:user.email
                } as MobileMoneyDetails, 
        };

        setIsProcessing(true);
        setMessage(null);

        try {
            // Changed result type to be more permissive, awaiting newBalance
            const result: WithdrawalResponse = await sendWithdrawalRequest(payload);
            if (result && result.success) {
                // FIX: Use newBalance from the interface or fallback to current_balance
                const newBalance = result.newBalance ?? (result as any).current_balance;
                if (newBalance !== undefined && newBalance !== null) {
                    onBalanceUpdate(newBalance); // Update balance in parent      
                }
                Alert.alert("Success", result.message || "Withdrawal request submitted successfully.");
                setMessage({ type: 'success', text: result.message || "Withdrawal request submitted successfully." });
                clearForm();

                // >>> NEW LOGIC: Update the available balance
                // else {
                    // Fallback: If newBalance is not returned, the balance update 
                    // should typically happen by re-fetching user data in the parent,
                    // or by simply deducting the amount (less robust).
                    // Since we're not re-fetching user data here, we rely on the API to return the new balance.
                    // If it doesn't, we will assume the balance wasn't updated and only rely on the history refresh.
                //}
                // <<< END NEW LOGIC
                
                onWithdrawalComplete(); // Refresh history
            } else {
                setMessage({ type: 'error', text: (result && result.message) || "Withdrawal submission failed." });
                onWithdrawalComplete(); // Refresh history on failed withdrawal
            }
        } catch (e: any) {
            console.error("Withdrawal API Error:", e);
            setMessage({
                type: 'error',
                text: e?.message ? e.message : "Network error or API call failed. See console for details."
            });
            onWithdrawalComplete(); // Refresh history on network/API error
        } finally {
            setIsProcessing(false);
        }
    };

    const renderBankInputs = useMemo(() => (
        <View style={screenStyles.detailsWrapper}>
            {loadingBanks ? (
                <Text style={{ paddingHorizontal: 15, color: NEUTRAL_GRAY }}>Loading banks...</Text>
            ) : banksList && banksList.length ? (
                <View style={{ paddingHorizontal: 15, marginBottom: 10 }}>
                    <Text style={[screenStyles.label, { marginBottom: 6 }]}>Select Bank</Text>
                    <View style={pickerWrapperStyle()}>
                        <Picker
                            selectedValue={bankUuid}
                            onValueChange={(val) => {
                                const valStr = String(val);
                                setBankUuid(valStr);
                                const found = banksList.find(b => b.uuid === valStr);
                                setBankDisplayName(found ? found.name : ''); // Set name based on selection
                            }}
                            mode={Platform.OS === 'ios' ? 'dialog' : 'dropdown'}
                        >
                            {banksList.map(b => (
                                <Picker.Item label={b.name} value={b.uuid} key={b.uuid} />
                            ))}
                        </Picker>
                    </View>
                </View>
            ) : null}

            {/* Read-only Bank Name Field if UUID is set (i.e. selected from list) */}
            <FormInput
                label="Bank Name (Selected)"
                value={bankDisplayName}
                onChangeText={setBankDisplayName} 
                placeholder="Select bank above"
                iconName="account-balance"
                editable={false} // Always read-only as value comes from selection
            />
            <FormInput
                label="Account Number"
                value={accountNumber}
                onChangeText={(text) => setAccountNumber(text.replace(/[^0-9]/g, ''))}
                placeholder="e.g., 1234567890"
                keyboardType="numeric"
                iconName="receipt-long"
                inputRef={accountNumberRef}
            />
            <FormInput
                label="Account Holder Name"
                value={accountHolderName}
                onChangeText={setAccountHolderName}
                placeholder="Name as on account"
                iconName="person"
                inputRef={accountHolderNameRef}
            />
        </View>
    ), [bankDisplayName, bankUuid, accountNumber, accountHolderName, banksList, loadingBanks]);

    const renderMobileMoneyInputs = useMemo(() => (
        <View style={screenStyles.detailsWrapper}>
            <FormInput
                label="Mobile Number"
                value={mobileNumber}
                onChangeText={(text) => setMobileNumber(text.replace(/\D/g, '').slice(0, 10))}
                placeholder="e.g., 099xxxxxxx"
                maxLength={10}
                iconName="smartphone"
                keyboardType="numeric"
            />
            {loadingProviders ? (
                <Text style={{ paddingHorizontal: 15, color: NEUTRAL_GRAY }}>Loading providers...</Text>
            ) : providers && providers.length ? (
                <View style={{ paddingHorizontal: 15, marginTop: 8 }}>
                    <Text style={[screenStyles.label, { marginBottom: 6 }]}>Select Mobile Operator</Text>
                    <View style={pickerWrapperStyle()}>
                        <Picker
                            selectedValue={operatorRefId}
                            onValueChange={(val) => {
                                const valStr = String(val);
                                setOperatorRefId(valStr);
                                const found = providers.find(p => (p.ref_id ?? String(p.id)) === valStr);
                                setOperatorName(found ? found.name : '');
                            }}
                            mode={Platform.OS === 'ios' ? 'dialog' : 'dropdown'}
                        >
                            {providers.map(p => {
                                const value = p.ref_id ?? String(p.id ?? '');
                                return <Picker.Item label={p.name} value={value} key={value} />;
                            })}
                        </Picker>
                    </View>
                </View>
            ) : (
                // Fallback UI (simplified/mocked as API fetching is preferred)
                <FormInput
                    label="Mobile Operator Name"
                    value={operatorName}
                    onChangeText={(val) => { setOperatorName(val); setOperatorRefId(''); }}
                    placeholder="e.g. Airtel Money"
                    iconName="business"
                />
            )}
        </View>
    ), [mobileNumber, operatorName, providers, loadingProviders, operatorRefId]);

    const isFormValid = useMemo(() => {
        const amt = Number(amount || '0');
        if (isNaN(amt) || amt <= 0 || amt > available) return false;

        if (method === 'Bank Withdrawal') {
            return !!bankDisplayName.trim() && accountNumber.replace(/\D/g, '').length >= 5 && !!accountHolderName.trim();
        } else {
            return mobileNumber.replace(/\D/g, '').length >= 7 && mobileNumber.replace(/\D/g, '').length <= 10 && !!operatorRefId;
        }
    }, [amount, available, method, bankDisplayName, accountNumber, accountHolderName, mobileNumber, operatorRefId]);

    const isSubmitDisabled = isProcessing || available <= 0 || !isFormValid;

    const submitButtonText = useMemo(() => {
        if (isProcessing) return 'Processing Withdrawal...';
        if (available <= 0) return 'No Available Balance';
        return 'Confirm Withdrawal';
    }, [isProcessing, available]);

    return (
        <View style={screenStyles.formWrapper}>
            <MessageBox message={message} />

            <View style={screenStyles.balanceBox}>
                <Text style={screenStyles.balanceLabel}>Available Withdrawal Balance</Text>
                <Text style={[screenStyles.balanceAmount, { color: WHITE_COLOR }]}>
                    {formatWithdrawalCurrency(available)}
                </Text>
                <Text style={screenStyles.balanceFooter}>Funds will be credited to your chosen account.</Text>
            </View>

            <View style={screenStyles.inputSection}>
                <FormInput
                    label="Withdrawal Amount (MWK)"
                    value={amount}
                    onChangeText={handleAmountChange} // Using the fixed handler
                    placeholder={`Max: ${available.toFixed(2)}`}
                    keyboardType="numeric"
                    iconName="attach-money"
                />
            </View>

            <Text style={screenStyles.sectionHeader}>Choose Withdrawal Method</Text>
            <View style={screenStyles.tabContainer}>
                {(['Bank Withdrawal', 'Mobile Money'] as WithdrawalType[]).map((type) => (
                    <Pressable
                        key={type}
                        style={[
                            screenStyles.tabButtonBase,
                            method === type ? screenStyles.tabButtonActive : screenStyles.tabButtonInactive
                        ]}
                        onPress={() => {
                            setMethod(type);
                            setMessage(null);
                        }}
                        disabled={isProcessing}
                    >
                        <MaterialIcons
                            name={type === 'Bank Withdrawal' ? 'account-balance' : 'phone-android'}
                            size={18}
                            color={method === type ? WHITE_COLOR : PRIMARY_BLUE}
                        />
                        <Text style={method === type ? screenStyles.tabTextActive : screenStyles.tabTextInactive}>
                            {type}
                        </Text>
                    </Pressable>
                ))}
            </View>

            <View style={screenStyles.inputSection}>
                <Text style={screenStyles.detailsHeader}>
                    {method} Account Details
                </Text>
                {method === 'Bank Withdrawal' ? renderBankInputs : renderMobileMoneyInputs}
            </View>

            <TouchableOpacity
                style={[
                    screenStyles.submitButtonBase,
                    isSubmitDisabled ? screenStyles.submitButtonDisabled : screenStyles.submitButtonActive
                ]}
                onPress={handleWithdrawal}
                disabled={isSubmitDisabled}
            >
                <View style={screenStyles.submitContent}>
                    {isProcessing && <ActivityIndicator color="#fff" style={screenStyles.loader} />}
                    {!isProcessing && <MaterialIcons name="send" size={20} color="#fff" style={screenStyles.loader} />}
                    <Text style={screenStyles.submitTextActive}>
                        {submitButtonText}
                    </Text>
                </View>
            </TouchableOpacity>

            <Text style={screenStyles.footerText}>
                Note: The withdrawal process may take up to 24 hours. A transaction fee may apply.
            </Text>
        </View>
    );
}

/* --------------------------- Helper: picker wrapper style for a nicer box --------------------------- */
const pickerWrapperStyle = () => ({
    borderRadius: 8,
    borderWidth: 1,
    borderColor: NEUTRAL_GRAY + '50',
    backgroundColor: WHITE_COLOR,
    overflow: 'hidden',
});

/* ---------------------------
   Main Screen Component
   --------------------------- */
const MainWithdrawalScreen: React.FC = () => {
    const params = useLocalSearchParams();
    const maxAmountParam = params.maxAmount as string | undefined;

    // State variable to force history refresh
    const [historyRefreshKey, setHistoryRefreshKey] = useState<number>(0);

    // >>> NEW LOGIC: Calculate initial balance and store in state
    const initialMaxAmount = useMemo(() => {
        const parsedAmount = parseFloat(maxAmountParam || '0');
        return isNaN(parsedAmount) ? 0 : parsedAmount;
    }, [maxAmountParam]);
    // Callback to update the balance state
    
    // <<< END NEW LOGIC

    const [activeTab, setActiveTab] = useState<'Withdrawal' | 'History'>('Withdrawal');
    const router = useRouter(); 

    // Callback function to trigger refresh (now just increments the key)
    const triggerHistoryRefresh = useCallback(() => {
        setHistoryRefreshKey(prev => prev + 1);
    }, []);

    // Effect to force a refresh if the user switches to the History tab
    useEffect(() => {
        if (activeTab === 'History') {
            triggerHistoryRefresh();
        }
    }, [activeTab, triggerHistoryRefresh]);
    //Use Effect to get available balance from useAccount
    const {availableBalance, updateBalance} = useState('0.00');
    const [isBalanceLoaded, setIsBalanceLoaded] = useState(false);
        useEffect(() => {
        const loadBalance = async () => {
        try {
            const balance = await getFromStorage('AvailableBalance');
            if (balance !== null) {
            // If a price is found, use it (parse it as a float)
            updateBalance(balance);
            }
        } catch (error) {
            console.error("Failed to load price from storage:", error);
        } finally {
            setIsBalanceLoaded(true);
        }
        };
        
        loadBalance();
    }, []);
    return (
        <View style={screenStyles.mainContainer}>
            {/* Custom Header (The "second header") - Restored */}
            <View style={screenStyles.stickyHeader}>
                
            </View>
            <View style={screenStyles.stickyHeader}>
                {/* Tabs */}
                <TouchableOpacity onPress={() => router.back()} style={screenStyles.backButton}>
                    <Ionicons name="arrow-back" size={24} color={WHITE_COLOR} />
                </TouchableOpacity>
                <Text style={screenStyles.headerTitle} numberOfLines={1}>{activeTab === 'Withdrawal' ? 'Initiate Withdrawal' : 'Withdrawal History'}</Text>
                <View style={{ width: 24 }} /> 
                <View style={screenStyles.globalTabContainer}>
                    {(['Withdrawal', 'History'] as Array<'Withdrawal' | 'History'>).map((type) => (
                        <Pressable
                            key={type}
                            style={[
                                screenStyles.tabButtonBase,
                                activeTab === type ? screenStyles.tabButtonActive : screenStyles.tabButtonInactive,
                                { marginHorizontal: 5 }
                            ]}
                            onPress={() => setActiveTab(type)}
                        >
                            <MaterialIcons
                                name={type === 'Withdrawal' ? 'money' : 'history'}
                                size={18}
                                color={activeTab === type ? WHITE_COLOR : PRIMARY_BLUE}
                            />
                            <Text style={activeTab === type ? screenStyles.tabTextActive : screenStyles.tabTextInactive}>
                                {type}
                            </Text>
                        </Pressable>
                    ))}
                </View>
            </View>

            <ScrollView
                style={screenStyles.scrollViewBase}
                contentContainerStyle={screenStyles.scrollViewContent}
                keyboardShouldPersistTaps="handled"
            >
                <View style={screenStyles.mainWrapper}>
                    {activeTab === 'Withdrawal' ? (
                        <WithdrawalFormTab 
                            availableBalance={availableBalance} // Use state variable
                            onWithdrawalComplete={triggerHistoryRefresh} // Fallback to refresh history if balance not returned
                            onBalanceUpdate={() => {}} // New: Update balance and refresh history
                        />
                    ) : (
                        <WithdrawalHistoryTab 
                            refreshKey={historyRefreshKey} // Pass the key to force re-fetch
                        />
                    )}
                </View>
            </ScrollView>
        </View>
    );
}

/* ---------------------------
   EXPO-ROUTER CONFIGURATION
   --------------------------- */
/**
 * Hides the native navigation header (the "first header") for this screen.
 */
export const options = {
  headerShown: false,
};


/* ==========================================================
   MODAL STYLES (New)
   ========================================================== */
const modalStyles = StyleSheet.create({
    centeredView: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
    },
    modalView: {
        margin: 20,
        backgroundColor: WHITE_COLOR,
        borderRadius: 15,
        padding: 30,
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: {
            width: 0,
            height: 2,
        },
        shadowOpacity: 0.25,
        shadowRadius: 4,
        elevation: 5,
        width: '90%',
        maxWidth: 400,
    },
    modalTitle: {
        fontSize: 22,
        fontWeight: 'bold',
        marginBottom: 20,
        color: PRIMARY_BLUE,
    },
    detailRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        width: '100%',
        paddingVertical: 6,
        borderBottomWidth: 1,
        borderBottomColor: BACKGROUND_COLOR,
    },
    detailLabel: {
        fontSize: 14,
        fontWeight: '500',
        color: '#4B5563',
    },
    detailValue: {
        fontSize: 14,
        fontWeight: '600',
        color: '#333',
        maxWidth: '60%',
        textAlign: 'right',
    },
    detailSeparator: {
        height: 1,
        backgroundColor: NEUTRAL_GRAY + '30',
        width: '100%',
        marginVertical: 15,
    },
    detailsHeader: {
        fontSize: 16,
        fontWeight: '700',
        color: PRIMARY_BLUE,
        marginBottom: 10,
        alignSelf: 'flex-start',
    },
    closeButton: {
        backgroundColor: PRIMARY_BLUE,
        borderRadius: 8,
        padding: 12,
        elevation: 2,
        marginTop: 20,
        width: '100%',
    },
    closeButtonText: {
        color: WHITE_COLOR,
        fontWeight: 'bold',
        textAlign: 'center',
        fontSize: 16,
    },
});

/* ==========================================================
   EXISTING STYLES (Modified historyStyles for better layout)
   ========================================================== */
const historyStyles = StyleSheet.create({
    container: {
        padding: 0,
        width: '100%',
        backgroundColor: BACKGROUND_COLOR,
    },
    header: {
        fontSize: 18,
        fontWeight: 'bold',
        color: PRIMARY_BLUE,
        marginBottom: 15,
        borderBottomWidth: 1,
        borderBottomColor: NEUTRAL_GRAY + '30',
        paddingBottom: 10,
        backgroundColor: WHITE_COLOR,
        paddingHorizontal: 15,
        paddingTop: 10,
    },
    itemRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 15,
        backgroundColor: WHITE_COLOR,
        paddingHorizontal: 15,
        // Add a slight press effect for feedback
        opacity: 1, 
    },
    itemSeparator: {
        borderBottomWidth: 1,
        borderBottomColor: BACKGROUND_COLOR,
    },
    itemIconWrapper: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: BACKGROUND_COLOR,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 15,
    },
    itemDetails: {
        flex: 1,
    },
    itemAmount: {
        fontSize: 16,
        fontWeight: '700',
        color: '#333',
    },
    itemDate: {
        fontSize: 12,
        color: NEUTRAL_GRAY,
        marginTop: 2,
    },
    itemStatus: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    itemStatusText: {
        fontSize: 14,
        fontWeight: '600',
        marginLeft: 5,
    },
    emptyState: {
        alignItems: 'center',
        paddingVertical: 40,
        backgroundColor: WHITE_COLOR,
    },
    emptyText: {
        marginTop: 10,
        fontSize: 16,
        color: NEUTRAL_GRAY,
        textAlign: 'center',
    }
});

const screenStyles = StyleSheet.create({
    mainContainer: { flex: 1, backgroundColor: BACKGROUND_COLOR },
    scrollViewBase: { flex: 1, width: '100%' },
    scrollViewContent: { paddingVertical: 0, alignItems: 'center' },
    mainWrapper: { width: '100%', maxWidth: 600 },
 header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 15,
        paddingVertical: 15,
        paddingTop: 50,
        backgroundColor: PRIMARY_BLUE,
        borderBottomLeftRadius: 10,
        borderBottomRightRadius: 10,
    },
    backButton: {
        paddingRight: 15,
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: WHITE_COLOR,
        flex: 1,
        textAlign: 'center',
    },
    formWrapper: {
        width: '100%',
        paddingHorizontal: 15,
    },

    inputSection: {
        backgroundColor: WHITE_COLOR,
        borderRadius: 8,
        padding: 15,
        marginBottom: 20,
        borderWidth: 1,
        borderColor: NEUTRAL_GRAY + '10',
    },
    
    // CUSTOM HEADER STYLES (RESTORED)
    stickyHeader: {
        backgroundColor: WHITE_COLOR,
        borderBottomWidth: 1,
        borderBottomColor: NEUTRAL_GRAY + '20',
        paddingBottom: 5,
    },
    headerContent: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 15,
        paddingTop: 40, // Added padding to clear the device status bar
        paddingBottom: 5,
        marginTop:-15,
    },
    backButton: {
        paddingRight: 15,
    },
    header: {
        fontSize: 22,
        fontWeight: 'bold',
        color: PRIMARY_BLUE
    },

    balanceBox: {
        marginVertical: 15,
        marginHorizontal: 15,
        padding: 18,
        backgroundColor: PRIMARY_BLUE,
        borderRadius: 10,
        alignItems: 'center',
    },
    balanceLabel: {
        fontSize: 14,
        color: WHITE_COLOR,
        fontWeight: '500'
    },
    balanceAmount: {
        fontSize: 32,
        fontWeight: '900',
        color: WHITE_COLOR,
        marginTop: 5,
    },
    balanceFooter: {
        fontSize: 10,
        color: '#ffffffaa',
        marginTop: 10,
    },

    sectionHeader: {
        fontSize: 16,
        fontWeight: '700',
        color: '#333',
        marginTop: 10,
        marginBottom: 10,
        paddingHorizontal: 15,
    },
    inputContainer: { marginBottom: 15 },
    label: {
        fontSize: 13,
        fontWeight: '600',
        color: '#4B5563',
        marginBottom: 5
    },
    textInputWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 8,
        borderWidth: 1,
        borderColor: NEUTRAL_GRAY + '50',
        backgroundColor: WHITE_COLOR,
        height: 48,
    },
    textInputWrapperDisabled: {
        backgroundColor: BACKGROUND_COLOR,
        borderColor: NEUTRAL_GRAY + '30',
    },
    textInput: {
        flex: 1,
        paddingHorizontal: 10,
        paddingVertical: 10,
        color: '#333',
        fontSize: 16,
        marginLeft: 45,
    },
    textInputDisabled: {
        color: NEUTRAL_GRAY,
    },
    iconWrapper: {
        position: 'absolute',
        left: 0,
        height: '100%',
        justifyContent: 'center',
        paddingLeft: 12,
        zIndex: 1
    },

    carrierSelectPressable: {
        width: '100%',
        height: 48,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderRadius: 8,
        borderWidth: 1,
        borderColor: NEUTRAL_GRAY + '50',
        backgroundColor: WHITE_COLOR,
        paddingHorizontal: 12,
    },
    carrierSelectText: {
        color: '#333',
        fontWeight: '500',
        flex: 1,
    },

    messageBox: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 8,
        borderWidth: 1,
        padding: 12,
        marginBottom: 20,
        width: '100%',
        marginTop: 10,
    },
    messageIcon: {
        marginRight: 10,
    },
    messageText: {
        flex: 1,
    },

    globalTabContainer: {
        flexDirection: 'row',
        columnGap: 10,
        paddingHorizontal: 15,
        paddingVertical: 5,
        backgroundColor: WHITE_COLOR,
    },
    tabContainer: {
        flexDirection: 'row',
        columnGap: 10,
        padding: 5,
        backgroundColor: BACKGROUND_COLOR,
        borderRadius: 10,
        marginBottom: 20,
        marginHorizontal: 15,
    },
    tabButtonBase: {
        flex: 1,
        flexDirection: 'row',
        paddingVertical: 10,
        paddingHorizontal: 10,
        borderRadius: 8,
        justifyContent: 'center',
        alignItems: 'center',
    },
    tabButtonActive: {
        backgroundColor: PRIMARY_BLUE,
    },
    tabButtonInactive: {
        backgroundColor: 'transparent'
    },
    tabTextActive: {
        fontSize: 15,
        fontWeight: '600',
        color: WHITE_COLOR,
        marginLeft: 5,
    },
    tabTextInactive: {
        fontSize: 15,
        fontWeight: '600',
        color: PRIMARY_BLUE,
        marginLeft: 5,
    },

    detailsWrapper: {
        paddingTop: 5,
    },
    detailsHeader: {
        fontSize: 16,
        fontWeight: '700',
        color: PRIMARY_BLUE,
        marginBottom: 10
    },

    submitButtonBase: {
        width: '100%',
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        paddingVertical: 14,
        borderRadius: 10,
        marginTop: 10,
        // FIX: Removed marginHorizontal: 15 to align with the formWrapper padding
    },
    submitButtonActive: {
        backgroundColor: ACCENT_GREEN,
    },
    submitButtonDisabled: {
        backgroundColor: NEUTRAL_GRAY,
    },
    submitContent: {
        flexDirection: 'row',
        alignItems: 'center'
    },
    submitTextActive: {
        fontSize: 16,
        fontWeight: '700',
        color: WHITE_COLOR,
        marginLeft: 8,
    },
    loader: {
        marginRight: 0
    },

    footerText: {
        marginTop: 15,
        marginBottom: 20,
        fontSize: 11,
        textAlign: 'center',
        color: NEUTRAL_GRAY
    },
});

export default MainWithdrawalScreen;