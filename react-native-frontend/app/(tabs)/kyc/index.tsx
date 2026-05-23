import React, { useState, useCallback, useMemo } from 'react';
import { 
    View, 
    Text, 
    StyleSheet, 
    ScrollView, 
    TouchableOpacity, 
    TextInput, 
    TextInputProps, 
    Dimensions, 
    Platform, 
    ActivityIndicator, 
    Image, 
    Alert, 
    KeyboardAvoidingView,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';
import { router } from 'expo-router'; 
import * as DocumentPicker from 'expo-document-picker'; 
import DateTimePicker from '@react-native-community/datetimepicker'; 
import * as ImagePicker from 'expo-image-picker'; 
// RECOMMENDED MODERN SAFE AREA HOOK
import { useSafeAreaInsets } from 'react-native-safe-area-context'; 
import {submitKYC} from '../../../services/api';
import {getFromStorage, saveToStorage} from '../../../hooks/useAuth';

// Picker import remains NAMED to support Picker.Item access
import { Picker } from '@react-native-picker/picker'; 

// --- PREMIUM ELEGANT THEME CONSTANTS ---
const { width, height } = Dimensions.get('window');
const THEME_PRIMARY = '#1E3A8A';        // Deep Navy Blue
const ACCENT_GREEN = '#4CAF50';         // Success
const ACCENT_RED = '#F44336';           // Error/Danger
const TEXT_HEADER = '#1F2937';          // Dark Grey for Titles
const TEXT_BODY = '#4B5563';            // Medium Grey for Subtitles/Body
const TEXT_MUTED = '#9CA3AF';           // Light Muted Grey
const BACKGROUND_LIGHT = '#F9FAFB';     // Screen Background
const SURFACE_WHITE = '#FFFFFF';        // Card Background
const BORDER_LIGHT = '#E5E7EB';         // Light Border
const ACCENT_AMBER = '#FFC107';         // Warning/Late

// --- LOCALIZATION CONSTANTS (Malawi) ---
const MALAWI_LOCATIONS = [
    'Choose District/Town...', 
    'Blantyre (City)', 'Lilongwe (City)', 'Mzuzu (City)', 'Zomba (City)', 
    'Balaka', 'Chikwawa', 'Chiradzulu', 'Dedza', 'Dowa', 'Karonga', 
    'Kasungu', 'Likoma', 'Machinga', 'Mangochi', 'Mchinji', 'Mulanje', 
    'Mwanza', 'Neno', 'Nkhata Bay', 'Nkhotakota', 'Nsanje', 'Ntcheu', 
    'Ntchisi', 'Phalombe', 'Rumphi', 'Salima', 'Thyolo', 'Mzimba', 
    'Liwonde (Town)', 'Nchalo (Trading Center)', 'Luchenza (Town)', 'Mponela (Trading Center)', 'Monkey Bay (Town)' 
];

// --- TYPE DEFINITIONS ---
type UserType = 'Individual' | 'Business' | null;

interface KycStep {
    title: string;
    icon: string;
    key: 'user_type' | 'identity' | 'business_details' | 'selfie_id' | 'address_proof' | 'business_docs' | 'review';
    userType: UserType | 'Both';
}

// --- INITIAL FORM DATA STATE ---
interface KycData {
    userType: UserType;
    // Individual fields
    fullName: string;
    idNumber: string; // <-- ADDED: National ID/Passport Number
    dob: string;
    phone: string;
    email: string;
    // Business fields
    businessName: string;
    registrationNumber: string;
    directorFullName: string;
    // Shared fields
    addressLine1: string;
    district: string; 
    postalCode: string; // Used for P.O. Box or Postal Code
    // Document fields
    selfieUri: string;
    idDocumentUri: string;
    idDocumentName: string;
    proofOfAddressUri: string; 
    proofOfAddressName: string;
    businessRegistrationUri: string; 
    businessRegistrationName: string;
}

const initialKycData: KycData = {
    userType: null,
    fullName: '',
    idNumber: '', // <-- ADDED: Initial state
    dob: '', 
    phone: '',
    email: '',
    businessName: '',
    registrationNumber: '',
    directorFullName: '',
    addressLine1: '',
    district: MALAWI_LOCATIONS[0], 
    postalCode: '',
    selfieUri: '',
    idDocumentUri: '',
    idDocumentName: '',
    proofOfAddressUri: '',
    proofOfAddressName: '',
    businessRegistrationUri: '',
    businessRegistrationName: '',
};

const KYC_STEPS: KycStep[] = [
    { title: 'User Type Selection', icon: 'users', key: 'user_type', userType: 'Both' },
    { title: 'Personal Identity & Contact', icon: 'user', key: 'identity', userType: 'Individual' },
    { title: 'Business Details & Director', icon: 'briefcase', key: 'business_details', userType: 'Business' },
    { title: 'ID & Selfie Capture', icon: 'camera', key: 'selfie_id', userType: 'Both' }, 
    { title: 'Proof of Address', icon: 'map-pin', key: 'address_proof', userType: 'Individual' },
    { title: 'Business Documents', icon: 'file-text', key: 'business_docs', userType: 'Business' },
    { title: 'Review & Submit', icon: 'check', key: 'review', userType: 'Both' },
];


/**
 * The main KYC (Know Your Customer) Verification Form component.
 */
const KYCVerificationFormScreen: React.FC = () => {
    
    const [currentStep, setCurrentStep] = useState(0);
    const [formData, setFormData] = useState<KycData>(initialKycData);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [showDatePicker, setShowDatePicker] = useState(false); 
    //const [user, isLoading]=useAuth();
    //Get safe area insets for dynamic padding (THE FIX)
    const insets = useSafeAreaInsets(); 

    const updateFormData = useCallback((key: keyof KycData, value: any) => {
        setFormData(prev => ({ ...prev, [key]: value }));
    }, []);

    const getRelevantSteps = useCallback(() => {
        return KYC_STEPS.filter(step => 
            step.userType === 'Both' || step.userType === formData.userType
        );
    }, [formData.userType]);
    
    const relevantSteps = useMemo(() => getRelevantSteps(), [getRelevantSteps]);
    const currentStepObject = relevantSteps[currentStep] || relevantSteps[0];
    const currentStepKey = currentStepObject.key;
    const isIndividual = formData.userType === 'Individual';
    const isBusiness = formData.userType === 'Business';

    // Malawian Phone Number Regex
    const MALAWI_PHONE_REGEX = /^0[89]\d{8}$/;

    // --- VALIDATION LOGIC ---
    const validateStep = (stepKey: KycStep['key']) => {
        switch (stepKey) {
            case 'user_type':
                if (!formData.userType) return 'Please select a user type to continue.';
                break;

            case 'identity': // Individual
                if (!formData.fullName || formData.fullName.length < 5) return 'Full Legal Name is required.';
                if (!formData.idNumber || formData.idNumber.length < 5) return 'National ID or Passport Number is required.'; // <-- ADDED
                if (!formData.dob) return 'Date of Birth is required.'; 
                if (!formData.phone || !MALAWI_PHONE_REGEX.test(formData.phone)) return 'Valid Malawian Phone Number (e.g. 088xxxxxxx or 099xxxxxxx) is required.'; 
                if (!formData.email || !formData.email.includes('@')) return 'Valid Email is required.';
                if (!formData.addressLine1 || formData.district === MALAWI_LOCATIONS[0] || !formData.postalCode) return 'Full Residential Address (including District/Town and P.O. Box/Postal Code) is required.';
                break;

            case 'business_details': // Business
                if (!formData.businessName || formData.businessName.length < 5) return 'Business Legal Name is required.';
                if (!formData.registrationNumber || formData.registrationNumber.length < 5) return 'Business Registration Number is required.';
                if (!formData.directorFullName || formData.directorFullName.length < 5) return 'Director Full Legal Name is required.';
                if (!formData.idNumber || formData.idNumber.length < 5) return 'Director\'s National ID or Passport Number is required.'; // <-- ADDED
                if (!formData.phone || !MALAWI_PHONE_REGEX.test(formData.phone)) return 'Valid Malawian Business Phone Number is required.'; 
                if (!formData.email || !formData.email.includes('@')) return 'Valid Business Email is required.';
                if (!formData.addressLine1 || formData.district === MALAWI_LOCATIONS[0] || !formData.postalCode) return 'Full Business Address (including District/Town and P.O. Box/Postal Code) is required.';
                break;

            case 'selfie_id': // Both
                if (!formData.selfieUri) return `A recent, live selfie of the ${isIndividual ? 'Individual' : 'Director'} is required for verification.`;
                if (!formData.idDocumentUri) return `National ID/Passport photo of the ${isIndividual ? 'Individual' : 'Director'} is required.`
                break;

            case 'address_proof': // Individual
                if (!formData.proofOfAddressUri) return 'Proof of Address document (PDF or Image) is required.';
                break;

            case 'business_docs': // Business
                if (!formData.businessRegistrationUri) return 'Business Registration Certificate is required.';
                break;
        }
        return null; // Null means valid
    };

    // --- DATE PICKER HANDLER ---
    const onDateChange = (event: any, selectedDate?: Date) => {
        // Only hide on Android 'set' or 'cancel' action, or always hide on iOS
        setShowDatePicker(Platform.OS === 'ios'); 
        if (event.type === 'set' && selectedDate) {
            // Format date to YYYY-MM-DD
            const formattedDate = selectedDate.toISOString().split('T')[0];
            updateFormData('dob', formattedDate);
        }
        if (event.type === 'dismissed') {
             setShowDatePicker(false);
        }
    };
    
    // --- NAVIGATION HANDLERS ---
    const handleNext = (formdata: KycData) => { // Added type for clarity
       // router.replace('/(tabs)/kyc/verification-status');
        console.log(formdata);
        const stepKey = relevantSteps[currentStep].key;
        const validationError = validateStep(stepKey);
        
        if (validationError) {
            Toast.show({ type: 'error', text1: 'Missing Information', text2: validationError });
            return;
        }

        if (currentStep < relevantSteps.length - 1) {
            if (stepKey === 'user_type') {
                // If moving from user_type, find the index of the next step
                const nextStepKey = formData.userType === 'Individual' ? 'identity' : 'business_details';
                const nextStepIndex = relevantSteps.findIndex(step => step.key === nextStepKey);
                // Ensure we advance, fallback to 1 if index not found (shouldn't happen)
                setCurrentStep(nextStepIndex !== -1 ? nextStepIndex : 1); 
            } else {
                setCurrentStep(prev => prev + 1);
            }
        } else if (currentStep === relevantSteps.length - 1) {
            console.log("Submitting KYC data:", formData);
            handleSubmit(formdata);
        }
    };

    const handleBack = () => {
        if (currentStep > 0) {
            const previousStepIndex = currentStep - 1;
            const previousStepKey = relevantSteps[previousStepIndex].key;
            
            // If going back to the user type selection step, reset the user type state
            if (previousStepKey === 'user_type') {
                updateFormData('userType', null);
                setCurrentStep(0); 
            } else {
                setCurrentStep(previousStepIndex);
            }
        } else if (currentStep === 0 && formData.userType !== null) {
            // Handles back from the first flow step (identity/business_details) to user_type
            updateFormData('userType', null);
            setCurrentStep(0); 
        } else {
            // Optional: navigate away if at the very beginning
            router.back(); 
        }
    };

    // --- DOCUMENT PICKER HELPER ---
    const pickDocument = async (field: 'proofOfAddress' | 'businessRegistration', allowedTypes: string[]) => {
        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: allowedTypes, 
                copyToCacheDirectory: true,
            });

            if (result.canceled === false && result.assets && result.assets.length > 0) {
                const asset = result.assets[0];
                if (field === 'proofOfAddress') {
                    updateFormData('proofOfAddressUri', asset.uri);
                    updateFormData('proofOfAddressName', asset.name);
                } else if (field === 'businessRegistration') {
                    updateFormData('businessRegistrationUri', asset.uri);
                    updateFormData('businessRegistrationName', asset.name);
                }
                Toast.show({ type: 'success', text1: 'Document Uploaded', text2: `${asset.name} ready for submission.` });
            }
        } catch (err) {
            console.error("Document picking failed", err);
            Toast.show({ type: 'error', text1: 'Upload Error', text2: 'Could not select document.' });
        }
    };
    
    // --- Image Capture using ImagePicker ---
    const handleCapture = async (mode: 'selfie' | 'id') => {
        const isSelfie = mode === 'selfie';
        
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
            Alert.alert("Permission Required", "Camera access is needed to capture your ID and selfie.");
            return;
        }

        try {
            const result = await ImagePicker.launchCameraAsync({
                mediaTypes: ImagePicker.MediaTypeOptions.Images,
                allowsEditing: false,
                quality: 0.8,
                cameraType: isSelfie ? ImagePicker.CameraType.front : ImagePicker.CameraType.back,
            });

            if (!result.canceled && result.assets && result.assets.length > 0) {
                const asset = result.assets[0];
                const name = `${isSelfie ? 'SELFIE' : (isIndividual ? 'ID' : 'DIRECTOR_ID')}_${new Date().getTime()}.jpg`;
                
                if (mode === 'selfie') {
                    updateFormData('selfieUri', asset.uri);
                    Toast.show({ type: 'success', text1: 'Selfie Captured', text2: 'Selfie is ready for submission.' });
                } else if (mode === 'id') {
                    updateFormData('idDocumentUri', asset.uri);
                    updateFormData('idDocumentName', name);
                    Toast.show({ type: 'success', text1: 'ID Captured', text2: 'ID document is ready for submission.' });
                }
            } else {
                 Toast.show({ type: 'info', text1: 'Capture Cancelled', text2: 'No image was captured.' });
            }
        } catch (err) {
            console.error("Image capture failed", err);
            Toast.show({ type: 'error', text1: 'Capture Error', text2: 'Could not capture image.' });
        }
    };
    // --- END: Image Capture using ImagePicker ---


    // --- SUBMISSION HANDLER ---
    const handleSubmit = async (formData: KycData) => { // Added type for clarity
        setIsSubmitting(true);
        const finalError = validateStep(currentStepKey);
       
        if (finalError) {
             Toast.show({ type: 'error', text1: 'Missing Information', text2: finalError });
             setIsSubmitting(false);
             return;
        }

        try {
            // Build multipart form data expected by backend
            const form = new FormData();
            form.append('fullName', formData.fullName);
            form.append('idNumber', formData.idNumber); // <-- ADDED: ID Number
            form.append('dob', formData.dob);
            form.append('district', formData.district);
            form.append('addressLine1', formData.addressLine1);
            form.append('postalCode', formData.postalCode || '');
            form.append('phone', formData.phone);
            form.append('email', formData.email); // Ensure email is also sent

            if (isBusiness) {
                form.append('userType', 'Business');
                form.append('businessName', formData.businessName);
                form.append('registrationNumber', formData.registrationNumber);
                form.append('directorFullName', formData.directorFullName);
            } else if (isIndividual) {
                 form.append('userType', 'Individual');
            }

            // Helper to append file objects for Expo/React Native
            const appendFile = (fieldName: string, uri?: string, name?: string) => {
                if (!uri) return;
                const filename = name || uri.split('/').pop() || `${fieldName}.jpg`;
                const lower = filename.toLowerCase();
                const type = lower.endsWith('.pdf') ? 'application/pdf' : (lower.endsWith('.png') ? 'image/png' : 'image/jpeg');
                // @ts-ignore - FormData file shape for RN
                form.append(fieldName, { uri, name: filename, type });
            };

            appendFile('idDocument', formData.idDocumentUri, formData.idDocumentName);
            appendFile('proofOfAddress', formData.proofOfAddressUri, formData.proofOfAddressName);
            appendFile('selfie', formData.selfieUri);

            // Optional: include business docs if available (backend may ignore unknown keys)
            appendFile('businessRegistration', formData.businessRegistrationUri, formData.businessRegistrationName);

            // Call service - submitKYC expects FormData
            const response = await submitKYC(form);

            if (response.success) {                
                    //Update KYC Status in useAccount Local Storage When Successful
                const user= JSON.parse(await getFromStorage('userData'));
                user.kyc_status='pending review';
                saveToStorage('userData', JSON.stringify(user));                
               
                Toast.show({ type: 'success', text1: 'Submission Successful', text2: 'Your application is now under review.' });
                router.replace('(tabs)/kyc/verification-status');
            } else {
                Toast.show({ type: 'error', text1: 'Submission Failed', text2: response.message });
            }
        } catch (error) {
            console.error('KYC Submission Failed:', error);
            Toast.show({ type: 'error', text1: 'Submission Failed', text2: 'Please try again or contact support.' });
        } finally {
            setIsSubmitting(false);
        }
    };
    
    // ===============================================
    // --- RENDER SECTION DEFINITIONS --- (FULL LOGIC)
    // ===============================================

    const renderHeader = () => (
        <View style={styles.headerContainer}>
            <Text style={styles.headerSubtitle}>Complete your profile to access funding opportunities.</Text>
        </View>
    );

    const renderStepIndicator = () => (
        <View style={styles.stepIndicatorContainer}>
            {relevantSteps.map((step, index) => {
                const isActive = index === currentStep;
                const isComplete = index < currentStep;
                const color = isComplete ? ACCENT_GREEN : isActive ? THEME_PRIMARY : BORDER_LIGHT;

                return (
                    <React.Fragment key={step.key}>
                        {index !== 0 && (
                            <View style={[styles.stepLine, { backgroundColor: isComplete ? ACCENT_GREEN : BORDER_LIGHT }]} />
                        )}
                        <View style={[styles.stepCircle, { backgroundColor: color, borderWidth: isActive ? 3 : 0, borderColor: SURFACE_WHITE, elevation: isActive ? 4 : 0 }]}>
                            {isComplete ? (
                                <Feather name="check" size={16} color={SURFACE_WHITE} />
                            ) : (
                                <Feather name={step.icon as any} size={14} color={index > currentStep ? TEXT_MUTED : SURFACE_WHITE} />
                            )}
                        </View>
                    </React.Fragment>
                );
            })}
        </View>
    );

    // Step 0: User Type Selection
    const renderUserTypeSelection = () => (
        <View style={styles.formContainer}>
            <Text style={styles.sectionTitle}>Select Your Account Type</Text>
            <Text style={styles.documentHint}>The required documents and flow will change based on your selection.</Text>

            <TouchableOpacity 
                style={[styles.typeSelectionCard, formData.userType === 'Individual' && styles.typeSelectionActive]}
                onPress={() => updateFormData('userType', 'Individual')}
            >
                <Feather name="user" size={30} color={formData.userType === 'Individual' ? THEME_PRIMARY : TEXT_HEADER} />
                <Text style={styles.typeSelectionTitle}>Individual</Text>
                <Text style={styles.typeSelectionDescription}>For personal loans and individual verification.</Text>
                {formData.userType === 'Individual' && <Feather name="check-circle" size={20} color={ACCENT_GREEN} style={styles.typeSelectionCheck} />}
            </TouchableOpacity>

            <TouchableOpacity 
                style={[styles.typeSelectionCard, formData.userType === 'Business' && styles.typeSelectionActive]}
                onPress={() => updateFormData('userType', 'Business')}
            >
                <Feather name="briefcase" size={30} color={formData.userType === 'Business' ? THEME_PRIMARY : TEXT_HEADER} />
                <Text style={styles.typeSelectionTitle}>Small Business</Text>
                <Text style={styles.typeSelectionDescription}>For business funding, requiring corporate and director details.</Text>
                {formData.userType === 'Business' && <Feather name="check-circle" size={20} color={ACCENT_GREEN} style={styles.typeSelectionCheck} />}
            </TouchableOpacity>
        </View>
    );

    // Step 1 (Individual): Identity & Contact
    const renderIndividualIdentity = () => (
        <View style={styles.formContainer}>
            <Text style={styles.sectionTitle}>Personal Identity & Contact</Text>

            <InputWithIcon 
                iconName="user"
                placeholder="Full Legal Name"
                value={formData.fullName}
                onChangeText={text => updateFormData('fullName', text)}
            />
            <InputWithIcon // <-- ADDED: ID Number Input
                iconName="credit-card"
                placeholder="National ID or Passport Number"
                value={formData.idNumber}
                onChangeText={text => updateFormData('idNumber', text)}
                keyboardType="default"
            />
            {/* DOB using a custom date picker component */}
            <TouchableOpacity onPress={() => setShowDatePicker(true)} style={inputStyles.inputGroup}>
                <Feather name="calendar" size={20} color={THEME_PRIMARY} style={inputStyles.inputIcon} />
                <Text style={[inputStyles.input, formData.dob ? { color: TEXT_HEADER, flex: 1, paddingVertical: 15 } : { color: TEXT_MUTED, flex: 1, paddingVertical: 15 }]}>
                    {formData.dob || "Date of Birth (YYYY-MM-DD)"}
                </Text>
            </TouchableOpacity>

            {showDatePicker && (
                <DateTimePicker
                    testID="dateTimePicker"
                    value={formData.dob ? new Date(formData.dob) : new Date(2000, 0, 1)} // Default to a reasonable year
                    mode="date"
                    display="default"
                    onChange={onDateChange}
                    maximumDate={new Date()} // Prevent selecting future dates
                />
            )}
            
            <InputWithIcon 
                iconName="phone"
                placeholder="Phone Number (e.g. 088xxxxxxx or 099xxxxxxx)"
                value={formData.phone}
                onChangeText={text => updateFormData('phone', text)}
                keyboardType="phone-pad"
                maxLength={10} // Malawian phone numbers are 10 digits
            />
            <InputWithIcon 
                iconName="mail"
                placeholder="Email Address"
                value={formData.email}
                onChangeText={text => updateFormData('email', text)}
                keyboardType="email-address"
                autoCapitalize="none"
            />
            
            <View style={styles.divider} />

            <Text style={[styles.sectionTitle, { fontSize: 16 }]}>Residential Address</Text>
            <InputWithIcon 
                iconName="map-pin"
                placeholder="Address Line 1 (e.g., Plot 123, Area 47)"
                value={formData.addressLine1}
                onChangeText={text => updateFormData('addressLine1', text)}
            />
            
            {/* Location Picker (District/Town) */}
            <PickerWithIcon 
                iconName="map"
                selectedValue={formData.district}
                onValueChange={itemValue => updateFormData('district', itemValue as string)}
                items={MALAWI_LOCATIONS} // Updated List
            />

            {/* Postal Code / P.O. Box (Now on its own line) */}
            <InputWithIcon 
                iconName="archive" // Changed icon
                placeholder="P.O. Box / Postal Code (e.g., Box 303, Lilongwe)"
                value={formData.postalCode}
                onChangeText={text => updateFormData('postalCode', text)}
                keyboardType="default" // Allow alphanumeric input
            />
        </View>
    );

    // Step 1 (Business): Business Details
    const renderBusinessDetails = () => (
        <View style={styles.formContainer}>
            <Text style={styles.sectionTitle}>Business Details</Text>

            <InputWithIcon 
                iconName="briefcase"
                placeholder="Business Legal Name"
                value={formData.businessName}
                onChangeText={text => updateFormData('businessName', text)}
            />
            <InputWithIcon 
                iconName="hash"
                placeholder="Registration Number / EIN"
                value={formData.registrationNumber}
                onChangeText={text => updateFormData('registrationNumber', text)}
            />
            <InputWithIcon 
                iconName="user-check"
                placeholder="Director Full Legal Name"
                value={formData.directorFullName}
                onChangeText={text => updateFormData('directorFullName', text)}
            />
            <InputWithIcon // <-- ADDED: Director ID Number Input
                iconName="credit-card"
                placeholder="Director's National ID or Passport Number"
                value={formData.idNumber}
                onChangeText={text => updateFormData('idNumber', text)}
                keyboardType="default"
            />
            <InputWithIcon 
                iconName="phone"
                placeholder="Business Phone Number (e.g. 088xxxxxxx or 099xxxxxxx)"
                value={formData.phone}
                onChangeText={text => updateFormData('phone', text)}
                keyboardType="phone-pad"
                maxLength={10} // Malawian phone numbers are 10 digits
            />
            <InputWithIcon 
                iconName="mail"
                placeholder="Business Email Address"
                value={formData.email}
                onChangeText={text => updateFormData('email', text)}
                keyboardType="email-address"
                autoCapitalize="none"
            />
            
            <View style={styles.divider} />

            <Text style={[styles.sectionTitle, { fontSize: 16 }]}>Business Physical Address</Text>
            <InputWithIcon 
                iconName="map-pin"
                placeholder="Address Line 1 (e.g., Plot 123, Area 47)"
                value={formData.addressLine1}
                onChangeText={text => updateFormData('addressLine1', text)}
            />
            
            {/* Location Picker (District/Town) */}
            <PickerWithIcon 
                iconName="map"
                selectedValue={formData.district}
                onValueChange={itemValue => updateFormData('district', itemValue as string)}
                items={MALAWI_LOCATIONS} // Updated List
            />

            {/* Postal Code / P.O. Box (Now on its own line) */}
            <InputWithIcon 
                iconName="archive" // Changed icon
                placeholder="P.O. Box / Postal Code (e.g., Box 303, Lilongwe)"
                value={formData.postalCode}
                onChangeText={text => updateFormData('postalCode', text)}
                keyboardType="default" // Allow alphanumeric input
            />
        </View>
    );


    // Step 2 (Both): ID & Selfie Capture
    const renderIDSelfieCapture = () => (
        <View style={styles.formContainer}>
            <Text style={styles.sectionTitle}>{isIndividual ? 'Personal Identity Verification' : 'Director Identity Verification'}</Text>
            <Text style={styles.documentHint}>To comply with regulations, please provide a clear image of your National ID/Passport and a live selfie.</Text>
            
            {/* Selfie Capture Card */}
            <DocumentUploadCard
                title={isIndividual ? "Live Selfie Capture" : "Director's Live Selfie"}
                description="Look straight, no glasses/hats. Capture via native camera app."
                iconName="camera"
                statusText={formData.selfieUri ? 'Selfie captured' : 'Required'}
                statusColor={formData.selfieUri ? ACCENT_GREEN : ACCENT_RED}
                onPress={() => handleCapture('selfie')}
                previewUri={formData.selfieUri}
            />

            {/* National ID Photo Card */}
            <DocumentUploadCard
                title={isIndividual ? "National ID / Passport" : "Director's National ID"}
                description="Capture a clear photo of the primary ID document."
                iconName="credit-card"
                statusText={formData.idDocumentName || 'Required'}
                statusColor={formData.idDocumentUri ? ACCENT_GREEN : ACCENT_RED}
                onPress={() => handleCapture('id')}
                previewUri={formData.idDocumentUri}
            />
        </View>
    );
        
    // Step 3 (Individual): Proof of Address
    const renderProofOfAddress = () => (
        <View style={styles.formContainer}>
            <Text style={styles.sectionTitle}>Proof of Residential Address</Text>
            
            <Text style={[styles.documentHint, { marginBottom: 10 }]}>Please upload a recent utility bill, bank statement, or rental agreement (dated within the last 3 months) showing your residential address.</Text>
            
            <DocumentUploadCard
                title="Proof of Address Document"
                description="Accepted formats: PDF or Image (JPG/PNG)."
                iconName="home"
                statusText={formData.proofOfAddressName || 'Tap to Upload'}
                statusColor={formData.proofOfAddressUri ? ACCENT_GREEN : ACCENT_RED}
                onPress={() => pickDocument('proofOfAddress', ['application/pdf', 'image/*'])}
                documentName={formData.proofOfAddressName}
            />
        </View>
    );

    // Step 3 (Business): Business Documents
    const renderBusinessDocuments = () => (
        <View style={styles.formContainer}>
            <Text style={styles.sectionTitle}>Business Documentation</Text>
            
            <Text style={[styles.documentHint, { marginBottom: 10 }]}>Please upload your official Business Registration Certificate or equivalent document issued by the relevant authority.</Text>
            
            <DocumentUploadCard
                title="Business Registration Certificate"
                description="Official document showing legal name and registration number."
                iconName="file-text"
                statusText={formData.businessRegistrationName || 'Tap to Upload'}
                statusColor={formData.businessRegistrationUri ? ACCENT_GREEN : ACCENT_RED}
                onPress={() => pickDocument('businessRegistration', ['application/pdf', 'image/*'])}
                documentName={formData.businessRegistrationName}
            />
        </View>
    );

    // Final Step (Both): Review & Submit
    const renderReview = () => (
        <View style={styles.formContainer}>
            <Text style={styles.sectionTitle}>Review Your Application</Text>
            <Text style={styles.reviewInstruction}>Please verify all details are correct. You cannot edit after submission.</Text>

            <ReviewSection title="Account Type">
                <ReviewRow label="User Type" value={formData.userType || 'N/A'} status={!!formData.userType} />
            </ReviewSection>

            {isIndividual && (
                <ReviewSection title="Personal Details">
                    <ReviewRow label="Full Name" value={formData.fullName} status={!!formData.fullName} />
                    <ReviewRow label="ID Number" value={formData.idNumber} status={!!formData.idNumber} /> 
                    <ReviewRow label="D.O.B" value={formData.dob} status={!!formData.dob} />
                </ReviewSection>
            )}

            {isBusiness && (
                <ReviewSection title="Business Details">
                    <ReviewRow label="Business Name" value={formData.businessName} status={!!formData.businessName} />
                    <ReviewRow label="Reg. Number" value={formData.registrationNumber} status={!!formData.registrationNumber} />
                    <ReviewRow label="Director Name" value={formData.directorFullName} status={!!formData.directorFullName} />
                    <ReviewRow label="Director ID" value={formData.idNumber} status={!!formData.idNumber} /> 
                </ReviewSection>
            )}

            <ReviewSection title="Contact & Address">
                <ReviewRow label="Phone" value={formData.phone} status={MALAWI_PHONE_REGEX.test(formData.phone)} />
                <ReviewRow label="Email" value={formData.email} status={!!formData.email} />
                <ReviewRow label="Address" value={`${formData.addressLine1}, ${formData.district}, ${formData.postalCode}`} status={!!formData.addressLine1 && formData.district !== MALAWI_LOCATIONS[0] && !!formData.postalCode} />
            </ReviewSection>

            <ReviewSection title="Documents">
                <ReviewRow label="Selfie Capture" value={formData.selfieUri ? 'Captured' : 'Missing'} status={!!formData.selfieUri} />
                <ReviewRow label="ID Document" value={formData.idDocumentUri ? 'Captured' : 'Missing'} status={!!formData.idDocumentUri} />
                
                {isIndividual && (
                    <ReviewRow label="Proof of Address" value={formData.proofOfAddressName || 'Missing'} status={!!formData.proofOfAddressUri} />
                )}
                {isBusiness && (
                    <ReviewRow label="Business Registration" value={formData.businessRegistrationName || 'Missing'} status={!!formData.businessRegistrationUri} />
                )}
            </ReviewSection>
        </View>
    );

    // --- MAIN RENDER LOGIC ---
    const currentStepContent = useMemo(() => {
        switch (currentStepKey) {
            case 'user_type': return renderUserTypeSelection();
            case 'identity': return renderIndividualIdentity();
            case 'business_details': return renderBusinessDetails();
            case 'selfie_id': return renderIDSelfieCapture();
            case 'address_proof': return renderProofOfAddress();
            case 'business_docs': return renderBusinessDocuments();
            case 'review': return renderReview();
            default: return <Text style={{ padding: 20 }}>Invalid Step or User Type.</Text>;
        }
    }, [currentStepKey, formData, showDatePicker, isIndividual, isBusiness]); 


    return (
        <View style={styles.fullScreenContainer}>
            {renderHeader()}
            
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={{ flex: 1 }}
                keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0} 
            >
                <ScrollView contentContainerStyle={styles.scrollContent} style={styles.container}>
                    <Text style={styles.stepCounterText}>Step {currentStep + 1} of {relevantSteps.length}: {currentStepObject.title}</Text>
                    {renderStepIndicator()}

                    <View style={styles.stepContentCard}>
                        {currentStepContent}
                    </View>

                </ScrollView>
            </KeyboardAvoidingView>

            {/* --- REFACTORED: Navigation Footer using useSafeAreaInsets --- */}
            <View style={[styles.navigationFooterWrapper, { paddingBottom: insets.bottom }]}>
                <View style={styles.navigationButtonsContainer}>
                    <TouchableOpacity
                        style={[styles.navButton, styles.backButton, (currentStep === 0 && currentStepKey === 'user_type') && styles.navButtonDisabled]}
                        onPress={handleBack}
                        disabled={(currentStep === 0 && currentStepKey === 'user_type') || isSubmitting}
                    >
                        <Feather name="chevron-left" size={16} color={(currentStep === 0 && currentStepKey === 'user_type') ? TEXT_MUTED : TEXT_BODY} />
                        <Text style={[styles.navButtonText, { color: (currentStep === 0 && currentStepKey === 'user_type') ? TEXT_MUTED : TEXT_BODY }]}>Back</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.navButton, styles.nextButton, isSubmitting && styles.navButtonDisabled]}
                        onPress={() => handleNext(formData)}
                        disabled={isSubmitting || (currentStepKey === 'user_type' && formData.userType === null)}
                    >
                        {isSubmitting ? (
                            <ActivityIndicator color={SURFACE_WHITE} />
                        ) : (
                            <Text style={[styles.navButtonText, { color: SURFACE_WHITE }]}>{currentStep === relevantSteps.length - 1 ? 'Submit' : 'Continue'}</Text>
                        )}
                        <Feather name="chevron-right" size={16} color={SURFACE_WHITE} style={{ marginLeft: 5 }}/>
                    </TouchableOpacity>
                </View>
            </View>
            {/* --- END: REFACTORED Navigation Footer --- */}
            
            <Toast />
        </View>
    );
};


