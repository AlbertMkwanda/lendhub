// File: portfolio.tsx (FIXED: Resolved infinite API request loop via useCallback dependency fix)

import React, { useState, useCallback } from 'react';
import { View, Text, ScrollView, StyleSheet, ActivityIndicator, Dimensions, TouchableOpacity,Platform, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { Feather, MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native'; 
import { fetchLenderPortfolio } from '../../../services/api'; 
import { useAuth } from '../../../hooks/useAuth'; 

// --- PREMIUM ELEGANT THEME CONSTANTS (Matching support.tsx) ---
const CURRENCY_SYMBOL = 'MK';
const THEME_PRIMARY = '#1E3A8A';        // Deep Navy Blue (Primary Brand Accent)
const ACCENT_GREEN = '#4CAF50';         // Success (Active, Repaid)
const ACCENT_RED = '#F44336';           // Error/Default (Trouble Status)
const ACCENT_AMBER = '#FFC107';         // Warning/Late
const TEXT_HEADER = '#1F2937';          // Dark Grey for Titles (High Contrast)
const TEXT_BODY = '#4B5563';            // Medium Grey for Subtitles/Body
const TEXT_MUTED = '#9CA3AF';           // Light Muted Grey (For section titles)
const BACKGROUND_LIGHT = '#F9FAFB';     // Screen Background
const SURFACE_WHITE = '#FFFFFF';        // Card Background
const BORDER_LIGHT = '#E5E7EB';         // Light Border/Separator
const SHADOW_COLOR = 'rgba(0, 0, 0, 0.3)'; // Subtle shadow color

const { width } = Dimensions.get('window');
const STATUS_BAR_HEIGHT = Platform.OS === 'ios' ? 44 : 24; 
const HEADER_HEIGHT_FLAT = STATUS_BAR_HEIGHT + 75; // Safe area + 18px padding top/bottom

// --- INTERFACE DEFINITIONS ---
interface Investment {
    id: number;
    title: string;
    status: string; 
    invested_amount: string;
    nextDue: string | null;
}

interface PortfolioSummary {
    total_invested: string;
    total_returns: string;
    defaulted_value: string;
    positive_roi: string;
}

interface PortfolioData {
    summary: PortfolioSummary;
    investments: Investment[];
}

// --- UTILITY FUNCTIONS ---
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

const getStatusColor = (status: string): string => {
    const statusLower = status.toLowerCase();
    if (statusLower.includes('late')) return ACCENT_AMBER;
    if (statusLower.includes('default') || statusLower.includes('trouble')) return ACCENT_RED;
    if (statusLower.includes('active') || statusLower.includes('repaid')) return ACCENT_GREEN;
    return THEME_PRIMARY;
};

const formatROI = (roiString: string): string => {
    const roi = parseFloat(roiString) || 0;
    return `${roi > 0 ? '+' : ''}${roi.toFixed(1)}%`;
};

// --- BASE COMPONENTS (Matching style of updated index.tsx) ---

// Component for separating items within a grouped card
const ItemSeparator: React.FC<{ leftMargin?: number }> = ({ leftMargin = 25 }) => (
    <View style={[styles.itemSeparator, { marginLeft: leftMargin }]} />
);

// Wrapper for an entire section of list items (the grouped card)
const SectionWrapper: React.FC<{ children: React.ReactNode; style?: object }> = ({ children, style }) => (
    <View style={[styles.sectionContent, style]}>
        {children}
    </View>
);

// A simple card for standalone elements (Summary)
const BaseCard: React.FC<{children: React.ReactNode; onPress?: () => void; style?: object; }> = ({ children, onPress, style }) => {
    const Wrapper = onPress ? TouchableOpacity : View;
    return (
        <Wrapper style={[styles.baseCard, style]} onPress={onPress} activeOpacity={onPress ? 0.8 : 1}>
            {children}
        </Wrapper>
    );
};

const IconContainer: React.FC<{iconName: string; color: string;}> = ({ iconName, color }) => (
    <View style={[styles.baseIconContainer, { backgroundColor: color + '15' }]}>
        <Feather name={iconName as any} size={20} color={color} />
    </View>
);

// Custom Investment Card Item (Used within SectionWrapper)
const InvestmentItem: React.FC<{ loan: Investment; onPress: () => void }> = ({ loan, onPress }) => {
    const statusColor = getStatusColor(loan.status);
    
    // Fallback if loan.nextDue is invalid
    const nextDueDate = loan.nextDue ? new Date(loan.nextDue).toLocaleDateString('en-US') : 'N/A';

    return (
        <TouchableOpacity style={styles.investmentItemContainer} onPress={onPress} activeOpacity={0.7}>
            {/* 🔑 Side Color Bar */}
            <View style={[styles.loanColorBar, { backgroundColor: statusColor }]} />

            <IconContainer iconName="dollar-sign" color={THEME_PRIMARY} /> 

            <View style={styles.loanTextContainer}>
                <Text style={styles.loanTitle} numberOfLines={1}>{loan.title}</Text>
                <Text style={styles.loanSubtitle}>Invested: {formatCurrency(loan.invested_amount)}</Text>
                <Text style={styles.loanDueDate}>Next Due: {nextDueDate}</Text>
            </View>

            <View style={styles.loanStatusContainer}>
                {/* Status Pill */}
                <View style={[
                    styles.loanStatusPill,
                    { backgroundColor: statusColor }
                ]}>
                    <Text style={styles.loanStatusText}>
                        {loan.status.toUpperCase()}
                    </Text>
                </View>
            </View>
        </TouchableOpacity>
    );
};

// Portfolio Summary Component
const PortfolioSummaryPanel: React.FC<{ summary: PortfolioSummary; style?: object; }> = ({ summary, style }) => {
    const roi = parseFloat(summary.positive_roi) || 0;
    const roiColor = roi < 0 ? ACCENT_RED : ACCENT_GREEN;
    const isPositive = roi >= 0;

    return (
        <BaseCard style={[styles.summaryCard, style]}> 
            <View style={styles.summaryRow}>
                <View style={styles.summaryCol}>
                    <Text style={styles.summaryValue}>{formatCurrency(summary.total_invested, true)}</Text>
                    <Text style={styles.summaryLabel}>Total Invested</Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryCol}>
                    <Text style={[styles.summaryValue, { color: roiColor }]}>{formatROI(summary.positive_roi)}</Text>
                    <Text style={styles.summaryLabel}>Overall ROI</Text>
                </View>
            </View>
            
            <View style={styles.summaryDividerHorizontal} />
            
            <View style={styles.detailsRow}>
                <View style={styles.detailsCol}>
                    <Text style={styles.detailsValue}>{formatCurrency(summary.total_returns, true)}</Text>
                    <Text style={styles.detailsLabel}>Total Returns</Text> 
                </View>
                <View style={styles.detailsCol}>
                    <Text style={[styles.detailsValue, { color: ACCENT_RED }]}>{formatCurrency(summary.defaulted_value, true)}</Text>
                    <Text style={styles.detailsLabel}>In Default</Text>
                </View>
            </View>
        </BaseCard>
    );
};


// --- MAIN SCREEN COMPONENT ---
const LenderPortfolio: React.FC = () => {
    const router = useRouter();
    const { user } = useAuth();
    const [data, setData] = useState<PortfolioData | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);

    // FIX: Removed 'data' from the dependency array of useCallback. 
    // This prevents the function from being redefined on every data update, 
    // which was triggering the useFocusEffect and causing the infinite loop.
    const loadPortfolio = useCallback(async (isPullToRefresh: boolean = false) => {
        // Use full loading screen only if no data is present
        // 'data' captured here will be the initial null value (on first focus) or the stale value (on subsequent focus),
        // but this logic is okay for deciding whether to show the full-screen spinner vs. the refresh control.
        if (!data && !isPullToRefresh) {
            setIsLoading(true);
        }
        setIsRefreshing(true);

        try {
            const portfolioData: PortfolioData = await fetchLenderPortfolio();
            setData(portfolioData);
        } catch (error) {
            console.error("Failed to fetch portfolio:", error);
            // Alert.alert("Error", "Could not load portfolio data.");
        } finally {
            setIsLoading(false);
            setIsRefreshing(false);
        }
    }, []); // FIXED: Empty array ensures loadPortfolio is stable

    useFocusEffect(
        useCallback(() => {
            loadPortfolio();
            return () => {};
        }, [loadPortfolio])
    );

    const handleLoanPress = (loanId: number) => {
        router.push(`/investment/${loanId}`);
    };

    if (isLoading) {
        return (
            <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={THEME_PRIMARY} />
                <Text style={styles.loadingText}>Loading portfolio...</Text>
            </View>
        );
    }

    const { summary, investments } = data || { summary: {}, investments: [] };
    const investmentsCount = investments.length;
    const scrollViewPaddingTop = HEADER_HEIGHT_FLAT;

    return (
        <View style={styles.fullScreen}>

            {/* 2. SCROLLABLE CONTENT AREA */}
            <ScrollView 
                contentContainerStyle={styles.contentContainer}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl 
                        refreshing={isRefreshing} 
                        onRefresh={() => loadPortfolio(true)} 
                        tintColor={THEME_PRIMARY} 
                    />
                }
            >
                {/* Summary Panel */}
                {summary && (
                    <PortfolioSummaryPanel summary={summary} style={{ marginBottom: 25, marginHorizontal: 20 }} />
                )}

                {/* Investment List Section */}
                <View style={styles.listSectionWrapper}>
                    <Text style={styles.sectionHeader}>My Investment Assets ({investmentsCount})</Text>
                    
                    {investmentsCount > 0 ? (
                        <SectionWrapper>
                            {investments.map((loan, index) => (
                                <View key={loan.id}>
                                    <InvestmentItem 
                                        loan={loan} 
                                        onPress={() => handleLoanPress(loan.id)} 
                                    />
                                    {/* Separator only if not the last item */}
                                    {index < investmentsCount - 1 && <ItemSeparator leftMargin={25} />}
                                </View>
                            ))}
                        </SectionWrapper>
                    ) : (
                        <Text style={styles.noDataText}>
                            No investments found. Start funding a loan today!
                        </Text>
                    )}
                </View>

                <View style={{ height: 40 }} />
            </ScrollView>
        </View>
    );
};

