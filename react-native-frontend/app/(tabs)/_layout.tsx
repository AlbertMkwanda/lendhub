// File: app/(tabs)/_layout.tsx (The main one)

import { Redirect, Slot } from 'expo-router'; 
import { useAuth } from '../../hooks/useAuth'; 

export default function TabRedirectLayout() {
    const auth = useAuth();
    const user = auth?.user ?? null; 

    if (!user) {
        // Redirect unauthenticated users away from this group
        return <Redirect href="/login" />;
    }
    
    // 🔑 CORE CHANGE: We don't render Tabs here, just the content (Slot)
    // The inner layouts (/lender and /borrower) will provide the Tabs component.
    return <Slot />;
}

// You need to ensure the options for this file (if it's a stack layout) 
// or the parent layout explicitly hides the bottom bar for this group. 
// A safer place to set this is on the index file, or you can use a stack navigator 
// without a header/footer on this level.