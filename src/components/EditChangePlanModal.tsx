import { X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { ApiError, updateCustomerPlan } from '../services/api';
import { colors } from '../theme/colors';
import type { CatalogPlan, CustomerWithActivePlan, Id } from '../types/api';

interface EditChangePlanModalProps {
  visible: boolean;
  customer: CustomerWithActivePlan | null;
  catalogPlans: CatalogPlan[];
  /** Current remaining GB in the customer's pool (if in a pool). */
  poolRemainingGb?: number | null;
  /** Current remaining minutes in the customer's pool (if in a pool). */
  poolRemainingMinutes?: number | null;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}

export function EditChangePlanModal({
  visible,
  customer,
  catalogPlans,
  poolRemainingGb,
  poolRemainingMinutes,
  onClose,
  onSaved,
}: EditChangePlanModalProps) {
  const [selectedPlanId, setSelectedPlanId] = useState<Id | null>(null);
  const [gbInput, setGbInput] = useState('');
  const [minutesInput, setMinutesInput] = useState('');
  const [priceInput, setPriceInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!visible || !customer) return;
    const active = customer.activePlan;
    setSelectedPlanId(active?.planId ?? null);
    setGbInput(active ? String(active.allocatedGb) : '');
    setMinutesInput(active ? String(active.allocatedMinutes) : '');
    setPriceInput(active ? String(active.lockedPrice) : '');
    setErrorMsg(null);
  }, [visible, customer]);

  if (!customer) return null;

  const handleSelectPackage = (pkg: CatalogPlan) => {
    setSelectedPlanId(pkg.id);
    setGbInput(String(pkg.totalGb));
    setMinutesInput(String(pkg.totalMinutes));
    setPriceInput(String(pkg.price));
    setErrorMsg(null);
  };

  const handleSelectCustom = () => {
    setSelectedPlanId(null);
    setErrorMsg(null);
  };

  const handleChangeGb = (text: string) => {
    setGbInput(text);
    setSelectedPlanId(null);
    setErrorMsg(null);
  };

  const handleChangeMinutes = (text: string) => {
    setMinutesInput(text);
    setSelectedPlanId(null);
    setErrorMsg(null);
  };

  const handleChangePrice = (text: string) => {
    setPriceInput(text);
    setSelectedPlanId(null);
    setErrorMsg(null);
  };

  const parsedGb = Number(gbInput);
  const parsedMinutes = Number(minutesInput);
  const parsedPrice = Number(priceInput);

  const isInPool = customer.ownerId !== null;
  const hasPoolHint =
    isInPool &&
    poolRemainingGb !== undefined &&
    poolRemainingGb !== null &&
    poolRemainingMinutes !== undefined &&
    poolRemainingMinutes !== null;

  const currentCustomerGb = customer.activePlan?.allocatedGb ?? 0;
  const currentCustomerMin = customer.activePlan?.allocatedMinutes ?? 0;
  const remainingGbAfterSave = hasPoolHint
    ? poolRemainingGb + currentCustomerGb - (Number.isFinite(parsedGb) ? parsedGb : 0)
    : null;
  const remainingMinAfterSave = hasPoolHint
    ? poolRemainingMinutes +
      currentCustomerMin -
      (Number.isFinite(parsedMinutes) ? parsedMinutes : 0)
    : null;

  const isOverPool =
    (remainingGbAfterSave !== null && remainingGbAfterSave < 0) ||
    (remainingMinAfterSave !== null && remainingMinAfterSave < 0);

  const handleSave = async () => {
    if (
      !Number.isFinite(parsedGb) ||
      parsedGb < 0 ||
      !Number.isFinite(parsedMinutes) ||
      parsedMinutes < 0 ||
      !Number.isFinite(parsedPrice) ||
      parsedPrice < 0
    ) {
      setErrorMsg('Please enter valid non-negative numbers for Data, Minutes, and Price.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      await updateCustomerPlan(customer.id, {
        planId: selectedPlanId,
        allocatedGb: parsedGb,
        allocatedMinutes: parsedMinutes,
        lockedPrice: parsedPrice,
      });
      await onSaved();
      onClose();
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Failed to update plan.';
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>Edit / Change Plan</Text>
              <Text style={styles.subtitle}>{customer.name}</Text>
            </View>
            <Pressable onPress={onClose} hitSlop={8} disabled={submitting}>
              <X color={colors.textSecondary} size={20} />
            </Pressable>
          </View>

          <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
            <Text style={styles.inputLabel}>Package Preset</Text>
            <View style={styles.optionRow}>
              <Pressable
                style={[styles.chip, selectedPlanId === null && styles.chipActive]}
                onPress={handleSelectCustom}
              >
                <Text
                  style={[
                    styles.chipText,
                    selectedPlanId === null && styles.chipTextActive,
                  ]}
                >
                  Custom
                </Text>
              </Pressable>
              {catalogPlans.map((pl) => (
                <Pressable
                  key={pl.id}
                  style={[styles.chip, selectedPlanId === pl.id && styles.chipActive]}
                  onPress={() => handleSelectPackage(pl)}
                >
                  <Text
                    style={[
                      styles.chipText,
                      selectedPlanId === pl.id && styles.chipTextActive,
                    ]}
                  >
                    {pl.name} ({pl.totalGb}GB · {pl.price} {pl.currency})
                  </Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.row}>
              <View style={styles.col}>
                <Text style={styles.inputLabel}>Data (GB)</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  value={gbInput}
                  onChangeText={handleChangeGb}
                  placeholder="0"
                  placeholderTextColor={colors.textSecondary}
                />
              </View>
              <View style={styles.col}>
                <Text style={styles.inputLabel}>Minutes</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  value={minutesInput}
                  onChangeText={handleChangeMinutes}
                  placeholder="0"
                  placeholderTextColor={colors.textSecondary}
                />
              </View>
            </View>

            <Text style={styles.inputLabel}>Price (EGP)</Text>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              value={priceInput}
              onChangeText={handleChangePrice}
              placeholder="0"
              placeholderTextColor={colors.textSecondary}
            />

            {hasPoolHint && (
              <Text style={[styles.poolHint, isOverPool && styles.poolHintWarn]}>
                Pool remaining after save: {remainingGbAfterSave} GB ·{' '}
                {remainingMinAfterSave} min
              </Text>
            )}

            {errorMsg ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            ) : null}
          </ScrollView>

          <View style={styles.footer}>
            <Pressable
              style={styles.cancelBtn}
              onPress={onClose}
              disabled={submitting}
            >
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </Pressable>
            <Pressable
              style={[styles.saveBtn, submitting && styles.saveBtnDisabled]}
              onPress={handleSave}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color={colors.textPrimary} size="small" />
              ) : (
                <Text style={styles.saveBtnText}>Save Plan</Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'flex-end',
  },
  card: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    maxHeight: '85%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 13,
    marginTop: 2,
  },
  body: {
    maxHeight: 420,
  },
  inputLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
    marginTop: 10,
  },
  optionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 6,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardHeader,
  },
  chipActive: {
    borderColor: colors.purple,
    backgroundColor: 'rgba(139, 92, 246, 0.18)',
  },
  chipText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '500',
  },
  chipTextActive: {
    color: colors.textPrimary,
    fontWeight: '600',
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  col: {
    flex: 1,
  },
  input: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.textPrimary,
    fontSize: 14,
  },
  poolHint: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 10,
  },
  poolHintWarn: {
    color: '#F87171',
  },
  errorBox: {
    marginTop: 12,
    padding: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(248, 113, 113, 0.12)',
    borderWidth: 1,
    borderColor: '#F87171',
  },
  errorText: {
    color: '#F87171',
    fontSize: 13,
  },
  footer: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  cancelBtnText: {
    color: colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  saveBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: colors.purple,
    alignItems: 'center',
  },
  saveBtnDisabled: {
    opacity: 0.6,
  },
  saveBtnText: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
});
