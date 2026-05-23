// File: app/(tabs)/support.tsx

import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking, Alert, StatusBar, SafeAreaView, Image } from 'react-native';
import { Feather, Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAuth } from '../../../hooks/useAuth'; 

// --- IMPORT THE NEW MODALS (Keep these) ---
// Adjust the path based on where you placed these components
import ChangePasswordModal from '../../../components/ChangePasswordModal';
import UpdateProfileModal from '../../../components/UpdateProfileModal';
import TermsAndConditionsModal from '../../../components/TermsAndConditionsModal';
import FAQHelpCenterModal from '../../../components/FAQHelpCenterModal';


// --- PREMIUM ELEGANT THEME CONSTANTS ---
const THEME_PRIMARY = '#1E3A8A';        // Deep Navy Blue (Primary Brand Accent)
const ACCENT_GREEN = '#4CAF50';         // Success/Verified
const ACCENT_DANGER = '#D32F2F';        // Red for Logout
const TEXT_HEADER = '#1F2937';          // Dark Grey for Titles (High Contrast)
const TEXT_BODY = '#4B5563';            // Medium Grey for Labels/Body
const TEXT_MUTED = '#9CA3AF';           // Light Muted Grey
const BACKGROUND_LIGHT = '#F9FAFB';     // Very Light Background
const SURFACE_WHITE = '#FFFFFF';        // Pure White Surfaces
const BORDER_LIGHT = '#E5E7EB';         // Light Border
const SHADOW_COLOR = 'rgba(0, 0, 0, 0.3)'; // Subtle shadow color

// --- Custom Components ---

interface SettingsItemProps {
    icon: keyof typeof Ionicons.glyphMap | keyof typeof Feather.glyphMap; 
    label: string; 
    action: () => void; 
    isLogout?: boolean;
}

const SettingsItem: React.FC<SettingsItemProps> = ({ icon, label, action, isLogout = false }) => {
    // Determine icon set based on the label, defaulting to Ionicons for consistency
    const IconComponent = icon in Ionicons.glyphMap ? Ionicons : Feather;
    
    return (
        <TouchableOpacity 
            style={[styles.itemContainer, isLogout && { borderBottomWidth: 0 }]} 
            onPress={action}
        >
            <View style={[styles.iconCircle, isLogout && { backgroundColor: ACCENT_DANGER + '15' }]}>
                <IconComponent name={icon as any} size={20} color={isLogout ? ACCENT_DANGER : THEME_PRIMARY} />
            </View>
            <Text style={[styles.itemLabel, isLogout && { color: ACCENT_DANGER }]}>{label}</Text>
            {!isLogout && (
                <Feather name="chevron-right" size={20} color={TEXT_MUTED} />
            )}
        </TouchableOpacity>
    );
};