// =========================================================================
// --- Helper Component Definitions (FULL LOGIC) ---
// =========================================================================

interface InputWithIconProps extends TextInputProps {
    iconName?: string;
}

const InputWithIcon: React.FC<InputWithIconProps> = ({ iconName, ...props }) => (
    <View style={inputStyles.inputGroup}>
        <Feather name={iconName || 'user'} size={20} color={THEME_PRIMARY} style={inputStyles.inputIcon} />
        <TextInput
            style={inputStyles.input}
            placeholderTextColor={TEXT_MUTED}
            {...props}
            placeholder={props.placeholder} 
        />
    </View>
);

// Picker Component for District/Location Selection
interface PickerWithIconProps {
    iconName: string;
    selectedValue: string;
    onValueChange: (itemValue: string, itemIndex: number) => void;
    items: string[];
}

const PickerWithIcon: React.FC<PickerWithIconProps> = ({ iconName, selectedValue, onValueChange, items }) => (
    <View style={inputStyles.inputGroup}>
        <Feather name={iconName} size={20} color={THEME_PRIMARY} style={inputStyles.inputIcon} />
        {/* Picker remains NAMED import */}
        <Picker
            selectedValue={selectedValue}
            onValueChange={onValueChange}
            style={inputStyles.picker}
            mode="dropdown"
        >
            {/* Picker.Item remains accessed via Picker.Item */}
            {items.map(item => (
                <Picker.Item 
                    key={item} 
                    label={item} 
                    value={item} 
                    color={item === items[0] ? TEXT_MUTED : TEXT_HEADER}
                />
            ))}
        </Picker>
    </View>
);

