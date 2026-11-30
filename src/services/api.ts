/// <reference types="expo/types" />

import { Platform } from 'react-native';

import type {
  Adjustment,
  AdjustmentMutationResponse,
  ApiErrorPayload,
  ArchivedCustomer,
  ArchiveCustomerDto,
  ArchiveCustomerResponse,
  AssignCustomerPlanDto,
  CatalogPlan,
  CatalogPool,
  ClearResponse,
  CreateCustomerAddonDto,
  CreateCustomerDto,
  CreateExternalMoneyDto,
  CreateOwnerDto,
  CreatePoolAdjustmentDto,
  Customer,
  CustomerAddonResponse,
  CustomerPlanAssignmentResponse,
  CustomerPlanUpdateResponse,
  CustomerWithActivePlan,
  DeleteAdjustmentResponse,
  DeleteCustomerResponse,
  DeleteOwnerPoolResponse,
  DeleteOwnerResponse,
  Id,
  Ledger,
  MonthlyResetDto,
  MonthlyResetResponse,
  OverviewStats,
  Owner,
  OwnerPoolWithCatalog,
  OwnerWithActivePool,
  ProfileStats,
  QueryCustomersDto,
  QueryStatsDto,
  ResetAllBookedResponse,
  ResetCycleDto,
  ResetCycleResponse,
  RestoreCustomerDto,
  RestoreCustomerResponse,
  SetOwnerPoolDto,
  SwapCustomersDto,
  SwapCustomersResponse,
  TransferCustomerDto,
  TransferCustomerResponse,
  UndoMovementResponse,
  UpdateAdjustmentDto,
  UpdateCustomerDto,
  UpdateCustomerLedgerDto,
  UpdateCustomerPlanDto,
  UpdateOwnerDto,
} from '../types/api';

const DEFAULT_API_BASE_URL =
  Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://localhost:8000';

const env = (
  globalThis as {
    process?: { env?: Record<string, string | undefined> };
  }
).process?.env;

export let API_BASE_URL = (
  env?.EXPO_PUBLIC_API_BASE_URL || DEFAULT_API_BASE_URL
).replace(/\/+$/, '');

export function setApiBaseUrl(baseUrl: string): void {
  API_BASE_URL = baseUrl.replace(/\/+$/, '');
}

export function getApiBaseUrl(): string {
  return API_BASE_URL;
}

type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE';

interface RequestOptions {
  method?: HttpMethod;
  body?: unknown;
  query?: object;
}

export class ApiError extends Error {
  readonly status: number;
  readonly url: string;
  readonly rawBody: string;
  readonly payload: unknown;

  constructor(
    message: string,
    status: number,
    url = '',
    rawBody = '',
    payload: unknown = null,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.url = url;
    this.rawBody = rawBody;
    this.payload = payload;
  }
}

function buildQuery(params?: object): string {
  if (!params) return '';

  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    searchParams.append(key, String(value));
  }

  const query = searchParams.toString();
  return query ? `?${query}` : '';
}

function safeParse(text: string): unknown {
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function extractErrorMessage(payload: unknown, status: number): string {
  if (typeof payload === 'string' && payload.trim()) {
    const text = payload.trim();
    return text.startsWith('<') ? `Request failed with status ${status}` : text;
  }

  if (payload && typeof payload === 'object') {
    const body = payload as ApiErrorPayload;
    if (typeof body.message === 'string' && body.message.trim()) {
      return body.message.trim();
    }
    if (Array.isArray(body.message) && body.message.length > 0) {
      return body.message.map((item) => String(item)).join('; ');
    }
    if (typeof body.error === 'string' && body.error.trim()) {
      return body.error.trim();
    }
  }

  return `Request failed with status ${status}`;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query } = options;
  const url = `${API_BASE_URL}${path}${buildQuery(query)}`;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  if (__DEV__) {
    console.log(`[API ->] ${method} ${url}`);
  }
  const startedAt = Date.now();

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch (error) {
    if (__DEV__) {
      console.log(`[API <-] NETWORK_ERROR ${url} (${Date.now() - startedAt}ms)`);
    }
    const detail = error instanceof Error ? error.message : String(error);
    throw new ApiError(
      `Cannot reach backend at ${API_BASE_URL}. Check that NestJS is running and CORS allows this origin.`,
      0,
      url,
      detail,
      null,
    );
  }

  if (__DEV__) {
    console.log(`[API <-] ${response.status} ${url} (${Date.now() - startedAt}ms)`);
  }

  const text = await response.text();
  const payload = safeParse(text);

  if (!response.ok) {
    throw new ApiError(
      extractErrorMessage(payload, response.status),
      response.status,
      url,
      text,
      payload,
    );
  }

  return payload as T;
}

