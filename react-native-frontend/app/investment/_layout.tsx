// File: app/investment/_layout.tsx

import { Stack } from 'expo-router';

export default function InvestmentLayout() {
  return (
    <Stack 
        screenOptions={{ 
          headerShown: false, // This hides the entire navigation header for all screens in this group
        }}
      >
      {/* 🔑 THE FIX: Explicitly register the dynamic route in the parent Stack */}
      {/* This ensures the router knows exactly what parameters the screen accepts. */}
      <Stack.Screen 
        name="[id]" 
        options={{ 
          title: "Investment Details",
          headerBackTitle: "Portfolio" // Customize back button text
          // You can also dynamically set the title here later
        }} 
      />
    </Stack>
  );
}