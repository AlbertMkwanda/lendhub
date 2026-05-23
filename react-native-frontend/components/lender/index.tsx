import React, { useEffect, useState } from "react";
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    Dimensions,
    Platform,
} from "react-native";
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import {useAccount} from '../../hooks/useAccount';

// --- PREMIUM ELEGANT THEME CONSTANTS (MATCHING support.tsx) ---
const { width } = Dimensions.get('window');
const STATUS_BAR_HEIGHT = Platform.OS === 'ios' ? 44 : 24; 
const HEADER_HEIGHT_FLAT = STATUS_BAR_HEIGHT + 75; // Adjusted height for safe area + 18px padding top/bottom

const THEME_PRIMARY = '#1E3A8A';        // Deep Navy Blue (Primary Brand Accent)
const ACCENT_GREEN = '#4CAF50';         // Success
const ACCENT_RED = '#F44336';           // Error/Default
const ACCENT_AMBER = '#FFC107';         // Warning/Late
const TEXT_HEADER = '#1F2937';          // Dark Grey for Titles (High Contrast)
const TEXT_BODY = '#4B5563';            // Medium Grey for Subtitles/Body
const TEXT_MUTED = '#9CA3AF';           // Light Muted Grey (For section titles)
const BACKGROUND_LIGHT = '#F9FAFB';     // Screen Background
const SURFACE_WHITE = '#FFFFFF';        // Card Background
const BORDER_LIGHT = '#E5E7EB';         // Light Border/Separator
const SHADOW_COLOR = 'rgba(0, 0, 0, 0.06)'; // Subtle shadow color


// --- TYPE DEFINITIONS (Unchanged) ---
interface LoanPortfolioItem {
    investment_id: number;
    loan_id: number;
    title: string;
    amount_invested: string;
    investment_status: 'Active' | 'Late' | 'In Default' | 'Repaid' | string;
    loan_apr: string;
    next_payment_due: string | null;
    expected_repayment_amount: string;
}

interface ActivityItem {
    date: string | null;
    description: string;
    type: string;
    amount: string;
    icon: string;
    iconColor: string;
}

interface OpportunityItem {
    id: number;
    title: string;
    subtitle: string;
    icon: string;
    color: string;
    risk_rating: string;
}

interface SummaryData {
    total_invested: string;
    total_returns: string;
    total_interest_earned: string;
    total_principal_returned: string; 
    current_portfolio_value: string;
    current_roi: string;
    withdrawable_balance: string; 
}

interface User {
    id: number;
    name: string;
    profile_type: string;
}

// Props for the component
interface LenderDashboardProps {
    status?: string;
    user: User;
    summary: SummaryData;
    loanPortfolio: LoanPortfolioItem[];
    recentActivities: ActivityItem[];
    opportunities: OpportunityItem[];
}

