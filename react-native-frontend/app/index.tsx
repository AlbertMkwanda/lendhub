import { Redirect } from 'expo-router';
import { useAuth} from '../hooks/useAuth';
import { ActivityIndicator, View } from 'react-native';
import React, { useState, useEffect } from 'react';

// This file handles the initial redirect based on authentication and KYC state.
const IndexRedirector = () => {
  const { user, isLoading } = useAuth();
  // Timer to ensure the loading screen displays for at least 2 seconds (for logging/UX)
 
  
  // 1. Loading State: Must wait for auth state to fully resolve.
  if (isLoading || user === undefined) {
    return (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff' }}>
            <ActivityIndicator size="large" color="#1E3A8A" />
        </View>
    );
  }
  
  // 2. Authentication Check: If user is explicitly null after loading, redirect to login.
  if (user === null) {
    return <Redirect href="/(auth)/" />;
  }

  // --- KYC Status Check for Authenticated User ---
  
  // Safely get and normalize the status string. Default to 'unfilled' if null/undefined.
  const rawKycStatus = user.kyc_status;
  const kycStatus = rawKycStatus ? String(rawKycStatus).trim().toLowerCase() : 'unfilled';

  // 🔑 THE LOG YOU WERE LOOKING FOR 🔑
  console.log('Root IndexRedirector: Final Processed KYC Status:', kycStatus); 

  // --- Strict Conditional Branching ---

  // 3a. If status is 'unfilled', send ONLY to the Form.
  if (kycStatus === 'unfilled') {
    console.log('Redirecting to: KYC Form (/(tabs)/kyc)C', kycStatus);
    // This resolves to app/(tabs)/kyc/index.tsx (the form itself)
    return <Redirect href="/(tabs)/kyc" />;
  }
  
  // 3b. If status is NOT 'accepted' AND NOT 'unfilled', send to the Status Page.
  // This covers 'pending', 'rejected', etc.
  else if (kycStatus !== 'verified') {
    console.log('Redirecting to: Verification Status Page (/(tabs)/kyc/verification-status)');
    return <Redirect href="/(tabs)/kyc/verification-status" />;
  }

  // 3c. Otherwise, status must be 'accepted'. Redirect to the main application based on role.
  const roleLayout = user.profile_type?.toLowerCase() === 'borrower' 
    ? '/(tabs)/borrower' 
    : '/(tabs)/lender';
    
  console.log('Redirecting to: Role Dashboard (' + roleLayout + ')');
  return <Redirect href={roleLayout} />;
};

export default IndexRedirector;