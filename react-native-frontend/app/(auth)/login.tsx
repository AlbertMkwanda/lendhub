// app/login.tsx

import React, { useState } from 'react';
import { 
    View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, SafeAreaView, StatusBar, ScrollView, Platform 
} from 'react-native'; // <-- Added Platform
import { router } from 'expo-router';
import { useAuth } from '../../hooks/useAuth'; 
import Toast from 'react-native-toast-message';
import axios from 'axios'; 
import { MaterialCommunityIcons } from '@expo/vector-icons'; 
import { useSafeAreaInsets } from 'react-native-safe-area-context'; // <-- ADDED

// 🔑 Import the centralized loginUser function
import { loginUser } from '../../services/api'; 

// --- ELEGANT THEME CONSTANTS (Consistent with registration.tsx) ---
const THEME_PRIMARY = '#1E3A8A'; // Deep Indigo
const BACKGROUND_LIGHT = '#F5F7FA'; // Off-White Page Background
const SURFACE_WHITE = '#FFFFFF'; // Card/Surface Background
const TEXT_DARK = '#1C1C3A'; // Dark Text
const TEXT_MUTED = '#9AA0B0'; // Gray Text
const BORDER_LIGHT = '#E0E0E0'; // Light Gray Border
const THEME_DANGER = '#E53E3E'; // Red for errors


