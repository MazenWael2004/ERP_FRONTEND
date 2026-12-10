import db, { sql } from '../../config/db.js';
import AppError from '../../errors/AppError.js';
import ServiceRequestRepository from '../service_requests/serviceRequestRepository.js';
import GeographyRepository from '../geography/geographyRepository.js';
import SubscriptionRepository from '../subscriptions/subscriptionRepository.js';
import InvoiceRepository from '../invoices/invoiceRepository.js';
import CollectionRepository from '../collections/collectionRepository.js';
import ServiceRepository from '../services/serviceRepository.js';
import { deriveInitialLastPaidMonth, deriveInitialSubscriptionDueDate } from '../subscriptions/subscriptionDueDate.js';
import { recordCollectionReversal } from '../financial_history/financialLedgerRepository.js';
import { notifyContractPendingApproval, notifyTechnicianInstallationAssigned } from '../notifications/notificationService.js';

/**
 * Workflow in business order:
 *
 * UNDER_CHECKING       Call center validates the newly created contract.
 * PENDING              Operational Manager (kamal) approves or rejects it.
 * UNDER_INSTALLATION   The tech manager assigns a technician through the reporting hierarchy.
 * INSTALLED            Call center verifies the installation/activation.
 * ACTIVATED            The contract is live and can appear in technician targets.
 * REJECTED             The manager rejected the contract with a reason.
 */
const ADMIN = 'SYSTEM_ADMIN';
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

function workflowDateFilter(value, fieldName) {
  if (value === undefined || value === null || value === '') return null;
  const date = String(value).trim();
  const [year, month, day] = date.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    !DATE_ONLY.test(date) ||
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    throw new AppError(`${fieldName} must be a valid YYYY-MM-DD date.`, 400, 'INVALID_DATE_FILTER');
  }
  return date;
}

function normalizeCommercialRegistration(structure, registrationNumber) {
  const value = String(registrationNumber ?? '').trim();
  const isChain = String(structure ?? '').toUpperCase() === 'CHAIN';

  if (isChain && !value) {
    throw new AppError('A commercial registration number is required for chain customers.', 400);
  }
  if (value && !/^\d+$/.test(value)) {
    throw new AppError('Commercial registration number must contain digits only.', 400);
  }

  return value || null;
}

// -----------------------------------------------------------------------------
// Shared authorization, locking, and audit helpers
// -----------------------------------------------------------------------------

/** Return role codes as a Set so permission checks stay readable. */
async function roleCodes(userId, transaction = null) {
  const executor = transaction || db;
  const result = await executor
    .request()
    .input('userId', sql.Int, userId)
    .query(`
      SELECT r.code
      FROM user_roles ur
      INNER JOIN roles r ON r.id = ur.role_id
      WHERE ur.user_id = @userId
        AND ur.is_deleted = 0
        AND r.is_deleted = 0;
    `);
  return new Set(result.recordset.map((role) => role.code));
}

function requireRole(roles, allowed) {
  if (roles.has(ADMIN) || allowed.some((role) => roles.has(role))) return;
  throw new AppError('You are not allowed to perform this contract workflow action.', 403);
}

/**
 * Every meaningful workflow action is written here. The report uses from/to
 * statuses so a reader can understand the transition without parsing text.
 */
async function history(
  transaction,
  {
    contractId,
    entityType = 'CONTRACT',
    entityId = null,
    actionCode,
    fromStatus = null,
    toStatus = null,
    description,
    metadata = null,
    performedBy,
  },
) {
  await transaction
    .request()
    .input('contractId', sql.Int, contractId)
    .input('entityType', sql.VarChar(60), entityType)
    .input('entityId', sql.BigInt, entityId)
    .input('actionCode', sql.VarChar(80), actionCode)
    .input('fromStatus', sql.VarChar(40), fromStatus)
    .input('toStatus', sql.VarChar(40), toStatus)
    .input('description', sql.NVarChar(1000), description || null)
    .input('metadata', sql.NVarChar(sql.MAX), metadata ? JSON.stringify(metadata) : null)
    .input('performedBy', sql.Int, performedBy)
    .query(`
      INSERT INTO system_action_history
      (contract_id, entity_type, entity_id, action_code, from_status, to_status, description, metadata, performed_by)
      VALUES (@contractId, @entityType, @entityId, @actionCode, @fromStatus, @toStatus, @description, @metadata, @performedBy);
    `);
}

/**
 * Lock the contract row before a transition. This prevents two users from
 * moving the same contract from the same stage at the same time.
 */
async function lockedContract(transaction, contractId) {
  const result = await transaction
    .request()
    .input('contractId', sql.Int, contractId)
    .query(`
      SELECT c.*, cu.name_en AS customer_name_en, cu.name_ar AS customer_name_ar
      FROM contracts c WITH (UPDLOCK, HOLDLOCK)
      INNER JOIN customers cu ON cu.id = c.customer_id
      WHERE c.id = @contractId
        AND c.is_deleted = 0;
    `);
  if (!result.recordset[0]) throw new AppError('Contract not found.', 404);
  return result.recordset[0];
}

/** Each action declares the single state in which it is allowed. */
function assertState(contract, expected) {
  if (contract.workflow_status !== expected) throw new AppError(`This action is only available while the contract is ${expected}.`, 409);
}

async function notifyOperationalManagersOfPendingContract(contract) {
  const managers = await db.request().query(`
    SELECT DISTINCT u.id
    FROM dbo.users u
    INNER JOIN dbo.user_roles ur ON ur.user_id = u.id AND ur.is_deleted = 0
    INNER JOIN dbo.roles r ON r.id = ur.role_id AND r.is_deleted = 0
    WHERE u.is_deleted = 0
      AND u.is_enabled = 1
      AND r.code = 'OPERATIONAL_MANAGER';
  `);

  await Promise.all(
    managers.recordset.map((manager) =>
      notifyContractPendingApproval({
        managerId: manager.id,
        contractId: contract.id,
        customerName: contract.customer_name_ar || contract.customer_name_en || String(contract.id),
      }),
    ),
  );
}

// Notes are deliberately stored separately per stage for clear audit/reporting.
const stageNoteColumn = Object.freeze({
  UNDER_CHECKING: 'under_checking_notes', PENDING: 'pending_notes', UNDER_INSTALLATION: 'under_installation_notes', INSTALLED: 'installed_notes', ACTIVATED: 'activated_notes',
});
const auditValue = (value, sensitive = false) => {
  const normalized = value === null || value === undefined || String(value).trim() === '' ? '—' : String(value).trim();
  if (!sensitive || normalized === '—') return normalized;
  return normalized.length <= 4 ? '••••' : `••••${normalized.slice(-4)}`;
};
const sameAuditValue = (left, right) => auditValue(left) === auditValue(right);
const recordChange = (changes, section, field, label, before, after, sensitive = false) => {
  if (!sameAuditValue(before, after)) {
    changes.push({ section, field, label, before: auditValue(before, sensitive), after: auditValue(after, sensitive) });
  }
};
const roundCurrency = (amount) => Number(Number(amount).toFixed(2));
const monthPattern = /^\d{4}-(0[1-9]|1[0-2])$/;

function normaliseRequestedItems(items, label) {
  if (!Array.isArray(items)) throw new AppError(`${label} must be an array.`, 400);
  const seen = new Set();
  return items.map((item) => {
    const serviceId = Number(item?.serviceId);
    const quantity = Number(item?.quantity);
    if (!Number.isInteger(serviceId) || serviceId <= 0 || !Number.isInteger(quantity) || quantity <= 0 || seen.has(serviceId)) {
      throw new AppError(`${label} contains an invalid or duplicate service.`, 400);
    }
    seen.add(serviceId);
    return { serviceId, quantity };
  });
}

// -----------------------------------------------------------------------------
// Workflow read models and transitions
// -----------------------------------------------------------------------------

class ContractWorkflowService {
  async customerDocuments(contractId, actorId) {
    const roles = await roleCodes(actorId);
    requireRole(roles, ['CALL_CENTER', 'OPERATIONAL_MANAGER']);
    const result = await db.request().input('contractId', sql.Int, contractId).query(`
      SELECT d.id,d.type,d.file_name AS fileName,d.file_path AS filePath
      FROM dbo.customer_documents d
      INNER JOIN dbo.contracts c ON c.customer_id=d.customer_id
      WHERE c.id=@contractId AND c.is_deleted=0 AND d.is_deleted=0
      ORDER BY d.id;
    `);
    return result.recordset;
  }
  async updateCustomerDocuments(contractId, actorId, deletedDocumentIds = [], documentNames = [], files = []) {
    const transaction = new sql.Transaction(db); await transaction.begin();
    try {
      const roles = await roleCodes(actorId, transaction); const contract = await lockedContract(transaction, contractId);
      const allowed = roles.has(ADMIN)
        || (['UNDER_CHECKING', 'PENDING'].includes(contract.workflow_status) && roles.has('CALL_CENTER'))
        || (contract.workflow_status === 'PENDING' && roles.has('OPERATIONAL_MANAGER'));
      if (!allowed) throw new AppError('Documents can only be changed at your current workflow stage.', 403);
      const ids = Array.isArray(deletedDocumentIds) ? deletedDocumentIds.map(Number).filter(Number.isInteger) : [];
      if (ids.length) {
        const request = transaction.request().input('customerId', sql.Int, contract.customer_id).input('actorId', sql.Int, actorId);
        const placeholders = ids.map((id, index) => { const key=`document${index}`; request.input(key,sql.Int,id); return `@${key}`; }).join(',');
        await request.query(`UPDATE dbo.customer_documents SET is_deleted=1,deleted_at=SYSDATETIME(),deleted_by=@actorId WHERE customer_id=@customerId AND is_deleted=0 AND id IN (${placeholders});`);
      }
      for (const item of Array.isArray(documentNames) ? documentNames : []) {
        const id = Number(item?.id); const name = String(item?.name || '').trim();
        if (!Number.isInteger(id) || !name) continue;
        await transaction.request().input('id',sql.Int,id).input('customerId',sql.Int,contract.customer_id).input('name',sql.NVarChar(255),name).query(`UPDATE dbo.customer_documents SET file_name=@name WHERE id=@id AND customer_id=@customerId AND is_deleted=0;`);
      }
      for (const file of files) await transaction.request().input('customerId',sql.Int,contract.customer_id).input('fileName',sql.NVarChar(255),file.originalname).input('filePath',sql.NVarChar(500),file.path.replace(/\\/g,'/')).input('actorId',sql.Int,actorId).query(`INSERT dbo.customer_documents(customer_id,type,file_name,file_path,created_at,created_by,is_deleted) VALUES(@customerId,N'DOCUMENT',@fileName,@filePath,SYSDATETIME(),@actorId,0);`);
      await history(transaction,{contractId,actionCode:'CONTRACT_DOCUMENTS_UPDATED',fromStatus:contract.workflow_status,toStatus:contract.workflow_status,description:'Customer documents updated during workflow review.',metadata:{deletedDocumentIds:ids,renamedCount:Array.isArray(documentNames)?documentNames.length:0,uploadedCount:files.length},performedBy:actorId});
      await transaction.commit(); return this.customerDocuments(contractId, actorId);
    } catch (error) { try{await transaction.rollback();}catch{} throw error; }
  }
  /** Return only the UI actions that this user may perform on this contract. */
  actionsFor(roles, contract, userId) {
    const admin = roles.has(ADMIN);
    const isOperationalManager = roles.has('OPERATIONAL_MANAGER');
    const actions = [];

    if (contract.workflow_status === 'UNDER_CHECKING' && (admin || roles.has('CALL_CENTER'))) {
      actions.push('EDIT_CUSTOMER', 'CHECK');
    }

    if (contract.workflow_status === 'PENDING') {
      if (admin || roles.has('CALL_CENTER') || isOperationalManager) actions.push('EDIT_CUSTOMER');
      if (admin || roles.has('OPERATIONAL_MANAGER')) {
        actions.push('APPROVE');
        if (!contract.is_reactivation_review) actions.push('EDIT_BILLING', 'REJECT');
      }
    }

    const isAssignedEngineer =
      roles.has('TECHNICAL_SUPPORT_ENGINEER') &&
      Number(contract.assigned_technician_id) === Number(userId);
    if (contract.workflow_status === 'UNDER_INSTALLATION') {
      if (
        !contract.assigned_technician_id &&
        (admin || (roles.has('TECHNICAL_SUPPORT_MANAGER') && !isOperationalManager))
      ) {
        actions.push('ASSIGN_TECHNICIAN');
      }
      if (admin || isAssignedEngineer) actions.push('INSTALL');
    }

    if (contract.workflow_status === 'INSTALLED' && (admin || roles.has('CALL_CENTER'))) {
      actions.push('ACTIVATE', 'RETURN_TO_MANAGER');
    }

    return actions;
  }

