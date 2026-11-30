import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { LinearProgressBar } from '../../components/LinearProgressBar';
import { ErrorState } from '../../components/ErrorState';
import { getOverviewStats } from '../../services/api';
import { colors } from '../../theme/colors';
import type { OverviewStats } from '../../types/api';

const formatMoney = (value: number): string =>
  `${new Intl.NumberFormat('en-US').format(Math.round(value))} EGP`;

const formatNumber = (value: number): string =>
  new Intl.NumberFormat('en-US').format(Math.round(value));

export default function StatsScreen() {
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const loadStats = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const data = await getOverviewStats();
      setStats(data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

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
        error={error ?? 'No stats available'}
        onRetry={() => loadStats()}
      />
    );
  }

  const rawCost = stats.totalPoolBaseCost;
  const customersMoney = stats.inPoolExpectedRevenue;
  const subRevenue = customersMoney - rawCost;
  const addonAndSlotCosts =
    stats.totalExtraSlotsCost + stats.poolSpecificAdjustmentsMoney;
  const totalAfterAddonsAndSlots = subRevenue - addonAndSlotCosts;
  const externalCustomerMoney = stats.traderExpectedRevenue;
  const superTotalMoney = stats.overallExpectedNetProfit;

  const waterfallRows = [
    { label: '1. Raw Cost', value: rawCost, highlight: false },
    { label: '2. Customers Money', value: customersMoney, highlight: false },
    { label: '3. Sub Revenue', value: subRevenue, highlight: true },
    { label: '4. Addon & Slot Costs', value: addonAndSlotCosts, highlight: false },
    {
      label: '5. Total Money (After Addons & Slots)',
      value: totalAfterAddonsAndSlots,
      highlight: true,
    },
    {
      label: '6. External Customer Money',
      value: externalCustomerMoney,
      highlight: false,
    },
    { label: '7. Super Total Money', value: superTotalMoney, highlight: true },
  ];

  const ledgerCards = [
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
      {/* Global Quota Summary Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Global Quota Summary</Text>
          <Text style={styles.cardMeta}>
            {stats.profilesWithPoolCount} / {stats.totalProfiles} Pools Active
          </Text>
        </View>
        <View style={styles.cardBody}>
          <LinearProgressBar
            label="Data"
            used={stats.totalUsedGb}
            total={stats.totalPoolGbCapacity}
            valueSuffix="GB"
          />
          <LinearProgressBar
            label="Minutes"
            used={stats.totalUsedMinutes}
            total={stats.totalBaseMinutes}
            valueSuffix="min"
          />
          <LinearProgressBar
            label="Slots"
            used={stats.totalUsedSlots}
            total={stats.totalActiveSlots}
          />
        </View>
      </View>

      {/* Payment status breakdown + backend-computed collected totals */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Payment Status & Collections</Text>
        </View>
        <View style={styles.ledgerGrid}>
          {ledgerCards.map((item) => (
            <View
              key={item.label}
              style={[
                styles.ledgerCell,
                item.label === 'Collected' && styles.ledgerCellHighlight,
              ]}
            >
              <Text style={styles.ledgerLabel}>{item.label}</Text>
              <Text style={styles.ledgerCount}>
                {formatNumber(item.bucket.count)} customers
              </Text>
              <Text style={styles.ledgerAmount}>
                {formatMoney(item.bucket.amount)}
              </Text>
            </View>
          ))}
        </View>
      </View>

      {/* 7-Step Financial Waterfall Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>7-Step Financial Waterfall</Text>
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
                key={`${plan.planId ?? 'custom'}-${plan.planName}-${plan.allocatedGb}`}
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  cardMeta: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  cardBody: {
    padding: 14,
    gap: 12,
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
});