interface DocumentUploadCardProps {
    title: string;
    description: string;
    iconName?: string;
    statusText: string;
    statusColor: string;
    onPress: () => void;
    previewUri?: string;
    documentName?: string;
}

const DocumentUploadCard: React.FC<DocumentUploadCardProps> = ({ 
    title, 
    description, 
    iconName, 
    statusText, 
    statusColor, 
    onPress, 
    previewUri, 
    documentName
}) => (
    <TouchableOpacity style={styles.documentCard} onPress={onPress}>
        <View style={styles.documentContent}>
            <View style={[styles.documentIconContainer, { borderColor: statusColor + '40' }]}>
                <Feather name={iconName ?? 'file-text'} size={24} color={statusColor} />
            </View>
            <View style={styles.documentTextContainer}>
                <Text style={styles.documentTitle}>{title}</Text>
                <Text style={styles.documentDescription}>{description}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 5 }}>
                    <Feather name="check" size={14} color={statusColor} />
                    <Text style={[styles.documentStatusText, { color: statusColor }]}> {documentName || statusText}</Text>
                </View>
            </View>
        </View>
        {previewUri ? (
             <Image 
                source={{ uri: previewUri }} 
                style={styles.documentPreviewImage} 
                onError={(e) => console.log('Image failed to load:', e.nativeEvent.error)}
             />
        ) : (
             <Feather name="chevron-right" size={18} color={TEXT_MUTED} style={{ alignSelf: 'center' }}/>
        )}
       
    </TouchableOpacity>
);