// --- MAIN SCREEN COMPONENT ---
export default function SupportScreen() {
    const { signOut } = useAuth();
    const {user, isLoading}=useAuth();
    // --- MODAL STATE MANAGEMENT ---
    const [isProfileModalVisible, setProfileModalVisible] = useState(false);
    const [isPasswordModalVisible, setPasswordModalVisible] = useState(false);
    const [isTermsModalVisible, setTermsModalVisible] = useState(false);
    const [isFAQModalVisible, setFAQModalVisible] = useState(false);

    const handleLogout = () => {
        Alert.alert(
            "Confirm Logout",
            "Are you sure you want to sign out?",
            [
                { text: "Cancel", style: "cancel" },
                { text: "Sign Out", style: "destructive", onPress: () => signOut() }
            ]
        );
    };

    const handleContactSupport = () => {
        const supportEmail = 'albertmkwanda@gmail.com';
        Linking.openURL(`mailto:${supportEmail}`);
    };

    return (
        <SafeAreaView style={styles.safeArea}>
            <StatusBar barStyle="dark-content" backgroundColor={BACKGROUND_LIGHT} />
           

            <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
                
                {/* --- 1. PROFILE CARD (RESTORED) --- */}
                <View style={styles.profileCard}>
                    <View style={styles.avatarContainer}>
                        <Ionicons name="person-circle-outline" size={60} color={THEME_PRIMARY} />
                    </View>
                    <View style={styles.profileInfo}>
                        <Text style={styles.profileName}>{user.name}</Text>
                        <View style={styles.statusRow}>
                            <Feather name="check-circle" size={14} color={ACCENT_GREEN} />
                            <Text style={styles.profileStatus}>Verified Lender</Text>
                        </View>
                    </View>
                </View>

                {/* --- 2. ACCOUNT SETTINGS SECTION --- */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Account</Text>
                    <View style={styles.sectionContent}>
                        <SettingsItem 
                            icon="person-outline" 
                            label="Update Profile" 
                            action={() => setProfileModalVisible(true)} 
                        />
                        <SettingsItem 
                            icon="lock-closed-outline" 
                            label="Change Password" 
                            action={() => setPasswordModalVisible(true)} 
                        />
                    </View>
                </View>

                {/* --- 3. LEGAL & SUPPORT SECTION --- */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Help & Legal</Text>
                    <View style={styles.sectionContent}>
                        <SettingsItem 
                            icon="help-circle-outline" 
                            label="FAQ / Help Center" 
                            action={() => setFAQModalVisible(true)} 
                        />
                        <SettingsItem 
                            icon="document-text-outline" 
                            label="Terms & Conditions" 
                            action={() => setTermsModalVisible(true)} 
                        />
                        <SettingsItem 
                            icon="mail-outline" 
                            label="Contact Support" 
                            action={handleContactSupport} 
                        />
                    </View>
                </View>

                {/* --- 4. LOGOUT SECTION --- */}
                <View style={styles.section}>
                    <View style={styles.sectionContent}>
                        <SettingsItem 
                            icon="log-out-outline" 
                            label="Sign Out" 
                            action={handleLogout} 
                            isLogout={true} 
                        />
                    </View>
                </View>

                <View style={styles.versionContainer}>
                    <Text style={styles.versionText}>P2P LendHub v1.0 | Built for Malawian MSMEs</Text>
                </View>
            </ScrollView>
            
            {/* --- MODALS (Rendered outside ScrollView) --- */}
            <UpdateProfileModal 
                isVisible={isProfileModalVisible} 
                onClose={() => setProfileModalVisible(false)} 
            />
            <ChangePasswordModal 
                isVisible={isPasswordModalVisible} 
                onClose={() => setPasswordModalVisible(false)} 
            />
            <TermsAndConditionsModal 
                isVisible={isTermsModalVisible} 
                onClose={() => setTermsModalVisible(false)} 
            />
            <FAQHelpCenterModal 
                isVisible={isFAQModalVisible} 
                onClose={() => setFAQModalVisible(false)} 
            />
            
        </SafeAreaView>
    );
}

// --- STYLES ---
const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: BACKGROUND_LIGHT,
    },
    titleHeader: {
        paddingHorizontal: 20,
        paddingVertical: 15,
        backgroundColor: SURFACE_WHITE,
        borderBottomWidth: 1,
        borderBottomColor: BORDER_LIGHT,
    },
    titleText: {
        fontSize: 24,
        fontWeight: '900',
        color: THEME_PRIMARY,
    },
    container: {
        paddingTop: 15,
        paddingHorizontal: 20,
        paddingBottom: 40,
    },
    
    // --- PROFILE CARD STYLES (RESTORED) ---
    profileCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: SURFACE_WHITE,
        borderRadius: 15, 
        padding: 20,
        marginBottom: 30,
        shadowColor: SHADOW_COLOR,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 5,
    },
    avatarContainer: {
        width: 70,
        height: 70,
        borderRadius: 35,
        backgroundColor: BACKGROUND_LIGHT,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 15,
        overflow: 'hidden',
    },
    profileInfo: {
        flex: 1,
    },
    profileName: {
        fontSize: 19,
        fontWeight: '800',
        color: TEXT_HEADER,
        marginBottom: 2,
    },
    statusRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    profileStatus: {
        fontSize: 14,
        color: ACCENT_GREEN,
        marginLeft: 5,
        fontWeight: '600',
    },
    
    // Section Styling
    section: {
        marginBottom: 25,
    },
    sectionTitle: {
        fontSize: 15,
        fontWeight: '700',
        color: TEXT_MUTED, 
        marginBottom: 10,
        marginLeft: 5,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    sectionContent: {
        backgroundColor: SURFACE_WHITE,
        borderRadius: 15, 
        overflow: 'hidden',
        shadowColor: SHADOW_COLOR,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 2,
    },
    // Item Styling
    itemContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 16, 
        paddingHorizontal: 18,
        backgroundColor: SURFACE_WHITE,
        borderBottomWidth: 1,
        borderBottomColor: BORDER_LIGHT,
    },
    iconCircle: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: THEME_PRIMARY + '15', 
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 15,
    },
    itemLabel: {
        flex: 1,
        fontSize: 16,
        fontWeight: '600',
        color: TEXT_HEADER,
    },
    versionContainer: {
        alignItems: 'center',
        paddingVertical: 30,
    },
    versionText: {
        fontSize: 12,
        color: TEXT_MUTED,
    }
});