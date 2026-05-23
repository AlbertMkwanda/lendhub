import { Stack } from 'expo-router';
import React from 'react';

import { Ionicons } from '@expo/vector-icons'; 
import { View, StyleSheet, Image ,Text} from 'react-native'; // <-- 1. Import Image
import { useColorScheme } from '@/hooks/use-color-scheme';
import type { ColorSchemeName } from 'react-native';
// --- HYPOTHETICAL LOGO IMPORT ---
// 2. Import your actual logo file. Adjust the path as needed.
//const CustomLogo = require('../../../assets/images/icon.png'); 

// --- THEME CONSTANTS (SYNCHRONIZED) ---
const THEME_PRIMARY = '#1E3A8A';        // Deep Navy Blue (Header BG)
//const COLOR_BLACK = '#000000';          // Black (Tab Bar BG)
const SURFACE_WHITE = '#FFFFFF';        // White (Header Text/Icon/Active Tab Color)
const TEXT_BODY_MUTED = '#8D8D8D';      // Light Grey for Inactive Tabs

const getActiveTintColor = (colorScheme: ColorSchemeName): string => {
    return SURFACE_WHITE; 
}

const getInactiveTintColor = (colorScheme: ColorSchemeName): string => {
    return TEXT_BODY_MUTED; 
}



export default function AuthLayout() {
  const colorScheme = useColorScheme();
  const activeTintColor = getActiveTintColor(colorScheme ?? 'light');
  const inactiveTintColor = getInactiveTintColor(colorScheme ?? 'light'); 
  return (
    <Stack
        initialRouteName="index" 
            screenOptions={{
                // ... other screen options
                headerShown: true, 
                //tabBarActiveTintColor: activeTintColor,
                //tabBarInactiveTintColor: inactiveTintColor,

                // HEADER STYLING 
                headerStyle: {
                    backgroundColor: THEME_PRIMARY, 
                    //borderBottomWidth: 0, 
                },
                headerTitleStyle: {
                    fontWeight: '700',
                    color: SURFACE_WHITE,
                     
                },
                headerTintColor: SURFACE_WHITE,              

                
            }}
      >
      {/* This screen maps to app/(auth)/index.tsx (Your InitialProfileSelection component).
        It is the FIRST screen users see in the auth flow.
      */}
      <Stack.Screen 
        name="index" 
        options={{ 
          title: 'Welcome',
          headerShown: false, // Hide the header to show the full screen design
        }} 
      />

      <Stack.Screen 
        name="profileType" 
        options={{ 
          title: 'Select Profile Type',
          headerShown: false, // Hide the header to show the full screen design
        }} 
      />
      
      {/* This screen maps to app/(auth)/registration.tsx (Your RegistrationScreen component).
        This is the target of the navigation.navigate('registration') call.
      */}
      <Stack.Screen 
        name="registration" 
        options={{ 
          title: 'New Account', // Title shown in the header
          headerShown: true, // Hide the header to show the full screen design
        }} 
      />

      {/* You will create this screen next: app/(auth)/login.tsx 
      */}
      <Stack.Screen 
        name="login" 
        options={{ 
          title: 'Login',
          headerShown: true, // Hide the header to show the full screen design
        }} 
      />

      {/* You will create a status screen for the KYC process later
      */}
      <Stack.Screen 
        name="verification-status" 
        options={{ 
          title: 'Verification Status',
          presentation: 'modal', // Example of a modal presentation
        }} 
      />
    </Stack>
  );
}

const styles = StyleSheet.create({
    headerLogoContainer: {
        marginLeft: -5,
        // Optional: add padding if needed
    },
    // 4. Custom Image Style
    headerLogoImage: {
        width: 56,   // Adjust width as necessary
        height: 24,   // Adjust height as necessary
        //tintColor: SURFACE_WHITE, // Use tintColor if your logo is a simple shape and you want it white
        marginTop:-5,
    },
});