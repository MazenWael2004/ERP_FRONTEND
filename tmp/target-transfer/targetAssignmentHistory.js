import db from '../../config/db.js';

export async function targetAssignmentHistory(req, res, next) {
  try {
    const result = await db.request().query(`
      SELECT h.id,h.created_at,h.contract_id,h.action_code,
        COALESCE(c.legacy_customer_code,CONVERT(NVARCHAR(50),c.id)) AS customer_code,
        cu.name_ar AS customer_name,z.name_ar AS zone_name,
        ids.previous_id,ids.new_id,JSON_VALUE(meta.data,'$.transferId') AS transfer_id,
        COALESCE(NULLIF(previousUser.name_ar,''),NULLIF(previousUser.name_en,''),previousUser.username) AS previous_name,
        COALESCE(NULLIF(newUser.name_ar,''),NULLIF(newUser.name_en,''),newUser.username) AS new_name,
        COALESCE(NULLIF(actor.name_ar,''),NULLIF(actor.name_en,''),actor.username) AS actor_name,
        ISJSON(h.metadata) AS metadata_valid
      FROM dbo.system_action_history h
      LEFT JOIN dbo.contracts c ON c.id=h.contract_id
      LEFT JOIN dbo.customers cu ON cu.id=c.customer_id
      LEFT JOIN dbo.zones z ON z.id=c.zone_id
      CROSS APPLY (SELECT CASE WHEN ISJSON(h.metadata)=1 THEN h.metadata ELSE N'{}' END AS data) meta
      CROSS APPLY (SELECT TRY_CONVERT(INT,JSON_VALUE(meta.data,'$.previousRepresentativeId')) AS previous_id,
        TRY_CONVERT(INT,JSON_VALUE(meta.data,'$.representativeId')) AS new_id) ids
      LEFT JOIN dbo.users previousUser ON previousUser.id=ids.previous_id
      LEFT JOIN dbo.users newUser ON newUser.id=ids.new_id
      LEFT JOIN dbo.users actor ON actor.id=h.performed_by
      WHERE h.entity_type='CONTRACT' AND h.action_code IN ('TARGET_REPRESENTATIVE_ASSIGNED','TARGET_REPRESENTATIVE_REMOVED')
      ORDER BY h.created_at DESC,h.id DESC;
    `);
    res.json({ data: result.recordset });
  } catch (error) { next(error); }
}
