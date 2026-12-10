import fs from 'node:fs/promises';
import db, { sql } from '../../config/db.js';
import AppError from '../../errors/AppError.js';
import CustomerService, { normalizeContractLocation, normalizeTaxRegistration, normalizeCommercialRegistration, normalizeCustomerStructure, resolveChainParent } from './customerService.js';
import GeographyRepository from '../geography/geographyRepository.js';
import UserRoleRepository from '../user_roles/user_roleRepository.js';
import { CONTRACT_SCOPE, resolveContractScope } from './contractScope.js';
import { inactiveContractSnapshot } from './inactiveContractSnapshot.js';
import InvoiceRepository from '../invoices/invoiceRepository.js';
import CollectionRepository from '../collections/collectionRepository.js';
import SubscriptionRepository from '../subscriptions/subscriptionRepository.js';
import { derivePaymentState } from '../collections/collectionAllocation.js';
import RolePermissionRepository from '../role_permissions/role_permissionRepository.js';
import TaskRepository from '../tasks/taskRepository.js';
import { notifyCallCenterContractCheck } from '../notifications/notificationService.js';

const text = (value) => String(value ?? '').trim() || null;
const audit = (value) => value == null || value === '' ? '—' : String(value);

// Restore the same stopped contract and save the reviewed customer information.
// Every database change, including the audit entries, shares one transaction.
export async function reactivateContract(req, res, next) {
  const files = req.files || [];
  let tx;
  try {
    const contractId = Number(req.params.contractId);
    const actor = Number(req.user.userId);
    if (!Number.isInteger(contractId) || contractId < 1 || contractId > 2147483647) throw new AppError('Invalid contract.', 400);
    let data;
    try { data = JSON.parse(req.body?.payload || '{}'); } catch { throw new AppError('Invalid customer data.', 400); }
    if (!text(data.customerNameAr) || ![1, 2].includes(Number(data.customerTypeId)) || !Array.isArray(data.contacts) || !data.contacts.length || data.contacts.length > 50) {
      throw new AppError('بيانات العميل أو جهات الاتصال غير مكتملة.', 400);
    }
    if (!Array.isArray(data.documentNames) || !Array.isArray(data.deletedDocumentIds)) throw new AppError('Invalid documents.', 400);
    if (Array.isArray(data.payments) && data.payments.length) {
      const permission = await RolePermissionRepository.checkUserPermission(actor, '/collect-subscriptions', 'READ');
      if (!permission.hasRoles || !permission.allowed) throw new AppError('ليس لديك صلاحية تحصيل الاشتراكات.', 403);
    }
    const accessible = await CustomerService.getInactiveContracts(actor);
    const scoped = accessible.find((row) => Number(row.id) === contractId);
    if (!scoped) throw new AppError('العقد غير متاح أو ليس لديك صلاحية الوصول إليه.', 404);
    const roles = await UserRoleRepository.getRolesByUserId(actor);
    if (!roles.some((role) => ['SYSTEM_ADMIN', 'CALL_CENTER'].includes(role.code))) {
      throw new AppError('ليس لديك صلاحية إعادة تفعيل العقد.', 403);
    }
    const scope = roles.some((role) => role.code === 'CALL_CENTER') ? CONTRACT_SCOPE.ALL : resolveContractScope(roles);

    tx = new sql.Transaction(db);
    await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
    const result = await tx.request().input('id', sql.Int, contractId).query(`
      SELECT c.*,cu.name_ar AS customer_name_ar,cu.name_en AS customer_name_en,cu.customer_type_id,cu.commercial_activity_id,
        cu.structure,cu.parent_customer_id,cu.tax_registration_type,cu.tax_number,
        cu.tax_exemption_national_id,cu.tax_exemption_comment,cu.registration_number,cu.license_number
      FROM contracts c WITH (UPDLOCK,HOLDLOCK)
      JOIN customers cu WITH (UPDLOCK,HOLDLOCK) ON cu.id=c.customer_id AND cu.is_deleted=0
      WHERE c.id=@id AND c.is_deleted=0;
    `);
    const contract = result.recordset[0];
    if (!contract || !contract.is_inactive || contract.workflow_status !== 'ACTIVATED' || Number(contract.zone_id || 0) !== Number(scoped.zone_id || 0)) {
      throw new AppError('تغيرت حالة العقد أو نطاقه. حدّث الصفحة وحاول مرة أخرى.', 409);
    }
    data.structure = normalizeCustomerStructure(data.structure, data.parentCustomerId);
    data.parentCustomerId = await resolveChainParent({ structure: data.structure, parentCustomerId: data.parentCustomerId, customerTypeId: data.customerTypeId, customerId: contract.customer_id, transaction: tx });
    Object.assign(data, normalizeTaxRegistration(data));
    data.registrationNumber = normalizeCommercialRegistration(data.structure, data.registrationNumber);
    if (Number(data.customerTypeId) === 1) data.commercialActivityId = null;
    else {
      const activity = Number(data.commercialActivityId);
      if (!Number.isInteger(activity) || activity < 1) throw new AppError('النشاط التجاري مطلوب.', 400);
      const active = await tx.request().input('id', sql.Int, activity).query('SELECT id FROM commercial_activities WHERE id=@id AND is_active=1');
      if (!active.recordset.length) throw new AppError('النشاط التجاري غير متاح.', 400);
      data.commercialActivityId = activity;
    }
    const newZone = Number(data.zoneId);
    if (!Number.isInteger(newZone) || newZone < 1) throw new AppError('الفرع مطلوب.', 400);
    const zoneCheck = await tx.request().input('zone', sql.Int, newZone).input('actor', sql.Int, actor)
      .input('allZones', sql.Bit, scope === CONTRACT_SCOPE.ALL).input('hierarchy', sql.Bit, scope === CONTRACT_SCOPE.HIERARCHY_ZONES).query(`
        WITH hierarchy AS (
          SELECT id FROM users WHERE id=@actor AND is_deleted=0
          UNION ALL SELECT u.id FROM users u JOIN hierarchy h ON u.manager_user_id=h.id WHERE u.is_deleted=0
        )
        SELECT z.id FROM zones z WHERE z.id=@zone AND z.is_deleted=0 AND (
          @allZones=1 OR EXISTS (SELECT 1 FROM user_zones uz WHERE uz.zone_id=z.id AND
            (uz.user_id=@actor OR (@hierarchy=1 AND uz.user_id IN (SELECT id FROM hierarchy))))
        ) OPTION (MAXRECURSION 100);
      `);
    if (!zoneCheck.recordset.length) throw new AppError('الفرع غير متاح ضمن نطاق صلاحياتك.', 403);
    const address = data.address || {};
    const geography = await GeographyRepository.resolveContractAddress(tx, address);
    if (!geography) throw new AppError('العنوان الجغرافي غير صالح.', 400);
    const location = normalizeContractLocation(address);
    const { latitude, longitude } = location;
    address.googleMapsUrl = location.googleMapsUrl;

    const existingContacts = await tx.request().input('customerId', sql.Int, contract.customer_id).query(`
      SELECT c.*, (SELECT COUNT(*) FROM customer_contacts other WHERE other.contact_id=c.id AND other.is_deleted=0 AND other.customer_id<>@customerId) AS other_customers
      FROM customer_contacts cc WITH (UPDLOCK,HOLDLOCK) JOIN contacts c WITH (UPDLOCK,HOLDLOCK) ON c.id=cc.contact_id AND c.is_deleted=0
      WHERE cc.customer_id=@customerId AND cc.is_deleted=0;
      SELECT p.* FROM contact_phones p WITH (UPDLOCK,HOLDLOCK) JOIN customer_contacts cc WITH (UPDLOCK,HOLDLOCK) ON cc.contact_id=p.contact_id
      WHERE cc.customer_id=@customerId AND cc.is_deleted=0 AND p.is_deleted=0;
    `);
    const oldContacts = existingContacts.recordsets[0];
    const oldPhones = existingContacts.recordsets[1];
    const existingDocuments = await tx.request().input('customerId', sql.Int, contract.customer_id).query(`
      SELECT id,type,file_name,file_path FROM customer_documents WITH (UPDLOCK,HOLDLOCK)
      WHERE customer_id=@customerId AND is_deleted=0 ORDER BY id;
    `);
    if (!data.snapshot || data.snapshot !== inactiveContractSnapshot(contract, oldContacts, oldPhones, existingDocuments.recordset)) {
      throw new AppError('تغيرت بيانات العقد أو العميل منذ تحميلها. أعد اختيار العقد ثم حاول مجددًا.', 409);
    }

    // Build a new reactivation invoice without changing prior invoices or collections.
    const plan = data.plan;
    if (!plan || typeof plan !== 'object') throw new AppError('بيانات الاشتراك مطلوبة.', 400);
    const programId = Number(plan.programId), serviceId = Number(plan.mainSubscriptionServiceId), typeId = Number(plan.contractTypeId);
    if (![programId, serviceId, typeId].every((id) => Number.isInteger(id) && id > 0)) throw new AppError('بيانات البرنامج أو الاشتراك غير صالحة.', 400);
    const validProgram = await tx.request().input('id', sql.Int, programId).query('SELECT id FROM programs WHERE id=@id AND is_deleted=0');
    const validType = await tx.request().input('id', sql.Int, typeId).query('SELECT * FROM contract_types WHERE id=@id AND is_active=1');
    const catalog = await InvoiceRepository.getContractCatalogConfiguration(tx, serviceId);
    const mainService = catalog.find((entry) => entry.catalogKey === 'MAIN_SUBSCRIPTION');
    const joiningService = catalog.find((entry) => entry.catalogKey === 'JOINING_FEE');
    const offer = validType.recordset[0];
    if (!validProgram.recordset.length || !offer || !mainService || !joiningService || joiningService.billingType !== 'ONE_TIME') throw new AppError('البرنامج أو نوع العقد أو خدمات الاشتراك غير متاحة.', 400);
    const price = Number(mainService.subscriptionFee), joiningFee = Number(joiningService.joiningFee);
    const discount = Number(offer.discount_percentage), joiningDiscount = Number(offer.joining_fee_discount_percentage);
    if (![price, joiningFee, discount, joiningDiscount].every(Number.isFinite) || price <= 0 || joiningFee < 0 || discount < 0 || discount > 100 || joiningDiscount < 0 || joiningDiscount > 100) throw new AppError('أسعار وخصومات العرض غير صالحة.', 400);
    const months = Array.isArray(data.selectedMonths) ? [...data.selectedMonths].sort() : null;
    if (!months || months.length > Number(offer.max_months) || (offer.requires_selected_months && !months.length) || new Set(months).size !== months.length || months.some((month) => !/^\d{4}-(0[1-9]|1[0-2])$/.test(month))) throw new AppError('أشهر الاشتراك المحددة غير صالحة.', 400);
    if (offer.auto_select_consecutive) {
      const [year, month] = (months[0] || '').split('-').map(Number);
      if (months.length !== Number(offer.max_months) || months.some((value, index) => { const next = new Date(Date.UTC(year, month - 1 + index, 1)); return value !== next.toISOString().slice(0, 7); })) throw new AppError('يجب اختيار كامل فترة العرض المتتالية.', 400);
    } else if (months.some((value, index) => { const [year, month] = months[0].split('-').map(Number); return value !== new Date(Date.UTC(year, month - 1 + index, 1)).toISOString().slice(0, 7); })) throw new AppError('يجب أن تكون الأشهر متتالية.', 400);
    for (const month of months) {
      const existing = await tx.request().input('id', sql.Int, contractId).input('month', sql.Date, `${month}-01`).query('SELECT id FROM contract_subscription_periods WITH (UPDLOCK,HOLDLOCK) WHERE contract_id=@id AND billing_month=@month');
      if (existing.recordset.length) throw new AppError(`يوجد اشتراك مسجل بالفعل لشهر ${month}. اختر أشهراً أخرى لتجنب تكرار الفواتير.`, 409);
    }
    const installation = text(plan.installationDate), planNotes = text(plan.notes);
    if (installation && (!/^\d{4}-\d{2}-\d{2}$/.test(installation) || Number.isNaN(Date.parse(installation)))) throw new AppError('تاريخ التركيب غير صالح.', 400);
    if (planNotes && planNotes.length > 1000) throw new AppError('الملاحظات طويلة جداً.', 400);
    const round = (value) => Math.round((value + Number.EPSILON) * 100) / 100;
    const monthlyNet = round(price * (1 - discount / 100));
    const joiningNet = round(joiningFee * (1 - joiningDiscount / 100));
    const total = round(joiningNet + monthlyNet * months.length);
    const payments = Array.isArray(data.payments) ? data.payments : [];
    if (!payments.length || payments.length > 20 || payments.some((item) => !Number.isFinite(Number(item.amount)) || Number(item.amount) <= 0 || Math.abs(Math.round(Number(item.amount) * 100) - Number(item.amount) * 100) > 0.000001 || !Number.isInteger(Number(item.paymentMethodId)) || Number(item.paymentMethodId) < 1 || !/^\d+$/.test(String(item.paymentDetails?.receiptNumber || '')))) throw new AppError('بيانات التحصيل غير مكتملة.', 400);
    const paid = round(payments.reduce((sum, item) => sum + Number(item.amount), 0));
    if (paid > total) throw new AppError('مبلغ التحصيل يتجاوز إجمالي الفاتورة.', 400);
    const planChanges = [
      ['programId', 'البرنامج', contract.program_id, programId], ['mainSubscriptionServiceId', 'خدمة الاشتراك', contract.main_subscription_service_id, serviceId],
      ['contractTypeId', 'نوع العقد', contract.contract_type_id, typeId], ['subscriptionPrice', 'سعر الاشتراك الشهري', contract.subscription_price, price],
      ['installationDate', 'تاريخ التركيب', contract.installation_date ? new Date(contract.installation_date).toISOString().slice(0, 10) : null, installation], ['notes', 'ملاحظات العقد', contract.notes, planNotes],
    ].filter(([, , before, after]) => audit(before) !== audit(after)).map(([field, label, before, after]) => ({ field, label, before: audit(before), after: audit(after) }));
    await tx.request().input('id', sql.Int, contractId).input('actor', sql.Int, actor)
      .input('program', sql.Int, programId).input('service', sql.Int, serviceId).input('type', sql.Int, typeId)
      .input('price', sql.Decimal(12, 2), price).input('installation', sql.Date, installation).input('notes', sql.NVarChar(1000), planNotes)
      .query('UPDATE contracts SET program_id=@program,main_subscription_service_id=@service,contract_type_id=@type,subscription_price=@price,installation_date=@installation,notes=@notes,updated_by=@actor,updated_at=SYSDATETIME() WHERE id=@id');
    const subtotal = round(joiningFee + price * months.length);
    const invoiceId = await InvoiceRepository.createInvoice(tx, { invoiceNumber: `${Date.now()}8${String(contractId).padStart(6, '0')}`, invoiceDate: new Date(), contractId, subtotal, discountAmount: round(subtotal - total), discountPercentage: discount, totalAmount: total, statusId: 14, notes: 'فاتورة إعادة تفعيل العقد', createdBy: actor });
    const joiningLine = await InvoiceRepository.createInvoiceLine(tx, { invoiceId, subscriptionPeriodId: null, serviceId: joiningService.id, description: joiningService.nameEn, quantity: 1, unitPrice: joiningFee, discountPercentage: joiningDiscount, discountAmount: round(joiningFee - joiningNet), lineTotal: joiningNet, statusId: 14, createdBy: actor });
    const outstanding = [];
    for (const month of months) {
      const period = await SubscriptionRepository.createPeriod(tx, { contractId, billingMonth: `${month}-01`, baseAmount: price, discountPercentage: discount, netAmount: monthlyNet, statusId: 1, createdBy: actor });
      const invoiceLineId = await InvoiceRepository.createInvoiceLine(tx, { invoiceId, subscriptionPeriodId: period.id, serviceId, description: `Subscription for period ${month}`, quantity: 1, unitPrice: price, discountPercentage: discount, discountAmount: round(price - monthlyNet), lineTotal: monthlyNet, statusId: 14, createdBy: actor });
      outstanding.push({ invoiceLineId, amount: monthlyNet });
    }
    outstanding.push({ invoiceLineId: joiningLine, amount: joiningNet });
    const collectionIds = [];
    for (const payment of payments) {
      let remaining = round(Number(payment.amount));
      const collectionId = await CollectionRepository.createCollection(tx, { contractId, receiptNumber: payment.paymentDetails.receiptNumber, representativeId: actor, paymentMethodId: Number(payment.paymentMethodId), amount: remaining, collectedAt: new Date(), collectionReason: 'تحصيل إعادة تفعيل العقد', notes: planNotes, paymentDetails: payment.paymentDetails, createdBy: actor });
      for (const line of outstanding) {
        const allocated = round(Math.min(remaining, line.amount));
        if (allocated <= 0) continue;
        await CollectionRepository.createCollectionLine(tx, { collectionId, invoiceLineId: line.invoiceLineId, amountPaid: allocated, createdBy: actor });
        remaining = round(remaining - allocated); line.amount = round(line.amount - allocated);
      }
      if (remaining > 0) throw new AppError('مبلغ التحصيل يتجاوز الرصيد المتاح.', 400);
      collectionIds.push(collectionId);
    }
    if (contract.next_subscription_due_date) {
      const paidMonths = await CollectionRepository.getFullyPaidBillingMonths(tx, contractId);
      const state = derivePaymentState(contract.next_subscription_due_date, paidMonths.map((month) => new Date(month).toISOString().slice(0, 7)));
      if (state.advanced) await CollectionRepository.updateContractPaymentState(tx, contractId, state, actor);
    }
    await tx.request().input('id', sql.Int, contractId).input('actor', sql.Int, actor)
      .input('metadata', sql.NVarChar(sql.MAX), JSON.stringify({ changes: planChanges, invoiceId, collectionIds, months }))
      .query(`INSERT system_action_history(contract_id,entity_type,entity_id,action_code,from_status,to_status,description,metadata,performed_by)
        VALUES(@id,'CONTRACT',@id,'REACTIVATION_PLAN_EDITED','ACTIVATED','ACTIVATED',N'تعديل خطة الاشتراك عند إعادة التفعيل',@metadata,@actor)`);

    const changes = [];
    const compare = (field, label, before, after, sensitive = false) => {
      if (audit(before) !== audit(after)) changes.push({ field, label, before: sensitive && before ? '••••' : audit(before), after: sensitive && after ? '••••' : audit(after) });
    };
    const customerFields = [
      ['customerNameAr', 'customer_name_ar', 'اسم العميل'], ['customerTypeId', 'customer_type_id', 'نوع العميل'],
      ['commercialActivityId', 'commercial_activity_id', 'النشاط التجاري'], ['structure', 'structure', 'هيكل العميل'],
      ['parentCustomerId', 'parent_customer_id', 'العميل الرئيسي'], ['taxRegistrationType', 'tax_registration_type', 'نوع التسجيل الضريبي'],
      ['taxNumber', 'tax_number', 'الرقم الضريبي'], ['taxExemptionNationalId', 'tax_exemption_national_id', 'الرقم القومي للإعفاء', true],
      ['taxExemptionComment', 'tax_exemption_comment', 'سبب الإعفاء'], ['registrationNumber', 'registration_number', 'السجل التجاري'], ['licenseNumber', 'license_number', 'رقم الترخيص'],
    ];
    for (const [field, column, label, sensitive] of customerFields) compare(field, label, contract[column], data[field], sensitive);
    await tx.request().query("EXEC sys.sp_set_session_context @key=N'workflow_edit_audit', @value=1;");
    try {
      await tx.request().input('id', sql.Int, contract.customer_id).input('actor', sql.Int, actor)
        .input('name', sql.NVarChar(255), text(data.customerNameAr)).input('type', sql.Int, Number(data.customerTypeId))
        .input('activity', sql.Int, data.commercialActivityId || null).input('structure', sql.VarChar(20), text(data.structure))
        .input('parent', sql.Int, data.parentCustomerId || null).input('taxType', sql.VarChar(20), text(data.taxRegistrationType))
        .input('tax', sql.NVarChar(100), text(data.taxNumber)).input('exemptionId', sql.NVarChar(14), text(data.taxExemptionNationalId))
        .input('exemptionComment', sql.NVarChar(1000), text(data.taxExemptionComment)).input('registration', sql.NVarChar(100), text(data.registrationNumber))
        .input('license', sql.NVarChar(100), text(data.licenseNumber)).query(`
          UPDATE customers SET name_ar=@name,customer_type_id=@type,commercial_activity_id=@activity,structure=@structure,
            parent_customer_id=@parent,tax_registration_type=@taxType,tax_number=@tax,tax_exemption_national_id=@exemptionId,
            tax_exemption_comment=@exemptionComment,registration_number=@registration,license_number=@license,
            updated_by=@actor,updated_at=SYSDATETIME() WHERE id=@id;
        `);
    } finally { await tx.request().query("EXEC sys.sp_set_session_context @key=N'workflow_edit_audit', @value=NULL;"); }

    for (const [field, label, before, after] of [
      ['zoneId', 'الفرع', contract.zone_id, data.zoneId], ['governorateId', 'المحافظة', contract.geographic_governorate_id, geography.governorateId],
      ['districtId', 'القسم', contract.geographic_district_id, geography.districtId], ['shiyakhaId', 'الشياخة', contract.geographic_shiyakha_id, geography.shiyakhaId],
      ['street', 'الشارع', contract.street, text(address.street)], ['buildingNumber', 'رقم المبنى', contract.building_number, text(address.buildingNumber)],
      ['glnCode', 'رمز GLN', contract.gln_code, text(address.glnCode)], ['googleMapsUrl', 'رابط الخريطة', contract.google_maps_url, text(address.googleMapsUrl)],
      ['latitude', 'خط العرض', contract.latitude, latitude], ['longitude', 'خط الطول', contract.longitude, longitude],
    ]) compare(field, label, before, after);
    await tx.request().input('id', sql.Int, contractId).input('actor', sql.Int, actor).input('zone', sql.Int, data.zoneId || null)
      .input('governorate', sql.Int, geography.governorateId).input('district', sql.Int, geography.districtId).input('shiyakha', sql.Int, geography.shiyakhaId)
      .input('street', sql.NVarChar(255), text(address.street)).input('building', sql.NVarChar(50), text(address.buildingNumber))
      .input('gln', sql.NVarChar(100), text(address.glnCode)).input('maps', sql.NVarChar(2048), text(address.googleMapsUrl))
      .input('lat', sql.Decimal(9, 6), latitude).input('lng', sql.Decimal(9, 6), longitude).query(`
        UPDATE contracts SET zone_id=@zone,geographic_governorate_id=@governorate,geographic_district_id=@district,
          geographic_shiyakha_id=@shiyakha,street=@street,building_number=@building,gln_code=@gln,google_maps_url=@maps,
          latitude=@lat,longitude=@lng,is_inactive=0,workflow_status='UNDER_CHECKING',status_id=4,
          checked_at=NULL,checked_by=NULL,approved_at=NULL,approved_by=NULL,assigned_technician_id=NULL,technician_assigned_at=NULL,
          updated_by=@actor,updated_at=SYSDATETIME() WHERE id=@id;
      `);

    const usedContacts = new Set();
    for (const contact of data.contacts) {
      if (!text(contact.nameAr) || !text(contact.type) || !/^\d{14}$/.test(String(contact.nationalId || '')) || !Array.isArray(contact.phones) || contact.phones.length > 10 || (contact.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email))) throw new AppError('بيانات جهة الاتصال غير مكتملة أو غير صالحة.', 400);
      if (!contact.phones.some((phone) => phone.type === 'محمول') || !contact.phones.some((phone) => phone.type === 'هاتف أرضي')) throw new AppError('رقم المحمول والهاتف الأرضي مطلوبان.', 400);
      let contactId = contact.contactId ? Number(contact.contactId) : null;
      const old = contactId ? oldContacts.find((item) => item.id === contactId) : null;
      if (contactId && (!old || usedContacts.has(contactId))) throw new AppError('جهة الاتصال غير صالحة.', 409);
      const phoneIds = new Set();
      const previousPhones = oldPhones.filter((phone) => phone.contact_id === contactId);
      for (const phone of contact.phones) {
        if (!text(phone.number) || !text(phone.type)) throw new AppError('بيانات هاتف جهة الاتصال غير مكتملة.', 400);
        if (!['محمول', 'هاتف أرضي', 'واتساب'].includes(phone.type) || (phone.type === 'هاتف أرضي' ? !/^\d{10}$/.test(phone.number) : !/^(010|011|012|015)\d{8}$/.test(phone.number))) throw new AppError('رقم هاتف جهة الاتصال غير صالح.', 400);
        if (phone.phoneId && (!previousPhones.some((oldPhone) => oldPhone.id === Number(phone.phoneId)) || phoneIds.has(Number(phone.phoneId)))) throw new AppError('رقم الهاتف غير صالح.', 409);
        if (phone.phoneId) phoneIds.add(Number(phone.phoneId));
      }
      const phoneChanged = previousPhones.length !== contact.phones.length || contact.phones.some((phone) => {
        const previous = previousPhones.find((item) => item.id === Number(phone.phoneId));
        return !previous || previous.phone_number !== text(phone.number) || previous.phone_type !== text(phone.type);
      });
      const contactChanged = !old || ['nameAr','nameEn','type','nationalId','email'].some((key) => {
        const column = { nameAr: 'name_ar', nameEn: 'name_en', type: 'contact_type', nationalId: 'national_id', email: 'email' }[key];
        return audit(old[column]) !== audit(text(contact[key]));
      });
      if (old?.other_customers && (contactChanged || phoneChanged)) throw new AppError('جهة الاتصال مشتركة مع عميل آخر؛ عدّلها من صفحة جهات الاتصال أولاً.', 409);
      if (!old) {
        const created = await tx.request().input('actor', sql.Int, actor).input('nameAr', sql.NVarChar(255), text(contact.nameAr))
          .input('nameEn', sql.NVarChar(255), text(contact.nameEn)).input('type', sql.NVarChar(255), text(contact.type))
          .input('nationalId', sql.VarChar(50), text(contact.nationalId)).input('email', sql.VarChar(255), text(contact.email)).query(`
            INSERT contacts(name_ar,name_en,contact_type,national_id,email,created_at,created_by)
            OUTPUT INSERTED.id VALUES(@nameAr,@nameEn,@type,@nationalId,@email,SYSDATETIME(),@actor);
          `);
        contactId = created.recordset[0].id;
        await tx.request().input('customer', sql.Int, contract.customer_id).input('contact', sql.Int, contactId).input('actor', sql.Int, actor)
          .query('INSERT customer_contacts(customer_id,contact_id,created_at,created_by) VALUES(@customer,@contact,SYSDATETIME(),@actor)');
        changes.push({ field: 'contactAdded', label: 'إضافة جهة اتصال', before: '—', after: text(contact.nameAr) });
      } else if (contactChanged) {
        for (const [key, column, label, sensitive] of [['nameAr','name_ar','اسم جهة الاتصال'],['nameEn','name_en','اسم جهة الاتصال بالإنجليزية'],['type','contact_type','صفة جهة الاتصال'],['nationalId','national_id','الرقم القومي لجهة الاتصال',true],['email','email','بريد جهة الاتصال']]) compare(key, label, old[column], text(contact[key]), sensitive);
        await tx.request().input('id', sql.Int, contactId).input('actor', sql.Int, actor).input('nameAr', sql.NVarChar(255), text(contact.nameAr))
          .input('nameEn', sql.NVarChar(255), text(contact.nameEn)).input('type', sql.NVarChar(255), text(contact.type))
          .input('nationalId', sql.VarChar(50), text(contact.nationalId)).input('email', sql.VarChar(255), text(contact.email))
          .query('UPDATE contacts SET name_ar=@nameAr,name_en=@nameEn,contact_type=@type,national_id=@nationalId,email=@email,updated_by=@actor,updated_at=SYSDATETIME() WHERE id=@id');
      }
      usedContacts.add(contactId);
      for (const phone of previousPhones) if (!phoneIds.has(Number(phone.id))) {
        await tx.request().input('id', sql.Int, phone.id).input('actor', sql.Int, actor).query('UPDATE contact_phones SET is_deleted=1,deleted_at=SYSDATETIME(),deleted_by=@actor WHERE id=@id');
        compare('phone', 'هاتف جهة الاتصال', phone.phone_number, null);
      }
      for (const [index, phone] of contact.phones.entries()) {
        const previous = previousPhones.find((item) => item.id === Number(phone.phoneId));
        compare('phone', 'هاتف جهة الاتصال', previous?.phone_number, text(phone.number));
        if (previous && previous.phone_number === text(phone.number) && previous.phone_type === text(phone.type)) continue;
        const request = tx.request().input('contact', sql.Int, contactId).input('actor', sql.Int, actor)
          .input('number', sql.VarChar(30), text(phone.number)).input('type', sql.NVarChar(20), text(phone.type)).input('primary', sql.Bit, index === 0);
        if (previous) await request.input('id', sql.Int, previous.id).query('UPDATE contact_phones SET phone_number=@number,phone_type=@type,updated_at=SYSDATETIME(),updated_by=@actor WHERE id=@id AND contact_id=@contact');
        else await request.query('INSERT contact_phones(contact_id,phone_number,phone_type,is_primary,created_at,created_by) VALUES(@contact,@number,@type,@primary,SYSDATETIME(),@actor)');
      }
    }
    for (const old of oldContacts) if (!usedContacts.has(old.id)) {
      await tx.request().input('customer', sql.Int, contract.customer_id).input('contact', sql.Int, old.id).input('actor', sql.Int, actor)
        .query('UPDATE customer_contacts SET is_deleted=1,deleted_at=SYSDATETIME(),deleted_by=@actor WHERE customer_id=@customer AND contact_id=@contact AND is_deleted=0');
      changes.push({ field: 'contactRemoved', label: 'إزالة جهة اتصال', before: old.name_ar, after: '—' });
    }

    const ids = data.deletedDocumentIds.map(Number);
    if (ids.some((id) => !Number.isInteger(id) || id < 1) || new Set(ids).size !== ids.length) throw new AppError('بيانات المستندات غير صالحة.', 400);
    for (const id of ids) {
      const removed = await tx.request().input('id', sql.Int, id).input('customer', sql.Int, contract.customer_id).input('actor', sql.Int, actor)
        .query('UPDATE customer_documents SET is_deleted=1,deleted_at=SYSDATETIME(),deleted_by=@actor OUTPUT INSERTED.id WHERE id=@id AND customer_id=@customer AND is_deleted=0');
      if (!removed.recordset.length) throw new AppError('تغيرت المستندات. أعد تحميل العقد.', 409);
    }
    for (const document of data.documentNames) {
      const id = Number(document.id), name = text(document.name);
      if (!Number.isInteger(id) || !name || ids.includes(id)) throw new AppError('بيانات المستندات غير صالحة.', 400);
      const renamed = await tx.request().input('id', sql.Int, id).input('customer', sql.Int, contract.customer_id).input('name', sql.NVarChar(255), name).input('actor', sql.Int, actor)
        .query('UPDATE customer_documents SET file_name=@name,updated_by=@actor,updated_at=SYSDATETIME() OUTPUT INSERTED.id WHERE id=@id AND customer_id=@customer AND is_deleted=0');
      if (!renamed.recordset.length) throw new AppError('تغيرت المستندات. أعد تحميل العقد.', 409);
    }
    for (const file of files) await tx.request().input('customer', sql.Int, contract.customer_id).input('name', sql.NVarChar(255), file.originalname)
      .input('path', sql.NVarChar(500), file.path.replace(/\\/g, '/')).input('actor', sql.Int, actor)
      .query("INSERT customer_documents(customer_id,type,file_name,file_path,created_at,created_by,is_deleted) VALUES(@customer,'DOCUMENT',@name,@path,SYSDATETIME(),@actor,0)");

    if (changes.length) await tx.request().input('id', sql.Int, contractId).input('customer', sql.Int, contract.customer_id).input('actor', sql.Int, actor)
      .input('metadata', sql.NVarChar(sql.MAX), JSON.stringify({ changes })).query(`
        INSERT system_action_history(contract_id,entity_type,entity_id,action_code,from_status,to_status,description,metadata,performed_by)
        VALUES(@id,'CUSTOMER',@customer,'WORKFLOW_CUSTOMER_EDITED','ACTIVATED','ACTIVATED',N'تعديل بيانات العميل عند إعادة تفعيل العقد',@metadata,@actor);
      `);
    await tx.request().input('id', sql.Int, contractId).input('actor', sql.Int, actor)
      .input('metadata', sql.NVarChar(sql.MAX), JSON.stringify({ changes: [{ field: 'isInactive', label: 'حالة النشاط', before: 'غير نشط', after: 'نشط' }], documentChanges: { deleted: ids.length, uploaded: files.length } }))
      .query(`INSERT system_action_history(contract_id,entity_type,entity_id,action_code,from_status,to_status,description,metadata,performed_by)
        VALUES(@id,'CONTRACT',@id,'CONTRACT_REACTIVATED','ACTIVATED','UNDER_CHECKING',N'إرسال العقد الموقوف للمراجعة لإعادة التفعيل',@metadata,@actor)`);
    const reviewers = await tx.request().query(`SELECT TOP 1 u.id FROM users u
      INNER JOIN user_roles ur ON ur.user_id=u.id AND ur.is_deleted=0
      INNER JOIN roles r ON r.id=ur.role_id AND r.code='CALL_CENTER' AND r.is_deleted=0
      WHERE u.is_deleted=0 ORDER BY u.id`);
    const reviewerId = reviewers.recordset[0]?.id;
    if (!reviewerId) throw new AppError('يجب إعداد مستخدم خدمة عملاء لمراجعة العقود.', 400);
    await TaskRepository.createTask(tx, { taskTypeId: 3, title: `مراجعة إعادة تفعيل العقد ${contractId}`,
      description: `يرجى مراجعة إعادة تفعيل عقد العميل ${data.customerNameAr}`, assignedTo: reviewerId,
      assignedBy: actor, contractId, statusId: 4, dueAt: null });
    await tx.commit();
    try { await notifyCallCenterContractCheck({ callCenterUserId: reviewerId, contractId, customerName: data.customerNameAr }); }
    catch (notificationError) { console.error('Unable to notify Call Center about a reactivation check:', notificationError); }
    res.json({ data: { contractId, workflowStatus: 'UNDER_CHECKING', invoiceId, collectionIds } });
  } catch (error) {
    if (tx) await tx.rollback().catch(() => {});
    await Promise.all(files.map((file) => fs.unlink(file.path).catch(() => {})));
    next(error);
  }
}
