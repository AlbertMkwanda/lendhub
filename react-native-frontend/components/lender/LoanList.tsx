import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons'; 

// --- TYPE DEFINITIONS (Copied from index.tsx for reusability) ---
// Note: In a larger project, these types should live in a central file (e.g., types/index.ts).

interface LoanItem {
    id: number;
    title: string;
    principal_outstanding: string; // e.g., "1,500,000"
    status: 'Current' | 'Late' | 'Default';
    next_payment_date: string;
}

// --- CONSTANTS ---
const PRIMARY_BLUE = '#3F51B5'; 
const ACCENT_RED = '#F44336';
const STATUS_COLORS = {
    Current: '#4CAF50',  // Green
    Late: '#FFC107',     // Amber
    Default: ACCENT_RED, // Red
};

// --- CURRENCY AND UTILITY FUNCTIONS ---

const formatCurrency = (amountString: string): string => {
    // This function assumes the string passed from the parent is "MK <number>" or replaces '$' if the parent passed the raw API string.
    if (amountString.includes('MK')) {
        return amountString;
    }
    // Simple replacement for flexibility
    return amountString.replace('$', 'MK '); 
};


// ==========================================================
// LOAN LIST COMPONENT
// ==========================================================

const LoanList: React.FC<{ loans: LoanItem[] }> = ({ loans }) => {
    
    // Placeholder summary metrics (These would ideally be passed from the parent or fetched separately)
    const summaryMetrics = {
        totalOutstandingPrincipal: '3,850,000',
        activeLoansCount: loans.filter(l => l.status !== 'Default').length,
    };
    
    return (
        <ScrollView contentContainerStyle={styles.container}>
            
            {/* Loan Portfolio Summary */}
            <View style={styles.summaryContainer}>
                <View style={styles.summaryBox}>
                    <Text style={styles.summaryLabel}>Total Outstanding Principal</Text>
                    <Text style={styles.summaryValue}>MK {summaryMetrics.totalOutstandingPrincipal}</Text>
                </View>
                <View style={styles.summaryBox}>
                    <Text style={styles.summaryLabel}>Active Assets</Text>
                    <Text style={styles.summaryValue}>{summaryMetrics.activeLoansCount} Loans</Text>
                </View>
            </View>

            {/* List Header */}
            <Text style={styles.loanListHeader}>Your Active Loan Assets</Text>
            
            {/* List Content */}
            {loans.length === 0 ? (
                <View style={styles.emptyState}>
                    <MaterialIcons name="credit-card-off" size={40} color="#999" />
                    <Text style={styles.noDataText}>You have no active loans in your portfolio.</Text>
                </View>
            ) : (
                loans.map(loan => (
                    // 💡 Note: onPress should navigate to LoanDetailsScreen (e.g., using router.push)
                    <TouchableOpacity key={loan.id} style={styles.loanCard}>
                        <View>
                            <Text style={styles.loanTitle}>{loan.title}</Text>
                            <Text style={styles.loanSubtitle}>Due: {loan.next_payment_date}</Text>
                        </View>
                        <View style={styles.loanStatusContainer}>
                            <Text style={styles.loanPrincipal}>MK {loan.principal_outstanding}</Text>
                            <Text style={[
                                styles.loanStatus, 
                                { 
                                    color: STATUS_COLORS[loan.status], 
                                    backgroundColor: STATUS_COLORS[loan.status] + '15',
                                    borderColor: STATUS_COLORS[loan.status] 
                                }
                            ]}>
                                {loan.status}
                            </Text>
                        </View>
                        <MaterialIcons name="chevron-right" size={24} color="#999" />
                    </TouchableOpacity>
                ))
            )}
        </ScrollView>
    );
};

// ==========================================================
// STYLESHEET
// ==========================================================

const styles = StyleSheet.create({
    container: {
        paddingVertical: 10,
        paddingHorizontal: 5, // Match main container padding minus scrollview padding
    },
    // --- Summary Boxes ---
    summaryContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 15,
        paddingHorizontal: 10,
    },
    summaryBox: {
        width: '48%',
        backgroundColor: '#fff',
        borderRadius: 8,
        padding: 12,
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
    },
    summaryLabel: {
        fontSize: 12,
        color: '#777',
        marginBottom: 3,
    },
    summaryValue: {
        fontSize: 16,
        fontWeight: '700',
        color: PRIMARY_BLUE,
    },
    // --- List Styles ---
    loanListHeader: {
        fontSize: 18,
        fontWeight: '700',
        color: '#333',
        marginTop: 5,
        marginBottom: 10,
        paddingHorizontal: 10,
    },
    loanCard: {
        backgroundColor: '#fff',
        borderRadius: 8,
        padding: 15,
        marginBottom: 8,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
        marginHorizontal: 10,
    },
    loanTitle: {
        fontSize: 15,
        fontWeight: '600',
        color: '#333',
    },
    loanSubtitle: {
        fontSize: 12,
        color: '#777',
        marginTop: 2,
    },
    loanStatusContainer: {
        alignItems: 'flex-end',
        marginRight: 10,
    },
    loanPrincipal: {
        fontSize: 15,
        fontWeight: '700',
        color: '#333',
        marginBottom: 4,
    },
    loanStatus: {
        fontSize: 11,
        fontWeight: '700',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 4,
        borderWidth: 1,
        textTransform: 'uppercase',
    },
    // --- Empty State ---
    emptyState: {
        alignItems: 'center',
        paddingVertical: 40,
        marginHorizontal: 10,
        backgroundColor: '#fff',
        borderRadius: 8,
        marginTop: 10,
        marginBottom: 10,
    },
    noDataText: {
        textAlign: 'center',
        color: '#999',
        marginTop: 10,
        fontSize: 13,
    }
});

export default LoanList;