// File: app/(tabs)/borrower/apply.tsx

import React, { useState, useCallback, useMemo } from 'react';
import { 
    View, 
    Text, 
    TextInput, 
    TouchableOpacity, 
    StyleSheet, 
    ScrollView, 
    Alert, 
    ActivityIndicator,
    Platform,
    Dimensions,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons, Feather, MaterialIcons, FontAwesome } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import Toast from 'react-native-toast-message';
// Using saved API path
import { applyLoan, checkGuarantor } from '../../../services/api'; 

// --- MOCK API INTERFACES (as before) ---
interface GuarantorCheckResponse {
    success: boolean;
    message: string;
    guarantor_id?: number;
    name?: string; 
}


// --- PREMIUM ELEGANT THEME CONSTANTS (Synchronized) ---
const { width } = Dimensions.get('window');
const STATUS_BAR_HEIGHT = Platform.OS === 'ios' ? 44 : 24; 
const HEADER_SAFE_HEIGHT = STATUS_BAR_HEIGHT + 60; 

// Consistent Theme Palette
const THEME_PRIMARY = '#1E3A8A';        // Deep Navy Blue (Primary Brand Accent)
const ACCENT_GREEN = '#4CAF50';         // Success (Active/Complete State)
const ACCENT_RED = '#F44336';           // Error 
const TEXT_HEADER = '#1F2937';          // Dark Grey for Titles (High Contrast)
const TEXT_BODY = '#4B5563';            // Medium Grey for Subtitles/Body
const TEXT_MUTED = '#9CA3AF';           // Light Muted Grey (For tips/subdued text)
const BACKGROUND_LIGHT = '#F4F7FB';     // Screen Background
const SURFACE_WHITE = '#FFFFFF';        // Card/Main Background
const BORDER_LIGHT = '#E5E7EB';         // Light Border

const LOAN_PURPOSES = [
    { label: 'Debt Consolidation', value: 'Debt Consolidation' },
    { label: 'Home Improvement', value: 'Home Improvement' },
    { label: 'Business Expansion', value: 'Business Expansion' },
    { label: 'Education', value: 'Education' },
    { label: 'Major Purchase', value: 'Major Purchase' },
    { label: 'Agricultural Equipment', value: 'Agricultural Equipment' },
    { label: 'Other', value: 'Other' },
];

const LOAN_TERM_OPTIONS = [3, 6, 9, 12, 18, 24, 30, 36]; 

// --- TYPE DEFINITIONS ---
interface Document {
    uri: string;
    name: string;
    mimeType: string | null;
    size: number | null;
}

// ==========================================================
// APPLY LOAN COMPONENT
// ==========================================================

