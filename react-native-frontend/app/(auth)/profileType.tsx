// app/profileType.tsx

import React from 'react';
import { 
    View, Text, StyleSheet, TouchableOpacity, SafeAreaView, StatusBar, ScrollView, Dimensions, Image, ImageBackground, Platform
} from 'react-native'; // <-- Added Platform and useSafeAreaInsets import
import { router } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons'; 
import { useSafeAreaInsets } from 'react-native-safe-area-context'; // <-- ADDED

const { width: screenWidth } = Dimensions.get('window');

// =========================================================
// --- USER REPLACEABLE ASSET PATHS ---
// 
// 1. REPLACE this path with your full-width background image.
const HERO_IMAGE_PATH = require('../../assets/images/hero.png'); 
// 2. REPLACE this path with your logo image.
const LOGO_IMAGE_PATH = require('../../assets/images/logo-icon.png');
// =========================================================


// --- THEME COLOR CONSTANTS (Maintained) ---
const THEME_PRIMARY = '#3F51B5'; 
const THEME_ACCENT = '#FFC107'; 
const BACKGROUND_LIGHT = '#F5F7FA'; 
const SURFACE_WHITE = '#FFFFFF'; 
const TEXT_DARK = '#1C1C3A'; 
const TEXT_MUTED = '#9AA0B0'; 
const BORDER_LIGHT = '#E0E0E0'; 
const ACCENT_GREEN = '#10B981'; 

// --- P2P MESSAGES (Helper Text) ---
const P2P_MESSAGES = [
    {
        icon: 'shield-check-outline',
        title: 'Secure & Transparent',
        body: 'All transactions are monitored, traceable, and secured with standard protocols.',
        color: ACCENT_GREEN, 
    },
    {
        icon: 'chart-line',
        title: 'Direct Returns',
        body: 'Connect directly with local ventures and growth opportunities for attractive returns.',
        color: THEME_PRIMARY,
    },
    {
        icon: 'account-group-outline',
        title: 'Community Focused',
        body: 'Fostering community wealth by formalizing local capital flow.',
        color: THEME_ACCENT,
    },
];

interface MessageCardProps {
    icon: string;
    title: string;
    body: string;
    color: string;
}

const MessageCard: React.FC<MessageCardProps> = ({ icon, title, body, color }) => (
    <View style={styles.messageCard}>
        <MaterialCommunityIcons name={icon as any} size={28} color={color} style={styles.messageIcon} />
        <View style={{ flex: 1 }}>
            <Text style={styles.messageTitle}>{title}</Text>
            <Text style={styles.messageBody}>{body}</Text>
        </View>
    </View>
);


// --- Navigation Footer Component ---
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
                    <Text style={styles.loginFooterButtonText}>Existing User? Log In</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
};


const WelcomeScreen: React.FC = () => {
    
    // --- Navigation Handlers ---
    const goToLogin = () => {
        router.push('login'); 
    };

    const goToRegister = (profileType: 'Borrower' | 'Lender') => {
        router.push({
            pathname: '(auth)/registration',
            params: { profileType: profileType }
        });
    };

    return (
        <SafeAreaView style={styles.safeArea}>
            <StatusBar barStyle="light-content" backgroundColor={THEME_PRIMARY} /> 
            
            <ScrollView 
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
            >
                {/* --- 1. Full-Width Hero Header with Image Background --- */}
                <ImageBackground 
                    source={HERO_IMAGE_PATH} 
                    style={styles.heroHeader}
                    resizeMode="cover" 
                >
                    <View style={styles.overlay}>
                        {/* Actual Logo Image */}
                        <Image
                            source={LOGO_IMAGE_PATH}
                            style={styles.logoImage}
                            resizeMode="contain"
                        />
                        {/* Title Text */}
                        <Text style={styles.heroMainTitle}>Connecting Borrowers & Lenders/Investors. Seemlessly.</Text>
                    </View>
                </ImageBackground>

                {/* --- 2. Main Content Area (Action Card) --- */}
                <View style={styles.mainContent}>
                    
                    <Text style={styles.sectionTitle}>What is your objective?</Text>
                    
                    {/* Action Buttons (Styled professionally) */}
                    <TouchableOpacity 
                        style={[styles.actionButton, styles.investorButton]}
                        onPress={() => goToRegister('Lender')}
                        activeOpacity={0.8}
                    >
                        <View style={styles.buttonTextContainer}>
                             <Feather name="trending-up" size={24} color={SURFACE_WHITE} />
                            <Text style={styles.buttonText}>I WANT TO INVEST CAPITAL</Text>
                        </View>
                        <Feather name="arrow-right" size={20} color={SURFACE_WHITE} />
                    </TouchableOpacity>

                    <TouchableOpacity 
                        style={[styles.actionButton, styles.borrowerButton]}
                        onPress={() => goToRegister('Borrower')}
                        activeOpacity={0.8}
                    >
                         <View style={styles.buttonTextContainer}>
                            <Feather name="credit-card" size={24} color={TEXT_DARK} />
                            <Text style={styles.borrowerButtonText}>I NEED FUNDING</Text>
                         </View>
                        <Feather name="arrow-right" size={20} color={TEXT_DARK} />
                    </TouchableOpacity>

                    {/* Login Link REMOVED from here */}


                    <View style={styles.divider} />
                    
                    {/* Informational Feature Cards */}
                    <Text style={styles.infoSectionTitle}>Why P2P LendHub?</Text>
                    {P2P_MESSAGES.map((msg, index) => (
                        <MessageCard key={index} {...msg} />
                    ))}

                </View>
            </ScrollView>
            
            {/* --- 3. Persistent Navigation Footer --- */}
            <NavigationFooter goToLogin={goToLogin} />

        </SafeAreaView>
    );
};

