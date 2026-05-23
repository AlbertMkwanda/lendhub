import { Slot, useSegments, router } from 'expo-router';
import React, { useEffect } from 'react';
import { View, Text, StatusBar } from 'react-native';
import Toast from 'react-native-toast-message';
import { AuthProvider, useAuth } from '../hooks/useAuth';
import { AccountProvider } from '../hooks/useAccount';


function RootLayoutContent() {
    const { user, isLoading } = useAuth();
    const segments = useSegments();
    const segmentGroup = segments?.[0];
    const inAuthGroup = segmentGroup === '(auth)';

    // 🔑 FIX & GUARD: This useEffect ensures navigation rules are enforced.
    useEffect(() => {
        if (isLoading) return;

        // 1. Authenticated User Guard: 
        // If user is logged in AND on an (auth) route (e.g., /login or /registration), 
        // push them to the root. The root's index.tsx will then determine the correct app destination.
        if (user && inAuthGroup) {
            router.replace('/');
            return;
        }

        // 2. Unauthenticated User Guard:
        // If user is NOT logged in AND is NOT currently in the (auth) group, 
        // they must be redirected to the login screen.
        // This covers the root page (`/`) and any other protected route.
        if (!user && !inAuthGroup) {
            // 🔑 FIX: Removed the unnecessary segmentGroup !== 'index' check.
            // If the user is unauthenticated and hits the root, they must go to login.
            router.replace('/(auth)/login');
        }

        // The remaining logic (e.g., role/kyc checks) should live in the root index.tsx,
        // which we previously updated, simplifying the guard here.

    }, [user, isLoading, inAuthGroup]);

    // CRITICAL: Always render Slot on first render, before any conditional logic
    // Loading overlay sits on top
    return (
        <>
            <Slot />
            {isLoading && (
                <View
                    style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        justifyContent: 'center',
                        alignItems: 'center',
                        backgroundColor: '#0A0F1E',
                        zIndex: 9999,
                    }}
                >
                    <StatusBar barStyle="light-content" />
                    <Text style={{ color: '#34D399', fontSize: 18 }}>Securing connection...</Text>
                </View>
            )}
        </>
    );
}

export default function RootLayout() {
    return (        
        <AuthProvider>
            <AccountProvider>
                <RootLayoutContent />
                <Toast />
            </AccountProvider>
        </AuthProvider>       
    );
}