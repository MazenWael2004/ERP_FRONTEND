SET XACT_ABORT ON;
BEGIN TRANSACTION;
BEGIN TRY
  IF NOT EXISTS (SELECT 1 FROM contracts WITH (UPDLOCK, HOLDLOCK) WHERE id=2 AND workflow_status='UNDER_CHECKING' AND is_deleted=0)
    THROW 51000, 'Contract 2 is no longer awaiting review.', 1;
  IF NOT EXISTS (SELECT 1 FROM system_action_history WHERE id=19 AND contract_id=2 AND action_code='CONTRACT_REACTIVATED')
     OR EXISTS (SELECT 1 FROM system_action_history WHERE contract_id=2 AND id>19)
    THROW 51000, 'Contract 2 history has changed; manual review is required.', 1;

  DECLARE @snapshot nvarchar(max) = (
    SELECT checked_at, checked_by, approved_at, approved_by, assigned_technician_id,
      technician_assigned_at, actual_installation_date, installation_latitude, installation_longitude,
      implemented_at, implemented_by, activation_code, activation_code_issued_at, activated_at,
      activated_by, target_representative_id, target_assigned_at, rejection_reason,
      under_checking_notes, pending_notes, under_installation_notes, installed_notes, activated_notes
    FROM contracts WHERE id=2 FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES
  );
  INSERT system_action_history(contract_id,entity_type,entity_id,action_code,from_status,to_status,description,metadata,performed_by)
  VALUES(2,'CONTRACT',2,'REACTIVATION_WORKFLOW_RESET','UNDER_CHECKING','UNDER_CHECKING',
    N'أرشفة بيانات دورة العمل السابقة وتصحيح إعادة التفعيل',
    JSON_MODIFY(N'{"reactivationHistoryId":19,"source":"reactivation workflow repair"}', '$.previousWorkflow', JSON_QUERY(@snapshot)),NULL);
  UPDATE contracts SET checked_at=NULL,checked_by=NULL,approved_at=NULL,approved_by=NULL,
    assigned_technician_id=NULL,technician_assigned_at=NULL,actual_installation_date=NULL,
    installation_latitude=NULL,installation_longitude=NULL,implemented_at=NULL,implemented_by=NULL,
    activation_code=NULL,activation_code_issued_at=NULL,activated_at=NULL,activated_by=NULL,
    target_representative_id=NULL,target_assigned_at=NULL,rejection_reason=NULL,
    under_checking_notes=NULL,pending_notes=NULL,under_installation_notes=NULL,installed_notes=NULL,activated_notes=NULL
  WHERE id=2;
  SELECT id,workflow_status,actual_installation_date,implemented_at,activated_at,installed_notes FROM contracts WHERE id=2;
  IF @commit=1 COMMIT TRANSACTION; ELSE ROLLBACK TRANSACTION;
END TRY
BEGIN CATCH
  IF @@TRANCOUNT>0 ROLLBACK TRANSACTION;
  THROW;
END CATCH;
