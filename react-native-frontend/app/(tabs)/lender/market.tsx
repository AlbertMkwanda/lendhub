// File: app/(tabs)/market.tsx (Updated, Upgraded, and Refactored)

import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, ActivityIndicator, RefreshControl, Alert, Dimensions, Platform } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { fetchOpenLoans } from '../../../services/api';


// --- PREMIUM ELEGANT THEME CONSTANTS (Matching support.tsx) ---
const CURRENCY_SYMBOL = 'MK';
const THEME_PRIMARY = '#1E3A8A';        // Deep Navy Blue (Primary Brand Accent)
const ACCENT_GREEN = '#4CAF50';         // Success (Used for Risk A)
const ACCENT_AMBER = '#FFC107';         // Warning (Used for Risk B)
const ACCENT_RED = '#F44336';           // Error/Default (Used for Risk C/D)
const TEXT_HEADER = '#1F2937';          // Dark Grey for Titles (High Contrast)
const TEXT_BODY = '#4B5563';            // Medium Grey for Subtitles/Body
const TEXT_MUTED = '#9CA3AF';           // Light Muted Grey (For section titles)
const BACKGROUND_LIGHT = '#F9FAFB';     // Screen Background
const SURFACE_WHITE = '#FFFFFF';        // Card Background
const BORDER_LIGHT = '#E5E7EB';         // Light Border/Separator
const SHADOW_COLOR = 'rgba(0, 0, 0, 0.3)'; // Subtle shadow color

// Risk Colors
const RISK_A = ACCENT_GREEN; 
const RISK_B = ACCENT_AMBER; 
const RISK_C = ACCENT_RED; 

// --- TypeScript/JSDoc Type Definitions (Unchanged) ---

interface LoanOpportunity {
    id: string; // The loan ID
    borrower_id: number;
    amount_requested: number;
    amount_funded: number; // For progress calculation
    annual_percentage_rate: number;
    term_months: number;
    risk_rating: string;
    purpose: string; // Used as the 'title'
    status: string;
}

// --- UTILITY FUNCTION (Unchanged) ---
const formatCurrency = (amount: number | string, shorten: boolean = false): string => {
    const numericAmount = typeof amount === 'string' ? parseFloat(amount) : amount;
    if (isNaN(numericAmount) || numericAmount < 0) return `${CURRENCY_SYMBOL} 0`;

    if (shorten && numericAmount >= 1000000) {
        const millions = numericAmount / 1000000;
        const formatted = millions.toFixed(millions < 10 ? 1 : 0); 
        return `${CURRENCY_SYMBOL} ${formatted}M`;
    }
    
    if (shorten && numericAmount >= 1000) {
        const thousands = numericAmount / 1000;
        const formatted = thousands.toFixed(thousands < 10 ? 1 : 0);
        return `${CURRENCY_SYMBOL} ${formatted}K`;
    }

    const formatted = numericAmount.toLocaleString('en-MW', {
        minimumFractionDigits: 0, 
        maximumFractionDigits: 0,
    });
    return `${CURRENCY_SYMBOL} ${formatted}`;
};


// --- Custom Components (Refactored for Grouping/Separation) ---

// Component for separating items within a grouped card
const ItemSeparator: React.FC<{ leftMargin?: number }> = ({ leftMargin = 18 }) => (
    <View style={[styles.itemSeparator, { marginLeft: leftMargin }]} />
);

// Wrapper for an entire section of list items (matches support.tsx's sectionContent)
const SectionWrapper: React.FC<{ children: React.ReactNode; style?: object }> = ({ children, style }) => (
    <View style={[styles.sectionContent, style]}>
        {children}
    </View>
);

