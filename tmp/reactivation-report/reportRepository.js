// src/features/reports/reportRepository.js

import db, { sql } from "../../config/db.js";

const hierarchyScopeSql = `
  ;WITH UserHierarchy AS (
    SELECT id AS user_id
    FROM users
    WHERE id = @reportUserId
      AND is_deleted = 0

    UNION ALL

    SELECT userRecord.id AS user_id
    FROM users AS userRecord
    INNER JOIN UserHierarchy AS hierarchy
      ON userRecord.manager_user_id = hierarchy.user_id
    WHERE userRecord.is_deleted = 0
  )
  SELECT DISTINCT user_id
  INTO #AccessibleUsers
  FROM UserHierarchy
  OPTION (MAXRECURSION 32767);
`;

const hierarchyScopeCondition = 'contract.created_by IN (SELECT user_id FROM #AccessibleUsers)';

class ReportRepository {

  async getAccountsReceivable(filters = {}) {
    const pool = await db;

    const request = pool.request();

    let query = `
      SELECT
        c.id AS customer_id,
        c.name_en AS customer_name_en,
        c.name_ar AS customer_name_ar,

        cb.id AS branch_id,

        con.id AS contract_id,

        i.id AS invoice_id,
        i.invoice_number,

        il.id AS invoice_line_id,
        il.description,

        il.billing_period_start,
        il.billing_period_end,

        il.amount AS invoiced_amount,

        ISNULL(SUM(ca.amount_paid), 0) AS paid_amount,

        il.amount -
        ISNULL(SUM(ca.amount_paid), 0) AS outstanding_amount

      FROM invoice_lines il

      INNER JOIN invoices i
        ON i.id = il.invoice_id

      INNER JOIN contracts con
        ON con.id = i.contract_id

      INNER JOIN customer_branches cb
        ON cb.id = con.customer_branch_id


      LEFT JOIN collection_allocations ca
        ON ca.invoice_line_id = il.id

      WHERE 1 = 1
    `;

    if (filters.customerId) {
      query += `
        AND c.id = @customerId
      `;

      request.input(
        "customerId",
        sql.Int,
        Number(filters.customerId)
      );
    }

    if (filters.contractId) {
      query += `
        AND con.id = @contractId
      `;

      request.input(
        "contractId",
        sql.Int,
        Number(filters.contractId)
      );
    }

    if (filters.startDate) {
      query += `
        AND il.billing_period_start >= @startDate
      `;

      request.input(
        "startDate",
        sql.Date,
        filters.startDate
      );
    }

    if (filters.endDate) {
      query += `
        AND il.billing_period_end <= @endDate
      `;

      request.input(
        "endDate",
        sql.Date,
        filters.endDate
      );
    }

    query += `
      GROUP BY
        c.id,
        c.name_en,
        c.name_ar,
        cb.id,
        con.id,

        i.id,
        i.invoice_number,
        il.id,
        il.description,
        il.billing_period_start,
        il.billing_period_end,
        il.amount

      HAVING
        il.amount -
        ISNULL(SUM(ca.amount_paid), 0) > 0

      ORDER BY
        c.name_en,
        il.billing_period_start;
    `;

    const result = await request.query(query);

    return result.recordset;
  }

  async getCollectionsReport(filters = {}, repId) {
  const pool = await db;
  const request = pool.request();
  request.input('repId', sql.Int, repId);
  const transferSchema = await pool.request().query(`
    SELECT CASE WHEN OBJECT_ID(N'dbo.collection_transfer_lines', N'U') IS NOT NULL
                  AND OBJECT_ID(N'dbo.collection_transfers', N'U') IS NOT NULL
                THEN 1 ELSE 0 END AS is_available;
  `);
  const transferSettlementApply = transferSchema.recordset[0]?.is_available
    ? `OUTER APPLY (
      SELECT TOP 1 transfer_batch.transfer_number, transfer_batch.settled_at
      FROM dbo.collection_transfer_lines transfer_line
      INNER JOIN dbo.collection_transfers transfer_batch ON transfer_batch.id = transfer_line.transfer_id
      WHERE transfer_line.collection_id = c.id
        AND transfer_batch.workflow_status = N'SETTLED'
      ORDER BY transfer_batch.settled_at DESC, transfer_batch.id DESC
    ) transfer_settlement`
    : `OUTER APPLY (
      SELECT CAST(NULL AS NVARCHAR(50)) AS transfer_number, CAST(NULL AS DATETIME2) AS settled_at
    ) transfer_settlement`;

  // Report scope follows the user who recorded the receipt. Creation and any
  // later correction remain separately auditable through collection history.
  const conditions = [
    'c.is_deleted = 0',
    "COALESCE(c.workflow_status, N'COLLECTED') <> N'REFUNDED'",
    'c.created_by IN (SELECT user_id FROM #AccessibleCollectors)',
  ];

  if (filters.startDate) {
    conditions.push('c.collected_at >= @startDate');
    request.input('startDate', sql.Date, filters.startDate);
  }

  if (filters.endDate) {
    conditions.push(
      'c.collected_at < DATEADD(DAY, 1, @endDate)'
    );
    request.input('endDate', sql.Date, filters.endDate);
  }

  const where = conditions.join(' AND ');

  const result = await request.query(`
    --------------------------------------------------
    -- 1. BUILD COLLECTION HIERARCHY
    --------------------------------------------------

    ;WITH UserHierarchy AS (
      SELECT id AS user_id
      FROM users
      WHERE id = @repId AND is_deleted = 0

      UNION ALL

      SELECT userRecord.id AS user_id
      FROM users userRecord
      INNER JOIN UserHierarchy hierarchy ON userRecord.manager_user_id = hierarchy.user_id
      WHERE userRecord.is_deleted = 0
    )
    SELECT DISTINCT user_id INTO #AccessibleCollectors FROM UserHierarchy
    OPTION (MAXRECURSION 32767);

    --------------------------------------------------
    -- 2. COLLECTION RECEIPTS
    --------------------------------------------------

    SELECT
      c.id,
      c.receipt_number,
      CASE
        WHEN initial_contract_collection.is_initial_contract_collection = 1 THEN c.amount
        ELSE COALESCE(collection_line.amount_paid, c.amount)
      END AS amount,
      c.collected_at,
      CONVERT(VARCHAR(8), c.created_at, 108) AS created_time,
      c.notes,

      pm.code AS payment_method_code,
      pm.name_en AS payment_method_name,
      pm.name_ar AS payment_method_name_ar,

      CASE
        WHEN UPPER(REPLACE(COALESCE(pm.code, ''), '_', ''))
          IN ('BANKTRANSFER', 'CHEQUE')
        THEN COALESCE(
          NULLIF(LTRIM(RTRIM(cpd.bank_name)), N''),
          N'—'
        )
        ELSE N'—'
      END AS bank_name,

      CASE
        WHEN UPPER(REPLACE(COALESCE(pm.code, ''), '_', ''))
          IN ('BANKTRANSFER', 'INSTAPAY', 'PAYSKY')
        THEN COALESCE(
          NULLIF(LTRIM(RTRIM(cpd.reference_number)), N''),
          N'—'
        )
        ELSE N'—'
      END AS reference_number,
      cpd.transfer_date AS transfer_date,

      CASE
        WHEN UPPER(REPLACE(COALESCE(pm.code, ''), '_', '')) = 'CHEQUE'
        THEN COALESCE(
          NULLIF(LTRIM(RTRIM(cpd.cheque_number)), N''),
          N'—'
        )
        ELSE N'—'
      END AS cheque_number,

      CASE
        WHEN UPPER(REPLACE(COALESCE(pm.code, ''), '_', '')) = 'CHEQUE'
        THEN cpd.cheque_due_date
        ELSE NULL
      END AS cheque_due_date,

      CASE
        WHEN UPPER(REPLACE(COALESCE(pm.code, ''), '_', ''))
          IN ('INSTAPAY', 'PAYSKY')
        THEN cpd.transaction_date
        ELSE NULL
      END AS transaction_date,

      con.id AS contract_id,
      con.id AS customer_code,
      customer.name_en AS customer_name,
      customer.name_ar AS customer_name_ar,
      parent_customer.name_en AS parent_customer_name_en,
      parent_customer.name_ar AS parent_customer_name_ar,

      collector.id AS collector_id,
      collector.name_en AS collector_name,
      collector.name_ar AS collector_name_ar,
      collectorSupervisor.id AS collector_supervisor_id,
      collectorSupervisor.name_en AS collector_supervisor_name,
      collectorSupervisor.name_ar AS collector_supervisor_name_ar,
      collectorManager.id AS collector_manager_id,
      collectorManager.name_en AS collector_manager_name,
      collectorManager.name_ar AS collector_manager_name_ar,

      CASE
        WHEN initial_contract_collection.is_initial_contract_collection = 1
          OR c.collection_reason = N'إنشاء عقد'
          THEN N'إجمالي العقد'
        ELSE COALESCE(service.name_ar, service.name_en, N'—')
      END AS service_name,
      CASE
        WHEN initial_contract_collection.is_initial_contract_collection = 1
          OR c.collection_reason = N'إنشاء عقد'
          OR subscription_period.billing_month IS NULL THEN NULL
        ELSE MONTH(subscription_period.billing_month)
      END AS subscription_month,
      CASE
        WHEN initial_contract_collection.is_initial_contract_collection = 1
          OR c.collection_reason = N'إنشاء عقد'
          OR subscription_period.billing_month IS NULL THEN NULL
        ELSE YEAR(subscription_period.billing_month)
      END AS subscription_year,
      CASE WHEN c.workflow_status = N'SETTLED' OR settlement.remittance_id IS NOT NULL THEN CAST(1 AS bit) ELSE CAST(0 AS bit) END AS is_settled,
      COALESCE(transfer_settlement.settled_at, settlement.settled_at) AS settled_at,
      c.workflow_status AS collection_workflow_status,
      transfer_settlement.transfer_number

    FROM collections c

    INNER JOIN contracts con
      ON con.id = c.contract_id
      AND con.is_deleted = 0

    INNER JOIN customers customer
      ON customer.id = con.customer_id
      AND customer.is_deleted = 0
    LEFT JOIN customers parent_customer
      ON parent_customer.id = customer.parent_customer_id
      AND parent_customer.is_deleted = 0

    LEFT JOIN users collector
      ON collector.id = c.created_by
      AND collector.is_deleted = 0
    LEFT JOIN users collectorSupervisor
      ON collectorSupervisor.id = collector.manager_user_id
      AND collectorSupervisor.is_deleted = 0
    LEFT JOIN users collectorManager
      ON collectorManager.id = collectorSupervisor.manager_user_id
      AND collectorManager.is_deleted = 0

    LEFT JOIN payment_methods pm
      ON pm.id = c.payment_method_id

    LEFT JOIN collection_payment_details cpd
      ON cpd.collection_id = c.id

    OUTER APPLY (
      SELECT CAST(
        CASE
          WHEN COUNT_BIG(*) > 0
            AND SUM(CASE
              WHEN initial_invoice.service_request_id IS NULL
                AND (
                  initial_invoice.notes LIKE N'فاتورة عقد%'
                  OR initial_invoice.notes LIKE N'فاتورة إعادة تفعيل العقد%'
                  OR initial_invoice.notes LIKE N'Revised subscription invoice for contract %'
                )
                THEN 1 ELSE 0
            END) = COUNT_BIG(*)
          THEN 1 ELSE 0
        END AS bit
      ) AS is_initial_contract_collection
      FROM collection_lines initial_collection_line
      INNER JOIN invoice_lines initial_invoice_line
        ON initial_invoice_line.id = initial_collection_line.invoice_line_id
        AND initial_invoice_line.is_deleted = 0
      INNER JOIN invoices initial_invoice
        ON initial_invoice.id = initial_invoice_line.invoice_id
        AND initial_invoice.is_deleted = 0
      WHERE initial_collection_line.collection_id = c.id
        AND initial_collection_line.is_deleted = 0
    ) initial_contract_collection

    LEFT JOIN collection_lines collection_line
      ON collection_line.collection_id = c.id
      AND collection_line.is_deleted = 0
      -- The initial contract receipt is displayed as one onboarding collection,
      -- even though internal allocation also settles selected subscription lines.
      AND c.collection_reason <> N'إنشاء عقد'
      AND initial_contract_collection.is_initial_contract_collection = 0
    LEFT JOIN invoice_lines invoice_line
      ON invoice_line.id = collection_line.invoice_line_id
      AND invoice_line.is_deleted = 0
    LEFT JOIN services service
      ON service.id = invoice_line.service_id
      AND service.is_deleted = 0
    LEFT JOIN contract_subscription_periods subscription_period
      ON subscription_period.id = invoice_line.subscription_period_id
    OUTER APPLY (
      SELECT TOP 1 remittance.id AS remittance_id, remittance.remitted_at AS settled_at
      FROM collection_remittance_lines remittance_line
      INNER JOIN collection_remittances remittance ON remittance.id = remittance_line.remittance_id
      WHERE remittance_line.collection_id = c.id
      ORDER BY remittance.remitted_at DESC, remittance.id DESC
    ) settlement
    ${transferSettlementApply}

    WHERE ${where}

    ORDER BY
      c.collected_at DESC,
      c.id DESC,
      collection_line.id ASC;


    --------------------------------------------------
    -- 3. COLLECTION SUMMARY
    --------------------------------------------------

    SELECT
      COUNT(*) AS receipt_count,
      COALESCE(SUM(c.amount), 0) AS total_received

    FROM collections c

    INNER JOIN contracts con
      ON con.id = c.contract_id
      AND con.is_deleted = 0

    INNER JOIN customers customer
      ON customer.id = con.customer_id
      AND customer.is_deleted = 0

    WHERE ${where};


    --------------------------------------------------
    -- 4. PAYMENT METHOD BREAKDOWN
    --------------------------------------------------

    SELECT
      COALESCE(pm.code, 'UNKNOWN') AS payment_method_code,
      COALESCE(pm.name_en, 'Unknown') AS payment_method_name,
      COALESCE(pm.name_ar, N'غير معروف') AS payment_method_name_ar,

      COUNT(*) AS receipt_count,
      COALESCE(SUM(c.amount), 0) AS total_received

    FROM collections c

    INNER JOIN contracts con
      ON con.id = c.contract_id
      AND con.is_deleted = 0

    INNER JOIN customers customer
      ON customer.id = con.customer_id
      AND customer.is_deleted = 0

    LEFT JOIN payment_methods pm
      ON pm.id = c.payment_method_id

    WHERE ${where}

    GROUP BY
      pm.code,
      pm.name_en,
      pm.name_ar

    ORDER BY
      receipt_count DESC,
      total_received DESC;

    DROP TABLE #AccessibleCollectors;

  `);

  return {
    receipts: result.recordsets[0],
    summary: result.recordsets[1][0],
    paymentMethods: result.recordsets[2]
  };
}

