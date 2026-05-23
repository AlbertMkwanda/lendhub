// File: app/(tabs)/borrower/_layout.tsx

import { Tabs } from 'expo-router';
import React from 'react';
import { Ionicons } from '@expo/vector-icons'; 
import { View, StyleSheet, Image ,Text} from 'react-native'; // <-- 1. Import Image
import { useColorScheme } from '@/hooks/use-color-scheme';
import type { ColorSchemeName } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
// --- HYPOTHETICAL LOGO IMPORT ---
// 2. Import your actual logo file. Adjust the path as needed.
const CustomLogo = require('../../../assets/images/icon.png'); 

// --- THEME CONSTANTS (SYNCHRONIZED) ---
const THEME_PRIMARY = '#1E3A8A';        // Deep Navy Blue (Header BG)
const COLOR_BLACK = '#000000';          // Black (Tab Bar BG)
const SURFACE_WHITE = '#FFFFFF';        // White (Header Text/Icon/Active Tab Color)
const TEXT_BODY_MUTED = '#8D8D8D';      // Light Grey for Inactive Tabs

const getActiveTintColor = (colorScheme: ColorSchemeName): string => {
    return SURFACE_WHITE; 
}

const getInactiveTintColor = (colorScheme: ColorSchemeName): string => {
    return TEXT_BODY_MUTED; 
}


export default function BorrowerTabLayout() {
    const colorScheme = useColorScheme();
    const activeTintColor = getActiveTintColor(colorScheme ?? 'light');
    const inactiveTintColor = getInactiveTintColor(colorScheme ?? 'light'); 
    const insets = useSafeAreaInsets();
 return (
        <Tabs
            initialRouteName="index" 
            screenOptions={{
                // ... other screen options
                headerShown: true, 
                tabBarActiveTintColor: activeTintColor,
                tabBarInactiveTintColor: inactiveTintColor,

                // HEADER STYLING 
                headerStyle: {
                    backgroundColor: THEME_PRIMARY, 
                    borderBottomWidth: 0, 
                },
                headerTitleStyle: {
                    fontWeight: '700',
                    color: SURFACE_WHITE,
                     
                },
                headerTintColor: SURFACE_WHITE, 

                

                // TAB BAR STYLING
                tabBarStyle: {
                    backgroundColor: COLOR_BLACK, 
                    height: 60 + insets.bottom, 
                    paddingBottom: 0, 
                    paddingTop: 5,
                    borderTopWidth: 0, 
                }
            }}>
            
            {/* ... Tabs.Screen definitions remain the same ... */}
            <Tabs.Screen
                name="index"
                options={{
                    title: 'Home',
                    headerShown: false, 
                    headerTitle: '',//No Title
                    tabBarIcon: ({ color }) => <Ionicons size={26} name="home" color={color} />,
                    // 3. CUSTOM LOGO IMPLEMENTATION
                    headerLeft: () => (
                        
                        <View style={styles.headerLogoContainer}>
                            <Image 
                                source={CustomLogo} // <-- Use the imported image
                                style={styles.headerLogoImage} // <-- Define size/style
                                resizeMode="contain"
                            />
                            <Text style={{
                                    marginLeft:46,
                                    marginTop:-22,
                                    fontWeight:800,
                                    color:SURFACE_WHITE, 
                                    fontSize:16,
                                    fontFamily: 'Montserrat, sans-serif',
                                    }}>P2P LENDHUB</Text>
                        </View>
                    ),
                }}
            />
            <Tabs.Screen
                name="apply"
                options={{
                    title: 'Apply for Loan',
                    headerTitle: 'New Loan Application',
                    tabBarIcon: ({ color }) => <Ionicons size={26} name="document-text-outline" color={color} />,
                }}
            />
            <Tabs.Screen
                name="portfolio"
                options={{
                    title: 'My Loans',
                    headerTitle: 'My Active Loans',
                    tabBarIcon: ({ color }) => <Ionicons size={26} name="wallet-outline" color={color} />,
                }}
            />
            <Tabs.Screen
                name="activity"
                options={{
                    title: 'Activity',
                    headerTitle: 'Activity & Notifications',
                    tabBarIcon: ({ color }) => <Ionicons size={26} name="notifications-outline" color={color} />,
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