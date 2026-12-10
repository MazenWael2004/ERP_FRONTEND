import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import db, { sql } from '../../config/db.js';
import AppError from '../../errors/AppError.js';
import { authorize } from '../../middlewares/authorizeMiddleware.js';

const router = Router();
const route = '/target-transfers';
const validId = (id) => Number.isInteger(id) && id > 0 && id <= 2147483647;

// The source list includes disabled representatives who still own customers.
router.get('/target-transfers', authorize(route, 'READ'), async (req, res, next) => {
  try {
    const sourceId = Number(req.query.sourceId);
    if (req.query.sourceId && !validId(sourceId)) throw new AppError('Invalid representative.', 400);
    const result = await db.request().input('sourceId', sql.Int, sourceId || null).query(`
      SELECT u.id, COALESCE(NULLIF(u.name_ar,N''), NULLIF(u.name_en,N''), u.username) AS name,
        u.is_enabled, u.is_deleted,
        CASE WHEN u.is_enabled=1 AND u.is_deleted=0 AND EXISTS (
          SELECT 1 FROM user_roles ur JOIN roles r ON r.id=ur.role_id AND r.is_deleted=0
          WHERE ur.user_id=u.id AND ur.is_deleted=0 AND r.code='TECHNICAL_SUPPORT_ENGINEER'
        ) THEN 1 ELSE 0 END AS can_receive
      FROM users u
      WHERE (u.is_enabled=1 AND u.is_deleted=0 AND EXISTS (
        SELECT 1 FROM user_roles ur JOIN roles r ON r.id=ur.role_id AND r.is_deleted=0
        WHERE ur.user_id=u.id AND ur.is_deleted=0 AND r.code='TECHNICAL_SUPPORT_ENGINEER'
      )) OR EXISTS (SELECT 1 FROM contracts c WHERE c.target_representative_id=u.id
        AND c.is_deleted=0 AND c.is_inactive=0 AND c.workflow_status='ACTIVATED')
      ORDER BY name,u.id;
      SELECT c.id, COALESCE(c.legacy_customer_code,CONVERT(NVARCHAR(50),c.id)) AS customer_code,
        COALESCE(NULLIF(cu.name_ar,N''),cu.name_en) AS customer_name,
        z.name_ar AS zone_name, c.target_assigned_at
      FROM contracts c LEFT JOIN customers cu ON cu.id=c.customer_id
      LEFT JOIN zones z ON z.id=c.zone_id
      WHERE c.target_representative_id=@sourceId AND c.is_deleted=0
        AND c.is_inactive=0 AND c.workflow_status='ACTIVATED'
      ORDER BY c.id;
    `);
    res.json({ data: { representatives: result.recordsets[0], contracts: result.recordsets[1] } });
  } catch (error) { next(error); }
});

router.post('/target-transfers', authorize(route, 'WRITE'), async (req, res, next) => {
  const sourceId = Number(req.body?.sourceId);
  const destinationId = Number(req.body?.destinationId);
  const expected = req.body?.contractIds;
  try {
    if (!validId(sourceId) || !validId(destinationId) || sourceId === destinationId ||
        !Array.isArray(expected) || !expected.length || expected.some((id) => !validId(id)) ||
        new Set(expected).size !== expected.length) {
      throw new AppError('بيانات النقل غير صالحة.', 400);
    }
    const transaction = new sql.Transaction(db);
    await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
    try {
      // Lock both the destination and source assignments until all history is written.
      const result = await transaction.request().input('sourceId', sql.Int, sourceId)
        .input('destinationId', sql.Int, destinationId).query(`
          SELECT u.id FROM users u WITH (UPDLOCK,HOLDLOCK)
          WHERE u.id=@destinationId AND u.is_deleted=0 AND u.is_enabled=1 AND EXISTS (
            SELECT 1 FROM user_roles ur WITH (HOLDLOCK) JOIN roles r WITH (HOLDLOCK)
              ON r.id=ur.role_id AND r.is_deleted=0
            WHERE ur.user_id=u.id AND ur.is_deleted=0 AND r.code='TECHNICAL_SUPPORT_ENGINEER');
          SELECT c.id FROM contracts c WITH (UPDLOCK,HOLDLOCK)
          WHERE c.target_representative_id=@sourceId AND c.is_deleted=0
            AND c.is_inactive=0 AND c.workflow_status='ACTIVATED' ORDER BY c.id;
        `);
      if (!result.recordsets[0].length) throw new AppError('المندوب الجديد غير متاح.', 409);
      const actual = result.recordsets[1].map((row) => Number(row.id));
      const sortedExpected = [...expected].sort((a, b) => a - b);
      if (actual.length !== sortedExpected.length || actual.some((id, index) => id !== sortedExpected[index])) {
        throw new AppError('تغيرت قائمة العملاء منذ المعاينة. أعد تحميلها قبل النقل.', 409);
      }
      const transferId = randomUUID();
      const actor = Number(req.user.userId);
      for (const contractId of actual) {
        const metadata = JSON.stringify({
          transferId, previousRepresentativeId: sourceId, representativeId: destinationId,
          changes: [{ section: 'assignment', field: 'representativeId', label: 'المندوب', before: `#${sourceId}`, after: `#${destinationId}` }],
        });
        await transaction.request().input('id', sql.Int, contractId).input('sourceId', sql.Int, sourceId)
          .input('destinationId', sql.Int, destinationId).input('actor', sql.Int, actor)
          .input('metadata', sql.NVarChar(sql.MAX), metadata).query(`
            UPDATE contracts SET target_representative_id=@destinationId, target_assigned_at=SYSDATETIME(),
              updated_by=@actor, updated_at=SYSDATETIME()
            WHERE id=@id AND target_representative_id=@sourceId;
            INSERT system_action_history(contract_id,entity_type,entity_id,action_code,from_status,to_status,description,metadata,performed_by)
            VALUES(@id,'CONTRACT',@id,'TARGET_REPRESENTATIVE_ASSIGNED','ACTIVATED','ACTIVATED',N'نقل العملاء بين المندوبين',@metadata,@actor);
          `);
      }
      await transaction.commit();
      res.json({ data: { transferId, transferredCount: actual.length } });
    } catch (error) { await transaction.rollback().catch(() => {}); throw error; }
  } catch (error) { next(error); }
});

export default router;