  async getRefundedCollectionsReport(filters = {}) {
    const pool = await db;
    const request = pool.request();
    const conditions = [
      'c.is_deleted = 0',
      "c.workflow_status = N'REFUNDED'",
    ];

    if (filters.startDate) {
      conditions.push('refund.refunded_at >= @startDate');
      request.input('startDate', sql.Date, filters.startDate);
    }
    if (filters.endDate) {
      conditions.push('refund.refunded_at < DATEADD(DAY, 1, @endDate)');
      request.input('endDate', sql.Date, filters.endDate);
    }
    const where = conditions.join(' AND ');
    const result = await request.query(`
      SELECT
        refund.id AS refund_id, c.id AS collection_id, c.contract_id,
        c.receipt_number, c.amount AS collection_amount, c.collected_at,
        refund.amount, refund.refund_method, refund.reference_number, refund.reason, refund.refunded_at,
        CONVERT(CHAR(10), refund.refunded_at, 23) AS refund_date,
        CONVERT(VARCHAR(8), refund.refunded_at, 108) AS refund_time,
        contract.id AS customer_code,
        customer.name_en AS customer_name, customer.name_ar AS customer_name_ar,
        refunded_by.name_en AS refunded_by_name, refunded_by.name_ar AS refunded_by_name_ar,
        collector.name_en AS collector_name, collector.name_ar AS collector_name_ar
      FROM dbo.collection_refunds refund
      INNER JOIN dbo.collections c ON c.id = refund.collection_id
      INNER JOIN dbo.contracts contract ON contract.id = c.contract_id AND contract.is_deleted = 0
      INNER JOIN dbo.customers customer ON customer.id = contract.customer_id AND customer.is_deleted = 0
      LEFT JOIN dbo.users refunded_by ON refunded_by.id = refund.refunded_by AND refunded_by.is_deleted = 0
      LEFT JOIN dbo.users collector ON collector.id = c.created_by AND collector.is_deleted = 0
      WHERE ${where}
      ORDER BY refund.refunded_at DESC, refund.id DESC;

      SELECT
        COUNT(*) AS refund_count,
        COALESCE(SUM(refund.amount), 0) AS total_refunded,
        COALESCE(SUM(CASE WHEN refund.refund_method = 'BANK_TRANSFER' THEN refund.amount ELSE 0 END), 0) AS bank_transfer_total,
        COALESCE(SUM(CASE WHEN refund.refund_method = 'BANK_TRANSFER' THEN 1 ELSE 0 END), 0) AS bank_transfer_count
      FROM dbo.collection_refunds refund
      INNER JOIN dbo.collections c ON c.id = refund.collection_id
      WHERE ${where};
    `);
    return { rows: result.recordsets[0], summary: result.recordsets[1][0] };
  }

  async getAdditionalUnitsReport(filters = {}, reportUserId) {
    return this.getServiceLinesReport(filters, 'ADDITIONAL_UNIT', reportUserId);
  }

  async getReplicationServicesReport(filters = {}, reportUserId) {
    return this.getServiceLinesReport(filters, 'REPLICATION_SERVICE', reportUserId);
  }

  async getSubscriptionDuesReport(filters = {}) {
    const pool = await db;
    const request = pool.request();

    const conditions = [
      'contract.is_deleted = 0',
      "contract.workflow_status = 'ACTIVATED'",
      'due.outstanding_amount > 0',
    ];
    if (filters.startDate) {
      conditions.push('subscription_period.billing_month >= @startDate');
      request.input('startDate', sql.Date, filters.startDate);
    }
    if (filters.endDate) {
      conditions.push('subscription_period.billing_month <= @endDate');
      request.input('endDate', sql.Date, filters.endDate);
    }

    const result = await request.query(`
      SELECT
        subscription_period.id AS subscription_period_id,
        subscription_period.billing_month,
        contract.id AS contract_id,
        contract.id AS customer_code,
        customer.name_ar AS customer_name_ar,
        customer.name_en AS customer_name,
        zone.name_ar AS zone_name_ar,
        zone.name_en AS zone_name,
        representative.name_ar AS representative_name_ar,
        representative.name_en AS representative_name,
        subscription_period.base_amount,
        subscription_period.discount_percentage,
        subscription_period.net_amount AS scheduled_amount,
        balances.invoice_amount,
        balances.paid_amount,
        due.due_amount,
        due.outstanding_amount,
        CASE
          WHEN subscription_period.billing_month < CAST(GETDATE() AS date)
          THEN DATEDIFF(DAY, subscription_period.billing_month, CAST(GETDATE() AS date))
          ELSE 0
        END AS overdue_days
      FROM contract_subscription_periods subscription_period
      INNER JOIN contracts contract
        ON contract.id = subscription_period.contract_id
      INNER JOIN customers customer
        ON customer.id = contract.customer_id AND customer.is_deleted = 0
      LEFT JOIN zones zone
        ON zone.id = contract.zone_id AND zone.is_deleted = 0
      LEFT JOIN users representative
        ON representative.id = COALESCE(contract.rep_assistant_id, contract.created_by)
        AND representative.is_deleted = 0
      OUTER APPLY (
        SELECT
          COALESCE(SUM(invoice_line.line_total), 0) AS invoice_amount,
          COALESCE(SUM(payments.paid_amount), 0) AS paid_amount
        FROM invoice_lines invoice_line
        OUTER APPLY (
          SELECT COALESCE(SUM(collection_line.amount_paid), 0) AS paid_amount
          FROM collection_lines collection_line
          INNER JOIN collections collection
            ON collection.id = collection_line.collection_id AND collection.is_deleted = 0
          WHERE collection_line.invoice_line_id = invoice_line.id
            AND collection_line.is_deleted = 0
        ) payments
        WHERE invoice_line.subscription_period_id = subscription_period.id
          AND invoice_line.is_deleted = 0
      ) balances
      CROSS APPLY (
        SELECT
          CASE WHEN balances.invoice_amount > 0 THEN balances.invoice_amount ELSE subscription_period.net_amount END AS due_amount,
          CASE WHEN balances.invoice_amount > 0 THEN balances.invoice_amount ELSE subscription_period.net_amount END - balances.paid_amount AS outstanding_amount
      ) due
      WHERE ${conditions.join(' AND ')}
      ORDER BY subscription_period.billing_month ASC, contract.id ASC;
    `);

    return result.recordset;
  }

