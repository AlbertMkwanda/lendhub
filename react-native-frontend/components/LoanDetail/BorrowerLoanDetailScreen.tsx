// File: components/LoanDetail/BorrowerLoanDetailScreen.tsx

import React, { useState } from 'react'; 
import { 
    View, 
    Text, 
    StyleSheet, 
    ScrollView, 
    TouchableOpacity, 
    Modal, 
    Alert,
    TextInput,
    ActivityIndicator
} from 'react-native';
import { router } from 'expo-router';
import { 
    LoanDetails, 
    RepaymentScheduleItem,
    Investor,
    formatCurrency, 
    styles,
    modalStyles,
    THEME_PRIMARY, 
    SURFACE_WHITE, 
    TEXT_DARK, 
    TEXT_MUTED, 
    ACCENT_SUCCESS,
    ACCENT_DANGER,
    ACCENT_WARNING,
    RISK_B,
} from './SharedStyles';
import Toast from 'react-native-toast-message'; 
import { Ionicons, Feather } from '@expo/vector-icons';
import { submitRepayment } from '../../services/api'; // Assume this new API function exists

// --- REPAYMENT MODAL COMPONENT ---

interface RepaymentModalProps {
    visible: boolean;
    onClose: () => void;
    loan: LoanDetails;
    onRepaymentSuccess: () => void;
}

const RepaymentModal: React.FC<RepaymentModalProps> = ({ 
    visible, 
    onClose, 
    loan, 
    onRepaymentSuccess
}) => {
    const nextInstallment = loan.repayment_schedule.find(item => item.status !== 'Paid');
    const [repaymentAmount, setRepaymentAmount] = useState<string>(nextInstallment ? nextInstallment.scheduled_amount.toString() : '0');
    const [isProcessing, setIsProcessing] = useState(false);

    const numericAmount = parseFloat(repaymentAmount) || 0;
    const isOverpaying = nextInstallment && numericAmount > nextInstallment.scheduled_amount;
    const maxRepayAmount = loan.outstanding_balance;


    const handleRepaymentAmountChange = (text: string) => {
        const cleanText = text.replace(/[^0-9.]/g, '');
        if (cleanText.split('.').length <= 2) {
            setRepaymentAmount(cleanText);
        }
    };

    const handleFullRepayment = () => {
        setRepaymentAmount(Math.max(0, loan.outstanding_balance).toFixed(0));
    };

    const handleRepaymentProcess = async () => {
        if (numericAmount <= 0) {
            Alert.alert("Invalid Amount", "Please enter a positive amount to repay.");
            return;
        }
        if (numericAmount > maxRepayAmount) {
             Alert.alert("Amount Too High", `The maximum outstanding balance is ${formatCurrency(maxRepayAmount)}.`);
            return;
        }
        
        setIsProcessing(true);

        try {
            // Mocking API call for repayment. You need to implement submitRepayment in api.js
            const repaymentPayload = {
                loan_id: loan.id,
                amount: numericAmount,
                // Assuming payment method details are handled in a separate payment gateway flow or simplified here
            };
            
            // This is a placeholder for the actual API call
            // const response = await submitRepayment(repaymentPayload);

            // Simulating API success
            await new Promise(resolve => setTimeout(resolve, 1500)); 
            const response = { status: 200, message: "Repayment successful." }; 

            if (response.status === 200) {
                Toast.show({
                    type: 'success',
                    text1: 'Repayment Successful',
                    text2: `${formatCurrency(numericAmount)} has been credited to your loan.`,
                });
                onRepaymentSuccess();
                onClose();
            } else {
                throw new Error(response.message || "Unknown error during repayment.");
            }

        } catch (error) {
            console.error("Repayment failed:", error);
            Toast.show({
                type: 'error',
                text1: 'Repayment Failed',
                text2: error instanceof Error ? error.message : 'There was an error processing your repayment.',
            });
        } finally {
            setIsProcessing(false);
        }
    };


    const Header = () => (
        <View style={modalStyles.header}>
            <Text style={modalStyles.headerTitle}>Make a Repayment</Text>
            <TouchableOpacity onPress={onClose} style={modalStyles.closeButton}>
                <Feather name="x" size={24} color={TEXT_DARK} />
            </TouchableOpacity>
        </View>
    );

    return (
        <Modal
            animationType="slide"
            transparent={true}
            visible={visible}
            onRequestClose={onClose}
        >
            <View style={modalStyles.backdrop}>
                <View style={[modalStyles.modalView, { height: modalStyles.MODAL_HEIGHT * 0.6 }]}>
                    <Header />
                    <ScrollView contentContainerStyle={modalStyles.contentScroll}>
                        <Text style={modalStyles.sectionLabel}>Amount to Repay</Text>
                        <TextInput
                            style={modalStyles.repaymentInput}
                            placeholder={formatCurrency(maxRepayAmount)}
                            placeholderTextColor={TEXT_MUTED}
                            value={repaymentAmount}
                            onChangeText={handleRepaymentAmountChange}
                            keyboardType="numeric"
                        />
                        
                        <TouchableOpacity onPress={handleFullRepayment} style={{ marginBottom: 20 }}>
                            <Text style={{ color: THEME_PRIMARY, textAlign: 'center', fontWeight: 'bold' }}>
                                Repay Full Outstanding Balance ({formatCurrency(maxRepayAmount)})
                            </Text>
                        </TouchableOpacity>

                        <Text style={modalStyles.sectionLabel}>Summary</Text>
                        {nextInstallment && (
                            <View style={modalStyles.repaymentInfo}>
                                <Text style={modalStyles.repaymentInfoLabel}>Next Installment Due</Text>
                                <Text style={[modalStyles.repaymentInfoValue, { color: nextInstallment.status === 'Overdue' ? ACCENT_DANGER : TEXT_DARK }]}>
                                    {formatCurrency(nextInstallment.scheduled_amount)} on {new Date(nextInstallment.due_date).toLocaleDateString()}
                                </Text>
                            </View>
                        )}
                        <View style={modalStyles.repaymentInfo}>
                            <Text style={modalStyles.repaymentInfoLabel}>Current Outstanding Balance</Text>
                            <Text style={[modalStyles.repaymentInfoValue, { fontWeight: '700', color: ACCENT_DANGER }]}>
                                {formatCurrency(maxRepayAmount)}
                            </Text>
                        </View>
                        {isOverpaying && (
                            <Text style={[modalStyles.hintText, { color: ACCENT_SUCCESS, marginTop: 15, borderColor: ACCENT_SUCCESS + '50', borderWidth: 1 }]}>
                                This will apply an excess payment to the principal or next installments.
                            </Text>
                        )}
                        
                    </ScrollView>
                    
                    <View style={modalStyles.fixedBottomBar}>
                        <TouchableOpacity 
                            style={[modalStyles.repayButtonModal, { opacity: isProcessing || numericAmount <= 0 ? 0.7 : 1 }]} 
                            onPress={handleRepaymentProcess}
                            disabled={isProcessing || numericAmount <= 0}
                        >
                            {isProcessing ? (
                                <ActivityIndicator color={TEXT_DARK} />
                            ) : (
                                <Text style={modalStyles.repayButtonTextModal}>
                                    Confirm Repayment ({formatCurrency(numericAmount)})
                                </Text>
                            )}
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    );
};