const ApplyLoanScreen: React.FC = () => {
    // Stepper State
    const [currentStep, setCurrentStep] = useState(1);
    const [isProcessing, setIsProcessing] = useState(false);
    
    // Total Steps including Review
    const TOTAL_STEPS = 4; // 1. Loan Details, 2. Guarantor, 3. Documents, 4. Review

    // Step 1: Loan Details
    const [amountRequested, setAmountRequested] = useState('');
    const [termMonths, setTermMonths] = useState(12);
    const [purpose, setPurpose] = useState(LOAN_PURPOSES[2].value);

    // Step 2: Guarantor Details
    const [guarantorEmail, setGuarantorEmail] = useState('');
    const [guarantorStatus, setGuarantorStatus] = useState<'idle' | 'checking' | 'valid' | 'invalid'>('idle');
    const [guarantorInfo, setGuarantorInfo] = useState<{ id: number; name: string } | null>(null);

    // Step 3: Document Uploads
    const [bankStatement, setBankStatement] = useState<Document | null>(null);
    const [businessDocuments, setBusinessDocuments] = useState<Document[]>([]);

    const MAX_AMOUNT = 5000000;
    const MIN_AMOUNT = 10000;

    // --- Utility Functions ---
    const parseNumber = (s: string) => Number(s.replace(/[^0-9]/g, ''));

    const formatCurrency = (n: number | string): string => {
        const num = typeof n === 'string' ? parseNumber(n) : n;
        return `MK ${num.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
    };

    const handleAmountChange = (text: string) => {
        const num = parseNumber(text);
        if (num > MAX_AMOUNT) {
            Toast.show({ type: 'error', text1: 'Amount too high', text2: `Max loan amount is ${formatCurrency(MAX_AMOUNT)}.` });
            setAmountRequested(String(MAX_AMOUNT));
        } else {
            setAmountRequested(String(num));
        }
    };

    const isStep1Valid = useMemo(() => {
        const amount = parseNumber(amountRequested);
        return amount >= MIN_AMOUNT && amount <= MAX_AMOUNT && purpose.length > 0;
    }, [amountRequested, purpose]);
    
    const isStep2Valid = useMemo(() => {
        return guarantorStatus === 'valid';
    }, [guarantorStatus]);
    
    const isStep3Valid = useMemo(() => {
        const isBankStatementValid = bankStatement !== null && bankStatement.uri.length > 0;
        const areBusinessDocumentsValid = businessDocuments.length > 0 && businessDocuments.every(doc => doc.uri.length > 0);

        return isBankStatementValid && areBusinessDocumentsValid;
    }, [bankStatement, businessDocuments]);
    
    const isStep4Valid = useMemo(() => {
        return isStep1Valid && isStep2Valid && isStep3Valid;
    }, [isStep1Valid, isStep2Valid, isStep3Valid]);

    // --- Handlers ---
    
    const handleNext = async () => {
        if (currentStep === 1) {
            if (!isStep1Valid) {
                Alert.alert("Missing Details", "Please ensure the amount is correct and a purpose is selected.");
                return;
            }
            setCurrentStep(2);
        } else if (currentStep === 2) {
            if (guarantorStatus !== 'valid') {
                if (guarantorEmail && guarantorStatus !== 'checking') {
                    await handleGuarantorCheck(guarantorEmail);
                }
                
                if (guarantorStatus !== 'valid') {
                    Alert.alert("Guarantor Required", "Please verify a registered guarantor email to proceed.");
                    return;
                }
            }
            setCurrentStep(3);
        } else if (currentStep === 3) {
            if (!isStep3Valid) {
                Alert.alert("Missing Documents", "Please ensure you have uploaded a **Bank Statement** and at least one **Business Document**.");
                return;
            }
            setCurrentStep(4);
        } else if (currentStep === 4) {
            await handleSubmit();
        }
    };

    const handleBack = () => {
        if (currentStep > 1) {
            setCurrentStep(currentStep - 1);
        } else {
            router.back();
        }
    };
    
    const handleGuarantorCheck = async (email: string) => {
        if (isProcessing) return;
        if (!email.includes('@') || email.split('@').length !== 2) {
            setGuarantorStatus('invalid');
            setGuarantorInfo(null);
            Toast.show({ type: 'error', text1: 'Invalid Email Format' });
            return;
        }

        setIsProcessing(true);
        setGuarantorStatus('checking');
        setGuarantorInfo(null);
        
        try {
            const result: GuarantorCheckResponse = await checkGuarantor(email); 
            
            if (result.success && result.guarantor_id && result.name) {
                setGuarantorStatus('valid');
                setGuarantorInfo({ id: result.guarantor_id, name: result.name }); 
                Toast.show({ type: 'success', text1: 'Guarantor Validated', text2: `Ready to proceed with ${result.name}.` });
            } else {
                setGuarantorStatus('invalid');
                Toast.show({ type: 'error', text1: 'Guarantor Not Found', text2: result.message || 'The user is not registered or cannot be a guarantor.' });
            }
        } catch (error) {
            setGuarantorStatus('invalid');
            Toast.show({ type: 'error', text1: 'API Error', text2: "Could not check guarantor. Try again." });
        } finally {
            setIsProcessing(false);
        }
    };
    
    const pickDocument = useCallback(async (type: 'bank' | 'business') => {
        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: 'application/pdf,image/*', 
                copyToCacheDirectory: true, 
                multiple: type === 'business',
            });
            
            if (result.canceled === false) {
                const assets = result.assets;
                const documents: Document[] = [];

                for (const doc of assets) {
                    if (!doc.uri) continue;
                    
                    documents.push({ 
                        uri: doc.uri, 
                        name: doc.name, 
                        mimeType: doc.mimeType || (doc.name.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg'), 
                        size: doc.size,
                    });
                }
                
                if (type === 'bank' && documents.length > 0) {
                    setBankStatement(documents[0]);
                } else if (type === 'business') {
                    setBusinessDocuments(prev => {
                        const combined = [...prev, ...documents];
                        const uniqueCombined = combined.filter((doc, index, self) => 
                            index === self.findIndex((t) => (t.uri === doc.uri))
                        );
                        
                        if (uniqueCombined.length > 5) {
                             Toast.show({ type: 'error', text1: 'Too Many Files', text2: 'You can only attach a maximum of 5 business documents.' });
                             return uniqueCombined.slice(0, 5);
                        }
                        return uniqueCombined;
                    });
                }
                Toast.show({ type: 'success', text1: 'Document(s) Added', text2: `${documents.length} file(s) processed.` });
            }
        } catch (err) {
            console.error("Document Picker Error:", err);
            Toast.show({ type: 'error', text1: 'Upload Failed', text2: 'Could not select document(s). Is the file too large?' });
        }
    }, []);
    
    const removeDocument = (uri: string) => {
        setBusinessDocuments(prev => prev.filter(doc => doc.uri !== uri));
        Toast.show({ type: 'info', text1: 'Document Removed' });
    };

    const prepareFileForUpload = (doc: Document): { uri: string, name: string, type: string } => {
        const fileType = doc.mimeType || 'application/octet-stream';
        let uri = doc.uri;

        if (Platform.OS === 'android' && uri.startsWith('file://')) {
            uri = uri.replace('file://', '');
        }
        
        return {
            uri: uri,
            name: doc.name,
            type: fileType,
        };
    };

    const handleSubmit = async () => {
        if (!isStep4Valid) {
            Alert.alert("Incomplete", "Please complete all steps before submission.");
            return;
        }
        
        setIsProcessing(true);
        
        const formData = new FormData();
        
        // 1. Append loan details (non-file data)
        formData.append('amount_requested', String(parseNumber(amountRequested)));
        formData.append('term_months', String(termMonths));
        formData.append('purpose', purpose);
        if (guarantorInfo?.id) {
             formData.append('guarantor_user_id', String(guarantorInfo.id));
        }
        
        // 2. Append Bank Statement file 
        if (bankStatement) {
            const fileToUpload = prepareFileForUpload(bankStatement);
            formData.append('bank_statement_file', fileToUpload as any); 
        }

        // 3. Append Business Documents array
        businessDocuments.forEach((doc) => {
            const fileToUpload = prepareFileForUpload(doc);
            formData.append('business_documents[]', fileToUpload as any); 
        });

        
        try {
            const result = await applyLoan(formData);
            
            if (result.loan_id) { 
                Alert.alert("Success!", result.message || `Loan application submitted successfully. Loan ID: ${result.loan_id}`, [
                    { text: "VIEW LOANS", onPress: () => router.navigate('/(tabs)/borrower/loans') }
                ]);
            } else {
                Alert.alert("Application Failed", result.message || "Unknown error occurred.");
            }
        } catch (error) {
            console.error("Loan application error:", error);
            
            const errorMessage = (error as any).response?.data?.message || (error as any).message || "An unexpected error occurred during submission.";
            Alert.alert("Error", errorMessage);
        } finally {
            setIsProcessing(false);
        }
    };
    
    const renderStepIndicator = () => (
        <View style={styles.stepContainer}>
            {[1, 2, 3, 4].map((step, index) => (
                <React.Fragment key={step}>
                    <View style={styles.stepItem}>
                        <View style={[
                            styles.stepPill,
                            currentStep === step && styles.stepPillActive,
                            currentStep > step && styles.stepPillCompleted
                        ]}>
                             <FontAwesome 
                                name={currentStep > step ? "check" : "circle"} 
                                size={currentStep > step ? 16 : 10} 
                                color={SURFACE_WHITE} 
                            />
                        </View>
                        <Text style={[
                            styles.stepLabel,
                            currentStep === step && styles.stepLabelActive
                        ]}>
                             {step === 1 ? 'Details' : step === 2 ? 'Guarantor' : step === 3 ? 'Docs' : 'Review'}
                        </Text>
                    </View>
                    {step < TOTAL_STEPS && (
                        <View style={[
                            styles.stepLine, 
                            currentStep > step && styles.stepLineActive
                        ]} />
                    )}
                </React.Fragment>
            ))}
        </View>
    );

    const renderStep1LoanDetails = () => (
        <View style={styles.tabContent}>
            <Text style={styles.sectionHeader}>Loan Amount & Terms</Text>
            
            <Text style={styles.inputLabel}>Amount Requested (MK)</Text>
            <TextInput
                style={styles.input}
                placeholder={`e.g., ${formatCurrency(1000000)}`}
                keyboardType="numeric"
                value={formatCurrency(amountRequested)}
                onChangeText={handleAmountChange}
                onBlur={() => setAmountRequested(String(parseNumber(amountRequested)))}
            />
            
            <Text style={styles.tipText}>
                <MaterialIcons name="info-outline" size={14} color={THEME_PRIMARY} /> Min: {formatCurrency(MIN_AMOUNT)}, Max: {formatCurrency(MAX_AMOUNT)}
            </Text>

            <View style={styles.divider} />

            <Text style={styles.inputLabel}>Term (Months)</Text>
            <ScrollView horizontal style={styles.termSelector} showsHorizontalScrollIndicator={false}>
                {LOAN_TERM_OPTIONS.map((term) => (
                    <TouchableOpacity
                        key={term}
                        style={[
                            styles.termButton,
                            termMonths === term && styles.termButtonActive
                        ]}
                        onPress={() => setTermMonths(term)}
                    >
                        <Text style={[
                            styles.termText,
                            termMonths === term && styles.termTextActive
                        ]}>{term} months</Text>
                    </TouchableOpacity>
                ))}
            </ScrollView>
            
            <View style={styles.divider} />

            <Text style={styles.inputLabel}>Purpose of Loan</Text>
            <View style={styles.purposeContainer}>
                {LOAN_PURPOSES.map((p) => (
                    <TouchableOpacity
                        key={p.value}
                        style={[
                            styles.purposeButton,
                            purpose === p.value && styles.purposeButtonActive
                        ]}
                        onPress={() => setPurpose(p.value)}
                    >
                        <Text style={[
                            styles.purposeText,
                            purpose === p.value && styles.purposeTextActive
                        ]}>{p.label}</Text>
                    </TouchableOpacity>
                ))}
            </View>
        </View>
    );

    const renderStep2Guarantor = () => (
        <View style={styles.tabContent}>
            <Text style={styles.sectionHeader}>Guarantor Information</Text>

            <Text style={styles.inputLabel}>Guarantor's Registered Email</Text>
            <View style={styles.guarantorInputRow}>
                <TextInput
                    style={[styles.input, { flex: 1, marginBottom: 0 }]}
                    placeholder="guarantor@business.com"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    value={guarantorEmail}
                    onChangeText={(text) => {
                        setGuarantorEmail(text);
                        if (guarantorStatus !== 'idle' && guarantorStatus !== 'checking') {
                            setGuarantorStatus('idle');
                            setGuarantorInfo(null);
                        }
                    }}
                    editable={guarantorStatus !== 'checking' && guarantorStatus !== 'valid'}
                />
                <TouchableOpacity
                    style={[
                        styles.checkButton,
                        (isProcessing || !guarantorEmail || guarantorStatus === 'valid' || guarantorStatus === 'checking') && styles.checkButtonDisabled
                    ]}
                    onPress={() => handleGuarantorCheck(guarantorEmail)}
                    disabled={isProcessing || !guarantorEmail || guarantorStatus === 'valid' || guarantorStatus === 'checking'}
                >
                    {guarantorStatus === 'checking' ? (
                        <ActivityIndicator color={SURFACE_WHITE} />
                    ) : (
                        <Text style={styles.checkButtonText}>
                            {guarantorStatus === 'valid' ? 'Verified' : 'Verify'}
                        </Text>
                    )}
                </TouchableOpacity>
            </View>

            {guarantorStatus === 'valid' && guarantorInfo && (
                <View style={[styles.validationBox, { borderColor: ACCENT_GREEN, backgroundColor: ACCENT_GREEN + '10' }]}>
                    <View style={styles.guarantorSuccess}>
                        <MaterialIcons name="check-circle" size={20} color={ACCENT_GREEN} />
                        <Text style={[styles.reviewItem, { marginLeft: 10, fontWeight: '600', color: TEXT_HEADER }]}>
                            Guarantor Verified: **{guarantorInfo.name}**
                        </Text>
                    </View>
                </View>
            )}
             {guarantorStatus === 'invalid' && (
                <View style={[styles.validationBox, { borderColor: ACCENT_RED, backgroundColor: ACCENT_RED + '10' }]}>
                    <View style={styles.guarantorSuccess}>
                        <MaterialIcons name="error" size={20} color={ACCENT_RED} />
                        <Text style={[styles.reviewItem, { marginLeft: 10, color: ACCENT_RED }]}>
                            Guarantor not found or invalid. Please check the email.
                        </Text>
                    </View>
                </View>
            )}
            <Text style={[styles.tipText, {marginTop: 15}]}>
                <MaterialIcons name="person-outline" size={14} color={THEME_PRIMARY} /> A registered guarantor must be verified before proceeding.
            </Text>
        </View>
    );

    const renderStep3Documents = () => (
        <View style={styles.tabContent}>
            <Text style={styles.sectionHeader}>Required Documents</Text>
            
            {/* Bank Statement Upload */}
            <Text style={styles.inputLabel}>1. Bank/Mobile Money Statement (Last 3 Months)</Text>
            <TouchableOpacity 
                style={[styles.uploadButton, bankStatement && styles.uploadButtonActive]} 
                onPress={() => pickDocument('bank')}
            >
                <Ionicons name="document-attach-outline" size={24} color={bankStatement ? ACCENT_GREEN : THEME_PRIMARY} />
                <Text style={[styles.uploadButtonText, { color: bankStatement ? ACCENT_GREEN : THEME_PRIMARY }]}>
                    {bankStatement ? `Uploaded: ${bankStatement.name.substring(0, 30)}${bankStatement.name.length > 30 ? '...' : ''}` : 'Upload File (PDF/Image) - Single File'}
                </Text>
            </TouchableOpacity>
            {bankStatement && (
                <Text style={styles.fileDetailsText}>
                    <MaterialIcons name="check-circle" size={14} color={ACCENT_GREEN} /> Ready - {((bankStatement.size || 0) / 1024 / 1024).toFixed(2)} MB
                </Text>
            )}
            <Text style={styles.tipText}>
                <MaterialIcons name="info-outline" size={14} color={TEXT_MUTED} /> This document is essential for financial stability verification.
            </Text>

            <View style={styles.divider} />
            
            {/* Business Documents Upload */}
            <Text style={styles.inputLabel}>2. Business Documents (Max 5 Files)</Text>
            <TouchableOpacity 
                style={[styles.uploadButton, businessDocuments.length > 0 && styles.uploadButtonActive]} 
                onPress={() => pickDocument('business')}
            >
                <Ionicons name="folder-outline" size={24} color={businessDocuments.length > 0 ? ACCENT_GREEN : THEME_PRIMARY} />
                <Text style={[styles.uploadButtonText, { color: businessDocuments.length > 0 ? ACCENT_GREEN : THEME_PRIMARY }]}>
                    {businessDocuments.length > 0 ? `Add/View Documents (${businessDocuments.length} files attached)` : 'Upload Supporting Business Documents'}
                </Text>
            </TouchableOpacity>
            
            <Text style={styles.tipText}>
                <MaterialIcons name="help-outline" size={14} color={TEXT_MUTED} /> E.g., Registration, Licenses, Invoices.
            </Text>

            {businessDocuments.map((doc, index) => (
                <View key={doc.uri} style={styles.fileListItem}>
                    <Ionicons name="document-text-outline" size={16} color={THEME_PRIMARY} />
                    <Text style={styles.fileListItemText} numberOfLines={1}>{doc.name}</Text>
                    <TouchableOpacity onPress={() => removeDocument(doc.uri)}>
                        <MaterialIcons name="delete-outline" size={20} color={ACCENT_RED} />
                    </TouchableOpacity>
                </View>
            ))}
        </View>
    );

    const renderStep4Review = () => (
        <View style={styles.tabContent}>
            <Text style={styles.sectionHeader}>Final Application Review</Text>
            
            <View style={styles.reviewCard}>
                <Text style={styles.reviewTitle}>Loan Details</Text>
                <View style={styles.reviewRow}>
                    <Text style={styles.reviewItem}>Amount Requested:</Text>
                    <Text style={styles.reviewValue}>{formatCurrency(amountRequested)}</Text>
                </View>
                <View style={styles.reviewRow}>
                    <Text style={styles.reviewItem}>Term:</Text>
                    <Text style={styles.reviewValue}>{termMonths} months</Text>
                </View>
                <View style={styles.reviewRow}>
                    <Text style={styles.reviewItem}>Purpose:</Text>
                    <Text style={styles.reviewValue}>{purpose}</Text>
                </View>
            </View>
            
            <View style={styles.reviewCard}>
                <Text style={styles.reviewTitle}>Guarantor Information</Text>
                <View style={styles.reviewRow}>
                    <Text style={styles.reviewItem}>Guarantor Name:</Text>
                    <Text style={styles.reviewValue}>{guarantorInfo?.name || 'N/A'}</Text>
                </View>
                <View style={styles.reviewRow}>
                    <Text style={styles.reviewItem}>Guarantor Email:</Text>
                    <Text style={styles.reviewValue}>{guarantorEmail}</Text>
                </View>
            </View>
            
            <View style={styles.reviewCard}>
                <Text style={styles.reviewTitle}>Documents Submitted</Text>
                <View style={styles.reviewRow}>
                    <Text style={styles.reviewItem}>Bank Statement:</Text>
                    <Text style={[styles.reviewValue, !bankStatement && {color: ACCENT_RED}]}>
                        {bankStatement ? 'Attached' : 'Missing'}
                    </Text>
                </View>
                <View style={styles.reviewRow}>
                    <Text style={styles.reviewItem}>Business Documents:</Text>
                    <Text style={[styles.reviewValue, businessDocuments.length === 0 && {color: ACCENT_RED}]}>
                        {businessDocuments.length} file(s) attached
                    </Text>
                </View>
            </View>
            
            <View style={styles.declarationBox}>
                <Text style={{ fontWeight: '600', color: THEME_PRIMARY, fontSize: 16 }}>Declaration</Text>
                <Text style={{ fontSize: 13, color: TEXT_BODY, marginTop: 5 }}>
                    By clicking **'Submit Application'**, you confirm that all the information provided is true and accurate, and you agree to the loan application terms and conditions.
                </Text>
            </View>
        </View>
    );
    
    // --- Determine Next Button Text and Disabled State ---
    const nextButtonText = currentStep === TOTAL_STEPS ? 'Submit Application' : (currentStep === TOTAL_STEPS - 1 ? 'Review & Submit' : 'Next Step');
    
    const isNextButtonDisabled = useMemo(() => {
        if (isProcessing) return true;
        if (currentStep === 1) return !isStep1Valid;
        if (currentStep === 2) return !isStep2Valid;
        if (currentStep === 3) return !isStep3Valid;
        if (currentStep === 4) return !isStep4Valid; 
        return true;
    }, [currentStep, isProcessing, isStep1Valid, isStep2Valid, isStep3Valid, isStep4Valid]);

    
    return (
        <View style={styles.mainContainer}>                    

            <ScrollView 
                style={styles.contentContainer}
                contentContainerStyle={styles.scrollViewContent}
                showsVerticalScrollIndicator={false}
            >
                {/* Step Indicator */}
                {renderStepIndicator()}

                <View style={styles.card}>
                    {currentStep === 1 && renderStep1LoanDetails()}
                    {currentStep === 2 && renderStep2Guarantor()}
                    {currentStep === 3 && renderStep3Documents()}
                    {currentStep === 4 && renderStep4Review()} 
                </View>
                
                <View style={{ height: 100 }} /> 
            </ScrollView>
            
            {/* --- FIXED FOOTER NAVIGATION (Tab-like Footer) --- */}
            <View style={styles.footer}>
                <TouchableOpacity
                    style={[styles.navButton, styles.backButton, currentStep === 1 && {opacity: 0}]}
                    onPress={handleBack}
                    disabled={currentStep === 1 || isProcessing}
                >
                    <MaterialIcons name="arrow-back-ios" size={16} color={TEXT_HEADER} />
                    <Text style={[styles.navText, { color: TEXT_HEADER }]}>Back</Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={[
                        styles.navButton, 
                        styles.nextButton,
                        { backgroundColor: isNextButtonDisabled ? TEXT_MUTED : THEME_PRIMARY }
                    ]}
                    onPress={handleNext}
                    disabled={isNextButtonDisabled}
                >
                    {isProcessing && currentStep === TOTAL_STEPS ? (
                        <ActivityIndicator color={SURFACE_WHITE} />
                    ) : (
                        <>
                            <Text style={[styles.navText, { color: SURFACE_WHITE, marginRight: currentStep < TOTAL_STEPS ? 5 : 0 }]}>{nextButtonText}</Text>
                            {currentStep < TOTAL_STEPS && <MaterialIcons name="arrow-forward-ios" size={16} color={SURFACE_WHITE} />}
                        </>
                    )}
                </TouchableOpacity>
            </View>

            <Toast />
        </View>
    );
};

// --- STYLES (Refined and Synched) ---
const styles = StyleSheet.create({
    mainContainer: { flex: 1, backgroundColor: BACKGROUND_LIGHT },
    contentContainer: { flex: 1 },
    scrollViewContent: { paddingHorizontal: 0, paddingBottom: 20, paddingTop: STATUS_BAR_HEIGHT  },
    
    // --- HEADER STYLES (MATCHES NAVBAR STYLE) ---
    headerContainer: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: HEADER_SAFE_HEIGHT,
        flexDirection: 'row',
        justifyContent: 'space-between', 
        alignItems: 'center',
        paddingHorizontal: 15,
        paddingTop: STATUS_BAR_HEIGHT,
        backgroundColor: THEME_PRIMARY, // White Background
        borderBottomWidth: 1,
        borderBottomColor: BORDER_LIGHT, // Light Border
        zIndex: 10,
        elevation: 1,
    },
    headerIconLeft: {
        padding: 5,
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: BACKGROUND_LIGHT, // Deep Navy Blue Title
    },
    
    // --- STEPPER STYLES ---
    stepContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 30,
        paddingVertical:15,
        marginBottom: 10,
    },
    stepItem: {
        alignItems: 'center',
    },
    stepPill: {
        width: 25,
        height: 25,
        borderRadius: 12.5,
        backgroundColor: TEXT_MUTED,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 5,
    },
    stepPillActive: {
        backgroundColor: THEME_PRIMARY,
    },
    stepPillCompleted: {
        backgroundColor: ACCENT_GREEN,
    },
    stepLabel: {
        color: TEXT_BODY,
        fontSize: 12,
        fontWeight: '500',
    },
    stepLabelActive: {
        color: THEME_PRIMARY,
        fontWeight: '700',
    },
    stepLine: {
        flex: 1, 
        height: 2,
        backgroundColor: BORDER_LIGHT,
        marginHorizontal: 5,
    },
    stepLineActive: {
        backgroundColor: ACCENT_GREEN,
    },

    // --- CONTENT & CARD STYLES ---
    tabContent: {
        padding: 20, 
    },
    card: {
        backgroundColor: SURFACE_WHITE,
        borderRadius: 12,
        marginHorizontal: 15,
        marginBottom: 15,
        elevation: 4, 
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 5,
    },
    sectionHeader: { 
        fontSize: 20, 
        fontWeight: '700', 
        color: THEME_PRIMARY, 
        marginBottom: 20 
    },
    inputLabel: {
        fontSize: 14,
        color: TEXT_HEADER,
        fontWeight: '600',
        marginBottom: 8,
    },
    input: {
        backgroundColor: BACKGROUND_LIGHT,
        borderWidth: 1,
        borderColor: BORDER_LIGHT,
        borderRadius: 8,
        paddingHorizontal: 15,
        paddingVertical: 12,
        fontSize: 16,
        color: TEXT_HEADER,
        marginBottom: 15,
    },
    tipText: {
        fontSize: 12,
        color: TEXT_MUTED, 
        marginLeft: 5,
        marginBottom: 5,
        flexDirection: 'row',
        alignItems: 'center',
    },
    divider: { height: 1, backgroundColor: BORDER_LIGHT, marginVertical: 20 },


    // Step 1 Specific Styles
    purposeContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        marginBottom: 5,
    },
    purposeButton: {
        paddingVertical: 10,
        paddingHorizontal: 15,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: BORDER_LIGHT,
        marginRight: 8,
        marginBottom: 8,
        backgroundColor: BACKGROUND_LIGHT,
    },
    purposeButtonActive: {
        backgroundColor: THEME_PRIMARY,
        borderColor: THEME_PRIMARY,
    },
    purposeText: {
        fontSize: 14,
        color: TEXT_HEADER,
        fontWeight: '500',
    },
    purposeTextActive: {
        color: SURFACE_WHITE,
        fontWeight: '700',
    },
    termSelector: {
        maxHeight: 50,
        marginBottom: 10,
    },
    termButton: {
        paddingVertical: 10,
        paddingHorizontal: 15,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: BORDER_LIGHT,
        marginRight: 10,
        backgroundColor: BACKGROUND_LIGHT,
    },
    termButtonActive: {
        backgroundColor: ACCENT_GREEN,
        borderColor: ACCENT_GREEN,
    },
    termText: {
        fontSize: 15,
        color: TEXT_HEADER,
        fontWeight: '500',
    },
    termTextActive: {
        color: SURFACE_WHITE,
        fontWeight: '700',
    },

    // Step 2 Specific Styles
    guarantorInputRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 15,
    },
    checkButton: {
        backgroundColor: THEME_PRIMARY,
        paddingVertical: 12,
        paddingHorizontal: 15,
        borderRadius: 8,
        marginLeft: 10,
        height: 50, 
        justifyContent: 'center',
    },
    checkButtonDisabled: {
        backgroundColor: TEXT_MUTED,
        opacity: 0.6,
    },
    checkButtonText: {
        color: SURFACE_WHITE,
        fontWeight: 'bold',
        fontSize: 15,
    },
    validationBox: {
        padding: 15,
        borderRadius: 8,
        borderWidth: 1,
        marginTop: 10,
    },
    guarantorSuccess: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    
    // Step 3 Specific Styles
    uploadButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 15,
        borderRadius: 8,
        borderWidth: 2,
        borderColor: THEME_PRIMARY,
        borderStyle: 'dashed',
        backgroundColor: THEME_PRIMARY + '05',
        marginBottom: 10,
    },
    uploadButtonActive: {
        borderColor: ACCENT_GREEN,
        backgroundColor: ACCENT_GREEN + '05',
    },
    uploadButtonText: {
        fontSize: 15,
        fontWeight: '600',
        marginLeft: 10,
    },
    fileDetailsText: {
        fontSize: 12,
        color: TEXT_BODY,
        marginLeft: 10,
        marginBottom: 10,
        flexDirection: 'row',
        alignItems: 'center',
    },
    fileListItem: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: SURFACE_WHITE, 
        padding: 12,
        borderRadius: 8,
        marginTop: 8,
        justifyContent: 'space-between',
        borderLeftWidth: 4,
        borderLeftColor: THEME_PRIMARY,
        borderWidth: 1,
        borderColor: BORDER_LIGHT,
    },
    fileListItemText: {
        flex: 1,
        fontSize: 14,
        color: TEXT_HEADER,
        marginLeft: 10,
        marginRight: 10,
        fontWeight: '500',
    },

    // Step 4 Review Styles
    reviewCard: {
        backgroundColor: BACKGROUND_LIGHT,
        borderRadius: 8,
        padding: 15,
        marginBottom: 15,
        borderLeftWidth: 3,
        borderLeftColor: THEME_PRIMARY,
    },
    reviewTitle: { 
        fontSize: 16, 
        fontWeight: '700', 
        color: THEME_PRIMARY, 
        marginBottom: 10, 
        borderBottomWidth: 1, 
        borderBottomColor: BORDER_LIGHT, 
        paddingBottom: 5 
    },
    reviewRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 4,
    },
    reviewItem: { fontSize: 14, color: TEXT_HEADER, fontWeight: '500' },
    reviewValue: { fontWeight: '700', color: TEXT_HEADER, fontSize: 14 },
    declarationBox: { 
        marginTop: 20, 
        padding: 15, 
        borderWidth: 1, 
        borderColor: THEME_PRIMARY, 
        borderRadius: 8, 
        backgroundColor: THEME_PRIMARY + '05' 
    },

    // --- FOOTER NAVIGATION STYLES ---
    footer: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingHorizontal: 15,
        paddingTop: 10,
        paddingBottom: Platform.OS === 'ios' ? 30 : 15, 
        backgroundColor: SURFACE_WHITE,
        borderTopWidth: 1,
        borderTopColor: BORDER_LIGHT,
        zIndex: 20,
        elevation: 8,
    },
    navButton: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        paddingHorizontal: 15,
        borderRadius: 8,
        justifyContent: 'center',
        minWidth: 100,
        height: 50,
    },
    backButton: {
        backgroundColor: SURFACE_WHITE, 
        borderColor: BORDER_LIGHT,
        borderWidth: 1,
        marginRight: 10,
        minWidth: 120,
    },
    nextButton: {
        flexGrow: 1,
        minWidth: 150,
    },
    navText: {
        color: SURFACE_WHITE, 
        fontWeight: 'bold',
        fontSize: 16,
    },
});

export default ApplyLoanScreen;