interface ReviewSectionProps { title: string; children: React.ReactNode; }
const ReviewSection: React.FC<ReviewSectionProps> = ({ title, children }) => (
    <View style={styles.reviewSection}>
        <Text style={styles.reviewSectionTitle}>{title}</Text>
        {children}
    </View>
);

interface ReviewRowProps { label: string; value: string; status?: boolean; }
const ReviewRow: React.FC<ReviewRowProps> = ({ label, value, status }) => (
    <View style={styles.reviewRow}>
        <Text style={styles.reviewLabel}>{label}</Text>
        <View style={styles.reviewValueContainer}>
            <Text style={[styles.reviewValue, { color: status === false ? ACCENT_RED : TEXT_HEADER }]}>
                {value}
            </Text>
            {status !== undefined && (
                <Feather
                    name={status ? 'check' : 'x'}
                    size={14}
                    color={status ? ACCENT_GREEN : ACCENT_RED}
                    style={{ marginLeft: 8 }}
                />
            )}
        </View>
    </View>
);


// =========================================================================
// --- STYLESHEETS ---
// =========================================================================

const inputStyles = StyleSheet.create({
    inputGroup: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: SURFACE_WHITE, // Use white for better contrast
        borderRadius: 12,
        marginBottom: 15,
        borderWidth: 1,
        borderColor: BORDER_LIGHT,
        paddingHorizontal: 15,
        // Subtle Shadow for Depth
        ...Platform.select({
            ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 2 },
            android: { elevation: 1 },
        }),
    },
    inputIcon: {
        marginRight: 10,
    },
    input: {
        flex: 1,
        // Ensure consistent padding across platforms
        paddingVertical: 15, // Increased padding for better look
        fontSize: 15,
        color: TEXT_HEADER,
    },
    picker: {
        flex: 1,
        color: TEXT_HEADER,
        height: 50, // Standard height for input
    }
});


