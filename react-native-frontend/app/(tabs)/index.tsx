// File: app/(tabs)/index.tsx

import { Redirect } from 'expo-router';
import { useAuth } from '../../hooks/useAuth';
import { SafeAreaView } from 'react-native-safe-area-context';
import React from 'react';

/**
 * This component acts as the default entry point for the (tabs) group.
 * Its sole purpose is to redirect the authenticated user to their role-specific
 * tab group (/lender or /borrower).
 * * NOTE: The KYC status check has been moved to the root 'index.tsx' file 
 * to block access to the entire (tabs) group until KYC is accepted.
 */
export default function TabGroupRedirectScreen() {
  const { user } = useAuth();
  
  // If user is null here, something is wrong with the auth flow, 
  // but for safety, we'll check. If the root index.tsx worked, 'user' should be defined.
  if (!user) {
    // Should never happen if the main index.tsx worked, but good practice to handle.
    return <Redirect href="/(auth)/" />; 
  }
  const rawKycStatus = user.kyc_status;
  const kycStatus = rawKycStatus ? String(rawKycStatus).trim().toLowerCase() : 'unfilled';

  // 🔑 THE LOG YOU WERE LOOKING FOR 🔑
  console.log('Root IndexRedirector: Final Processed KYC Status:', kycStatus); 

  // --- Strict Conditional Branching ---

  // 3a. If status is 'unfilled', send ONLY to the Form.
  if (kycStatus === 'unfilled') {
    console.log('Redirecting to: KYC Form (/(tabs)/kyc)C', kycStatus);
    // This resolves to app/(tabs)/kyc/index.tsx (the form itself)
    return <Redirect href="/kyc" />;
  }
  
  // 3b. If status is NOT 'accepted' AND NOT 'unfilled', send to the Status Page.
  // This covers 'pending', 'rejected', etc.
  else if (kycStatus !== 'verified') {
    console.log('Redirecting to: Verification Status Page (/(tabs)/kyc/verification-status)');
    return <Redirect href="/kyc/verification-status" />;
  }
  
  // Determine the correct path based on user role (case-insensitive check)
  // This redirect is only hit if the root index.tsx determined KYC status is 'accepted'.
  const profileType = user.profile_type?.toLowerCase();

  const rolePath = profileType === 'borrower' 
    ? '/borrower' // Path relative to the (tabs) directory
    : '/lender';  // Path relative to the (tabs) directory
    
  // Redirect the user immediately to the correct sub-directory layout
  // We use SafeAreaView as a container for the Redirect component.
  return <SafeAreaView><Redirect href={rolePath} /></SafeAreaView>;
}

// Ensure this entry screen does not display a tab bar.
TabGroupRedirectScreen.options = {
  tabBarStyle: { display: 'none' },
  headerShown: false, // Ensure no header shows up either
};