import { useRouter } from 'expo-router';
import { Plus, X } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { ErrorState } from '../../components/ErrorState';
import { LinearProgressBar } from '../../components/LinearProgressBar';
import {
  createOwner,
  getCatalogPools,
  getOwners,
  getProfileStats,
  setOwnerPool,
} from '../../services/api';
import { colors } from '../../theme/colors';
import type {
  CatalogPool,
  OwnerWithActivePool,
  ProfileStats,
} from '../../types/api';

const formatMoney = (value: number): string =>
  `${new Intl.NumberFormat('en-US').format(Math.round(value))} EGP`;

export default function HomeScreen() {
  const router = useRouter();
  const [owners, setOwners] = useState<OwnerWithActivePool[]>([]);
  const [statsByOwnerId, setStatsByOwnerId] = useState<Record<string, ProfileStats>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const [modalVisible, setModalVisible] = useState(false);
  const [catalogPools, setCatalogPools] = useState<CatalogPool[]>([]);
  const [loadingPools, setLoadingPools] = useState(false);
  const [name, setName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [selectedPoolId, setSelectedPoolId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const [ownersData, statsData] = await Promise.all([
        getOwners(),
        getProfileStats().catch(() => [] as ProfileStats[]),
      ]);
      setOwners(ownersData);

      const map: Record<string, ProfileStats> = {};
      for (const item of statsData) {
        map[String(item.ownerId)] = item;
      }
      setStatsByOwnerId(map);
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

  const openCreateModal = async () => {
    setName('');
    setPhoneNumber('');
    setSelectedPoolId(null);
    setFormError(null);
    setModalVisible(true);

    if (catalogPools.length === 0) {
      setLoadingPools(true);
      try {
        const pools = await getCatalogPools();
        setCatalogPools(pools);
      } catch {
        // Optional pool selection; ignore if catalog fails to load
      } finally {
        setLoadingPools(false);
      }
    }
  };

  const handleCreateOwner = async () => {
    const trimmedName = name.trim();
    const trimmedPhone = phoneNumber.trim();
    if (!trimmedName || !trimmedPhone) {
      setFormError('Name and phone number are required.');
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const created = await createOwner({
        name: trimmedName,
        phoneNumber: trimmedPhone,
      });

      if (selectedPoolId !== null) {
        await setOwnerPool(created.id, { poolId: selectedPoolId });
      }

      setModalVisible(false);
      await loadData(true);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create profile');
    } finally {
      setSubmitting(false);
    }
  };

  const renderProfileCard = ({ item }: { item: OwnerWithActivePool }) => {
    const pool = item.activePool;
    const stats = statsByOwnerId[String(item.id)];

    const usedGb = pool?.usedGb ?? stats?.usedGb ?? 0;
    const totalGb = pool?.totalAvailableGb ?? stats?.totalAvailableGb ?? 0;
    const usedMinutes = pool?.usedMinutes ?? stats?.usedMinutes ?? 0;
    const totalMinutes = pool?.allocatedMinutes ?? stats?.baseMinutes ?? 0;
    const usedSlots = pool?.usedSlots ?? stats?.usedSlots ?? 0;
    const totalSlots = pool?.activeSlots ?? stats?.activeSlots ?? 0;

    const customersMoney = stats?.expectedRevenue ?? 0;
    const rawPoolCost = pool?.totalMonthlyCost ?? stats?.totalPoolCost ?? 0;
    const netProfit = stats?.expectedNetProfit ?? customersMoney - rawPoolCost;

    const tierLabel = pool?.pool?.name ?? (pool ? 'Active Pool' : 'No Pool');

    return (
      <Pressable
        style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
        onPress={() => router.push(`/profile/${item.id}` as never)}
      >
        <View style={styles.cardHeader}>
          <View style={styles.cardHeaderLeft}>
            <Text style={styles.ownerName} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={styles.ownerPhone} numberOfLines={1}>
              {item.phoneNumber}
            </Text>
          </View>
          <View style={[styles.tierBadge, !pool && styles.tierBadgeMuted]}>
            <Text style={[styles.tierBadgeText, !pool && styles.tierBadgeTextMuted]}>
              {tierLabel}
            </Text>
          </View>
        </View>

        <View style={styles.cardBody}>
          <LinearProgressBar
            label="Data"
            used={usedGb}
            total={totalGb}
            valueSuffix="GB"
          />
          <LinearProgressBar
            label="Minutes"
            used={usedMinutes}
            total={totalMinutes}
            valueSuffix="min"
          />
          <LinearProgressBar
            label="Slots"
            used={usedSlots}
            total={totalSlots}
          />
        </View>

        <View style={styles.moneyStrip}>
          <View style={styles.moneyCol}>
            <Text style={styles.moneyLabel}>Customers Money</Text>
            <Text style={styles.moneyValue}>{formatMoney(customersMoney)}</Text>
          </View>
          <View style={styles.moneyCol}>
            <Text style={styles.moneyLabel}>Raw Pool Cost</Text>
            <Text style={styles.moneyValue}>{formatMoney(rawPoolCost)}</Text>
          </View>
          <View style={styles.moneyCol}>
            <Text style={styles.moneyLabel}>Net Profit</Text>
            <Text style={[styles.moneyValue, styles.netProfitValue]}>
              {formatMoney(netProfit)}
            </Text>
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Profiles</Text>
        <Pressable
          style={({ pressed }) => [styles.addButton, pressed && styles.addButtonPressed]}
          onPress={openCreateModal}
          accessibilityLabel="Create owner profile"
        >
          <Plus color={colors.textPrimary} size={20} />
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.purple} />
        </View>
      ) : error ? (
        <ErrorState error={error} onRetry={() => loadData()} />
      ) : (
        <FlatList
          data={owners}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderProfileCard}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadData(true)}
              tintColor={colors.purple}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>No Profiles Yet</Text>
              <Text style={styles.emptySubtitle}>
                Tap the + button above to add your first WE Gold owner profile.
              </Text>
            </View>
          }
        />
      )}

      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>New Owner Profile</Text>
              <Pressable onPress={() => setModalVisible(false)} hitSlop={8}>
                <X color={colors.textSecondary} size={20} />
              </Pressable>
            </View>

            <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
              <Text style={styles.inputLabel}>Owner Name</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Ahmed Hassan"
                placeholderTextColor={colors.textSecondary}
                value={name}
                onChangeText={setName}
              />

              <Text style={styles.inputLabel}>Phone Number</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. 01550000000"
                placeholderTextColor={colors.textSecondary}
                keyboardType="phone-pad"
                value={phoneNumber}
                onChangeText={setPhoneNumber}
              />

              <Text style={styles.inputLabel}>Initial WE Gold Pool (Optional)</Text>
              {loadingPools ? (
                <ActivityIndicator
                  size="small"
                  color={colors.purple}
                  style={{ marginVertical: 12 }}
                />
              ) : (
                <View style={styles.poolList}>
                  <Pressable
                    style={[
                      styles.poolOption,
                      selectedPoolId === null && styles.poolOptionSelected,
                    ]}
                    onPress={() => setSelectedPoolId(null)}
                  >
                    <Text
                      style={[
                        styles.poolOptionText,
                        selectedPoolId === null && styles.poolOptionTextSelected,
                      ]}
                    >
                      No Pool (Assign Later)
                    </Text>
                  </Pressable>
                  {catalogPools.map((pool) => {
                    const isSelected = selectedPoolId === pool.id;
                    return (
                      <Pressable
                        key={pool.id}
                        style={[
                          styles.poolOption,
                          isSelected && styles.poolOptionSelected,
                        ]}
                        onPress={() => setSelectedPoolId(pool.id)}
                      >
                        <Text
                          style={[
                            styles.poolOptionText,
                            isSelected && styles.poolOptionTextSelected,
                          ]}
                        >
                          {pool.name} — {pool.totalGb} GB / {pool.price} {pool.currency}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}

              {formError ? <Text style={styles.formError}>{formError}</Text> : null}
            </ScrollView>

            <View style={styles.modalFooter}>
              <Pressable
                style={styles.cancelButton}
                onPress={() => setModalVisible(false)}
                disabled={submitting}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.submitButton, submitting && styles.submitButtonDisabled]}
                onPress={handleCreateOwner}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color={colors.textPrimary} />
                ) : (
                  <Text style={styles.submitButtonText}>Create Profile</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  addButton: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.purple,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButtonPressed: {
    opacity: 0.85,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 14,
  },
  card: {
    width: '100%',
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  cardPressed: {
    opacity: 0.92,
  },
  cardHeader: {
    backgroundColor: colors.cardHeader,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 12,
  },
  cardHeaderLeft: {
    flex: 1,
  },
  ownerName: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  ownerPhone: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  tierBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(234, 179, 8, 0.16)',
    borderWidth: 1,
    borderColor: colors.gold,
  },
  tierBadgeMuted: {
    backgroundColor: 'rgba(158, 152, 179, 0.12)',
    borderColor: colors.border,
  },
  tierBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.gold,
  },
  tierBadgeTextMuted: {
    color: colors.textSecondary,
  },
  cardBody: {
    padding: 14,
    gap: 12,
  },
  moneyStrip: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.cardHeader,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  moneyCol: {
    flex: 1,
  },
  moneyLabel: {
    fontSize: 11,
    color: colors.textSecondary,
    marginBottom: 2,
  },
  moneyValue: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  netProfitValue: {
    color: colors.gold,
  },
  centered: {
    flex: 1,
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
  emptyState: {
    paddingVertical: 48,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  emptySubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderColor: colors.border,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  modalBody: {
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 6,
    marginTop: 10,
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
  poolList: {
    gap: 8,
    marginTop: 4,
  },
  poolOption: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
  poolOptionSelected: {
    borderColor: colors.purple,
    backgroundColor: 'rgba(139, 92, 246, 0.14)',
  },
  poolOptionText: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  poolOptionTextSelected: {
    color: colors.textPrimary,
    fontWeight: '600',
  },
  formError: {
    marginTop: 12,
    fontSize: 13,
    color: '#F87171',
  },
  modalFooter: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  submitButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: colors.purple,
    alignItems: 'center',
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
});