  async getHardwareReport(filters = {}, reportUserId) {
    const pool = await db;
    const request = pool.request().input('reportUserId', sql.Int, reportUserId);
    const dateExpression = 'COALESCE(service_request.hardware_decided_at, service_request.updated_at)';
    const conditions = ["service_request.is_deleted = 0", "service_request.hardware_outcome = 'EXECUTED'", "request_item.is_deleted = 0", "service.service_type = 'HARDWARE'", 'service_request.representative_id IN (SELECT user_id FROM #AccessibleUsers)'];
    if (filters.startDate) { request.input('startDate', sql.Date, filters.startDate); conditions.push(`CAST(${dateExpression} AS date) >= @startDate`); }
    if (filters.endDate) { request.input('endDate', sql.Date, filters.endDate); conditions.push(`CAST(${dateExpression} AS date) <= @endDate`); }
    const where = conditions.join(' AND ');
    const from = `FROM dbo.service_requests service_request
      INNER JOIN dbo.service_request_items request_item ON request_item.service_request_id=service_request.id
      INNER JOIN dbo.services service ON service.id=request_item.service_id
      INNER JOIN dbo.contracts contract ON contract.id=service_request.contract_id
      INNER JOIN dbo.customers customer ON customer.id=contract.customer_id
      LEFT JOIN dbo.users requester ON requester.id=service_request.representative_id
      LEFT JOIN users request_supervisor
        ON request_supervisor.id = requester.manager_user_id
        AND request_supervisor.is_deleted = 0
        AND NOT EXISTS (
          SELECT 1
          FROM user_roles requester_role
          INNER JOIN roles requester_role_definition
            ON requester_role_definition.id = requester_role.role_id
            AND requester_role_definition.is_deleted = 0
          WHERE requester_role.user_id = requester.id
            AND requester_role.is_deleted = 0
            AND requester_role_definition.code IN (
              'TECHNICAL_SUPPORT_SUPERVISOR',
              'TECHNICAL_SUPPORT_MANAGER',
              'OPERATIONAL_MANAGER',
              'FINANCE_MANAGER',
              'SYSTEM_ADMIN'
            )
        )
      LEFT JOIN users request_manager
        ON request_manager.id = CASE
          -- A supervisor is already the responsible person's supervisor, so
          -- show their direct technical-support manager in the manager column.
          WHEN EXISTS (
            SELECT 1
            FROM user_roles requester_role
            INNER JOIN roles requester_role_definition
              ON requester_role_definition.id = requester_role.role_id
              AND requester_role_definition.is_deleted = 0
            WHERE requester_role.user_id = requester.id
              AND requester_role.is_deleted = 0
              AND requester_role_definition.code = 'TECHNICAL_SUPPORT_SUPERVISOR'
          ) THEN requester.manager_user_id
          -- A manager has no higher sales-management value to display.
          WHEN EXISTS (
            SELECT 1
            FROM user_roles requester_role
            INNER JOIN roles requester_role_definition
              ON requester_role_definition.id = requester_role.role_id
              AND requester_role_definition.is_deleted = 0
            WHERE requester_role.user_id = requester.id
              AND requester_role.is_deleted = 0
              AND requester_role_definition.code IN (
                'TECHNICAL_SUPPORT_MANAGER',
                'OPERATIONAL_MANAGER',
                'FINANCE_MANAGER',
                'SYSTEM_ADMIN'
              )
          ) THEN NULL
          ELSE request_supervisor.manager_user_id
        END
        AND request_manager.is_deleted = 0`;
    const result = await request.query(`
      ${hierarchyScopeSql}
      SELECT request_item.id, service_request.id request_id, service_request.requested_at,
        ${dateExpression} executed_at, CAST(CASE WHEN service_request.hardware_decided_at IS NULL THEN 1 ELSE 0 END AS bit) execution_date_estimated,
        contract.id contract_id, customer.name_ar customer_name_ar, customer.name_en customer_name_en,
        requester.name_ar requester_name_ar, requester.name_en requester_name_en,
        request_supervisor.name_ar supervisor_name_ar, request_supervisor.name_en supervisor_name_en,
        request_manager.name_ar manager_name_ar, request_manager.name_en manager_name_en,
        service.name_ar service_name_ar, service.name_en service_name_en,
        request_item.quantity, request_item.unit_price, request_item.total_amount line_total
      ${from} WHERE ${where}
      ORDER BY executed_at DESC, service_request.id DESC, request_item.id;
      SELECT COUNT(DISTINCT service_request.id) request_count,
        COALESCE(SUM(request_item.quantity),0) units_count,
        COALESCE(SUM(request_item.total_amount),0) total_amount
      ${from} WHERE ${where};
      DROP TABLE #AccessibleUsers;
    `);
    return { rows: result.recordsets[0], summary: result.recordsets[1][0] };
  }

  async getServiceLinesReport(filters = {}, serviceCode, reportUserId) {
    const pool = await db;
    const request = pool.request();
    request.input('serviceCode', sql.VarChar, serviceCode);
    request.input('reportUserId', sql.Int, reportUserId);
    // These reports track service requests from the instant they are submitted;
    // invoices only exist after approval and would hide pending/rejected requests.
    const conditions = ["request_item.is_deleted = 0", "service_request.is_deleted = 0", 'service.code = @serviceCode', serviceCode === 'REPLICATION_SERVICE' ? 'service_request.representative_id IN (SELECT user_id FROM #AccessibleUsers)' : hierarchyScopeCondition];
    if (filters.startDate) { conditions.push('CAST(service_request.requested_at AS date) >= @startDate'); request.input('startDate', sql.Date, filters.startDate); }
    if (filters.endDate) { conditions.push('CAST(service_request.requested_at AS date) <= @endDate'); request.input('endDate', sql.Date, filters.endDate); }
    if (filters.requestWorkflowStatus) { conditions.push('service_request.workflow_status = @requestWorkflowStatus'); request.input('requestWorkflowStatus', sql.VarChar(30), filters.requestWorkflowStatus); }
    const where = conditions.join(' AND ');
    const result = await request.query(`
      ${hierarchyScopeSql}

      SELECT request_item.id, service_request.id AS request_id,
        service_request.requested_at, service_request.workflow_status AS request_workflow_status,
        contract.id AS contract_id,
        customer.name_en AS customer_name, customer.name_ar AS customer_name_ar,
        parent_customer.name_en AS parent_customer_name_en, parent_customer.name_ar AS parent_customer_name_ar,
        requester.name_en AS requested_by_name, requester.name_ar AS requested_by_name_ar,
        request_supervisor.name_ar AS supervisor_name_ar, request_supervisor.name_en AS supervisor_name_en,
        request_manager.name_ar AS manager_name_ar, request_manager.name_en AS manager_name_en,
        request_item.quantity, request_item.unit_price,
        request_item.total_amount AS line_total, service.name_en AS service_name, service.name_ar AS service_name_ar
      FROM service_request_items request_item
      INNER JOIN service_requests service_request ON service_request.id = request_item.service_request_id
      INNER JOIN contracts contract ON contract.id = service_request.contract_id AND contract.is_deleted = 0
      INNER JOIN customers customer ON customer.id = contract.customer_id AND customer.is_deleted = 0
      LEFT JOIN customers parent_customer ON parent_customer.id = customer.parent_customer_id AND parent_customer.is_deleted = 0
      LEFT JOIN users requester ON requester.id = service_request.representative_id AND requester.is_deleted = 0
      LEFT JOIN users request_supervisor
        ON request_supervisor.id = requester.manager_user_id
        AND request_supervisor.is_deleted = 0
        AND NOT EXISTS (
          SELECT 1
          FROM user_roles requester_role
          INNER JOIN roles requester_role_definition
            ON requester_role_definition.id = requester_role.role_id
            AND requester_role_definition.is_deleted = 0
          WHERE requester_role.user_id = requester.id
            AND requester_role.is_deleted = 0
            AND requester_role_definition.code IN (
              'TECHNICAL_SUPPORT_SUPERVISOR',
              'TECHNICAL_SUPPORT_MANAGER',
              'OPERATIONAL_MANAGER',
              'FINANCE_MANAGER',
              'SYSTEM_ADMIN'
            )
        )
      LEFT JOIN users request_manager
        ON request_manager.id = CASE
          -- A supervisor is already the responsible person's supervisor, so
          -- show their direct technical-support manager in the manager column.
          WHEN EXISTS (
            SELECT 1
            FROM user_roles requester_role
            INNER JOIN roles requester_role_definition
              ON requester_role_definition.id = requester_role.role_id
              AND requester_role_definition.is_deleted = 0
            WHERE requester_role.user_id = requester.id
              AND requester_role.is_deleted = 0
              AND requester_role_definition.code = 'TECHNICAL_SUPPORT_SUPERVISOR'
          ) THEN requester.manager_user_id
          -- A manager has no higher sales-management value to display.
          WHEN EXISTS (
            SELECT 1
            FROM user_roles requester_role
            INNER JOIN roles requester_role_definition
              ON requester_role_definition.id = requester_role.role_id
              AND requester_role_definition.is_deleted = 0
            WHERE requester_role.user_id = requester.id
              AND requester_role.is_deleted = 0
              AND requester_role_definition.code IN (
                'TECHNICAL_SUPPORT_MANAGER',
                'OPERATIONAL_MANAGER',
                'FINANCE_MANAGER',
                'SYSTEM_ADMIN'
              )
          ) THEN NULL
          ELSE request_supervisor.manager_user_id
        END
        AND request_manager.is_deleted = 0
      INNER JOIN services service ON service.id = request_item.service_id AND service.is_deleted = 0
      WHERE ${where}
      ORDER BY service_request.requested_at DESC, request_item.id DESC;

      SELECT COUNT(*) AS line_count, COALESCE(SUM(request_item.quantity), 0) AS units_count,
        COALESCE(SUM(request_item.total_amount), 0) AS total_amount,
        COALESCE(SUM(CASE WHEN service_request.workflow_status = 'APPROVED' THEN request_item.total_amount ELSE 0 END), 0) AS approved_amount,
        COALESCE(SUM(CASE WHEN service_request.workflow_status = 'REJECTED' THEN request_item.total_amount ELSE 0 END), 0) AS rejected_amount,
        COALESCE(SUM(CASE WHEN service_request.workflow_status = 'PENDING' THEN request_item.total_amount ELSE 0 END), 0) AS pending_amount
      FROM service_request_items request_item
      INNER JOIN service_requests service_request ON service_request.id = request_item.service_request_id
      INNER JOIN contracts contract ON contract.id = service_request.contract_id AND contract.is_deleted = 0
      INNER JOIN services service ON service.id = request_item.service_id AND service.is_deleted = 0
      WHERE ${where};

      DROP TABLE #AccessibleUsers;
    `);
    return { rows: result.recordsets[0], summary: result.recordsets[1][0] };
  }

