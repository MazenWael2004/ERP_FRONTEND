import { createHash } from 'node:crypto';

// Fixed field ordering and IDs make the token independent of SQL row ordering.
export function inactiveContractSnapshot(contract, contacts, phones, documents) {
  const keys = ['id','customer_id','is_inactive','workflow_status','customer_name_ar','customer_name_en',
    'customer_type_id','commercial_activity_id','structure','parent_customer_id','tax_registration_type',
    'tax_number','tax_exemption_national_id','tax_exemption_comment','registration_number','license_number',
    'zone_id','geographic_governorate_id','geographic_district_id','geographic_shiyakha_id','street',
    'building_number','gln_code','google_maps_url','latitude','longitude','program_id','main_subscription_service_id',
    'contract_type_id','subscription_price','installation_date','notes','next_subscription_due_date','last_paid_month'];
  const values = keys.map((key) => contract[key] ?? null);
  const byId = (a, b) => Number(a.id) - Number(b.id);
  const contactValues = [...contacts].sort(byId).map((c) => [c.id, c.name_ar, c.name_en, c.contact_type, c.national_id, c.email]);
  const phoneValues = [...phones].sort(byId).map((p) => [p.id, p.contact_id, p.phone_number, p.phone_type, Boolean(p.is_primary)]);
  const documentValues = [...documents].sort(byId).map((d) => [d.id, d.type, d.file_name, d.file_path]);
  return createHash('sha256').update(JSON.stringify([values, contactValues, phoneValues, documentValues])).digest('hex');
}
