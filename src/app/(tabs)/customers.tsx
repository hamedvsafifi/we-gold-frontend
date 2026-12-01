import { MoreVertical, Plus, RotateCcw, Search, UserRound, X } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { router } from 'expo-router';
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

import { EditChangePlanModal } from '../../components/EditChangePlanModal';
import { ErrorState } from '../../components/ErrorState';
import {
  archiveCustomer,
  assignCustomerPlan,
  createCustomer,
  deleteCustomerPermanently,
  getArchivedCustomers,
  getCatalogPlans,
  getCustomers,
  getOwners,
  restoreCustomer,
  updateCustomer,
  updateCustomerLedger,
  updateCustomerPlan,
} from '../../services/api';
import { colors } from '../../theme/colors';
import type {
  ArchiveMode,
  ArchivedCustomer,
  CatalogPlan,
  CustomerSource,
  CustomerType,
  CustomerWithActivePlan,
  OwnerWithActivePool,
  PaymentStatus,
} from '../../types/api';

type DirectoryTab = 'customers' | 'external';
type ActionModalMode =
  | null
  | 'actions'
  | 'edit_info'
  | 'change_type'
  | 'change_plan'
  | 'change_payment'
  | 'archive'
  | 'convert';

const CLASSIFICATION_LABELS: Record<CustomerType, string> = {
  member: 'Member',
  partner_managed: 'Partner-Managed',
  trader_customer: 'Trader Customer',
  lead: 'Lead',
};

const SOURCE_LABELS: Record<CustomerSource, string> = {
  whatsapp: 'WhatsApp',
  messenger: 'Messenger',
  phone: 'Phone',
  other: 'Other',
};

const PAYMENT_CYCLE: PaymentStatus[] = ['booked', 'verified', 'prepaid', 'owed', 'active'];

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

