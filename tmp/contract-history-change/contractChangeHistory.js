import db, { sql } from '../../config/db.js';

// This report returns recorded events only; older edits without audit events
// cannot be reconstructed.
export async function contractChangeHistory(req, res, next) {
  try {
    // Build a parameterized WHERE clause from the optional report filters.
    const request = db.request();
    const conditions = ['h.contract_id IS NOT NULL'];

    // This optional scope includes customer edits and only the three plan fields.
    // Without it, callers can continue to request other audit events.
    if (req.query.scope === 'customer-and-plan') {
      conditions.push(`(
        h.action_code = 'WORKFLOW_CUSTOMER_EDITED'
        OR (
          h.action_code = 'PENDING_CONTRACT_BILLING_EDITED'
          AND JSON_VALUE(changeRow.change_json, '$.field') IN (
            'programId', 'contractTypeId', 'mainSubscriptionServiceId'
          )
        )
      )`);
    }

    const id = Number(req.query.contractId);
    if (Number.isInteger(id) && id > 0) {
      request.input('contractId', sql.Int, id);
      conditions.push('h.contract_id = @contractId');
    }

    if (req.query.startDate) {
      request.input('startDate', sql.Date, req.query.startDate);
      conditions.push('h.created_at >= @startDate');
    }
    if (req.query.endDate) {
      // Use the next midnight as an exclusive bound to include the entire end date.
      request.input('endDate', sql.Date, req.query.endDate);
      conditions.push('h.created_at < DATEADD(DAY, 1, @endDate)');
    }
    if (req.query.actionCode) {
      request.input('actionCode', sql.VarChar(80), String(req.query.actionCode).slice(0, 80));
      conditions.push('h.action_code = @actionCode');
    }

    // Pagination applies to individual field changes, not whole audit events.
    const page = Math.min(Math.max(Number.parseInt(req.query.page, 10) || 1, 1), 1000000);
    const size = 10;
    request.input('offset', sql.Int, (page - 1) * size).input('pageSize', sql.Int, size);
    const where = conditions.join(' AND ');

    // OPENJSON expands each event's changes into separate rows. OUTER APPLY also
    // retains older events that have no structured changes. The catalog joins
    // resolve recorded IDs using current names; missing IDs remain unchanged.
    // The second query uses the same filters to count rows for pagination.
    const result = await request.query(`
      SELECT h.id,h.contract_id,h.action_code,h.description,h.metadata,h.created_at,changeRow.change_index,
        COALESCE(NULLIF(u.name_ar,N''),NULLIF(u.name_en,N''),u.username) actor_name,
        COALESCE(c.legacy_customer_code,CONVERT(NVARCHAR(50),c.id)) customer_code,
        cu.name_ar customer_name,
        COALESCE(NULLIF(oldProgram.name_ar,N''),oldProgram.name_en,NULLIF(oldType.name_ar,N''),oldType.name_en,NULLIF(oldService.name_ar,N''),oldService.name_en) before_name,
        COALESCE(NULLIF(newProgram.name_ar,N''),newProgram.name_en,NULLIF(newType.name_ar,N''),newType.name_en,NULLIF(newService.name_ar,N''),newService.name_en) after_name
      FROM dbo.system_action_history h
      LEFT JOIN dbo.contracts c ON c.id=h.contract_id
      LEFT JOIN dbo.customers cu ON cu.id=c.customer_id
      LEFT JOIN dbo.users u ON u.id=h.performed_by
      OUTER APPLY (
        SELECT TRY_CONVERT(INT, j.[key]) AS change_index,
          CASE WHEN ISJSON(j.value) = 1 THEN j.value ELSE N'{}' END AS change_json
        FROM OPENJSON(CASE WHEN ISJSON(h.metadata) = 1 THEN h.metadata ELSE N'{}' END, '$.changes') j
        WHERE TRY_CONVERT(INT, j.[key]) IS NOT NULL
      ) changeRow
      LEFT JOIN dbo.programs oldProgram ON JSON_VALUE(changeRow.change_json,'$.field')='programId' AND oldProgram.id=TRY_CONVERT(INT,JSON_VALUE(changeRow.change_json,'$.before'))
      LEFT JOIN dbo.programs newProgram ON JSON_VALUE(changeRow.change_json,'$.field')='programId' AND newProgram.id=TRY_CONVERT(INT,JSON_VALUE(changeRow.change_json,'$.after'))
      LEFT JOIN dbo.contract_types oldType ON JSON_VALUE(changeRow.change_json,'$.field')='contractTypeId' AND oldType.id=TRY_CONVERT(INT,JSON_VALUE(changeRow.change_json,'$.before'))
      LEFT JOIN dbo.contract_types newType ON JSON_VALUE(changeRow.change_json,'$.field')='contractTypeId' AND newType.id=TRY_CONVERT(INT,JSON_VALUE(changeRow.change_json,'$.after'))
      LEFT JOIN dbo.services oldService ON JSON_VALUE(changeRow.change_json,'$.field')='mainSubscriptionServiceId' AND oldService.id=TRY_CONVERT(INT,JSON_VALUE(changeRow.change_json,'$.before'))
      LEFT JOIN dbo.services newService ON JSON_VALUE(changeRow.change_json,'$.field')='mainSubscriptionServiceId' AND newService.id=TRY_CONVERT(INT,JSON_VALUE(changeRow.change_json,'$.after'))
      WHERE ${where}
      ORDER BY h.created_at DESC, h.id DESC, changeRow.change_index ASC
      OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY;
      SELECT COUNT_BIG(*) total FROM dbo.system_action_history h
      OUTER APPLY (
        SELECT TRY_CONVERT(INT, j.[key]) AS change_index,
          CASE WHEN ISJSON(j.value) = 1 THEN j.value ELSE N'{}' END AS change_json
        FROM OPENJSON(CASE WHEN ISJSON(h.metadata) = 1 THEN h.metadata ELSE N'{}' END, '$.changes') j
        WHERE TRY_CONVERT(INT, j.[key]) IS NOT NULL
      ) changeRow
      WHERE ${where};
    `);
    const rows = result.recordsets[0].map(({ metadata, before_name, after_name, ...row }) => {
      let parsed = {};
      try {
        parsed = JSON.parse(metadata || '{}') || {};
      } catch {
        // Legacy events may contain missing or invalid JSON metadata.
      }

      // Return only the relevant change and approved metadata fields, rather
      // than the entire legacy metadata object, which may contain personal data.
      const change =
        Array.isArray(parsed.changes) && row.change_index != null
          ? parsed.changes[row.change_index]
          : null;

      return {
        ...row,
        changes: change
          ? [{ ...change, before: before_name || change.before, after: after_name || change.after }]
          : [],
        reason: parsed.reason || null,
        invoiceId: parsed.invoiceId || null,
        originalReceipts: parsed.originalReceipts || [],
        replacementReceipts: parsed.replacementReceipts || [],
      };
    });

    res.json({ data: { rows, total: Number(result.recordsets[1][0].total), page, pageSize: size } });
  } catch (error) {
    // Let the shared Express error handler produce the response.
    next(error);
  }
}
