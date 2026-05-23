// app/(auth)/registration.tsx

import React, { useState } from 'react';
import { 
    View, Text, TextInput, TouchableOpacity, StyleSheet, 
    Alert, ActivityIndicator, ScrollView, SafeAreaView, 
    KeyboardAvoidingView, Platform, StatusBar 
} from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { registerUser } from '../../services/api'; 
import Toast from 'react-native-toast-message';
import { MaterialCommunityIcons } from '@expo/vector-icons'; 
import axios from 'axios';
import { useSafeAreaInsets } from 'react-native-safe-area-context'; // ADDED for correct footer placement

// --- ELEGANT THEME CONSTANTS (Consistent with login.tsx and [id].tsx) ---
const THEME_PRIMARY = '#1E3A8A'; // Deep Indigo (Header, Buttons, Links)
const THEME_DANGER = '#E53E3E'; // Red for errors
const BACKGROUND_LIGHT = '#F5F7FA'; // Off-White Page Background
const SURFACE_WHITE = '#FFFFFF'; // Card/Surface Background
const TEXT_DARK = '#1C1C3A'; // Dark Text
const TEXT_MUTED = '#9AA0B0'; // Gray Text (Placeholder, Subtitle)
const BORDER_LIGHT = '#E0E0E0'; // Light Gray Border