  async getSalesReport(filters = {}, reportUserId) {
    const pool = await db;
    const request = pool.request();
    request.input('reportUserId', sql.Int, reportUserId);
    const conditions = ['contract.is_deleted = 0', `(contract.created_by IN (SELECT user_id FROM #AccessibleUsers) OR (legacy.id IS NOT NULL AND EXISTS (SELECT 1 FROM dbo.user_roles ur JOIN dbo.roles r ON r.id=ur.role_id AND r.is_deleted=0 WHERE ur.user_id=@reportUserId AND ur.is_deleted=0 AND r.code IN ('SYSTEM_ADMIN','OPERATIONAL_MANAGER'))))`];
    if (filters.startDate) { conditions.push('contract.contract_date >= @startDate'); request.input('startDate', sql.Date, filters.startDate); }
    if (filters.endDate) { conditions.push('contract.contract_date <= @endDate'); request.input('endDate', sql.Date, filters.endDate); }
    if (filters.workflowStatus) { conditions.push('contract.workflow_status = @workflowStatus'); request.input('workflowStatus', sql.VarChar(40), filters.workflowStatus); }
    const where = conditions.join(' AND ');
    const result = await request.query(`
      ${hierarchyScopeSql}

      SELECT
        contract.id AS contract_id,
        contract.contract_date,
        contract.installation_date,
        COALESCE(contract.legacy_customer_code, CONVERT(NVARCHAR(50), contract.id)) AS customer_code,
        legacy.review_flags AS legacy_review_flags, legacy.legacy_code, legacy.legacy_parent_name, legacy.legacy_pharmacy_status, legacy.legacy_approval, legacy.legacy_offer,
        legacy.discount_amount AS legacy_discount_amount, legacy.advance_amount AS legacy_advance_amount, legacy.reported_remaining AS legacy_remaining,
        JSON_VALUE(legacy.source_json, '$[26]') AS legacy_owner_name, JSON_VALUE(legacy.source_json, '$[20]') AS legacy_phone, JSON_VALUE(legacy.source_json, '$[21]') AS legacy_mobile, JSON_VALUE(legacy.source_json, '$[7]') AS legacy_additional_units,
        contract.street AS contract_address, contract.building_number AS address_building_number, address_governorate.name_ar AS address_governorate, address_district.name_ar AS address_district, address_shiyakha.name_ar AS address_shiyakha, contract.notes AS contract_notes, contract.pending_notes AS manager_notes,
        CASE WHEN EXISTS (
          SELECT 1 FROM system_action_history reactivation
          WHERE reactivation.contract_id = contract.id AND reactivation.action_code = 'CONTRACT_REACTIVATED'
        ) THEN 'REACTIVATED' ELSE customer.establishment_status END AS establishment_status,
        customer_contacts_report.mobile_phone AS customer_mobile, customer_contacts_report.landline_phone AS customer_landline, customer_contacts_report.owner_name AS customer_owner_name,
        customer.name_en AS customer_name,
        customer.name_ar AS customer_name_ar,
        customer.structure AS customer_structure,
        parent_customer.name_en AS parent_customer_name_en,
        parent_customer.name_ar AS parent_customer_name_ar,
        salesperson.name_en AS sales_responsible_name_en,
        COALESCE(legacy.sales_representative, salesperson.name_ar) AS sales_responsible_name_ar,
        sales_supervisor.name_en AS sales_supervisor_name_en,
        COALESCE(legacy.sales_supervisor, sales_supervisor.name_ar) AS sales_supervisor_name_ar,
        sales_manager.name_en AS sales_manager_name_en,
        COALESCE(legacy.sales_manager, sales_manager.name_ar) AS sales_manager_name_ar,
        program.name_en AS program_name,
        program.name_ar AS program_name_ar,
        sales_zone.name_ar AS sales_zone_name_ar, sales_zone.name_en AS sales_zone_name_en,
        contract_type.code AS contract_type_code,
        contract_type.name_en AS contract_type_name_en,
        contract_type.name_ar AS contract_type_name_ar,
        main_subscription_service.name_en AS subscription_type_name_en,
        main_subscription_service.name_ar AS subscription_type_name_ar,
        contract.workflow_status,
        contract.subscription_price AS monthly_subscription_price,
        COALESCE(contract.subscription_fee_discount_percentage, 0) AS subscription_discount_percentage,
        ROUND(
          (COALESCE(contract.subscription_price, 0) - COALESCE(contract.additional_unit_subscription_price, 0)) *
            (1 - COALESCE(contract.subscription_fee_discount_percentage, 0) / 100.0) +
          COALESCE(contract.additional_unit_subscription_price, 0),
          2
        ) AS monthly_subscription_after_discount,
        COALESCE(contract.joining_fee_before_discount, 0) AS joining_fee_before_discount,
        COALESCE(contract.joining_fee_after_discount, 0) AS joining_fee_after_discount,
        COALESCE(contract.subscription_fee_before_discount, 0) AS subscription_fee_before_discount,
        COALESCE(contract.subscription_fee_after_discount, 0) AS subscription_fee_after_discount,
        COALESCE(contract.total_before_discount, 0) AS contract_total_before_discount,
        COALESCE(contract.total_before_discount, 0) - COALESCE(contract.total_after_discount, 0) AS contract_discount_amount,
        COALESCE(contract.total_after_discount, 0) AS contract_total_after_discount,
        extras.additional_services_before_discount,
        extras.additional_services_discount_amount,
        extras.additional_services_after_discount,
        extras.additional_services_total,
        extras.additional_units_total,
        extras.additional_units_quantity,
        extras.replication_service_total,
        CASE WHEN legacy.id IS NOT NULL THEN NULL ELSE COALESCE(contract.total_after_discount, 0) + extras.additional_services_total END AS total_contract_value,
        COALESCE(contract.advance_payment, 0) AS advance_payment,
        CASE WHEN legacy.id IS NOT NULL THEN legacy.reported_remaining ELSE COALESCE(invoice_balance.outstanding_balance, 0) END AS remaining_contract_balance
      FROM contracts contract
      LEFT JOIN dbo.legacy_sales_import legacy ON legacy.contract_id=contract.id
      INNER JOIN customers customer ON customer.id = contract.customer_id AND customer.is_deleted = 0
      OUTER APPLY (
        SELECT
          STRING_AGG(CASE WHEN contact_phone.phone_type IN (N'محمول', 'MOBILE', 'MOBILE_PHONE', 'PHONE') OR contact_phone.phone_type IS NULL THEN CAST(contact_phone.phone_number AS NVARCHAR(MAX)) END, N' | ') AS mobile_phone,
          STRING_AGG(CASE WHEN contact_phone.phone_type IN (N'هاتف أرضي', 'LANDLINE', 'LANDLINE_PHONE') THEN CAST(contact_phone.phone_number AS NVARCHAR(MAX)) END, N' | ') AS landline_phone,
          MAX(CASE WHEN contact.contact_type = 'OWNER' THEN COALESCE(contact.name_ar, contact.name_en) END) AS owner_name
        FROM customer_contacts customer_contact
        INNER JOIN contacts contact ON contact.id = customer_contact.contact_id AND contact.is_deleted = 0
        LEFT JOIN contact_phones contact_phone ON contact_phone.contact_id = contact.id AND contact_phone.is_deleted = 0
        WHERE customer_contact.customer_id = customer.id AND customer_contact.is_deleted = 0
      ) customer_contacts_report
      LEFT JOIN customers parent_customer ON parent_customer.id = customer.parent_customer_id AND parent_customer.is_deleted = 0
      LEFT JOIN geographic_divisions address_governorate ON address_governorate.id = contract.geographic_governorate_id
      LEFT JOIN geographic_divisions address_district ON address_district.id = contract.geographic_district_id
      LEFT JOIN geographic_divisions address_shiyakha ON address_shiyakha.id = contract.geographic_shiyakha_id
      LEFT JOIN users salesperson ON salesperson.id = contract.created_by AND salesperson.is_deleted = 0
      LEFT JOIN users sales_supervisor
        ON sales_supervisor.id = salesperson.manager_user_id
        AND sales_supervisor.is_deleted = 0
        AND NOT EXISTS (
          SELECT 1
          FROM user_roles salesperson_role
          INNER JOIN roles salesperson_role_definition
            ON salesperson_role_definition.id = salesperson_role.role_id
            AND salesperson_role_definition.is_deleted = 0
          WHERE salesperson_role.user_id = salesperson.id
            AND salesperson_role.is_deleted = 0
            AND salesperson_role_definition.code IN (
              'TECHNICAL_SUPPORT_SUPERVISOR',
              'TECHNICAL_SUPPORT_MANAGER',
              'OPERATIONAL_MANAGER',
              'FINANCE_MANAGER',
              'SYSTEM_ADMIN'
            )
        )
      LEFT JOIN users sales_manager
        ON sales_manager.id = CASE
          -- A supervisor is already the responsible person's supervisor, so
          -- show their direct technical-support manager in the manager column.
          WHEN EXISTS (
            SELECT 1
            FROM user_roles salesperson_role
            INNER JOIN roles salesperson_role_definition
              ON salesperson_role_definition.id = salesperson_role.role_id
              AND salesperson_role_definition.is_deleted = 0
            WHERE salesperson_role.user_id = salesperson.id
              AND salesperson_role.is_deleted = 0
              AND salesperson_role_definition.code = 'TECHNICAL_SUPPORT_SUPERVISOR'
          ) THEN salesperson.manager_user_id
          -- A manager has no higher sales-management value to display.
          WHEN EXISTS (
            SELECT 1
            FROM user_roles salesperson_role
            INNER JOIN roles salesperson_role_definition
              ON salesperson_role_definition.id = salesperson_role.role_id
              AND salesperson_role_definition.is_deleted = 0
            WHERE salesperson_role.user_id = salesperson.id
              AND salesperson_role.is_deleted = 0
              AND salesperson_role_definition.code IN (
                'TECHNICAL_SUPPORT_MANAGER',
                'OPERATIONAL_MANAGER',
                'FINANCE_MANAGER',
                'SYSTEM_ADMIN'
              )
          ) THEN NULL
          ELSE sales_supervisor.manager_user_id
        END
        AND sales_manager.is_deleted = 0
      LEFT JOIN programs program ON program.id = contract.program_id AND program.is_deleted = 0
      LEFT JOIN zones sales_zone ON sales_zone.id = contract.zone_id
      LEFT JOIN contract_types contract_type ON contract_type.id = contract.contract_type_id
      LEFT JOIN services main_subscription_service
        ON main_subscription_service.id = contract.main_subscription_service_id
        AND main_subscription_service.is_deleted = 0
      OUTER APPLY (
        SELECT
          COALESCE(SUM(CASE WHEN service.service_type = 'ADDITIONAL_SERVICE' THEN invoice_line.quantity * invoice_line.unit_price ELSE 0 END), 0) AS additional_services_before_discount,
          COALESCE(SUM(CASE WHEN service.service_type = 'ADDITIONAL_SERVICE' THEN invoice_line.discount_amount ELSE 0 END), 0) AS additional_services_discount_amount,
          COALESCE(SUM(CASE WHEN service.service_type = 'ADDITIONAL_SERVICE' THEN invoice_line.line_total ELSE 0 END), 0) AS additional_services_after_discount,
          COALESCE(SUM(CASE WHEN service.service_type = 'ADDITIONAL_SERVICE' THEN invoice_line.line_total ELSE 0 END), 0) AS additional_services_total,
          COALESCE(SUM(CASE WHEN service.code = 'ADDITIONAL_UNIT' THEN invoice_line.line_total ELSE 0 END), 0) AS additional_units_total,
          COALESCE(SUM(CASE WHEN service.code = 'ADDITIONAL_UNIT' THEN invoice_line.quantity ELSE 0 END), 0) AS additional_units_quantity,
          COALESCE(SUM(CASE WHEN service.code = 'REPLICATION_SERVICE' THEN invoice_line.line_total ELSE 0 END), 0) AS replication_service_total
        FROM invoices invoice
        INNER JOIN invoice_lines invoice_line
          ON invoice_line.invoice_id = invoice.id AND invoice_line.is_deleted = 0
        INNER JOIN services service ON service.id = invoice_line.service_id AND service.is_deleted = 0
        WHERE invoice.contract_id = contract.id AND invoice.is_deleted = 0
      ) extras
      OUTER APPLY (
        SELECT
          COALESCE(SUM(invoice_line.line_total), 0)
            - COALESCE(SUM(COALESCE(line_payment.paid_amount, 0)), 0) AS outstanding_balance
        FROM invoices invoice
        INNER JOIN statuses invoice_status
          ON invoice_status.id = invoice.status_id
          AND invoice_status.group_code = 'INVOICE'
          AND invoice_status.code IN ('ISSUED', 'PARTIAL', 'PAID', 'OVERDUE')
          AND invoice_status.is_deleted = 0
        INNER JOIN invoice_lines invoice_line
          ON invoice_line.invoice_id = invoice.id AND invoice_line.is_deleted = 0
        OUTER APPLY (
          SELECT COALESCE(SUM(collection_line.amount_paid), 0) AS paid_amount
          FROM collection_lines collection_line
          INNER JOIN collections collection_record
            ON collection_record.id = collection_line.collection_id
            AND collection_record.is_deleted = 0
          WHERE collection_line.invoice_line_id = invoice_line.id
            AND collection_line.is_deleted = 0
        ) line_payment
        WHERE invoice.contract_id = contract.id
          AND invoice.is_deleted = 0
          AND invoice.service_request_id IS NULL
          AND (
            invoice.notes LIKE N'فاتورة عقد%'
            OR invoice.notes LIKE N'Revised subscription invoice for contract %'
          )
      ) invoice_balance
      WHERE ${where}
      ORDER BY contract.contract_date DESC, contract.id DESC;

      SELECT
        COUNT(*) AS contract_count,
        COALESCE(SUM(contract.joining_fee_after_discount), 0) AS joining_fees_after_discount,
        COALESCE(SUM(contract.subscription_fee_before_discount), 0) AS subscriptions_before_discount,
        COALESCE(SUM(contract.subscription_fee_after_discount), 0) AS subscriptions_after_discount,
        COALESCE(SUM(contract.total_before_discount), 0) AS base_contracts_before_discount,
        COALESCE(SUM(contract.total_before_discount - contract.total_after_discount), 0) AS base_contracts_discount_amount,
        COALESCE(SUM(contract.total_after_discount), 0) AS base_contracts_after_discount,
        COALESCE(SUM(extras.additional_services_after_discount), 0) AS additional_services_after_discount,
        COALESCE(SUM(extras.additional_services_total), 0) AS additional_services_total,
        COALESCE(SUM(CASE WHEN legacy.id IS NULL THEN contract.total_after_discount + extras.additional_services_total END), 0) AS total_sales,
        COALESCE(SUM(contract.advance_payment), 0) AS total_advance_payments,
        COALESCE(SUM(invoice_balance.outstanding_balance), 0) AS total_remaining_contract_balance,
        COALESCE(AVG(CASE WHEN legacy.id IS NULL THEN contract.total_after_discount + extras.additional_services_total END), 0) AS average_sale,
        COUNT(DISTINCT contract.program_id) AS program_count
      FROM contracts contract
      LEFT JOIN dbo.legacy_sales_import legacy ON legacy.contract_id=contract.id
      OUTER APPLY (
        SELECT
          COALESCE(SUM(CASE WHEN service.service_type = 'ADDITIONAL_SERVICE' THEN invoice_line.line_total ELSE 0 END), 0) AS additional_services_after_discount,
          COALESCE(SUM(CASE WHEN service.service_type = 'ADDITIONAL_SERVICE' THEN invoice_line.line_total ELSE 0 END), 0) AS additional_services_total
        FROM invoices invoice
        INNER JOIN invoice_lines invoice_line
          ON invoice_line.invoice_id = invoice.id AND invoice_line.is_deleted = 0
        INNER JOIN services service ON service.id = invoice_line.service_id AND service.is_deleted = 0
        WHERE invoice.contract_id = contract.id AND invoice.is_deleted = 0
      ) extras
      OUTER APPLY (
        SELECT
          COALESCE(SUM(invoice_line.line_total), 0)
            - COALESCE(SUM(COALESCE(line_payment.paid_amount, 0)), 0) AS outstanding_balance
        FROM invoices invoice
        INNER JOIN statuses invoice_status
          ON invoice_status.id = invoice.status_id
          AND invoice_status.group_code = 'INVOICE'
          AND invoice_status.code IN ('ISSUED', 'PARTIAL', 'PAID', 'OVERDUE')
          AND invoice_status.is_deleted = 0
        INNER JOIN invoice_lines invoice_line
          ON invoice_line.invoice_id = invoice.id AND invoice_line.is_deleted = 0
        OUTER APPLY (
          SELECT COALESCE(SUM(collection_line.amount_paid), 0) AS paid_amount
          FROM collection_lines collection_line
          INNER JOIN collections collection_record
            ON collection_record.id = collection_line.collection_id
            AND collection_record.is_deleted = 0
          WHERE collection_line.invoice_line_id = invoice_line.id
            AND collection_line.is_deleted = 0
        ) line_payment
        WHERE invoice.contract_id = contract.id
          AND invoice.is_deleted = 0
          AND invoice.service_request_id IS NULL
          AND (
            invoice.notes LIKE N'فاتورة عقد%'
            OR invoice.notes LIKE N'Revised subscription invoice for contract %'
          )
      ) invoice_balance
      WHERE ${where};

      SELECT CAST(contract.contract_date AS date) AS sales_date, COUNT(*) AS contract_count,
        COALESCE(SUM(CASE WHEN legacy.id IS NULL THEN contract.total_after_discount + extras.additional_services_total END), 0) AS total_sales
      FROM contracts contract
      LEFT JOIN dbo.legacy_sales_import legacy ON legacy.contract_id=contract.id
      OUTER APPLY (
        SELECT
          COALESCE(SUM(CASE WHEN service.service_type = 'ADDITIONAL_SERVICE' THEN invoice_line.line_total ELSE 0 END), 0) AS additional_services_total
        FROM invoices invoice
        INNER JOIN invoice_lines invoice_line
          ON invoice_line.invoice_id = invoice.id AND invoice_line.is_deleted = 0
        INNER JOIN services service ON service.id = invoice_line.service_id AND service.is_deleted = 0
        WHERE invoice.contract_id = contract.id AND invoice.is_deleted = 0
      ) extras
      WHERE ${where}
      GROUP BY CAST(contract.contract_date AS date)
      ORDER BY sales_date ASC;

      SELECT
        COALESCE(program.id, 0) AS program_id,
        COALESCE(program.name_en, 'Unassigned') AS program_name,
        COALESCE(program.name_ar, N'غير محدد') AS program_name_ar,
        COUNT(*) AS contracts_sold,
        COALESCE(SUM(CASE WHEN legacy.id IS NULL THEN contract.total_after_discount + extras.additional_services_total END), 0) AS total_sales
      FROM contracts contract
      LEFT JOIN dbo.legacy_sales_import legacy ON legacy.contract_id=contract.id
      LEFT JOIN programs program ON program.id = contract.program_id AND program.is_deleted = 0
      OUTER APPLY (
        SELECT
          COALESCE(SUM(CASE WHEN service.service_type = 'ADDITIONAL_SERVICE' THEN invoice_line.line_total ELSE 0 END), 0) AS additional_services_total
        FROM invoices invoice
        INNER JOIN invoice_lines invoice_line
          ON invoice_line.invoice_id = invoice.id AND invoice_line.is_deleted = 0
        INNER JOIN services service ON service.id = invoice_line.service_id AND service.is_deleted = 0
        WHERE invoice.contract_id = contract.id AND invoice.is_deleted = 0
      ) extras
      WHERE ${where}
      GROUP BY program.id, program.name_en, program.name_ar
      ORDER BY contracts_sold DESC, total_sales DESC, program.name_en ASC;

      DROP TABLE #AccessibleUsers;
    `);
    return {
      rows: result.recordsets[0],
      summary: result.recordsets[1][0],
      timeline: result.recordsets[2],
      programBreakdown: result.recordsets[3],
    };
  }
  async getActionHistoryReport(filters = {}) {
    const pool = await db;
    const request = pool.request();
    const conditions = ['1 = 1'];

    if (filters.startDate) {
      conditions.push('history.created_at >= @startDate');
      request.input('startDate', sql.Date, filters.startDate);
    }

    if (filters.endDate) {
      conditions.push('history.created_at < DATEADD(DAY, 1, @endDate)');
      request.input('endDate', sql.Date, filters.endDate);
    }

    const userId = Number(filters.userId);
    if (Number.isInteger(userId) && userId > 0) {
      conditions.push('history.performed_by = @userId');
      request.input('userId', sql.Int, userId);
    }

    const contractId = Number(filters.contractId);
    if (Number.isInteger(contractId) && contractId > 0) {
      conditions.push('history.contract_id = @contractId');
      request.input('contractId', sql.Int, contractId);
    }

    const actionCode = String(filters.actionCode || '').trim();
    if (actionCode) {
      conditions.push('history.action_code = @actionCode');
      request.input('actionCode', sql.VarChar(80), actionCode);
    }

    const requestedLimit = Number.parseInt(String(filters.limit || ''), 10);
    const limit = Math.min(Math.max(Number.isInteger(requestedLimit) ? requestedLimit : 1000, 1), 1000);
    request.input('limit', sql.Int, limit);

    const where = conditions.join(' AND ');
    const result = await request.query(`
      SELECT TOP (@limit)
        history.id,
        history.contract_id,
        history.entity_type,
        history.entity_id,
        history.action_code,
        history.from_status,
        history.to_status,
        history.description,
        history.metadata,
        history.performed_by,
        history.created_at,
        performedBy.username AS performed_by_username,
        performedBy.name_en AS performed_by_name_en,
        performedBy.name_ar AS performed_by_name_ar,
        customer.name_en AS customer_name_en,
        customer.name_ar AS customer_name_ar,
        parent_customer.name_en AS parent_customer_name_en,
        parent_customer.name_ar AS parent_customer_name_ar
      FROM dbo.system_action_history history
      LEFT JOIN dbo.users performedBy ON performedBy.id = history.performed_by
      LEFT JOIN dbo.contracts contract ON contract.id = history.contract_id
      LEFT JOIN dbo.customers customer ON customer.id = contract.customer_id
      LEFT JOIN dbo.customers parent_customer ON parent_customer.id = customer.parent_customer_id AND parent_customer.is_deleted = 0
      WHERE ${where}
      ORDER BY history.created_at DESC, history.id DESC;

      SELECT
        COUNT(*) AS action_count,
        COUNT(DISTINCT history.performed_by) AS actor_count,
        COUNT(DISTINCT history.contract_id) AS contract_count
      FROM dbo.system_action_history history
      WHERE ${where};

      SELECT DISTINCT
        performedBy.id,
        performedBy.username,
        performedBy.name_en,
        performedBy.name_ar
      FROM dbo.system_action_history history
      INNER JOIN dbo.users performedBy ON performedBy.id = history.performed_by
      WHERE ${where}
      ORDER BY performedBy.name_ar, performedBy.name_en, performedBy.username;

      SELECT DISTINCT history.action_code
      FROM dbo.system_action_history history
      WHERE ${where}
      ORDER BY history.action_code;
    `);

    return {
      rows: result.recordsets[0],
      summary: result.recordsets[1][0] || { action_count: 0, actor_count: 0, contract_count: 0 },
      actors: result.recordsets[2],
      actionCodes: result.recordsets[3].map((row) => row.action_code),
      limit,
    };
  }