const styles = StyleSheet.create({
    fullScreenContainer: {
        flex: 1,
        backgroundColor: BACKGROUND_LIGHT,
    },
    container: {
        flex: 1, 
    },
    scrollContent: {
        paddingBottom: 20, 
        paddingHorizontal: 20,
    },
    divider: { 
        height: 1, 
        backgroundColor: BORDER_LIGHT, 
        marginVertical: 10 
    },
    formContainer: {
        // General form padding/structure
    },

    // --- Header ---
    headerContainer: {
        backgroundColor: SURFACE_WHITE,
        paddingTop: Platform.OS === 'ios' ? 50 : 30,
        paddingHorizontal: 20,
        paddingBottom: 15,
        borderBottomWidth: 1,
        borderBottomColor: BORDER_LIGHT,
        ...Platform.select({
            ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 3, },
            android: { elevation: 5, },
        }),
    },
    headerTitle: {
        fontSize: 24,
        fontWeight: '800',
        color: THEME_PRIMARY,
        marginBottom: 3,
    },
    headerSubtitle: {
        fontSize: 14,
        fontWeight: '500',
        color: TEXT_BODY,
    },
    stepCounterText: {
        fontSize: 14,
        fontWeight: '700',
        color: THEME_PRIMARY,
        marginTop: 20,
        textAlign: 'center',
    },

    // --- Step Indicator ---
    stepIndicatorContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginVertical: 15,
        paddingHorizontal: 10,
    },
    stepCircle: {
        width: 34,
        height: 34,
        borderRadius: 17,
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 10,
    },
    stepLine: {
        flex: 1,
        height: 3,
        marginHorizontal: -5,
        borderRadius: 1.5,
    },

    // --- Step Content Card ---
    stepContentCard: {
        backgroundColor: SURFACE_WHITE,
        borderRadius: 15,
        padding: 20,
        marginBottom: 20,
        borderWidth: 1,
        borderColor: BORDER_LIGHT,
        ...Platform.select({
            ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 5, },
            android: { elevation: 3, },
        }),
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: TEXT_HEADER,
        marginBottom: 15,
        paddingBottom: 5,
    },
    
    // --- Type Selection Cards (New) ---
    typeSelectionCard: {
        backgroundColor: BACKGROUND_LIGHT,
        padding: 20,
        borderRadius: 12,
        marginBottom: 15,
        borderWidth: 1,
        borderColor: BORDER_LIGHT,
        alignItems: 'flex-start',
        position: 'relative',
    },
    typeSelectionActive: {
        borderColor: THEME_PRIMARY,
        backgroundColor: THEME_PRIMARY + '10',
    },
    typeSelectionTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: TEXT_HEADER,
        marginTop: 10,
    },
    typeSelectionDescription: {
        fontSize: 13,
        color: TEXT_BODY,
        marginTop: 5,
    },
    typeSelectionCheck: {
        position: 'absolute',
        top: 15,
        right: 15,
    },

    // --- Document Upload Card ---
    documentHint: {
        fontSize: 13,
        color: TEXT_BODY,
        marginBottom: 20,
        lineHeight: 20,
    },
    documentCard: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 15,
        padding: 15,
        borderRadius: 12,
        backgroundColor: BACKGROUND_LIGHT,
        borderWidth: 1,
        borderColor: BORDER_LIGHT,
    },
    documentContent: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    documentIconContainer: {
        padding: 10,
        borderRadius: 8,
        borderWidth: 1,
        marginRight: 15,
    },
    documentTextContainer: {
        flex: 1,
    },
    documentTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: TEXT_HEADER,
    },
    documentDescription: {
        fontSize: 12,
        color: TEXT_MUTED,
        marginTop: 2,
    },
    documentStatusText: {
        fontSize: 12,
        fontWeight: '600',
        marginLeft: 5,
    },
    documentPreviewImage: {
        width: 50,
        height: 50,
        borderRadius: 8,
        marginLeft: 10,
        marginRight: 10,
        resizeMode: 'cover',
    },

    // --- Review Section ---
    reviewSection: {
        marginBottom: 20,
        paddingVertical: 5,
        borderTopWidth: 1,
        borderTopColor: BORDER_LIGHT,
    },
    reviewSectionTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: THEME_PRIMARY,
        marginBottom: 10,
        marginTop: 10,
    },
    reviewInstruction: {
        fontSize: 13,
        color: ACCENT_RED,
        marginBottom: 20,
        padding: 10,
        backgroundColor: ACCENT_RED + '10',
        borderRadius: 8,
        fontWeight: '500',
    },
    reviewRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: 10,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: BORDER_LIGHT,
    },
    reviewLabel: {
        fontSize: 14,
        color: TEXT_MUTED,
        fontWeight: '500',
    },
    reviewValueContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        maxWidth: '60%',
    },
    reviewValue: {
        fontSize: 14,
        fontWeight: '600',
        textAlign: 'right',
    },

    // --- Navigation Footer (Fixed to bottom, outside ScrollView) ---
    navigationFooterWrapper: {
        width: width,
        // Set background to black for the safe area below the buttons
        backgroundColor: 'black', 
        // paddingBottom is now applied dynamically in the JSX using insets.bottom
        borderTopWidth: 1,
        borderTopColor: BORDER_LIGHT, // Creates a nice white/light divider
        ...Platform.select({
            ios: { shadowColor: '#000', shadowOffset: { width: 0, height: -2 }, shadowOpacity: 0.1, shadowRadius: 4, },
            android: { elevation: 10, },
        }),
    },
    navigationButtonsContainer: {
        width: width, 
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 15,
        paddingHorizontal: 20,
        backgroundColor: SURFACE_WHITE, // White background for the buttons area itself
    },
    navButton: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        paddingHorizontal: 20,
        borderRadius: 10,
        flex: 1,
        justifyContent: 'center',
    },
    backButton: {
        backgroundColor: BACKGROUND_LIGHT,
        borderWidth: 1,
        borderColor: BORDER_LIGHT,
        marginRight: 10,
    },
    nextButton: {
        backgroundColor: THEME_PRIMARY,
        marginLeft: 10,
    },
    navButtonText: {
        fontSize: 16,
        fontWeight: '700',
        marginHorizontal: 5,
        color: TEXT_BODY,
    },
    navButtonDisabled: {
        opacity: 0.6,
    },
});


export default KYCVerificationFormScreen;