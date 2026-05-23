// components/UpdateProfileModal.tsx

import React, { useState } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, TextInput, ActivityIndicator, ScrollView } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import {useAuth} from '../hooks/useAuth';
// --- THEME CONSTANTS (Shared) ---
const THEME_PRIMARY = '#1E3A8A';
const SURFACE_WHITE = '#FFFFFF';
const TEXT_DARK = '#1C1C3A';
const TEXT_MUTED = '#9AA0B0';
const BACKGROUND_LIGHT = '#F5F7FA';
const BORDER_LIGHT = '#E0E0E0';
const SHADOW_COLOR = 'rgba(0, 0, 0, 0.5)';


interface UpdateProfileModalProps {
    isVisible: boolean;
    onClose: () => void;
}

const UpdateProfileModal: React.FC<UpdateProfileModalProps> = ({ isVisible, onClose }) => {
    const insets = useSafeAreaInsets();
    const {user}=useAuth();   
    const [isLoading, setIsLoading] = useState(false);

    const handleUpdateProfile = async () => {
        setIsLoading(true);
        try {
            // --- Placeholder: Replace with actual API call ---
            await new Promise(resolve => setTimeout(resolve, 1500)); 

            Toast.show({ type: 'success', text1: 'Success', text2: 'Profile updated successfully.' });
            onClose();
        } catch (error) {
            Toast.show({ type: 'error', text1: 'Update Failed', text2: 'Could not update profile.' });
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Modal
            animationType="slide"
            transparent={true}
            visible={isVisible}
            onRequestClose={onClose}
        >
            <View style={styles.modalOverlay}>
                <View style={[styles.modalContent, { paddingBottom: insets.bottom }]}>
                    
                    {/* Header */}
                    <View style={styles.header}>
                        <Text style={styles.headerTitle}>Update Profile</Text>
                        <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                            <Feather name="x" size={24} color={TEXT_DARK} />
                        </TouchableOpacity>
                    </View>

                    <ScrollView style={styles.scrollContainer} contentContainerStyle={styles.scrollContent}>
                        <Text style={styles.subtitle}>
                            Review and update your personal details.
                        </Text>
                        
                        {/* Inputs */}
                        <TextInput style={styles.input} placeholder="Full Name" placeholderTextColor={TEXT_MUTED} value={user.name}  editable={!isLoading} />
                        <TextInput style={styles.input} placeholder="Email Address" placeholderTextColor={TEXT_MUTED} value={user.email}  editable={!isLoading} keyboardType="email-address" />
                        <TextInput style={styles.input} placeholder="Phone Number" placeholderTextColor={TEXT_MUTED} value={user.phone} editable={!isLoading} keyboardType="phone-pad" />

                        {/* Button */}
                        <TouchableOpacity
                            style={[styles.button, isLoading && styles.buttonDisabled]}
                            onPress={handleUpdateProfile}
                            disabled={isLoading}
                        >
                            {isLoading ? (
                                <ActivityIndicator color={SURFACE_WHITE} />
                            ) : (
                                <Text style={styles.buttonText}>SAVE PROFILE</Text>
                            )}
                        </TouchableOpacity>
                        <View style={{ height: 20 }} />
                    </ScrollView>
                </View>
            </View>
        </Modal>
    );
};

// --- STYLES ---
const styles = StyleSheet.create({
    modalOverlay: {
        flex: 1,
        justifyContent: 'flex-end',
        backgroundColor: SHADOW_COLOR, // Semi-transparent black overlay
    },
    modalContent: {
        backgroundColor: SURFACE_WHITE,
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        maxHeight: '80%', 
        width: '100%',
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 20,
        borderBottomWidth: 1,
        borderBottomColor: BORDER_LIGHT,
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '800',
        color: THEME_PRIMARY,
    },
    closeButton: {
        padding: 5,
    },
    scrollContainer: {
        paddingHorizontal: 20,
    },
    scrollContent: {
        paddingTop: 10,
    },
    subtitle: {
        fontSize: 14,
        color: TEXT_MUTED,
        marginBottom: 30,
    },
    input: {
        height: 50,
        backgroundColor: BACKGROUND_LIGHT,
        borderRadius: 10,
        paddingHorizontal: 15,
        color: TEXT_DARK,
        fontSize: 16,
        marginBottom: 20,
        borderWidth: 1,
        borderColor: BORDER_LIGHT,
    },
    button: {
        backgroundColor: THEME_PRIMARY,
        paddingVertical: 15,
        borderRadius: 10,
        alignItems: 'center',
        marginTop: 10,
    },
    buttonDisabled: {
        opacity: 0.6,
    },
    buttonText: {
        color: SURFACE_WHITE,
        fontSize: 16,
        fontWeight: '800',
    },
});

export default UpdateProfileModal;