// --- MAIN BORROWER SCREEN COMPONENT ---

interface BorrowerLoanDetailScreenProps {
    loan: LoanDetails;
    onDataRefresh: () => void;
}

const BorrowerLoanDetailScreen: React.FC<BorrowerLoanDetailScreenProps> = ({ 
    loan,
    onDataRefresh
}) => {
    
    const [isRepaymentModalVisible, setIsRepaymentModalVisible] = useState(false);
    
    const getRepaymentStatusColor = (status: RepaymentScheduleItem['status']) => {
        switch (status) {
            case 'Paid': return ACCENT_SUCCESS;
            case 'Pending': return RISK_B; // Yellow/Warning
            case 'Overdue': return ACCENT_DANGER;
            case 'Upcoming': 
            default: return TEXT_MUTED;
        }
    };
    
    // Find the next payment installment
    const nextPayment = loan.repayment_schedule.find(item => item.status !== 'Paid');
    const isRepayable = loan.outstanding_balance > 0;

    return (
        <View style={styles.fullScreen}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                    <Ionicons name="arrow-back" size={24} color={SURFACE_WHITE} />
                </TouchableOpacity>
                <Text style={styles.headerTitle} numberOfLines={1}>Your Loan: {loan.purpose}</Text>
                <View style={{ width: 24 }} /> 
            </View>

            <ScrollView contentContainerStyle={styles.container}>
                
                {/* Outstanding Balance Card */}
                <View style={styles.balanceCard}>
                    <Text style={styles.balanceLabel}>Outstanding Loan Balance</Text>
                    <Text style={styles.balanceValue}>{formatCurrency(loan.outstanding_balance)}</Text>
                    <View style={{ marginTop: 15 }}>
                        <Text style={styles.balanceLabel}>Total Expected Repayment</Text>
                        <Text style={[styles.balanceValue, { fontSize: 18, fontWeight: '500' }]}>{formatCurrency(loan.total_expected_repayment)}</Text>
                    </View>
                </View>

                {/* Next Repayment Info */}
                {nextPayment && (
                    <View style={[styles.summaryCard, { marginBottom: 20 }]}>
                        <Text style={styles.summaryTitle}>Next Repayment</Text>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
                            <View>
                                <Text style={styles.detailLabel}>Due Date</Text>
                                <Text style={[styles.detailValue, { color: nextPayment.status === 'Overdue' ? ACCENT_DANGER : THEME_PRIMARY }]}>
                                    {new Date(nextPayment.due_date).toLocaleDateString()}
                                </Text>
                            </View>
                            <View style={{ alignItems: 'flex-end' }}>
                                <Text style={styles.detailLabel}>Amount Due</Text>
                                <Text style={[styles.detailValue, { fontWeight: 'bold' }]}>
                                    {formatCurrency(nextPayment.scheduled_amount)}
                                </Text>
                            </View>
                        </View>
                    </View>
                )}
                
                {/* Investors List */}
                <Text style={styles.sectionTitle}>Investors ({loan.investors?.length || 0})</Text>
                <View style={styles.repaymentTable}>
                    <View style={styles.repaymentHeaderRow}>
                        <Text style={[styles.repaymentHeaderCell, { flex: 1.5, textAlign: 'left', paddingLeft: 15 }]}>Investor</Text>
                        <Text style={styles.repaymentHeaderCell}>Amount Funded</Text>
                    </View>
                    {loan.investors && loan.investors.length > 0 ? (
                        loan.investors.map((investor: Investor, index: number) => (
                            <View key={index} style={styles.investorRow}>
                                <Text style={[styles.investorCell, { flex: 1.5, fontWeight: '600' }]}>{investor.name}</Text>
                                <Text style={[styles.investorCell, { textAlign: 'center' }]}>{formatCurrency(investor.invested_amount, true)}</Text>
                            </View>
                        ))
                    ) : (
                         <Text style={styles.detailText}>No investors have funded this loan yet.</Text>
                    )}
                </View>

                {/* Repayment Schedule */}
                <Text style={styles.sectionTitle}>Full Repayment Schedule</Text>
                <View style={styles.repaymentTable}>
                    <View style={styles.repaymentHeaderRow}>
                        <Text style={[styles.repaymentHeaderCell, { flex: 0.5 }]}>#</Text>
                        <Text style={styles.repaymentHeaderCell}>Due Date</Text>
                        <Text style={styles.repaymentHeaderCell}>Amount</Text>
                        <Text style={styles.repaymentHeaderCell}>Status</Text>
                    </View>
                    {loan.repayment_schedule.map((item, index) => (
                        <View key={index} style={styles.repaymentRow}>
                            <Text style={[styles.repaymentCell, { flex: 0.5 }]}>{item.installment_number}</Text>
                            <Text style={styles.repaymentCell}>{new Date(item.due_date).toLocaleDateString()}</Text>
                            <Text style={[styles.repaymentCell, { fontWeight: '700' }]}>{formatCurrency(item.scheduled_amount)}</Text>
                            <Text style={[styles.repaymentCell, { color: getRepaymentStatusColor(item.status) }]}>
                                {item.status}
                            </Text>
                        </View>
                    ))}
                </View>
                
                <View style={{ height: 100 }} /> 
            </ScrollView>

            {isRepayable && (
                <View style={styles.bottomBar}>
                    <View style={styles.bottomBarInfo}>
                        <Text style={styles.bottomBarLabel}>Outstanding</Text>
                        <Text style={styles.bottomBarValue}>{formatCurrency(loan.outstanding_balance)}</Text>
                    </View>
                    <TouchableOpacity 
                        style={styles.repayButton} 
                        onPress={() => setIsRepaymentModalVisible(true)}
                    >
                        <Text style={styles.repayButtonText}>Repay Now</Text>
                    </TouchableOpacity>
                </View>
            )}
            
            <RepaymentModal 
                visible={isRepaymentModalVisible}
                onClose={() => setIsRepaymentModalVisible(false)}
                loan={loan}
                onRepaymentSuccess={onDataRefresh}
            />
            
            <Toast />
        </View>
    );
}

export default BorrowerLoanDetailScreen;