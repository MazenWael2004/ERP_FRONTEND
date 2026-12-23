import { api } from 'src/shared/api/axios';

export type ServiceRequestItemPayload = { serviceId: number; quantity: number };

export const fetchRequestZones = async () => (await api.get('/service-requests/zones')).data;
export const fetchZoneContracts = async (zoneId: number) => (await api.get('/service-requests/contracts', { params: { zoneId } })).data;
export const fetchContractById = async (contractId: number, hardware = false, byCode = false) =>
  (await api.get(hardware ? '/service-requests/hardware/contracts' : '/service-requests/contracts', { params: byCode ? { customerCode: contractId } : { contractId } })).data;
export const fetchApprovedServiceRequestsForCollection = async (contractId: number, byCode = false) =>
  (await api.get('/service-requests/approved-for-collection', { params: byCode ? { customerCode: contractId } : { contractId } })).data;
export const createAdditionalServiceCollection = async (payload: unknown) =>
  (await api.post('/collections', payload)).data;
export const fetchRequestCatalog = async (hardware = false) => (await api.get(hardware ? '/service-requests/hardware/catalog' : '/service-requests/catalog')).data;
export const createServiceRequest = async (payload: { contractId: number; notes: string; items: ServiceRequestItemPayload[] }, hardware = false) =>
  (await api.post(hardware ? '/service-requests/hardware/requests' : '/service-requests', payload)).data;
export const fetchPendingServiceRequests = async () => (await api.get('/service-requests/pending')).data;
export const approveServiceRequest = async (id: number, managerNotes: string) => (await api.post(`/service-requests/${id}/approve`, { managerNotes })).data;
export const rejectServiceRequest = async (id: number, rejectionReason: string, managerNotes: string) =>
  (await api.post(`/service-requests/${id}/reject`, { rejectionReason, managerNotes })).data;
