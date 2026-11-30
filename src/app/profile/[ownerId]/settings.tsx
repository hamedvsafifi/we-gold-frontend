import { useFocusEffect, useRouter } from 'expo-router';
import { Minus, Plus, Trash2 } from 'lucide-react-native';
import { useCallback, useState } from 'react';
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

import { useOwnerId } from './_layout';
import { ErrorState } from '../../../components/ErrorState';
import {
  createOwnerPoolAdjustment,
  deleteAdjustment,
  deleteOwner,
  getCatalogPools,
  getOwnerPoolAdjustments,
  getProfileStatsByOwner,
  setOwnerPool,
  updateOwner,
  updateOwnerPool,
} from '../../../services/api';
import { colors } from '../../../theme/colors';
import type {
  Adjustment,
  CatalogPool,
  ProfileStats,
} from '../../../types/api';

export default function ProfileSettingsScreen() {
  const router = useRouter();
  const ownerId = useOwnerId();
  const numericOwnerId = Number(ownerId);

  const [stats, setStats] = useState<ProfileStats | null>(null);
  const [catalogPools, setCatalogPools] = useState<CatalogPool[]>([]);
  const [adjustments, setAdjustments] = useState<Adjustment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);

  // Per-Pool Adjustment Form
  const [adjGb, setAdjGb] = useState('');
  const [adjMoney, setAdjMoney] = useState('');
  const [adjNote, setAdjNote] = useState('');
  const [submittingAdj, setSubmittingAdj] = useState(false);

  // Owner Account Form
  const [ownerName, setOwnerName] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [savingOwner, setSavingOwner] = useState(false);

  const loadData = useCallback(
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
      setErrorBanner(null);
      setLoadError(null);

      try {
        const [statsData, poolsData] = await Promise.all([
          getProfileStatsByOwner(numericOwnerId),
          getCatalogPools().catch(() => [] as CatalogPool[]),
        ]);
        setStats(statsData);
        setCatalogPools(poolsData);
        setOwnerName(statsData.ownerName);
        setOwnerPhone(statsData.phoneNumber);

        if (statsData.ownerPoolId) {
          const adjData = await getOwnerPoolAdjustments(
            Number(statsData.ownerPoolId),
          ).catch(() => [] as Adjustment[]);
          setAdjustments(adjData);
        } else {
          setAdjustments([]);
        }
      } catch (err) {
        setLoadError(err);
        setErrorBanner(
          err instanceof Error ? err.message : 'Failed to load settings',
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [numericOwnerId, ownerId],
  );

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  const handleSelectPool = async (poolId: number) => {
    setErrorBanner(null);
    setFeedback(null);
    try {
      if (stats?.hasPool) {
        await updateOwnerPool(numericOwnerId, { poolId });
      } else {
        await setOwnerPool(numericOwnerId, { poolId });
      }
      setFeedback('Pool tier updated.');
      await loadData(true);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Cannot change pool tier',
      );
    }
  };

  const handleExtraSlotStep = async (delta: 1 | -1) => {
    if (!stats?.ownerPoolId) return;
    const maxExtraSlots = Math.max(
      0,
      (stats.maxSlots ?? 6) - (stats.baseSlots ?? 0),
    );
    const nextExtra = stats.extraSlots + delta;
    if (nextExtra < 0 || nextExtra > maxExtraSlots) return;

    setErrorBanner(null);
    setFeedback(null);
    try {
      await createOwnerPoolAdjustment(Number(stats.ownerPoolId), {
        kind: 'addon',
        slots: delta,
        money: delta * 10,
        note: delta > 0 ? 'Added extra family slot' : 'Removed extra family slot',
      });
      await loadData(true);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Failed to update extra slots',
      );
    }
  };

  const handleAddAdjustment = async () => {
    if (!stats?.ownerPoolId) return;
    const gb = Number(adjGb) || 0;
    const money = Number(adjMoney) || 0;
    if (gb === 0 && money === 0) {
      setErrorBanner('Enter GB or Money for the adjustment.');
      return;
    }

    setSubmittingAdj(true);
    setErrorBanner(null);
    try {
      await createOwnerPoolAdjustment(Number(stats.ownerPoolId), {
        kind: 'addon',
        gb,
        money,
        note: adjNote.trim() || undefined,
      });
      setAdjGb('');
      setAdjMoney('');
      setAdjNote('');
      setFeedback('Adjustment added.');
      await loadData(true);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Failed to add adjustment',
      );
    } finally {
      setSubmittingAdj(false);
    }
  };

  const handleDeleteAdjustment = async (id: number) => {
    try {
      await deleteAdjustment(id);
      await loadData(true);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Failed to delete adjustment',
      );
    }
  };

  const handleSaveOwner = async () => {
    if (!ownerName.trim() || !ownerPhone.trim()) {
      setErrorBanner('Owner name and phone number are required.');
      return;
    }
    setSavingOwner(true);
    setErrorBanner(null);
    try {
      await updateOwner(numericOwnerId, {
        name: ownerName.trim(),
        phoneNumber: ownerPhone.trim(),
      });
      setFeedback('Owner account updated.');
      await loadData(true);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Failed to update owner',
      );
    } finally {
      setSavingOwner(false);
    }
  };

  const handleDeleteProfile = () => {
    Alert.alert(
      'Delete Profile',
      'Are you sure you want to delete this owner profile?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteOwner(numericOwnerId);
              router.replace('/(tabs)' as never);
            } catch (err) {
              setErrorBanner(
                err instanceof Error ? err.message : 'Failed to delete profile',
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

  if (loadError && !stats) {
    return <ErrorState error={loadError} onRetry={() => loadData()} />;
  }

  const maxExtraSlots = stats
    ? Math.max(0, (stats.maxSlots ?? 6) - (stats.baseSlots ?? 0))
    : 0;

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
      {errorBanner ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorBannerText}>{errorBanner}</Text>
        </View>
      ) : null}

      {feedback ? (
        <View style={styles.feedbackBanner}>
          <Text style={styles.feedbackText}>{feedback}</Text>
        </View>
      ) : null}

      {/* Main Pool Tier Selector */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Main Pool Tier</Text>
        </View>
        <View style={styles.cardBody}>
          {catalogPools.map((pool) => {
            const isCurrent = stats?.poolName === pool.name;
            return (
              <Pressable
                key={pool.id}
                style={[styles.poolRow, isCurrent && styles.poolRowActive]}
                onPress={() => handleSelectPool(pool.id)}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.poolTitle}>{pool.name}</Text>
                  <Text style={styles.poolMeta}>
                    {pool.totalGb} GB · {pool.totalMinutes} Min · {pool.price}{' '}
                    {pool.currency}
                  </Text>
                </View>
                {isCurrent ? (
                  <Text style={styles.activeTag}>Active</Text>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Extra Family Slots */}
      {stats?.hasPool ? (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>
              {`Extra Family Slots (±10 EGP / slot, max ${maxExtraSlots} extra · ${stats.baseSlots + stats.extraSlots}/${stats.maxSlots} total)`}
            </Text>
          </View>
          <View style={styles.stepperRow}>
            <Pressable
              style={styles.stepperButton}
              onPress={() => handleExtraSlotStep(-1)}
              disabled={stats.extraSlots <= 0}
            >
              <Minus color={colors.textPrimary} size={18} />
            </Pressable>
            <Text style={styles.stepperValue}>
              {stats.extraSlots} / {maxExtraSlots}
            </Text>
            <Pressable
              style={styles.stepperButton}
              onPress={() => handleExtraSlotStep(1)}
              disabled={stats.extraSlots >= maxExtraSlots}
            >
              <Plus color={colors.textPrimary} size={18} />
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* Per-Pool Adjustments */}
      {stats?.ownerPoolId ? (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Per-Pool Adjustments</Text>
          </View>
          <View style={styles.cardBody}>
            <View style={styles.rowInputs}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="GB"
                placeholderTextColor={colors.textSecondary}
                keyboardType="numeric"
                value={adjGb}
                onChangeText={setAdjGb}
              />
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="Money (EGP)"
                placeholderTextColor={colors.textSecondary}
                keyboardType="numeric"
                value={adjMoney}
                onChangeText={setAdjMoney}
              />
            </View>
            <TextInput
              style={styles.input}
              placeholder="Note (optional)"
              placeholderTextColor={colors.textSecondary}
              value={adjNote}
              onChangeText={setAdjNote}
            />
            <Pressable
              style={styles.primaryButton}
              onPress={handleAddAdjustment}
              disabled={submittingAdj}
            >
              {submittingAdj ? (
                <ActivityIndicator size="small" color={colors.textPrimary} />
              ) : (
                <Text style={styles.primaryButtonText}>Add Adjustment</Text>
              )}
            </Pressable>

            {adjustments.map((adj) => (
              <View key={adj.id} style={styles.adjRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.adjTitle}>
                    {adj.kind.toUpperCase()} · {adj.gb} GB · {adj.money} EGP
                  </Text>
                  {adj.note ? (
                    <Text style={styles.adjNote}>{adj.note}</Text>
                  ) : null}
                </View>
                <Pressable
                  onPress={() => handleDeleteAdjustment(adj.id)}
                  hitSlop={8}
                >
                  <Trash2 color="#F87171" size={18} />
                </Pressable>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {/* Owner Account */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Owner Account</Text>
        </View>
        <View style={styles.cardBody}>
          <TextInput
            style={styles.input}
            placeholder="Owner Name"
            placeholderTextColor={colors.textSecondary}
            value={ownerName}
            onChangeText={setOwnerName}
          />
          <TextInput
            style={styles.input}
            placeholder="Phone Number"
            placeholderTextColor={colors.textSecondary}
            keyboardType="phone-pad"
            value={ownerPhone}
            onChangeText={setOwnerPhone}
          />
          <Pressable
            style={styles.primaryButton}
            onPress={handleSaveOwner}
            disabled={savingOwner}
          >
            {savingOwner ? (
              <ActivityIndicator size="small" color={colors.textPrimary} />
            ) : (
              <Text style={styles.primaryButtonText}>Save Account</Text>
            )}
          </Pressable>
          <Pressable style={styles.dangerButton} onPress={handleDeleteProfile}>
            <Text style={styles.dangerButtonText}>Delete Profile</Text>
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
  errorBanner: {
    backgroundColor: 'rgba(248, 113, 113, 0.14)',
    borderWidth: 1,
    borderColor: '#F87171',
    borderRadius: 10,
    padding: 12,
  },
  errorBannerText: {
    fontSize: 13,
    color: '#F87171',
    fontWeight: '600',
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
  poolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  poolRowActive: {
    borderColor: colors.gold,
    backgroundColor: 'rgba(234, 179, 8, 0.08)',
  },
  poolTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  poolMeta: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  activeTag: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.gold,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
  },
  stepperButton: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: colors.purple,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperValue: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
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
  adjRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 8,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  adjTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  adjNote: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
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
