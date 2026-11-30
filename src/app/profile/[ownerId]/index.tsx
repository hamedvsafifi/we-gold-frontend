import { useFocusEffect } from 'expo-router';
import { MoreVertical, Plus, X } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useOwnerId } from './_layout';
import { EditChangePlanModal } from '../../../components/EditChangePlanModal';
import { ErrorState } from '../../../components/ErrorState';
import { SemiCircleGauge } from '../../../components/SemiCircleGauge';
import {
  archiveCustomer,
  assignCustomerPlan,
  createCustomer,
  createCustomerAddon,
  deleteCustomerPermanently,
  getCatalogPlans,
  getCustomers,
  getOwners,
  getProfileStatsByOwner,
  swapCustomers,
  transferCustomer,
  undoCustomerMovement,
  updateCustomer,
  updateCustomerLedger,
  updateCustomerPlan,
} from '../../../services/api';
import { colors } from '../../../theme/colors';
import type {
  ArchiveMode,
  CatalogPlan,
  CustomerSource,
  CustomerType,
  CustomerWithActivePlan,
  OwnerWithActivePool,
  PaymentStatus,
  ProfileStats,
} from '../../../types/api';

type ActionModalMode =
  | null
  | 'actions'
  | 'edit_info'
  | 'change_type'
  | 'transfer'
  | 'swap'
  | 'change_plan'
  | 'addon'
  | 'change_payment'
  | 'archive';

const PAYMENT_CYCLE: PaymentStatus[] = ['booked', 'verified', 'prepaid', 'owed', 'active'];

const SOURCE_LABELS: Record<CustomerSource, string> = {
  whatsapp: 'WhatsApp',
  messenger: 'Messenger',
  phone: 'Phone',
  other: 'Other',
};

const PAYMENT_LABELS: Record<PaymentStatus, string> = {
  booked: 'Booked',
  verified: 'Verified',
  prepaid: 'Prepaid',
  owed: 'Owed',
  active: 'Active',
};

const PAYMENT_COLORS: Record<PaymentStatus, string> = {
  booked: '#9E98B3',
  verified: '#0EA5E9',
  prepaid: '#8B5CF6',
  owed: '#F87171',
  active: '#34D399',
};

// Cyan tint makes Verified stand out between neutral Booked and paid statuses.
const PAYMENT_BADGE_BACKGROUNDS: Partial<Record<PaymentStatus, string>> = {
  verified: 'rgba(14, 165, 233, 0.14)',
};

const formatMoney = (value: number): string =>
  `${new Intl.NumberFormat('en-US').format(Math.round(value))} EGP`;

