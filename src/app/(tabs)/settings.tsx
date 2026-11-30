import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { ErrorState } from '../../components/ErrorState';
import {
  clearAll,
  clearCustomers,
  createExternalMoney,
  getCatalogPlans,
  getCatalogPools,
  getExternalMoney,
  resetAllBooked,
  resetCycle,
} from '../../services/api';
import { colors } from '../../theme/colors';
import type { Adjustment, CatalogPlan, CatalogPool } from '../../types/api';

const formatMoney = (value: number): string =>
  `${new Intl.NumberFormat('en-US').format(Math.round(value))} EGP`;

const getDefaultMonths = () => {
  const now = new Date();
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  return { prevMonth: fmt(prev), newMonth: fmt(now) };
};

export default function SettingsScreen() {
  const defaults = getDefaultMonths();

  const [externalMoneyList, setExternalMoneyList] = useState<Adjustment[]>([]);
  const [pools, setPools] = useState<CatalogPool[]>([]);
  const [plans, setPlans] = useState<CatalogPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<unknown>(null);

  // External Money Form
  const [moneyInput, setMoneyInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [submittingMoney, setSubmittingMoney] = useState(false);

  // Billing Cycle Controls
  const [prevMonth, setPrevMonth] = useState(defaults.prevMonth);
  const [newMonth, setNewMonth] = useState(defaults.newMonth);
  const [resettingCycle, setResettingCycle] = useState(false);
  const [resettingBooked, setResettingBooked] = useState(false);

  // Collapsible Catalogs
  const [poolsExpanded, setPoolsExpanded] = useState(false);
  const [plansExpanded, setPlansExpanded] = useState(false);

  const [feedback, setFeedback] = useState<string | null>(null);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const [moneyData, poolsData, plansData] = await Promise.all([
        getExternalMoney(),
        getCatalogPools(),
        getCatalogPlans(),
      ]);
      setExternalMoneyList(moneyData);
      setPools(poolsData);
      setPlans(plansData);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAddExternalMoney = async () => {
    const amount = Number(moneyInput);
    if (!Number.isFinite(amount) || amount === 0) {
      setFeedback('Enter a valid non-zero amount.');
      return;
    }

    setSubmittingMoney(true);
    setFeedback(null);
    try {
      const updated = await createExternalMoney({
        money: amount,
        note: noteInput.trim() || undefined,
      });
      setExternalMoneyList(updated);
      setMoneyInput('');
      setNoteInput('');
      setFeedback('External money entry saved.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to save entry');
    } finally {
      setSubmittingMoney(false);
    }
  };

  const handleResetCycle = async () => {
    if (!prevMonth.trim() || !newMonth.trim()) {
      setFeedback('Both prevMonth and newMonth (YYYY-MM) are required.');
      return;
    }
    setResettingCycle(true);
    setFeedback(null);
    try {
      const res = await resetCycle({
        prevMonth: prevMonth.trim(),
        newMonth: newMonth.trim(),
      });
      setFeedback(
        `Cycle reset: ${res.carryovers.length} carryovers, ${res.ledgerCount} ledgers.`,
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Reset cycle failed');
    } finally {
      setResettingCycle(false);
    }
  };

  const handleResetAllBooked = () => {
    Alert.alert(
      'Reset All to Booked',
      'Set all current-cycle customer ledgers back to Booked?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: async () => {
            setResettingBooked(true);
            setFeedback(null);
            try {
              const res = await resetAllBooked();
              setFeedback(`Updated ${res.updatedCount} ledgers to Booked.`);
            } catch (err) {
              setFeedback(
                err instanceof Error ? err.message : 'Bulk reset failed',
              );
            } finally {
              setResettingBooked(false);
            }
          },
        },
      ],
    );
  };

  const handleClearCustomers = () => {
    Alert.alert(
      'Clear All Customers',
      'This will permanently delete all customers, plans, ledgers, and settlements. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear Customers',
          style: 'destructive',
          onPress: async () => {
            try {
              await clearCustomers();
              setFeedback('All customers cleared.');
            } catch (err) {
              setFeedback(
                err instanceof Error ? err.message : 'Clear customers failed',
              );
            }
          },
        },
      ],
    );
  };

  const handleWipeAllData = () => {
    Alert.alert(
      'Wipe All Data',
      'This will permanently wipe all owners, pools, customers, and adjustments. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Wipe All',
          style: 'destructive',
          onPress: async () => {
            try {
              await clearAll();
              setExternalMoneyList([]);
              setFeedback('All data wiped.');
            } catch (err) {
              setFeedback(
                err instanceof Error ? err.message : 'Wipe all data failed',
              );
            }
          },
        },
      ],
    );
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.purple} />
      </View>
    );
  }

  if (error) {
    return <ErrorState error={error} onRetry={() => loadData()} />;
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadData(true)}
          tintColor={colors.purple}
        />
      }
    >
      {feedback ? (
        <View style={styles.feedbackBanner}>
          <Text style={styles.feedbackText}>{feedback}</Text>
        </View>
      ) : null}

      {/* General External Money */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>General External Money</Text>
        </View>
        <View style={styles.cardBody}>
          <View style={styles.rowInputs}>
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="Amount (EGP)"
              placeholderTextColor={colors.textSecondary}
              keyboardType="numeric"
              value={moneyInput}
              onChangeText={setMoneyInput}
            />
            <TextInput
              style={[styles.input, { flex: 2 }]}
              placeholder="Note (optional)"
              placeholderTextColor={colors.textSecondary}
              value={noteInput}
              onChangeText={setNoteInput}
            />
          </View>
          <Pressable
            style={styles.primaryButton}
            onPress={handleAddExternalMoney}
            disabled={submittingMoney}
          >
            {submittingMoney ? (
              <ActivityIndicator size="small" color={colors.textPrimary} />
            ) : (
              <Text style={styles.primaryButtonText}>Add Entry</Text>
            )}
          </Pressable>

          {externalMoneyList.length > 0 ? (
            <View style={styles.historyList}>
              {externalMoneyList.map((item) => (
                <View key={item.id} style={styles.historyRow}>
                  <Text style={styles.historyNote} numberOfLines={1}>
                    {item.note || 'External adjustment'}
                  </Text>
                  <Text style={styles.historyAmount}>
                    {formatMoney(item.money)}
                  </Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={styles.mutedText}>No external money entries yet.</Text>
          )}
        </View>
      </View>

      {/* Billing Cycle Controls */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Billing Cycle Controls</Text>
        </View>
        <View style={styles.cardBody}>
          <Text style={styles.mutedText}>
            Carry over unused pool GB from the previous month and generate
            ledgers for the new billing cycle (YYYY-MM).
          </Text>
          <View style={styles.rowInputs}>
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="Prev (YYYY-MM)"
              placeholderTextColor={colors.textSecondary}
              value={prevMonth}
              onChangeText={setPrevMonth}
            />
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="New (YYYY-MM)"
              placeholderTextColor={colors.textSecondary}
              value={newMonth}
              onChangeText={setNewMonth}
            />
          </View>
          <Pressable
            style={styles.primaryButton}
            onPress={handleResetCycle}
            disabled={resettingCycle}
          >
            {resettingCycle ? (
              <ActivityIndicator size="small" color={colors.textPrimary} />
            ) : (
              <Text style={styles.primaryButtonText}>Reset Monthly Cycle</Text>
            )}
          </Pressable>

          <Pressable
            style={styles.secondaryButton}
            onPress={handleResetAllBooked}
            disabled={resettingBooked}
          >
            {resettingBooked ? (
              <ActivityIndicator size="small" color={colors.textPrimary} />
            ) : (
              <Text style={styles.secondaryButtonText}>Reset All to Booked</Text>
            )}
          </Pressable>
        </View>
      </View>

      {/* Collapsible Read-Only Catalogs */}
      <View style={styles.card}>
        <Pressable
          style={styles.cardHeader}
          onPress={() => setPoolsExpanded((v) => !v)}
        >
          <Text style={styles.cardTitle}>WE Gold Pools ({pools.length})</Text>
          {poolsExpanded ? (
            <ChevronUp color={colors.textSecondary} size={18} />
          ) : (
            <ChevronDown color={colors.textSecondary} size={18} />
          )}
        </Pressable>
        {poolsExpanded && (
          <View style={styles.cardBody}>
            {pools.map((p) => (
              <View key={p.id} style={styles.catalogRow}>
                <Text style={styles.catalogTitle}>{p.name}</Text>
                <Text style={styles.catalogMeta}>
                  {p.totalGb} GB · {p.totalMinutes} Min · {p.maxSlots} Slots ·{' '}
                  {p.price} {p.currency}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>

      <View style={styles.card}>
        <Pressable
          style={styles.cardHeader}
          onPress={() => setPlansExpanded((v) => !v)}
        >
          <Text style={styles.cardTitle}>
            Retail Customer Plans ({plans.length})
          </Text>
          {plansExpanded ? (
            <ChevronUp color={colors.textSecondary} size={18} />
          ) : (
            <ChevronDown color={colors.textSecondary} size={18} />
          )}
        </Pressable>
        {plansExpanded && (
          <View style={styles.cardBody}>
            {plans.map((pl) => (
              <View key={pl.id} style={styles.catalogRow}>
                <Text style={styles.catalogTitle}>{pl.name}</Text>
                <Text style={styles.catalogMeta}>
                  {pl.totalGb} GB · {pl.totalMinutes} Min · {pl.price}{' '}
                  {pl.currency}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Danger Zone */}
      <View style={[styles.card, styles.dangerCard]}>
        <View style={styles.cardHeader}>
          <Text style={[styles.cardTitle, styles.dangerTitle]}>Danger Zone</Text>
        </View>
        <View style={styles.cardBody}>
          <Pressable
            style={styles.dangerButton}
            onPress={handleClearCustomers}
          >
            <Text style={styles.dangerButtonText}>Clear All Customers</Text>
          </Pressable>
          <Pressable style={styles.dangerButton} onPress={handleWipeAllData}>
            <Text style={styles.dangerButtonText}>Wipe All Data</Text>
          </Pressable>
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
    paddingBottom: 32,
  },
  centered: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  feedbackBanner: {
    backgroundColor: 'rgba(139, 92, 246, 0.16)',
    borderWidth: 1,
    borderColor: colors.purple,
    borderRadius: 10,
    padding: 12,
  },
  feedbackText: {
    fontSize: 13,
    color: colors.textPrimary,
    fontWeight: '600',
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
  cardBody: {
    padding: 14,
    gap: 10,
  },
  rowInputs: {
    flexDirection: 'row',
    gap: 8,
  },
  input: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.textPrimary,
  },
  primaryButton: {
    backgroundColor: colors.purple,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  secondaryButton: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  historyList: {
    gap: 8,
    marginTop: 4,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  historyNote: {
    flex: 1,
    fontSize: 13,
    color: colors.textSecondary,
  },
  historyAmount: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.gold,
  },
  mutedText: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  catalogRow: {
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 2,
  },
  catalogTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  catalogMeta: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  dangerCard: {
    borderColor: 'rgba(248, 113, 113, 0.4)',
  },
  dangerTitle: {
    color: '#F87171',
  },
  dangerButton: {
    backgroundColor: 'rgba(248, 113, 113, 0.12)',
    borderWidth: 1,
    borderColor: '#F87171',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  dangerButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#F87171',
  },
});