const idPath = (id: Id): string => encodeURIComponent(String(id));

export function getRoot(): Promise<string> {
  return request<string>('/');
}

export function getDocs(): Promise<string> {
  return request<string>('/docs');
}

export function getCatalogPools(): Promise<CatalogPool[]> {
  return request<CatalogPool[]>('/catalogs/pools');
}

export function getCatalogPlans(): Promise<CatalogPlan[]> {
  return request<CatalogPlan[]>('/catalogs/plans');
}

export function createOwner(dto: CreateOwnerDto): Promise<Owner> {
  return request<Owner>('/owners', { method: 'POST', body: dto });
}

export function getOwners(query?: QueryStatsDto): Promise<OwnerWithActivePool[]> {
  return request<OwnerWithActivePool[]>('/owners', { query });
}

export function updateOwner(id: Id, dto: UpdateOwnerDto): Promise<Owner> {
  return request<Owner>(`/owners/${idPath(id)}`, { method: 'PATCH', body: dto });
}

export function deleteOwner(id: Id): Promise<DeleteOwnerResponse> {
  return request<DeleteOwnerResponse>(`/owners/${idPath(id)}`, { method: 'DELETE' });
}

export function setOwnerPool(
  ownerId: Id,
  dto: SetOwnerPoolDto,
): Promise<OwnerPoolWithCatalog> {
  return request<OwnerPoolWithCatalog>(`/owners/${idPath(ownerId)}/pool`, {
    method: 'POST',
    body: dto,
  });
}

export function updateOwnerPool(
  ownerId: Id,
  dto: SetOwnerPoolDto,
): Promise<OwnerPoolWithCatalog> {
  return request<OwnerPoolWithCatalog>(`/owners/${idPath(ownerId)}/pool`, {
    method: 'PATCH',
    body: dto,
  });
}

export function deleteOwnerPool(ownerId: Id): Promise<DeleteOwnerPoolResponse> {
  return request<DeleteOwnerPoolResponse>(`/owners/${idPath(ownerId)}/pool`, {
    method: 'DELETE',
  });
}

export function getOwnerPoolAdjustments(poolId: Id): Promise<Adjustment[]> {
  return request<Adjustment[]>(`/owner-pools/${idPath(poolId)}/adjustments`);
}

export function createOwnerPoolAdjustment(
  poolId: Id,
  dto: CreatePoolAdjustmentDto,
): Promise<AdjustmentMutationResponse> {
  return request<AdjustmentMutationResponse>(
    `/owner-pools/${idPath(poolId)}/adjustments`,
    { method: 'POST', body: dto },
  );
}

export function updateAdjustment(
  id: Id,
  dto: UpdateAdjustmentDto,
): Promise<Adjustment> {
  return request<Adjustment>(`/adjustments/${idPath(id)}`, {
    method: 'PATCH',
    body: dto,
  });
}

export function deleteAdjustment(id: Id): Promise<DeleteAdjustmentResponse> {
  return request<DeleteAdjustmentResponse>(`/adjustments/${idPath(id)}`, {
    method: 'DELETE',
  });
}

export function createCustomer(dto: CreateCustomerDto): Promise<Customer> {
  return request<Customer>('/customers', { method: 'POST', body: dto });
}

export function getCustomers(
  query?: QueryCustomersDto,
): Promise<CustomerWithActivePlan[]> {
  return request<CustomerWithActivePlan[]>('/customers', { query });
}

export function getArchivedCustomers(): Promise<ArchivedCustomer[]> {
  return request<ArchivedCustomer[]>('/customers/archived');
}

export function deleteCustomer(id: Id): Promise<DeleteCustomerResponse> {
  return request<DeleteCustomerResponse>(`/customers/${idPath(id)}`, {
    method: 'DELETE',
  });
}

export function deleteCustomerPermanently(
  id: Id,
): Promise<DeleteCustomerResponse> {
  return request<DeleteCustomerResponse>(`/customers/${idPath(id)}/permanent`, {
    method: 'DELETE',
  });
}

