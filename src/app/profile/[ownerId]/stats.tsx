import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useOwnerId } from './_layout';
import { ErrorState } from '../../../components/ErrorState';
import { getProfileStatsByOwner } from '../../../services/api';
import { colors } from '../../../theme/colors';
import type { ProfileStats } from '../../../types/api';

const formatMoney = (value: number): string =>
  `${new Intl.NumberFormat('en-US').format(Math.round(value))} EGP`;

export default function ProfileStatsScreen() {
  const ownerId = useOwnerId();
  const numericOwnerId = Number(ownerId);

  const [stats, setStats] = useState<ProfileStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const loadStats = useCallback(
    async (isRefresh = false) => {
      if (!ownerId || !Number.isFinite(numericOwnerId)) {
        setLoading(false);
        setRefreshing(false);
        return;
      }
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);
      try {
        const data = await getProfileStatsByOwner(numericOwnerId);
        setStats(data);
      } catch (err) {
        setError(err);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [numericOwnerId, ownerId],
  );

  useFocusEffect(
    useCallback(() => {
      loadStats();
    }, [loadStats]),
  );

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.purple} />
      </View>
    );
  }

  if (error || !stats) {
    return (
      <ErrorState
        error={error ?? 'Stats unavailable'}
        onRetry={() => loadStats()}
      />
    );
  }

  const rawPoolCost = stats.poolBaseCost;
  const customersMoney = stats.expectedRevenue;
  const subRevenue = customersMoney - rawPoolCost;
  const addonAndSlotCosts = stats.extraSlotsCost + stats.poolAdjustmentsMoney;
  const totalAfterAddons = subRevenue - addonAndSlotCosts;
  const superTotalMoney = stats.expectedNetProfit;

  const waterfallRows = [
    { label: 'Raw Pool Cost', value: rawPoolCost, highlight: false },
    { label: 'Customers Money', value: customersMoney, highlight: false },
    { label: 'Sub Revenue', value: subRevenue, highlight: true },
    { label: 'Addon & Slot Costs', value: addonAndSlotCosts, highlight: false },
    {
      label: 'Total Money (After Addons & Slots)',
      value: totalAfterAddons,
      highlight: true,
    },
    { label: 'Super Total Money', value: superTotalMoney, highlight: true },
  ];

  const ledgerBuckets = [
    { label: 'Collected', bucket: stats.paidSummary },
    { label: 'Booked', bucket: stats.booked },
    { label: 'Verified', bucket: stats.verified },
    { label: 'Prepaid', bucket: stats.prepaid },
    { label: 'Active', bucket: stats.active },
    { label: 'Owed', bucket: stats.owed },
  ];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadStats(true)}
          tintColor={colors.purple}
        />
      }
    >
      {/* Financial Waterfall Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Financial Waterfall</Text>
        </View>
        <View style={styles.waterfallBody}>
          {waterfallRows.map((row) => (
            <View
              key={row.label}
              style={[
                styles.waterfallRow,
                row.highlight && styles.waterfallRowHighlight,
              ]}
            >
              <Text
                style={[
                  styles.waterfallLabel,
                  row.highlight && styles.waterfallLabelHighlight,
                ]}
              >
                {row.label}
              </Text>
              <Text
                style={[
                  styles.waterfallValue,
                  row.highlight && styles.waterfallValueHighlight,
                ]}
              >
                {formatMoney(row.value)}
              </Text>
            </View>
          ))}
        </View>
      </View>

      {/* Payment status breakdown + backend-computed collected totals */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Payment Statuses & Collections</Text>
        </View>
        <View style={styles.ledgerGrid}>
          {ledgerBuckets.map((item) => (
            <View
              key={item.label}
              style={[
                styles.ledgerCell,
                item.label === 'Collected' && styles.ledgerCellHighlight,
              ]}
            >
              <Text style={styles.ledgerLabel}>{item.label}</Text>
              <Text style={styles.ledgerCount}>
                {item.bucket.count} customers
              </Text>
              <Text style={styles.ledgerAmount}>
                {formatMoney(item.bucket.amount)}
              </Text>
            </View>
          ))}
        </View>
      </View>

      {/* Plan Breakdown Pills */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Plan Breakdown</Text>
        </View>
        <View style={styles.pillsContainer}>
          {stats.planBreakdown.length === 0 ? (
            <Text style={styles.emptyText}>No active plans yet.</Text>
          ) : (
            stats.planBreakdown.map((plan) => (
              <View
                key={`${plan.planId ?? 'c'}-${plan.allocatedGb}`}
                style={styles.planPill}
              >
                <Text style={styles.planPillTitle}>
                  {plan.planName} ({plan.allocatedGb} GB)
                </Text>
                <Text style={styles.planPillMeta}>
                  {plan.count} · {formatMoney(plan.totalRevenue)}
                </Text>
              </View>
            ))
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: 16,
    gap: 14,
    paddingBottom: 28,
  },
  centered: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  errorText: {
    fontSize: 14,
    color: '#F87171',
    textAlign: 'center',
    marginBottom: 12,
  },
  retryButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: colors.purple,
  },
  retryText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  cardHeader: {
    backgroundColor: colors.cardHeader,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  waterfallBody: {
    padding: 14,
    gap: 8,
  },
  waterfallRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  waterfallRowHighlight: {
    borderColor: 'rgba(234, 179, 8, 0.4)',
    backgroundColor: 'rgba(234, 179, 8, 0.08)',
  },
  waterfallLabel: {
    flex: 1,
    fontSize: 13,
    color: colors.textSecondary,
  },
  waterfallLabelHighlight: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  waterfallValue: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  waterfallValueHighlight: {
    color: colors.gold,
  },
  ledgerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 10,
    gap: 10,
  },
  ledgerCell: {
    width: '48%',
    backgroundColor: colors.bg,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    gap: 4,
  },
  ledgerCellHighlight: {
    borderColor: 'rgba(234, 179, 8, 0.4)',
    backgroundColor: 'rgba(234, 179, 8, 0.08)',
  },
  ledgerLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  ledgerCount: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  ledgerAmount: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.purpleLight,
    marginTop: 2,
  },
  pillsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 14,
    gap: 8,
  },
  planPill: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  planPillTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  planPillMeta: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  emptyText: {
    fontSize: 13,
    color: colors.textSecondary,
  },
});