  async getTicketHistoryAuditReport(filters = {}) {
    const pool = await db; const request = pool.request(); const conditions = ['t.is_deleted=0'];
    if (filters.startDate) { conditions.push('h.created_at >= @startDate'); request.input('startDate', sql.Date, filters.startDate); }
    if (filters.endDate) { conditions.push('h.created_at < DATEADD(DAY,1,@endDate)'); request.input('endDate', sql.Date, filters.endDate); }
    if (filters.ticketNumber) { conditions.push('t.ticket_number LIKE @ticketNumber'); request.input('ticketNumber', sql.NVarChar(60), `%${String(filters.ticketNumber).trim()}%`); }
    if (filters.actorId && Number(filters.actorId) > 0) { conditions.push('h.performed_by=@actorId'); request.input('actorId', sql.Int, Number(filters.actorId)); }
    if (filters.actionCode) { conditions.push('h.action_code=@actionCode'); request.input('actionCode', sql.VarChar(50), String(filters.actionCode)); }
    if (filters.status) { conditions.push('t.status=@status'); request.input('status', sql.VarChar(25), String(filters.status)); }
    const where = conditions.join(' AND ');
    const pageSize = Math.min(Math.max(Number(filters.pageSize) || 10, 1), 200);
    const requestedPage = Math.max(Number(filters.page) || 1, 1);
    request.input('pageSize', sql.Int, pageSize);
    request.input('offset', sql.Int, (requestedPage - 1) * pageSize);
    const result = await request.query(`
      SELECT h.id,h.ticket_id,h.old_status,h.new_status,h.old_assigned_to,h.new_assigned_to,h.action_code,h.notes,h.created_at,
        t.ticket_number,t.ticket_type,t.priority,t.status current_status,t.subject,t.contract_id,
        cu.name_ar customer_name_ar,cu.name_en customer_name_en,
        actor.name_ar actor_name_ar,actor.name_en actor_name_en,actor.username actor_username,
        oldAssignee.name_ar old_assignee_name_ar,oldAssignee.name_en old_assignee_name_en,
        newAssignee.name_ar new_assignee_name_ar,newAssignee.name_en new_assignee_name_en
      FROM dbo.ticket_history h
      INNER JOIN dbo.customer_tickets t ON t.id=h.ticket_id
      INNER JOIN dbo.customers cu ON cu.id=t.customer_id
      LEFT JOIN dbo.users actor ON actor.id=h.performed_by
      LEFT JOIN dbo.users oldAssignee ON oldAssignee.id=h.old_assigned_to
      LEFT JOIN dbo.users newAssignee ON newAssignee.id=h.new_assigned_to
      WHERE ${where} ORDER BY h.created_at ASC,h.id ASC OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY;
      SELECT COUNT(*) action_count,COUNT(DISTINCT h.ticket_id) ticket_count,COUNT(DISTINCT h.performed_by) actor_count FROM dbo.ticket_history h INNER JOIN dbo.customer_tickets t ON t.id=h.ticket_id WHERE ${where};
      SELECT DISTINCT actor.id,actor.name_ar,actor.name_en,actor.username FROM dbo.ticket_history h INNER JOIN dbo.customer_tickets t ON t.id=h.ticket_id INNER JOIN dbo.users actor ON actor.id=h.performed_by WHERE ${where} ORDER BY actor.name_ar,actor.name_en,actor.username;
      SELECT DISTINCT h.action_code FROM dbo.ticket_history h INNER JOIN dbo.customer_tickets t ON t.id=h.ticket_id WHERE ${where} ORDER BY h.action_code;`);
    const summary = result.recordsets[1][0] || {};
    const totalCount = Number(summary.action_count || 0);
    const totalPages = totalCount ? Math.ceil(totalCount / pageSize) : 0;
    const page = totalPages ? Math.min(requestedPage, totalPages) : 1;
    return { rows: result.recordsets[0], summary, actors: result.recordsets[2], actionCodes: result.recordsets[3].map((row) => row.action_code), pagination: { page, pageSize, totalCount, totalPages } };
  }