export default function ProfileHomeScreen() {
  const ownerId = useOwnerId();
  const numericOwnerId = Number(ownerId);

  const [stats, setStats] = useState<ProfileStats | null>(null);
  const [customers, setCustomers] = useState<CustomerWithActivePlan[]>([]);
  const [allOwners, setAllOwners] = useState<OwnerWithActivePool[]>([]);
  const [allCustomers, setAllCustomers] = useState<CustomerWithActivePlan[]>([]);
  const [catalogPlans, setCatalogPlans] = useState<CatalogPlan[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [planModalCustomer, setPlanModalCustomer] =
    useState<CustomerWithActivePlan | null>(null);

  // Add Customer Modal
  const [addVisible, setAddVisible] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newType, setNewType] = useState<'member' | 'partner_managed'>('member');
  const [newSource, setNewSource] = useState<CustomerSource>('whatsapp');
  const [newNotes, setNewNotes] = useState('');
  const [useCustomPlan, setUseCustomPlan] = useState(false);
  const [newPlanId, setNewPlanId] = useState<number | null>(null);
  const [customGb, setCustomGb] = useState('');
  const [customMin, setCustomMin] = useState('');
  const [customPrice, setCustomPrice] = useState('');
  const [newPaymentStatus, setNewPaymentStatus] =
    useState<PaymentStatus>('booked');
  const [addSubmitting, setAddSubmitting] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  // Action Sheet & Modals
  const [selectedCustomer, setSelectedCustomer] =
    useState<CustomerWithActivePlan | null>(null);
  const [actionMode, setActionMode] = useState<ActionModalMode>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editSource, setEditSource] = useState<CustomerSource>('whatsapp');
  const [editNotes, setEditNotes] = useState('');
  const [editType, setEditType] = useState<CustomerType>('member');
  const [targetOwnerId, setTargetOwnerId] = useState<number | null>(null);
  const [swapTargetId, setSwapTargetId] = useState<number | null>(null);
  const [editPlanId, setEditPlanId] = useState<number | null>(null);
  const [addonGb, setAddonGb] = useState('');
  const [addonMin, setAddonMin] = useState('');
  const [addonFee, setAddonFee] = useState('');
  const [editPayment, setEditPayment] = useState<PaymentStatus>('booked');
  const [archiveMode, setArchiveMode] = useState<ArchiveMode>('free');
  const [archiveManualGb, setArchiveManualGb] = useState('');
  const [archiveManualMin, setArchiveManualMin] = useState('');
  const [actionSubmitting, setActionSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [permanentDeleteTarget, setPermanentDeleteTarget] = useState<{
    id: number;
    fullName: string;
  } | null>(null);
  const [permanentDeleteSubmitting, setPermanentDeleteSubmitting] = useState(false);
  const [permanentDeleteError, setPermanentDeleteError] = useState<string | null>(null);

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
      setError(null);

      try {
        const [statsData, customersData, plansData, ownersData, globalCustomers] =
          await Promise.all([
            getProfileStatsByOwner(numericOwnerId),
            getCustomers({ ownerId: numericOwnerId }),
            getCatalogPlans().catch(() => [] as CatalogPlan[]),
            getOwners().catch(() => [] as OwnerWithActivePool[]),
            getCustomers().catch(() => [] as CustomerWithActivePlan[]),
          ]);
        setStats(statsData);
        setCustomers(customersData);
        setCatalogPlans(plansData);
        setAllOwners(ownersData);
        setAllCustomers(globalCustomers);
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
      loadData();
    }, [loadData]),
  );

  const openAddModal = () => {
    setNewName('');
    setNewPhone('');
    setNewType('member');
    setUseCustomPlan(false);
    setNewPlanId(catalogPlans[0]?.id ?? null);
    setCustomGb('');
    setCustomMin('');
    setCustomPrice('');
    setNewPaymentStatus('booked');
    setAddError(null);
    setAddVisible(true);
  };

  const handleAddCustomer = async () => {
    if (!newName.trim() || !newPhone.trim()) {
      setAddError('Name and phone number are required.');
      return;
    }

    setAddSubmitting(true);
    setAddError(null);
    try {
      const created = await createCustomer({
        name: newName.trim(),
        phoneNumber: newPhone.trim(),
        customerType: newType,
        ownerId: numericOwnerId,
        source: newSource,
        notes: newNotes.trim() || undefined,
      });

      if (useCustomPlan) {
        await assignCustomerPlan(created.id, {
          allocatedGb: Number(customGb) || 0,
          allocatedMinutes: Number(customMin) || 0,
          lockedPrice: Number(customPrice) || 0,
          paymentStatus: newPaymentStatus,
        });
      } else if (newPlanId !== null) {
        await assignCustomerPlan(created.id, {
          planId: newPlanId,
          paymentStatus: newPaymentStatus,
        });
      }

      setAddVisible(false);
      await loadData(true);
    } catch (err) {
      setAddError(
        err instanceof Error ? err.message : 'Failed to add customer',
      );
    } finally {
      setAddSubmitting(false);
    }
  };

  const handleCyclePayment = async (customer: CustomerWithActivePlan) => {
    const current = customer.activePlan?.currentLedger?.paymentStatus ?? 'booked';
    const nextStatus =
      PAYMENT_CYCLE[(PAYMENT_CYCLE.indexOf(current) + 1) % PAYMENT_CYCLE.length];
    try {
      await updateCustomerLedger(customer.id, { paymentStatus: nextStatus });
      await loadData(true);
    } catch {
      // Ignore transient error
    }
  };

  const openActionSheet = (customer: CustomerWithActivePlan) => {
    const otherOwners = allOwners.filter((o) => o.id !== numericOwnerId);
    const otherCustomers = allCustomers.filter((c) => c.id !== customer.id);

    setSelectedCustomer(customer);
    setEditName(customer.name);
    setEditPhone(customer.phoneNumber);
    setEditSource(customer.source);
    setEditNotes(customer.notes ?? '');
    setEditType(customer.customerType);
    setTargetOwnerId(otherOwners[0]?.id ?? null);
    setSwapTargetId(otherCustomers[0]?.id ?? null);
    setEditPlanId(customer.activePlan?.planId ?? catalogPlans[0]?.id ?? null);
    setAddonGb('');
    setAddonMin('');
    setAddonFee('');
    setEditPayment(customer.activePlan?.currentLedger?.paymentStatus ?? 'booked');
    setArchiveMode('free');
    setArchiveManualGb('');
    setArchiveManualMin('');
    setActionError(null);
    setActionMode('actions');
  };

  const handleUndoMovement = async () => {
    if (!selectedCustomer) return;
    setActionSubmitting(true);
    setActionError(null);
    try {
      const res = await undoCustomerMovement(selectedCustomer.id);
      setActionMode(null);
      Alert.alert('Undone', `Reverted last ${res.type} movement.`);
      await loadData(true);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Undo failed');
    } finally {
      setActionSubmitting(false);
    }
  };

  const handleDeletePermanently = () => {
    if (!selectedCustomer) return;
    setActionMode(null);
    setPermanentDeleteError(null);
    setPermanentDeleteTarget({ id: selectedCustomer.id, fullName: selectedCustomer.name });
  };

  const confirmPermanentDelete = async () => {
    if (!permanentDeleteTarget) return;
    setPermanentDeleteSubmitting(true);
    setPermanentDeleteError(null);
    try {
      await deleteCustomerPermanently(permanentDeleteTarget.id);
      setPermanentDeleteTarget(null);
      await loadData(true);
    } catch (err) {
      setPermanentDeleteError(
        err instanceof Error ? err.message : 'Failed to permanently delete customer',
      );
    } finally {
      setPermanentDeleteSubmitting(false);
    }
  };

  const handleActionSubmit = async () => {
    if (!selectedCustomer) return;
    setActionSubmitting(true);
    setActionError(null);

    try {
      if (actionMode === 'edit_info') {
        await updateCustomer(selectedCustomer.id, {
          name: editName.trim(),
          phoneNumber: editPhone.trim(),
          source: editSource,
          notes: editNotes.trim() || null,
        });
      } else if (actionMode === 'change_type') {
        const isCurrentlyExternal =
          selectedCustomer.customerType === 'trader_customer' ||
          selectedCustomer.customerType === 'lead';
        const isTargetInternal =
          editType === 'member' || editType === 'partner_managed';

        if (isCurrentlyExternal && isTargetInternal) {
          const resolvedTargetOwnerId = targetOwnerId ?? numericOwnerId;
          if (selectedCustomer.customerType === 'lead' && editPlanId === null) {
            throw new Error('Select a plan when converting a lead.');
          }
          await updateCustomer(selectedCustomer.id, {
            customerType: editType,
            targetOwnerId: resolvedTargetOwnerId,
            ...(selectedCustomer.customerType === 'lead' && editPlanId !== null
              ? { planId: editPlanId }
              : {}),
          });
        } else {
          await updateCustomer(selectedCustomer.id, {
            customerType: editType,
            ownerId: isTargetInternal ? numericOwnerId : null,
          });
        }
      } else if (actionMode === 'transfer') {
        if (targetOwnerId === null) {
          throw new Error('Select a target profile.');
        }
        await transferCustomer(selectedCustomer.id, { targetOwnerId });
      } else if (actionMode === 'swap') {
        if (swapTargetId === null) {
          throw new Error('Select a customer to swap with.');
        }
        await swapCustomers({
          customerAId: selectedCustomer.id,
          customerBId: swapTargetId,
        });
      } else if (actionMode === 'change_plan') {
        if (editPlanId !== null) {
          if (selectedCustomer.activePlan) {
            await updateCustomerPlan(selectedCustomer.id, { planId: editPlanId });
          } else {
            await assignCustomerPlan(selectedCustomer.id, { planId: editPlanId });
          }
        }
      } else if (actionMode === 'addon') {
        await createCustomerAddon(selectedCustomer.id, {
          gb: Number(addonGb) || 0,
          minutes: Number(addonMin) || 0,
          addonFee: Number(addonFee) || 0,
        });
      } else if (actionMode === 'change_payment') {
        await updateCustomerLedger(selectedCustomer.id, {
          paymentStatus: editPayment,
        });
      } else if (actionMode === 'archive') {
        await archiveCustomer(selectedCustomer.id, {
          mode: archiveMode,
          manualGb:
            archiveMode === 'manual_entry'
              ? Number(archiveManualGb) || 0
              : undefined,
          manualMinutes:
            archiveMode === 'manual_entry'
              ? Number(archiveManualMin) || 0
              : undefined,
        });
      }

      setActionMode(null);
      await loadData(true);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setActionSubmitting(false);
    }
  };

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
        error={error ?? 'Profile not found'}
        onRetry={() => loadData()}
      />
    );
  }

  const ledgerBuckets = [
    { label: 'Collected', bucket: stats.paidSummary },
    { label: 'Booked', bucket: stats.booked },
    { label: 'Verified', bucket: stats.verified },
    { label: 'Prepaid', bucket: stats.prepaid },
    { label: 'Active', bucket: stats.active },
    { label: 'Owed', bucket: stats.owed },
  ];

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadData(true)}
            tintColor={colors.purple}
          />
        }
      >
        {/* Quota & Summary Card */}
        <View style={styles.summaryCard}>
          <View style={styles.gaugesRow}>
            <SemiCircleGauge
              label="DATA"
              used={stats.usedGb}
              total={stats.totalAvailableGb}
              unit="GB"
              width={106}
            />
            <SemiCircleGauge
              label="MINUTES"
              used={stats.usedMinutes}
              total={stats.baseMinutes}
              width={106}
            />
            <SemiCircleGauge
              label="SLOTS"
              used={stats.usedSlots}
              total={stats.activeSlots}
              width={106}
            />
          </View>

          {stats.planBreakdown.length > 0 ? (
            <View style={styles.planPillsRow}>
              {stats.planBreakdown.map((p) => (
                <View
                  key={`${p.planId ?? 'c'}-${p.allocatedGb}`}
                  style={styles.planPill}
                >
                  <Text style={styles.planPillText}>
                    {p.count}x {p.allocatedGb}GB
                  </Text>
                </View>
              ))}
            </View>
          ) : null}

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
                <Text style={styles.ledgerCount}>{item.bucket.count}</Text>
                <Text style={styles.ledgerAmount}>
                  {formatMoney(item.bucket.amount)}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* Active Customers Header */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            Active Customers ({customers.length})
          </Text>
          <Pressable style={styles.addButton} onPress={openAddModal}>
            <Plus color={colors.textPrimary} size={16} />
            <Text style={styles.addButtonText}>Add Customer</Text>
          </Pressable>
        </View>

        {/* Customers List */}
        {customers.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>
              No customers assigned to this profile yet.
            </Text>
          </View>
        ) : (
          customers.map((c) => {
            const plan = c.activePlan;
            const paymentStatus =
              plan?.currentLedger?.paymentStatus ?? 'booked';
            const paymentColor = PAYMENT_COLORS[paymentStatus];
            const paymentBackground = PAYMENT_BADGE_BACKGROUNDS[paymentStatus];
            const classLabel =
              c.customerType === 'partner_managed'
                ? 'Partner-Managed'
                : 'Member';

            return (
              <View key={c.id} style={styles.customerCard}>
                <View style={styles.customerTopRow}>
                  <View style={styles.customerIdentity}>
                    <Text style={styles.customerName} numberOfLines={1}>
                      {c.name}
                    </Text>
                    <View style={styles.phoneRow}>
                      <Text style={styles.customerPhone} numberOfLines={1}>
                        {c.phoneNumber}
                      </Text>
                      <View style={styles.sourcePill}>
                        <Text style={styles.sourcePillText}>
                          {SOURCE_LABELS[c.source]}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.customerTopRight}>
                    <View style={styles.classBadge}>
                      <Text style={styles.classBadgeText}>{classLabel}</Text>
                    </View>
                    <Pressable
                      onPress={() => openActionSheet(c)}
                      hitSlop={8}
                      accessibilityLabel="Customer actions"
                    >
                      <MoreVertical color={colors.textSecondary} size={20} />
                    </Pressable>
                  </View>
                </View>

                <View style={styles.customerBottomRow}>
                  <Text style={styles.planSummary}>
                    {plan
                      ? `${plan.allocatedGb} GB · ${plan.allocatedMinutes} Min · ${plan.lockedPrice} ${plan.currency}`
                      : 'No Plan Assigned'}
                  </Text>
                  {plan ? (
                    <Pressable
                      style={[
                        styles.paymentPill,
                        {
                          borderColor: paymentColor,
                          backgroundColor: paymentBackground ?? 'transparent',
                        },
                      ]}
                      onPress={() => handleCyclePayment(c)}
                    >
                      <Text
                        style={[
                          styles.paymentPillText,
                          { color: paymentColor },
                        ]}
                      >
                        {PAYMENT_LABELS[paymentStatus]}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Add Customer Modal */}
      <Modal
        visible={addVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setAddVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Customer</Text>
              <Pressable onPress={() => setAddVisible(false)} hitSlop={8}>
                <X color={colors.textSecondary} size={20} />
              </Pressable>
            </View>

            <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
              <Text style={styles.inputLabel}>Name</Text>
              <TextInput
                style={styles.input}
                placeholder="Customer name"
                placeholderTextColor={colors.textSecondary}
                value={newName}
                onChangeText={setNewName}
              />

              <Text style={styles.inputLabel}>Phone Number</Text>
              <TextInput
                style={styles.input}
                placeholder="01XXXXXXXXX"
                placeholderTextColor={colors.textSecondary}
                keyboardType="phone-pad"
                value={newPhone}
                onChangeText={setNewPhone}
              />

              <Text style={styles.inputLabel}>Classification</Text>
              <View style={styles.optionRow}>
                {(['member', 'partner_managed'] as const).map((t) => (
                  <Pressable
                    key={t}
                    style={[styles.chip, newType === t && styles.chipActive]}
                    onPress={() => setNewType(t)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        newType === t && styles.chipTextActive,
                      ]}
                    >
                      {t === 'member' ? 'Member' : 'Partner-Managed'}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.inputLabel}>Plan</Text>
              <View style={styles.optionRow}>
                <Pressable
                  style={[styles.chip, !useCustomPlan && styles.chipActive]}
                  onPress={() => setUseCustomPlan(false)}
                >
                  <Text
                    style={[
                      styles.chipText,
                      !useCustomPlan && styles.chipTextActive,
                    ]}
                  >
                    Catalog Plan
                  </Text>
                </Pressable>
                <Pressable
                  style={[styles.chip, useCustomPlan && styles.chipActive]}
                  onPress={() => setUseCustomPlan(true)}
                >
                  <Text
                    style={[
                      styles.chipText,
                      useCustomPlan && styles.chipTextActive,
                    ]}
                  >
                    Custom Plan
                  </Text>
                </Pressable>
              </View>

              {!useCustomPlan ? (
                <View style={[styles.optionRow, { marginTop: 8 }]}>
                  {catalogPlans.map((pl) => (
                    <Pressable
                      key={pl.id}
                      style={[
                        styles.chip,
                        newPlanId === pl.id && styles.chipActive,
                      ]}
                      onPress={() => setNewPlanId(pl.id)}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          newPlanId === pl.id && styles.chipTextActive,
                        ]}
                      >
                        {pl.name} ({pl.totalGb}GB)
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : (
                <View style={{ gap: 8, marginTop: 8 }}>
                  <TextInput
                    style={styles.input}
                    placeholder="GB"
                    placeholderTextColor={colors.textSecondary}
                    keyboardType="numeric"
                    value={customGb}
                    onChangeText={setCustomGb}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Minutes"
                    placeholderTextColor={colors.textSecondary}
                    keyboardType="numeric"
                    value={customMin}
                    onChangeText={setCustomMin}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Price (EGP)"
                    placeholderTextColor={colors.textSecondary}
                    keyboardType="numeric"
                    value={customPrice}
                    onChangeText={setCustomPrice}
                  />
                </View>
              )}

              {addError ? <Text style={styles.formError}>{addError}</Text> : null}

              <Text style={styles.inputLabel}>Source</Text>
              <View style={styles.optionRow}>
                {(
                  [
                    { key: 'whatsapp', label: 'WhatsApp' },
                    { key: 'messenger', label: 'Messenger' },
                    { key: 'phone', label: 'Phone' },
                    { key: 'other', label: 'Other' },
                  ] as const
                ).map((s) => (
                  <Pressable
                    key={s.key}
                    style={[styles.chip, newSource === s.key && styles.chipActive]}
                    onPress={() => setNewSource(s.key)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        newSource === s.key && styles.chipTextActive,
                      ]}
                    >
                      {s.label}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.inputLabel}>Initial Payment Status</Text>
              <View style={styles.optionRow}>
                {PAYMENT_CYCLE.map((p) => (
                  <Pressable
                    key={p}
                    style={[
                      styles.chip,
                      newPaymentStatus === p && styles.chipActive,
                    ]}
                    onPress={() => setNewPaymentStatus(p)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        newPaymentStatus === p && styles.chipTextActive,
                      ]}
                    >
                      {PAYMENT_LABELS[p]}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.inputLabel}>Notes (Optional)</Text>
              <TextInput
                style={styles.input}
                placeholder="Notes..."
                placeholderTextColor={colors.textSecondary}
                value={newNotes}
                onChangeText={setNewNotes}
              />
            </ScrollView>

            <View style={styles.modalFooter}>
              <Pressable
                style={styles.cancelButton}
                onPress={() => setAddVisible(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={styles.submitButton}
                onPress={handleAddCustomer}
                disabled={addSubmitting}
              >
                {addSubmitting ? (
                  <ActivityIndicator size="small" color={colors.textPrimary} />
                ) : (
                  <Text style={styles.submitButtonText}>Add</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* 8-Action Bottom Sheet & Sub-Modals */}
      <Modal
        visible={actionMode !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setActionMode(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {actionMode === 'actions'
                  ? selectedCustomer?.name ?? 'Customer Actions'
                  : actionMode === 'edit_info'
                    ? 'Edit Customer Info'
                    : actionMode === 'change_type'
                      ? 'Change Classification'
                      : actionMode === 'transfer'
                        ? 'Transfer Customer'
                        : actionMode === 'swap'
                          ? 'Swap Customer'
                          : actionMode === 'change_plan'
                            ? 'Change Plan'
                            : actionMode === 'addon'
                              ? 'Add One-Time Addon'
                              : actionMode === 'change_payment'
                                ? 'Change Payment Status'
                                : 'Archive Customer'}
              </Text>
              <Pressable onPress={() => setActionMode(null)} hitSlop={8}>
                <X color={colors.textSecondary} size={20} />
              </Pressable>
            </View>

            {actionMode === 'actions' ? (
              <ScrollView style={styles.actionList}>
                <Pressable
                  style={styles.actionItem}
                  onPress={() => setActionMode('edit_info')}
                >
                  <Text style={styles.actionItemText}>1. Edit Customer Info</Text>
                </Pressable>
                <Pressable
                  style={styles.actionItem}
                  onPress={() => setActionMode('change_type')}
                >
                  <Text style={styles.actionItemText}>
                    2. Change Customer Classification
                  </Text>
                </Pressable>
                <Pressable
                  style={styles.actionItem}
                  onPress={() => setActionMode('transfer')}
                >
                  <Text style={styles.actionItemText}>3. Transfer Customer</Text>
                </Pressable>
                <Pressable
                  style={styles.actionItem}
                  onPress={() => setActionMode('swap')}
                >
                  <Text style={styles.actionItemText}>4. Swap Customer</Text>
                </Pressable>
                {selectedCustomer?.customerType !== 'lead' && (
                  <Pressable
                    style={styles.actionItem}
                    onPress={() => {
                      const target = selectedCustomer;
                      setActionMode(null);
                      setPlanModalCustomer(target);
                    }}
                  >
                    <Text style={styles.actionItemText}>5a. Edit / Change Plan</Text>
                  </Pressable>
                )}
                <Pressable
                  style={styles.actionItem}
                  onPress={() => setActionMode('addon')}
                >
                  <Text style={styles.actionItemText}>
                    5b. + One-Time Addon
                  </Text>
                </Pressable>
                <Pressable
                  style={styles.actionItem}
                  onPress={() => setActionMode('change_payment')}
                >
                  <Text style={styles.actionItemText}>
                    6. Change the Payment Status
                  </Text>
                </Pressable>
                <Pressable
                  style={styles.actionItem}
                  onPress={handleUndoMovement}
                >
                  <Text style={styles.actionItemText}>
                    7. Undo Last Movement
                  </Text>
                </Pressable>
                <Pressable
                  style={styles.actionItem}
                  onPress={() => setActionMode('archive')}
                >
                  <Text style={[styles.actionItemText, { color: '#F87171' }]}>
                    8. Remove / Archive
                  </Text>
                </Pressable>
                <Pressable
                  style={styles.actionItem}
                  onPress={handleDeletePermanently}
                  disabled={actionSubmitting}
                >
                  <Text style={[styles.actionItemText, { color: '#F87171' }]}>
                    9. Delete Permanently
                  </Text>
                </Pressable>
              </ScrollView>
            ) : (
              <>
                <ScrollView style={styles.modalBody}>
                  {actionMode === 'edit_info' && (
                    <>
                      <Text style={styles.inputLabel}>Name</Text>
                      <TextInput
                        style={styles.input}
                        value={editName}
                        onChangeText={setEditName}
                      />
                      <Text style={styles.inputLabel}>Phone Number</Text>
                      <TextInput
                        style={styles.input}
                        value={editPhone}
                        onChangeText={setEditPhone}
                      />
                      <Text style={styles.inputLabel}>Source</Text>
                      <View style={styles.optionRow}>
                        {(
                          ['whatsapp', 'messenger', 'phone', 'other'] as CustomerSource[]
                        ).map((s) => (
                          <Pressable
                            key={s}
                            style={[
                              styles.chip,
                              editSource === s && styles.chipActive,
                            ]}
                            onPress={() => setEditSource(s)}
                          >
                            <Text
                              style={[
                                styles.chipText,
                                editSource === s && styles.chipTextActive,
                              ]}
                            >
                              {SOURCE_LABELS[s]}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                      <Text style={styles.inputLabel}>Notes</Text>
                      <TextInput
                        style={styles.input}
                        value={editNotes}
                        onChangeText={setEditNotes}
                      />
                    </>
                  )}

                  {actionMode === 'change_type' && (
                    <>
                      <Text style={styles.inputLabel}>Classification</Text>
                      <View style={styles.optionRow}>
                        {(
                          [
                            { key: 'member', label: 'Member' },
                            { key: 'partner_managed', label: 'Partner-Managed' },
                            { key: 'trader_customer', label: 'Trader Customer' },
                            { key: 'lead', label: 'Lead' },
                          ] as const
                        ).map((t) => (
                          <Pressable
                            key={t.key}
                            style={[
                              styles.chip,
                              editType === t.key && styles.chipActive,
                            ]}
                            onPress={() => setEditType(t.key)}
                          >
                            <Text
                              style={[
                                styles.chipText,
                                editType === t.key && styles.chipTextActive,
                              ]}
                            >
                              {t.label}
                            </Text>
                          </Pressable>
                        ))}
                      </View>

                      {(selectedCustomer?.customerType === 'member' ||
                        selectedCustomer?.customerType === 'partner_managed') &&
                        editType === 'trader_customer' && (
                          <Text
                            style={{
                              color: colors.textSecondary,
                              fontSize: 12,
                              marginTop: 8,
                            }}
                          >
                            Their pool slot and GB will be freed while keeping their external plan active.
                          </Text>
                        )}

                      {(selectedCustomer?.customerType === 'trader_customer' ||
                        selectedCustomer?.customerType === 'lead') &&
                        (editType === 'member' || editType === 'partner_managed') && (
                          <>
                            <Text style={styles.inputLabel}>Target Profile</Text>
                            <View style={styles.optionRow}>
                              {allOwners.map((o) => {
                                const isSelected =
                                  (targetOwnerId ?? numericOwnerId) === o.id;
                                return (
                                  <Pressable
                                    key={o.id}
                                    style={[
                                      styles.chip,
                                      isSelected && styles.chipActive,
                                    ]}
                                    onPress={() => setTargetOwnerId(o.id)}
                                  >
                                    <Text
                                      style={[
                                        styles.chipText,
                                        isSelected && styles.chipTextActive,
                                      ]}
                                    >
                                      {o.name}
                                    </Text>
                                  </Pressable>
                                );
                              })}
                            </View>

                            {selectedCustomer?.customerType === 'lead' && (
                              <>
                                <Text style={styles.inputLabel}>Select Plan</Text>
                                <View style={styles.optionRow}>
                                  {catalogPlans.map((pl) => (
                                    <Pressable
                                      key={pl.id}
                                      style={[
                                        styles.chip,
                                        editPlanId === pl.id && styles.chipActive,
                                      ]}
                                      onPress={() => setEditPlanId(pl.id)}
                                    >
                                      <Text
                                        style={[
                                          styles.chipText,
                                          editPlanId === pl.id &&
                                            styles.chipTextActive,
                                        ]}
                                      >
                                        {pl.name} ({pl.totalGb}GB)
                                      </Text>
                                    </Pressable>
                                  ))}
                                </View>
                              </>
                            )}
                          </>
                        )}
                    </>
                  )}

                  {actionMode === 'transfer' && (
                    <View style={styles.optionRow}>
                      {allOwners
                        .filter((o) => o.id !== numericOwnerId)
                        .map((o) => (
                          <Pressable
                            key={o.id}
                            style={[
                              styles.chip,
                              targetOwnerId === o.id && styles.chipActive,
                            ]}
                            onPress={() => setTargetOwnerId(o.id)}
                          >
                            <Text
                              style={[
                                styles.chipText,
                                targetOwnerId === o.id && styles.chipTextActive,
                              ]}
                            >
                              {o.name}
                            </Text>
                          </Pressable>
                        ))}
                    </View>
                  )}

                  {actionMode === 'swap' && (
                    <View style={styles.optionRow}>
                      {allCustomers
                        .filter((c) => c.id !== selectedCustomer?.id)
                        .map((c) => (
                          <Pressable
                            key={c.id}
                            style={[
                              styles.chip,
                              swapTargetId === c.id && styles.chipActive,
                            ]}
                            onPress={() => setSwapTargetId(c.id)}
                          >
                            <Text
                              style={[
                                styles.chipText,
                                swapTargetId === c.id && styles.chipTextActive,
                              ]}
                            >
                              {c.name}
                            </Text>
                          </Pressable>
                        ))}
                    </View>
                  )}

                  {actionMode === 'change_plan' && (
                    <View style={styles.optionRow}>
                      {catalogPlans.map((pl) => (
                        <Pressable
                          key={pl.id}
                          style={[
                            styles.chip,
                            editPlanId === pl.id && styles.chipActive,
                          ]}
                          onPress={() => setEditPlanId(pl.id)}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              editPlanId === pl.id && styles.chipTextActive,
                            ]}
                          >
                            {pl.name} ({pl.totalGb}GB)
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  )}

                  {actionMode === 'addon' && (
                    <>
                      <Text style={styles.inputLabel}>Addon GB</Text>
                      <TextInput
                        style={styles.input}
                        keyboardType="numeric"
                        value={addonGb}
                        onChangeText={setAddonGb}
                      />
                      <Text style={styles.inputLabel}>Addon Minutes</Text>
                      <TextInput
                        style={styles.input}
                        keyboardType="numeric"
                        value={addonMin}
                        onChangeText={setAddonMin}
                      />
                      <Text style={styles.inputLabel}>Addon Fee (EGP)</Text>
                      <TextInput
                        style={styles.input}
                        keyboardType="numeric"
                        value={addonFee}
                        onChangeText={setAddonFee}
                      />
                    </>
                  )}

                  {actionMode === 'change_payment' && (
                    <View style={styles.optionRow}>
                      {PAYMENT_CYCLE.map((p) => (
                        <Pressable
                          key={p}
                          style={[
                            styles.chip,
                            editPayment === p && styles.chipActive,
                          ]}
                          onPress={() => setEditPayment(p)}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              editPayment === p && styles.chipTextActive,
                            ]}
                          >
                            {PAYMENT_LABELS[p]}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  )}

                  {actionMode === 'archive' && (
                    <>
                      <Text style={styles.inputLabel}>Archive Mode</Text>
                      <View style={styles.optionRow}>
                        {(
                          ['free', 'consume_usage', 'manual_entry'] as ArchiveMode[]
                        ).map((m) => (
                          <Pressable
                            key={m}
                            style={[
                              styles.chip,
                              archiveMode === m && styles.chipActive,
                            ]}
                            onPress={() => setArchiveMode(m)}
                          >
                            <Text
                              style={[
                                styles.chipText,
                                archiveMode === m && styles.chipTextActive,
                              ]}
                            >
                              {m}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                      {archiveMode === 'manual_entry' && (
                        <>
                          <Text style={styles.inputLabel}>Manual GB</Text>
                          <TextInput
                            style={styles.input}
                            keyboardType="numeric"
                            value={archiveManualGb}
                            onChangeText={setArchiveManualGb}
                          />
                          <Text style={styles.inputLabel}>Manual Minutes</Text>
                          <TextInput
                            style={styles.input}
                            keyboardType="numeric"
                            value={archiveManualMin}
                            onChangeText={setArchiveManualMin}
                          />
                        </>
                      )}
                    </>
                  )}

                  {actionError ? (
                    <Text style={styles.formError}>{actionError}</Text>
                  ) : null}
                </ScrollView>

                <View style={styles.modalFooter}>
                  <Pressable
                    style={styles.cancelButton}
                    onPress={() => setActionMode(null)}
                  >
                    <Text style={styles.cancelButtonText}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    style={styles.submitButton}
                    onPress={handleActionSubmit}
                    disabled={actionSubmitting}
                  >
                    {actionSubmitting ? (
                      <ActivityIndicator size="small" color={colors.textPrimary} />
                    ) : (
                      <Text style={styles.submitButtonText}>Save</Text>
                    )}
                  </Pressable>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>

      <Modal
        visible={Boolean(permanentDeleteTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!permanentDeleteSubmitting) setPermanentDeleteTarget(null);
        }}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Delete Permanently?</Text>
            <Text style={styles.modalBody}>
              Permanently delete {permanentDeleteTarget?.fullName} from the system? Their plan, billing history, and quota usage will be completely erased. Use this if you added the same person twice or made a mistaken entry.
            </Text>
            {permanentDeleteError ? <Text style={styles.formError}>{permanentDeleteError}</Text> : null}
            <View style={styles.modalFooter}>
              <Pressable style={styles.cancelButton} onPress={() => setPermanentDeleteTarget(null)} disabled={permanentDeleteSubmitting}>
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </Pressable>
              <Pressable style={[styles.submitButton, { backgroundColor: '#DC2626' }]} onPress={confirmPermanentDelete} disabled={permanentDeleteSubmitting}>
                {permanentDeleteSubmitting ? <ActivityIndicator size="small" color={colors.textPrimary} /> : <Text style={styles.submitButtonText}>Yes, Delete Permanently</Text>}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <EditChangePlanModal
        visible={planModalCustomer !== null}
        customer={planModalCustomer}
        catalogPlans={catalogPlans}
        poolRemainingGb={
          allOwners.find((o) => o.id === numericOwnerId)?.activePool
            ?.remainingGb ?? null
        }
        poolRemainingMinutes={
          allOwners.find((o) => o.id === numericOwnerId)?.activePool
            ?.remainingMinutes ?? null
        }
        onClose={() => setPlanModalCustomer(null)}
        onSaved={() => loadData(true)}
      />
    </View>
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
  summaryCard: {
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 14,
  },
  gaugesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  planPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  planPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.cardHeader,
    borderWidth: 1,
    borderColor: colors.border,
  },
  planPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  ledgerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  ledgerCell: {
    width: '48%',
    backgroundColor: colors.bg,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 10,
  },
  ledgerCellHighlight: {
    borderColor: 'rgba(234, 179, 8, 0.4)',
    backgroundColor: 'rgba(234, 179, 8, 0.08)',
  },
  ledgerLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  ledgerCount: {
    fontSize: 12,
    color: colors.textPrimary,
    marginTop: 2,
  },
  ledgerAmount: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.purpleLight,
    marginTop: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.purple,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  addButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  emptyState: {
    paddingVertical: 32,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  customerCard: {
    width: '100%',
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 10,
  },
  customerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  customerIdentity: {
    flex: 1,
  },
  customerName: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
    flexWrap: 'wrap',
  },
  customerPhone: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  sourcePill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: colors.cardHeader,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sourcePillText: {
    fontSize: 11,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  customerTopRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  classBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.cardHeader,
    borderWidth: 1,
    borderColor: colors.border,
  },
  classBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.purpleLight,
  },
  customerBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  planSummary: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  paymentPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  paymentPillText: {
    fontSize: 11,
    fontWeight: '700',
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
  optionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    borderColor: colors.purple,
    backgroundColor: 'rgba(139, 92, 246, 0.16)',
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  chipTextActive: {
    color: colors.textPrimary,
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
  submitButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  actionList: {
    padding: 16,
    maxHeight: 420,
  },
  actionItem: {
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 8,
  },
  actionItemText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
});
