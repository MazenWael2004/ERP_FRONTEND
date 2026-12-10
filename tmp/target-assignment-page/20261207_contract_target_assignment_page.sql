-- Register the existing assignment screen in the CRM Contract Operations module.
DECLARE @ModuleId INT = (
  SELECT TOP 1 m.id
  FROM dbo.modules m JOIN dbo.apps a ON a.id = m.app_id
  WHERE a.code = N'crm' AND a.is_deleted = 0
    AND m.name_en = N'Contract Operations' AND m.is_deleted = 0
);
IF @ModuleId IS NULL THROW 50001, 'Contract Operations module not found', 1;
IF NOT EXISTS (SELECT 1 FROM dbo.actions WHERE code = N'READ' AND is_deleted = 0)
  THROW 50002, 'READ action not found', 1;
IF NOT EXISTS (SELECT 1 FROM dbo.actions WHERE code = N'WRITE' AND is_deleted = 0)
  THROW 50003, 'WRITE action not found', 1;

IF NOT EXISTS (SELECT 1 FROM dbo.pages WHERE route = N'/contract-target-assignment')
  INSERT dbo.pages(title_en, title_ar, module_id, display_order, route, icon, is_deleted, created_at)
  VALUES(N'Assign Customers to Representatives', N'تسليم العملاء للمندوبين', @ModuleId, 94,
    N'/contract-target-assignment', N'tabler:user-check', 0, SYSDATETIME());

UPDATE dbo.pages SET title_en = N'Assign Customers to Representatives',
  title_ar = N'تسليم العملاء للمندوبين', module_id = @ModuleId,
  display_order = 94, icon = N'tabler:user-check', is_deleted = 0
WHERE route = N'/contract-target-assignment';

-- Match the roles that are already allowed to assign and stop customers.
INSERT dbo.role_permissions(role_id, page_id, action_id, is_deleted, created_at)
SELECT r.id, p.id, a.id, 0, SYSDATETIME()
FROM dbo.roles r CROSS JOIN dbo.pages p CROSS JOIN dbo.actions a
WHERE p.route = N'/contract-target-assignment'
  AND r.code IN (N'SYSTEM_ADMIN', N'CALL_CENTER') AND r.is_deleted = 0
  AND a.code IN (N'READ', N'WRITE') AND a.is_deleted = 0
  AND NOT EXISTS (SELECT 1 FROM dbo.role_permissions rp
    WHERE rp.role_id = r.id AND rp.page_id = p.id AND rp.action_id = a.id);

UPDATE rp SET is_deleted = 0
FROM dbo.role_permissions rp JOIN dbo.roles r ON r.id = rp.role_id
JOIN dbo.pages p ON p.id = rp.page_id JOIN dbo.actions a ON a.id = rp.action_id
WHERE p.route = N'/contract-target-assignment'
  AND r.code IN (N'SYSTEM_ADMIN', N'CALL_CENTER') AND r.is_deleted = 0
  AND a.code IN (N'READ', N'WRITE') AND a.is_deleted = 0;