// --- Navigation Footer Component (NEW) ---
const NavigationFooter: React.FC<{ goToRegistration: () => void }> = ({ goToRegistration }) => {
    const insets = useSafeAreaInsets();

    return (
        <View style={[styles.navigationFooterWrapper, { paddingBottom: insets.bottom }]}>
            <View style={styles.navigationButtonsContainer}>
                {/* Centered Registration Button */}
                <TouchableOpacity
                    style={[styles.footerButton, styles.registrationFooterButton]}
                    onPress={goToRegistration}
                    activeOpacity={0.8}
                >
                    <MaterialCommunityIcons name="account-plus-outline" size={20} color={TEXT_DARK} />
                    <Text style={styles.registrationFooterButtonText}>New user? Create an account</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
};


export default function LoginScreen() {
    const [identifier, setIdentifier] = useState('');
    const [password, setPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    
    // Assuming useAuth provides a way to handle successful sign-in
    const { signIn } = useAuth(); 

    // --- NAVIGATION HANDLERS ---
    const goToRegistration = () => {
        // Navigates back to the profile selection screen to choose Borrower/Lender
        router.replace('/profileType'); 
    };

    const handleLogin = async () => {
        if (!identifier || !password) {
            Toast.show({
                type: 'error',
                text1: 'Login Failed',
                text2: 'Please enter your phone/email and password.',
            });
            return;
        }

        setIsLoading(true);

        try {
            const response = await loginUser({ identifier, password });

            // Assuming the API returns a token and user data on success
            await signIn(response.data.token, response.data.user);
            
            Toast.show({
                type: 'success',
                text1: 'Login Successful!',
                text2: 'Welcome back to P2P LendHub.',
            });
            
            // Navigate to the secure part of the app
            router.replace('/(tabs)/'); 

        } catch (err) {
            let errorMessage = 'Login failed. Please check your credentials.';
            if (axios.isAxiosError(err) && err.response) {
                const data = err.response.data;
                if (data.message) {
                    errorMessage = data.message;
                } else if (err.response.status === 401) {
                    errorMessage = 'Invalid credentials provided.';
                }
            } else {
                console.error("Critical Login Error:", err);
            }
            
            Toast.show({
                type: 'error',
                text1: 'Login Failed',
                text2: errorMessage,
            });

        } finally {
            setIsLoading(false);
        }
    };


    return (
        <SafeAreaView style={styles.safeArea}>
            <StatusBar barStyle="light-content" backgroundColor={THEME_PRIMARY} />

            <ScrollView 
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                <View style={styles.container}>
                    
                    {/* --- Card Title and Subtitle --- */}
                    <Text style={styles.cardTitle}>Welcome Back</Text>
                    <Text style={styles.cardSubtitle}>Sign in to continue to your dashboard</Text>
                    
                    {/* --- Login Card --- */}
                    <View style={styles.loginCard}>
                        
                        {/* --- Input Fields --- */}
                        <TextInput
                            style={styles.input}
                            placeholder="Phone Number or Email"
                            placeholderTextColor={TEXT_MUTED}
                            keyboardType="email-address" // Use email-address for a catch-all keyboard
                            autoCapitalize="none"
                            value={identifier}
                            onChangeText={setIdentifier}
                            editable={!isLoading}
                        />
                        
                        <TextInput
                            style={styles.input}
                            placeholder="Password"
                            placeholderTextColor={TEXT_MUTED}
                            secureTextEntry
                            keyboardType="default"
                            value={password}
                            onChangeText={setPassword}
                            editable={!isLoading}
                        />

                        {/* --- Forgot Password Link --- */}
                        <TouchableOpacity 
                            style={styles.forgotPassword}
                            onPress={() => {
                                // Implement actual navigation to a reset password screen
                                Toast.show({
                                    type: 'info',
                                    text1: 'Future Feature',
                                    text2: 'Forgot password link coming soon.',
                                });
                            }}
                        >
                            <Text style={styles.forgotPasswordText}>Forgot Password?</Text>
                        </TouchableOpacity>

                        {/* --- Login Button (Themed) --- */}
                        <TouchableOpacity
                            style={[styles.button, isLoading && styles.buttonDisabled]}
                            onPress={handleLogin}
                            disabled={isLoading}
                            activeOpacity={0.8}
                        >
                            {isLoading ? (
                                <ActivityIndicator color={SURFACE_WHITE} />
                            ) : (
                                <Text style={styles.buttonText}>LOG IN</Text>
                            )}
                        </TouchableOpacity>

                    </View>

                    {/* --- Registration Link REMOVED from here --- */}
                    
                </View>
            </ScrollView>
            <Toast />
            
            {/* --- Persistent BLACK Navigation Footer --- (ADDED) */}
            <NavigationFooter goToRegistration={goToRegistration} />
        </SafeAreaView>
    );
}

// --- ELEGANT STYLES ---
const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: BACKGROUND_LIGHT, 
    },
    
    // CONTENT STYLES
    scrollContent: {
        flexGrow: 1,
        paddingTop: 80, // More top padding for a clean look
    },
    container: {
        padding: 25,
        alignItems: 'center',
        paddingBottom: 40, // Added padding bottom to prevent content overlapping the footer
    },
    
    // CARD HEADER
    cardTitle: {
        fontSize: 28,
        fontWeight: '900',
        color: TEXT_DARK,
        marginBottom: 5,
        textAlign: 'center',
    },
    cardSubtitle: {
        fontSize: 14,
        color: TEXT_MUTED,
        textAlign: 'center',
        marginBottom: 40,
    },

    // LOGIN CARD
    loginCard: {
        width: '100%',
        maxWidth: 380,
        backgroundColor: SURFACE_WHITE,
        borderRadius: 15,
        padding: 30,
        marginBottom: 20, 
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 }, 
        shadowOpacity: 0.05, // Subtle shadow for elegance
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
    
    // FORGOT PASSWORD LINK
    forgotPassword: {
        alignSelf: 'flex-end',
        marginBottom: 20,
    },
    forgotPasswordText: {
        fontSize: 14,
        color: THEME_PRIMARY, 
        fontWeight: '600',
    },

    // BUTTON
    button: {
        backgroundColor: THEME_PRIMARY, 
        paddingVertical: 18,
        borderRadius: 10,
        alignItems: 'center',
        marginTop: 10,
        // Button shadow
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
    
    // --- Navigation Footer Styles ---
    navigationFooterWrapper: {
        width: '100%',
        backgroundColor: 'black', // Black background for the wrapper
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
    registrationFooterButton: {
        backgroundColor: BACKGROUND_LIGHT, // Muted background for secondary action (Registration)
        borderWidth: 1,
        borderColor: BORDER_LIGHT,
    },
    registrationFooterButtonText: {
        color: TEXT_DARK,
        fontSize: 16,
        fontWeight: '700',
        marginLeft: 10,
    },
});