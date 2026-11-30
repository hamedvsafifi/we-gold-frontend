export type Id = number;

export type CustomerType = 'member' | 'partner_managed' | 'trader_customer' | 'lead';
export type CustomerSource = 'phone' | 'messenger' | 'whatsapp' | 'other';
export type SlotMode = 'paid' | 'free';
export type PaymentStatus = 'booked' | 'verified' | 'prepaid' | 'owed' | 'active';
export type PlanLifetimeStatus = 'scheduled' | 'active' | 'expired' | 'cancelled';
export type AdjustmentKind = 'addon' | 'external' | 'carryover' | 'consumed';
export type ArchiveMode = 'free' | 'consume_usage' | 'manual_entry';

export type CycleMonth = string;

export interface Owner {
  id: Id;
  name: string;
  phoneNumber: string;
  createdAt: string;
  updatedAt: string;
}

export interface CatalogPool {
  id: Id;
  code: string;
  name: string;
  totalGb: number;
  totalMinutes: number;
  price: number;
  currency: string;
  withLandline: boolean;
  baseSlots: number;
  maxSlots: number;
  extraSlotPrice: number;
  createdAt: string;
  updatedAt: string;
}

export interface CatalogPlan {
  id: Id;
  code: string;
  name: string;
  totalGb: number;
  totalMinutes: number;
  price: number;
  currency: string;
  createdAt: string;
  updatedAt: string;
}

