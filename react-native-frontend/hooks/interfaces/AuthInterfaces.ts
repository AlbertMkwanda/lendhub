// Define this interface near your useAuth hook or in a central interfaces file.

export interface AuthUser {
    id: number;
    name: string;
    role: 'lender' | 'borrower' | 'admin' | string; // Must include the 'role' field
    profile_type: 'lender' | 'borrower' | 'admin' | string; // Must include the 'profile_type' field
    // Add any other user properties here (e.g., email, isVerified, etc.)
}

export interface AuthContextType {
    user: AuthUser | null; // The full user object or null
    token: string | null;
    isLoading: boolean;
    signIn: (token: string, user: AuthUser) => Promise<void>;
    signOut: () => Promise<void>;
}