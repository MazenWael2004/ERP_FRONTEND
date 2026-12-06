DECLARE @ReportsModuleId INT = (SELECT TOP 1 m.id FROM dbo.modules m JOIN dbo.apps a ON a.id=m.app_id WHERE a.code=N'crm' AND a.is_deleted=0 AND m.name_en=N'Reports' AND m.is_deleted=0);
IF @ReportsModuleId IS NULL THROW 50001, 'Reports module not found', 1;
IF NOT EXISTS (SELECT 1 FROM dbo.pages WHERE route=N'/contract-change-history-report')
  INSERT dbo.pages(title_en,title_ar,module_id,display_order,route,icon,is_deleted,created_at)
  VALUES(N'Contract Change History',N'تقرير سجل تعديلات العقود',@ReportsModuleId,95,N'/contract-change-history-report',N'tabler:history',0,SYSDATETIME());
UPDATE dbo.pages SET module_id=@ReportsModuleId,is_deleted=0 WHERE route=N'/contract-change-history-report';
INSERT dbo.role_permissions(role_id,page_id,action_id,is_deleted,created_at)
SELECT r.id,p.id,a.id,0,SYSDATETIME() FROM dbo.roles r CROSS JOIN dbo.pages p CROSS JOIN dbo.actions a
WHERE r.code=N'SYSTEM_ADMIN' AND r.is_deleted=0 AND p.route=N'/contract-change-history-report' AND a.code=N'READ' AND a.is_deleted=0
AND NOT EXISTS(SELECT 1 FROM dbo.role_permissions rp WHERE rp.role_id=r.id AND rp.page_id=p.id AND rp.action_id=a.id);
UPDATE rp SET is_deleted=0 FROM dbo.role_permissions rp JOIN dbo.roles r ON r.id=rp.role_id JOIN dbo.pages p ON p.id=rp.page_id JOIN dbo.actions a ON a.id=rp.action_id
WHERE r.code=N'SYSTEM_ADMIN' AND r.is_deleted=0 AND p.route=N'/contract-change-history-report' AND a.code=N'READ' AND a.is_deleted=0;
