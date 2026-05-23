// File: app/(tabs)/activity.tsx

import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { Feather, Ionicons } from '@expo/vector-icons';

// --- Mock Data ---
const ACTIVITY_FEED = [
  { id: 'a1', type: 'investment', icon: 'trending-up', text: 'Investment of $1,500 successfully allocated to Small Business Loan.', time: '5 minutes ago' },
  { id: 'a2', type: 'payment', icon: 'arrow-down-circle', text: 'Payment of $150 received for Loan ID L-90210.', time: '2 hours ago' },
  { id: 'a3', type: 'alert', icon: 'alert-circle', text: 'High Risk Alert: Loan ID C-5544 is 3 days past due.', time: 'Yesterday' },
  { id: 'a4', type: 'system', icon: 'settings', text: 'Your monthly investment statement is ready to view.', time: '2 days ago' },
];

// --- Custom Components ---

const ActivityItem = ({ item }) => {
    const iconColor = item.type === 'alert' ? '#D32F2F' : (item.type === 'payment' ? '#00796B' : '#333333');
    
    return (
        <View style={styles.activityItemContainer}>
            <Ionicons name={`${item.icon}-outline`} size={24} color={iconColor} style={styles.activityItemIcon} />
            <View style={styles.activityItemText}>
                <Text style={styles.activityItemTime}>{item.time}</Text>
                <Text style={styles.activityItemDescription}>{item.text}</Text>
            </View>
        </View>
    );
}

// --- Main Screen Component ---

export default function ActivityScreen() {
  return (
    <View style={styles.fullScreen}>
        <View style={styles.header}>
            <Text style={styles.headerTitle}>Activity Feed</Text>
            <Feather name="filter" size={24} color="#00796B" />
        </View>

        <ScrollView contentContainerStyle={styles.container}>
            <Text style={styles.sectionTitle}>Recent Notifications</Text>
            
            {ACTIVITY_FEED.map(item => (
                <ActivityItem key={item.id} item={item} />
            ))}

            {ACTIVITY_FEED.length === 0 && (
                <Text style={styles.emptyText}>You have no recent activity.</Text>
            )}
        </ScrollView>
    </View>
  );
}

// --- Styles ---

const styles = StyleSheet.create({
  fullScreen: {
    flex: 1,
    backgroundColor: '#F5F7FA',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    paddingTop: 50,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EEEEEE',
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#333333',
  },
  container: {
    paddingHorizontal: 20,
    paddingVertical: 15,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#333333',
    marginBottom: 15,
  },
  activityItemContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FFFFFF',
    padding: 15,
    borderRadius: 10,
    marginBottom: 10,
    borderLeftWidth: 3,
    borderLeftColor: '#00796B',
  },
  activityItemIcon: {
    marginRight: 15,
    marginTop: 2,
  },
  activityItemText: {
    flex: 1,
  },
  activityItemTime: {
    fontSize: 12,
    color: '#999999',
    marginBottom: 2,
  },
  activityItemDescription: {
    fontSize: 15,
    color: '#333333',
    lineHeight: 20,
  },
  emptyText: {
    textAlign: 'center',
    marginTop: 50,
    fontSize: 16,
    color: '#666666',
  }
});