export default function CustomersScreen() {
  const [activeTab, setActiveTab] = useState<DirectoryTab>('customers');
  const [customers, setCustomers] = useState<CustomerWithActivePlan[]>([]);
  const [archivedCustomers, setArchivedCustomers] = useState<ArchivedCustomer[]>([]);
  const [owners, setOwners] = useState<OwnerWithActivePool[]>([]);
  const [planModalCustomer, setPlanModalCustomer] =
    useState<CustomerWithActivePlan | null>(null);
  const [catalogPlans, setCatalogPlans] = useState<CatalogPlan[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<unknown>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOwnerId, setSelectedOwnerId] = useState<number | null>(null);
  const [typeFilter, setTypeFilter] = useState<CustomerType | 'all'>('all');
  const [paymentFilter, setPaymentFilter] = useState<PaymentStatus | 'all'>('all');
  const [showArchived, setShowArchived] = useState(false);

  // Create Customer Modal
  const [createVisible, setCreateVisible] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newType, setNewType] = useState<CustomerType>('member');
  const [newSource, setNewSource] = useState<CustomerSource>('whatsapp');
  const [newOwnerId, setNewOwnerId] = useState<number | null>(null);
  const [newNotes, setNewNotes] = useState('');
  const [newPlanId, setNewPlanId] = useState<number | null>(null);
  const [newPaymentStatus, setNewPaymentStatus] =
    useState<PaymentStatus>('booked');
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Row Action / Edit Modals
  const [selectedCustomer, setSelectedCustomer] =
    useState<CustomerWithActivePlan | null>(null);
  const [actionMode, setActionMode] = useState<ActionModalMode>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editSource, setEditSource] = useState<CustomerSource>('whatsapp');
  const [editNotes, setEditNotes] = useState('');
  const [editType, setEditType] = useState<CustomerType>('member');
  const [editOwnerId, setEditOwnerId] = useState<number | null>(null);
  const [editPlanId, setEditPlanId] = useState<number | null>(null);
  const [editPayment, setEditPayment] = useState<PaymentStatus>('booked');
  const [archiveMode, setArchiveMode] = useState<ArchiveMode>('free');
  const [archiveManualGb, setArchiveManualGb] = useState('');
  const [archiveReason, setArchiveReason] = useState('');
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
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const [customersData, ownersData, plansData] = await Promise.all([
          getCustomers(),
          getOwners(),
          getCatalogPlans().catch(() => [] as CatalogPlan[]),
        ]);
        setCustomers(customersData);
        setOwners(ownersData);
        setCatalogPlans(plansData);

        if (showArchived) {
          const archivedData = await getArchivedCustomers();
          setArchivedCustomers(archivedData);
        }
      } catch (err) {
        setError(err);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [showArchived],
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleToggleArchived = async () => {
    const next = !showArchived;
    setShowArchived(next);
    if (next) {
      try {
        const archivedData = await getArchivedCustomers();
        setArchivedCustomers(archivedData);
      } catch {
        // Handled on next refresh
      }
    }
  };

  const handleTabChange = (tab: DirectoryTab) => {
    setActiveTab(tab);
    setTypeFilter('all');
    if (tab === 'external') {
      setSelectedOwnerId(null);
    }
  };

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return customers.filter((c) => {
      const inTab =
        activeTab === 'customers'
          ? c.customerType === 'member' || c.customerType === 'partner_managed'
          : c.customerType === 'trader_customer' || c.customerType === 'lead';
      if (!inTab) return false;

      if (q) {
        const matchesName = c.name.toLowerCase().includes(q);
        const matchesPhone = c.phoneNumber.toLowerCase().includes(q);
        if (!matchesName && !matchesPhone) return false;
      }

      if (activeTab === 'customers' && selectedOwnerId !== null) {
        if (c.ownerId !== selectedOwnerId) return false;
      }

      if (typeFilter !== 'all' && c.customerType !== typeFilter) return false;

      if (paymentFilter !== 'all') {
        const status = c.activePlan?.currentLedger?.paymentStatus;
        if (status !== paymentFilter) return false;
      }

      return true;
    });
  }, [
    customers,
    activeTab,
    searchQuery,
    selectedOwnerId,
    typeFilter,
    paymentFilter,
  ]);

  const filteredArchived = useMemo(() => {
    if (!showArchived) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return archivedCustomers;
    return archivedCustomers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phoneNumber.toLowerCase().includes(q),
    );
  }, [showArchived, archivedCustomers, searchQuery]);

  const openCreateModal = () => {
    setNewName('');
    setNewPhone('');
    setNewType(activeTab === 'customers' ? 'member' : 'lead');
    setNewSource('whatsapp');
    setNewOwnerId(owners[0]?.id ?? null);
    setNewNotes('');
    setNewPlanId(null);
    setNewPaymentStatus('booked');
    setCreateError(null);
    setCreateVisible(true);
  };

  const handleCreateCustomer = async () => {
    if (!newName.trim() || !newPhone.trim()) {
      setCreateError('Name and phone number are required.');
      return;
    }

    setCreateSubmitting(true);
    setCreateError(null);
    try {
      const created = await createCustomer({
        name: newName.trim(),
        phoneNumber: newPhone.trim(),
        customerType: newType,
        source: newSource,
        ownerId:
          newType === 'member' || newType === 'partner_managed'
            ? (newOwnerId ?? undefined)
            : undefined,
        notes: newNotes.trim() || undefined,
      });

      if (newType !== 'lead' && newPlanId !== null) {
        await assignCustomerPlan(created.id, {
          planId: newPlanId,
          paymentStatus: newPaymentStatus,
        });
      }

      setCreateVisible(false);
      await loadData(true);
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : 'Failed to create customer',
      );
    } finally {
      setCreateSubmitting(false);
    }
  };

  const handleCyclePayment = async (customer: CustomerWithActivePlan) => {
    const current = customer.activePlan?.currentLedger?.paymentStatus ?? 'booked';
    const nextIndex = (PAYMENT_CYCLE.indexOf(current) + 1) % PAYMENT_CYCLE.length;
    const nextStatus = PAYMENT_CYCLE[nextIndex];

    try {
      await updateCustomerLedger(customer.id, { paymentStatus: nextStatus });
      await loadData(true);
    } catch {
      // Ignore transient error; user can retry
    }
  };

  const openActionSheet = (customer: CustomerWithActivePlan, mode: ActionModalMode = 'actions') => {
    setSelectedCustomer(customer);
    setEditName(customer.name);
    setEditPhone(customer.phoneNumber);
    setEditSource(customer.source);
    setEditNotes(customer.notes ?? '');
    setEditType(customer.customerType);
    setEditOwnerId(customer.ownerId ?? owners[0]?.id ?? null);
    setEditPlanId(customer.activePlan?.planId ?? catalogPlans[0]?.id ?? null);
    setEditPayment(customer.activePlan?.currentLedger?.paymentStatus ?? 'booked');
    setArchiveMode('free');
    setArchiveManualGb('');
    setArchiveReason('');
    setActionError(null);
    setActionMode(mode);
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
          if (editOwnerId === null) {
            throw new Error('Select a target profile.');
          }
          if (selectedCustomer.customerType === 'lead' && editPlanId === null) {
            throw new Error('Select a plan when converting a lead.');
          }
          await updateCustomer(selectedCustomer.id, {
            customerType: editType,
            targetOwnerId: editOwnerId,
            ...(selectedCustomer.customerType === 'lead' && editPlanId !== null
              ? { planId: editPlanId }
              : {}),
          });
        } else {
          await updateCustomer(selectedCustomer.id, {
            customerType: editType,
            ownerId: isTargetInternal ? editOwnerId : null,
          });
        }
      } else if (actionMode === 'change_plan') {
        if (editPlanId !== null) {
          if (selectedCustomer.activePlan) {
            await updateCustomerPlan(selectedCustomer.id, { planId: editPlanId });
          } else {
            await assignCustomerPlan(selectedCustomer.id, { planId: editPlanId });
          }
        }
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
          reason: archiveReason.trim() || null,
        });
      } else if (actionMode === 'convert') {
        await updateCustomer(selectedCustomer.id, {
          customerType: editType === 'lead' ? 'member' : editType,
          ownerId:
            editType === 'member' || editType === 'partner_managed'
              ? editOwnerId
              : null,
        });
        if (editPlanId !== null) {
          await assignCustomerPlan(selectedCustomer.id, { planId: editPlanId });
        }
      }

      setActionMode(null);
      await loadData(true);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setActionSubmitting(false);
    }
  };

  const handleRestore = async (customer: ArchivedCustomer) => {
    try {
      await restoreCustomer(customer.id, {});
      await loadData(true);
    } catch {
      // Ignore
    }
  };

  const renderCustomerCard = ({ item }: { item: CustomerWithActivePlan }) => {
    const isLead = item.customerType === 'lead';
    const plan = item.activePlan;
    const paymentStatus = plan?.currentLedger?.paymentStatus ?? 'booked';
    const paymentColor = PAYMENT_COLORS[paymentStatus];
    const paymentBackground = PAYMENT_BADGE_BACKGROUNDS[paymentStatus];
    const profileName = (item as CustomerWithActivePlan & { ownerName?: string | null }).ownerName
      ?? owners.find((owner) => owner.id === item.ownerId)?.name;
    const tagLabel = item.deletedAt
      ? `Archived${(item as CustomerWithActivePlan & { archivedFromOwnerName?: string | null }).archivedFromOwnerName ? ` • ${(item as CustomerWithActivePlan & { archivedFromOwnerName?: string | null }).archivedFromOwnerName}` : ''}`
      : item.ownerId != null
        ? profileName ?? 'Profile'
        : item.customerType === 'trader_customer'
          ? 'External (Trader)'
          : 'Lead';
    const tagStyle = item.deletedAt
      ? styles.profileTagArchived
      : item.ownerId != null
        ? styles.profileTagOwner
        : item.customerType === 'trader_customer'
          ? styles.profileTagExternal
          : styles.profileTagLead;

    return (
      <View style={styles.card}>
        <View style={styles.cardTopRow}>
          <View style={styles.cardIdentity}>
            <Text style={styles.customerName} numberOfLines={1}>
              {item.name}
            </Text>
            <Pressable
              style={[styles.profileTag, tagStyle]}
              disabled={item.deletedAt != null || item.ownerId == null}
              onPress={() => item.ownerId != null && router.push(`/profile/${item.ownerId}` as never)}
              accessibilityRole={item.ownerId != null && !item.deletedAt ? 'button' : undefined}
            >
              {item.ownerId != null && !item.deletedAt ? <UserRound size={12} color="#C4B5FD" /> : null}
              <Text style={styles.profileTagText} numberOfLines={1}>{tagLabel}</Text>
            </Pressable>
            <View style={styles.phoneRow}>
              <Text style={styles.customerPhone} numberOfLines={1}>
                {item.phoneNumber}
              </Text>
              <View style={styles.sourcePill}>
                <Text style={styles.sourcePillText}>
                  {SOURCE_LABELS[item.source]}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.cardTopRight}>
            <View style={styles.classBadge}>
              <Text style={styles.classBadgeText}>
                {CLASSIFICATION_LABELS[item.customerType]}
              </Text>
            </View>
            {!isLead && (
              <Pressable
                onPress={() => openActionSheet(item, 'actions')}
                hitSlop={8}
                accessibilityLabel="Customer actions"
              >
                <MoreVertical color={colors.textSecondary} size={20} />
              </Pressable>
            )}
          </View>
        </View>

        {isLead ? (
          <View style={styles.leadBody}>
            <Text style={styles.leadMeta}>
              Source: {SOURCE_LABELS[item.source]}
            </Text>
            {item.notes ? (
              <Text style={styles.leadNotes} numberOfLines={2}>
                {item.notes}
              </Text>
            ) : null}
            <Pressable
              style={styles.convertButton}
              onPress={() => openActionSheet(item, 'convert')}
            >
              <Text style={styles.convertButtonText}>Convert</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.planRow}>
            <Text style={styles.planSummary}>
              {plan
                ? `${plan.allocatedGb} GB · ${plan.allocatedMinutes} Min · ${plan.lockedPrice} ${plan.currency}`
                : 'No Active Plan'}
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
                onPress={() => handleCyclePayment(item)}
              >
                <Text style={[styles.paymentPillText, { color: paymentColor }]}>
                  {PAYMENT_LABELS[paymentStatus]}
                </Text>
              </Pressable>
            ) : null}
          </View>
        )}
      </View>
    );
  };

  const typeOptions: Array<CustomerType | 'all'> =
    activeTab === 'customers'
      ? ['all', 'member', 'partner_managed']
      : ['all', 'trader_customer', 'lead'];

  return (
    <View style={styles.container}>
      {/* Top 2-Way Segmented Toggle */}
      <View style={styles.segmentContainer}>
        <Pressable
          style={[
            styles.segmentButton,
            activeTab === 'customers' && styles.segmentButtonActive,
          ]}
          onPress={() => handleTabChange('customers')}
        >
          <Text
            style={[
              styles.segmentText,
              activeTab === 'customers' && styles.segmentTextActive,
            ]}
          >
            Customers
          </Text>
        </Pressable>
        <Pressable
          style={[
            styles.segmentButton,
            activeTab === 'external' && styles.segmentButtonActive,
          ]}
          onPress={() => handleTabChange('external')}
        >
          <Text
            style={[
              styles.segmentText,
              activeTab === 'external' && styles.segmentTextActive,
            ]}
          >
            External
          </Text>
        </Pressable>
      </View>

      {/* Search & + Add */}
      <View style={styles.searchRow}>
        <View style={styles.searchBox}>
          <Search color={colors.textSecondary} size={16} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search name or phone..."
            placeholderTextColor={colors.textSecondary}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
        <Pressable style={styles.addButton} onPress={openCreateModal}>
          <Plus color={colors.textPrimary} size={18} />
          <Text style={styles.addButtonText}>Add</Text>
        </Pressable>
      </View>

      {/* Filter Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterScroll}
        contentContainerStyle={styles.filterContent}
      >
        {activeTab === 'customers' && (
          <Pressable
            style={[
              styles.chip,
              selectedOwnerId !== null && styles.chipActive,
            ]}
            onPress={() => {
              if (owners.length === 0) return;
              if (selectedOwnerId === null) {
                setSelectedOwnerId(owners[0].id);
              } else {
                const idx = owners.findIndex((o) => o.id === selectedOwnerId);
                setSelectedOwnerId(
                  idx + 1 < owners.length ? owners[idx + 1].id : null,
                );
              }
            }}
          >
            <Text
              style={[
                styles.chipText,
                selectedOwnerId !== null && styles.chipTextActive,
              ]}
            >
              {selectedOwnerId === null
                ? 'All Profiles'
                : owners.find((o) => o.id === selectedOwnerId)?.name ?? 'Profile'}
            </Text>
          </Pressable>
        )}

        {typeOptions.map((t) => (
          <Pressable
            key={t}
            style={[styles.chip, typeFilter === t && styles.chipActive]}
            onPress={() => setTypeFilter(t)}
          >
            <Text
              style={[
                styles.chipText,
                typeFilter === t && styles.chipTextActive,
              ]}
            >
              {t === 'all' ? 'All Types' : CLASSIFICATION_LABELS[t]}
            </Text>
          </Pressable>
        ))}

        {(['all', ...PAYMENT_CYCLE] as const).map((p) => (
          <Pressable
            key={p}
            style={[styles.chip, paymentFilter === p && styles.chipActive]}
            onPress={() => setPaymentFilter(p)}
          >
            <Text
              style={[
                styles.chipText,
                paymentFilter === p && styles.chipTextActive,
              ]}
            >
              {p === 'all' ? 'All Payments' : PAYMENT_LABELS[p]}
            </Text>
          </Pressable>
        ))}

        <Pressable
          style={[styles.chip, showArchived && styles.chipActive]}
          onPress={handleToggleArchived}
        >
          <Text
            style={[styles.chipText, showArchived && styles.chipTextActive]}
          >
            Archived
          </Text>
        </Pressable>
      </ScrollView>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.purple} />
        </View>
      ) : error ? (
        <ErrorState error={error} onRetry={() => loadData()} />
      ) : (
        <FlatList
          data={filteredCustomers}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderCustomerCard}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadData(true)}
              tintColor={colors.purple}
            />
          }
          ListFooterComponent={
            showArchived && filteredArchived.length > 0 ? (
              <View style={styles.archivedSection}>
                <Text style={styles.archivedHeading}>Archived Customers</Text>
                {filteredArchived.map((arch) => (
                  <View key={arch.id} style={styles.card}>
                    <View style={styles.cardTopRow}>
                      <View style={styles.cardIdentity}>
                        <Text style={styles.customerName}>{arch.name}</Text>
                        <View style={[styles.profileTag, styles.profileTagArchived]}>
                          <Text style={styles.profileTagText} numberOfLines={1}>
                            Archived{arch.archivedFromOwnerId != null ? ` • ${owners.find((owner) => owner.id === arch.archivedFromOwnerId)?.name ?? ''}` : ''}
                          </Text>
                        </View>
                        <Text style={styles.customerPhone}>
                          {arch.phoneNumber}
                        </Text>
                      </View>
                      <Pressable
                        style={styles.restoreButton}
                        onPress={() => handleRestore(arch)}
                      >
                        <RotateCcw color={colors.textPrimary} size={14} />
                        <Text style={styles.restoreButtonText}>Restore</Text>
                      </Pressable>
                    </View>
                  </View>
                ))}
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>No Customers Found</Text>
              <Text style={styles.emptySubtitle}>
                Adjust your filters or tap + Add to create one.
              </Text>
            </View>
          }
        />
      )}

      {/* Create Customer Modal */}
      <Modal
        visible={createVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setCreateVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>New Customer</Text>
              <Pressable onPress={() => setCreateVisible(false)} hitSlop={8}>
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
                {(
                  ['member', 'partner_managed', 'trader_customer', 'lead'] as CustomerType[]
                ).map((t) => (
                  <Pressable
                    key={t}
                    style={[
                      styles.chip,
                      newType === t && styles.chipActive,
                    ]}
                    onPress={() => setNewType(t)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        newType === t && styles.chipTextActive,
                      ]}
                    >
                      {CLASSIFICATION_LABELS[t]}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {(newType === 'member' || newType === 'partner_managed') && (
                <>
                  <Text style={styles.inputLabel}>Profile</Text>
                  <View style={styles.optionRow}>
                    {owners.map((o) => (
                      <Pressable
                        key={o.id}
                        style={[
                          styles.chip,
                          newOwnerId === o.id && styles.chipActive,
                        ]}
                        onPress={() => setNewOwnerId(o.id)}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            newOwnerId === o.id && styles.chipTextActive,
                          ]}
                        >
                          {o.name}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </>
              )}

              <Text style={styles.inputLabel}>Source</Text>
              <View style={styles.optionRow}>
                {(
                  ['whatsapp', 'messenger', 'phone', 'other'] as CustomerSource[]
                ).map((s) => (
                  <Pressable
                    key={s}
                    style={[
                      styles.chip,
                      newSource === s && styles.chipActive,
                    ]}
                    onPress={() => setNewSource(s)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        newSource === s && styles.chipTextActive,
                      ]}
                    >
                      {SOURCE_LABELS[s]}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {newType !== 'lead' && catalogPlans.length > 0 && (
                <>
                  <Text style={styles.inputLabel}>Initial Plan (Optional)</Text>
                  <View style={styles.optionRow}>
                    <Pressable
                      style={[
                        styles.chip,
                        newPlanId === null && styles.chipActive,
                      ]}
                      onPress={() => setNewPlanId(null)}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          newPlanId === null && styles.chipTextActive,
                        ]}
                      >
                        None
                      </Text>
                    </Pressable>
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
                </>
              )}

              {newType !== 'lead' && (
                <>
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
                </>
              )}

              <Text style={styles.inputLabel}>Notes</Text>
              <TextInput
                style={styles.input}
                placeholder="Optional notes"
                placeholderTextColor={colors.textSecondary}
                value={newNotes}
                onChangeText={setNewNotes}
              />

              {createError ? (
                <Text style={styles.formError}>{createError}</Text>
              ) : null}
            </ScrollView>

            <View style={styles.modalFooter}>
              <Pressable
                style={styles.cancelButton}
                onPress={() => setCreateVisible(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={styles.submitButton}
                onPress={handleCreateCustomer}
                disabled={createSubmitting}
              >
                {createSubmitting ? (
                  <ActivityIndicator size="small" color={colors.textPrimary} />
                ) : (
                  <Text style={styles.submitButtonText}>Create</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Action Sheet & Edit Modals */}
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
                  ? selectedCustomer?.name ?? 'Actions'
                  : actionMode === 'edit_info'
                    ? 'Edit Customer Info'
                    : actionMode === 'change_type'
                      ? 'Change Classification'
                      : actionMode === 'change_plan'
                        ? 'Change Plan'
                        : actionMode === 'change_payment'
                          ? 'Change Payment Status'
                          : actionMode === 'archive'
                            ? 'Archive Customer'
                            : 'Convert Lead'}
              </Text>
              <Pressable onPress={() => setActionMode(null)} hitSlop={8}>
                <X color={colors.textSecondary} size={20} />
              </Pressable>
            </View>

            {actionMode === 'actions' ? (
              <View style={styles.actionList}>
                <Pressable
                  style={styles.actionItem}
                  onPress={() => setActionMode('edit_info')}
                >
                  <Text style={styles.actionItemText}>Edit Customer Info</Text>
                </Pressable>
                <Pressable
                  style={styles.actionItem}
                  onPress={() => setActionMode('change_type')}
                >
                  <Text style={styles.actionItemText}>
                    Change Customer Classification
                  </Text>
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
                    <Text style={styles.actionItemText}>Edit / Change Plan</Text>
                  </Pressable>
                )}
                <Pressable
                  style={styles.actionItem}
                  onPress={() => setActionMode('change_payment')}
                >
                  <Text style={styles.actionItemText}>
                    Change the Payment Status
                  </Text>
                </Pressable>
                <Pressable
                  style={styles.actionItem}
                  onPress={() => setActionMode('archive')}
                >
                  <Text style={[styles.actionItemText, { color: '#F87171' }]}>
                    Remove / Archive
                  </Text>
                </Pressable>
                <Pressable
                  style={styles.actionItem}
                  onPress={handleDeletePermanently}
                  disabled={actionSubmitting}
                >
                  <Text style={[styles.actionItemText, { color: '#F87171' }]}>
                    Delete Permanently
                  </Text>
                </Pressable>
              </View>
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

                  {(actionMode === 'change_type' || actionMode === 'convert') && (
                    <>
                      <Text style={styles.inputLabel}>Classification</Text>
                      <View style={styles.optionRow}>
                        {(
                          ['member', 'partner_managed', 'trader_customer', 'lead'] as CustomerType[]
                        ).map((t) => (
                          <Pressable
                            key={t}
                            style={[
                              styles.chip,
                              editType === t && styles.chipActive,
                            ]}
                            onPress={() => setEditType(t)}
                          >
                            <Text
                              style={[
                                styles.chipText,
                                editType === t && styles.chipTextActive,
                              ]}
                            >
                              {CLASSIFICATION_LABELS[t]}
                            </Text>
                          </Pressable>
                        ))}
                      </View>

                      {actionMode === 'change_type' &&
                        (selectedCustomer?.customerType === 'member' ||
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

                      {(editType === 'member' || editType === 'partner_managed') && (
                        <>
                          <Text style={styles.inputLabel}>
                            {actionMode === 'change_type' &&
                            (selectedCustomer?.customerType === 'trader_customer' ||
                              selectedCustomer?.customerType === 'lead')
                              ? 'Target Profile'
                              : 'Profile'}
                          </Text>
                          <View style={styles.optionRow}>
                            {owners.map((o) => (
                              <Pressable
                                key={o.id}
                                style={[
                                  styles.chip,
                                  editOwnerId === o.id && styles.chipActive,
                                ]}
                                onPress={() => setEditOwnerId(o.id)}
                              >
                                <Text
                                  style={[
                                    styles.chipText,
                                    editOwnerId === o.id && styles.chipTextActive,
                                  ]}
                                >
                                  {o.name}
                                </Text>
                              </Pressable>
                            ))}
                          </View>
                        </>
                      )}
                    </>
                  )}

                  {(actionMode === 'change_plan' ||
                    actionMode === 'convert' ||
                    (actionMode === 'change_type' &&
                      selectedCustomer?.customerType === 'lead' &&
                      (editType === 'member' || editType === 'partner_managed'))) && (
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
                                editPlanId === pl.id && styles.chipTextActive,
                              ]}
                            >
                              {pl.name} ({pl.totalGb}GB · {pl.price} {pl.currency})
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    </>
                  )}

                  {actionMode === 'change_payment' && (
                    <>
                      <Text style={styles.inputLabel}>Payment Status</Text>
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
                    </>
                  )}

                  {actionMode === 'archive' && (
                    <>
                      <Text style={styles.inputLabel}>Archive Mode</Text>
                      <View style={styles.optionRow}>
                        {(['free', 'consume_usage', 'manual_entry'] as ArchiveMode[]).map(
                          (m) => (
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
                          ),
                        )}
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
                        </>
                      )}
                      <Text style={styles.inputLabel}>Reason (Optional)</Text>
                      <TextInput
                        style={styles.input}
                        value={archiveReason}
                        onChangeText={setArchiveReason}
                      />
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
          planModalCustomer?.ownerId != null
            ? (owners.find((o) => o.id === planModalCustomer.ownerId)?.activePool
                ?.remainingGb ?? null)
            : null
        }
        poolRemainingMinutes={
          planModalCustomer?.ownerId != null
            ? (owners.find((o) => o.id === planModalCustomer.ownerId)?.activePool
                ?.remainingMinutes ?? null)
            : null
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
  segmentContainer: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 12,
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segmentButton: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: 'center',
  },
  segmentButtonActive: {
    backgroundColor: colors.purple,
  },
  segmentText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  segmentTextActive: {
    color: colors.textPrimary,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    marginTop: 12,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 40,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: colors.textPrimary,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.purple,
    paddingHorizontal: 12,
    height: 40,
    borderRadius: 10,
  },
  addButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  filterScroll: {
    maxHeight: 46,
    marginTop: 10,
  },
  filterContent: {
    paddingHorizontal: 16,
    gap: 8,
    alignItems: 'center',
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.card,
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
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 24,
    gap: 12,
  },
  card: {
    width: '100%',
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 10,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardIdentity: {
    flex: 1,
  },
  customerName: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  profileTag: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: '100%',
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  profileTagOwner: {
    backgroundColor: 'rgba(139, 92, 246, 0.16)',
    borderColor: 'rgba(139, 92, 246, 0.5)',
  },
  profileTagArchived: {
    backgroundColor: colors.cardHeader,
    borderColor: colors.border,
  },
  profileTagExternal: {
    backgroundColor: 'rgba(234, 179, 8, 0.14)',
    borderColor: 'rgba(234, 179, 8, 0.45)',
  },
  profileTagLead: {
    backgroundColor: colors.cardHeader,
    borderColor: colors.border,
  },
  profileTagText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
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
  cardTopRight: {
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
  leadBody: {
    gap: 6,
  },
  leadMeta: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  leadNotes: {
    fontSize: 13,
    color: colors.textPrimary,
  },
  convertButton: {
    alignSelf: 'flex-start',
    marginTop: 4,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: colors.purple,
  },
  convertButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  planRow: {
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
  archivedSection: {
    marginTop: 16,
    gap: 10,
  },
  archivedHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  restoreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: colors.purple,
  },
  restoreButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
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
  optionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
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
    gap: 8,
  },
  actionItem: {
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  actionItemText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
  },
});
