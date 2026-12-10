import { Router } from 'express';
import db, { sql } from '../../config/db.js';
import AppError from '../../errors/AppError.js';
import { authorize } from '../../middlewares/authorizeMiddleware.js';
const router = Router();
async function authorizeActor(userId) {
  const result = await db.request().input('userId', sql.Int, userId).query(`SELECT TOP 1 1 AS allowed FROM user_roles ur JOIN roles r ON r.id=ur.role_id AND r.is_deleted=0 WHERE ur.user_id=@userId AND ur.is_deleted=0 AND r.code IN ('CALL_CENTER','SYSTEM_ADMIN')`);
  if (!result.recordset.length) throw new AppError('Only call center can assign contracts.',403);
}
router.get('/my-target-contracts', async (req,res,next) => {
  try {
    const actor=Number(req.user.userId);
    const roles=await db.request().input('actor',sql.Int,actor).query(`SELECT r.code FROM user_roles ur JOIN roles r ON r.id=ur.role_id AND r.is_deleted=0 WHERE ur.user_id=@actor AND ur.is_deleted=0`);
    const codes=new Set(roles.recordset.map((r)=>r.code));
    if (!['SYSTEM_ADMIN','TECHNICAL_SUPPORT_MANAGER','TECHNICAL_SUPPORT_SUPERVISOR','TECHNICAL_SUPPORT_ENGINEER'].some((role)=>codes.has(role))) throw new AppError('You cannot view target contracts.',403);
    const isAdmin=codes.has('SYSTEM_ADMIN');
    const result=await db.request().input('actor',sql.Int,actor).input('isAdmin',sql.Bit,isAdmin).query(`
      ;WITH hierarchy AS (SELECT id FROM users WHERE id=@actor AND is_deleted=0 UNION ALL SELECT u.id FROM users u JOIN hierarchy h ON u.manager_user_id=h.id WHERE u.is_deleted=0)
      SELECT c.id,c.contract_date,c.activated_at,c.target_assigned_at,
        c.subscription_price,c.next_subscription_due_date,c.last_paid_month,
        COALESCE(c.legacy_customer_code,CONVERT(NVARCHAR(50),c.id)) AS customer_code,
        cu.name_ar AS customer_name_ar,z.name_ar AS zone_name_ar,
        governorate.name_ar AS governorate_name_ar,district.name_ar AS district_name_ar,
        subscription.name_ar AS plan_name_ar,program.name_ar AS program_name_ar,
        COALESCE(NULLIF(u.name_ar,''),u.name_en,u.username) AS representative_name
      FROM contracts c JOIN customers cu ON cu.id=c.customer_id AND cu.is_deleted=0
      LEFT JOIN zones z ON z.id=c.zone_id LEFT JOIN users u ON u.id=c.target_representative_id
      LEFT JOIN geographic_divisions governorate ON governorate.id=c.geographic_governorate_id
      LEFT JOIN geographic_divisions district ON district.id=c.geographic_district_id
      LEFT JOIN services subscription ON subscription.id=c.main_subscription_service_id AND subscription.is_deleted=0
      LEFT JOIN programs program ON program.id=c.program_id AND program.is_deleted=0
      WHERE c.is_deleted=0 AND c.is_inactive=0 AND c.workflow_status='ACTIVATED' AND c.target_representative_id IS NOT NULL
      AND (@isAdmin=1 OR c.target_representative_id IN (SELECT id FROM hierarchy)) ORDER BY c.id DESC OPTION(MAXRECURSION 32767);
    `);
    res.json({data:result.recordset});
  } catch(e){next(e)}
});
router.get('/target-assignments', authorize('/contract-target-assignment', 'READ'), async (req,res,next) => {
  try {
    await authorizeActor(req.user.userId);
    const result = await db.request().query(`
      SELECT c.id, c.contract_date, c.activated_at, c.zone_id, c.target_representative_id, c.target_assigned_at, c.is_inactive,
        COALESCE(c.legacy_customer_code, CONVERT(NVARCHAR(50), c.id)) AS customer_code,
        cu.name_ar AS customer_name_ar, z.name_ar AS zone_name_ar,
        COALESCE(NULLIF(creator.name_ar,''),NULLIF(creator.name_en,''),creator.username) AS sales_responsible_name,
        COALESCE(NULLIF(salesSupervisor.name_ar,''),NULLIF(salesSupervisor.name_en,''),salesSupervisor.username) AS sales_supervisor_name,
        COALESCE(NULLIF(salesManager.name_ar,''),NULLIF(salesManager.name_en,''),salesManager.username) AS sales_manager_name,
        governorate.name_ar AS governorate_name_ar, district.name_ar AS district_name_ar,
        subscription.name_ar AS plan_name_ar, program.name_ar AS program_name_ar,
        COALESCE(NULLIF(u.name_ar,''),u.name_en,u.username) AS representative_name
      FROM contracts c JOIN customers cu ON cu.id=c.customer_id AND cu.is_deleted=0
      LEFT JOIN zones z ON z.id=c.zone_id LEFT JOIN users u ON u.id=c.target_representative_id
      LEFT JOIN users creator ON creator.id=c.created_by AND creator.is_deleted=0
      LEFT JOIN users salesSupervisor ON salesSupervisor.id=creator.manager_user_id AND salesSupervisor.is_deleted=0
      LEFT JOIN users salesManager ON salesManager.id=salesSupervisor.manager_user_id AND salesManager.is_deleted=0
      LEFT JOIN geographic_divisions governorate ON governorate.id=c.geographic_governorate_id
      LEFT JOIN geographic_divisions district ON district.id=c.geographic_district_id
      LEFT JOIN services subscription ON subscription.id=c.main_subscription_service_id AND subscription.is_deleted=0
      LEFT JOIN programs program ON program.id=c.program_id AND program.is_deleted=0
      WHERE c.is_deleted=0 AND c.workflow_status='ACTIVATED' ORDER BY c.id DESC;
      SELECT u.id, COALESCE(NULLIF(u.name_ar,''),u.name_en,u.username) AS name
      FROM users u WHERE u.is_deleted=0 AND u.is_enabled=1 AND EXISTS (
        SELECT 1 FROM user_roles ur JOIN roles r ON r.id=ur.role_id AND r.is_deleted=0
        WHERE ur.user_id=u.id AND ur.is_deleted=0 AND r.code='TECHNICAL_SUPPORT_ENGINEER') ORDER BY name,u.id;
    `);
    res.json({data:{contracts:result.recordsets[0],representatives:result.recordsets[1]}});
  } catch(e){next(e)}
});
router.post('/:contractId/target-assignment', authorize('/contract-target-assignment', 'WRITE'), async (req,res,next) => {
  const id=Number(req.params.contractId), rep=Number(req.body?.representativeId), actor=Number(req.user.userId);
  try {
    if(!Number.isInteger(id)||id<1||id>2147483647||!Number.isInteger(rep)||rep<1||rep>2147483647) throw new AppError('Invalid contract or representative.',400);
    await authorizeActor(actor);
    const tx=new sql.Transaction(db); await tx.begin();
    try {
      const r=await tx.request().input('id',sql.Int,id).input('rep',sql.Int,rep).query(`
        SELECT id,target_representative_id,workflow_status,is_inactive FROM contracts WITH (UPDLOCK,HOLDLOCK) WHERE id=@id AND is_deleted=0;
        SELECT u.id FROM users u WITH (UPDLOCK,HOLDLOCK) WHERE u.id=@rep AND u.is_deleted=0 AND u.is_enabled=1 AND EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id=ur.role_id AND r.is_deleted=0 WHERE ur.user_id=u.id AND ur.is_deleted=0 AND r.code='TECHNICAL_SUPPORT_ENGINEER');`);
      const contract=r.recordsets[0][0];
      if(!contract||contract.workflow_status!=='ACTIVATED') throw new AppError('Contract is not eligible for assignment.',409);
      if(!r.recordsets[1].length) throw new AppError('Representative is unavailable.',400);
      if(Number(contract.target_representative_id)!==rep || contract.is_inactive){
        await tx.request().input('id',sql.Int,id).input('rep',sql.Int,rep).input('actor',sql.Int,actor).query(`UPDATE contracts SET is_inactive=0,target_representative_id=@rep,target_assigned_at=SYSDATETIME(),updated_by=@actor,updated_at=SYSDATETIME() WHERE id=@id`);
        const changes=[{section:'assignment',field:'representativeId',label:'المندوب',before:contract.target_representative_id ? `#${contract.target_representative_id}` : '—',after:`#${rep}`}];
        if(contract.is_inactive) changes.push({section:'status',field:'isInactive',label:'حالة النشاط',before:'غير نشط',after:'نشط'});
        await tx.request().input('id',sql.Int,id).input('actor',sql.Int,actor).input('metadata',sql.NVarChar(sql.MAX),JSON.stringify({previousRepresentativeId:contract.target_representative_id,representativeId:rep,reactivated:Boolean(contract.is_inactive),changes})).query(`INSERT system_action_history(contract_id,entity_type,entity_id,action_code,from_status,to_status,description,metadata,performed_by) VALUES(@id,'CONTRACT',@id,'TARGET_REPRESENTATIVE_ASSIGNED','ACTIVATED','ACTIVATED',N'تم تعيين مندوب للعقد',@metadata,@actor)`);
      }
      await tx.commit(); res.json({data:{contractId:id,representativeId:rep}});
    } catch(e){await tx.rollback().catch(()=>{});throw e}
  } catch(e){next(e)}
});
router.post('/:contractId/target-assignment/stop', authorize('/contract-target-assignment', 'WRITE'), async (req,res,next) => {
  const id=Number(req.params.contractId), expectedRep=Number(req.body?.expectedRepresentativeId), actor=Number(req.user.userId);
  try {
    if(!Number.isInteger(id)||id<1||id>2147483647||!Number.isInteger(expectedRep)||expectedRep<1||expectedRep>2147483647) throw new AppError('Invalid contract or representative.',400);
    await authorizeActor(actor);
    const tx=new sql.Transaction(db); await tx.begin();
    try {
      const result=await tx.request().input('id',sql.Int,id).query("SELECT id,target_representative_id,target_assigned_at,workflow_status,is_inactive FROM contracts WITH (UPDLOCK,HOLDLOCK) WHERE id=@id AND is_deleted=0");
      const contract=result.recordset[0];
      if(!contract||contract.workflow_status!=='ACTIVATED'||contract.is_inactive) throw new AppError('Contract is not eligible.',409);
      if(Number(contract.target_representative_id)!==expectedRep) throw new AppError('تغير المندوب الحالي. حدّث الصفحة وحاول مرة أخرى.',409);
      await tx.request().input('id',sql.Int,id).input('actor',sql.Int,actor).query("UPDATE contracts SET is_inactive=1,target_representative_id=NULL,target_assigned_at=NULL,updated_by=@actor,updated_at=SYSDATETIME() WHERE id=@id");
      await tx.request().input('id',sql.Int,id).input('actor',sql.Int,actor).input('metadata',sql.NVarChar(sql.MAX),JSON.stringify({previousRepresentativeId:contract.target_representative_id,previousAssignedAt:contract.target_assigned_at,isInactive:true,changes:[{section:'assignment',field:'representativeId',label:'المندوب',before:`#${contract.target_representative_id}`,after:'—'},{section:'status',field:'isInactive',label:'حالة النشاط',before:'نشط',after:'غير نشط'}]})).query("INSERT system_action_history(contract_id,entity_type,entity_id,action_code,from_status,to_status,description,metadata,performed_by) VALUES(@id,'CONTRACT',@id,'TARGET_REPRESENTATIVE_REMOVED','ACTIVATED','ACTIVATED',N'تم وقف الصيدلية وإلغاء تعيين المندوب',@metadata,@actor)");
      await tx.commit(); res.json({data:{contractId:id,representativeId:null,isInactive:true}});
    } catch(e){await tx.rollback().catch(()=>{});throw e}
  } catch(e){next(e)}
});
export default router;