// --- MODERN STYLES ---
const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: BACKGROUND_LIGHT, 
    },
    scrollContent: {
        flexGrow: 1,
        backgroundColor: BACKGROUND_LIGHT,
    },
    
    // 1. FULL-WIDTH HERO HEADER
    heroHeader: {
        width: screenWidth, 
        height: screenWidth * 0.7, 
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 25,
        borderBottomLeftRadius: 30, 
        borderBottomRightRadius: 30,
        overflow: 'hidden', 
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.3,
        shadowRadius: 15,
        elevation: 10,
    },
    overlay: {
        ...StyleSheet.absoluteFillObject, 
        backgroundColor: 'rgba(0, 0, 0, 0.4)', 
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 40,
        borderBottomLeftRadius: 30, 
        borderBottomRightRadius: 30,
    },
    logoImage: { 
        width: 120, 
        height: 100,
        marginTop: 120,
        marginBottom: -40,
        position: 'relative',
        bottom: 0,
    },
    heroMainTitle: {
        fontSize: 16,
        fontWeight: '400',
        padding: 10,
        color: SURFACE_WHITE,
        textAlign: 'center',
    },

    // 2. MAIN CONTENT AREA
    mainContent: {
        width: '100%',
        paddingHorizontal: 25,
        paddingTop: 30, 
        paddingBottom: 40,
        maxWidth: 500, 
        alignSelf: 'center',
    },
    sectionTitle: {
        fontSize: 22,
        fontWeight: '800',
        color: TEXT_DARK,
        marginBottom: 20,
        textAlign: 'left',
    },

    // ACTION BUTTONS (Clean and professional styling)
    actionButton: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 18,
        borderRadius: 12,
        marginBottom: 15, 
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 6,
        elevation: 3,
    },
    buttonTextContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    investorButton: {
        backgroundColor: THEME_PRIMARY, // Primary: Filled for main action
    },
    borrowerButton: {
        backgroundColor: SURFACE_WHITE, // Secondary: Outlined/White background
        borderWidth: 2,
        borderColor: BORDER_LIGHT,
    },
    buttonText: {
        color: SURFACE_WHITE,
        fontSize: 16,
        fontWeight: '700',
        marginLeft: 15,
    },
    borrowerButtonText: {
        color: TEXT_DARK, 
        fontSize: 16,
        fontWeight: '700',
        marginLeft: 15,
    },
    
    // LOGIN LINK (REMOVED from mainContent)
    
    // DIVIDER
    divider: {
        height: 1,
        backgroundColor: BORDER_LIGHT,
        marginVertical: 25,
    },

    // 3. INFORMATIONAL FEATURE CARDS
    infoSectionTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: TEXT_DARK,
        marginBottom: 15,
    },
    messageCard: {
        flexDirection: 'row',
        backgroundColor: SURFACE_WHITE,
        borderRadius: 10,
        padding: 15,
        marginBottom: 10,
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
        elevation: 1,
        borderLeftWidth: 4, 
        borderLeftColor: BORDER_LIGHT,
    },
    messageIcon: {
        marginRight: 15,
    },
    messageTitle: {
        fontSize: 15,
        fontWeight: '700',
        color: TEXT_DARK,
        marginBottom: 2,
    },
    messageBody: {
        fontSize: 13,
        color: TEXT_MUTED,
    },
    
    // --- Navigation Footer Styles (NEW) ---
    navigationFooterWrapper: {
        width: screenWidth,
        backgroundColor: 'black', // Black background for the wrapper
        borderTopWidth: 1,
        borderTopColor: BORDER_LIGHT, 
        ...Platform.select({
            ios: { shadowColor: '#000', shadowOffset: { width: 0, height: -2 }, shadowOpacity: 0.1, shadowRadius: 4, },
            android: { elevation: 10, },
        }),
    },
    navigationButtonsContainer: {
        width: screenWidth, 
        flexDirection: 'row',
        justifyContent: 'center', // Center the single button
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
        backgroundColor: BACKGROUND_LIGHT, // Muted background for secondary action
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

export default WelcomeScreen;