  async getRejectedContractsReport(filters = {}) {
    const pool = await db;
    const request = pool.request();
    const conditions = [
      "contract.is_deleted = 0",
      "customer.is_deleted = 0",
      "contract.workflow_status = 'REJECTED'",
    ];

    const search = String(filters.search || '').trim();
    if (search) {
      conditions.push(`(
        CAST(contract.id AS VARCHAR(30)) LIKE @search OR
        customer.name_ar LIKE @search OR customer.name_en LIKE @search OR
        contract.rejection_reason LIKE @search
      )`);
      request.input('search', sql.NVarChar(250), `%${search}%`);
    }

    const zoneId = Number(filters.zoneId);
    if (Number.isInteger(zoneId) && zoneId > 0) {
      conditions.push('contract.zone_id = @zoneId');
      request.input('zoneId', sql.Int, zoneId);
    }

    const managerId = Number(filters.managerId);
    if (Number.isInteger(managerId) && managerId > 0) {
      conditions.push('contract.rejected_by = @managerId');
      request.input('managerId', sql.Int, managerId);
    }

    if (filters.startDate) {
      conditions.push('CAST(contract.rejected_at AS date) >= @startDate');
      request.input('startDate', sql.Date, filters.startDate);
    }
    if (filters.endDate) {
      conditions.push('CAST(contract.rejected_at AS date) <= @endDate');
      request.input('endDate', sql.Date, filters.endDate);
    }

    const where = conditions.join(' AND ');
    const result = await request.query(`
      SELECT
        contract.id AS contract_id,
        contract.contract_date,
        contract.rejected_at,
        contract.rejection_reason,
        contract.pending_notes,
        contract.notes AS contract_notes,
        contract.total_after_discount,
        customer.id AS customer_id,
        contract.id AS customer_code,
        customer.name_ar AS customer_name_ar,
        customer.name_en AS customer_name_en,
        parent_customer.name_ar AS parent_customer_name_ar,
        parent_customer.name_en AS parent_customer_name_en,
        customer.tax_number,
        customer.registration_number,
        phone.phone_number AS customer_phone,
        zone.id AS zone_id,
        zone.code AS zone_code,
        zone.name_ar AS zone_name_ar,
        zone.name_en AS zone_name_en,
        program.name_ar AS program_name_ar,
        program.name_en AS program_name_en,
        mainSubscriptionService.name_ar AS plan_name_ar,
        mainSubscriptionService.name_en AS plan_name_en,
        mainSubscriptionService.name_ar AS main_subscription_service_name_ar,
        mainSubscriptionService.name_en AS main_subscription_service_name_en,
        rejectedBy.id AS manager_id,
        rejectedBy.username AS manager_username,
        rejectedBy.name_ar AS manager_name_ar,
        rejectedBy.name_en AS manager_name_en,
        creator.username AS created_by_username,
        creator.name_ar AS created_by_name_ar,
        creator.name_en AS created_by_name_en
      FROM dbo.contracts contract
      INNER JOIN dbo.customers customer ON customer.id = contract.customer_id
      LEFT JOIN dbo.customers parent_customer ON parent_customer.id = customer.parent_customer_id AND parent_customer.is_deleted = 0
      LEFT JOIN dbo.zones zone ON zone.id = contract.zone_id AND zone.is_deleted = 0
      LEFT JOIN dbo.programs program ON program.id = contract.program_id AND program.is_deleted = 0
      LEFT JOIN dbo.services mainSubscriptionService
        ON mainSubscriptionService.id = contract.main_subscription_service_id
        AND mainSubscriptionService.is_deleted = 0
      LEFT JOIN dbo.users rejectedBy ON rejectedBy.id = contract.rejected_by AND rejectedBy.is_deleted = 0
      LEFT JOIN dbo.users creator ON creator.id = contract.created_by AND creator.is_deleted = 0
      OUTER APPLY (
        SELECT TOP 1 contactPhone.phone_number
        FROM dbo.customer_contacts customerContact
        INNER JOIN dbo.contacts contact ON contact.id = customerContact.contact_id AND contact.is_deleted = 0
        INNER JOIN dbo.contact_phones contactPhone ON contactPhone.contact_id = contact.id AND contactPhone.is_deleted = 0
        WHERE customerContact.customer_id = customer.id AND customerContact.is_deleted = 0
        ORDER BY contactPhone.is_primary DESC, contactPhone.id ASC
      ) phone
      WHERE ${where}
      ORDER BY contract.rejected_at DESC, contract.id DESC;

      SELECT
        COUNT(*) AS rejected_contract_count,
        COUNT(DISTINCT contract.customer_id) AS customer_count,
        ISNULL(SUM(contract.total_after_discount), 0) AS total_contract_value
      FROM dbo.contracts contract
      INNER JOIN dbo.customers customer ON customer.id = contract.customer_id
      WHERE ${where};
    `);

    return {
      rows: result.recordsets[0],
      summary: result.recordsets[1][0] || {
        rejected_contract_count: 0,
        customer_count: 0,
        total_contract_value: 0,
      },
    };
  }

  async getContractContactsReport(filters = {}) {
    const pool = await db;
    const request = pool.request();
    const conditions = [
      'contract.is_deleted = 0',
      'customer.is_deleted = 0',
      'customer_contact.is_deleted = 0',
      'contact.is_deleted = 0',
    ];

    const search = String(filters.search || '').trim();
    if (search) {
      conditions.push('CAST(contract.id AS VARCHAR(30)) = @contractIdSearch');
      request.input('contractIdSearch', sql.NVarChar(30), search);
    }

    const zoneId = Number(filters.zoneId);
    if (Number.isInteger(zoneId) && zoneId > 0) {
      conditions.push('contract.zone_id = @zoneId');
      request.input('zoneId', sql.Int, zoneId);
    }

    const contactType = String(filters.contactType || '').trim();
    if (contactType) {
      conditions.push('contact.contact_type = @contactType');
      request.input('contactType', sql.VarChar(50), contactType);
    }

    const workflowStatus = String(filters.workflowStatus || '').trim();
    if (workflowStatus) {
      conditions.push('contract.workflow_status = @workflowStatus');
      request.input('workflowStatus', sql.VarChar(40), workflowStatus);
    }

    const page = Math.max(Number.parseInt(filters.page, 10) || 1, 1);
    const pageSize = Math.min(Math.max(Number.parseInt(filters.pageSize, 10) || 50, 1), 100);
    request.input('offset', sql.Int, (page - 1) * pageSize);
    request.input('pageSize', sql.Int, pageSize);

    const result = await request.query(`
      SELECT
        COUNT(1) OVER() AS total_count,
        contract.id AS contract_id,
        contract.contract_date,
        contract.workflow_status,
        customer.id AS customer_id,
        contract.id AS customer_code,
        customer.name_ar AS customer_name_ar,
        customer.name_en AS customer_name_en,
        parent_customer.name_ar AS parent_customer_name_ar,
        parent_customer.name_en AS parent_customer_name_en,
        contact.id AS contact_id,
        contact.name_ar AS contact_name_ar,
        contact.name_en AS contact_name_en,
        contact.contact_type,
        contact.national_id AS contact_national_id,
        contact.email AS contact_email,
        phone_details.mobile_phone,
        phone_details.landline_phone,
        phone_details.whatsapp_phone,
        phone_details.phone_numbers,
        zone.id AS zone_id,
        zone.name_ar AS zone_name_ar,
        zone.name_en AS zone_name_en,
        zone.code AS zone_code
      FROM contracts contract
      INNER JOIN customers customer ON customer.id = contract.customer_id
      LEFT JOIN customers parent_customer ON parent_customer.id = customer.parent_customer_id AND parent_customer.is_deleted = 0
      INNER JOIN customer_contacts customer_contact ON customer_contact.customer_id = customer.id
      INNER JOIN contacts contact ON contact.id = customer_contact.contact_id
      LEFT JOIN zones zone ON zone.id = contract.zone_id AND zone.is_deleted = 0
      OUTER APPLY (
        SELECT
          STRING_AGG(CASE WHEN phone.phone_type IN (N'محمول', 'MOBILE', 'MOBILE_PHONE', 'PHONE') OR phone.phone_type IS NULL THEN phone.phone_number END, ' | ') AS mobile_phone,
          STRING_AGG(CASE WHEN phone.phone_type IN (N'هاتف أرضي', 'LANDLINE', 'LANDLINE_PHONE') THEN phone.phone_number END, ' | ') AS landline_phone,
          STRING_AGG(CASE WHEN phone.phone_type IN (N'واتساب', 'WHATSAPP', 'WHATS_APP') THEN phone.phone_number END, ' | ') AS whatsapp_phone,
          STRING_AGG(phone.phone_number, ' | ') AS phone_numbers
        FROM contact_phones phone
        WHERE phone.contact_id = contact.id AND phone.is_deleted = 0
      ) phone_details
      WHERE ${conditions.join(' AND ')}
      ORDER BY contract.contract_date DESC, contract.id DESC, contact.name_ar ASC, contact.id ASC
      OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY;

      SELECT DISTINCT
        zone.id,
        zone.name_ar,
        zone.name_en,
        zone.code
      FROM contracts contract
      INNER JOIN customers customer ON customer.id = contract.customer_id AND customer.is_deleted = 0
      INNER JOIN customer_contacts customer_contact ON customer_contact.customer_id = customer.id AND customer_contact.is_deleted = 0
      INNER JOIN contacts contact ON contact.id = customer_contact.contact_id AND contact.is_deleted = 0
      INNER JOIN zones zone ON zone.id = contract.zone_id AND zone.is_deleted = 0
      WHERE contract.is_deleted = 0
      ORDER BY zone.name_ar, zone.name_en, zone.code;

      SELECT DISTINCT contact.contact_type
      FROM contracts contract
      INNER JOIN customers customer ON customer.id = contract.customer_id AND customer.is_deleted = 0
      INNER JOIN customer_contacts customer_contact ON customer_contact.customer_id = customer.id AND customer_contact.is_deleted = 0
      INNER JOIN contacts contact ON contact.id = customer_contact.contact_id AND contact.is_deleted = 0
      WHERE contract.is_deleted = 0 AND contact.contact_type IS NOT NULL
      ORDER BY contact.contact_type;

      SELECT DISTINCT contract.workflow_status
      FROM contracts contract
      INNER JOIN customers customer ON customer.id = contract.customer_id AND customer.is_deleted = 0
      INNER JOIN customer_contacts customer_contact ON customer_contact.customer_id = customer.id AND customer_contact.is_deleted = 0
      INNER JOIN contacts contact ON contact.id = customer_contact.contact_id AND contact.is_deleted = 0
      WHERE contract.is_deleted = 0 AND contract.workflow_status IS NOT NULL
      ORDER BY contract.workflow_status;
    `);

    return {
      rows: result.recordsets[0],
      totalCount: Number(result.recordsets[0][0]?.total_count || 0),
      page,
      pageSize,
      filters: {
        zones: result.recordsets[1],
        contactTypes: result.recordsets[2].map((row) => row.contact_type),
        workflowStatuses: result.recordsets[3].map((row) => row.workflow_status),
      },
    };
  }

