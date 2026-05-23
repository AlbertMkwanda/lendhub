import { Stack } from 'expo-router';
import React from 'react';

// The _layout.tsx in Expo Router defines the navigator (Stack, Tabs) for all routes in its directory.

const PaymentsLayout: React.FC = () => {
  return (
    // 1. Keep the <Stack> component to ensure the screen renders.
    // 2. Add screenOptions={{ headerShown: false }} to the Stack to remove the default navigation bar/layout.
    <Stack 
      screenOptions={{ 
        headerShown: false, // This hides the entire navigation header for all screens in this group
      }}
    >
      {/* This screen definition is still necessary to register the 'withdrawal' 
        route within the navigator's context, even though its individual header options 
        are now mostly ignored due to the parent setting.
      */}
      <Stack.Screen
        name="withdrawal"
        // Individual options are now optional but harmless
      />
      {/* Add other screens here if applicable */}
    </Stack>
  );
};

export default PaymentsLayout;