export function assignCustomerPlan(
  id: Id,
  dto: AssignCustomerPlanDto,
): Promise<CustomerPlanAssignmentResponse> {
  return request<CustomerPlanAssignmentResponse>(`/customers/${idPath(id)}/plan`, {
    method: 'POST',
    body: dto,
  });
}

export function createCustomerAddon(
  id: Id,
  dto: CreateCustomerAddonDto,
): Promise<CustomerAddonResponse> {
  return request<CustomerAddonResponse>(`/customers/${idPath(id)}/addons`, {
    method: 'POST',
    body: dto,
  });
}

export function updateCustomer(
  id: Id,
  dto: UpdateCustomerDto,
): Promise<Customer> {
  return request<Customer>(`/customers/${idPath(id)}`, {
    method: 'PATCH',
    body: dto,
  });
}

export function updateCustomerPlan(
  id: Id,
  dto: UpdateCustomerPlanDto,
): Promise<CustomerPlanUpdateResponse> {
  return request<CustomerPlanUpdateResponse>(`/customers/${idPath(id)}/plan`, {
    method: 'PATCH',
    body: dto,
  });
}

export function updateCustomerLedger(
  id: Id,
  dto: UpdateCustomerLedgerDto,
): Promise<Ledger> {
  return request<Ledger>(`/customers/${idPath(id)}/ledger`, {
    method: 'PATCH',
    body: dto,
  });
}

export function swapCustomers(dto: SwapCustomersDto): Promise<SwapCustomersResponse> {
  return request<SwapCustomersResponse>('/customers/swap', {
    method: 'POST',
    body: dto,
  });
}

export function transferCustomer(
  id: Id,
  dto: TransferCustomerDto,
): Promise<TransferCustomerResponse> {
  return request<TransferCustomerResponse>(`/customers/${idPath(id)}/transfer`, {
    method: 'POST',
    body: dto,
  });
}

export function archiveCustomer(
  id: Id,
  dto: ArchiveCustomerDto,
): Promise<ArchiveCustomerResponse> {
  return request<ArchiveCustomerResponse>(`/customers/${idPath(id)}/archive`, {
    method: 'POST',
    body: dto,
  });
}

export function restoreCustomer(
  id: Id,
  dto: RestoreCustomerDto,
): Promise<RestoreCustomerResponse> {
  return request<RestoreCustomerResponse>(`/customers/${idPath(id)}/restore`, {
    method: 'POST',
    body: dto,
  });
}

export function undoCustomerMovement(id: Id): Promise<UndoMovementResponse> {
  return request<UndoMovementResponse>(`/customers/${idPath(id)}/undo-movement`, {
    method: 'POST',
  });
}

export function getProfileStats(query?: QueryStatsDto): Promise<ProfileStats[]> {
  return request<ProfileStats[]>('/stats/profiles', { query });
}

export function getProfileStatsByOwner(
  ownerId: Id,
  query?: QueryStatsDto,
): Promise<ProfileStats> {
  return request<ProfileStats>(`/stats/profiles/${idPath(ownerId)}`, { query });
}

export function getOverviewStats(query?: QueryStatsDto): Promise<OverviewStats> {
  return request<OverviewStats>('/stats/overview', { query });
}

export function resetCycle(dto: ResetCycleDto): Promise<ResetCycleResponse> {
  return request<ResetCycleResponse>('/stats/reset-cycle', {
    method: 'POST',
    body: dto,
  });
}

export function createExternalMoney(dto: CreateExternalMoneyDto): Promise<Adjustment[]> {
  return request<Adjustment[]>('/settings/external-money', {
    method: 'POST',
    body: dto,
  });
}

export function getExternalMoney(): Promise<Adjustment[]> {
  return request<Adjustment[]>('/settings/external-money');
}

export function monthlyReset(dto: MonthlyResetDto): Promise<MonthlyResetResponse> {
  return request<MonthlyResetResponse>('/settings/monthly-reset', {
    method: 'POST',
    body: dto,
  });
}

export function resetAllBooked(
  query?: QueryStatsDto,
): Promise<ResetAllBookedResponse> {
  return request<ResetAllBookedResponse>('/settings/reset-all-booked', {
    method: 'POST',
    query,
  });
}

export function clearCustomers(): Promise<ClearResponse> {
  return request<ClearResponse>('/settings/clear-customers', { method: 'DELETE' });
}

export function clearAll(): Promise<ClearResponse> {
  return request<ClearResponse>('/settings/clear-all', { method: 'DELETE' });
}