  async getMasterfileReport(filters = {}) {
    const pool = await db;
    const request = pool.request();
    const conditions = ['contract.is_deleted = 0', 'customer.is_deleted = 0'];

    const search = String(filters.search || '').trim();
    if (search) {
      conditions.push('CAST(contract.id AS VARCHAR(30)) = @contractIdSearch');
      request.input('contractIdSearch', sql.NVarChar(30), search);
    }

    if (false && search) {
      if (/^\d+$/.test(search)) {
        // Numeric values are exact lookups. Besides the contract/customer IDs,
        // this lets users find the row by the numeric contract details shown in
        // the Masterfile without making a short code (for example, "7") match
        // every phone number or national ID that merely contains that digit.
        conditions.push(`(
          CAST(contract.id AS VARCHAR(30)) = @exactNumericSearch OR
          CAST(customer.id AS VARCHAR(30)) = @exactNumericSearch OR
          CAST(contract.zone_id AS VARCHAR(30)) = @exactNumericSearch OR
          CAST(contract.program_id AS VARCHAR(30)) = @exactNumericSearch OR
          CAST(contract.main_subscription_service_id AS VARCHAR(30)) = @exactNumericSearch OR
          CAST(contract.status_id AS VARCHAR(30)) = @exactNumericSearch OR
          CONVERT(NVARCHAR(250), customer.tax_number) = @exactNumericSearch OR
          CONVERT(NVARCHAR(250), customer.tax_exemption_national_id) = @exactNumericSearch OR
          CONVERT(NVARCHAR(250), customer.registration_number) = @exactNumericSearch OR
          CONVERT(NVARCHAR(250), customer.license_number) = @exactNumericSearch OR
          CONVERT(NVARCHAR(250), contact_phone.phone_number) = @exactNumericSearch OR
          CONVERT(NVARCHAR(250), primary_contact.national_id) = @exactNumericSearch OR
          CONVERT(NVARCHAR(250), contract.gln_code) = @exactNumericSearch OR
          CONVERT(NVARCHAR(250), contract.building_number) = @exactNumericSearch
        )`);
        request.input('exactNumericSearch', sql.NVarChar(250), search);
      } else {
        conditions.push(`(
          customer.name_ar LIKE @search OR customer.name_en LIKE @search OR
          customer_type.name_ar LIKE @search OR customer_type.name_en LIKE @search OR
          customer.structure LIKE @search OR
          CONVERT(NVARCHAR(250), customer.tax_number) LIKE @search OR
          CONVERT(NVARCHAR(250), customer.tax_exemption_national_id) LIKE @search OR
          CONVERT(NVARCHAR(250), customer.registration_number) LIKE @search OR
          CONVERT(NVARCHAR(250), contact_phone.phone_number) LIKE @search OR
          CONVERT(NVARCHAR(250), customer.license_number) LIKE @search OR
          CONVERT(NVARCHAR(250), primary_contact.national_id) LIKE @search OR
          primary_contact.name_ar LIKE @search OR primary_contact.name_en LIKE @search OR
          primary_contact.email LIKE @search OR CONVERT(NVARCHAR(250), contract.gln_code) LIKE @search OR
          contract.street LIKE @search OR CONVERT(NVARCHAR(250), contract.building_number) LIKE @search OR
          contract.google_maps_url LIKE @search OR
          CONVERT(VARCHAR(10), contract.contract_date, 23) LIKE @search OR
          CONVERT(NVARCHAR(250), contract.latitude) LIKE @search OR
          CONVERT(NVARCHAR(250), contract.longitude) LIKE @search OR
          contract.activation_code LIKE @search OR contract.notes LIKE @search OR
          contract.under_checking_notes LIKE @search OR contract.pending_notes LIKE @search OR
          contract.under_installation_notes LIKE @search OR contract.installed_notes LIKE @search OR
          contract.activated_notes LIKE @search OR zone.code LIKE @search OR
          zone.name_ar LIKE @search OR zone.name_en LIKE @search OR
          governorate.name_ar LIKE @search OR governorate.name_en LIKE @search OR
          district.name_ar LIKE @search OR district.name_en LIKE @search OR
          shiyakha.name_ar LIKE @search OR shiyakha.name_en LIKE @search OR
          program.name_ar LIKE @search OR program.name_en LIKE @search OR
          main_subscription_service.name_ar LIKE @search OR main_subscription_service.name_en LIKE @search OR
          status.name_ar LIKE @search OR status.name_en LIKE @search OR
          contract.workflow_status LIKE @search OR
          representative.username LIKE @search OR representative.name_ar LIKE @search OR representative.name_en LIKE @search OR
          creator.username LIKE @search OR creator.name_ar LIKE @search OR creator.name_en LIKE @search OR
          checker.username LIKE @search OR checker.name_ar LIKE @search OR checker.name_en LIKE @search OR
          approver.username LIKE @search OR approver.name_ar LIKE @search OR approver.name_en LIKE @search OR
          rejector.username LIKE @search OR rejector.name_ar LIKE @search OR rejector.name_en LIKE @search OR
          technician.username LIKE @search OR technician.name_ar LIKE @search OR technician.name_en LIKE @search OR
          installer.username LIKE @search OR installer.name_ar LIKE @search OR installer.name_en LIKE @search OR
          activator.username LIKE @search OR activator.name_ar LIKE @search OR activator.name_en LIKE @search
        )`);
        request.input('exactCustomerCode', sql.NVarChar(50), search);
        request.input('search', sql.NVarChar(250), `%${search}%`);
      }
    }

    const zoneId = Number(filters.zoneId);
    if (Number.isInteger(zoneId) && zoneId > 0) {
      conditions.push('contract.zone_id = @zoneId');
      request.input('zoneId', sql.Int, zoneId);
    }

    const programId = Number(filters.programId);
    if (Number.isInteger(programId) && programId > 0) {
      conditions.push('contract.program_id = @programId');
      request.input('programId', sql.Int, programId);
    }

    const workflowStatus = String(filters.workflowStatus || '').trim();
    if (workflowStatus) {
      conditions.push('contract.workflow_status = @workflowStatus');
      request.input('workflowStatus', sql.VarChar(40), workflowStatus);
    }

    if (filters.startDate) {
      conditions.push('CAST(contract.contract_date AS date) >= @startDate');
      request.input('startDate', sql.Date, filters.startDate);
    }
    if (filters.endDate) {
      conditions.push('CAST(contract.contract_date AS date) <= @endDate');
      request.input('endDate', sql.Date, filters.endDate);
    }

    const page = Math.max(Number.parseInt(filters.page, 10) || 1, 1);
    const pageSize = Math.min(Math.max(Number.parseInt(filters.pageSize, 10) || 50, 1), 100);
    request.input('offset', sql.Int, (page - 1) * pageSize);
    request.input('pageSize', sql.Int, pageSize);

    const result = await request.query(`
      SELECT
        COUNT(1) OVER() AS total_count,
        contract.id AS contract_id,
        contract.contract_date,
        contract.zone_id,
        contract.program_id,
        contract.main_subscription_service_id,
        contract.subscription_price,
        contract.workflow_status,
        contract.status_id,
        status.name_ar AS status_name_ar,
        status.name_en AS status_name_en,
        contract.checked_at,
        contract.approved_at,
        contract.rejected_at,
        contract.rejection_reason,
        contract.assigned_technician_id,
        contract.implemented_at,
        contract.activated_at,
        contract.activation_code,
        contract.installation_date,
        contract.next_subscription_due_date,
        contract.street,
        contract.building_number,
        contract.gln_code,
        contract.google_maps_url,
        contract.latitude,
        contract.longitude,
        contract.notes,
        contract.under_checking_notes,
        contract.pending_notes,
        contract.under_installation_notes,
        contract.installed_notes,
        contract.activated_notes,
        contract.rep_assistant_id,
        representative.username AS representative_username,
        representative.name_ar AS representative_name_ar,
        representative.name_en AS representative_name_en,
        creator.username AS created_by_username,
        creator.name_ar AS created_by_name_ar,
        creator.name_en AS created_by_name_en,
        sales_supervisor.name_ar AS sales_supervisor_name_ar,
        sales_supervisor.name_en AS sales_supervisor_name_en,
        sales_manager.name_ar AS sales_manager_name_ar,
        sales_manager.name_en AS sales_manager_name_en,
        checker.username AS checked_by_username,
        checker.name_ar AS checked_by_name_ar,
        checker.name_en AS checked_by_name_en,
        approver.username AS approved_by_username,
        approver.name_ar AS approved_by_name_ar,
        approver.name_en AS approved_by_name_en,
        rejector.username AS rejected_by_username,
        rejector.name_ar AS rejected_by_name_ar,
        rejector.name_en AS rejected_by_name_en,
        technician.username AS technician_username,
        technician.name_ar AS technician_name_ar,
        technician.name_en AS technician_name_en,
        installer.username AS implemented_by_username,
        installer.name_ar AS implemented_by_name_ar,
        installer.name_en AS implemented_by_name_en,
        activator.username AS activated_by_username,
        activator.name_ar AS activated_by_name_ar,
        activator.name_en AS activated_by_name_en,
        customer.name_ar AS customer_name_ar,
        customer.customer_type_id,
        customer_type.name_ar AS customer_type_name_ar,
        customer_type.name_en AS customer_type_name_en,
        customer.structure AS customer_structure,
        parent_customer.name_ar AS parent_customer_name_ar,
        parent_customer.name_en AS parent_customer_name_en,
        customer.tax_registration_type,
        customer.tax_number,
        customer.tax_exemption_national_id,
        customer.tax_exemption_comment,
        customer.registration_number,
        customer.license_number,
        contact_phone.phone_number AS customer_phone,
        primary_contact.name_en AS contact_name_en,
        primary_contact.name_ar AS contact_name_ar,
        primary_contact.contact_type,
        primary_contact.national_id AS contact_national_id,
        primary_contact.email AS contact_email,
        zone.name_ar AS zone_name_ar,
        zone.code AS zone_code,
        governorate.id AS governorate_id,
        governorate.name_ar AS governorate_name_ar,
        governorate.name_en AS governorate_name_en,
        district.id AS district_id,
        district.name_ar AS district_name_ar,
        district.name_en AS district_name_en,
        shiyakha.id AS shiyakha_id,
        shiyakha.name_ar AS shiyakha_name_ar,
        shiyakha.name_en AS shiyakha_name_en,
        program.name_ar AS program_name_ar,
        program.name_en AS program_name_en,
        main_subscription_service.name_ar AS plan_name_ar,
        main_subscription_service.name_en AS plan_name_en,
        main_subscription_service.name_ar AS main_subscription_service_name_ar,
        main_subscription_service.name_en AS main_subscription_service_name_en,
        additional_services.additional_services_quantity,
        additional_services.additional_services_total,
        additional_services.additional_units_quantity,
        additional_services.additional_units_total,
        additional_services.replication_service_quantity,
        additional_services.replication_service_total
      FROM contracts contract
      INNER JOIN customers customer ON customer.id = contract.customer_id
      LEFT JOIN customers parent_customer ON parent_customer.id = customer.parent_customer_id AND parent_customer.is_deleted = 0
      LEFT JOIN zones zone ON zone.id = contract.zone_id AND zone.is_deleted = 0
      LEFT JOIN programs program ON program.id = contract.program_id AND program.is_deleted = 0
      LEFT JOIN services main_subscription_service
        ON main_subscription_service.id = contract.main_subscription_service_id
        AND main_subscription_service.is_deleted = 0
      LEFT JOIN statuses status ON status.id = contract.status_id
      LEFT JOIN customer_types customer_type ON customer_type.id = customer.customer_type_id
      LEFT JOIN geographic_divisions governorate ON governorate.id = contract.geographic_governorate_id
      LEFT JOIN geographic_divisions district ON district.id = contract.geographic_district_id
      LEFT JOIN geographic_divisions shiyakha ON shiyakha.id = contract.geographic_shiyakha_id
      LEFT JOIN users representative ON representative.id = contract.rep_assistant_id AND representative.is_deleted = 0
      LEFT JOIN users creator ON creator.id = contract.created_by AND creator.is_deleted = 0
      LEFT JOIN users sales_supervisor
        ON sales_supervisor.id = creator.manager_user_id
        AND sales_supervisor.is_deleted = 0
        AND NOT EXISTS (
          SELECT 1
          FROM user_roles creator_role
          INNER JOIN roles creator_role_definition
            ON creator_role_definition.id = creator_role.role_id
            AND creator_role_definition.is_deleted = 0
          WHERE creator_role.user_id = creator.id
            AND creator_role.is_deleted = 0
            AND creator_role_definition.code IN (
              'TECHNICAL_SUPPORT_SUPERVISOR',
              'TECHNICAL_SUPPORT_MANAGER',
              'OPERATIONAL_MANAGER',
              'FINANCE_MANAGER',
              'SYSTEM_ADMIN'
            )
        )
      LEFT JOIN users sales_manager
        ON sales_manager.id = CASE
          -- A supervisor is already the responsible person's supervisor, so
          -- show their direct technical-support manager in the manager column.
          WHEN EXISTS (
            SELECT 1
            FROM user_roles creator_role
            INNER JOIN roles creator_role_definition
              ON creator_role_definition.id = creator_role.role_id
              AND creator_role_definition.is_deleted = 0
            WHERE creator_role.user_id = creator.id
              AND creator_role.is_deleted = 0
              AND creator_role_definition.code = 'TECHNICAL_SUPPORT_SUPERVISOR'
          ) THEN creator.manager_user_id
          -- A manager has no higher sales-management value to display.
          WHEN EXISTS (
            SELECT 1
            FROM user_roles creator_role
            INNER JOIN roles creator_role_definition
              ON creator_role_definition.id = creator_role.role_id
              AND creator_role_definition.is_deleted = 0
            WHERE creator_role.user_id = creator.id
              AND creator_role.is_deleted = 0
              AND creator_role_definition.code IN (
                'TECHNICAL_SUPPORT_MANAGER',
                'OPERATIONAL_MANAGER',
                'FINANCE_MANAGER',
                'SYSTEM_ADMIN'
              )
          ) THEN NULL
          ELSE sales_supervisor.manager_user_id
        END
        AND sales_manager.is_deleted = 0
      LEFT JOIN users checker ON checker.id = contract.checked_by AND checker.is_deleted = 0
      LEFT JOIN users approver ON approver.id = contract.approved_by AND approver.is_deleted = 0
      LEFT JOIN users rejector ON rejector.id = contract.rejected_by AND rejector.is_deleted = 0
      LEFT JOIN users technician ON technician.id = contract.assigned_technician_id AND technician.is_deleted = 0
      LEFT JOIN users installer ON installer.id = contract.implemented_by AND installer.is_deleted = 0
      LEFT JOIN users activator ON activator.id = contract.activated_by AND activator.is_deleted = 0
      OUTER APPLY (
        SELECT TOP 1 phone.phone_number
        FROM customer_contacts customer_contact
        INNER JOIN contacts contact ON contact.id = customer_contact.contact_id AND contact.is_deleted = 0
        INNER JOIN contact_phones phone ON phone.contact_id = contact.id AND phone.is_deleted = 0
        WHERE customer_contact.customer_id = customer.id AND customer_contact.is_deleted = 0
        ORDER BY phone.is_primary DESC, phone.id ASC
      ) AS contact_phone
      OUTER APPLY (
        SELECT TOP 1 contact.name_en, contact.name_ar, contact.contact_type, contact.national_id, contact.email
        FROM customer_contacts customer_contact
        INNER JOIN contacts contact ON contact.id = customer_contact.contact_id AND contact.is_deleted = 0
        WHERE customer_contact.customer_id = customer.id AND customer_contact.is_deleted = 0
        ORDER BY customer_contact.id ASC
      ) AS primary_contact
      OUTER APPLY (
        SELECT
          COALESCE(SUM(invoice_line.quantity), 0) AS additional_services_quantity,
          COALESCE(SUM(invoice_line.line_total), 0) AS additional_services_total,
          COALESCE(SUM(CASE WHEN service.code = 'ADDITIONAL_UNIT' THEN invoice_line.quantity ELSE 0 END), 0) AS additional_units_quantity,
          COALESCE(SUM(CASE WHEN service.code = 'ADDITIONAL_UNIT' THEN invoice_line.line_total ELSE 0 END), 0) AS additional_units_total,
          COALESCE(SUM(CASE WHEN service.code = 'REPLICATION_SERVICE' THEN invoice_line.quantity ELSE 0 END), 0) AS replication_service_quantity,
          COALESCE(SUM(CASE WHEN service.code = 'REPLICATION_SERVICE' THEN invoice_line.line_total ELSE 0 END), 0) AS replication_service_total
        FROM invoices AS invoice
        INNER JOIN invoice_lines AS invoice_line
          ON invoice_line.invoice_id = invoice.id
          AND invoice_line.is_deleted = 0
        INNER JOIN services AS service
          ON service.id = invoice_line.service_id
          AND service.is_deleted = 0
        WHERE invoice.contract_id = contract.id
          AND invoice.is_deleted = 0
          AND service.service_type = 'ADDITIONAL_SERVICE'
      ) AS additional_services
      WHERE ${conditions.join(' AND ')}
      ORDER BY contract.contract_date DESC, contract.id DESC
      OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY;
    `);

    return {
      rows: result.recordset,
      totalCount: Number(result.recordset[0]?.total_count || 0),
      page,
      pageSize,
    };
  }