export interface OwnerPool {
  id: Id;
  ownerId: Id;
  poolId: Id;
  allocatedGb: number;
  allocatedMinutes: number;
  lockedPrice: number;
  currency: string;
  baseSlots: number;
  extraSlots: number;
  extraSlotPrice: number;
  maxSlots: number;
  startedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface OwnerPoolWithCatalog extends OwnerPool {
  pool: CatalogPool;
}

export interface PoolCapacity {
  addonGb: number;
  carryoverGb: number;
  consumedArchiveGb: number;
  totalAvailableGb: number;
  usedGb: number;
  remainingGb: number;
  usedMinutes: number;
  remainingMinutes: number;
  activeSlots: number;
  usedSlots: number;
  remainingSlots: number;
  totalMonthlyCost: number;
}

export type OwnerWithActivePool = Owner & {
  activePool: (OwnerPool & PoolCapacity & { pool: CatalogPool | null }) | null;
};

export interface Customer {
  id: Id;
  ownerId: Id | null;
  archivedFromOwnerId: Id | null;
  name: string;
  phoneNumber: string;
  source: CustomerSource;
  contactHandle: string | null;
  customerType: CustomerType;
  notes: string | null;
  deletedAt: string | null;
  archiveReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerPlan {
  id: Id;
  customerId: Id;
  ownerId: Id | null;
  ownerPoolId: Id | null;
  planId: Id | null;
  lifetimeStatus: PlanLifetimeStatus;
  allocatedGb: number;
  allocatedMinutes: number;
  lockedPrice: number;
  currency: string;
  billingCycleDay: number;
  startedAt: string;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Ledger {
  id: Id;
  customerPlanId: Id;
  cycleMonth: CycleMonth;
  baseFee: number;
  addonFee: number;
  totalBilled: number;
  paymentStatus: PaymentStatus;
  dueDate: string | null;
  paidAt: string | null;
  createdAt: string;
}

export interface Adjustment {
  id: Id;
  ownerPoolId: Id | null;
  customerId: Id | null;
  kind: AdjustmentKind;
  periodMonth: CycleMonth | null;
  gb: number;
  minutes: number;
  slots: number;
  money: number;
  note: string | null;
  createdAt: string;
}

export interface Settlement {
  id: Id;
  customerId: Id;
  customerPlanId: Id;
  cycleMonth: CycleMonth;
  deletionMode: ArchiveMode;
  recordedConsumedGb: number;
  recordedConsumedMinutes: number;
  refundOrDueAmount: number;
  notes: string | null;
  settledAt: string;
}

export type CustomerWithActivePlan = Customer & {
  activePlan:
    | (CustomerPlan & {
        plan: CatalogPlan | null;
        currentLedger: Ledger | null;
      })
    | null;
};

export type ArchivedCustomer = Customer & {
  latestSettlement: Settlement | null;
  lastPlan: CustomerPlan | null;
};

export interface PaymentBucket {
  count: number;
  amount: number;
}

export interface PlanBreakdownItem {
  planId: Id | null;
  planName: string;
  allocatedGb: number;
  count: number;
  totalGb: number;
  totalRevenue: number;
}

/**
 * IDs in stats come from raw SQL rows, so Postgres bigint values are strings.
 */
export interface ProfileStats {
  ownerId: string;
  ownerName: string;
  phoneNumber: string;
  hasPool: boolean;
  ownerPoolId: string | null;
  poolName: string | null;
  withLandline: boolean;
  totalCustomers: number;
  memberCount: number;
  partnerManagedCount: number;
  booked: PaymentBucket;
  verified: PaymentBucket;
  prepaid: PaymentBucket;
  owed: PaymentBucket;
  active: PaymentBucket;
  paidSummary: PaymentBucket;
  unpaidSummary: PaymentBucket;
  planBreakdown: PlanBreakdownItem[];
  baseGb: number;
  addonGb: number;
  carryoverGb: number;
  consumedArchiveGb: number;
  totalAvailableGb: number;
  usedGb: number;
  remainingGb: number;
  baseMinutes: number;
  usedMinutes: number;
  remainingMinutes: number;
  baseSlots: number;
  extraSlots: number;
  activeSlots: number;
  maxSlots: number;
  usedSlots: number;
  remainingSlots: number;
  poolBaseCost: number;
  extraSlotsCost: number;
  totalPoolCost: number;
  expectedRevenue: number;
  collectedRevenue: number;
  uncollectedRevenue: number;
  poolAdjustmentsMoney: number;
  settlementsMoney: number;
  expectedNetProfit: number;
  collectedNetProfit: number;
}

export interface OverviewStats {
  totalProfiles: number;
  profilesWithPoolCount: number;
  totalActiveCustomers: number;
  inPoolCustomers: number;
  memberCount: number;
  partnerManagedCount: number;
  traderCustomersCount: number;
  leadsCount: number;
  archivedCustomersCount: number;
  booked: PaymentBucket;
  verified: PaymentBucket;
  prepaid: PaymentBucket;
  owed: PaymentBucket;
  active: PaymentBucket;
  paidSummary: PaymentBucket;
  unpaidSummary: PaymentBucket;
  planBreakdown: PlanBreakdownItem[];
  totalBaseGb: number;
  totalAddonGb: number;
  totalCarryoverGb: number;
  totalConsumedArchiveGb: number;
  totalPoolGbCapacity: number;
  totalUsedGb: number;
  totalRemainingGb: number;
  totalBaseMinutes: number;
  totalUsedMinutes: number;
  totalRemainingMinutes: number;
  totalActiveSlots: number;
  totalMaxSlots: number;
  totalUsedSlots: number;
  totalRemainingSlots: number;
  totalPoolBaseCost: number;
  totalExtraSlotsCost: number;
  totalPoolCost: number;
  inPoolExpectedRevenue: number;
  inPoolCollectedRevenue: number;
  inPoolUncollectedRevenue: number;
  traderExpectedRevenue: number;
  traderCollectedRevenue: number;
  traderUncollectedRevenue: number;
  totalExpectedRevenue: number;
  totalCollectedRevenue: number;
  totalUncollectedRevenue: number;
  poolSpecificAdjustmentsMoney: number;
  generalExternalMoney: number;
  totalAdjustmentsMoney: number;
  settlementsMoney: number;
  overallExpectedNetProfit: number;
  overallCollectedNetProfit: number;
  profilesBreakdown: ProfileStats[];
}

export interface CreateOwnerDto {
  name: string;
  phoneNumber: string;
}

export interface UpdateOwnerDto {
  name?: string;
  phoneNumber?: string;
}

export interface SetOwnerPoolDto {
  poolId: Id;
  lockedPrice?: number;
}

export interface CreatePoolAdjustmentDto {
  kind?: 'addon' | 'carryover';
  periodMonth?: CycleMonth;
  customerId?: Id;
  gb?: number;
  minutes?: number;
  slots?: number;
  money?: number;
  note?: string;
}

export interface UpdateAdjustmentDto {
  periodMonth?: CycleMonth;
  gb?: number;
  minutes?: number;
  money?: number;
  note?: string;
}

export interface CreateCustomerDto {
  slotMode?: SlotMode;
  customerType: CustomerType;
  ownerId?: Id;
  name: string;
  phoneNumber: string;
  source?: CustomerSource;
  contactHandle?: string;
  notes?: string;
}

export interface QueryCustomersDto {
  month?: CycleMonth;
  ownerId?: Id;
  customerType?: CustomerType;
  includeArchived?: boolean;
  onlyArchived?: boolean;
}

export interface UpdateCustomerDto {
  name?: string;
  phoneNumber?: string;
  source?: CustomerSource;
  contactHandle?: string | null;
  notes?: string | null;
  customerType?: CustomerType;
  ownerId?: Id | null;
  targetOwnerId?: Id;
  planId?: Id;
  allocatedGb?: number;
  allocatedMinutes?: number;
  lockedPrice?: number;
  billingCycleDay?: number;
}

export interface AssignCustomerPlanDto {
  slotMode?: SlotMode;
  saveAsTemplate?: boolean;
  templateName?: string;
  planId?: Id;
  allocatedGb?: number;
  allocatedMinutes?: number;
  lockedPrice?: number;
  billingCycleDay?: number;
  cycleMonth?: CycleMonth;
  paymentStatus?: PaymentStatus;
}

export interface UpdateCustomerPlanDto {
  saveAsTemplate?: boolean;
  templateName?: string;
  planId?: Id | null;
  allocatedGb?: number;
  allocatedMinutes?: number;
  lockedPrice?: number;
  billingCycleDay?: number;
  cycleMonth?: CycleMonth;
}

export interface UpdateCustomerLedgerDto {
  cycleMonth?: CycleMonth;
  paymentStatus: PaymentStatus;
  addonFee?: number;
  dueDate?: string | null;
  paidAt?: string | null;
}

export interface CreateCustomerAddonDto {
  gb: number;
  minutes?: number;
  addonFee: number;
  cycleMonth?: CycleMonth;
  note?: string;
}

export interface SwapCustomersDto {
  customerAId: Id;
  customerBId: Id;
}

export interface TransferCustomerDto {
  slotMode?: SlotMode;
  targetOwnerId: Id;
}

export interface ArchiveCustomerDto {
  mode: ArchiveMode;
  cycleMonth?: CycleMonth;
  manualGb?: number;
  manualMinutes?: number;
  refundOrDueAmount?: number;
  reason?: string | null;
}

export interface RestoreCustomerDto {
  customerType?: CustomerType;
  ownerId?: Id;
}

export interface QueryStatsDto {
  cycleMonth?: CycleMonth;
}

export interface ResetCycleDto {
  prevMonth: string;
  newMonth: string;
}

export interface MonthlyResetDto {
  prevMonth: string;
  newMonth: string;
}

export interface CreateExternalMoneyDto {
  money: number;
  periodMonth?: CycleMonth;
  note?: string;
}

export interface DeleteOwnerResponse {
  deleted: true;
  owner: Pick<Owner, 'id' | 'name'>;
}

export interface DeleteOwnerPoolResponse {
  deleted: true;
  ownerPool: OwnerPool;
}

export interface AdjustmentMutationResponse {
  adjustment: Adjustment;
  ownerPool: OwnerPool;
}

export interface DeleteAdjustmentResponse {
  deleted: true;
  adjustment: Adjustment;
}

export interface DeleteCustomerResponse {
  deleted: true;
  customerId: Id;
}

export interface CustomerPlanAssignmentResponse {
  customerPlan: CustomerPlan;
  ledger: Ledger;
}

export interface CustomerPlanUpdateResponse {
  customerPlan: CustomerPlan;
  ledger: Ledger | null;
}

export interface CustomerAddonResponse {
  customerId: Id;
  cycleMonth: CycleMonth;
  addonGb: number;
  addonMinutes: number;
  addonFee: number;
  basePlanGb: number;
  basePlanMinutes: number;
}

export interface SwapCustomersResponse {
  swapped: true;
  customers: Array<Pick<Customer, 'id' | 'name' | 'ownerId'>>;
}

export interface TransferCustomerResponse {
  transferred: true;
  customerId: Id;
  fromOwnerId: Id | null;
  toOwnerId: Id;
  ownerPoolId: Id;
}

export interface ArchiveCustomerResponse {
  archived: true;
  customer: Customer;
  settlement: Settlement | null;
}

export interface RestoreCustomerResponse {
  restored: true;
  customer: Customer;
}

export interface UndoMovementResponse {
  undone: true;
  type: 'transferred' | 'swapped';
}

export interface ResetCycleResponse {
  reset: true;
  prevMonth: string;
  newMonth: string;
  carryovers: Adjustment[];
  ledgerCount: number;
}

export interface MonthlyResetResponse {
  reset: true;
  prevMonth: string;
  newMonth: string;
}

export interface ResetAllBookedResponse {
  updatedCount: number;
}

export interface ClearResponse {
  cleared: true;
}

export interface ApiErrorPayload {
  statusCode?: number;
  message?: string | string[];
  error?: string;
  code?: string;
  [key: string]: unknown;
}

export type ApiErrorBody = ApiErrorPayload | string | null;
