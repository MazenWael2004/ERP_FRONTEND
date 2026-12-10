import { api } from 'src/shared/api/axios';

export type DashboardSummary = {
  new_contracts_this_month: number;
  new_contracts_last_month: number;
  reactivations_this_month: number;
  reactivations_last_month: number;
  activated_contracts: number;
  activated_contracts_last_month: number;
  total_collected_this_month: number;
  total_collected_last_month: number;
  average_ticket_resolution_minutes: number;
  resolved_tickets_this_month: number;
  total_invoiced: number;
  total_collected: number;
  collection_rate: number;
  total_debt: number;
  monthly_billed_vs_collected: Array<{
    month_key: string;
    month_start: string;
    invoiced_amount: number;
    collected_amount: number;
  }>;
  collections_by_payment_method: Array<{
    label: string;
    amount: number;
    collection_count: number;
  }>;
  collections_by_status: Array<{
    status: string;
    amount: number;
    collection_count: number;
  }>;
  technician_ticket_performance: Array<{
    user_id: number;
    user_name: string;
    assigned_ticket_count: number;
    resolved_ticket_count: number;
    average_resolution_minutes: number;
  }>;
  alerts: {
    unremitted_collections_amount: number;
    overdue_remittance_count: number;
    overdue_installation_count: number;
    underperforming_zone_id: number | null;
    underperforming_zone_name: string | null;
    underperforming_zone_collection_rate: number | null;
    collection_rate_target: number;
    overdue_threshold_minutes: number;
    overdue_ticket_count: number;
    financial_changes_count: number;
    financial_review_window_days: number;
  };
};

export const fetchDashboardSummary = async (): Promise<DashboardSummary> => {
  const response = await api.get('/dashboard/summary');
  return response.data.data;
};