  /**
   * Follow-up list: fetches the contract, customer, address, contacts and the
   * current user's allowed actions in one response.
   */
  async list(userId, filters = {}) {
  const roles = await roleCodes(userId);
  const startDate = workflowDateFilter(filters.startDate, 'startDate');
  const endDate = workflowDateFilter(filters.endDate, 'endDate');
  if (startDate && endDate && startDate > endDate) {
    throw new AppError('startDate cannot be after endDate.', 400, 'INVALID_DATE_RANGE');
  }

  const request = db.request();
  const whereConditions = ['c.is_deleted = 0'];
  if (startDate) {
    request.input('startDate', sql.Date, startDate);
    whereConditions.push('c.contract_date >= @startDate');
  }
  if (endDate) {
    request.input('endDate', sql.Date, endDate);
    whereConditions.push('c.contract_date < DATEADD(DAY, 1, @endDate)');
  }

  const result = await request.query(`
    SELECT
      c.id,
      c.contract_date,
      c.legacy_customer_code,
      c.created_at,
      CONVERT(VARCHAR(8), c.created_at, 108) AS created_time,
      c.workflow_status,
      CASE WHEN EXISTS (SELECT 1 FROM system_action_history h WHERE h.contract_id=c.id AND h.action_code='CONTRACT_REACTIVATED') THEN 1 ELSE 0 END AS is_reactivation_review,
      status.name_ar AS status_name_ar, status.name_en AS status_name_en,
      c.program_id, program.name_ar AS program_name_ar, program.name_en AS program_name_en,
      c.main_subscription_service_id,
      mainSubscriptionService.name_ar AS plan_name_ar,
      mainSubscriptionService.name_en AS plan_name_en,
      mainSubscriptionService.name_ar AS main_subscription_service_name_ar,
      mainSubscriptionService.name_en AS main_subscription_service_name_en,
      c.rep_assistant_id, representative.username AS representative_username, representative.name_ar AS representative_name_ar, representative.name_en AS representative_name_en,
      c.created_by AS sales_responsible_id,
      creator.username AS created_by_username, creator.name_ar AS created_by_name_ar, creator.name_en AS created_by_name_en,
      salesSupervisor.username AS sales_supervisor_username, salesSupervisor.name_ar AS sales_supervisor_name_ar, salesSupervisor.name_en AS sales_supervisor_name_en,
      salesManager.username AS sales_manager_username, salesManager.name_ar AS sales_manager_name_ar, salesManager.name_en AS sales_manager_name_en,
      c.zone_id,
      governorate.source_id AS geographic_governorate_id,
      district.source_id AS geographic_district_id,
      shiyakha.source_id AS geographic_shiyakha_id,
      z.name_en AS zone_name_en, z.name_ar AS zone_name_ar, z.code AS zone_code,
      c.street, c.building_number, c.gln_code, c.google_maps_url, c.latitude, c.longitude,
      c.installation_date, c.next_subscription_due_date, c.notes,
      c.under_checking_notes, c.pending_notes, c.under_installation_notes, c.installed_notes, c.activated_notes,
      c.checked_at,
      c.checked_by,
      checkedBy.username AS checked_by_username,
      checkedBy.name_ar AS checked_by_name_ar,
      checkedBy.name_en AS checked_by_name_en,
      cu.id AS customer_id,
      cu.name_en AS customer_name_en,
      cu.name_ar AS customer_name_ar,
      COALESCE(c.legacy_customer_code, CONVERT(NVARCHAR(50), c.id)) AS customer_code,
      cu.customer_type_id, cu.commercial_activity_id, customerType.name_ar AS customer_type_name_ar, customerType.name_en AS customer_type_name_en,
      cu.structure,
      parentCustomer.name_ar AS parent_customer_name_ar,
      parentCustomer.name_en AS parent_customer_name_en,
      cu.tax_number, cu.registration_number, cu.license_number,
      governorate.name_ar AS governorate_name_ar, governorate.name_en AS governorate_name_en,
      district.name_ar AS district_name_ar, district.name_en AS district_name_en,
      shiyakha.name_ar AS shiyakha_name_ar, shiyakha.name_en AS shiyakha_name_en,
      contactPhone.phone_number AS customer_phone,
      contactPhone.phone_number AS mobile_phone,
      landlinePhone.phone_number AS landline_phone,
      primaryContact.name_ar AS contact_name_ar,
      primaryContact.name_en AS contact_name_en,
      primaryContact.contact_type,
      primaryContact.national_id AS contact_national_id, primaryContact.email AS contact_email,
      c.subscription_price,
      c.total_after_discount,
      c.initial_billing_payload,
      c.advance_payment,
      c.remaining_amount,
      c.assigned_technician_id,
      c.technician_assigned_at,
      tech.name_en AS technician_name_en,
      tech.name_ar AS technician_name_ar,
      c.actual_installation_date,
      c.installation_latitude, c.installation_longitude,
      c.activation_code_issued_at,
      c.implemented_by,
      installer.username AS implemented_by_username,
      installer.name_en AS implemented_by_name_en,
      installer.name_ar AS implemented_by_name_ar,
      c.approved_at,
      c.activated_at,
      c.implemented_at,
      c.rejection_reason,
      c.activation_code

    FROM contracts c

    INNER JOIN customers cu
      ON cu.id = c.customer_id

    LEFT JOIN customers parentCustomer
      ON parentCustomer.id = cu.parent_customer_id
      AND parentCustomer.is_deleted = 0

    LEFT JOIN zones z
      ON z.id = c.zone_id

    LEFT JOIN users tech
      ON tech.id = c.assigned_technician_id
    LEFT JOIN users checkedBy
      ON checkedBy.id = c.checked_by
    LEFT JOIN users installer
      ON installer.id = c.implemented_by
    LEFT JOIN statuses status ON status.id = c.status_id
    LEFT JOIN programs program ON program.id = c.program_id AND program.is_deleted = 0
    LEFT JOIN services mainSubscriptionService
      ON mainSubscriptionService.id = c.main_subscription_service_id
      AND mainSubscriptionService.is_deleted = 0
    LEFT JOIN users representative ON representative.id = c.rep_assistant_id AND representative.is_deleted = 0
    LEFT JOIN users creator ON creator.id = c.created_by AND creator.is_deleted = 0
    LEFT JOIN users salesSupervisor ON salesSupervisor.id = creator.manager_user_id AND salesSupervisor.is_deleted = 0
    LEFT JOIN users salesManager ON salesManager.id = salesSupervisor.manager_user_id AND salesManager.is_deleted = 0
    LEFT JOIN customer_types customerType ON customerType.id = cu.customer_type_id
    LEFT JOIN geographic_divisions governorate ON governorate.id = c.geographic_governorate_id
    LEFT JOIN geographic_divisions district ON district.id = c.geographic_district_id
    LEFT JOIN geographic_divisions shiyakha ON shiyakha.id = c.geographic_shiyakha_id
    OUTER APPLY (
      SELECT TOP 1 phone.id AS phone_id, phone.phone_number FROM customer_contacts cc
      INNER JOIN contacts contact ON contact.id = cc.contact_id AND contact.is_deleted = 0
      INNER JOIN contact_phones phone ON phone.contact_id = contact.id AND phone.is_deleted = 0
      WHERE cc.customer_id = cu.id AND cc.is_deleted = 0
      ORDER BY phone.is_primary DESC, phone.id ASC
    ) contactPhone
    OUTER APPLY (
      SELECT TOP 1 phone.phone_number FROM customer_contacts cc
      INNER JOIN contacts contact ON contact.id = cc.contact_id AND contact.is_deleted = 0
      INNER JOIN contact_phones phone ON phone.contact_id = contact.id AND phone.is_deleted = 0
      WHERE cc.customer_id = cu.id AND cc.is_deleted = 0 AND phone.id <> contactPhone.phone_id
      ORDER BY phone.id ASC
    ) landlinePhone
    OUTER APPLY (
      SELECT TOP 1 contact.name_en, contact.name_ar, contact.contact_type, contact.national_id, contact.email
      FROM customer_contacts cc INNER JOIN contacts contact ON contact.id = cc.contact_id AND contact.is_deleted = 0
      WHERE cc.customer_id = cu.id AND cc.is_deleted = 0
      ORDER BY cc.id ASC
    ) primaryContact

    WHERE ${whereConditions.join(' AND ')}

    ORDER BY c.created_at DESC, c.id DESC;
  `);

  return result.recordset.map((contract) => ({
    ...contract,
    availableActions: this.actionsFor(
      roles,
      contract,
      userId
    ),
  }));
}
  /** Contracts assigned to the authenticated technical representative and awaiting installation. */
  async installationReady(userId) {
    const roles = await roleCodes(userId);
    requireRole(roles, ['TECHNICAL_SUPPORT_ENGINEER']);

    const result = await db.request()
      .input('technicianId', sql.Int, userId)
      .query(`
        SELECT
          c.id,
          c.contract_date,
          c.created_at,
          CONVERT(VARCHAR(8), c.created_at, 108) AS created_time,
          c.workflow_status,
          c.installation_date,
          c.technician_assigned_at,
          c.notes,
          c.activation_code,
          c.google_maps_url,
          c.latitude,
          c.longitude,
          c.street,
          c.building_number,
          c.gln_code,
          c.id AS customer_code,
          cu.id AS customer_id,
          cu.name_ar AS customer_name_ar,
          cu.name_en AS customer_name_en,
          contactPhone.phone_number AS customer_phone,
          z.name_ar AS zone_name_ar,
          z.name_en AS zone_name_en,
          program.name_ar AS program_name_ar,
          program.name_en AS program_name_en,
          mainSubscriptionService.name_ar AS plan_name_ar,
          mainSubscriptionService.name_en AS plan_name_en
        FROM contracts c
        INNER JOIN customers cu ON cu.id = c.customer_id
        LEFT JOIN zones z ON z.id = c.zone_id
        LEFT JOIN programs program ON program.id = c.program_id AND program.is_deleted = 0
        LEFT JOIN services mainSubscriptionService
          ON mainSubscriptionService.id = c.main_subscription_service_id
          AND mainSubscriptionService.is_deleted = 0
        OUTER APPLY (
          SELECT TOP 1 phone.phone_number
          FROM customer_contacts cc
          INNER JOIN contacts contact ON contact.id = cc.contact_id AND contact.is_deleted = 0
          INNER JOIN contact_phones phone ON phone.contact_id = contact.id AND phone.is_deleted = 0
          WHERE cc.customer_id = cu.id AND cc.is_deleted = 0
          ORDER BY phone.is_primary DESC, phone.id ASC
        ) contactPhone
        WHERE c.is_deleted = 0
          AND c.workflow_status = 'UNDER_INSTALLATION'
          AND c.assigned_technician_id = @technicianId
        ORDER BY c.technician_assigned_at ASC, c.id ASC;
      `);

    return result.recordset.map((contract) => ({ ...contract, availableActions: ['INSTALL'] }));
  }
  /** Audit trail used by the system-actions/report screen. */
  async getHistory(contractId) {
    const result = await db.request().input('contractId', sql.Int, contractId).query(`SELECT h.*, u.name_en AS performed_by_name_en, u.name_ar AS performed_by_name_ar FROM system_action_history h LEFT JOIN users u ON u.id = h.performed_by WHERE h.contract_id = @contractId ORDER BY h.created_at DESC, h.id DESC;`);
    return result.recordset;
  }
  /** List the acting manager's direct-report supervisors and their technicians. */
  async technicians(contractId, actorId) {
    const roles = await roleCodes(actorId);
    const isSystemAdmin = roles.has(ADMIN);
    if (!isSystemAdmin && roles.has('OPERATIONAL_MANAGER')) {
      throw new AppError('Operational managers cannot assign technicians.', 403);
    }
    requireRole(roles, ['TECHNICAL_SUPPORT_MANAGER']);
    const contractResult = await db.request()
      .input('contractId', sql.Int, contractId)
      .query(`SELECT TOP 1 workflow_status FROM contracts WHERE id = @contractId AND is_deleted = 0;`);
    const contract = contractResult.recordset[0];
    if (!contract) throw new AppError('Contract not found.', 404);
    assertState(contract, 'UNDER_INSTALLATION');

    const result = await db.request()
      .input('technicalManagerId', sql.Int, actorId)
      .input('isSystemAdmin', sql.Bit, isSystemAdmin ? 1 : 0)
      .query(`
      SELECT DISTINCT
        supervisor.id,
        supervisor.name_en,
        supervisor.name_ar,
        supervisor.username
      FROM users supervisor
      INNER JOIN user_roles supervisor_role
        ON supervisor_role.user_id = supervisor.id AND supervisor_role.is_deleted = 0
      INNER JOIN roles supervisor_role_definition
        ON supervisor_role_definition.id = supervisor_role.role_id
        AND supervisor_role_definition.code = 'TECHNICAL_SUPPORT_SUPERVISOR'
        AND supervisor_role_definition.is_deleted = 0
      WHERE supervisor.is_deleted = 0
        AND (@isSystemAdmin = 1 OR supervisor.manager_user_id = @technicalManagerId)
        AND EXISTS (
          SELECT 1
          FROM users technician
          INNER JOIN user_roles technician_role
            ON technician_role.user_id = technician.id AND technician_role.is_deleted = 0
          INNER JOIN roles technician_role_definition
            ON technician_role_definition.id = technician_role.role_id
            AND technician_role_definition.code = 'TECHNICAL_SUPPORT_ENGINEER'
            AND technician_role_definition.is_deleted = 0
          WHERE technician.manager_user_id = supervisor.id
            AND technician.is_deleted = 0
        )
      ORDER BY supervisor.name_ar, supervisor.name_en, supervisor.id;

      SELECT DISTINCT
        technician.id,
        technician.name_en,
        technician.name_ar,
        technician.username,
        supervisor.id AS supervisor_id
      FROM users technician
      INNER JOIN user_roles technician_role
        ON technician_role.user_id = technician.id AND technician_role.is_deleted = 0
      INNER JOIN roles technician_role_definition
        ON technician_role_definition.id = technician_role.role_id
        AND technician_role_definition.code = 'TECHNICAL_SUPPORT_ENGINEER'
        AND technician_role_definition.is_deleted = 0
      INNER JOIN users supervisor
        ON supervisor.id = technician.manager_user_id AND supervisor.is_deleted = 0
      INNER JOIN user_roles supervisor_role
        ON supervisor_role.user_id = supervisor.id AND supervisor_role.is_deleted = 0
      INNER JOIN roles supervisor_role_definition
        ON supervisor_role_definition.id = supervisor_role.role_id
        AND supervisor_role_definition.code = 'TECHNICAL_SUPPORT_SUPERVISOR'
        AND supervisor_role_definition.is_deleted = 0
      WHERE technician.is_deleted = 0
        AND (@isSystemAdmin = 1 OR supervisor.manager_user_id = @technicalManagerId)
      ORDER BY supervisor.id, technician.name_ar, technician.name_en, technician.id;
    `);

    return { supervisors: result.recordsets[0], technicians: result.recordsets[1] };
  }
  /** Stage 1: call center completes the initial check and sends it to manager review. */
  async check(contractId, actorId, note) {
    const transaction = new sql.Transaction(db);
    await transaction.begin();

    try {
      requireRole(await roleCodes(actorId, transaction), ['CALL_CENTER']);

      const contract = await lockedContract(transaction, contractId);
      assertState(contract, 'UNDER_CHECKING');

      await transaction
        .request()
        .input('id', sql.Int, contractId)
        .input('actorId', sql.Int, actorId)
        .input('note', sql.NVarChar(1000), note || null)
        .query(`
          UPDATE contracts
          SET workflow_status = 'PENDING',
              checked_at = SYSDATETIME(),
              checked_by = @actorId,
              under_checking_notes = COALESCE(under_checking_notes, N'')
                + CASE
                    WHEN @note IS NULL THEN N''
                    WHEN NULLIF(under_checking_notes, N'') IS NULL THEN N''
                    ELSE N'\n'
                  END
                + @note,
              updated_at = SYSDATETIME(),
              updated_by = @actorId
          WHERE id = @id;
        `);

      await history(transaction, {
        contractId,
        actionCode: 'CONTRACT_CHECKED',
        fromStatus: 'UNDER_CHECKING',
        toStatus: 'PENDING',
        description: note || 'Call-center review completed.',
        performedBy: actorId,
      });

      await transaction.commit();
      try {
        await notifyOperationalManagersOfPendingContract(contract);
      } catch (notificationError) {
        console.error('Unable to create pending-contract notifications:', notificationError);
      }
      return { workflowStatus: 'PENDING' };
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }
  /** Stage 2: Operational Manager approves; technician assignment is separate. */
  async approve(contractId, actorId, note) {
    const transaction = new sql.Transaction(db); await transaction.begin(); try {
      requireRole(await roleCodes(actorId, transaction), ['OPERATIONAL_MANAGER']); const contract = await lockedContract(transaction, contractId); assertState(contract, 'PENDING');
      await transaction.request().input('id', sql.Int, contractId).input('actorId', sql.Int, actorId).input('note', sql.NVarChar(1000), note || null).query(`UPDATE contracts SET workflow_status = 'UNDER_INSTALLATION', status_id = (SELECT TOP 1 id FROM statuses WHERE group_code = 'CONTRACT' AND code = 'APPROVED' AND is_deleted = 0), approved_at = SYSDATETIME(), approved_by = @actorId, assigned_technician_id = NULL, pending_notes = COALESCE(pending_notes, N'') + CASE WHEN @note IS NULL THEN N'' ELSE CASE WHEN NULLIF(pending_notes, N'') IS NULL THEN N'' ELSE N'\n' END + @note END, updated_at = SYSDATETIME(), updated_by = @actorId WHERE id = @id;`);
      await history(transaction, { contractId, actionCode: 'CONTRACT_APPROVED', fromStatus: 'PENDING', toStatus: 'UNDER_INSTALLATION', description: note || 'Contract approved; awaiting technical-manager assignment.', performedBy: actorId }); await transaction.commit(); return { workflowStatus: 'UNDER_INSTALLATION' };
    } catch (error) { await transaction.rollback(); throw error; }
  }
  /** Stage 3 preparation: tech manager selects a supervisor and their technician. */
  async assignTechnician(contractId, actorId, supervisorId, technicianId, note) {
    if (!Number.isInteger(Number(supervisorId))) throw new AppError('A technical supervisor must be selected.', 400);
    if (!Number.isInteger(Number(technicianId))) throw new AppError('A technical representative must be selected.', 400);
    const transaction = new sql.Transaction(db); await transaction.begin(); try {
      const roles = await roleCodes(actorId, transaction);
      const isSystemAdmin = roles.has(ADMIN);
      if (!isSystemAdmin && roles.has('OPERATIONAL_MANAGER')) {
        throw new AppError('Operational managers cannot assign technicians.', 403);
      }
      requireRole(roles, ['TECHNICAL_SUPPORT_MANAGER']);
      const contract = await lockedContract(transaction, contractId); assertState(contract, 'UNDER_INSTALLATION');
      if (contract.assigned_technician_id) throw new AppError('A technician is already assigned to this contract.', 409);
      const technician = await transaction.request()
        .input('supervisorId', sql.Int, supervisorId)
        .input('technicianId', sql.Int, technicianId)
        .input('technicalManagerId', sql.Int, actorId)
        .input('isSystemAdmin', sql.Bit, isSystemAdmin ? 1 : 0)
        .query(`
          SELECT TOP 1 technician.id
          FROM users supervisor
          INNER JOIN user_roles supervisor_role
            ON supervisor_role.user_id = supervisor.id AND supervisor_role.is_deleted = 0
          INNER JOIN roles supervisor_role_definition
            ON supervisor_role_definition.id = supervisor_role.role_id
            AND supervisor_role_definition.code = 'TECHNICAL_SUPPORT_SUPERVISOR'
            AND supervisor_role_definition.is_deleted = 0
          INNER JOIN users technician
            ON technician.id = @technicianId
            AND technician.manager_user_id = supervisor.id
            AND technician.is_deleted = 0
          INNER JOIN user_roles technician_role
            ON technician_role.user_id = technician.id AND technician_role.is_deleted = 0
          INNER JOIN roles technician_role_definition
            ON technician_role_definition.id = technician_role.role_id
            AND technician_role_definition.code = 'TECHNICAL_SUPPORT_ENGINEER'
            AND technician_role_definition.is_deleted = 0
          WHERE supervisor.id = @supervisorId
            AND supervisor.is_deleted = 0
            AND (@isSystemAdmin = 1 OR supervisor.manager_user_id = @technicalManagerId);
        `);
      if (!technician.recordset[0]) throw new AppError('The selected technician must report directly to the selected technical supervisor.', 400);
      await transaction.request().input('id', sql.Int, contractId).input('actorId', sql.Int, actorId).input('technicianId', sql.Int, technicianId).input('note', sql.NVarChar(1000), note || null).query(`UPDATE contracts SET assigned_technician_id = @technicianId, technician_assigned_at = SYSDATETIME(), under_installation_notes = COALESCE(under_installation_notes, N'') + CASE WHEN @note IS NULL THEN N'' ELSE CASE WHEN NULLIF(under_installation_notes, N'') IS NULL THEN N'' ELSE N'\n' END + @note END, updated_at = SYSDATETIME(), updated_by = @actorId WHERE id = @id;`);
      // Installation is a field visit as well as a contract workflow step. Keep one
      // open visit per contract so the technician can navigate, arrive and complete it.
      await transaction.request().input('contractId', sql.Int, contractId).input('technicianId', sql.Int, technicianId).input('actorId', sql.Int, actorId).query(`
        IF OBJECT_ID(N'dbo.field_visits', N'U') IS NOT NULL
          AND NOT EXISTS (
            SELECT 1 FROM dbo.field_visits
            WHERE contract_id=@contractId AND visit_type='INSTALLATION'
              AND status IN ('SCHEDULED','ACTIVE','ARRIVED')
          )
        BEGIN
          INSERT dbo.field_visits(
            visit_type,customer_id,contract_id,assigned_user_id,requested_by,
            scheduled_at,purpose,destination_latitude,destination_longitude,
            destination_location,google_maps_url,created_by
          )
          SELECT 'INSTALLATION',c.customer_id,c.id,@technicianId,@actorId,
            c.installation_date,N'زيارة تركيب تم إنشاؤها تلقائيًا عند تعيين الفني.',
            c.latitude,c.longitude,
            CASE WHEN c.latitude IS NULL OR c.longitude IS NULL THEN NULL ELSE geography::Point(c.latitude,c.longitude,4326) END,
            c.google_maps_url,@actorId
          FROM dbo.contracts c WHERE c.id=@contractId;
        END;
      `);
      await history(transaction, { contractId, actionCode: 'CONTRACT_TECHNICIAN_ASSIGNED', fromStatus: 'UNDER_INSTALLATION', toStatus: 'UNDER_INSTALLATION', description: note || 'Technical manager assigned a technician for installation.', metadata: { supervisorId: Number(supervisorId), technicianId: Number(technicianId) }, performedBy: actorId });
      await transaction.commit();
      try {
        await notifyTechnicianInstallationAssigned({
          technicianId: Number(technicianId),
          contractId,
          customerName: contract.customer_name_ar || contract.customer_name_en || String(contractId),
        });
      } catch (notificationError) {
        console.error('Unable to notify the assigned technician:', notificationError);
      }
      return { workflowStatus: 'UNDER_INSTALLATION', supervisorId: Number(supervisorId), technicianId: Number(technicianId) };
    } catch (error) { await transaction.rollback(); throw error; }
  }
  /** Stage 2 alternative: manager rejects; a reason is mandatory. */
  async reject(contractId, actorId, reason) {
    const rejectionReason = String(reason || '').trim();
    if (!rejectionReason) {
      throw new AppError('A rejection reason is required.', 400);
    }

    const transaction = new sql.Transaction(db);
    await transaction.begin();

    try {
      requireRole(await roleCodes(actorId, transaction), ['OPERATIONAL_MANAGER']);

      const contract = await lockedContract(transaction, contractId);
      assertState(contract, 'PENDING');
      const reactivation = await transaction.request().input('id', sql.Int, contractId).query("SELECT TOP 1 id FROM system_action_history WHERE contract_id=@id AND action_code='CONTRACT_REACTIVATED'");
      if (reactivation.recordset.length) throw new AppError('رفض إعادة التفعيل غير متاح حالياً لحماية التحصيلات السابقة.', 409, 'REACTIVATION_REJECTION_UNAVAILABLE');

      const rejectedServiceRequestStatusId = await ServiceRequestRepository.getRequestStatusId(
        transaction,
        'REJECTED',
      );
      if (!rejectedServiceRequestStatusId) {
        throw new AppError('Service request statuses are not configured.', 500, 'REQUEST_STATUS_MISSING');
      }
      const rejectedServiceRequestIds =
        await ServiceRequestRepository.rejectOpenRequestsForRejectedContract(transaction, contractId, {
          statusId: rejectedServiceRequestStatusId,
          managerNotes: 'تم رفض الطلب تلقائيًا لأن العقد تم رفضه.',
          rejectionReason: `تم رفض الطلب تلقائيًا بسبب رفض العقد: ${rejectionReason}`,
          rejectedBy: actorId,
        });

      const collections = await transaction.request().input('contractId', sql.Int, contractId).query(`SELECT id, amount FROM dbo.collections WITH(UPDLOCK, HOLDLOCK) WHERE contract_id=@contractId AND is_deleted=0 AND COALESCE(workflow_status,N'COLLECTED')<>N'REFUNDED';`);
      const hasCollections = collections.recordset.length > 0;
      if (hasCollections) await transaction.request().input('contractId', sql.Int, contractId).input('actorId', sql.Int, actorId).query(`UPDATE dbo.collections SET workflow_status=N'REFUND_PENDING',updated_at=SYSDATETIME(),updated_by=@actorId WHERE contract_id=@contractId AND is_deleted=0 AND COALESCE(workflow_status,N'COLLECTED')<>N'REFUNDED';`);

      await transaction
        .request()
        .input('id', sql.Int, contractId)
        .input('actorId', sql.Int, actorId)
        .input('hasCollections', sql.Bit, hasCollections ? 1 : 0)
        .input('reason', sql.NVarChar(1000), rejectionReason)
        .query(`
          UPDATE contracts
          SET workflow_status = CASE WHEN @hasCollections=1 THEN 'REJECTED_PENDING_REFUND' ELSE 'REJECTED' END,
              status_id = CASE WHEN @hasCollections=1 THEN status_id ELSE (
                SELECT TOP 1 id
                FROM statuses
                WHERE group_code = 'CONTRACT'
                  AND code = 'REJECTED'
                  AND is_deleted = 0
              ) END,
              rejected_at = SYSDATETIME(),
              rejected_by = @actorId,
              rejection_reason = @reason,
              updated_at = SYSDATETIME(),
              updated_by = @actorId
          WHERE id = @id;
        `);

      await history(transaction, {
        contractId,
        actionCode: hasCollections ? 'CONTRACT_REJECTION_PENDING_REFUND' : 'CONTRACT_REJECTED',
        fromStatus: 'PENDING',
        toStatus: hasCollections ? 'REJECTED_PENDING_REFUND' : 'REJECTED',
        description: rejectionReason,
        metadata: {
          rejectedServiceRequestIds, refundCollectionIds: collections.recordset.map((row) => row.id),
        },
        performedBy: actorId,
      });

      await transaction.commit();
      return { workflowStatus: hasCollections ? 'REJECTED_PENDING_REFUND' : 'REJECTED', rejectedServiceRequestIds, refundCollectionIds: collections.recordset.map((row) => row.id) };
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }
  /** Stage 3: assigned technician records installation. */
  async install(contractId, actorId, note, userLat, userLong) {
    const transaction = new sql.Transaction(db); await transaction.begin(); try {
      const roles = await roleCodes(actorId, transaction); requireRole(roles, ['TECHNICAL_SUPPORT_ENGINEER']); const contract = await lockedContract(transaction, contractId); assertState(contract, 'UNDER_INSTALLATION');
      if (!roles.has(ADMIN) && Number(contract.assigned_technician_id) !== Number(actorId)) throw new AppError('Only the assigned technician can install this contract.', 403);
      const installationLatitude = Number(userLat);
      const installationLongitude = Number(userLong);
      if (userLat == null || userLong == null || String(userLat).trim() === '' || String(userLong).trim() === '' || !Number.isFinite(installationLatitude) || installationLatitude < -90 || installationLatitude > 90 || !Number.isFinite(installationLongitude) || installationLongitude < -180 || installationLongitude > 180) {
        throw new AppError('A valid current user location is required to complete installation.', 400, 'INSTALLATION_LOCATION_REQUIRED');
      }
      await transaction.request().input('id', sql.Int, contractId).input('actorId', sql.Int, actorId).input('note', sql.NVarChar(1000), note || null).input('installationLatitude', sql.Decimal(9, 6), installationLatitude).input('installationLongitude', sql.Decimal(9, 6), installationLongitude).query(`UPDATE contracts SET workflow_status = 'INSTALLED', installation_latitude = @installationLatitude, installation_longitude = @installationLongitude, actual_installation_date = SYSDATETIME(), implemented_at = SYSDATETIME(), implemented_by = @actorId, under_installation_notes = COALESCE(under_installation_notes, N'') + CASE WHEN @note IS NULL THEN N'' ELSE CASE WHEN NULLIF(under_installation_notes, N'') IS NULL THEN N'' ELSE N'\n' END + @note END, updated_at = SYSDATETIME(), updated_by = @actorId WHERE id = @id;`);
      await history(transaction, { contractId, actionCode: 'CONTRACT_INSTALLED', fromStatus: 'UNDER_INSTALLATION', toStatus: 'INSTALLED', description: note || 'Installation completed; awaiting call-center confirmation.', metadata: { userLat: installationLatitude, userLong: installationLongitude }, performedBy: actorId }); await transaction.commit(); return { workflowStatus: 'INSTALLED' };
    } catch (error) { await transaction.rollback(); throw error; }
  }
  /** Stage 4 success: call center confirms activation and makes the contract live. */
  async activate(contractId, actorId, note) {
    const transaction = new sql.Transaction(db); await transaction.begin(); try {
      requireRole(await roleCodes(actorId, transaction), ['CALL_CENTER']); const contract = await lockedContract(transaction, contractId); assertState(contract, 'INSTALLED');
      await transaction.request().input('id', sql.Int, contractId).input('actorId', sql.Int, actorId).input('note', sql.NVarChar(1000), note || null).query(`UPDATE contracts SET workflow_status = 'ACTIVATED', activated_at = SYSDATETIME(), activated_by = @actorId, installed_notes = COALESCE(installed_notes, N'') + CASE WHEN @note IS NULL THEN N'' ELSE CASE WHEN NULLIF(installed_notes, N'') IS NULL THEN N'' ELSE N'\n' END + @note END, updated_at = SYSDATETIME(), updated_by = @actorId WHERE id = @id;`);
      await history(transaction, { contractId, actionCode: 'CONTRACT_ACTIVATED', fromStatus: 'INSTALLED', toStatus: 'ACTIVATED', description: note || 'Call center confirmed activation.', performedBy: actorId }); await transaction.commit(); return { workflowStatus: 'ACTIVATED' };
    } catch (error) { await transaction.rollback(); throw error; }
  }
  /** Stage 4 failure: call center returns the contract to the manager with a reason. */
  async returnToManager(contractId, actorId, reason) {
    if (!String(reason || '').trim()) throw new AppError('A reason is required before returning the contract.', 400); const transaction = new sql.Transaction(db); await transaction.begin(); try {
      requireRole(await roleCodes(actorId, transaction), ['CALL_CENTER']); const contract = await lockedContract(transaction, contractId); assertState(contract, 'INSTALLED');
      await transaction.request().input('id', sql.Int, contractId).input('actorId', sql.Int, actorId).input('reason', sql.NVarChar(1000), reason.trim()).query(`UPDATE contracts SET workflow_status = 'UNDER_INSTALLATION', assigned_technician_id = NULL, technician_assigned_at = NULL, installed_notes = COALESCE(installed_notes, N'') + CASE WHEN NULLIF(installed_notes, N'') IS NULL THEN N'' ELSE N'\n' END + @reason, updated_at = SYSDATETIME(), updated_by = @actorId WHERE id = @id;`);
      await history(transaction, { contractId, actionCode: 'CONTRACT_RETURNED_TO_TECHNICAL_MANAGER', fromStatus: 'INSTALLED', toStatus: 'UNDER_INSTALLATION', description: reason.trim(), performedBy: actorId }); await transaction.commit(); return { workflowStatus: 'UNDER_INSTALLATION' };
    } catch (error) { await transaction.rollback(); throw error; }
  }
  /** Add a note to the current stage's dedicated database column. */
  async addNote(contractId, actorId, note) {
    const text = String(note || '').trim(); if (!text) throw new AppError('A note is required.', 400); const transaction = new sql.Transaction(db); await transaction.begin(); try {
      const roles = await roleCodes(actorId, transaction); requireRole(roles, ['CALL_CENTER', 'OPERATIONAL_MANAGER', 'TECHNICAL_SUPPORT_MANAGER', 'TECHNICAL_SUPPORT_ENGINEER']); const contract = await lockedContract(transaction, contractId);
      if (!roles.has(ADMIN) && roles.has('TECHNICAL_SUPPORT_ENGINEER') && Number(contract.assigned_technician_id) !== Number(actorId)) throw new AppError('Only the assigned technician can add a note to this contract.', 403);
      const column = stageNoteColumn[contract.workflow_status];
      if (!column) throw new AppError('Notes cannot be added to this workflow state.', 409);
      await transaction.request().input('id', sql.Int, contractId).input('actorId', sql.Int, actorId).input('note', sql.NVarChar(1000), text).query(`UPDATE contracts SET ${column} = COALESCE(${column}, N'') + CASE WHEN NULLIF(${column}, N'') IS NULL THEN N'' ELSE N'\n' END + @note, updated_at = SYSDATETIME(), updated_by = @actorId WHERE id = @id;`);
      await history(transaction, { contractId, actionCode: 'CONTRACT_NOTE_ADDED', fromStatus: contract.workflow_status, toStatus: contract.workflow_status, description: text, performedBy: actorId }); await transaction.commit(); return { workflowStatus: contract.workflow_status };
    } catch (error) { await transaction.rollback(); throw error; }
  }
  /**
   * Customer edits are intentionally restricted to the two review stages:
   * call center during UNDER_CHECKING and manager during PENDING.
   */
  async updatePendingCustomer(contractId, actorId, payload = {}) {
    const transaction = new sql.Transaction(db);
    let editAuditContextEnabled = false;
    await transaction.begin();
    try {
      const roles = await roleCodes(actorId, transaction); const contract = await lockedContract(transaction, contractId);
      const isCallCenterChecking = ['UNDER_CHECKING', 'PENDING'].includes(contract.workflow_status) && roles.has('CALL_CENTER');
      const isManagerPending = contract.workflow_status === 'PENDING' && roles.has('OPERATIONAL_MANAGER');
      if (!roles.has(ADMIN) && !isCallCenterChecking && !isManagerPending) {
        throw new AppError('You are not allowed to edit this customer at the current workflow stage.', 403);
      }
      if (contract.workflow_status !== 'UNDER_CHECKING' && contract.workflow_status !== 'PENDING') {
        throw new AppError('Customer information can only be edited while the contract is under checking or pending.', 409);
      }
      const currentCustomerResult = await transaction.request().input('customerId', sql.Int, contract.customer_id).query(`
        SELECT name_ar, tax_number, registration_number, license_number, structure, customer_type_id, commercial_activity_id
        FROM customers WHERE id = @customerId AND is_deleted = 0;
      `);
      const currentCustomer = currentCustomerResult.recordset[0] || {};
      const effectiveStructure = payload.structure ?? currentCustomer.structure;
      const effectiveRegistrationNumber = payload.registrationNumber !== undefined
        ? payload.registrationNumber
        : currentCustomer.registration_number;
      const normalizedRegistrationNumber = normalizeCommercialRegistration(
        effectiveStructure,
        effectiveRegistrationNumber,
      );
      if (payload.registrationNumber !== undefined) {
        payload.registrationNumber = normalizedRegistrationNumber;
      }
      const changes = [];
      const fields = []; const request = transaction.request().input('customerId', sql.Int, contract.customer_id).input('actorId', sql.Int, actorId);
      const mappings = [
        ['nameAr', 'name_ar', sql.NVarChar(255), 'اسم العميل', false],
        ['taxNumber', 'tax_number', sql.NVarChar(100), 'الرقم الضريبي', false],
        ['registrationNumber', 'registration_number', sql.NVarChar(100), 'السجل التجاري', false],
        ['licenseNumber', 'license_number', sql.NVarChar(100), 'رقم الترخيص', false],
        ['structure', 'structure', sql.VarChar(50), 'هيكل العميل', false],
        ['customerTypeId', 'customer_type_id', sql.Int, 'نوع العميل', false],
        ['commercialActivityId', 'commercial_activity_id', sql.Int, 'النشاط التجاري', false],
      ];
      for (const [key, column, type, label, sensitive] of mappings) {
        if (payload[key] === undefined) continue;
        const nextValue = payload[key] || null;
        fields.push(`${column} = @${key}`);
        request.input(key, type, nextValue);
        recordChange(changes, 'customer', key, label, currentCustomer[column], nextValue, sensitive);
      }
      await transaction.request().query("EXEC sys.sp_set_session_context @key=N'workflow_edit_audit', @value=1;");
      editAuditContextEnabled = true;
      if (fields.length) {
        await request.query(`UPDATE customers SET ${fields.join(', ')}, updated_at = SYSDATETIME(), updated_by = @actorId WHERE id = @customerId;`);
      }

      const address = payload.address || {};
      const hasGeographyAddress = Boolean(address.governorateId || address.districtId || address.shiyakhaId);
      const resolvedAddress = hasGeographyAddress
        ? await GeographyRepository.resolveContractAddress(transaction, address)
        : null;
      if (hasGeographyAddress && !resolvedAddress) {
        throw new AppError('The selected geographic divisions do not form a valid hierarchy.', 400, 'INVALID_GEOGRAPHY_HIERARCHY');
      }

      const hasAddressUpdate = payload.zoneId !== undefined || payload.address !== undefined;
      if (hasAddressUpdate) {
        const latitude = address.latitude === '' || address.latitude == null ? null : Number(address.latitude);
        const longitude = address.longitude === '' || address.longitude == null ? null : Number(address.longitude);
        if (!Number.isFinite(latitude ?? 0) || !Number.isFinite(longitude ?? 0) || (latitude == null) !== (longitude == null)) {
          throw new AppError('Latitude and longitude must be valid values provided together.', 400);
        }
        const locationResult = await transaction.request()
          .input('oldZoneId', sql.Int, contract.zone_id || null)
          .input('newZoneId', sql.Int, payload.zoneId || null)
          .input('oldGovernorateId', sql.Int, contract.geographic_governorate_id || null)
          .input('newGovernorateId', sql.Int, resolvedAddress?.governorateId || null)
          .input('oldDistrictId', sql.Int, contract.geographic_district_id || null)
          .input('newDistrictId', sql.Int, resolvedAddress?.districtId || null)
          .input('oldShiyakhaId', sql.Int, contract.geographic_shiyakha_id || null)
          .input('newShiyakhaId', sql.Int, resolvedAddress?.shiyakhaId || null)
          .query(`
            SELECT 'zone' AS location_type, id, COALESCE(NULLIF(name_ar, N''), name_en, CONCAT(N'#', id)) AS name
            FROM zones WHERE id IN (@oldZoneId, @newZoneId)
            UNION ALL
            SELECT 'geography' AS location_type, id, COALESCE(NULLIF(name_ar, N''), name_en, CONCAT(N'#', id)) AS name
            FROM geographic_divisions
            WHERE id IN (@oldGovernorateId, @newGovernorateId, @oldDistrictId, @newDistrictId, @oldShiyakhaId, @newShiyakhaId);
          `);
        const locationName = (locationType, id) => {
          if (!id) return null;
          return locationResult.recordset.find((row) => row.location_type === locationType && Number(row.id) === Number(id))?.name || null;
        };
        const addressChanges = [
          ['zoneId', 'المنطقة', locationName('zone', contract.zone_id), locationName('zone', payload.zoneId)],
          ['governorateId', 'المحافظة', locationName('geography', contract.geographic_governorate_id), locationName('geography', resolvedAddress?.governorateId)],
          ['districtId', 'القسم / المركز', locationName('geography', contract.geographic_district_id), locationName('geography', resolvedAddress?.districtId)],
          ['shiyakhaId', 'الشياخة', locationName('geography', contract.geographic_shiyakha_id), locationName('geography', resolvedAddress?.shiyakhaId)],
          ['street', 'الشارع', contract.street, String(address.street || '').trim() || null],
          ['buildingNumber', 'رقم المبنى', contract.building_number, String(address.buildingNumber || '').trim() || null],
          ['glnCode', 'رمز GLN', contract.gln_code, String(address.glnCode || '').trim() || null],
          ['googleMapsUrl', 'رابط الخريطة', contract.google_maps_url, String(address.googleMapsUrl || '').trim() || null],
          ['latitude', 'خط العرض', contract.latitude, latitude],
          ['longitude', 'خط الطول', contract.longitude, longitude],
        ];
        addressChanges.forEach(([field, label, before, after]) => recordChange(changes, 'address', field, label, before, after));
        await transaction.request()
          .input('id', sql.Int, contractId).input('actorId', sql.Int, actorId)
          .input('zoneId', sql.Int, payload.zoneId || null)
          .input('governorateId', sql.Int, resolvedAddress?.governorateId || null)
          .input('districtId', sql.Int, resolvedAddress?.districtId || null)
          .input('shiyakhaId', sql.Int, resolvedAddress?.shiyakhaId || null)
          .input('street', sql.NVarChar(255), String(address.street || '').trim() || null)
          .input('buildingNumber', sql.NVarChar(50), String(address.buildingNumber || '').trim() || null)
          .input('glnCode', sql.NVarChar(100), String(address.glnCode || '').trim() || null)
          .input('googleMapsUrl', sql.NVarChar(2048), String(address.googleMapsUrl || '').trim() || null)
          .input('latitude', sql.Decimal(9, 6), latitude)
          .input('longitude', sql.Decimal(9, 6), longitude)
          .query(`UPDATE contracts SET zone_id = @zoneId, geographic_governorate_id = @governorateId, geographic_district_id = @districtId, geographic_shiyakha_id = @shiyakhaId, street = @street, building_number = @buildingNumber, gln_code = @glnCode, google_maps_url = @googleMapsUrl, latitude = @latitude, longitude = @longitude, updated_at = SYSDATETIME(), updated_by = @actorId WHERE id = @id;`);
      }

      const contact = payload.contact;
      if (contact && typeof contact === 'object') {
        const contactResult = await transaction.request().input('customerId', sql.Int, contract.customer_id).query(`
          SELECT TOP 1 cc.contact_id, c.name_en, c.name_ar, c.national_id, c.email,
            mobilePhone.id AS mobile_phone_id, mobilePhone.phone_number AS mobile_phone,
            landlinePhone.id AS landline_phone_id, landlinePhone.phone_number AS landline_phone
          FROM customer_contacts cc
          INNER JOIN contacts c ON c.id = cc.contact_id AND c.is_deleted = 0
          OUTER APPLY (SELECT TOP 1 id, phone_number FROM contact_phones WHERE contact_id = c.id AND is_deleted = 0 ORDER BY is_primary DESC, id ASC) mobilePhone
          OUTER APPLY (SELECT TOP 1 id, phone_number FROM contact_phones WHERE contact_id = c.id AND id <> mobilePhone.id AND is_deleted = 0 ORDER BY id ASC) landlinePhone
          WHERE cc.customer_id = @customerId AND cc.is_deleted = 0 ORDER BY cc.id ASC;
        `);
        const currentContact = contactResult.recordset[0] || {};
        let contactId = currentContact.contact_id;
        const nextMobilePhone = String(contact.mobilePhone ?? contact.phone ?? '').trim() || null;
        const nextLandlinePhone = String(contact.landlinePhone || '').trim() || null;
        [
          ['nameEn', 'اسم جهة الاتصال بالإنجليزية', currentContact.name_en, String(contact.nameEn || '').trim() || null, false],
          ['nameAr', 'اسم جهة الاتصال', currentContact.name_ar, String(contact.nameAr || '').trim() || null, false],
          ['email', 'بريد جهة الاتصال', currentContact.email, String(contact.email || '').trim() || null, false],
          ['nationalId', 'الرقم القومي لجهة الاتصال', currentContact.national_id, String(contact.nationalId || '').trim() || null, true],
          ['mobilePhone', 'رقم الموبايل', currentContact.mobile_phone, nextMobilePhone, false],
          ['landlinePhone', 'الهاتف الأرضي', currentContact.landline_phone, nextLandlinePhone, false],
        ].forEach(([field, label, before, after, sensitive]) => recordChange(changes, 'contact', field, label, before, after, sensitive));
        const contactRequest = transaction.request().input('nameEn', sql.NVarChar(100), String(contact.nameEn || '').trim() || null).input('nameAr', sql.NVarChar(100), String(contact.nameAr || '').trim() || null).input('nationalId', sql.NVarChar(50), String(contact.nationalId || '').trim() || null).input('email', sql.NVarChar(255), String(contact.email || '').trim() || null).input('actorId', sql.Int, actorId);
        if (contactId) {
          await contactRequest.input('contactId', sql.Int, contactId).query(`UPDATE contacts SET name_en = @nameEn, name_ar = @nameAr, national_id = @nationalId, email = @email, updated_at = SYSDATETIME(), updated_by = @actorId WHERE id = @contactId;`);
        } else if (contact.nameEn || contact.nameAr || contact.email || contact.nationalId) {
          const created = await contactRequest.query(`INSERT INTO contacts (name_en, name_ar, contact_type, national_id, email, created_at, created_by) OUTPUT INSERTED.id VALUES (@nameEn, @nameAr, 'OWNER', @nationalId, @email, SYSDATETIME(), @actorId);`);
          contactId = created.recordset[0].id;
          await transaction.request().input('customerId', sql.Int, contract.customer_id).input('contactId', sql.Int, contactId).input('actorId', sql.Int, actorId).query(`INSERT INTO customer_contacts (customer_id, contact_id, created_at, created_by) VALUES (@customerId, @contactId, SYSDATETIME(), @actorId);`);
        }
        const upsertPhone = async (phone, phoneId, phoneType, isPrimary) => {
          if (!contactId) return;
          if (!phone) {
            if (phoneId) {
              await transaction.request().input('phoneId', sql.Int, phoneId).input('actorId', sql.Int, actorId).query(`UPDATE contact_phones SET is_deleted = 1, deleted_at = SYSDATETIME(), deleted_by = @actorId WHERE id = @phoneId;`);
            }
            return;
          }
          if (phoneId) {
            await transaction.request().input('phoneId', sql.Int, phoneId).input('phone', sql.NVarChar(50), phone).input('phoneType', sql.NVarChar(20), phoneType).input('isPrimary', sql.Bit, isPrimary).input('actorId', sql.Int, actorId).query(`UPDATE contact_phones SET phone_number = @phone, phone_type = @phoneType, is_primary = @isPrimary, updated_at = SYSDATETIME(), updated_by = @actorId WHERE id = @phoneId;`);
          } else {
            await transaction.request().input('contactId', sql.Int, contactId).input('phone', sql.NVarChar(50), phone).input('phoneType', sql.NVarChar(20), phoneType).input('isPrimary', sql.Bit, isPrimary).input('actorId', sql.Int, actorId).query(`INSERT INTO contact_phones (contact_id, phone_number, phone_type, is_primary, created_at, created_by) VALUES (@contactId, @phone, @phoneType, @isPrimary, SYSDATETIME(), @actorId);`);
          }
        };
        await upsertPhone(nextMobilePhone, currentContact.mobile_phone_id, 'محمول', true);
        await upsertPhone(nextLandlinePhone, currentContact.landline_phone_id, 'هاتف أرضي', false);
      }

      if (!fields.length && !hasAddressUpdate && !contact) throw new AppError('Provide customer information to update.', 400);
      const actorLabel = contract.workflow_status === 'UNDER_CHECKING' ? 'خدمة العملاء' : 'مدير العمليات';
      await transaction.request().query("EXEC sys.sp_set_session_context @key=N'workflow_edit_audit', @value=NULL;");
      editAuditContextEnabled = false;
      if (changes.length) {
        await history(transaction, {
          contractId,
          entityType: 'CUSTOMER',
          entityId: contract.customer_id,
          actionCode: 'WORKFLOW_CUSTOMER_EDITED',
          fromStatus: contract.workflow_status,
          toStatus: contract.workflow_status,
          description: `${actorLabel}: تم تعديل ${changes.map((change) => change.label).join('، ')}.`,
          metadata: { changes },
          performedBy: actorId,
        });
      }
      await transaction.commit();
      return { workflowStatus: contract.workflow_status, changes };
    } catch (error) {
      if (editAuditContextEnabled) {
        try { await transaction.request().query("EXEC sys.sp_set_session_context @key=N'workflow_edit_audit', @value=NULL;"); } catch { /* rollback still releases the transaction */ }
      }
      await transaction.rollback();
      throw error;
    }
  }

  /**
   * The manager may revise the pending contract's plan, prices, hardware and
   * pending add-on request. The creation-time periods, invoice lines and
   * collections are replaced together in one transaction, before approval.
   */
  async updatePendingBilling(contractId, actorId, payload = {}) {
    const transaction = new sql.Transaction(db);
    await transaction.begin();
    try {
      const roles = await roleCodes(actorId, transaction);
      const contract = await lockedContract(transaction, contractId);
      if (!roles.has(ADMIN) && !roles.has('OPERATIONAL_MANAGER')) {
        throw new AppError('Only the Operations Manager can edit pending contract billing.', 403);
      }
      assertState(contract, 'PENDING');
      const reactivation = await transaction.request().input('id', sql.Int, contractId).query("SELECT TOP 1 id FROM system_action_history WHERE contract_id=@id AND action_code='CONTRACT_REACTIVATED'");
      if (reactivation.recordset.length) throw new AppError('تعديل الفوترة أثناء مراجعة إعادة التفعيل غير متاح حالياً لحماية التحصيلات السابقة.', 409, 'REACTIVATION_BILLING_EDIT_UNAVAILABLE');

      const selectedMonths = [...new Set((payload.selectedMonths || []).map((value) => String(value).slice(0, 7)))].sort();
      if (!Array.isArray(payload.selectedMonths) || selectedMonths.length !== payload.selectedMonths.length || selectedMonths.some((month) => !monthPattern.test(month))) {
        throw new AppError('selectedMonths must contain unique YYYY-MM values.', 400);
      }

      const mainServiceId = Number(payload.mainSubscriptionServiceId);
      const contractTypeCode = String(payload.contractType || '').trim().toUpperCase();
      const contractTypeResult = await transaction.request().input('code', sql.VarChar(50), contractTypeCode).query(`
        SELECT TOP 1 id, code, max_months, discount_percentage, joining_fee_discount_percentage, requires_selected_months, auto_select_consecutive
        FROM contract_types WHERE code = @code AND is_active = 1;
      `);
      const contractType = contractTypeResult.recordset[0];
      if (!Number.isInteger(mainServiceId) || mainServiceId <= 0 || !contractType || selectedMonths.length > Number(contractType.max_months) || (contractType.requires_selected_months && !selectedMonths.length)) {
        throw new AppError('The revised plan or selected months are invalid.', 400);
      }
      const configuration = await InvoiceRepository.getContractCatalogConfiguration(transaction, mainServiceId);
      const byKey = new Map(configuration.map((service) => [service.catalogKey, service]));
      const mainService = byKey.get('MAIN_SUBSCRIPTION');
      const joiningService = byKey.get('JOINING_FEE');
      if (!mainService || !joiningService) throw new AppError('The contract service catalog is incomplete.', 400);

      const additionalInput = normaliseRequestedItems(payload.additionalServices || [], 'additionalServices');
      const hardwareInput = normaliseRequestedItems(payload.hardwareDevices || [], 'hardwareDevices');
      const itemIds = [...new Set([...additionalInput, ...hardwareInput].map((item) => item.serviceId))];
      const services = await ServiceRepository.getActiveServicesByIds(transaction, itemIds);
      const serviceById = new Map(services.map((service) => [Number(service.id), service]));
      const resolveItems = (items, expectedType) => items.map((item) => {
        const service = serviceById.get(item.serviceId);
        if (!service || service.type !== expectedType || service.billingType !== 'ONE_TIME' || service.isSubscriptionBased || (!service.isQuantityBased && item.quantity !== 1)) {
          throw new AppError('One or more selected services are unavailable or invalid.', 400);
        }
        return { ...service, quantity: item.quantity, total: roundCurrency(Number(service.joiningFee) * item.quantity) };
      });
      const additionalServices = resolveItems(additionalInput, 'ADDITIONAL_SERVICE');
      const hardwareDevices = resolveItems(hardwareInput, 'HARDWARE');

      const subscriptionPrice = Number(mainService.subscriptionFee);
      const joiningFee = Number(joiningService.joiningFee);
      const subscriptionDiscount = Number(contractType.discount_percentage || 0);
      const joiningDiscount = Number(contractType.joining_fee_discount_percentage || 0);
      if (![subscriptionPrice, joiningFee, subscriptionDiscount, joiningDiscount].every(Number.isFinite) || subscriptionDiscount < 0 || subscriptionDiscount > 100 || joiningDiscount < 0 || joiningDiscount > 100) {
        throw new AppError('The revised plan pricing is invalid.', 400);
      }
      const monthlyNet = roundCurrency(subscriptionPrice * (1 - subscriptionDiscount / 100));
      const joiningNet = roundCurrency(joiningFee * (1 - joiningDiscount / 100));
      const subtotal = roundCurrency(joiningFee + subscriptionPrice * selectedMonths.length);
      const total = roundCurrency(joiningNet + monthlyNet * selectedMonths.length);
      const initialPayments = (payload.initialPayments || []).map((payment) => ({
        amount: roundCurrency(Number(payment?.amount)), paymentMethodId: Number(payment?.paymentMethodId),
        paymentDetails: payment?.paymentDetails && typeof payment.paymentDetails === 'object' ? payment.paymentDetails : {},
      }));
      if (!Array.isArray(payload.initialPayments) || initialPayments.some((payment) => !Number.isFinite(payment.amount) || payment.amount <= 0 || !Number.isInteger(payment.paymentMethodId) || payment.paymentMethodId <= 0)) {
        throw new AppError('Each collection requires a positive amount and payment method.', 400);
      }
      const paymentAmount = roundCurrency(initialPayments.reduce((sum, payment) => sum + payment.amount, 0));
      if (paymentAmount > total) throw new AppError('Payment amount cannot exceed the revised contract total.', 400);

      const requestResult = await transaction.request().input('contractId', sql.Int, contractId).query(`
        SELECT id, workflow_status FROM service_requests WITH (UPDLOCK, HOLDLOCK)
        WHERE contract_id = @contractId AND is_deleted = 0;
      `);
      if (requestResult.recordset.some((request) => request.workflow_status !== 'PENDING')) {
        throw new AppError('Approved additional-service requests cannot be changed here.', 409);
      }
      const additionalSubscription = additionalServices.reduce((sum, service) => {
        const key = service.code === 'ADDITIONAL_UNIT' ? 'ADDITIONAL_UNIT_SUBSCRIPTION' : service.code === 'REPLICATION_SERVICE' ? 'REPLICATION_SUBSCRIPTION' : null;
        if (!key) return sum;
        const linked = byKey.get(key);
        if (!linked || !linked.isSubscriptionBased || linked.billingType !== 'MONTHLY') throw new AppError(`The monthly price for ${service.nameEn} is not configured.`, 400);
        return sum + Number(linked.subscriptionFee) * service.quantity;
      }, 0);

      // The contract is still PENDING, so these are exclusively creation-time
      // financial rows. A mixed receipt is still refused rather than silently
      // altering another invoice's allocation.
      const mixedCollection = await transaction.request().input('contractId', sql.Int, contractId).query(`
        SELECT TOP 1 c.id
        FROM collections c
        WHERE c.contract_id = @contractId AND c.is_deleted = 0
          AND EXISTS (SELECT 1 FROM collection_lines cl INNER JOIN invoice_lines il ON il.id=cl.invoice_line_id INNER JOIN invoices i ON i.id=il.invoice_id WHERE cl.collection_id=c.id AND cl.is_deleted=0 AND i.contract_id=@contractId AND i.service_request_id IS NULL)
          AND EXISTS (SELECT 1 FROM collection_lines cl INNER JOIN invoice_lines il ON il.id=cl.invoice_line_id INNER JOIN invoices i ON i.id=il.invoice_id WHERE cl.collection_id=c.id AND cl.is_deleted=0 AND (i.contract_id<>@contractId OR i.service_request_id IS NOT NULL));
      `);
      if (mixedCollection.recordset[0]) throw new AppError('A receipt is allocated to another financial record and cannot be replaced automatically.', 409, 'MIXED_COLLECTION_ALLOCATION');
      const originalCollections = await transaction.request().input('contractId', sql.Int, contractId).query(`
        SELECT c.id, c.representative_id, c.amount, c.receipt_number,
          CASE WHEN c.is_transferred=1 OR EXISTS(SELECT 1 FROM collection_remittance_lines rl WHERE rl.collection_id=c.id) THEN 1 ELSE 0 END AS is_remitted
        FROM collections c WITH (UPDLOCK, HOLDLOCK)
        WHERE contract_id = @contractId
          AND is_deleted = 0
        ORDER BY id;
      `);
      const originalCollectors = originalCollections.recordset;
      if (originalCollectors.some((collection) => collection.is_remitted)) {
        throw new AppError('A remitted collection cannot be changed through Contract Workflow.', 409, 'REMITTED_COLLECTION_LOCKED');
      }
      const financialCorrectionReason = String(payload.financialCorrectionReason || '').trim();
      if (originalCollectors.length && financialCorrectionReason.length < 3) {
        throw new AppError('A financial correction reason is required when replacing existing collections.', 400, 'FINANCIAL_CORRECTION_REASON_REQUIRED');
      }
      const cancellationHistoryIds = [];
      const replacementReceipts = [];
      for (const collection of originalCollectors) {
        const beforeSnapshot = JSON.stringify({ id: collection.id, receiptNumber: collection.receipt_number, amount: Number(collection.amount) });
        const cancellation = await transaction.request().input('collectionId', sql.Int, collection.id).input('oldAmount', sql.Decimal(18,2), collection.amount).input('reason', sql.NVarChar(1000), financialCorrectionReason).input('actorId', sql.Int, actorId).input('snapshot', sql.NVarChar(sql.MAX), beforeSnapshot)
          .query(`INSERT INTO dbo.collection_history (collection_id,action_type,old_amount,new_amount,difference,reason,before_snapshot,performed_by) OUTPUT INSERTED.id VALUES (@collectionId,'CANCELLED',@oldAmount,0,-@oldAmount,@reason,@snapshot,@actorId);`);
        cancellationHistoryIds.push(cancellation.recordset[0].id);
        await recordCollectionReversal(transaction, { collectionId: collection.id, createdBy: actorId });
      }
      await transaction.request().input('contractId', sql.Int, contractId).input('actorId', sql.Int, actorId).query(`
        DELETE paymentDetails
        FROM collection_payment_details paymentDetails
        INNER JOIN collections collectionRecord ON collectionRecord.id = paymentDetails.collection_id
        WHERE collectionRecord.contract_id = @contractId;
        DELETE collectionLine
        FROM collection_lines collectionLine
        INNER JOIN invoice_lines invoiceLine ON invoiceLine.id = collectionLine.invoice_line_id
        INNER JOIN invoices invoice ON invoice.id = invoiceLine.invoice_id
        WHERE invoice.contract_id = @contractId AND invoice.service_request_id IS NULL;
        UPDATE collections SET is_deleted=1, deleted_at=SYSDATETIME(), deleted_by=@actorId WHERE contract_id=@contractId AND is_deleted=0;
        DELETE invoiceLine
        FROM invoice_lines invoiceLine
        INNER JOIN invoices invoice ON invoice.id = invoiceLine.invoice_id
        WHERE invoice.contract_id = @contractId AND invoice.service_request_id IS NULL;
        DELETE FROM invoices WHERE contract_id = @contractId AND service_request_id IS NULL;
        DELETE FROM contract_subscription_periods WHERE contract_id = @contractId;
      `);

      const contractDate = String(payload.contractDate || contract.contract_date).slice(0, 10);
      const contractNumber = String(payload.contractNumber || '').trim();
      const notes = payload.notes == null ? contract.notes : String(payload.notes);
      const billingPayload = { selectedMonths, monthPayments: selectedMonths.map((month) => ({ month, amount: monthlyNet })), paymentAmount, initialPayments, addOnPayment: null, additionalServices: additionalInput, hardwareDevices: hardwareInput, contractType: contractType.code, contractNumber, contractDate, notes: notes || null };
      const nextSubscriptionDueDate = deriveInitialSubscriptionDueDate(selectedMonths);
      const lastPaidMonth = deriveInitialLastPaidMonth(selectedMonths);
      await transaction.request().input('contractId', sql.Int, contractId).input('actorId', sql.Int, actorId)
        .input('contractDate', sql.Date, contractDate).input('programId', sql.Int, payload.programId ? Number(payload.programId) : null).input('serviceId', sql.Int, mainServiceId).input('typeId', sql.Int, contractType.id)
        .input('subscriptionPrice', sql.Decimal(18, 2), subscriptionPrice).input('joiningFee', sql.Decimal(18, 2), joiningFee).input('joiningNet', sql.Decimal(18, 2), joiningNet)
        .input('subscriptionBefore', sql.Decimal(18, 2), subscriptionPrice * selectedMonths.length).input('subscriptionAfter', sql.Decimal(18, 2), monthlyNet * selectedMonths.length)
        .input('subtotal', sql.Decimal(18, 2), subtotal).input('total', sql.Decimal(18, 2), total).input('payment', sql.Decimal(18, 2), paymentAmount)
        .input('subscriptionDiscount', sql.Decimal(5, 2), subscriptionDiscount).input('joiningDiscount', sql.Decimal(5, 2), joiningDiscount).input('repAssistantId', sql.Int, payload.repAssistantId ? Number(payload.repAssistantId) : null)
        .input('nextSubscriptionDueDate', sql.Date, nextSubscriptionDueDate).input('lastPaidMonth', sql.Date, lastPaidMonth)
        .input('installationDate', sql.DateTime2, payload.installationDate || null).input('notes', sql.NVarChar(sql.MAX), notes || null).input('billingPayload', sql.NVarChar(sql.MAX), JSON.stringify(billingPayload))
        .query(`UPDATE contracts SET contract_date=@contractDate, program_id=@programId, main_subscription_service_id=@serviceId, contract_type_id=@typeId, subscription_price=@subscriptionPrice, additional_unit_subscription_price=0, joining_fee_before_discount=@joiningFee, joining_fee_after_discount=@joiningNet, subscription_fee_before_discount=@subscriptionBefore, subscription_fee_after_discount=@subscriptionAfter, total_before_discount=@subtotal, total_after_discount=@total, advance_payment=@payment, remaining_amount=ROUND(@total-@payment,2), subscription_fee_discount_percentage=@subscriptionDiscount, joining_fee_discount_percentage=@joiningDiscount, rep_assistant_id=@repAssistantId, next_subscription_due_date=@nextSubscriptionDueDate, last_paid_month=@lastPaidMonth, installation_date=@installationDate, notes=@notes, initial_billing_payload=@billingPayload, updated_at=SYSDATETIME(), updated_by=@actorId WHERE id=@contractId;`);
      const periods = [];
      for (const month of selectedMonths) {
        periods.push(await SubscriptionRepository.createPeriod(transaction, { contractId, billingMonth: `${month}-01`, baseAmount: subscriptionPrice, discountPercentage: subscriptionDiscount, netAmount: monthlyNet, statusId: 1 }));
      }

      const invoiceId = await InvoiceRepository.createInvoice(transaction, { invoiceNumber: `${Date.now()}1${String(contractId).padStart(6, '0')}`, invoiceDate: contractDate, contractId, subtotal, discountAmount: roundCurrency(subtotal-total), discountPercentage: subscriptionDiscount, totalAmount: total, statusId: 14, notes: `Revised subscription invoice for contract ${contractNumber || contractId}`, createdBy: actorId });
      const joiningLineId = await InvoiceRepository.createInvoiceLine(transaction, { invoiceId, subscriptionPeriodId: null, serviceId: joiningService.id, description: joiningService.nameEn, quantity: 1, unitPrice: joiningFee, discountPercentage: joiningDiscount, discountAmount: roundCurrency(joiningFee-joiningNet), lineTotal: joiningNet, statusId: 14, createdBy: actorId });
      const allocationLines = [];
      // At contract creation/correction, the joining fee is collected before
      // future subscription months. This keeps a joining-fee payment as one
      // clear allocation row instead of splitting it across monthly periods.
      if (joiningNet > 0) allocationLines.push({ invoiceLineId: joiningLineId, remaining: joiningNet });
      for (const period of periods) {
        const lineId = await InvoiceRepository.createInvoiceLine(transaction, { invoiceId, subscriptionPeriodId: period.id, serviceId: mainService.id, description: `Subscription for period ${period.billing_month}`, quantity: 1, unitPrice: subscriptionPrice, discountPercentage: subscriptionDiscount, discountAmount: roundCurrency(subscriptionPrice-monthlyNet), lineTotal: monthlyNet, statusId: 14, createdBy: actorId });
        allocationLines.push({ invoiceLineId: lineId, remaining: monthlyNet });
      }
      for (const [index, payment] of initialPayments.entries()) {
        let remainder = payment.amount;
        const representativeId = Number(
          originalCollectors[index]?.representative_id ||
            originalCollectors[0]?.representative_id ||
            contract.created_by,
        );
        // The manager approves the workflow correction, but cash custody stays
        // with the user who created the original receipt. The workflow history
        // records the manager separately as the correcting actor.
        const replacementPaymentDetails = { ...(payment.paymentDetails || {}) };
        // Retain the prior receipt unless the operator explicitly supplies a
        // different one. Cancelled receipts are excluded from the active-only
        // uniqueness index, preserving both audit history and the document number.
        const enteredReceiptNumber = String(replacementPaymentDetails.receiptNumber || '').trim();
        const originalReceiptNumber = String(originalCollectors[index]?.receipt_number || '').trim();
        const replacementReceiptNumber = enteredReceiptNumber || originalReceiptNumber || `${Date.now()}${String(contractId).padStart(6, '0')}${String(index + 1).padStart(3, '0')}`;
        replacementPaymentDetails.receiptNumber = replacementReceiptNumber;
        const collectionId = await CollectionRepository.createCollection(transaction, { contractId, receiptNumber: replacementReceiptNumber, representativeId, paymentMethodId: payment.paymentMethodId, amount: payment.amount, collectedAt: new Date(), collectionReason: 'تعديل عقد معلق', notes, paymentDetails: replacementPaymentDetails, createdBy: representativeId });
        replacementReceipts.push({ id: collectionId, receiptNumber: replacementReceiptNumber, amount: payment.amount });
        for (const line of allocationLines) { if (remainder <= 0.00001) break; const allocated = Math.min(remainder, line.remaining); if (allocated <= 0.00001) continue; await CollectionRepository.createCollectionLine(transaction, { collectionId, invoiceLineId: line.invoiceLineId, amountPaid: allocated, notes: 'تحصيل عقد بعد التعديل', createdBy: actorId }); line.remaining=roundCurrency(line.remaining-allocated); remainder=roundCurrency(remainder-allocated); }
        if (remainder > 0.00001) throw new AppError('A collection exceeds the revised contract balance.', 400);
      }
      // A correction can replace any number of receipts with any number of new
      // receipts. Link the sets without implying a one-to-one amount change.
      const originalReceipts = originalCollectors.map((c) => ({ id: c.id, receiptNumber: c.receipt_number, amount: Number(c.amount) }));
      const correctionSnapshot = JSON.stringify({ originalReceipts, replacementReceipts });
      for (const historyId of cancellationHistoryIds) {
        await transaction.request().input('historyId', sql.BigInt, historyId).input('snapshot', sql.NVarChar(sql.MAX), correctionSnapshot)
          .query(`UPDATE dbo.collection_history SET after_snapshot=@snapshot WHERE id=@historyId;`);
      }
      if (originalReceipts.length) for (const replacement of replacementReceipts) {
        await transaction.request().input('collectionId', sql.Int, replacement.id).input('snapshot', sql.NVarChar(sql.MAX), correctionSnapshot)
          .input('reason', sql.NVarChar(1000), financialCorrectionReason).input('actorId', sql.Int, actorId)
          .query(`UPDATE dbo.collection_history SET after_snapshot=JSON_MODIFY(after_snapshot, '$.correction', JSON_QUERY(@snapshot)), reason=@reason, performed_by=@actorId WHERE collection_id=@collectionId AND action_type='CREATED';`);
      }
      if (hardwareDevices.length) {
        const hardwareTotal=roundCurrency(hardwareDevices.reduce((sum, item)=>sum+item.total,0));
        const hardwareInvoiceId=await InvoiceRepository.createInvoice(transaction,{invoiceNumber:`${Date.now()}2${String(contractId).padStart(6, '0')}`,invoiceDate:contractDate,contractId,subtotal:hardwareTotal,discountAmount:0,discountPercentage:0,totalAmount:hardwareTotal,statusId:14,notes:`Revised hardware invoice for contract ${contractNumber||contractId}`,createdBy:actorId});
        for (const device of hardwareDevices) await InvoiceRepository.createInvoiceLine(transaction,{invoiceId:hardwareInvoiceId,subscriptionPeriodId:null,serviceId:device.id,description:`${device.nameEn} (${device.nameAr})`,quantity:device.quantity,unitPrice:Number(device.joiningFee),discountPercentage:0,discountAmount:0,lineTotal:device.total,statusId:14,createdBy:actorId});
      }
      const oldRequest=requestResult.recordset[0]; const pendingStatusId=await ServiceRequestRepository.getRequestStatusId(transaction,'PENDING');
      let serviceRequestId=null;
      if (oldRequest) { await transaction.request().input('requestId',sql.Int,oldRequest.id).input('actorId',sql.Int,actorId).query(`UPDATE service_request_items SET is_deleted=1, deleted_at=SYSDATETIME(), deleted_by=@actorId WHERE service_request_id=@requestId AND is_deleted=0;`); if (!additionalServices.length) await transaction.request().input('requestId',sql.Int,oldRequest.id).input('actorId',sql.Int,actorId).query(`UPDATE service_requests SET is_deleted=1, deleted_at=SYSDATETIME(), deleted_by=@actorId WHERE id=@requestId;`); else { serviceRequestId=oldRequest.id; await transaction.request().input('requestId',sql.Int,serviceRequestId).input('amount',sql.Decimal(18,2),additionalSubscription).input('actorId',sql.Int,actorId).query(`UPDATE service_requests SET new_subscription_amount=@amount, updated_at=SYSDATETIME(), updated_by=@actorId WHERE id=@requestId;`); } }
      else if (additionalServices.length) serviceRequestId=await ServiceRequestRepository.createRequest(transaction,{requestedBy:actorId,statusId:pendingStatusId,notes:`طلبات خدمات إضافية معدلة للعقد ${contractNumber||contractId}.`,contractId,newSubscriptionAmount:additionalSubscription});
      if (serviceRequestId) for (const service of additionalServices) await ServiceRequestRepository.createItem(transaction,{serviceRequestId,serviceId:service.id,quantity:service.quantity,unitPrice:Number(service.joiningFee),totalAmount:service.total,createdBy:actorId});
      const billingChanges = [];
      [
        ['programId', 'البرنامج', contract.program_id, payload.programId || null],
        ['mainSubscriptionServiceId', 'خدمة الاشتراك', contract.main_subscription_service_id, mainServiceId],
        ['contractTypeId', 'نوع العقد', contract.contract_type_id, contractType.id],
        ['subscriptionPrice', 'سعر الاشتراك', contract.subscription_price, subscriptionPrice],
        ['joiningFeeBeforeDiscount', 'رسوم الانضمام قبل الخصم', contract.joining_fee_before_discount, joiningFee],
        ['joiningFeeAfterDiscount', 'رسوم الانضمام بعد الخصم', contract.joining_fee_after_discount, joiningNet],
        ['totalBeforeDiscount', 'إجمالي العقد قبل الخصم', contract.total_before_discount, subtotal],
        ['totalAfterDiscount', 'إجمالي العقد بعد الخصم', contract.total_after_discount, total],
        ['advancePayment', 'مبلغ التحصيل', contract.advance_payment, paymentAmount],
        ['subscriptionDiscount', 'خصم الاشتراك', contract.subscription_fee_discount_percentage, subscriptionDiscount],
        ['joiningDiscount', 'خصم الانضمام', contract.joining_fee_discount_percentage, joiningDiscount],
      ].forEach(([field, label, before, after]) => recordChange(billingChanges, 'billing', field, label, before, after));
      await history(transaction,{contractId,actionCode:'PENDING_CONTRACT_BILLING_EDITED',fromStatus:'PENDING',toStatus:'PENDING',description:'مدير العمليات: تم تعديل العقد والاشتراك والإضافات، وإصدار فواتير وتحصلات أولية بديلة.',metadata:{changes:billingChanges,reason:financialCorrectionReason || null,originalReceipts,replacementReceipts,invoiceId,serviceRequestId,selectedMonths,paymentAmount,total,additionalServices:additionalInput,hardwareDevices:hardwareInput},performedBy:actorId});
      await transaction.commit(); return {contractId,invoiceId,serviceRequestId,total,paymentAmount};
    } catch (error) { await transaction.rollback(); throw error; }
  }
}
export default new ContractWorkflowService();