const FilterButton = ({ label, active, onPress }: { label: string, active: boolean, onPress: () => void }) => (
    <TouchableOpacity 
      style={[styles.filterButton, active ? styles.filterButtonActive : styles.filterButtonInactive]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <Text style={active ? styles.filterTextActive : styles.filterTextInactive}>{label}</Text>
    </TouchableOpacity>
);

const LoanOpportunityCard = ({ opportunity }: { opportunity: LoanOpportunity }) => {
    const title = opportunity.purpose;
    const amount = opportunity.amount_requested;
    const rate = opportunity.annual_percentage_rate;
    const term = opportunity.term_months;
    const risk = opportunity.risk_rating;
    
    const progress = (opportunity.amount_requested > 0) 
        ? opportunity.amount_funded / opportunity.amount_requested 
        : 0;

    const progressText = `${(progress * 100).toFixed(0)}% Funded`;
    const progressBarWidth = `${progress * 100}%`;
    
    let riskColor = RISK_C;
    if (risk.startsWith('A')) riskColor = RISK_A;
    else if (risk.startsWith('B')) riskColor = RISK_B;

    const amountRemaining = amount - opportunity.amount_funded;
    const displayAmount = formatCurrency(amountRemaining, true); 

    const handlePress = () => {
        router.push(`/loan/${opportunity.id}`);
    };

    return (
        <TouchableOpacity 
          style={styles.loanOpportunityItem} // Item style includes side padding
          onPress={handlePress} 
          activeOpacity={0.7}
        >
          {/* 🔑 Side Color Bar Implementation */}
          <View style={[styles.loanColorBar, { backgroundColor: riskColor }]} /> 

          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>{title}</Text>
            {/* Using subtle background color for badge */}
            <Text style={[styles.riskBadge, { backgroundColor: riskColor + '15', color: riskColor }]}>
                {risk}
            </Text>
          </View>
          
          <View style={styles.cardDetails}>
            <View style={styles.detailItem}>
              <Text style={[styles.detailValue, {color: THEME_PRIMARY}]}>{displayAmount}</Text>
              <Text style={styles.detailLabel}>Needed</Text>
            </View>
            <View style={styles.detailItem}>
              <Text style={[styles.detailValue, {color: THEME_PRIMARY}]}>{rate.toFixed(1)}%</Text>
              <Text style={styles.detailLabel}>Target APR</Text>
            </View>
            <View style={styles.detailItem}>
              <Text style={[styles.detailValue, {color: THEME_PRIMARY}]}>{term} Mo</Text>
              <Text style={styles.detailLabel}>Term</Text>
            </View>
          </View>

          <View style={styles.progressBarContainer}>
            {/* Use THEME_PRIMARY for progress bar */}
            <View style={[styles.progressBar, { width: progressBarWidth, backgroundColor: THEME_PRIMARY }]} />
          </View>
          <Text style={styles.progressText}>{progressText}</Text>
        </TouchableOpacity>
    );
};

// --- Main Screen Component ---

export default function MarketScreen() {
    // State for typing (local, does not trigger API fetch)
    const [searchText, setSearchText] = useState(''); 
    // State for submitted search (triggers API fetch)
    const [submittedQuery, setSubmittedQuery] = useState('');
    
    // State to hold ALL opportunities fetched from the API (the master list for the current page/search)
    const [allOpportunities, setAllOpportunities] = useState<LoanOpportunity[]>([]);
    // State for the currently visible, filtered list
    const [displayedOpportunities, setDisplayedOpportunities] = useState<LoanOpportunity[]>([]);
    
    // activeFilter stores the string representation (e.g., 'A,A+', 'B', '' for All)
    const [activeFilter, setActiveFilter] = useState('');
    
    // 🔑 Refined Loading State Logic
    const [isLoading, setIsLoading] = useState(true); // Only for initial load when empty
    const [isRefreshing, setIsRefreshing] = useState(false); // For all network activity

    // Pagination State
    const [currentPage, setCurrentPage] = useState(1);
    const [lastPage, setLastPage] = useState(1);

    /**
     * Helper to perform client-side filtering on the master list.
     */
    const filterOpportunities = useCallback((
        data: LoanOpportunity[], 
        filterKey: string
    ) => {
        if (!filterKey || filterKey === '') {
            setDisplayedOpportunities(data);
            return;
        }

        const allowedRisks = filterKey.split(',');
        
        const filtered = data.filter(op => {
            return allowedRisks.some(riskPrefix => op.risk_rating.startsWith(riskPrefix));
        });

        setDisplayedOpportunities(filtered);
    }, []); 

    /**
     * CORE FETCHER: Fetches loans from the API (network call).
     */
    const loadOpportunities = useCallback(async (
        pageToLoad: number, 
        search: string, 
        currentFilter: string, 
        isPullToRefresh: boolean = false
    ) => {
        // --- START REFINED LOADING STATE MANAGEMENT ---
        const isInitialEmptyLoad = allOpportunities.length === 0;

        // If it's a full page load (page 1) AND we have no data, show full screen spinner
        if (pageToLoad === 1 && isInitialEmptyLoad && !isPullToRefresh) {
             setIsLoading(true);
        }
        
        // Show the small refresh indicator for any network activity
        setIsRefreshing(true); 
        // --- END REFINED LOADING STATE MANAGEMENT ---

        const filterParam = ''; // Client-side filtering is used
        
        try {
            const response = await fetchOpenLoans(pageToLoad, search, filterParam); 
            
            const loanArray = response.data && Array.isArray(response.data) 
                ? response.data 
                : (response.data?.data && Array.isArray(response.data.data) 
                    ? response.data.data 
                    : []
                  );
            
            // 1. Update the master list (allOpportunities)
            const newMasterList = pageToLoad === 1 
                ? loanArray 
                : [...allOpportunities, ...loanArray];
            
            setAllOpportunities(newMasterList); 
            
            // 2. Filter the new master list and set the displayed list
            filterOpportunities(newMasterList, currentFilter); 
                  console.log(response.meta)
            if (response.meta) {
                setCurrentPage(response.meta.current_page);
                setLastPage(response.meta.last_page);
            } else {
                setCurrentPage(1);
                setLastPage(1);
            }
        } catch (error) {
            console.error("Failed to fetch open loans:", error);
            Alert.alert("Error", "Could not load lending opportunities. Please check your network.");
            if (pageToLoad === 1) {
                setAllOpportunities([]);
                setDisplayedOpportunities([]);
            }
            setCurrentPage(1);
            setLastPage(1);
        } finally {
            // Crucial: always turn off both indicators when the network call resolves
            setIsLoading(false); 
            setIsRefreshing(false);
        }
    }, [filterOpportunities, allOpportunities.length, submittedQuery]); // Cleaned up dependency array

    // 1. Guaranteed load on screen open/focus
    useFocusEffect(
        useCallback(() => {
            // Load using the currently set criteria
            loadOpportunities(1, submittedQuery, activeFilter);
            return () => {};
        }, [submittedQuery, activeFilter]) 
    );

    // --- Filter and Search Handlers (Explicit Triggers) ---

    /**
     * Handles the explicit search submission from the user.
     * Triggers a full API reload.
     */
    const handleSearchSubmit = () => {
        const newSearchText = searchText.trim();
        setSubmittedQuery(newSearchText);
        // Load page 1 with new search and current filter
        loadOpportunities(1, newSearchText, activeFilter);
        setCurrentPage(1); 
    };

    /**
     * Handles filter button clicks. This is now CLIENT-SIDE.
     */
    const handleFilterChange = (filterValue: string) => {
        setActiveFilter(filterValue); 
        // Apply the filter instantly to the already loaded master list
        filterOpportunities(allOpportunities, filterValue);
    };

    // --- Pagination Handlers ---
    const goToNextPage = () => {
        if (currentPage < lastPage) {
            loadOpportunities(currentPage + 1, submittedQuery, activeFilter);
        }
    };
    
    // --- Render Logic ---

    // 🔑 Full-Screen Loading Check (Only runs if list is empty AND loading is true)
    if (isLoading && allOpportunities.length === 0) {
        return (
            <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={THEME_PRIMARY} /> 
                <Text style={styles.emptyText}>Loading opportunities...</Text>
            </View>
        );
    }

    return (
        <View style={styles.fullScreen}>
          {/* Header (Flat and Padded) */}
          
            <View style={styles.searchContainerTwo}>
                {/* Search Bar (Updated style) */}
                <View style={styles.searchContainer}>
                    <Feather name="search" size={20} color={TEXT_MUTED} style={styles.searchIcon} />
                    <TextInput
                        style={styles.searchInput}
                        placeholder="Search by loan type or amount"
                        placeholderTextColor={TEXT_MUTED}
                        value={searchText} 
                        onChangeText={setSearchText} 
                        onSubmitEditing={handleSearchSubmit} 
                        returnKeyType="search"
                    />
                    {/* Explicit Search Button */}
                    <TouchableOpacity onPress={handleSearchSubmit} style={{paddingLeft: 10}}>
                        <Ionicons name="search" size={24} color={THEME_PRIMARY} />
                    </TouchableOpacity>
                </View>
                {/* Filters */}
                <View style={styles.filterContainer}>
                    <FilterButton label="All" active={activeFilter === ''} onPress={() => handleFilterChange('')} />
                    <FilterButton label="A/A+" active={activeFilter === 'A,A+'} onPress={() => handleFilterChange('A,A+')} /> 
                    <FilterButton label="B" active={activeFilter === 'B'} onPress={() => handleFilterChange('B')} />
                    <FilterButton label="C/D" active={activeFilter === 'C,D'} onPress={() => handleFilterChange('C,D')} />
                </View>

                {/* Section Title (Matching support.tsx style) */}
                <Text style={styles.sectionHeaderTitle}>Available Loans to Fund ({displayedOpportunities.length})</Text>
            </View>
          <ScrollView 
            contentContainerStyle={styles.container}
            refreshControl={
                // We use isRefreshing here as the visual indicator
                <RefreshControl 
                    refreshing={isRefreshing} 
                    onRefresh={() => loadOpportunities(1, submittedQuery, activeFilter, true)} 
                    tintColor={THEME_PRIMARY} 
                />
            }
          >
            {/* Opportunity List Section (Grouped Card) */}
            
            {displayedOpportunities.length > 0 ? (
                <SectionWrapper>
                    {displayedOpportunities.map((op, index) => (
                        <View key={op.id}>
                            <LoanOpportunityCard opportunity={op} />
                            {/* Separated by lines as requested */}
                            {index < displayedOpportunities.length - 1 && <ItemSeparator leftMargin={25} />} 
                        </View>
                    ))}
                </SectionWrapper>
            ) : isRefreshing ? (
                 <View style={styles.loadingSection}>
                    <ActivityIndicator size="small" color={THEME_PRIMARY} />
                    <Text style={styles.emptyText}>Searching for results...</Text>
                </View>
            ) : (
                <Text style={styles.emptyText}>
                    {submittedQuery || activeFilter !== '' || allOpportunities.length === 0
                        ? `No loans found matching your criteria or filter.` 
                        : 'No lending opportunities are currently available.'}
                </Text>
            )}

            {/* Pagination Controls */}
            {lastPage > 1 && !isRefreshing && displayedOpportunities.length > 0 && (
                <View style={styles.paginationContainer}>
                    <Text style={styles.pageText}>Page {currentPage} of {lastPage}</Text>

                    <TouchableOpacity 
                        onPress={goToNextPage} 
                        disabled={currentPage === lastPage}
                        style={[styles.pageButton, currentPage === lastPage && styles.pageButtonDisabled]}
                    >
                        <Text style={[styles.pageButtonText, currentPage === lastPage && styles.pageButtonTextDisabled]}>Load Next Page</Text>
                    </TouchableOpacity>
                </View>
            )}

          </ScrollView>
        </View>
    );
}

// --- ELEGANT & STYLISH UI STYLES ---

const styles = StyleSheet.create({
    fullScreen: {
        flex: 1,
        backgroundColor:BACKGROUND_LIGHT, // F9FAFB
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: BACKGROUND_LIGHT,
    },
    loadingSection: {
        height: 150,
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 20,
    },
    // --- Header Style (Matching support.tsx) ---
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 25, // Wide padding
        paddingTop: 55, // Increased Top Padding
        paddingBottom: 20, // Increased Bottom Padding for good separation
        backgroundColor: THEME_PRIMARY, // Deep Navy Blue
    },
    headerTitle: {
        fontSize: 24,
        fontWeight: '800',
        color: SURFACE_WHITE,
    },
    container: {
        paddingHorizontal: 20,
        paddingVertical: 15,
        paddingBottom: 30,
        backgroundColor:BACKGROUND_LIGHT,
    },
    searchContainerTwo: {
        paddingHorizontal: 20,
        paddingVertical: 15,
        paddingBottom: 5,
        borderBottomWidth:0.5,
        borderBlockColor:TEXT_MUTED,
        backgroundColor:BACKGROUND_LIGHT,
    },
    // Search Bar (Elevated Card Style)
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: SURFACE_WHITE,
        borderRadius: 15,
        paddingHorizontal: 15,
        marginBottom: 25,
        borderWidth: 1,
        borderColor: BORDER_LIGHT,
        shadowColor: SHADOW_COLOR, // Subtle shadow
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.8,
        shadowRadius: 4,
        elevation: 2,
    },
    searchIcon: {
        marginRight: 10,
    },
    searchInput: {
        flex: 1,
        height: 45,
        fontSize: 16,
        color: TEXT_HEADER,
    },
    filterContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 20,
        marginHorizontal: 5, // Small margin to prevent edge sticking
    },
    filterButton: {
        paddingVertical: 8,
        paddingHorizontal: 15,
        borderRadius: 20,
        borderWidth: 1,
    },
    filterButtonActive: {
        backgroundColor: THEME_PRIMARY, 
        borderColor: THEME_PRIMARY,
    },
    filterButtonInactive: {
        backgroundColor: SURFACE_WHITE,
        borderColor: THEME_PRIMARY, 
    },
    filterTextActive: {
        color: SURFACE_WHITE,
        fontWeight: '600',
    },
    filterTextInactive: {
        color: THEME_PRIMARY, 
        fontWeight: '600',
    },
    // Section Title (Matching support.tsx)
    sectionHeaderTitle: {
        fontSize: 15,
        fontWeight: '700',
        color: TEXT_MUTED, // Muted color
        marginBottom: 10,
        marginLeft: 5,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    // Section Content Wrapper (The Grouped Card)
    sectionContent: {
        backgroundColor: SURFACE_WHITE,
        borderRadius: 15, 
        overflow: 'hidden',
        // Subtle shadow/elevation from support.tsx
        shadowColor: SHADOW_COLOR,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.8,
        shadowRadius: 4,
        elevation: 2,
        marginBottom: 20,
    },
    // Item Separator (The separating line)
    itemSeparator: {
        height: 1,
        backgroundColor: BORDER_LIGHT,
        // marginLeft is set inline in component
        marginRight: 0,
    },
    
    // 🔑 Side Color Bar Style (New)
    loanColorBar: {
        position: 'absolute',
        left: 0,
        top: 0,
        bottom: 0,
        width: 6, // Width of the colored bar
    },

    // Individual Loan Item Style (Modified for side bar and new padding)
    loanOpportunityItem: {
        flexDirection: 'column',
        position: 'relative', // Necessary for absolute positioning of the bar
        paddingVertical: 16, 
        paddingLeft: 25, // Adjusted padding to account for the 6px bar
        paddingRight: 18,
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 10,
    },
    cardTitle: {
        fontSize: 17,
        fontWeight: '700',
        color: TEXT_HEADER, // Dark text
        flex: 1,
        marginRight: 10,
    },
    riskBadge: {
        fontSize: 12,
        fontWeight: 'bold',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 15,
    },
    cardDetails: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 15,
    },
    detailItem: {
        alignItems: 'center',
        flex: 1, 
    },
    detailValue: {
        fontSize: 18,
        fontWeight: 'bold',
        maxWidth: '95%', 
        color: TEXT_HEADER, // Dark text
    },
    detailLabel: {
        fontSize: 12,
        color: TEXT_BODY, // Body text
        marginTop: 3,
    },
    progressBarContainer: {
        height: 6,
        backgroundColor: BORDER_LIGHT,
        borderRadius: 3,
        marginBottom: 5,
        overflow: 'hidden',
    },
    progressBar: {
        height: '100%',
        borderRadius: 3,
    },
    progressText: {
        fontSize: 12,
        color: TEXT_BODY, // Body text
        alignSelf: 'flex-end',
    },
    emptyText: {
        textAlign: 'center',
        marginTop: 50,
        fontSize: 16,
        color: TEXT_MUTED,
    },
    paginationContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 20,
        paddingVertical: 10,
        borderTopWidth: 1,
        borderTopColor: BORDER_LIGHT,
    },
    pageButton: {
        paddingHorizontal: 15,
        paddingVertical: 8,
        backgroundColor: THEME_PRIMARY,
        borderRadius: 8,
    },
    pageButtonDisabled: {
        backgroundColor: BORDER_LIGHT,
    },
    pageButtonText: {
        color: SURFACE_WHITE,
        fontWeight: '600',
    },
    pageButtonTextDisabled: {
        color: TEXT_MUTED,
    },
    pageText: {
        fontSize: 14,
        color: TEXT_HEADER,
        fontWeight: '500',
    }
});