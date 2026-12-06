import db, { sql } from '../../config/db.js';

// This report returns recorded events only; older edits without audit events
// cannot be reconstructed.
export async function contractChangeHistory(req, res, next) {
  try {
    const request = db.request();
    const conditions = ['h.contract_id IS NOT NULL'];
    const id = Number(req.query.contractId);
    if (Number.isInteger(id) && id > 0) {
      request.input('contractId', sql.Int, id);
      conditions.push('h.contract_id=@contractId');
    }
    if (req.query.startDate) { request.input('startDate', sql.Date, req.query.startDate); conditions.push('h.created_at>=@startDate'); }
    if (req.query.endDate) { request.input('endDate', sql.Date, req.query.endDate); conditions.push('h.created_at<DATEADD(DAY,1,@endDate)'); }
    if (req.query.actionCode) { request.input('actionCode', sql.VarChar(80), String(req.query.actionCode).slice(0,80)); conditions.push('h.action_code=@actionCode'); }
    const page = Math.min(Math.max(Number.parseInt(req.query.page,10)||1,1),1000000);
    const size = 10;
    request.input('offset', sql.Int, (page-1)*size).input('pageSize', sql.Int, size);
    const where=conditions.join(' AND ');
    const result=await request.query(`
      SELECT h.id,h.contract_id,h.action_code,h.description,h.metadata,h.created_at,changeRow.change_index,
        COALESCE(NULLIF(u.name_ar,N''),NULLIF(u.name_en,N''),u.username) actor_name,
        COALESCE(c.legacy_customer_code,CONVERT(NVARCHAR(50),c.id)) customer_code,
        cu.name_ar customer_name
      FROM dbo.system_action_history h
      LEFT JOIN dbo.contracts c ON c.id=h.contract_id
      LEFT JOIN dbo.customers cu ON cu.id=c.customer_id
      LEFT JOIN dbo.users u ON u.id=h.performed_by
      OUTER APPLY (SELECT TRY_CONVERT(INT,j.[key]) AS change_index FROM OPENJSON(CASE WHEN ISJSON(h.metadata)=1 THEN h.metadata ELSE N'{}' END,'$.changes') j WHERE TRY_CONVERT(INT,j.[key]) IS NOT NULL) changeRow
      WHERE ${where}
      ORDER BY h.created_at DESC,h.id DESC,changeRow.change_index ASC OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY;
      SELECT COUNT_BIG(*) total FROM dbo.system_action_history h
      OUTER APPLY (SELECT TRY_CONVERT(INT,j.[key]) AS change_index FROM OPENJSON(CASE WHEN ISJSON(h.metadata)=1 THEN h.metadata ELSE N'{}' END,'$.changes') j WHERE TRY_CONVERT(INT,j.[key]) IS NOT NULL) changeRow
      WHERE ${where};
    `);
    const rows=result.recordsets[0].map(({metadata,...row})=>{
      let parsed={}; try { parsed=JSON.parse(metadata || '{}') || {}; } catch { /* legacy event */ }
      // Do not return arbitrary legacy metadata, which can contain personal data.
      const change = Array.isArray(parsed.changes) && row.change_index != null ? parsed.changes[row.change_index] : null;
      return {...row,changes:change ? [change] : [],reason:parsed.reason || null,
        invoiceId:parsed.invoiceId || null,originalReceipts:parsed.originalReceipts || [],replacementReceipts:parsed.replacementReceipts || []};
    });
    res.json({data:{rows,total:Number(result.recordsets[1][0].total),page,pageSize:size}});
  } catch(error) { next(error); }
}
