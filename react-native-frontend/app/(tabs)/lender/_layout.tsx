// File: app/(tabs)/lender/_layout.tsx

import { Tabs } from 'expo-router';
import React from 'react';
import { Ionicons } from '@expo/vector-icons'; 
import { useColorScheme } from '@/hooks/use-color-scheme';
import { View, StyleSheet } from 'react-native'; // Added View and StyleSheet
import type { ColorSchemeName } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
// import { SafeAreaView } from 'react-native-safe-area-context'; // Removed unneeded import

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


export default function LenderTabLayout() {
    const colorScheme = useColorScheme();
    const activeTintColor = getActiveTintColor(colorScheme ?? 'light');
    const inactiveTintColor = getInactiveTintColor(colorScheme ?? 'light');
    const insets = useSafeAreaInsets(); 
 return (
        <Tabs
            initialRouteName="index" 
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

                // 4. TAB BAR STYLING (Black BG)
                tabBarStyle: {
                    backgroundColor: COLOR_BLACK, // Black
                    height: 60 + insets.bottom, 
                    //paddingBottom: insets.bottom , 
                    paddingTop: 5,
                    borderTopWidth: 0, 
                }
            }}>
            
            <Tabs.Screen
                name="index" 
                options={{
                    title: 'Home',
                    headerShown:false,
                    // Setting headerTitle allows the header to show the custom title
                    headerTitle: '', 
                    tabBarIcon: ({ color }) => <Ionicons size={26} name="home" color={color} />,
                }}
            />
            
            <Tabs.Screen
                name="market" 
                options={{
                    title: 'Invest', 
                    headerTitle: 'Lending Opportunities',
                    tabBarIcon: ({ color }) => <Ionicons size={26} name="trending-up-outline" color={color} />,
                }}
            />
            
            <Tabs.Screen
                name="portfolio" 
                options={{
                    title: 'My Investments', 
                    headerTitle: 'My Investments',
                    tabBarIcon: ({ color }) => <Ionicons size={26} name="briefcase-outline" color={color} />,
                }}
            />

            <Tabs.Screen
                name="support" 
                options={{
                    title: 'My Account',
                    headerTitle: 'Support & Settings',
                    tabBarIcon: ({ color }) => <Ionicons size={26} name="menu-outline" color={color} />,
                }}
            />
        </Tabs>
    );
}

const styles = StyleSheet.create({
    // Style for the container holding the brand logo
    headerLogoContainer: {
        marginLeft: 15,
    },
});