  async getFieldVisitsReport(filters = {}) {
    const pool = await db;
    const request = pool.request();
    const conditions = ['visit.status <> \'CANCELLED\''];
    // A visit may be scheduled for another date but started today. Reports should
    // follow the latest actual activity before falling back to its schedule.
    const reportDate = 'CAST(COALESCE(visit.completed_at, visit.arrived_at, visit.started_at, visit.scheduled_at, visit.created_at) AS date)';
    if (filters.startDate) { request.input('startDate', sql.Date, filters.startDate); conditions.push(`${reportDate} >= @startDate`); }
    if (filters.endDate) { request.input('endDate', sql.Date, filters.endDate); conditions.push(`${reportDate} <= @endDate`); }
    if (filters.visitType) { request.input('visitType', sql.VarChar(30), filters.visitType); conditions.push('visit.visit_type = @visitType'); }
    if (filters.status) { request.input('status', sql.VarChar(20), filters.status); conditions.push('visit.status = @status'); }
    if (filters.assignedUserId) { request.input('assignedUserId', sql.Int, Number(filters.assignedUserId)); conditions.push('visit.assigned_user_id = @assignedUserId'); }
    if (filters.contractId) { request.input('contractId', sql.Int, Number(filters.contractId)); conditions.push('visit.contract_id = @contractId'); }
    const result = await request.query(`
      SELECT visit.id AS visit_id, visit.visit_type, visit.status, visit.contract_id,
        customer.name_ar AS customer_name_ar, customer.name_en AS customer_name_en,
        assignee.name_ar AS assigned_name_ar, assignee.name_en AS assigned_name_en, assignee.username AS assigned_username,
        visit.scheduled_at, visit.started_at, visit.arrived_at, visit.completed_at,
        CONVERT(VARCHAR(8), visit.started_at, 108) AS started_time,
        CONVERT(VARCHAR(8), visit.arrived_at, 108) AS arrived_time,
        CONVERT(VARCHAR(8), visit.completed_at, 108) AS completed_time,
        visit.purpose, visit.outcome_notes,
        visit.destination_latitude, visit.destination_longitude, visit.google_maps_url,
        started.latitude AS start_latitude, started.longitude AS start_longitude, started.accuracy_meters AS start_accuracy_meters, started.captured_at AS start_captured_at,
        arrived.latitude AS arrival_latitude, arrived.longitude AS arrival_longitude, arrived.accuracy_meters AS arrival_accuracy_meters, arrived.captured_at AS arrival_captured_at,
        completed.latitude AS completion_latitude, completed.longitude AS completion_longitude, completed.accuracy_meters AS completion_accuracy_meters, completed.captured_at AS completion_captured_at,
        CASE WHEN visit.destination_location IS NOT NULL AND arrived.location IS NOT NULL THEN visit.destination_location.STDistance(arrived.location) END AS arrival_distance_meters,
        CASE WHEN visit.destination_location IS NOT NULL AND completed.location IS NOT NULL THEN visit.destination_location.STDistance(completed.location) END AS completion_distance_meters
      FROM dbo.field_visits visit
      INNER JOIN dbo.customers customer ON customer.id=visit.customer_id
      INNER JOIN dbo.users assignee ON assignee.id=visit.assigned_user_id
      OUTER APPLY(SELECT TOP 1 event.latitude,event.longitude,event.location,event.accuracy_meters,event.captured_at FROM dbo.field_location_sessions session INNER JOIN dbo.field_location_events event ON event.session_id=session.id WHERE session.visit_id=visit.id AND event.source='START' ORDER BY event.captured_at,event.id) started
      OUTER APPLY(SELECT TOP 1 event.latitude,event.longitude,event.location,event.accuracy_meters,event.captured_at FROM dbo.field_location_sessions session INNER JOIN dbo.field_location_events event ON event.session_id=session.id WHERE session.visit_id=visit.id AND event.source='ARRIVAL' ORDER BY event.captured_at,event.id) arrived
      OUTER APPLY(SELECT TOP 1 event.latitude,event.longitude,event.location,event.accuracy_meters,event.captured_at FROM dbo.field_location_sessions session INNER JOIN dbo.field_location_events event ON event.session_id=session.id WHERE session.visit_id=visit.id AND event.source='COMPLETION' ORDER BY event.captured_at,event.id) completed
      WHERE ${conditions.join(' AND ')}
      ORDER BY COALESCE(visit.scheduled_at,visit.created_at) DESC,visit.id DESC;
      SELECT COUNT(*) AS visit_count,
        SUM(CASE WHEN visit.status='COMPLETED' THEN 1 ELSE 0 END) AS completed_count,
        SUM(CASE WHEN visit.status='ARRIVED' THEN 1 ELSE 0 END) AS arrived_count,
        SUM(CASE WHEN visit.status='ACTIVE' THEN 1 ELSE 0 END) AS active_count,
        SUM(CASE WHEN visit.status='SCHEDULED' THEN 1 ELSE 0 END) AS scheduled_count
      FROM dbo.field_visits visit WHERE ${conditions.join(' AND ')};
    `);
    return { rows: result.recordsets[0], summary: result.recordsets[1][0] };
  }

}

export default new ReportRepository();
