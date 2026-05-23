// File: hooks/useAccount.tsx

import React, { createContext, useContext, useState, ReactNode, useEffect } from 'react';
import * as SecureStore from 'expo-secure-store'; // Imported for persistence
import { Platform } from 'react-native'; // Imported for platform-specific storage

// Note: In a production environment, the following storage utility functions 
// would ideally be moved to a shared file (e.g., `utils/storage.ts`) and imported 
// to avoid duplication with `useAuth.tsx`. They are included here for a complete, 
// self-contained example of persistence, consistent with the logic in useAuth.tsx.

export async function saveToStorage(key: string, value: string | null) {
    if (Platform.OS === 'web') {
        try {
            if (value === null) {
                localStorage.removeItem(key);
            } else {
                localStorage.setItem(key, value);
            }
        } catch (e) {
            console.error("LocalStorage save failed:", e);
        }
    } else {
        if (value === null) {
            await SecureStore.deleteItemAsync(key);
        } else {
            await SecureStore.setItemAsync(key, value);
        }
    }
}

export async function getFromStorage(key: string): Promise<string | null> {
    if (Platform.OS === 'web') {
        return localStorage.getItem(key);
    } else {
        return SecureStore.getItemAsync(key);
    }
}

// --- Type Definitions ---
interface AccountContextType {
    availableBalance: number;
    updateBalance: (newBalance: number) => void; 
}

const AccountContext = createContext<AccountContextType | null>(null);

export function useAccount(): AccountContextType {
    const context = useContext(AccountContext);
    if (!context) {
        throw new Error('useAccount must be used within an AccountProvider');
    }
    return context;
}

// --- Provider Component ---
interface AccountProviderProps {
    children: ReactNode;
    initialBalance?: number; 
}

export const AccountProvider: React.FC<AccountProviderProps> = ({ children, initialBalance = 0 }) => {
    const [availableBalance, setAvailableBalance] = useState<number>(initialBalance); 
    const [isLoading, setIsLoading] = useState(true);
    console.log("AccountProvider mounted with initialBalance:", initialBalance);
    // 1. Load balance from persistent storage on startup
    useEffect(() => {
        async function loadBalance() {
            try {
                const storedBalanceStr = await getFromStorage('availableBalance');

                if (storedBalanceStr) {
                    const storedBalance = parseFloat(storedBalanceStr);
                    // Ensure the stored value is a valid number
                    if (!isNaN(storedBalance)) {
                        setAvailableBalance(storedBalance);
                    } else {
                        console.error("Stored balance is not a valid number, clearing storage.");
                        await saveToStorage('availableBalance', null);
                    }
                }
            } catch (e) {
                console.error("Error loading account data:", e);
            } finally {
                setIsLoading(false);
            }
        }
        loadBalance();
    }, []);

    // 2. Update balance and save to persistent storage
    const updateBalance = async (newBalance: number) => {
        console.log("Updating available balance to:", newBalance);
        setAvailableBalance(newBalance);
        // Save the new balance to persistent storage as a string
        await saveToStorage('availableBalance', newBalance.toString());
    };

    const value = {
        availableBalance,
        updateBalance,
        isLoading, // You can expose isLoading if you need to gate app rendering 
                     // until the balance is confirmed
    };

    return (
        <AccountContext.Provider value={value}>
            {children}
        </AccountContext.Provider>
    );
};