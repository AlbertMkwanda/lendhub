// components/ChangePasswordModal.tsx

import React, { useState } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, TextInput, ActivityIndicator, ScrollView, Platform } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import axios from 'axios';
// import { changePassword } from '../services/api'; // Assuming path from the component location

// --- THEME CONSTANTS (Shared) ---
const THEME_PRIMARY = '#1E3A8A';
const SURFACE_WHITE = '#FFFFFF';
const TEXT_DARK = '#1C1C3A';
const TEXT_MUTED = '#9AA0B0';
const BACKGROUND_LIGHT = '#F5F7FA';
const BORDER_LIGHT = '#E0E0E0';


interface ChangePasswordModalProps {
    isVisible: boolean;
    onClose: () => void;
}

const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({ isVisible, onClose }) => {
    const insets = useSafeAreaInsets();
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    // Placeholder: Replace with actual validation and API call
    const handleChangePassword = async () => {
        // Basic validation check (omitted full logic for brevity)
        if (newPassword !== confirmPassword || newPassword.length < 8) {
            Toast.show({ type: 'error', text1: 'Validation Error', text2: 'Passwords mismatch or are too short.' });
            return;
        }

        setIsLoading(true);
        try {
            // await changePassword({ current_password: currentPassword, new_password: newPassword });
            
            // --- Simulate API Success ---
            await new Promise(resolve => setTimeout(resolve, 1500)); 

            Toast.show({ type: 'success', text1: 'Success', text2: 'Password updated successfully.' });
            onClose();
            
        } catch (error) {
            Toast.show({ type: 'error', text1: 'Update Failed', text2: axios.isAxiosError(error) ? error.response?.data?.message : 'Network error.' });
        } finally {
            setIsLoading(false);
            setCurrentPassword('');
            setNewPassword('');
            setConfirmPassword('');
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
                        <Text style={styles.headerTitle}>Change Password</Text>
                        <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                            <Feather name="x" size={24} color={TEXT_DARK} />
                        </TouchableOpacity>
                    </View>

                    <ScrollView style={styles.scrollContainer} contentContainerStyle={styles.scrollContent}>
                        <Text style={styles.subtitle}>
                            Update your password to keep your account secure.
                        </Text>
                        
                        {/* Inputs */}
                        <TextInput style={styles.input} placeholder="Current Password" placeholderTextColor={TEXT_MUTED} secureTextEntry value={currentPassword} onChangeText={setCurrentPassword} editable={!isLoading} />
                        <TextInput style={styles.input} placeholder="New Password (min 8 characters)" placeholderTextColor={TEXT_MUTED} secureTextEntry value={newPassword} onChangeText={setNewPassword} editable={!isLoading} />
                        <TextInput style={styles.input} placeholder="Confirm New Password" placeholderTextColor={TEXT_MUTED} secureTextEntry value={confirmPassword} onChangeText={setConfirmPassword} editable={!isLoading} />

                        {/* Button */}
                        <TouchableOpacity
                            style={[styles.button, isLoading && styles.buttonDisabled]}
                            onPress={handleChangePassword}
                            disabled={isLoading}
                        >
                            {isLoading ? (
                                <ActivityIndicator color={SURFACE_WHITE} />
                            ) : (
                                <Text style={styles.buttonText}>UPDATE PASSWORD</Text>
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
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
    },
    modalContent: {
        backgroundColor: SURFACE_WHITE,
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        maxHeight: '80%', // Bottom Sheet Style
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

export default ChangePasswordModal;