// --- UTILITIES (Unchanged) ---
const formatCompactCurrency = (amountString: string | undefined): string => {
    if (!amountString) return 'MK 0';
    const cleaned = Number(String(amountString).replace(/[^0-9.]/g, '')) || 0; 
    
    // Using simple compact format for consistency with previous file
    if (cleaned >= 1000000000) return `MK ${(cleaned / 1000000000).toFixed(2)}B`;
    if (cleaned >= 1000000) return `MK ${(cleaned / 1000000).toFixed(2)}M`;
    
    return `MK ${cleaned.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const formatCurrency = (amountString: string | undefined): string => {
    if (!amountString) return 'MK 0.00';
    const cleaned = String(amountString).replace(/[^0-9.]/g, '');
    const n = Number(cleaned) || 0;
    return `MK ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const parseRoi = (roiString: string): number => parseFloat(roiString) || 0;
const getROIColor = (roi: number): string => (roi < 0 ? ACCENT_RED : roi > 0 ? ACCENT_GREEN : THEME_PRIMARY);

// --- BASE COMPONENTS (Refactored for Grouping/Separation) ---

// Component for separating items within a grouped card
const ItemSeparator: React.FC<{ leftMargin?: number }> = ({ leftMargin = 55 }) => (
    <View style={[styles.itemSeparator, { marginLeft: leftMargin }]} />
);

// Wrapper for an entire section of list items (matches support.tsx's sectionContent)
const SectionWrapper: React.FC<{ children: React.ReactNode; style?: object }> = ({ children, style }) => (
    <View style={[styles.sectionContent, style]}>
        {children}
    </View>
);

// A simple card for standalone elements (Summary, Wallet Snapshot)
const BaseCard: React.FC<{children: React.ReactNode; onPress?: () => void; style?: object; }> = ({ children, onPress, style }) => {
    const Wrapper = onPress ? TouchableOpacity : View;
    return (
        // Uses the baseCard style for subtle shadow/border (like the profileCard in support.tsx, but simpler)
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

// Summary panel that presents all summary fields
const SummaryPanel: React.FC<{ summary: SummaryData; style?: object; }> = ({ summary, style }) => {
    const roi = parseRoi(summary.current_roi);
    const roiColor = getROIColor(roi);
    const isPositive = roi >= 0;

    return (
        <BaseCard style={[summaryStyles.summaryCard, style]}> 
            <Text style={summaryStyles.mainLabel}>Current Portfolio Value</Text>
            <Text style={summaryStyles.mainValue}>{formatCompactCurrency(summary.current_portfolio_value)}</Text>
            
            <View style={summaryStyles.divider} />
            
            <View style={summaryStyles.row}>
                <View style={summaryStyles.col}>
                    <Text style={summaryStyles.smallLabel}>Total Invested</Text>
                    <Text style={summaryStyles.detailValue}>{formatCompactCurrency(summary.total_invested)}</Text> 
                </View>
                <View style={summaryStyles.col}>
                    <Text style={summaryStyles.smallLabel}>Total Returns</Text>
                    <Text style={[summaryStyles.detailValue, { color: ACCENT_GREEN }]}>{formatCompactCurrency(summary.total_returns)}</Text>
                </View>
            </View>

            <View style={summaryStyles.row}>
                <View style={summaryStyles.col}>
                    <Text style={summaryStyles.smallLabel}>Interest Earned</Text>
                    <Text style={[summaryStyles.detailValue, { color: roiColor }]}>{formatCompactCurrency(summary.total_interest_earned)}</Text>
                </View>
                <View style={summaryStyles.col}>
                    <View style={summaryStyles.roiContainer}>
                        <MaterialIcons name={isPositive ? 'trending-up' : 'trending-down'} size={18} color={roiColor} />
                        <Text style={[summaryStyles.roiText, { color: roiColor }]}>{isPositive ? '+' : ''}{summary.current_roi}% ROI</Text>
                    </View>
                </View>
            </View>
        </BaseCard>
    );
};

// Loan list 
const LoanList: React.FC<{ loans: LoanPortfolioItem[] }> = ({ loans }) => {
    const STATUS_COLORS: { [key: string]: string } = {
        'Active': ACCENT_GREEN,
        'Late': ACCENT_AMBER,
        'In Default': ACCENT_RED,
        'Repaid': THEME_PRIMARY,
    };
    const safeLoans = loans || [];
    const router = useRouter();
    
    const navigateToInvestment = (loanId: number) => {
        router.push(`/investment/${loanId}`);
    };

    return (
        <View style={styles.listSectionWrapper}>
            <Text style={styles.sectionHeader}>Your Active Investment Assets</Text>
            {safeLoans.length === 0 ? (
                <Text style={styles.noDataText}>You have no active investments in your portfolio.</Text>
            ) : (
                <SectionWrapper>
                    {safeLoans.map((loan, index) => (
                        <View key={loan.investment_id}>
                            <TouchableOpacity onPress={() => navigateToInvestment(loan.investment_id)} style={styles.loanCardItem} activeOpacity={0.8}>
                                <View style={styles.loanIconContainer}>
                                    <IconContainer iconName="dollar-sign" color={THEME_PRIMARY} /> 
                                </View>

                                <View style={styles.loanTextContainer}>
                                    <Text style={styles.loanTitle} numberOfLines={1}>{loan.title}</Text>
                                    <Text style={styles.loanSubtitle}>APR: {loan.loan_apr} | Invested: {formatCompactCurrency(loan.amount_invested)}</Text>
                                    <Text style={styles.loanDueDate}>Next Due: {loan.next_payment_due ?? 'N/A'}</Text>
                                </View>

                                <View style={styles.loanStatusContainer}>
                                    <Text style={styles.loanPrincipal}>{formatCurrency(loan.expected_repayment_amount)}</Text>
                                    <View style={[
                                        styles.loanStatusPill,
                                        { backgroundColor: STATUS_COLORS[loan.investment_status] || THEME_PRIMARY }
                                    ]}>
                                        <Text style={styles.loanStatusText}>
                                            {loan.investment_status.toUpperCase()}
                                        </Text>
                                    </View>
                                </View>
                            </TouchableOpacity>
                            {/* Separator only if not the last item */}
                            {index < safeLoans.length - 1 && <ItemSeparator leftMargin={55} />}
                        </View>
                    ))}
                </SectionWrapper>
            )}
        </View>
    );
};

// Recent activities list
const RecentActivities: React.FC<{ activities: ActivityItem[]; onViewAll: () => void }> = ({ activities, onViewAll }) => {
    const safe = activities || [];
    const displayedActivities = safe.slice(0, 3);

    return (
        <View style={styles.listSectionWrapper}>
            <Text style={styles.sectionHeader}>Transaction History</Text>
            <SectionWrapper>
                {displayedActivities.map((a, i) => (
                    <View key={i}>
                        <View style={styles.activityCardItem}>
                            <IconContainer iconName={a.icon || 'activity'} color={a.iconColor || THEME_PRIMARY} />
                            <View style={styles.activityTextContent}>
                                <Text style={styles.activityDescription} numberOfLines={2} ellipsizeMode="tail">
                                    {a.description}
                                </Text>
                                <Text style={styles.activityDate}>{a.date ?? '—'}</Text>
                            </View>
                            <Text style={[
                                styles.activityAmount, 
                                { color: a.type === 'Return' ? ACCENT_GREEN : TEXT_HEADER }
                            ]}>
                                {a.type === 'Return' ? '+' : ''}{formatCurrency(a.amount)}
                            </Text>
                        </View>
                        {i < displayedActivities.length - 1 && <ItemSeparator leftMargin={55} />}
                    </View>
                ))}
            </SectionWrapper>
            {safe.length > displayedActivities.length && (
                <TouchableOpacity onPress={onViewAll} style={styles.viewAllButton}>
                    <Text style={styles.viewAllText}>View All Activities ({safe.length}) <MaterialIcons name="chevron-right" size={18} color={THEME_PRIMARY} /></Text>
                </TouchableOpacity>
            )}
        </View>
    );
};

// Opportunities list
const OpportunitiesList: React.FC<{ opportunities: OpportunityItem[]; onViewAll: () => void }> = ({ opportunities, onViewAll }) => {
    const safe = opportunities || [];
    const displayedOpportunities = safe.slice(0, 2);
    const router = useRouter();
    
    const navigateToOpportunity = (id: number) => {
        router.push(`/loan/${id}`);
    };

    return (
        <View style={styles.listSectionWrapper}>
            <Text style={styles.sectionHeader}>New Investment Opportunities</Text>
            <SectionWrapper>
                {displayedOpportunities.map((op, index) => (
                    <View key={op.id}>
                        <TouchableOpacity style={styles.opportunityCardItem} onPress={() => navigateToOpportunity(op.id)} activeOpacity={0.8}>
                            <IconContainer iconName={op.icon} color={op.color} />
                            <View style={styles.opportunityTextContent}>
                                <Text style={styles.opportunityTitle}>{op.title}</Text>
                                <Text style={styles.opportunitySubtitle} numberOfLines={1}>{op.subtitle}</Text>
                            </View>
                            <View style={[
                                styles.opportunityRiskBadge,
                                { 
                                    backgroundColor: op.risk_rating.startsWith('A') 
                                        ? ACCENT_GREEN 
                                        : op.risk_rating.startsWith('B') 
                                        ? ACCENT_AMBER 
                                        : ACCENT_RED 
                                }
                            ]}>
                                <Text style={styles.opportunityRiskText}>{op.risk_rating}</Text>
                            </View>
                        </TouchableOpacity>
                        {index < displayedOpportunities.length - 1 && <ItemSeparator leftMargin={55} />}
                    </View>
                ))}
            </SectionWrapper>

            {safe.length > displayedOpportunities.length && (
                <TouchableOpacity onPress={onViewAll} style={styles.viewAllButton}>
                    <Text style={styles.viewAllText}>View All Opportunities ({safe.length}) <MaterialIcons name="chevron-right" size={18} color={THEME_PRIMARY} /></Text>
                </TouchableOpacity>
            )}
        </View>
    );
};

// MAIN COMPONENT
const LenderDashboard: React.FC<LenderDashboardProps> = ({
    user,
    summary,
    loanPortfolio,
    recentActivities,
    opportunities,
}) => {
    const router = useRouter();
    const [activeTab, setActiveTab] = useState<'overview' | 'investments'>('overview');

    const withdrawable_balance = summary?.withdrawable_balance || '0.00'; 

    const navigateToWithdrawal = () => {
        const rawAmount = String(withdrawable_balance).replace(/[^0-9.]/g, ''); 
        router.push({
            pathname: '/payments',
            params: { maxAmount: rawAmount }, 
        });
    };
    
    const { updateBalance } = useAccount(); 
    
    useEffect(() => {
        // Updated to safely parse and pass the balance
        const balanceValue = parseFloat(String(withdrawable_balance).replace(/[^0-9.]/g, '')) || 0;
        updateBalance(balanceValue);
    }, [withdrawable_balance, updateBalance]);
    
    const navigateToAllActivities = () => router.push('/activities');
    const navigateToAllOpportunities = () => router.push('/market'); 

    const handleMenuPress = () => router.push('/settings'); 

    // The scroll view content should start right below the fixed header.
    const scrollViewPaddingTop = HEADER_HEIGHT_FLAT;

    return (
        <View style={styles.mainContainer}> 
            
            {/* 1. FIXED HEADER (Flat and well-padded) */}
            <View style={[styles.fixedHeader, { height: HEADER_HEIGHT_FLAT }]}>
                <View style={styles.headerContentWrapper}> 
                    
                    {/* Left side: Greeting */}
                    <View>
                        <Text style={styles.greetingText}>Hello, {user.name.split(' ')[0] || 'Investor'}</Text>
                        <View style={styles.headerTitleContainer}>
                            <MaterialIcons name="dashboard" size={24} color={SURFACE_WHITE} style={{ marginRight: 5}} /> 
                            <Text style={styles.headerTitle}>Lender Dashboard</Text>
                        </View>
                    </View>

                    {/* Right side: Menu/Settings Icon */}
                    <TouchableOpacity onPress={handleMenuPress} style={styles.headerIconRight}>
                        <Feather name="settings" size={24} color={SURFACE_WHITE} /> 
                    </TouchableOpacity>

                </View>
            </View>

            {/* 2. SCROLLABLE CONTENT AREA */}
            <ScrollView 
                contentContainerStyle={[styles.contentContainer, { paddingTop: scrollViewPaddingTop }]}
                showsVerticalScrollIndicator={false}
            >
                
                {/* SummaryPanel: Positioned normally, with vertical margin */}
                <SummaryPanel 
                    summary={summary} 
                    style={{ marginTop: 20 }} // Add margin top so it's not glued to the header
                />
                
                {/* SEGMENTED CONTROL */}
                <View style={styles.segmentedControlWrapper}>
                    <View style={styles.segmentedControl}>
                        <TouchableOpacity
                            style={[styles.segmentButton, activeTab === 'overview' && styles.segmentButtonActive]}
                            onPress={() => setActiveTab('overview')}
                        >
                            <Text style={[styles.segmentButtonText, activeTab === 'overview' && styles.segmentButtonTextActive]}>Overview</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.segmentButton, activeTab === 'investments' && styles.segmentButtonActive]}
                            onPress={() => setActiveTab('investments')}
                        >
                            <Text style={[styles.segmentButtonText, activeTab === 'investments' && styles.segmentButtonTextActive]}>My Investments</Text>
                        </TouchableOpacity>
                    </View>
                </View>

                {activeTab === 'investments' ? (
                    <LoanList loans={loanPortfolio} />
                ) : (
                    <>
                        {/* Wallet Section (Standalone Card) */}
                        <View style={styles.listSectionWrapper}>
                            <Text style={styles.sectionHeader}>Wallet</Text>
                            <BaseCard style={styles.portfolioSnapshotCard}>
                                <View style={styles.availableWalletContainer}>
                                    <Text style={styles.availableWalletLabel}>Available Wallet Balance</Text>
                                    <Text style={styles.availableWalletValue}>{formatCompactCurrency(withdrawable_balance)}</Text>
                                </View>
                                
                                {/* WITHDRAWAL BUTTON */}
                                <TouchableOpacity style={styles.withdrawalButton} onPress={navigateToWithdrawal}>
                                    <Feather name="send" size={16} color={SURFACE_WHITE} />
                                    <Text style={styles.withdrawalButtonText}> Withdraw</Text>
                                </TouchableOpacity>
                            </BaseCard>
                        </View>

                        <RecentActivities activities={recentActivities} onViewAll={navigateToAllActivities} />

                        <OpportunitiesList opportunities={opportunities} onViewAll={navigateToAllOpportunities} />
                    </>
                )}

                <View style={{ height: 40 }} />
            </ScrollView>
        </View>
    );
};

// --- STYLES (MATCHING support.tsx ELEGANCE) ---
const summaryStyles = StyleSheet.create({
    summaryCard: {
        backgroundColor: SURFACE_WHITE,
        borderRadius: 15,
        padding: 20,
        marginHorizontal: 20, // Slightly more margin than the default 15
    },
    mainLabel: { fontSize: 13, color: TEXT_BODY, marginBottom: 5, fontWeight: '500' },
    mainValue: { fontSize: 26, fontWeight: '900', color: TEXT_HEADER, marginBottom: 15 },
    divider: { height: 1, backgroundColor: BACKGROUND_LIGHT, marginVertical: 10 },
    row: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 10,
    },
    col: { flex: 1, paddingHorizontal: 5 },
    smallLabel: { fontSize: 12, color: TEXT_BODY, marginBottom: 4, fontWeight: '500' },
    detailValue: { fontSize: 15, fontWeight: '800', color: TEXT_HEADER },
    roiContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', marginTop: 5 },
    roiText: { marginLeft: 6, fontWeight: '700', fontSize: 14 },
});