// --- Navigation Footer Component (NEW) ---
const NavigationFooter: React.FC<{ goToLogin: () => void }> = ({ goToLogin }) => {
    const insets = useSafeAreaInsets();

    return (
        <View style={[styles.navigationFooterWrapper, { paddingBottom: insets.bottom }]}>
            <View style={styles.navigationButtonsContainer}>
                {/* Centered Login Button */}
                <TouchableOpacity
                    style={[styles.footerButton, styles.loginFooterButton]}
                    onPress={goToLogin}
                    activeOpacity={0.8}
                >
                    <MaterialCommunityIcons name="account-arrow-right-outline" size={20} color={TEXT_DARK} />
                    <Text style={styles.loginFooterButtonText}>Already a member? Log In</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
};


const RegistrationScreen: React.FC = () => {
    // Determine the role from URL params (Borrower/Lender)
    const { profileType } = useLocalSearchParams(); 
    const role = profileType === 'Borrower' || profileType === 'Lender' ? profileType : 'User';

    const [name, setName] = useState('');
    const [email, setEmail] = useState(''); 
    const [phone, setPhone] = useState(''); 
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');

    // --- VALIDATION LOGIC ---
    const validateForm = () => {
        setError('');
        
        if (!name.trim() || !phone.trim() || !password || !confirmPassword) {
            return setError('Name, Phone Number, Password, and Confirm Password fields are required.');
        }
        if (password.length < 8) {
            return setError('Password must be at least 8 characters long.');
        }
        if (password !== confirmPassword) {
            return setError('Password and Confirm Password do not match.');
        }
        
        return true;
    };

    // --- NAVIGATION HANDLER ---
    const goToLogin = () => {
        router.replace('/login');
    };

    // --- SUBMISSION LOGIC ---
    const handleRegister = async () => {
        if (!validateForm()) return;

        setIsLoading(true);

        try {
            const userData = {
                name: name.trim(),
                email: email.trim() || null, 
                phone_number: phone.trim(),
                password: password,
                password_confirmation: confirmPassword,
                profile_type: role, 
            };

            const response = await registerUser(userData);

            Toast.show({
                type: 'success',
                text1: 'Registration Successful!',
                text2: `Your ${role} account has been created. Please log in.`,
            });
            // Set a 15 seconds delay
            setTimeout(() => {
                // Redirect to the login screen after successful registration
                router.replace('/login'); 
            }, 15000);

        } catch (err) {
            let errorMessage = 'An unexpected error occurred. Please try again.';
            if (axios.isAxiosError(err) && err.response) {
                // Handle API validation/error messages
                const data = err.response.data;
                if (data.errors) {
                    const firstErrorKey = Object.keys(data.errors)[0];
                    errorMessage = data.errors[firstErrorKey][0];
                } else if (data.message) {
                    errorMessage = data.message;
                } else if (err.response.status === 422) {
                    errorMessage = 'The provided data is invalid. Please check your inputs.';
                }
            } else {
                console.error("Critical Registration Error:", err);
            }
            
            setError(errorMessage);
            Toast.show({
                type: 'error',
                text1: 'Registration Failed',
                text2: errorMessage,
            });

        } finally {
            setIsLoading(false);
        }
    };


    return (
        <SafeAreaView style={styles.safeArea}>
            {/* 1. STATUS BAR: Light content for blue header */}
            <StatusBar barStyle="light-content" backgroundColor={THEME_PRIMARY} />

            <KeyboardAvoidingView 
                style={{ flex: 1 }} 
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
            >
                <ScrollView 
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >
                    <View style={styles.container}>
                        
                        {/* --- Card Title and Subtitle --- */}
                        <Text style={styles.cardTitle}>Create your P2P Lendhub account</Text>
                        <Text style={styles.cardSubtitle}>
                            You are registering as a <Text style={styles.roleHighlight}>{role}</Text> profile.
                        </Text>
                        
                        {/* --- Registration Card --- */}
                        <View style={styles.registrationCard}>
                            
                            {error ? <Text style={styles.errorText}>{error}</Text> : null}

                            {/* --- Input Fields --- */}
                            <TextInput
                                style={styles.input}
                                placeholder="Full Name"
                                placeholderTextColor={TEXT_MUTED}
                                autoCapitalize="words"
                                value={name}
                                onChangeText={setName}
                                editable={!isLoading}
                            />
                            
                            <TextInput
                                style={styles.input}
                                placeholder="Phone Number (e.g., 265...)"
                                placeholderTextColor={TEXT_MUTED}
                                keyboardType="phone-pad"
                                value={phone}
                                onChangeText={setPhone}
                                editable={!isLoading}
                            />
                            
                            <TextInput
                                style={styles.input}
                                placeholder="Email Address (Optional)"
                                placeholderTextColor={TEXT_MUTED}
                                keyboardType="email-address"
                                autoCapitalize="none"
                                value={email}
                                onChangeText={setEmail}
                                editable={!isLoading}
                            />
                            
                            <TextInput
                                style={styles.input}
                                placeholder="Password (min. 8 characters)"
                                placeholderTextColor={TEXT_MUTED}
                                secureTextEntry
                                keyboardType="default"
                                value={password}
                                onChangeText={setPassword}
                                editable={!isLoading}
                            />
                            
                            <TextInput
                                style={styles.input}
                                placeholder="Confirm Password"
                                placeholderTextColor={TEXT_MUTED}
                                secureTextEntry
                                keyboardType="default"
                                value={confirmPassword}
                                onChangeText={setConfirmPassword}
                                editable={!isLoading}
                            />

                            {/* --- Register Button (Themed) --- */}
                            <TouchableOpacity
                                style={[styles.button, isLoading && styles.buttonDisabled]}
                                onPress={handleRegister}
                                disabled={isLoading || !name || !phone || !password || !confirmPassword}
                                activeOpacity={0.8}
                            >
                                {isLoading ? (
                                    <ActivityIndicator color={SURFACE_WHITE} />
                                ) : (
                                    <Text style={styles.buttonText}>CREATE {role.toUpperCase()} ACCOUNT</Text>
                                )}
                            </TouchableOpacity>

                        </View>

                        {/* --- Login Link (Footer) --- REMOVED HERE */}
                        
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
            <Toast />

            {/* --- 3. Persistent BLACK Navigation Footer --- (ADDED) */}
            <NavigationFooter goToLogin={goToLogin} />
        </SafeAreaView>
    );
};

// --- ELEGANT STYLES ---
const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: BACKGROUND_LIGHT, 
    },
    // 2. FIXED BLUE HEADER BAR STYLES (COPIED FROM login.tsx)
    headerBar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        height: 60,
        width: '100%',
        paddingHorizontal: 15,
        backgroundColor: THEME_PRIMARY, 
    },
    backButton: {
        padding: 5,
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: SURFACE_WHITE, 
        flex: 1, 
        textAlign: 'center',
    },
    backButtonPlaceholder: {
        width: 34, 
        height: 34,
    },
    
    // CONTENT STYLES
    scrollContent: {
        flexGrow: 1,
        paddingTop: 10, 
    },
    container: {
        padding: 25,
        alignItems: 'center',
        paddingBottom: 40, // Added padding bottom to prevent content overlapping the footer
    },
    
    // CARD HEADER
    cardTitle: {
        fontSize: 22,
        fontWeight: '900',
        color: TEXT_DARK,
        marginTop: 20,
        marginBottom: 5,
        textAlign: 'center',
        maxWidth: 300,
    },
    cardSubtitle: {
        fontSize: 14,
        color: TEXT_MUTED,
        textAlign: 'center',
        marginBottom: 20,
        maxWidth: 300,
    },
    roleHighlight: {
        fontWeight: '700',
        color: THEME_PRIMARY,
    },

    // REGISTRATION CARD
    registrationCard: {
        width: '100%',
        maxWidth: 380,
        backgroundColor: SURFACE_WHITE,
        borderRadius: 15,
        padding: 30,
        marginBottom: 20, 
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 }, 
        shadowOpacity: 0.3,
        shadowRadius: 15,
        elevation: 8,
    },

    // INPUTS
    input: {
        height: 55,
        backgroundColor: BACKGROUND_LIGHT, 
        borderRadius: 10,
        paddingHorizontal: 15,
        color: TEXT_DARK, 
        fontSize: 16,
        marginBottom: 20,
        borderWidth: 1,
        borderColor: BORDER_LIGHT, 
        fontWeight: '500',
    },
    
    // BUTTON
    button: {
        backgroundColor: THEME_PRIMARY, 
        paddingVertical: 18,
        borderRadius: 10,
        alignItems: 'center',
        marginTop: 10,
        shadowColor: THEME_PRIMARY,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 5,
        elevation: 6,
    },
    buttonDisabled: {
        opacity: 0.6,
        elevation: 0, 
    },
    buttonText: {
        color: SURFACE_WHITE,
        fontSize: 16,
        fontWeight: '800',
        letterSpacing: 0.5,
    },

    // ERROR TEXT
    errorText: { 
        color: THEME_DANGER, 
        textAlign: 'center', 
        marginBottom: 20, 
        fontWeight: '600', 
        fontSize: 14,
        paddingHorizontal: 10,
    },

    // LINK STYLES (REMOVED)
    
    // --- Navigation Footer Styles (ADDED) ---
    navigationFooterWrapper: {
        width: '100%',
        backgroundColor: 'black', // Requested black background for the wrapper
        borderTopWidth: 1,
        borderTopColor: BORDER_LIGHT, 
        ...Platform.select({
            ios: { shadowColor: '#000', shadowOffset: { width: 0, height: -2 }, shadowOpacity: 0.1, shadowRadius: 4, },
            android: { elevation: 10, },
        }),
    },
    navigationButtonsContainer: {
        width: '100%', 
        flexDirection: 'row',
        justifyContent: 'center', 
        alignItems: 'center',
        paddingVertical: 15,
        paddingHorizontal: 20,
        backgroundColor: SURFACE_WHITE, // White area where buttons sit
    },
    footerButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 14,
        borderRadius: 10,
        width: '100%', 
        maxWidth: 300, 
    },
    loginFooterButton: {
        backgroundColor: BACKGROUND_LIGHT, // Muted background for secondary action (Login)
        borderWidth: 1,
        borderColor: BORDER_LIGHT,
    },
    loginFooterButtonText: {
        color: TEXT_DARK,
        fontSize: 16,
        fontWeight: '700',
        marginLeft: 10,
    },
});

export default RegistrationScreen;