// --- STYLES (MATCHING support.tsx & index.tsx ELEGANCE) ---
const styles = StyleSheet.create({
    fullScreen: {
        flex: 1, 
        backgroundColor: BACKGROUND_LIGHT 
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: BACKGROUND_LIGHT,
    },
    loadingText: {
        marginTop: 10,
        color: TEXT_BODY,
        fontSize: 16,
    },
    contentContainer: {
        paddingBottom: 20,
        marginTop:10,
    },
    
    // --- FIXED HEADER STYLES (FLAT) ---
    fixedHeader: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: HEADER_HEIGHT_FLAT, 
        backgroundColor: THEME_PRIMARY, // Flat background color
        zIndex: 10, 
    },
    headerContentWrapper: { 
        position: 'absolute',
        top: STATUS_BAR_HEIGHT,
        left: 0,
        right: 0,
        flexDirection: 'row',
        justifyContent: 'space-between', 
        alignItems: 'center',
        paddingHorizontal: 25, // Wider horizontal padding
        paddingVertical: 18, // Increased vertical padding for elegant spacing
        zIndex: 11, 
    },
    headerTitleContainer: { 
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 2,
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: SURFACE_WHITE,
    },
    headerIconRight: { 
        padding: 5,
    },

    // --- BASE CARD & WRAPPER STYLES ---
    baseCard: { 
        backgroundColor: SURFACE_WHITE, 
        borderRadius: 15, 
        padding: 18, 
        // Subtle shadow/elevation from support.tsx
        shadowColor: SHADOW_COLOR,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 1,
        shadowRadius: 8,
        elevation: 5,
    },
    sectionContent: {
        backgroundColor: SURFACE_WHITE,
        borderRadius: 15, 
        overflow: 'hidden',
        marginHorizontal: 20, // Horizontal padding for wrapper
        // Subtle shadow/elevation from support.tsx
        shadowColor: SHADOW_COLOR,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.8,
        shadowRadius: 4,
        elevation: 2,
    },
    itemSeparator: {
        height: 1,
        backgroundColor: BORDER_LIGHT,
        // marginLeft is set inline in components for proper spacing
        marginRight: 0,
    },
    baseIconContainer: { 
        width: 36, 
        height: 36, 
        borderRadius: 18, 
        justifyContent: 'center', 
        alignItems: 'center', 
        marginRight: 15 
    },
    
    // --- SUMMARY PANEL STYLES ---
    summaryCard: {
        paddingVertical: 20,
    },
    summaryRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 10,
    },
    summaryCol: {
        flex: 1,
        alignItems: 'center',
    },
    summaryDivider: {
        width: 1,
        backgroundColor: BORDER_LIGHT,
        marginHorizontal: 10,
    },
    summaryDividerHorizontal: { 
        height: 1, 
        backgroundColor: BACKGROUND_LIGHT, 
        marginHorizontal: -18, // Extends across the card
        marginVertical: 10,
    },
    summaryValue: { 
        fontSize: 22, 
        fontWeight: '900', 
        color: TEXT_HEADER, 
        marginBottom: 2 
    },
    summaryLabel: { 
        fontSize: 13, 
        color: TEXT_BODY, 
        fontWeight: '500' 
    },
    detailsRow: {
        flexDirection: 'row',
        justifyContent: 'space-around',
    },
    detailsCol: {
        alignItems: 'center',
        flex: 1,
    },
    detailsValue: {
        fontSize: 16,
        fontWeight: '800',
        color: TEXT_HEADER,
        marginBottom: 2,
    },
    detailsLabel: {
        fontSize: 12,
        color: TEXT_MUTED,
    },

    // --- LIST STYLES ---
    listSectionWrapper: {
        paddingTop: 0, // No extra space, it's already handled by contentContainer
    },
    sectionHeader: { 
        fontSize: 15, 
        fontWeight: '700',
        color: TEXT_MUTED, 
        marginBottom: 10, 
        marginLeft: 25, 
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    noDataText: { 
        textAlign: 'center', 
        color: TEXT_BODY, 
        marginTop: 10, 
        marginBottom: 15, 
        fontSize: 14,
        marginHorizontal: 20,
    },

    // --- INVESTMENT ITEM STYLES ---
    investmentItemContainer: { 
        flexDirection: 'row', 
        alignItems: 'center', 
        justifyContent: 'space-between', 
        paddingVertical: 14, 
        paddingLeft: 25, // Adjusted for the color bar
        paddingRight: 18,
        position: 'relative', // For the color bar
    },
    // 🔑 Side Color Bar
    loanColorBar: {
        position: 'absolute',
        left: 0,
        top: 0,
        bottom: 0,
        width: 6, 
    },
    loanTextContainer: { 
        flex: 1, 
        justifyContent: 'center', 
        paddingRight: 10 
    },
    loanTitle: { 
        fontSize: 16, 
        fontWeight: '700', 
        color: TEXT_HEADER 
    },
    loanSubtitle: { 
        fontSize: 12, 
        color: TEXT_BODY, 
        marginTop: 2 
    },
    loanDueDate: { 
        fontSize: 12, 
        color: TEXT_MUTED, 
        marginTop: 2, 
        fontWeight: '500'
    },
    loanStatusContainer: { 
        alignItems: 'flex-end', 
        marginLeft: 5, 
        minWidth: 80,
    },
    loanStatusPill: {
        paddingHorizontal: 8, 
        paddingVertical: 4, 
        borderRadius: 15, 
    },
    loanStatusText: { 
        fontSize: 10, 
        fontWeight: '700', 
        color: SURFACE_WHITE,
        textTransform: 'uppercase',
    },
});

export default LenderPortfolio;