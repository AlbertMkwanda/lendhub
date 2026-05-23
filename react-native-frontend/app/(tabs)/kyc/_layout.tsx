import { Stack } from 'expo-router';
import React from 'react';
import { Platform, Alert, TouchableOpacity, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useAuth } from '../../../hooks/useAuth'; // Adjust path if necessary
import type { ColorSchemeName } from 'react-native';

const TEXT_HEADER = '#1F2937';          // Dark Grey for Titles
// --- THEME CONSTANTS (SYNCHRONIZED) ---
const THEME_PRIMARY = '#1E3A8A';        // Deep Navy Blue (New Header BG)
const COLOR_BLACK = '#000000';          // Black (New Tab Bar BG)
const SURFACE_WHITE = '#FFFFFF';        // White (Header Text/Icon/Active Tab Color)
const TEXT_BODY = '#8D8D8D';            // Light Grey for Inactive Tabs (Better contrast on Black)

const getActiveTintColor = (colorScheme: ColorSchemeName): string => {
    // Active color is White for contrast on Black tab bar
    return SURFACE_WHITE; 
}

const getInactiveTintColor = (colorScheme: ColorSchemeName): string => {
    // Inactive color is Light Grey for contrast on Black tab bar
    return TEXT_BODY; 
}

export default function KycLayout() {
    const colorScheme = useColorScheme();
    const { signOut } = useAuth(); // Access the signOut function
    const activeTintColor = getActiveTintColor(colorScheme ?? 'light');
    const inactiveTintColor = getInactiveTintColor(colorScheme ?? 'light');

    // Handle Logout Confirmation
    const handleLogout = () => {
        Alert.alert(
            "Logout",
            "Are you sure you want to log out?",
            [
                {
                    text: "Cancel",
                    style: "cancel"
                },
                {
                    text: "Logout",
                    style: "destructive", // Red color on iOS
                    onPress: async () => {
                        await signOut();
                    }
                }
            ]
        );
    };

    return (
        <Stack
            screenOptions={{
                // 1. General Settings
                headerShown: true, 
                tabBarActiveTintColor: activeTintColor,
                tabBarInactiveTintColor: inactiveTintColor,

                // 2. HEADER STYLING (Deep Navy Blue BG, White Text/Icons)
                headerStyle: {
                    backgroundColor: THEME_PRIMARY, // Deep Navy Blue
                    borderBottomWidth: 0, 
                },
                headerTitleStyle: {
                    fontWeight: '700',
                    color: SURFACE_WHITE, // White Title
                },
                headerTintColor: SURFACE_WHITE, // White back button/default icons

                // 3. HEADER RIGHT (Logout Button)
                headerRight: () => (
                    <TouchableOpacity 
                        onPress={handleLogout} 
                        style={styles.headerRightContainer}
                    >
                        <Ionicons 
                            name="log-out-outline" 
                            size={24} 
                            color={SURFACE_WHITE} 
                        />
                    </TouchableOpacity>
                ),

                // 4. TAB BAR STYLING (Black BG)
                tabBarStyle: {
                    backgroundColor: COLOR_BLACK, // Black
                    height: 95, 
                    paddingBottom: 0, 
                    paddingTop: 5,
                    borderTopWidth: 0, 
                }
            }}
        >
            {/* This screen corresponds to app/kyc/kyc.tsx (KYCVerificationScreen) */}
            <Stack.Screen 
                name="index" 
                options={{ 
                    title: 'Account Verification',
                    headerShown: true, 
                }} 
            />

            {/* Placeholder for a potential KYC Success/Failure status screen */}
            <Stack.Screen 
                name="verification-status" 
                options={{ 
                    title: 'Verification Status',
                    headerShown: true,
                    presentation: Platform.OS === 'ios' ? 'modal' : 'card', 
                }} 
            />

        </Stack>
    );
}

const styles = StyleSheet.create({
    headerLogoContainer: {
        marginLeft: 15,
    },
    headerRightContainer: {
        marginRight: 15,
        justifyContent: 'center',
        alignItems: 'center',
    }
});