const styles = StyleSheet.create({
    mainContainer: { 
        flex: 1, 
        backgroundColor: BACKGROUND_LIGHT 
    },
    contentContainer: {
        paddingBottom: 20,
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
        paddingVertical: 18, // 🔑 Increased vertical padding for elegant spacing
        zIndex: 11, 
    },
    greetingText: {
        fontSize: 14,
        color: 'rgba(255, 255, 255, 0.8)',
        fontWeight: '500',
    },
    headerTitleContainer: { 
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 2,
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: SURFACE_WHITE,
    },
    headerIconRight: { 
        padding: 5,
    },
    
    // --- MAIN CONTENT STYLES ---
    listSectionWrapper: {
        paddingTop: 25, // More space before sections
    },
    sectionHeader: { 
        fontSize: 15, 
        fontWeight: '700',
        color: TEXT_MUTED, // Match support.tsx section title color
        marginBottom: 10, 
        marginLeft: 25, // Match horizontal padding of header/cards
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    noDataText: { 
        textAlign: 'center', 
        color: TEXT_BODY, 
        marginTop: 10, 
        marginBottom: 15, 
        fontSize: 14 
    },
    
    // 🔑 Section Content Wrapper (Replaces individual card shadows/margins)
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

    // 🔑 Base Card (For standalone elements like Summary & Wallet)
    baseCard: { 
        backgroundColor: SURFACE_WHITE, 
        borderRadius: 15, // Matched support.tsx
        padding: 18, 
        marginHorizontal: 20,
        // Subtle shadow/elevation from support.tsx
        shadowColor: SHADOW_COLOR,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 1,
        shadowRadius: 8,
        elevation: 5,
    },

    // 🔑 Item Separator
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

    // Segmented Control Styles (Adjusted to match new theme)
    segmentedControlWrapper: {
        marginTop: 25, 
        marginBottom: 15,
        marginHorizontal: 20,
    },
    segmentedControl: { 
        flexDirection: 'row', 
        backgroundColor: BACKGROUND_LIGHT, 
        borderRadius: 12, 
        padding: 4,
        borderWidth: 1,
        borderColor: BORDER_LIGHT,
    },
    segmentButton: { 
        flex: 1, 
        paddingVertical: 10, 
        borderRadius: 10, 
        alignItems: 'center', 
        justifyContent: 'center' 
    },
    segmentButtonActive: { 
        backgroundColor: THEME_PRIMARY, 
        elevation: 0, // Flat style
    },
    segmentButtonText: { 
        fontSize: 15, 
        fontWeight: '600', 
        color: TEXT_BODY // Muted text for inactive
    },
    segmentButtonTextActive: { 
        color: SURFACE_WHITE 
    },
    
    // 🔑 List Item Styles (Loan Card - No longer a separate BaseCard)
    loanCardItem: { 
        flexDirection: 'row', 
        alignItems: 'center', 
        justifyContent: 'space-between', 
        paddingVertical: 14, // Increased padding
        paddingHorizontal: 18, // Item padding
    },
    loanIconContainer: {
        alignSelf: 'center',
    },
    loanTextContainer: { 
        flex: 2, 
        justifyContent: 'center', 
        paddingRight: 10 
    },
    loanTitle: { 
        fontSize: 16, // Slightly larger title
        fontWeight: '700', 
        color: TEXT_HEADER 
    },
    loanSubtitle: { 
        fontSize: 12, 
        color: TEXT_BODY, // Use TEXT_BODY
        marginTop: 2 
    },
    loanDueDate: { 
        fontSize: 12, 
        color: THEME_PRIMARY, 
        marginTop: 2, 
        fontWeight: '600'
    },
    loanStatusContainer: { 
        alignItems: 'flex-end', 
        marginLeft: 5, 
        flex: 1 
    },
    loanPrincipal: { 
        fontSize: 16, 
        fontWeight: '800', 
        color: TEXT_HEADER,
        marginBottom: 5,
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

    // Portfolio Snapshot Styles (Wallet)
    portfolioSnapshotCard: {
        flexDirection: 'row', 
        justifyContent: 'space-between', 
        alignItems: 'center',
        paddingVertical: 18,
    },
    availableWalletContainer: {
        flexShrink: 1,
    },
    availableWalletLabel: { 
        color: TEXT_BODY, // Use TEXT_BODY
        fontSize: 13,
    },
    availableWalletValue: { 
        fontSize: 20, 
        fontWeight: '800', 
        color: THEME_PRIMARY,
        marginTop: 2,
    },
    withdrawalButton: {
        minWidth: 120, 
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 10,
        backgroundColor: ACCENT_GREEN,
        borderRadius: 10,
        elevation: 3,
    },
    withdrawalButtonText: { 
        color: SURFACE_WHITE, 
        fontSize: 14, 
        fontWeight: '700', 
        marginLeft: 5,
    },
    
    // 🔑 Activity Card Item (No longer a separate BaseCard)
    activityCardItem: {
        flexDirection: 'row', 
        alignItems: 'center', 
        justifyContent: 'space-between',
        paddingVertical: 14,
        paddingHorizontal: 18,
    },
    activityTextContent: {
        flex: 1, 
        flexShrink: 1, 
        justifyContent: 'center', 
        paddingRight: 10,
    },
    activityDescription: { 
        fontWeight: '600', 
        color: TEXT_HEADER // Use TEXT_HEADER
    },
    activityDate: { 
        color: TEXT_BODY, // Use TEXT_BODY
        fontSize: 12, 
        marginTop: 2 
    },
    activityAmount: { 
        fontWeight: '800', 
        fontSize: 15,
    },

    // 🔑 Opportunities Card Item (No longer a separate BaseCard)
    opportunityCardItem: {
        flexDirection: 'row', 
        alignItems: 'center', 
        justifyContent: 'space-between', 
        paddingVertical: 14,
        paddingHorizontal: 18,
    },
    opportunityTextContent: {
        flex: 1, 
        marginLeft: 10 
    },
    opportunityTitle: { 
        fontWeight: '700', 
        color: TEXT_HEADER 
    },
    opportunitySubtitle: { 
        color: TEXT_BODY, 
        fontSize: 12 
    },
    opportunityRiskBadge: {
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 20,
        marginLeft: 10,
    },
    opportunityRiskText: {
        fontWeight: '700',
        fontSize: 12,
        color: SURFACE_WHITE,
    },

    // View All Button
    viewAllButton: {
        paddingVertical: 10,
        alignItems: 'center',
        marginTop: 5,
        marginBottom: 10,
        marginHorizontal: 20,
        flexDirection: 'row',
        justifyContent: 'center',
    },
    viewAllText: {
        color: THEME_PRIMARY,
        fontSize: 14,
        fontWeight: '600',
    },
});

export default LenderDashboard;