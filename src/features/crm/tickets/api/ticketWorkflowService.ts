import { api } from 'src/shared/api/axios';

export type TicketStatus = 'NEW' | 'OPEN' | 'ASSIGNED' | 'IN_PROGRESS' | 'WAITING_CUSTOMER' | 'RESOLVED' | 'CLOSED' | 'CANCELLED';
export type TicketPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
export type TicketSource = 'PHONE' | 'WHATSAPP' | 'FACEBOOK' | 'EMAIL' | 'WEBSITE' | 'BRANCH' | 'OTHER';
export type TicketType =
  | 'SOFTWARE_ISSUE'
  | 'DATABASE_ISSUE'
  | 'NETWORK_ISSUE'
  | 'REPLICATION_ISSUE'
  | 'HARDWARE_ISSUE'
  | 'INSTALLATION_SUPPORT'
  | 'GENERAL_SUPPORT'
  // Kept for reading historical tickets until the category migration is applied.
  | 'TECHNICAL' | 'BILLING' | 'COLLECTION' | 'INSTALLATION' | 'COMPLAINT' | 'TRAINING' | 'INFORMATION' | 'OTHER';

export type Ticket = {
  id: number; ticket_number: string; contract_id: number; customer_id: number; customer_code?: number | string | null; ticket_type: TicketType;
  priority: TicketPriority; source: TicketSource | 'CALL_CENTER'; status: TicketStatus; subject: string; description: string; assigned_to?: number | null;
  assigned_name_ar?: string | null; assigned_name_en?: string | null; customer_name_ar?: string | null;
  customer_name_en?: string | null; opened_at: string; first_response_at?: string | null; resolved_at?: string | null; closed_at?: string | null;
  opened_by_name_ar?: string | null; opened_by_name_en?: string | null; assigned_by_name_ar?: string | null; assigned_by_name_en?: string | null;
  assigned_at?: string | null; received_at?: string | null; resolved_by_name_ar?: string | null; resolved_by_name_en?: string | null; closed_by_name_ar?: string | null; closed_by_name_en?: string | null;
  contractor_name_ar?: string | null; contractor_name_en?: string | null; contractor_contact_type?: string | null; contractor_mobile_phone?: string | null;
  resolution_note?: string | null; return_note?: string | null; availableActions?: string[];
};
export type TicketDetails = { ticket: Ticket; comments: Array<{ id:number; comment:string; is_internal:boolean; created_at:string; created_by_name_ar?:string }>; attachments: Array<{id:number;file_name:string;file_path:string;mime_type:string;file_size:number;is_resolution?:boolean;created_at:string;uploaded_by_name_ar?:string}>; history: Array<{ id:number; action_code:string; old_status?:string; new_status?:string; notes?:string; created_at:string; performed_by_name_ar?:string }> };
export type ContractOption = { id:number; customer_code?:string | null; customer_name_ar?:string | null; customer_name_en?:string | null };
export type Assignee = { id:number; name_ar?:string | null; name_en?:string | null };
export type TechnicianHierarchy = { supervisors: Assignee[]; technicians: Array<Assignee & { supervisor_id:number }> };

function data<T>(response: { data: { data?: T } }): T {
  return response.data.data as T;
}
export const getTickets = async (filters: { status?: string; priority?: string; ticketType?: string; search?: string } = {}) => data<Ticket[]>(await api.get('/tickets',{ params: filters }));
export const getTicket = async (id:number) => data<TicketDetails>(await api.get(`/tickets/${id}`));
export const getTicketContracts = async () => data<ContractOption[]>(await api.get('/tickets/contracts'));
export const getTicketAssignees = async () => data<Assignee[]>(await api.get('/tickets/assignees'));
export const getTicketTechnicians = async () => data<TechnicianHierarchy>(await api.get('/tickets/technicians'));
export const createTicket = async (payload: { contractId:number; subject:string; description:string; ticketType:TicketType; priority:TicketPriority; source:TicketSource }) => data<TicketDetails>(await api.post('/tickets',payload));
export const updateTicket = async (id:number,payload: { status?:TicketStatus; assignedTo?:number | null; resolutionNote?:string; priority?:TicketPriority; ticketType?:TicketType; subject?:string; description?:string }) => data<TicketDetails>(await api.patch(`/tickets/${id}`,payload));
export const addTicketComment = async (id:number,payload: { comment:string; isInternal?:boolean }) => data<TicketDetails>(await api.post(`/tickets/${id}/comments`,payload));
export const assignTicketTechnician = async (id:number,payload:{supervisorId:number;technicianId:number}) => data<TicketDetails>(await api.post(`/tickets/${id}/assign-technician`,payload));
export const returnTicketToTechnicalManager = async (id:number,payload:{note?:string}) => data<TicketDetails>(await api.post(`/tickets/${id}/return-to-technical-manager`,payload));
export const addTicketAttachments = async (id:number,files:File[]) => { const form = new FormData(); files.forEach(file=>form.append('attachments',file)); return data<TicketDetails>(await api.post(`/tickets/${id}/attachments`,form)); };

export const resolveTicket = async (id:number, note:string, files:File[]) => { const form = new FormData(); form.append('resolutionNote', note); files.forEach(file => form.append('attachments', file)); return data<TicketDetails>(await api.post(`/tickets/${id}/resolve`, form)); };
