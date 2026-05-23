import React, { createContext, useContext, useState, useEffect } from 'react';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { AuthUser, AuthContextType } from './interfaces/AuthInterfaces';
import { logoutUser } from '../services/api';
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

// Context and Hook Setup
const AuthContext = createContext<AuthContextType | null>(null);

export function useAuth(): AuthContextType {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
}

// Provider Component
export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<AuthUser | null>(null);
    const [token, setToken] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    // Load token and user data on startup
    useEffect(() => {
        async function loadUser() {
            try {
                const storedToken = await getFromStorage('userToken');
                const userJson = await getFromStorage('userData');

                if (storedToken && userJson) {
                    setToken(storedToken);
                    setUser(JSON.parse(userJson));
                }
            } catch (e) {
                console.error("Error loading auth data:", e);
                await saveToStorage('userToken', null);
                await saveToStorage('userData', null);
            } finally {
                setIsLoading(false);
            }
        }
        loadUser();
    }, []);

    // signIn now expects the token AND the user object
    const signIn = async (newToken: string, newUser: AuthUser) => {
        const userJson = JSON.stringify(newUser);
        await saveToStorage('userToken', newToken);
        await saveToStorage('userData', userJson);
        setToken(newToken);
        setUser(newUser);
    };

    const signOut = async () => {
        try { await logoutUser(); } catch (e) { console.error("Server logout failed", e); console.log(e);}
        await saveToStorage('userToken', null);
        await saveToStorage('userData', null);
        setToken(null);
        setUser(null);        
    };

    return (
        <AuthContext.Provider
            value={{
                user,
                token,
                isLoading,
                signIn,
                signOut,
            }}
        >{console.log(user)}
            {children}
        </AuthContext.Provider>
    );
}