--  CREATE TABLE customer_tickets (
--     id BIGINT IDENTITY(1, 1) NOT NULL CONSTRAINT PK_customer_tickets PRIMARY KEY,
--     ticket_number NVARCHAR(40) NOT NULL,
--     contract_id INT NOT NULL,
--     customer_id INT NOT NULL,
--     subject NVARCHAR(200) NOT NULL,
--     description NVARCHAR(MAX) NOT NULL,
--     category NVARCHAR(30) NOT NULL CONSTRAINT DF_customer_tickets_category DEFAULT N'GENERAL',
--     priority NVARCHAR(20) NOT NULL CONSTRAINT DF_customer_tickets_priority DEFAULT N'MEDIUM',
--     status NVARCHAR(20) NOT NULL CONSTRAINT DF_customer_tickets_status DEFAULT N'OPEN',
--     assigned_to INT NULL,
--     created_by INT NOT NULL,
--     resolution_note NVARCHAR(MAX) NULL,
--     resolved_at DATETIME2 NULL,
--     created_at DATETIME2 NOT NULL CONSTRAINT DF_customer_tickets_created_at DEFAULT SYSDATETIME(),
--     updated_at DATETIME2 NULL,
--     is_deleted BIT NOT NULL CONSTRAINT DF_customer_tickets_is_deleted DEFAULT 0,
--     deleted_at DATETIME2 NULL,
--     deleted_by INT NULL,
--     CONSTRAINT UQ_customer_tickets_ticket_number UNIQUE (ticket_number),
--     CONSTRAINT CK_customer_tickets_priority CHECK (priority IN (N'LOW', N'MEDIUM', N'HIGH', N'URGENT')),
--     CONSTRAINT CK_customer_tickets_status CHECK (status IN (N'OPEN', N'IN_PROGRESS', N'RESOLVED', N'CLOSED')),
--     CONSTRAINT FK_customer_tickets_contract FOREIGN KEY (contract_id) REFERENCES dbo.contracts(id),
--     CONSTRAINT FK_customer_tickets_customer FOREIGN KEY (customer_id) REFERENCES dbo.customers(id),
--     CONSTRAINT FK_customer_tickets_assigned_to FOREIGN KEY (assigned_to) REFERENCES dbo.users(id),
--     CONSTRAINT FK_customer_tickets_created_by FOREIGN KEY (created_by) REFERENCES dbo.users(id),
--     CONSTRAINT FK_customer_tickets_deleted_by FOREIGN KEY (deleted_by) REFERENCES dbo.users(id)
--   )
--   GO

--   CREATE INDEX IX_customer_tickets_status_created_at ON dbo.customer_tickets (status, created_at DESC)
--   go
--   CREATE INDEX IX_customer_tickets_contract_id ON dbo.customer_tickets (contract_id, is_deleted)
--   go
 
 
 CREATE TABLE dbo.banks (
    id INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_banks PRIMARY KEY,
    code NVARCHAR(50) NOT NULL,
    name_en NVARCHAR(150) NOT NULL,
    name_ar NVARCHAR(150) NOT NULL,
    is_active BIT NOT NULL CONSTRAINT DF_banks_is_active DEFAULT (1),
    is_deleted BIT NOT NULL CONSTRAINT DF_banks_is_deleted DEFAULT (0),
    created_at DATETIME2 NOT NULL CONSTRAINT DF_banks_created_at DEFAULT (SYSDATETIME()),
    updated_at DATETIME2 NULL,
    CONSTRAINT UQ_banks_code UNIQUE (code)
  );
  GO
INSERT INTO dbo.banks(code,name_en,name_ar)
VALUES
(N'NBE', N'National Bank of Egypt', N'البنك الأهلي المصري'),
 (N'BANQUE_MISR', N'Banque Misr', N'بنك مصر'),
  (N'CIB', N'Commercial International Bank', N'البنك التجاري الدولي'),
  (N'QNB', N'QNB Alahli', N'بنك قطر الوطني الأهلي'),
  (N'AAIB', N'Arab African International Bank', N'البنك العربي الأفريقي الدولي'),
  (N'ALEXBANK', N'AlexBank', N'بنك الإسكندرية'),
  (N'SAIB', N'SAIB Bank', N'بنك الشركة المصرفية العربية الدولية'),
  (N'FAB_MISR', N'First Abu Dhabi Bank Misr', N'بنك أبوظبي الأول مصر'),
  (N'HSBC', N'HSBC Bank Egypt', N'بنك HSBC مصر'),
  (N'ADIB', N'Abu Dhabi Islamic Bank Egypt', N'مصرف أبوظبي الإسلامي مصر')
GO

CREATE TABLE task_types (
    id INT IDENTITY PRIMARY KEY,
    code VARCHAR(100) NOT NULL UNIQUE,
    name_en NVARCHAR(150) NOT NULL,
    name_ar NVARCHAR(150) NOT NULL,
    description NVARCHAR(500) NULL,
    [is_deleted] bit NOT NULL DEFAULT (0),
    [created_at] datetime2,
    [created_by] int,
    [updated_at] datetime2,
    [updated_by] int,
    [deleted_by] int,
    [deleted_at] datetime2
)
GO

INSERT INTO task_types
    (code, name_en, name_ar, description, created_at)
VALUES
    (
        'MAIN_UNIT_INSTALLATION',
        N'Main Unit Installation',
        N'تركيب الوحدة الأساسية',
        N'Installation of the main unit at a customer branch.',
        GETDATE()
    ),
    (
        'ADDITIONAL_UNIT_INSTALLATION',
        N'Additional Unit Installation',
        N'تركيب وحدة إضافية',
        N'Installation of an additional unit for an existing customer branch.',
        GETDATE()
    ),
    (
        'CONTRACT_APPROVAL',
        N'Contract Approval',
        N'الموافقة على العقد',
        N'To approve or reject a contract',
        GETDATE()
    );
GO











/* ============================================================
   WORKSPACE APPS, MODULES, AND PAGES
   ============================================================ */

CREATE TABLE [apps] (
  [id] int PRIMARY KEY IDENTITY(1, 1),
  [code] nvarchar(50) UNIQUE NOT NULL,
  [name_en] nvarchar(100) NOT NULL,
  [name_ar] nvarchar(100) NOT NULL,
  [display_order] int NOT NULL,
  [is_deleted] bit NOT NULL DEFAULT (0),
  [created_at] datetime2 NOT NULL DEFAULT (SYSDATETIME()),
  [updated_at] datetime2
)
GO

CREATE TABLE [modules] (
  [id] int PRIMARY KEY IDENTITY(1, 1),
  [name_en] nvarchar(100) NOT NULL,
  [name_ar] nvarchar(100) NOT NULL,
  [display_order] int NOT NULL,
  [app_id] int NOT NULL,
  [is_deleted] bit NOT NULL DEFAULT (0),
  [created_at] datetime2,
  [created_by] int,
  [updated_at] datetime2,
  [updated_by] int,
  [deleted_by] int,
  [deleted_at] datetime2
)
GO

CREATE TABLE [pages] (
  [id] int PRIMARY KEY IDENTITY(1, 1),
  [title_en] nvarchar(100) NOT NULL,
  [title_ar] nvarchar(100) NOT NULL,
  [module_id] int NOT NULL,
  [display_order] int NOT NULL,
  [route] nvarchar(255) UNIQUE NOT NULL,
  [icon] nvarchar(100) NULL,
  [is_deleted] bit NOT NULL DEFAULT (0),
  [created_at] datetime2,
  [created_by] int,
  [updated_at] datetime2,
  [updated_by] int,
  [deleted_by] int,
  [deleted_at] datetime2
)
GO

INSERT INTO apps (code, name_en, name_ar, display_order)
VALUES
(N'administration', N'Administration', N'الإدارة', 1),
(N'crm', N'CRM', N'إدارة علاقات العملاء', 2)
GO

INSERT INTO modules (name_en, name_ar, display_order, app_id, is_deleted, created_at)
SELECT source.name_en, source.name_ar, source.display_order, app.id, 0, GETDATE()
FROM (VALUES
  (N'administration', N'User & Access', N'المستخدمون والصلاحيات', 1),
  (N'administration', N'Territory Management', N'إدارة المناطق', 2),
  (N'administration', N'Contract Configuration', N'إعدادات العقود', 3),
  (N'administration', N'Financial Configuration', N'الإعدادات المالية', 4),
  (N'crm', N'Contract Operations', N'عمليات العقود', 1),
  (N'crm', N'Collections', N'التحصيل', 2),
  (N'crm', N'Reports', N'التقارير', 3),
  (N'crm', N'Dashboard', N'لوحة الإدارة العليا', 4)
) AS source(app_code, name_en, name_ar, display_order)
INNER JOIN apps app ON app.code = source.app_code
GO

INSERT INTO pages (title_en, title_ar, module_id, display_order, route, icon, is_deleted, created_at)
SELECT source.title_en, source.title_ar, module.id, source.display_order, source.route, source.icon, 0, GETDATE()
FROM (VALUES
  (N'User & Access', N'Users', N'المستخدمون', 1, N'/users', N'solar:users-group-rounded-linear'),
  (N'User & Access', N'Roles', N'الأدوار', 2, N'/roles', N'solar:shield-user-linear'),
  (N'Territory Management', N'Zones', N'المناطق', 1, N'/zones', N'solar:map-point-linear'),
  (N'Territory Management', N'User Zone Assignments', N'تعيين مناطق المستخدمين', 2, N'/user-zone-assignments', N'solar:routing-2-linear'),
  (N'Contract Configuration', N'Contract Types', N'أنواع العقود', 1, N'/contract-types', N'solar:document-text-linear'),
  (N'Financial Configuration', N'Banks', N'إدارة البنوك', 1, N'/banks', N'solar:buildings-2-linear'),
  (N'Contract Operations', N'New Contract', N'عقد جديد', 1, N'/add-new-contract', N'solar:document-add-linear'),
  (N'Contract Operations', N'Contract Follow-up', N'متابعة العقود', 2, N'/contract-follow-up', N'solar:clipboard-check-linear'),
  (N'Contract Operations', N'My Targets', N'أهدافي', 4, N'/targets', N'tabler:target'),
  (N'Contract Operations', N'Additional Services Requests Follow-up', N'متابعة طلبات الخدمات الإضافية', 3, N'/additional-service-requests', N'solar:clipboard-check-linear'),
  (N'Contract Operations', N'Service Requests', N'طلب الخدمات الإضافية', 3, N'/add-new-request', N'solar:clipboard-add-linear'),
  (N'Collections', N'Additional Units', N'تحصيل الخدمات الإضافية', 4, N'/collect-additional-services', N'solar:box-minimalistic-linear'),
  (N'Collections', N'Joining Fee Collection', N'تحصيل رسوم الانضمام المتبقية', 5, N'/collect-joining-fees', N'solar:wallet-money-linear'),
  (N'Reports', N'Contracts Summary', N'ملخص العقود', 1, N'/masterfile-report', N'solar:document-text-linear'),
  (N'Reports', N'Financial History Report', N'سجل المراجعة المالية', 96, N'/financial-history', N'tabler:history'),
  (N'Reports', N'Additional Service Requests Report', N'تقرير طلب الخدمات الإضافية', 95, N'/additional-service-requests-report', N'tabler:report'),
  (N'Reports', N'Operational Reports', N'تقارير التعاقدات الجديدة', 2, N'/operational-reports', N'solar:chart-square-linear'),
  (N'Reports', N'Subscriptions Statement', N'كشف حساب الاشتراكات', 3, N'/subscription-statement', N'solar:calendar-mark-linear'),
  (N'Reports', N'Customer Account Statement', N'كشف حساب العميل', 4, N'/customer-account-statement', N'solar:document-text-linear'),
  (N'Reports', N'Contract Contacts', N'جهات اتصال العقود', 6, N'/contract-contacts-report', N'solar:users-group-rounded-linear')
  ,(N'Dashboard', N'Top Management Dashboard', N'لوحة الإدارة العليا', 1, N'/dashboard', N'solar:chart-2-linear')
) AS source(module_name, title_en, title_ar, display_order, route, icon)
INNER JOIN modules module ON module.name_en = source.module_name
GO





CREATE TABLE [users] (
  [id] int PRIMARY KEY IDENTITY(1, 1),
  [manager_user_id] int,
  [username] varchar(50) UNIQUE NOT NULL,
  [password_hash] nvarchar(max) NOT NULL,
  [name_en] nvarchar(100) NOT NULL,
  [name_ar] nvarchar(100) NOT NULL,
  [email] nvarchar(255) NULL,
  [is_enabled] bit NOT NULL DEFAULT (1),
  [is_deleted] bit NOT NULL DEFAULT (0),
  [created_at] datetime2,
  [created_by] int,
  [updated_at] datetime2,
  [updated_by] int,
  [deleted_by] int,
  [deleted_at] datetime2
)
GO

CREATE UNIQUE INDEX UX_users_email ON dbo.users(email) WHERE email IS NOT NULL;
GO

CREATE TABLE dbo.notifications (
    id BIGINT IDENTITY(1,1) PRIMARY KEY,
    user_id INT NOT NULL,
    type VARCHAR(100) NOT NULL,
    title NVARCHAR(200) NOT NULL,
    message NVARCHAR(1000) NOT NULL,
    entity_type VARCHAR(50) NULL,
    entity_id INT NULL,
    action_url NVARCHAR(500) NULL,
    is_read BIT NOT NULL DEFAULT 0,
    read_at DATETIME2 NULL,
    created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_notifications_users FOREIGN KEY (user_id) REFERENCES dbo.users(id)
);
GO
CREATE INDEX IX_notifications_user_unread
ON dbo.notifications(user_id, is_read, created_at DESC);
GO

-- Technical-support reporting hierarchy:
-- Operational Manager (Kamal) -> Technical Support Manager -> Technical Support Supervisor -> Technical Support Representative.
-- The complete Excel roster and role mapping is seeded below after user_roles is created.
-- Newly imported accounts use deterministic usernames (tech-manager-###,
-- tech-supervisor-###, tech-rep-###) and bcrypt hashes for the initial passwords:
-- manager, supervisor, and rep respectively. manager_user_id stores the direct reporting line.
----> Now insert a user and make him role of id 1 to access everything
INSERT INTO users(username,password_hash,name_en,name_ar)
VALUES
('admin','admin','hamza',N'حمزة')
GO

-- ============================================================
-- INSERT OPERATIONAL MANAGER
-- ============================================================

INSERT INTO users
(
    username,
    name_en,
    name_ar,
    password_hash,
    manager_user_id
)
VALUES
(
    'kamal.ops-manager',
    'Kamal Ops Manager',
    N'كمال مدير',
    'ops-manager',
    NULL
);

-- ============================================================
-- GET OPERATIONAL MANAGER ID
-- ============================================================

DECLARE @OperationalManagerId INT;


SELECT @OperationalManagerId = id
FROM users
WHERE username = 'kamal.ops-manager';


-- ============================================================
-- INSERT CALL CENTER
-- ============================================================
INSERT INTO users
(
    username,
    name_en,
    name_ar,
    password_hash,
    manager_user_id
)
VALUES
('hossam.call','Hossam Call',N'حسام كول','call',@OperationalManagerId)
GO

-- Dedicated executive account. Initial password: TopManagement@2026
INSERT INTO users (username, password_hash, name_en, name_ar, is_enabled, is_deleted, created_at)
VALUES (
  'top.management',
  N'$2b$10$seYaP.kbLoMmpCXUO1LY7.kwGx2.GxMCRqhYE0XtifWG7i9JbqmWO',
  N'Top Management',
  N'الإدارة العليا',
  1, 0, SYSDATETIME()
)
GO

CREATE TABLE [roles] (
  [id] int PRIMARY KEY IDENTITY(1, 1),
  [name_en] nvarchar(100) NOT NULL,
  [name_ar] nvarchar(100) NOT NULL,
  [code] varchar(50) UNIQUE NOT NULL,
  [is_system] bit NOT NULL DEFAULT (0),
  [is_deleted] bit NOT NULL DEFAULT (0),
  [created_at] datetime2,
  [created_by] int,
  [updated_at] datetime2,
  [updated_by] int,
  [deleted_by] int,
  [deleted_at] datetime2
)
GO

INSERT INTO roles (name_en, name_ar, code, is_system)
VALUES
('System Administrator',  N'مدير النظام الرئيسي','SYSTEM_ADMIN', 1),
('Technical Support Manager', N'مدير الدعم الفني','TECHNICAL_SUPPORT_MANAGER', 1),
('Technical Support Supervisor', N'مشرف الدعم الفني','TECHNICAL_SUPPORT_SUPERVISOR', 1),
('Technical Support Engineer', N'مندوب دعم فني','TECHNICAL_SUPPORT_ENGINEER', 1),
('Finance Manager', N'مدير المالية','FINANCE_MANAGER', 1),
('Accountant', N'محاسب','ACCOUNTANT', 1),
('Call Center', N'خدمة العملاء','CALL_CENTER', 1),
('Operational Manager', N'مدير العمليات','OPERATIONAL_MANAGER', 1),
('Top Management', N'الإدارة العليا','TOP_MANAGEMENT', 1)
GO




CREATE TABLE [actions] (
  [id] int PRIMARY KEY IDENTITY(1, 1),
  [name_en] nvarchar(100) NOT NULL,
  [name_ar] nvarchar(100) NOT NULL,
  [code] varchar(50) UNIQUE NOT NULL,
  [is_deleted] bit NOT NULL DEFAULT (0),
  [created_at] datetime2,
  [created_by] int,
  [updated_at] datetime2,
  [updated_by] int,
  [deleted_by] int,
  [deleted_at] datetime2
)
GO

INSERT INTO actions (code, name_en, name_ar)
VALUES
('READ',     'Read',     N'قراءة'),
('WRITE',    'Write',    N'تعديل'),
('CREATE',   'Create',   N'إنشاء'),
('DELETE',   'Delete',   N'حذف'),
('EXPORT',   'Export',   N'تصدير')
GO



CREATE TABLE [user_roles] (
  [id] int PRIMARY KEY IDENTITY(1, 1),
  [user_id] int NOT NULL,
  [role_id] int NOT NULL,
  [is_deleted] bit NOT NULL DEFAULT (0),
  [created_at] datetime2,
  [created_by] int,
  [updated_at] datetime2,
  [updated_by] int,
  [deleted_by] int,
  [deleted_at] datetime2
)
GO

DECLARE @TechnicalManagerRoleId INT;
DECLARE @SupervisorRoleId INT;
DECLARE @RepresentativeRoleId INT;
DECLARE @SystemAdminRoleId INT;
DECLARE @CallCenterRoleId INT;
DECLARE @OperationalManagerRoleId INT;
DECLARE @TopManagementRoleId INT;

-- ============================================================
-- GET ROLE IDS
-- ============================================================

SELECT @TechnicalManagerRoleId = id
FROM roles
WHERE code = 'TECHNICAL_SUPPORT_MANAGER';

SELECT @SystemAdminRoleId = id
FROM roles
WHERE code = 'SYSTEM_ADMIN';

SELECT @SupervisorRoleId = id
FROM roles
WHERE code = 'TECHNICAL_SUPPORT_SUPERVISOR';

SELECT @RepresentativeRoleId = id
FROM roles
WHERE code = 'TECHNICAL_SUPPORT_ENGINEER';

SELECT @CallCenterRoleId = id
FROM roles
WHERE code = 'CALL_CENTER';

SELECT @OperationalManagerRoleId = id
FROM roles
WHERE code = 'OPERATIONAL_MANAGER';

SELECT @TopManagementRoleId = id
FROM roles
WHERE code = 'TOP_MANAGEMENT';



-- ============================================================
-- ADMIN 
-- ============================================================

INSERT INTO user_roles (user_id, role_id)
SELECT id, @SystemAdminRoleId
FROM users
WHERE username = 'admin';


-- ============================================================
-- CALL CENTER
-- ============================================================
INSERT INTO user_roles (user_id, role_id)
SELECT id, @CallCenterRoleId
FROM users
WHERE username IN
(
    'hossam.call'
);

INSERT INTO user_roles (user_id, role_id)
SELECT id, @OperationalManagerRoleId
FROM users
WHERE username = 'kamal.ops-manager'

INSERT INTO user_roles (user_id, role_id)
SELECT id, @TopManagementRoleId
FROM users
WHERE username = 'top.management'
GO

-- ============================================================================
-- Technical-support roster imported from هيلكل الدعم الفنى.xlsx (September 2026)
-- Default passwords for created accounts: manager, supervisor, rep.
-- The seeded bcrypt hashes are intentionally used instead of plaintext values.
-- ============================================================================
SET XACT_ABORT ON;
BEGIN TRANSACTION;

DECLARE @RosterManagerPasswordHash NVARCHAR(255) = N'$2b$10$e3euXQD6FLCYTG.6Gfs6BOksJYzWQzIvHJoqHGVcUhfy6Pfe4RGta';
DECLARE @RosterSupervisorPasswordHash NVARCHAR(255) = N'$2b$10$1ip.oG.bG65T5OZxe.Xivuk71eRXMB2YxL7DjnNROpHNMH0BQJIY2';
DECLARE @RosterRepPasswordHash NVARCHAR(255) = N'$2b$10$SvywYkIzd3UO8Wt8ud6QLOzkdePpLvhyC.cFrU9hFBwXtiJv5IeAW';
DECLARE @RosterKamalName NVARCHAR(100) = N'محمد كمال توفيق وهدان';

DECLARE @TechnicalRoster TABLE (
  rep_name_ar NVARCHAR(100) NOT NULL,
  supervisor_name_ar NVARCHAR(100) NOT NULL,
  manager_name_ar NVARCHAR(100) NOT NULL
);

INSERT INTO @TechnicalRoster (rep_name_ar, supervisor_name_ar, manager_name_ar) VALUES
  (N'احمد عبد الجليل على سيد احمد', N'محمد زهير عبد الحميد سليمان', N'مجدى محمد مشهور'),
  (N'السيد ابراهيم السيد متولى', N'محمد زهير عبد الحميد سليمان', N'مجدى محمد مشهور'),
  (N'امير شوقى محمد', N'اسلام محمد عوض', N'محمد صدقى محمود'),
  (N'احمد عبده محمود احمد سمره', N'عمرو شحاتة ثابت', N'محمد كمال توفيق وهدان'),
  (N'محمد زهير عبد الحميد سليمان', N'محمد زهير عبد الحميد سليمان', N'مجدى محمد مشهور'),
  (N'سامح سعيد احمد عباس', N'اسلام محمد عوض', N'محمد صدقى محمود'),
  (N'عماد عطا محمد بيومى', N'اسلام محمد عوض', N'محمد صدقى محمود'),
  (N'عمرو شحاتة ثابت', N'محمد كمال توفيق وهدان', N'محمد كمال توفيق وهدان'),
  (N'عبدالله فرج عبد العزيز صادق', N'محمد صدقى محمود', N'محمد صدقى محمود'),
  (N'محمود عبدالله عبد الغفار عبد الرحمن', N'محمد عبد المقصود محمد عبد المقصود', N'محمد صدقى محمود'),
  (N'محمد حسن بسيونى عطية', N'محمد زهير عبد الحميد سليمان', N'مجدى محمد مشهور'),
  (N'كريم محمود عبد الغنى محمد', N'محمد صدقى محمود', N'محمد صدقى محمود'),
  (N'محمود حسن على حسن', N'عمرو شحاتة ثابت', N'محمد كمال توفيق وهدان'),
  (N'مصطفى حسن رزق سالم نصار', N'اسلام محمد عوض', N'محمد صدقى محمود'),
  (N'محمد مهدى فؤاد', N'اسلام محمد عوض', N'محمد صدقى محمود'),
  (N'ماثيو وليم فهمى عطا الله', N'مينا صبحى صموئيل', N'هانى حسام الدين عبدة'),
  (N'احمد محمد السيد عبد الحميد احمد على', N'محمد صدقى محمود', N'محمد صدقى محمود'),
  (N'مايكل حفظى عيسى', N'عماد شنودة شندى', N'هانى حسام الدين عبدة'),
  (N'احمد انور عبدالعاطى', N'مينا صبحى صموئيل', N'هانى حسام الدين عبدة'),
  (N'محمد احمد عبد السلام جلال', N'مجدى محمد مشهور', N'مجدى محمد مشهور'),
  (N'محمد سعيد رزق ابراهيم', N'اسلام محمد عوض', N'محمد صدقى محمود'),
  (N'محمد عيد احمد احمد البسيونى', N'نادر محمود الصادق', N'محمد كمال توفيق وهدان'),
  (N'ريمون مجدى شاكر', N'محمد صدقى محمود', N'محمد صدقى محمود'),
  (N'ضياء محمد علاء الدين جاد', N'احمد مجدى على رضا عبد السلام', N'مجدى محمد مشهور'),
  (N'ملاك ادوارد وليم بسادة', N'مينا صبحى صموئيل', N'هانى حسام الدين عبدة'),
  (N'شريف محمد عبد الكريم طه', N'احمد مجدى على رضا عبد السلام', N'مجدى محمد مشهور'),
  (N'معاذ عماد عبد الشافى حامد', N'مجدى محمد مشهور', N'مجدى محمد مشهور'),
  (N'محمود محمد جمعه طه', N'نادر محمود الصادق', N'محمد كمال توفيق وهدان'),
  (N'ميسرة ناجى مصطفى محمد', N'مجدى محمد مشهور', N'مجدى محمد مشهور'),
  (N'ابانوب عماد سعد', N'احمد مجدى على رضا عبد السلام', N'مجدى محمد مشهور'),
  (N'السيد عبد الفتاح السيد بحيرى', N'احمد مجدى على رضا عبد السلام', N'مجدى محمد مشهور'),
  (N'محمد عنتر صديق البسيونى', N'احمد مجدى على رضا عبد السلام', N'مجدى محمد مشهور'),
  (N'هانى حسام الدين عبدة', N'حسام ابو المجدى عبد العزيز', N'هانى حسام الدين عبدة'),
  (N'محمد معتوق محمد حسن', N'مينا صبحى صموئيل', N'هانى حسام الدين عبدة'),
  (N'خالد حسن فهمى مرسى', N'على خالد صديق محمد', N'سيف الاسلام محمد عبد الحميد'),
  (N'خليل رضا خليل حسنين', N'حسام ابو المجدى عبد العزيز', N'هانى حسام الدين عبدة'),
  (N'احمد محمد احمد زنباعى', N'عمرو شحاتة ثابت', N'محمد كمال توفيق وهدان'),
  (N'محمد كمال توفيق وهدان', N'محمد كمال توفيق وهدان', N'محمد كمال توفيق وهدان'),
  (N'محمد الامير محمد محمد مبارك الشنتلى', N'عماد شنودة شندى', N'هانى حسام الدين عبدة'),
  (N'محمد عبد المقصود محمد عبد المقصود', N'محمد عبد المقصود محمد عبد المقصود', N'محمد صدقى محمود'),
  (N'احمد عثمان منصور', N'مجدى محمد مشهور', N'مجدى محمد مشهور'),
  (N'محمود ايمن سعد', N'محمد صدقى محمود', N'محمد صدقى محمود'),
  (N'احمد مجدى على رضا عبد السلام', N'احمد مجدى على رضا عبد السلام', N'مجدى محمد مشهور'),
  (N'احمد سعد الدين على', N'مجدى محمد مشهور', N'مجدى محمد مشهور'),
  (N'حسن محمود حسن الشريف', N'عمرو شحاتة ثابت', N'محمد كمال توفيق وهدان'),
  (N'محمد سعيد اسماعيل العزيزى', N'محمد عبد المقصود محمد عبد المقصود', N'محمد صدقى محمود'),
  (N'عبد الدايم محمد عبد الدايم محمد شاهين', N'مجدى محمد مشهور', N'مجدى محمد مشهور'),
  (N'اسلام محمد محمد حميدة', N'حسام ابو المجدى عبد العزيز', N'هانى حسام الدين عبدة'),
  (N'حماده محمد سيد محمد', N'مينا صبحى صموئيل', N'هانى حسام الدين عبدة'),
  (N'ريمون عاطف حليم لطف الله', N'عماد شنودة شندى', N'هانى حسام الدين عبدة'),
  (N'محمد محمد حسن ابو يوسف', N'محمد زهير عبد الحميد سليمان', N'مجدى محمد مشهور'),
  (N'مينا خلف نخله سامر', N'حسام ابو المجدى عبد العزيز', N'هانى حسام الدين عبدة'),
  (N'محمد صلاح سعد محمد السعدنى', N'محمد صدقى محمود', N'محمد صدقى محمود'),
  (N'كريم محمد صالح حسين بدوى', N'محمد عبد المقصود محمد عبد المقصود', N'محمد صدقى محمود'),
  (N'محمد احمد يوسف محمد عوض', N'محمد زهير عبد الحميد سليمان', N'مجدى محمد مشهور'),
  (N'عماد شنودة شندى', N'عماد شنودة شندى', N'هانى حسام الدين عبدة'),
  (N'عبد الرحمن حسين عبد الرحمن حسين', N'على خالد صديق محمد', N'سيف الاسلام محمد عبد الحميد'),
  (N'محمود على حسانين', N'مينا صبحى صموئيل', N'هانى حسام الدين عبدة'),
  (N'حسن عاطف حسن محمد', N'مينا صبحى صموئيل', N'هانى حسام الدين عبدة'),
  (N'محمود عباس احمد عشرى', N'محمد صدقى محمود', N'محمد صدقى محمود'),
  (N'محمد محمد سعيد عبد الفتاح', N'محمد عبد المقصود محمد عبد المقصود', N'محمد صدقى محمود'),
  (N'السيد سليمان سعد', N'نادر محمود الصادق', N'محمد كمال توفيق وهدان'),
  (N'مينا ميلاد بشير', N'مينا صبحى صموئيل', N'هانى حسام الدين عبدة'),
  (N'مجدى محمد مشهور', N'مجدى محمد مشهور', N'مجدى محمد مشهور'),
  (N'محمد عزت فهمى ابراهيم', N'محمد عبد المقصود محمد عبد المقصود', N'محمد صدقى محمود'),
  (N'احمد جلال قرنى احمد', N'حسام ابو المجدى عبد العزيز', N'هانى حسام الدين عبدة'),
  (N'احمد محمد رفعت رشاد الغطاس', N'مجدى محمد مشهور', N'مجدى محمد مشهور'),
  (N'نادر محمود الصادق', N'نادر محمود الصادق', N'محمد كمال توفيق وهدان'),
  (N'احمد اسامة محمد طلبة', N'عماد شنودة شندى', N'هانى حسام الدين عبدة'),
  (N'كيرلس انيس اديب', N'عماد شنودة شندى', N'هانى حسام الدين عبدة'),
  (N'محمد احمد الشيخ عبد الرحمن', N'عمرو شحاتة ثابت', N'محمد كمال توفيق وهدان'),
  (N'محمد نور مختار على', N'حسام ابو المجدى عبد العزيز', N'هانى حسام الدين عبدة'),
  (N'وليد عارف محمد محمد', N'نادر محمود الصادق', N'محمد كمال توفيق وهدان'),
  (N'حسام ابو المجدى عبد العزيز', N'حسام ابو المجدى عبد العزيز', N'هانى حسام الدين عبدة'),
  (N'اسلام محمد عوض', N'اسلام محمد عوض', N'محمد صدقى محمود'),
  (N'مينا صبحى صموئيل', N'مينا صبحى صموئيل', N'هانى حسام الدين عبدة'),
  (N'عمر مصطفى ابراهيم رمضان', N'على خالد صديق محمد', N'سيف الاسلام محمد عبد الحميد'),
  (N'مصطفى حسين حسين سماحة', N'نادر محمود الصادق', N'محمد كمال توفيق وهدان'),
  (N'احمد محمد احمد محمد عبد العال', N'حسام ابو المجدى عبد العزيز', N'هانى حسام الدين عبدة'),
  (N'هارفى سامى عزيز ناشد', N'عماد شنودة شندى', N'هانى حسام الدين عبدة'),
  (N'هشام اسعد سويلم', N'كريم علاء الدين عبد العظيم نوح', N'سيف الاسلام محمد عبد الحميد'),
  (N'محمود ياسين على معوض', N'حسام ابو المجدى عبد العزيز', N'هانى حسام الدين عبدة'),
  (N'عماد حمدى حامد', N'على خالد صديق محمد', N'سيف الاسلام محمد عبد الحميد'),
  (N'السيد عبد الرحمن السيد محمد', N'على خالد صديق محمد', N'سيف الاسلام محمد عبد الحميد'),
  (N'شريف عبد الهادى الشحات', N'كريم علاء الدين عبد العظيم نوح', N'سيف الاسلام محمد عبد الحميد'),
  (N'عبد الحميد كريم عبد الحميد', N'كريم علاء الدين عبد العظيم نوح', N'سيف الاسلام محمد عبد الحميد'),
  (N'محمد عبد الفتاح اسماعيل نصير', N'محمد عبد المقصود محمد عبد المقصود', N'محمد صدقى محمود'),
  (N'كريم علاء الدين عبد العظيم نوح', N'كريم علاء الدين عبد العظيم نوح', N'سيف الاسلام محمد عبد الحميد'),
  (N'على خالد صديق محمد', N'على خالد صديق محمد', N'سيف الاسلام محمد عبد الحميد'),
  (N'محمود عبد النبى محمد', N'كريم علاء الدين عبد العظيم نوح', N'سيف الاسلام محمد عبد الحميد');

DECLARE @RosterKamalUserId INT = (SELECT TOP 1 id FROM dbo.users WHERE username = N'kamal.ops-manager' AND is_deleted = 0);
IF @RosterKamalUserId IS NULL
BEGIN
  INSERT INTO dbo.users (username, password_hash, name_en, name_ar, manager_user_id, is_enabled, is_deleted, created_at)
  VALUES (N'kamal.ops-manager', @RosterManagerPasswordHash, N'Kamal Tawfik Wadan', @RosterKamalName, NULL, 1, 0, SYSDATETIME());
  SET @RosterKamalUserId = SCOPE_IDENTITY();
END
ELSE
BEGIN
  UPDATE dbo.users
  SET name_en = N'Kamal Tawfik Wadan', name_ar = @RosterKamalName, manager_user_id = NULL,
      is_enabled = 1,
      password_hash = CASE WHEN password_hash = N'ops-manager' THEN @RosterManagerPasswordHash ELSE password_hash END,
      updated_at = SYSDATETIME()
  WHERE id = @RosterKamalUserId;
END;

;WITH all_people AS (
  SELECT manager_name_ar AS name_ar, 3 AS account_rank FROM @TechnicalRoster
  UNION ALL SELECT supervisor_name_ar, 2 FROM @TechnicalRoster
  UNION ALL SELECT rep_name_ar, 1 FROM @TechnicalRoster
), ranked_people AS (
  SELECT name_ar, MAX(account_rank) AS account_rank
  FROM all_people
  GROUP BY name_ar
)
SELECT name_ar, CASE account_rank WHEN 3 THEN N'MANAGER' WHEN 2 THEN N'SUPERVISOR' ELSE N'REP' END AS account_type
INTO #ImportedTechnicalRoster
FROM ranked_people;

INSERT INTO dbo.users (username, password_hash, name_en, name_ar, manager_user_id, is_enabled, is_deleted, created_at)
SELECT
  CONCAT(CASE account_type WHEN N'MANAGER' THEN N'tech-manager-' WHEN N'SUPERVISOR' THEN N'tech-supervisor-' ELSE N'tech-rep-' END,
    RIGHT(N'000' + CONVERT(NVARCHAR(10), ROW_NUMBER() OVER (PARTITION BY account_type ORDER BY name_ar)), 3)),
  CASE account_type WHEN N'MANAGER' THEN @RosterManagerPasswordHash WHEN N'SUPERVISOR' THEN @RosterSupervisorPasswordHash ELSE @RosterRepPasswordHash END,
  name_ar, name_ar, NULL, 1, 0, SYSDATETIME()
FROM #ImportedTechnicalRoster AS person
WHERE NOT EXISTS (
  SELECT 1 FROM dbo.users AS existing_user
  WHERE existing_user.name_ar = person.name_ar AND existing_user.is_deleted = 0
);

UPDATE technical_manager
SET manager_user_id = @RosterKamalUserId, updated_at = SYSDATETIME()
FROM dbo.users AS technical_manager
INNER JOIN (SELECT DISTINCT manager_name_ar FROM @TechnicalRoster WHERE manager_name_ar <> @RosterKamalName) AS source
  ON source.manager_name_ar = technical_manager.name_ar
WHERE technical_manager.is_deleted = 0;

;WITH supervisor_mapping AS (
  SELECT DISTINCT supervisor_name_ar, manager_name_ar
  FROM @TechnicalRoster
  WHERE supervisor_name_ar <> manager_name_ar
)
UPDATE supervisor
SET manager_user_id = manager.id, updated_at = SYSDATETIME()
FROM dbo.users AS supervisor
INNER JOIN supervisor_mapping AS mapping ON mapping.supervisor_name_ar = supervisor.name_ar
INNER JOIN dbo.users AS manager ON manager.name_ar = mapping.manager_name_ar AND manager.is_deleted = 0
WHERE supervisor.is_deleted = 0;

;WITH rep_mapping AS (
  SELECT DISTINCT roster.rep_name_ar, roster.supervisor_name_ar
  FROM @TechnicalRoster AS roster
  WHERE NOT EXISTS (SELECT 1 FROM @TechnicalRoster AS supervisor WHERE supervisor.supervisor_name_ar = roster.rep_name_ar)
    AND NOT EXISTS (SELECT 1 FROM @TechnicalRoster AS manager WHERE manager.manager_name_ar = roster.rep_name_ar)
)
UPDATE representative
SET manager_user_id = supervisor.id, updated_at = SYSDATETIME()
FROM dbo.users AS representative
INNER JOIN rep_mapping AS mapping ON mapping.rep_name_ar = representative.name_ar
INNER JOIN dbo.users AS supervisor ON supervisor.name_ar = mapping.supervisor_name_ar AND supervisor.is_deleted = 0
WHERE representative.is_deleted = 0;

;WITH desired_user_roles AS (
  SELECT DISTINCT manager_user.id AS user_id, role_definition.id AS role_id
  FROM @TechnicalRoster AS roster
  INNER JOIN dbo.users AS manager_user ON manager_user.name_ar = roster.manager_name_ar AND manager_user.is_deleted = 0
  INNER JOIN dbo.roles AS role_definition ON role_definition.code = N'TECHNICAL_SUPPORT_MANAGER' AND role_definition.is_deleted = 0
  UNION
  SELECT DISTINCT supervisor_user.id, role_definition.id
  FROM @TechnicalRoster AS roster
  INNER JOIN dbo.users AS supervisor_user ON supervisor_user.name_ar = roster.supervisor_name_ar AND supervisor_user.is_deleted = 0
  INNER JOIN dbo.roles AS role_definition ON role_definition.code = N'TECHNICAL_SUPPORT_SUPERVISOR' AND role_definition.is_deleted = 0
  UNION
  SELECT DISTINCT representative_user.id, role_definition.id
  FROM @TechnicalRoster AS roster
  INNER JOIN dbo.users AS representative_user ON representative_user.name_ar = roster.rep_name_ar AND representative_user.is_deleted = 0
  INNER JOIN dbo.roles AS role_definition ON role_definition.code = N'TECHNICAL_SUPPORT_ENGINEER' AND role_definition.is_deleted = 0
  WHERE NOT EXISTS (SELECT 1 FROM @TechnicalRoster AS supervisor WHERE supervisor.supervisor_name_ar = roster.rep_name_ar)
    AND NOT EXISTS (SELECT 1 FROM @TechnicalRoster AS manager WHERE manager.manager_name_ar = roster.rep_name_ar)
  UNION
  SELECT @RosterKamalUserId, role_definition.id
  FROM dbo.roles AS role_definition
  WHERE role_definition.code = N'OPERATIONAL_MANAGER' AND role_definition.is_deleted = 0
)
MERGE dbo.user_roles AS target
USING desired_user_roles AS source
ON target.user_id = source.user_id AND target.role_id = source.role_id
WHEN MATCHED THEN UPDATE SET is_deleted = 0, deleted_at = NULL, deleted_by = NULL, updated_at = SYSDATETIME()
WHEN NOT MATCHED THEN INSERT (user_id, role_id, is_deleted, created_at)
  VALUES (source.user_id, source.role_id, 0, SYSDATETIME());

DROP TABLE #ImportedTechnicalRoster;
COMMIT TRANSACTION;
GO






CREATE TABLE [role_permissions] (
  [role_id] int NOT NULL,
  [page_id] int NOT NULL,
  [action_id] int NOT NULL,
  [is_deleted] bit NOT NULL DEFAULT (0),
  [created_at] datetime2,
  [created_by] int,
  [updated_at] datetime2,
  [updated_by] int,
  [deleted_by] int,
  [deleted_at] datetime2,
  PRIMARY KEY ([role_id], [page_id], [action_id])
)
GO
    ---> assume that role of id 1 is the system administrator and he has access to everything, so we will insert all the permissions for role of id 1
    ---> full access to everything.
    ---> role of id 1 has access to every page and each action to each page
INSERT INTO role_permissions (role_id, page_id, action_id)
SELECT
    1,
    p.id,
    a.id
FROM pages p
CROSS JOIN actions a
WHERE p.route <> N'/dashboard'
GO
-- Financial history is readable by every active role.
INSERT INTO role_permissions(role_id, page_id, action_id)
SELECT r.id, p.id, a.id FROM roles r CROSS JOIN pages p CROSS JOIN actions a
WHERE p.route = N'/financial-history' AND a.code = N'READ'
  AND r.is_deleted = 0 AND p.is_deleted = 0 AND a.is_deleted = 0
  AND NOT EXISTS (SELECT 1 FROM role_permissions rp WHERE rp.role_id=r.id AND rp.page_id=p.id AND rp.action_id=a.id);
GO
-- This executive page remains exclusive to the Top Management role.
INSERT INTO role_permissions (role_id, page_id, action_id)
SELECT r.id, p.id, a.id
FROM roles r
INNER JOIN pages p ON p.route = N'/dashboard'
INNER JOIN actions a ON a.code = 'READ'
WHERE r.code = 'TOP_MANAGEMENT'
GO
-- System Administrator already receives every permission above; grant the
-- additional report reader access without duplicating that administrator row.
INSERT INTO role_permissions(role_id, page_id, action_id)
SELECT r.id, p.id, a.id
FROM roles r
INNER JOIN pages p ON p.route = N'/contract-contacts-report'
INNER JOIN actions a ON a.code = 'READ'
WHERE r.code = 'TECHNICAL_SUPPORT_MANAGER';
GO
-- Technical-support hierarchy users can read operational reports. The report
-- API applies each user's hierarchy scope; this grants only page READ access.
INSERT INTO role_permissions(role_id, page_id, action_id)
SELECT r.id, p.id, a.id
FROM roles r
INNER JOIN pages p ON p.route = N'/operational-reports'
INNER JOIN actions a ON a.code = 'READ'
WHERE r.code IN (
  'TECHNICAL_SUPPORT_MANAGER',
  'TECHNICAL_SUPPORT_SUPERVISOR',
  'TECHNICAL_SUPPORT_ENGINEER'
)
  AND NOT EXISTS (
    SELECT 1
    FROM role_permissions existing_permission
    WHERE existing_permission.role_id = r.id
      AND existing_permission.page_id = p.id
      AND existing_permission.action_id = a.id
  );
GO
-- Customer/contract account statement is a standalone Reports-module page.
-- Grant its read access to every role that can already read operational reports.
INSERT INTO role_permissions(role_id, page_id, action_id)
SELECT DISTINCT source_permission.role_id, target_page.id, source_permission.action_id
FROM role_permissions source_permission
INNER JOIN pages source_page ON source_page.id = source_permission.page_id AND source_page.route = N'/operational-reports'
INNER JOIN pages target_page ON target_page.route = N'/customer-account-statement'
INNER JOIN actions action_record ON action_record.id = source_permission.action_id AND action_record.code = N'READ'
WHERE source_permission.is_deleted = 0
  AND NOT EXISTS (
    SELECT 1
    FROM role_permissions existing_permission
    WHERE existing_permission.role_id = source_permission.role_id
      AND existing_permission.page_id = target_page.id
      AND existing_permission.action_id = source_permission.action_id
  );
GO
-- Subscription dues is an independent report page. It is intentionally
-- generalized across all active contracts for authorized users.
INSERT INTO role_permissions(role_id, page_id, action_id)
SELECT r.id, p.id, a.id
FROM roles r
INNER JOIN pages p ON p.route = N'/subscription-dues-report'
INNER JOIN actions a ON a.code = 'READ'
WHERE r.code IN (
  'SYSTEM_ADMIN',
  'TECHNICAL_SUPPORT_MANAGER',
  'TECHNICAL_SUPPORT_SUPERVISOR',
  'TECHNICAL_SUPPORT_ENGINEER'
)
  AND NOT EXISTS (
    SELECT 1
    FROM role_permissions existing_permission
    WHERE existing_permission.role_id = r.id
      AND existing_permission.page_id = p.id
      AND existing_permission.action_id = a.id
  );
GO
-- Base read permission for the additional-service request page. Use stable
-- role/page/action codes instead of IDs that can change in a fresh database.
INSERT INTO role_permissions(role_id, page_id, action_id)
SELECT r.id, p.id, a.id
FROM roles r
INNER JOIN pages p ON p.route = N'/add-new-request'
INNER JOIN actions a ON a.code = 'READ'
WHERE r.code IN (
  'OPERATIONAL_MANAGER',
  'TECHNICAL_SUPPORT_MANAGER',
  'TECHNICAL_SUPPORT_SUPERVISOR',
  'TECHNICAL_SUPPORT_ENGINEER',
  'CALL_CENTER'
)
GO

-- Base read permission for the additional-service request page. Use stable
-- role/page/action codes instead of IDs that can change in a fresh database.
INSERT INTO role_permissions(role_id, page_id, action_id)
SELECT r.id, p.id, a.id
FROM roles r
INNER JOIN pages p ON p.route = N'/add-new-request'
INNER JOIN actions a ON a.code = 'CREATE'
WHERE r.code IN (
  'OPERATIONAL_MANAGER',
  'TECHNICAL_SUPPORT_MANAGER',
  'TECHNICAL_SUPPORT_SUPERVISOR',
  'TECHNICAL_SUPPORT_ENGINEER',
  'CALL_CENTER'
)
GO


-- Base read permission for the add new contract  page. Use stable
-- role/page/action codes instead of IDs that can change in a fresh database.
INSERT INTO role_permissions(role_id, page_id, action_id)
SELECT r.id, p.id, a.id
FROM roles r
INNER JOIN pages p ON p.route = N'/add-new-contract'
INNER JOIN actions a ON a.code = 'READ'
WHERE r.code IN (
  'OPERATIONAL_MANAGER',
  'TECHNICAL_SUPPORT_MANAGER',
  'TECHNICAL_SUPPORT_SUPERVISOR',
  'TECHNICAL_SUPPORT_ENGINEER',
  'CALL_CENTER'
)
GO

-- Base read permission for the contract follow up  page. Use stable
-- role/page/action codes instead of IDs that can change in a fresh database.
INSERT INTO role_permissions(role_id, page_id, action_id)
SELECT r.id, p.id, a.id
FROM roles r
INNER JOIN pages p ON p.route = N'/contract-follow-up'
INNER JOIN actions a ON a.code = 'READ'
WHERE r.code IN (
  'OPERATIONAL_MANAGER',
  'TECHNICAL_SUPPORT_MANAGER',
  'TECHNICAL_SUPPORT_SUPERVISOR',
  'TECHNICAL_SUPPORT_ENGINEER',
  'CALL_CENTER'
)

-- Base read permission for the additional services collection. Use stable
-- role/page/action codes instead of IDs that can change in a fresh database.
INSERT INTO role_permissions(role_id, page_id, action_id)
SELECT r.id, p.id, a.id
FROM roles r
INNER JOIN pages p ON p.route = N'/collect-additional-services'
INNER JOIN actions a ON a.code = 'READ'
WHERE r.code IN (
  'OPERATIONAL_MANAGER',
  'TECHNICAL_SUPPORT_MANAGER',
  'TECHNICAL_SUPPORT_SUPERVISOR',
  'TECHNICAL_SUPPORT_ENGINEER'
)
GO
-- Base read permission for remaining joining-fee collection.
INSERT INTO role_permissions(role_id, page_id, action_id)
SELECT r.id, p.id, a.id
FROM roles r
INNER JOIN pages p ON p.route = N'/collect-joining-fees'
INNER JOIN actions a ON a.code = 'READ'
WHERE r.code IN (
  'OPERATIONAL_MANAGER',
  'TECHNICAL_SUPPORT_MANAGER',
  'TECHNICAL_SUPPORT_SUPERVISOR',
  'TECHNICAL_SUPPORT_ENGINEER'
)
GO
-- Operational Manager can review, approve, and reject additional-service requests.
INSERT INTO role_permissions(role_id, page_id, action_id)
SELECT r.id, p.id, a.id
FROM roles r
INNER JOIN pages p ON p.route = N'/additional-service-requests'
INNER JOIN actions a ON a.code IN ('READ', 'WRITE')
WHERE r.code = 'OPERATIONAL_MANAGER';
GO
-- Additional-service request readers can view the detailed report.
INSERT INTO role_permissions(role_id, page_id, action_id)
SELECT r.id, p.id, a.id FROM roles r
INNER JOIN pages p ON p.route = N'/additional-service-requests-report'
INNER JOIN actions a ON a.code = 'READ'
WHERE r.code = 'OPERATIONAL_MANAGER';
GO



CREATE TABLE [statuses] (
  [id] int PRIMARY KEY IDENTITY(1, 1),
  [group_code] varchar(50) NOT NULL,
  [code] varchar(50) NOT NULL,
  [name_en] nvarchar(100) NOT NULL,
  [name_ar] nvarchar(100) NOT NULL,
  [is_deleted] bit NOT NULL DEFAULT (0),
  [created_at] datetime2,
  [created_by] int,
  [updated_at] datetime2,
  [updated_by] int,
  [deleted_by] int,
  [deleted_at] datetime2
)
GO

-- ============================================================
-- CUSTOMER STATUSES
-- ============================================================

INSERT INTO [statuses]
    ([group_code], [code], [name_en], [name_ar])
VALUES
    ('CUSTOMER', 'ACTIVE',   N'Active',    N'نشط'),
    ('CUSTOMER', 'INACTIVE', N'Inactive',  N'غير نشط'),
    ('CUSTOMER', 'SUSPENDED',N'Suspended', N'موقوف')
GO


-- ============================================================
-- CONTRACT STATUSES
-- ============================================================

INSERT INTO [statuses]
    ([group_code], [code], [name_en], [name_ar])
VALUES
    ('CONTRACT', 'PENDING',   N'Pending',   N'قيد الانتظار'),
    ('CONTRACT', 'APPROVED',    N'Approved',    N'تمت الموافقة'),
    ('CONTRACT', 'REJECTED', N'Rejected', N'مرفوض')
GO


-- ============================================================
-- SERVICE REQUEST STATUSES
-- ============================================================

INSERT INTO [statuses]
    ([group_code], [code], [name_en], [name_ar])
VALUES
    ('SERVICE_REQUEST', 'PENDING',   N'Pending',   N'قيد الانتظار'),
    ('SERVICE_REQUEST', 'APPROVED',  N'Approved',  N'تمت الموافقة'),
    ('SERVICE_REQUEST', 'REJECTED',  N'Rejected',  N'مرفوض'),
    ('SERVICE_REQUEST', 'IN_PROGRESS', N'In Progress', N'قيد التنفيذ'),
    ('SERVICE_REQUEST', 'COMPLETED', N'Completed', N'مكتمل'),
    ('SERVICE_REQUEST', 'CANCELLED', N'Cancelled', N'ملغي')
GO


-- ============================================================
-- INVOICE STATUSES
-- ============================================================

INSERT INTO [statuses]
    ([group_code], [code], [name_en], [name_ar])
VALUES
    ('INVOICE', 'DRAFT',     N'Draft',     N'مسودة'),
    ('INVOICE', 'ISSUED',    N'Issued',    N'صادرة'),
    ('INVOICE', 'PARTIAL',   N'Partially Paid', N'مدفوعة جزئياً'),
    ('INVOICE', 'PAID',      N'Paid',      N'مدفوعة'),
    ('INVOICE', 'OVERDUE',   N'Overdue',   N'متأخرة'),
    ('INVOICE', 'CANCELLED', N'Cancelled', N'ملغاة')
GO


-- ============================================================
-- COLLECTION STATUSES
-- ============================================================

INSERT INTO [statuses]
    ([group_code], [code], [name_en], [name_ar])
VALUES
    ('COLLECTION', 'PENDING',  N'Pending',  N'قيد الانتظار'),
    ('COLLECTION', 'CONFIRMED',N'Confirmed', N'مؤكدة'),
    ('COLLECTION', 'TRANSFERRED', N'Transferred', N'تم التحويل'),
    ('COLLECTION', 'CANCELLED', N'Cancelled', N'ملغاة')
GO


-- ============================================================
-- ANNOUNCEMENT STATUSES
-- ============================================================

INSERT INTO [statuses]
    ([group_code], [code], [name_en], [name_ar])
VALUES
    ('ANNOUNCEMENT', 'DRAFT',     N'Draft',     N'مسودة'),
    ('ANNOUNCEMENT', 'PUBLISHED', N'Published', N'منشور'),
    ('ANNOUNCEMENT', 'ARCHIVED',  N'Archived',  N'مؤرشف')
GO



CREATE TABLE [plans] (
  [id] int PRIMARY KEY IDENTITY(1, 1),
  [name_en] nvarchar(100) NOT NULL,
  [name_ar] nvarchar(100) NOT NULL,
  [code] varchar(50) UNIQUE NOT NULL,
  [is_deleted] bit NOT NULL DEFAULT (0),
  [created_by] int NOT NULL,
  [created_at] datetime2 NOT NULL,
  [updated_by] int,
  [updated_at] datetime2,
  [deleted_by] int,
  [deleted_at] datetime2 
)
GO

INSERT INTO [plans]
    ([name_en], [name_ar], [code], [is_deleted], [created_by], [created_at])
VALUES
    (N'Silver', N'فضي', 'SILVER', 0, 1, GETDATE()),
    (N'Gold',   N'ذهبي', 'GOLD',   0, 1, GETDATE())
GO

CREATE TABLE [service_types] (
  [id] int PRIMARY KEY IDENTITY(1, 1),
  [code] varchar(50) UNIQUE NOT NULL,
  [name_en] nvarchar(100) NOT NULL,
  [name_ar] nvarchar(100) NOT NULL,
  [is_deleted] bit NOT NULL DEFAULT (0),
  [created_by] int NOT NULL,
  [created_at] datetime2 NOT NULL,
  [updated_by] int,
  [updated_at] datetime2,
  [deleted_by] int,
  [deleted_at] datetime2
)
GO

INSERT INTO [service_types]
    ([code], [name_en], [name_ar], [is_deleted], [created_by], [created_at])
VALUES
    ('MAIN_INSTALLATION',
     N'Main Unit Installation & Training',
     N'تركيب وتدريب الوحدة الرئيسية',
     0, 1, GETDATE()),

    ('MAIN_MONTHLY_VISIT',
     N'Main Unit Monthly Visit',
     N'زيارة شهرية للوحدة الرئيسية',
     0, 1, GETDATE()),

    ('ADDITIONAL_UNIT_INSTALLATION',
     N'Additional Unit Installation',
     N'تركيب وحدة إضافية',
     0, 1, GETDATE()),

    ('ADDITIONAL_UNIT_MONTHLY',
     N'Additional Unit Monthly Service',
     N'خدمة شهرية للوحدة الإضافية',
     0, 1, GETDATE()),

    ('REPLICATION_DOWNLOAD',
     N'Replication Download',
     N'تحميل التكرار',
     0, 1, GETDATE()),

    ('MONTHLY_REPLICATION',
     N'Monthly Replication',
     N'التكرار الشهري',
     0, 1, GETDATE()),

    ('ANNUAL_VISIT',
     N'Annual Technical Support Visits',
     N'زيارات الدعم الفني السنوية',
     0, 1, GETDATE()),

    ('SOFTWARE_UPDATES',
     N'Software Updates',
     N'تحديثات البرامج',
     0, 1, GETDATE()),

    ('HARDWARE_CHANGE',
     N'Hardware Change',
     N'تغيير الأجهزة',
     0, 1, GETDATE())
GO

 CREATE TABLE services (
    id INT IDENTITY(1, 1) NOT NULL PRIMARY KEY,
    service_type VARCHAR(30) NOT NULL,
    code VARCHAR(80) NOT NULL,
    name_en NVARCHAR(150) NOT NULL,
    name_ar NVARCHAR(150) NOT NULL,
    joining_fee DECIMAL(18, 2) NOT NULL CONSTRAINT DF_services_joining_fee DEFAULT (0),
    subscription_fee DECIMAL(18, 2) NOT NULL CONSTRAINT DF_services_subscription_fee DEFAULT (0),
    is_quantity_based BIT NOT NULL CONSTRAINT DF_services_is_quantity_based DEFAULT (0),
    is_subscription_based BIT NOT NULL CONSTRAINT DF_services_is_subscription_based DEFAULT (0),
    subscription_class VARCHAR(20) NULL,
    billing_type VARCHAR(20) NOT NULL CONSTRAINT DF_services_billing_type DEFAULT ('ONE_TIME'),
    created_at DATETIME2 NOT NULL CONSTRAINT DF_services_created_at DEFAULT (SYSDATETIME()),
    created_by INT NULL,
    updated_at DATETIME2 NULL,
    updated_by INT NULL,
    is_available BIT NOT NULL CONSTRAINT DF_services_is_available DEFAULT (1),
    is_deleted BIT NOT NULL DEFAULT (0),
    deleted_at DATETIME2 NULL,
    deleted_by INT NULL,
    CONSTRAINT UQ_services_code UNIQUE (code),
    CONSTRAINT CK_services_fees_non_negative CHECK (joining_fee >= 0 AND subscription_fee >= 0),
    CONSTRAINT CK_services_billing_type CHECK (billing_type IN ('MONTHLY', 'ONE_TIME')),
    CONSTRAINT CK_services_subscription_class CHECK (subscription_class IS NULL OR subscription_class IN ('MAIN', 'ADDITIONAL'))
  )
  GO

CREATE TABLE dbo.subscription_price_adjustments (
  id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
  effective_year INT NOT NULL,
  increase_percent DECIMAL(5,2) NOT NULL,
  affected_services INT NOT NULL,
  applied_at DATETIME2 NOT NULL CONSTRAINT DF_subscription_price_adjustments_applied_at DEFAULT (SYSDATETIME()),
  CONSTRAINT UQ_subscription_price_adjustments_effective_year UNIQUE (effective_year),
  CONSTRAINT CK_subscription_price_adjustments_percent CHECK (increase_percent > 0),
  CONSTRAINT CK_subscription_price_adjustments_affected_services CHECK (affected_services >= 0)
)
GO


INSERT INTO services (
    service_type,
    code,
    name_en,
    name_ar,
    joining_fee,
    subscription_fee,
    is_quantity_based,
    is_subscription_based,
    subscription_class,
    billing_type
)
VALUES
-- Additional services (One-Time)
(
    'ADDITIONAL_SERVICE',
    'ADDITIONAL_UNIT',
    'Additional Unit',
    N'وحدة إضافية',
    4000.00, 0.00, 1, 0, NULL, 'ONE_TIME'
),

-- Additional service: Replication (One-Time)
(
    'ADDITIONAL_SERVICE',
    'REPLICATION_SERVICE',
    'Replication Service',
    N'خدمة الreplication',
    500.00, 0.00, 0, 0, NULL, 'ONE_TIME'
),
(
    'ADDITIONAL_SERVICE',
    'HARD_DISK_REPLACEMENT',
    'Hard Disk Replacement',
    N'استبدال الhard disk',
    1500.00, 0.00, 0, 0, NULL, 'ONE_TIME'
),
(
    'ADDITIONAL_SERVICE',
    'INVENTORY_COUNT_SERVICE',
    'Inventory Count Service',
    N'خدمة جرد المخزون',
    1200.00, 0.00, 0, 0, NULL, 'ONE_TIME'
),

-- Hardware (One-Time)
(
    'HARDWARE',
    'BARCODE_LABEL_PRINTER',
    'Barcode Label Printer',
    N'طابعة ملصقات باركود',
    4800.00, 0.00, 1, 0, NULL, 'ONE_TIME'
),
(
    'HARDWARE',
    'BARCODE_SCANNER',
    'Barcode Scanner',
    N'قارئ باركود',
    1850.00, 0.00, 1, 0, NULL, 'ONE_TIME'
),
(
    'HARDWARE',
    'CASH_DRAWER',
    'Cash Drawer',
    N'درج نقدية',
    1450.00, 0.00, 1, 0, NULL, 'ONE_TIME'
),
(
    'HARDWARE',
    'LED_SCREEN',
    'LED Customer Display',
    N'شاشة عرض LED',
    6200.00, 0.00, 1, 0, NULL, 'ONE_TIME'
),
(
    'HARDWARE',
    'RECEIPT_PRINTER',
    'Receipt Printer',
    N'طابعة إيصالات',
    3200.00, 0.00, 1, 0, NULL, 'ONE_TIME'
),

-- Joining Fee (One-Time)
(
    'SERVICE',
    'JOINING_FEE',
    'Joining Fee',
    N'رسوم الانضمام',
    10000.00, 0.00, 0, 0, NULL, 'ONE_TIME'
),

-- Monthly Subscriptions
(
    'SUBSCRIPTION',
    'SILVER',
    'Silver Subscription',
    N'الاشتراك الفضي',
    0.00, 500.00, 0, 1, 'MAIN', 'MONTHLY'
),
(
    'SUBSCRIPTION',
    'GOLD',
    'Gold Subscription',
    N'الاشتراك الذهبي',
    0.00, 600.00, 0, 1, 'MAIN', 'MONTHLY'
),
(
    'SUBSCRIPTION',
    'ADDITIONAL_UNIT_SUBSCRIPTION',
    'Additional Unit Subscription',
    N'اشتراك الوحدة الإضافية',
    0.00, 100.00, 0, 1, 'ADDITIONAL', 'MONTHLY'
),
(
    'SUBSCRIPTION',
    'REPLICATION_SUBSCRIPTION',
    'Replication Subscription',
    N'اشتراك خدمة الreplication',
    0.00, 250.00, 0, 1, 'ADDITIONAL', 'MONTHLY'
);
GO

CREATE TABLE [payment_methods] (
  [id] int PRIMARY KEY IDENTITY(1, 1),
  [name_en] nvarchar(100) UNIQUE NOT NULL,
  [name_ar] nvarchar(100) UNIQUE NOT NULL,
  [code] varchar(50) UNIQUE NOT NULL,
  [is_deleted] bit NOT NULL DEFAULT (0),
  [created_at] datetime2,
  [created_by] int,
  [updated_at] datetime2,
  [updated_by] int,
  [deleted_at] datetime2,
  [deleted_by] integer
)
GO

INSERT INTO [payment_methods]
    ([name_en], [name_ar], [code], [created_at], [created_by])
VALUES
    (N'Cash', N'نقدي', 'CASH', SYSDATETIME(), 1),
    (N'Bank Transfer', N'تحويل بنكي', 'BANK_TRANSFER', SYSDATETIME(), 1),
    (N'Cheque', N'شيك', 'CHEQUE', SYSDATETIME(), 1),
    ('Instapay', N'إنستاباي', 'INSTAPAY', SYSDATETIME(), 1),
    ('Paysky',N'بايسكاي','PAYSKY',SYSDATETIME(),1)
GO

CREATE TABLE [programs] (
  [id] int PRIMARY KEY IDENTITY(1, 1),
  [name_en] nvarchar(100) UNIQUE NOT NULL,
  [name_ar] nvarchar(100) UNIQUE NOT NULL,
  [code] varchar(50) UNIQUE NOT NULL,
  [is_deleted] bit NOT NULL DEFAULT (0),
  [created_at] datetime2 NOT NULL,
  [created_by] int NOT NULL,
  [updated_at] datetime2,
  [updated_by] int,
  [deleted_at] datetime2,
  [deleted_by] integer
)
GO

INSERT INTO [programs]
    ([name_en], [name_ar], [code], [created_at], [created_by])
VALUES
    (N'E-Plus', N'E-Plus', 'E_PLUS', SYSDATETIME(), 1),
    (N'E-Chain', N'E-Chain', 'E_CHAIN', SYSDATETIME(), 1)
GO

CREATE TABLE [customer_types] (
  [id] integer PRIMARY KEY IDENTITY(1, 1),
  [name_en] varchar(100) NOT NULL,
  [name_ar] nvarchar(100) NOT NULL,
  [code] varchar(50) UNIQUE NOT NULL,
  [is_deleted] bit NOT NULL DEFAULT (0),
  [created_at] datetime2,
  [created_by] int,
  [updated_at] datetime2,
  [updated_by] int
)
GO

INSERT INTO customer_types (
    name_en,
    name_ar,
    code,
    created_at,
    created_by
)
VALUES
(
    'Pharmaceutical',
    N'صيدليات',
    'PHARMACEUTICAL',
    GETDATE(),
    1
),
(
    'Commercial',
    N'تجاري',
    'COMMERCIAL',
    GETDATE(),
    1
);
GO

CREATE TABLE [customers] (
  [id] integer PRIMARY KEY IDENTITY(1, 1),
  [name_en] nvarchar(100) NULL, -- legacy compatibility only; new customers use name_ar
  [name_ar] nvarchar(100) NOT NULL,
  -- Contract ID is the only customer-facing identifier for contract workflows.
  -- This legacy field is intentionally optional for non-contract customer records.
  [code] bigint NULL,
  [customer_type_id] integer NOT NULL,
  [status_id] integer NOT NULL,
  [credit] decimal(18,2) NOT NULL DEFAULT (0),
  [structure] varchar(20) NOT NULL,
  [parent_customer_id] integer NULL,
  [tax_registration_type] varchar(20) NOT NULL CONSTRAINT DF_customers_tax_registration_type DEFAULT ('TAX_NUMBER'),
  [tax_number] varchar(50) NULL,
  [tax_exemption_national_id] varchar(14) NULL,
  [tax_exemption_comment] nvarchar(1000) NULL,
  [registration_number] varchar(50) NOT NULL UNIQUE,
  [license_number] varchar(50) NOT NULL UNIQUE,
  CONSTRAINT CK_customers_tax_registration CHECK (
    ([tax_registration_type] = 'TAX_NUMBER' AND [tax_number] IS NOT NULL AND LEN(LTRIM(RTRIM([tax_number]))) = 9 AND [tax_exemption_national_id] IS NULL AND [tax_exemption_comment] IS NULL)
    OR
    ([tax_registration_type] = 'NATIONAL_ID' AND [tax_number] IS NULL AND [tax_exemption_national_id] IS NOT NULL AND LEN(LTRIM(RTRIM([tax_exemption_national_id]))) = 14 AND LEN(LTRIM(RTRIM([tax_exemption_comment]))) >= 3)
  ),
  [created_at] datetime2,
  [created_by] integer,
  [updated_at] datetime2,
  [updated_by] integer,
  [is_deleted] bit NOT NULL DEFAULT (0),
  [deleted_at] datetime2,
  [deleted_by] integer
)
GO

CREATE TABLE commercial_activities (
    id INT IDENTITY(1,1) PRIMARY KEY,
    code VARCHAR(50) NOT NULL UNIQUE,
    name_ar NVARCHAR(100) NOT NULL,
    name_en NVARCHAR(100) NOT NULL,
    is_active BIT NOT NULL DEFAULT 1
)
GO

ALTER TABLE customers
    ADD commercial_activity_id INT NULL
  GO

  ALTER TABLE customers
ADD CONSTRAINT FK_Customers_CommercialActivity
FOREIGN KEY (commercial_activity_id)
REFERENCES commercial_activities(id)
GO

INSERT INTO commercial_activities (code, name_ar, name_en)
VALUES
('SUPERMARKET', N'سوبر ماركت', N'Supermarket'),
('MINI_MARKET', N'ميني ماركت', N'Mini Market'),
('HYPERMARKET', N'هايبر ماركت', N'Hypermarket'),
('GROCERY', N'بقالة', N'Grocery Store'),
('RESTAURANT', N'مطعم', N'Restaurant'),
('CAFE', N'كافيه', N'Cafe'),
('BAKERY', N'مخبز', N'Bakery'),
('SWEETS', N'حلواني', N'Sweets Shop'),
('CLOTHING', N'محل ملابس', N'Clothing Store'),
('SHOES', N'محل أحذية', N'Shoe Store'),
('ELECTRONICS', N'إلكترونيات', N'Electronics Store'),
('MOBILE', N'محل موبايلات', N'Mobile Store'),
('COSMETICS', N'مستحضرات تجميل', N'Cosmetics Store'),
('PERFUMES', N'محل عطور', N'Perfume Store'),
('HOUSEWARES', N'أدوات منزلية', N'Housewares Store'),
('BOOKSTORE', N'مكتبة', N'Bookstore'),
('AUTO_PARTS', N'قطع غيار سيارات', N'Auto Parts Store'),
('MEDICAL_SUPPLIES', N'مستلزمات طبية', N'Medical Supplies'),
('WHOLESALE', N'تجارة جملة', N'Wholesale'),
('OTHER', N'أخرى', N'Other')
GO

CREATE UNIQUE INDEX UX_customers_tax_number_present
  ON [customers]([tax_number])
  WHERE [tax_number] IS NOT NULL;
GO

CREATE TABLE [customer_documents] (
  [id] integer PRIMARY KEY IDENTITY(1, 1),
  [customer_id] integer NOT NULL,
  [type] varchar(50) NOT NULL,
  [file_name] nvarchar(255),
  [file_path] nvarchar(500),
  [created_at] datetime2,
  [created_by] integer,
  [updated_at] datetime2,
  [updated_by] integer,
  [is_deleted] bit NOT NULL DEFAULT (0),
  [deleted_at] datetime2,
  [deleted_by] integer
)
GO

CREATE TABLE [contacts] (
  [id] integer PRIMARY KEY IDENTITY(1, 1),
  [name_en] nvarchar(255) NULL,
  [name_ar] nvarchar(255) NOT NULL,
  [contact_type] nvarchar(255) NOT NULL,
  [national_id] varchar(50) NOT NULL UNIQUE,
  [email] varchar(255) NULL,
  [created_at] datetime2,
  [created_by] int,
  [updated_at] datetime2,
  [updated_by] integer,
  [is_deleted] bit NOT NULL DEFAULT (0),
  [deleted_at] datetime2,
  [deleted_by] integer
)
GO

CREATE TABLE [contact_phones] (
  [id] integer PRIMARY KEY IDENTITY(1, 1),
  [contact_id] integer NOT NULL,
  [phone_number] varchar(30) NOT NULL UNIQUE,
  [phone_type] nvarchar(20) NOT NULL,
  [is_primary] bit NOT NULL DEFAULT (0),
  [is_deleted] bit NOT NULL DEFAULT (0),
  [created_at] datetime2,
  [created_by] int,
  [updated_at] datetime2,
  [updated_by] int,
  [deleted_at] datetime2,
  [deleted_by] int
)
GO

CREATE TABLE [customer_contacts] (
  [id] integer PRIMARY KEY IDENTITY(1, 1),
  [customer_id] integer NOT NULL,
  [contact_id] integer NOT NULL,
  [is_deleted] bit NOT NULL DEFAULT (0),
  [created_at] datetime2,
  [created_by] int,
  [updated_at] datetime2,
  [updated_by] int,
  [deleted_at] datetime2,
  [deleted_by] int
)
GO

-- CREATE TABLE [governorates] (
--   [id] integer PRIMARY KEY IDENTITY(1, 1),
--   [name_en] nvarchar(100),
--   [name_ar] nvarchar(100)
-- )
-- GO
-- INSERT INTO governorates (name_ar, name_en) VALUES
-- (N'القاهرة', 'Cairo'),
-- ( N'الجيزة', 'Giza'),
-- (N'الأسكندرية', 'Alexandria'),
-- ( N'الدقهلية', 'Dakahlia'),
-- ( N'البحر الأحمر', 'Red Sea'),
-- ( N'البحيرة', 'Beheira'),
-- ( N'الفيوم', 'Fayoum'),
-- ( N'الغربية', 'Gharbiya'),
-- ( N'الإسماعلية', 'Ismailia'),
-- ( N'المنوفية', 'Menofia'),
-- ( N'المنيا', 'Minya'),
-- ( N'القليوبية', 'Qaliubiya'),
-- ( N'الوادي الجديد', 'New Valley'),
-- ( N'السويس', 'Suez'),
-- (N'اسوان', 'Aswan'),
-- (N'اسيوط', 'Assiut'),
-- (N'بني سويف', 'Beni Suef'),
-- (N'بورسعيد', 'Port Said'),
-- (N'دمياط', 'Damietta'),
-- (N'الشرقية', 'Sharkia'),
-- (N'جنوب سيناء', 'South Sinai'),
-- (N'كفر الشيخ', 'Kafr Al sheikh'),
-- (N'مطروح', 'Matrouh'),
-- (N'الأقصر', 'Luxor'),
-- (N'قنا', 'Qena'),
-- (N'شمال سيناء', 'North Sinai'),
-- (N'سوهاج', 'Sohag')
-- GO

-- CREATE TABLE [cities] (
--   [id] integer PRIMARY KEY IDENTITY(1, 1),
--   [governorate_id] integer NOT NULL,
--   [name_en] varchar(100),
--   [name_ar] varchar(100),
--   [is_deleted] bit NOT NULL DEFAULT (0),
--   [created_at] datetime2,
--   [created_by] int,
--   [updated_at] datetime2,
--   [updated_by] int,
--   [deleted_at] datetime2,
--   [deleted_by] int
-- )
-- GO

-- INSERT INTO [cities] ([governorate_id], [name_ar], [name_en]) VALUES

-- /* Start Cairo ID:1 */
-- (1, N'15 مايو', N'15 May'),
-- (1, N'الازبكية', N'Al Azbakeyah'),
-- (1, N'البساتين', N'Al Basatin'),
-- (1, N'التبين', N'Tebin'),
-- (1, N'الخليفة', N'El-Khalifa'),
-- (1, N'الدراسة', N'El darrasa'),
-- (1, N'الدرب الاحمر', N'Aldarb Alahmar'),
-- (1, N'الزاوية الحمراء', N'Zawya al-Hamra'),
-- (1, N'الزيتون', N'El-Zaytoun'),
-- (1, N'الساحل', N'Sahel'),
-- (1, N'السلام', N'El Salam'),
-- (1, N'السيدة زينب', N'Sayeda Zeinab'),
-- (1, N'الشرابية', N'El Sharabeya'),
-- (1, N'مدينة الشروق', N'Shorouk'),
-- (1, N'الظاهر', N'El Daher'),
-- (1, N'العتبة', N'Ataba'),
-- (1, N'القاهرة الجديدة', N'New Cairo'),
-- (1, N'المرج', N'El Marg'),
-- (1, N'عزبة النخل', N'Ezbet el Nakhl'),
-- (1, N'المطرية', N'Matareya'),
-- (1, N'المعادى', N'Maadi'),
-- (1, N'المعصرة', N'Maasara'),
-- (1, N'المقطم', N'Mokattam'),
-- (1, N'المنيل', N'Manyal'),
-- (1, N'الموسكى', N'Mosky'),
-- (1, N'النزهة', N'Nozha'),
-- (1, N'الوايلى', N'Waily'),
-- (1, N'باب الشعرية', N'Bab al-Shereia'),
-- (1, N'بولاق', N'Bolaq'),
-- (1, N'جاردن سيتى', N'Garden City'),
-- (1, N'حدائق القبة', N'Hadayek El-Kobba'),
-- (1, N'حلوان', N'Helwan'),
-- (1, N'دار السلام', N'Dar Al Salam'),
-- (1, N'شبرا', N'Shubra'),
-- (1, N'طره', N'Tura'),
-- (1, N'عابدين', N'Abdeen'),
-- (1, N'عباسية', N'Abaseya'),
-- (1, N'عين شمس', N'Ain Shams'),
-- (1, N'مدينة نصر', N'Nasr City'),
-- (1, N'مصر الجديدة', N'New Heliopolis'),
-- (1, N'مصر القديمة', N'Masr Al Qadima'),
-- (1, N'منشية ناصر', N'Mansheya Nasir'),
-- (1, N'مدينة بدر', N'Badr City'),
-- (1, N'مدينة العبور', N'Obour City'),
-- (1, N'وسط البلد', N'Cairo Downtown'),
-- (1, N'الزمالك', N'Zamalek'),
-- (1, N'قصر النيل', N'Kasr El Nile'),
-- (1, N'الرحاب', N'Rehab'),
-- (1, N'القطامية', N'Katameya'),
-- (1, N'مدينتي', N'Madinty'),
-- (1, N'روض الفرج', N'Rod Alfarag'),
-- (1, N'شيراتون', N'Sheraton'),
-- (1, N'الجمالية', N'El-Gamaleya'),
-- (1, N'العاشر من رمضان', N'10th of Ramadan City'),
-- (1, N'الحلمية', N'Helmeyat Alzaytoun'),
-- (1, N'النزهة الجديدة', N'New Nozha'),
-- (1, N'العاصمة الإدارية', N'Capital New'),
-- /* End Cairo ID:1 */

-- /* Start Giza ID:2 */
-- (2, N'الجيزة', N'Giza'),
-- (2, N'السادس من أكتوبر', N'Sixth of October'),
-- (2, N'الشيخ زايد', N'Cheikh Zayed'),
-- (2, N'الحوامدية', N'Hawamdiyah'),
-- (2, N'البدرشين', N'Al Badrasheen'),
-- (2, N'الصف', N'Saf'),
-- (2, N'أطفيح', N'Atfih'),
-- (2, N'العياط', N'Al Ayat'),
-- (2, N'الباويطي', N'Al-Bawaiti'),
-- (2, N'منشأة القناطر', N'ManshiyetAl Qanater'),
-- (2, N'أوسيم', N'Oaseem'),
-- (2, N'كرداسة', N'Kerdasa'),
-- (2, N'أبو النمرس', N'Abu Nomros'),
-- (2, N'كفر غطاطي', N'Kafr Ghati'),
-- (2, N'منشأة البكاري', N'Manshiyet Al Bakari'),
-- (2, N'الدقى', N'Dokki'),
-- (2, N'العجوزة', N'Agouza'),
-- (2, N'الهرم', N'Haram'),
-- (2, N'الوراق', N'Warraq'),
-- (2, N'امبابة', N'Imbaba'),
-- (2, N'بولاق الدكرور', N'Boulaq Dakrour'),
-- (2, N'الواحات البحرية', N'Al Wahat Al Baharia'),
-- (2, N'العمرانية', N'Omraneya'),
-- (2, N'المنيب', N'Moneeb'),
-- (2, N'بين السرايات', N'Bin Alsarayat'),
-- (2, N'الكيت كات', N'Kit Kat'),
-- (2, N'المهندسين', N'Mohandessin'),
-- (2, N'فيصل', N'Faisal'),
-- (2, N'أبو رواش', N'Abu Rawash'),
-- (2, N'حدائق الأهرام', N'Hadayek Alahram'),
-- (2, N'الحرانية', N'Haraneya'),
-- (2, N'حدائق اكتوبر', N'Hadayek October'),
-- (2, N'صفط اللبن', N'Saft Allaban'),
-- (2, N'القرية الذكية', N'Smart Village'),
-- (2, N'ارض اللواء', N'Ard Ellwaa'),
-- /* End Giza ID:2 */

-- /* Start Alexandria ID:3 */
-- (3, N'ابو قير', N'Abu Qir'),
-- (3, N'الابراهيمية', N'Al Ibrahimeyah'),
-- (3, N'الأزاريطة', N'Azarita'),
-- (3, N'الانفوشى', N'Anfoushi'),
-- (3, N'الدخيلة', N'Dekheila'),
-- (3, N'السيوف', N'El Soyof'),
-- (3, N'العامرية', N'Ameria'),
-- (3, N'اللبان', N'El Labban'),
-- (3, N'المفروزة', N'Al Mafrouza'),
-- (3, N'المنتزه', N'El Montaza'),
-- (3, N'المنشية', N'Mansheya'),
-- (3, N'الناصرية', N'Naseria'),
-- (3, N'امبروزو', N'Ambrozo'),
-- (3, N'باب شرق', N'Bab Sharq'),
-- (3, N'برج العرب', N'Bourj Alarab'),
-- (3, N'ستانلى', N'Stanley'),
-- (3, N'سموحة', N'Smouha'),
-- (3, N'سيدى بشر', N'Sidi Bishr'),
-- (3, N'شدس', N'Shads'),
-- (3, N'غيط العنب', N'Gheet Alenab'),
-- (3, N'فلمينج', N'Fleming'),
-- (3, N'فيكتوريا', N'Victoria'),
-- (3, N'كامب شيزار', N'Camp Shizar'),
-- (3, N'كرموز', N'Karmooz'),
-- (3, N'محطة الرمل', N'Mahta Alraml'),
-- (3, N'مينا البصل', N'Mina El-Basal'),
-- (3, N'العصافرة', N'Asafra'),
-- (3, N'العجمي', N'Agamy'),
-- (3, N'بكوس', N'Bakos'),
-- (3, N'بولكلي', N'Boulkly'),
-- (3, N'كليوباترا', N'Cleopatra'),
-- (3, N'جليم', N'Glim'),
-- (3, N'المعمورة', N'Al Mamurah'),
-- (3, N'المندرة', N'Al Mandara'),
-- (3, N'محرم بك', N'Moharam Bek'),
-- (3, N'الشاطبي', N'Elshatby'),
-- (3, N'سيدي جابر', N'Sidi Gaber'),
-- (3, N'الساحل الشمالي', N'North Coast/sahel'),
-- (3, N'الحضرة', N'Alhadra'),
-- (3, N'العطارين', N'Alattarin'),
-- (3, N'سيدي كرير', N'Sidi Kerir'),
-- (3, N'الجمرك', N'Elgomrok'),
-- (3, N'المكس', N'Al Max'),
-- (3, N'مارينا', N'Marina'),
-- /* End Alexandria ID:3 */

-- /* Start Dakahlia ID:4 */
-- (4, N'المنصورة', N'Mansoura'),
-- (4, N'طلخا', N'Talkha'),
-- (4, N'ميت غمر', N'Mitt Ghamr'),
-- (4, N'دكرنس', N'Dekernes'),
-- (4, N'أجا', N'Aga'),
-- (4, N'منية النصر', N'Menia El Nasr'),
-- (4, N'السنبلاوين', N'Sinbillawin'),
-- (4, N'الكردي', N'El Kurdi'),
-- (4, N'بني عبيد', N'Bani Ubaid'),
-- (4, N'المنزلة', N'Al Manzala'),
-- (4, N'تمي الأمديد', N'tami al''amdid'),
-- (4, N'الجمالية', N'aljamalia'),
-- (4, N'شربين', N'Sherbin'),
-- (4, N'المطرية', N'Mataria'),
-- (4, N'بلقاس', N'Belqas'),
-- (4, N'ميت سلسيل', N'Meet Salsil'),
-- (4, N'جمصة', N'Gamasa'),
-- (4, N'محلة دمنة', N'Mahalat Damana'),
-- (4, N'نبروه', N'Nabroh'),
-- /* End Dakahlia ID:4 */

-- /* Start Red Sea ID:5 */
-- (5, N'الغردقة', N'Hurghada'),
-- (5, N'رأس غارب', N'Ras Ghareb'),
-- (5, N'سفاجا', N'Safaga'),
-- (5, N'القصير', N'El Qusiar'),
-- (5, N'مرسى علم', N'Marsa Alam'),
-- (5, N'الشلاتين', N'Shalatin'),
-- (5, N'حلايب', N'Halaib'),
-- (5, N'الدهار', N'Aldahar'),
-- /* End Red Sea ID:5 */

-- /* Start Beheira ID:6 */
-- (6, N'دمنهور', N'Damanhour'),
-- (6, N'كفر الدوار', N'Kafr El Dawar'),
-- (6, N'رشيد', N'Rashid'),
-- (6, N'إدكو', N'Edco'),
-- (6, N'أبو المطامير', N'Abu al-Matamir'),
-- (6, N'أبو حمص', N'Abu Homs'),
-- (6, N'الدلنجات', N'Delengat'),
-- (6, N'المحمودية', N'Mahmoudiyah'),
-- (6, N'الرحمانية', N'Rahmaniyah'),
-- (6, N'إيتاي البارود', N'Itai Baroud'),
-- (6, N'حوش عيسى', N'Housh Eissa'),
-- (6, N'شبراخيت', N'Shubrakhit'),
-- (6, N'كوم حمادة', N'Kom Hamada'),
-- (6, N'بدر', N'Badr'),
-- (6, N'وادي النطرون', N'Wadi Natrun'),
-- (6, N'النوبارية الجديدة', N'New Nubaria'),
-- (6, N'النوبارية', N'Alnoubareya'),
-- /* End Beheira ID:6 */

-- /* Start Fayoum ID:7 */
-- (7, N'الفيوم', N'Fayoum'),
-- (7, N'الفيوم الجديدة', N'Fayoum El Gedida'),
-- (7, N'طامية', N'Tamiya'),
-- (7, N'سنورس', N'Snores'),
-- (7, N'إطسا', N'Etsa'),
-- (7, N'إبشواي', N'Epschway'),
-- (7, N'يوسف الصديق', N'Yusuf El Sediaq'),
-- (7, N'الحادقة', N'Hadqa'),
-- (7, N'اطسا', N'Atsa'),
-- (7, N'الجامعة', N'Algamaa'),
-- (7, N'السيالة', N'Sayala'),
-- /* End Fayoum ID:7 */

-- /* Start Gharbia ID:8 */
-- (8, N'طنطا', N'Tanta'),
-- (8, N'المحلة الكبرى', N'Al Mahalla Al Kobra'),
-- (8, N'كفر الزيات', N'Kafr El Zayat'),
-- (8, N'زفتى', N'Zefta'),
-- (8, N'السنطة', N'El Santa'),
-- (8, N'قطور', N'Qutour'),
-- (8, N'بسيون', N'Basion'),
-- (8, N'سمنود', N'Samannoud'),
-- /* End Gharbia ID:8 */

-- /* Start Ismailia ID:9 */
-- (9, N'الإسماعيلية', N'Ismailia'),
-- (9, N'فايد', N'Fayed'),
-- (9, N'القنطرة شرق', N'Qantara Sharq'),
-- (9, N'القنطرة غرب', N'Qantara Gharb'),
-- (9, N'التل الكبير', N'El Tal El Kabier'),
-- (9, N'أبو صوير', N'Abu Sawir'),
-- (9, N'القصاصين الجديدة', N'Kasasien El Gedida'),
-- (9, N'نفيشة', N'Nefesha'),
-- (9, N'الشيخ زايد', N'Sheikh Zayed'),
-- /* End Ismailia ID:9 */

-- /* Start Monufya ID:10 */
-- (10, N'شبين الكوم', N'Shbeen El Koom'),
-- (10, N'مدينة السادات', N'Sadat City'),
-- (10, N'منوف', N'Menouf'),
-- (10, N'سرس الليان', N'Sars El-Layan'),
-- (10, N'أشمون', N'Ashmon'),
-- (10, N'الباجور', N'Al Bagor'),
-- (10, N'قويسنا', N'Quesna'),
-- (10, N'بركة السبع', N'Berkat El Saba'),
-- (10, N'تلا', N'Tala'),
-- (10, N'الشهداء', N'Al Shohada'),
-- /* Start Monufya ID:10 */

-- /* Start Minya ID:11 */
-- (11, N'المنيا', N'Minya'),
-- (11, N'المنيا الجديدة', N'Minya El Gedida'),
-- (11, N'العدوة', N'El Adwa'),
-- (11, N'مغاغة', N'Magagha'),
-- (11, N'بني مزار', N'Bani Mazar'),
-- (11, N'مطاي', N'Mattay'),
-- (11, N'سمالوط', N'Samalut'),
-- (11, N'المدينة الفكرية', N'Madinat El Fekria'),
-- (11, N'ملوي', N'Meloy'),
-- (11, N'دير مواس', N'Deir Mawas'),
-- (11, N'ابو قرقاص', N'Abu Qurqas'),
-- (11, N'ارض سلطان', N'Ard Sultan'),
-- /* End Minya ID:11 */

-- /* Start Qalubia ID:12 */
-- (12, N'بنها', N'Banha'),
-- (12, N'قليوب', N'Qalyub'),
-- (12, N'شبرا الخيمة', N'Shubra Al Khaimah'),
-- (12, N'القناطر الخيرية', N'Al Qanater Charity'),
-- (12, N'الخانكة', N'Khanka'),
-- (12, N'كفر شكر', N'Kafr Shukr'),
-- (12, N'طوخ', N'Tukh'),
-- (12, N'قها', N'Qaha'),
-- (12, N'العبور', N'Obour'),
-- (12, N'الخصوص', N'Khosous'),
-- (12, N'شبين القناطر', N'Shibin Al Qanater'),
-- (12, N'مسطرد', N'Mostorod'),
-- /* End Qalubia ID:12 */

-- /* Start New Valley ID:13 */
-- (13, N'الخارجة', N'El Kharga'),
-- (13, N'باريس', N'Paris'),
-- (13, N'موط', N'Mout'),
-- (13, N'الفرافرة', N'Farafra'),
-- (13, N'بلاط', N'Balat'),
-- (13, N'الداخلة', N'Dakhla'),
-- /* End New Valley ID:13 */

-- /* Start South Sinai ID:14 */
-- (14, N'السويس', N'Suez'),
-- (14, N'الجناين', N'Alganayen'),
-- (14, N'عتاقة', N'Ataqah'),
-- (14, N'العين السخنة', N'Ain Sokhna'),
-- (14, N'فيصل', N'Faysal'),
-- /* End South Sinai ID:14 */

-- /* Start Aswan ID:15 */
-- (15, N'أسوان', N'Aswan'),
-- (15, N'أسوان الجديدة', N'Aswan El Gedida'),
-- (15, N'دراو', N'Drau'),
-- (15, N'كوم أمبو', N'Kom Ombo'),
-- (15, N'نصر النوبة', N'Nasr Al Nuba'),
-- (15, N'كلابشة', N'Kalabsha'),
-- (15, N'إدفو', N'Edfu'),
-- (15, N'الرديسية', N'Al-Radisiyah'),
-- (15, N'البصيلية', N'Al Basilia'),
-- (15, N'السباعية', N'Al Sibaeia'),
-- (15, N'ابوسمبل السياحية', N'Abo Simbl Al Siyahia'),
-- (15, N'مرسى علم', N'Marsa Alam'),
-- /* End Aswan ID:15 */

-- /* Start Assiut ID:16 */
-- (16, N'أسيوط', N'Assiut'),
-- (16, N'أسيوط الجديدة', N'Assiut El Gedida'),
-- (16, N'ديروط', N'Dayrout'),
-- (16, N'منفلوط', N'Manfalut'),
-- (16, N'القوصية', N'Qusiya'),
-- (16, N'أبنوب', N'Abnoub'),
-- (16, N'أبو تيج', N'Abu Tig'),
-- (16, N'الغنايم', N'El Ghanaim'),
-- (16, N'ساحل سليم', N'Sahel Selim'),
-- (16, N'البداري', N'El Badari'),
-- (16, N'صدفا', N'Sidfa'),
-- /* End Assiut ID:16 */

-- /* Start Bani Sweif ID:17 */
-- (17, N'بني سويف', N'Bani Sweif'),
-- (17, N'بني سويف الجديدة', N'Beni Suef El Gedida'),
-- (17, N'الواسطى', N'Al Wasta'),
-- (17, N'ناصر', N'Naser'),
-- (17, N'إهناسيا', N'Ehnasia'),
-- (17, N'ببا', N'beba'),
-- (17, N'الفشن', N'Fashn'),
-- (17, N'سمسطا', N'Somasta'),
-- (17, N'الاباصيرى', N'Alabbaseri'),
-- (17, N'مقبل', N'Mokbel'),
-- /* End Bani Sweif ID:17 */

-- /* Start PorSaid ID:18 */
-- (18, N'بورسعيد', N'PorSaid'),
-- (18, N'بورفؤاد', N'Port Fouad'),
-- (18, N'العرب', N'Alarab'),
-- (18, N'حى الزهور', N'Zohour'),
-- (18, N'حى الشرق', N'Alsharq'),
-- (18, N'حى الضواحى', N'Aldawahi'),
-- (18, N'حى المناخ', N'Almanakh'),
-- (18, N'حى مبارك', N'Mubarak'),
-- /* End PorSaid ID:18 */

-- /* Start Damietta ID:19 */
-- (19, N'دمياط', N'Damietta'),
-- (19, N'دمياط الجديدة', N'New Damietta'),
-- (19, N'رأس البر', N'Ras El Bar'),
-- (19, N'فارسكور', N'Faraskour'),
-- (19, N'الزرقا', N'Zarqa'),
-- (19, N'السرو', N'alsaru'),
-- (19, N'الروضة', N'alruwda'),
-- (19, N'كفر البطيخ', N'Kafr El-Batikh'),
-- (19, N'عزبة البرج', N'Azbet Al Burg'),
-- (19, N'ميت أبو غالب', N'Meet Abou Ghalib'),
-- (19, N'كفر سعد', N'Kafr Saad'),
-- /* End Damietta ID:19 */

-- /* Start Sharqia ID:20 */
-- (20, N'الزقازيق', N'Zagazig'),
-- (20, N'العاشر من رمضان', N'Al Ashr Men Ramadan'),
-- (20, N'منيا القمح', N'Minya Al Qamh'),
-- (20, N'بلبيس', N'Belbeis'),
-- (20, N'مشتول السوق', N'Mashtoul El Souq'),
-- (20, N'القنايات', N'Qenaiat'),
-- (20, N'أبو حماد', N'Abu Hammad'),
-- (20, N'القرين', N'El Qurain'),
-- (20, N'ههيا', N'Hehia'),
-- (20, N'أبو كبير', N'Abu Kabir'),
-- (20, N'فاقوس', N'Faccus'),
-- (20, N'الصالحية الجديدة', N'El Salihia El Gedida'),
-- (20, N'الإبراهيمية', N'Al Ibrahimiyah'),
-- (20, N'ديرب نجم', N'Deirb Negm'),
-- (20, N'كفر صقر', N'Kafr Saqr'),
-- (20, N'أولاد صقر', N'Awlad Saqr'),
-- (20, N'الحسينية', N'Husseiniya'),
-- (20, N'صان الحجر القبلية', N'san alhajar alqablia'),
-- (20, N'منشأة أبو عمر', N'Manshayat Abu Omar'),
-- /* End Sharqia ID:20 */

-- /* Start South Sinai ID:21 */
-- (21, N'الطور', N'Al Toor'),
-- (21, N'شرم الشيخ', N'Sharm El-Shaikh'),
-- (21, N'دهب', N'Dahab'),
-- (21, N'نويبع', N'Nuweiba'),
-- (21, N'طابا', N'Taba'),
-- (21, N'سانت كاترين', N'Saint Catherine'),
-- (21, N'أبو رديس', N'Abu Redis'),
-- (21, N'أبو زنيمة', N'Abu Zenaima'),
-- (21, N'رأس سدر', N'Ras Sidr'),
-- /* End South Sinai ID:21 */

-- /* Start Kafr El Sheikh ID:22 */
-- (22, N'كفر الشيخ', N'Kafr El Sheikh'),
-- (22, N'وسط البلد كفر الشيخ', N'Kafr El Sheikh Downtown'),
-- (22, N'دسوق', N'Desouq'),
-- (22, N'فوه', N'Fooh'),
-- (22, N'مطوبس', N'Metobas'),
-- (22, N'برج البرلس', N'Burg Al Burullus'),
-- (22, N'بلطيم', N'Baltim'),
-- (22, N'مصيف بلطيم', N'Masief Baltim'),
-- (22, N'الحامول', N'Hamol'),
-- (22, N'بيلا', N'Bella'),
-- (22, N'الرياض', N'Riyadh'),
-- (22, N'سيدي سالم', N'Sidi Salm'),
-- (22, N'قلين', N'Qellen'),
-- (22, N'سيدي غازي', N'Sidi Ghazi'),
-- /* End Kafr El Sheikh ID:22 */

-- /* Start Matrouh ID:23 */
-- (23, N'مرسى مطروح', N'Marsa Matrouh'),
-- (23, N'الحمام', N'El Hamam'),
-- (23, N'العلمين', N'Alamein'),
-- (23, N'الضبعة', N'Dabaa'),
-- (23, N'النجيلة', N'Al-Nagila'),
-- (23, N'سيدي براني', N'Sidi Brani'),
-- (23, N'السلوم', N'Salloum'),
-- (23, N'سيوة', N'Siwa'),
-- (23, N'مارينا', N'Marina'),
-- (23, N'الساحل الشمالى', N'North Coast'),
-- /* End Matrouh ID:23 */

-- /* Start Luxor ID:24 */
-- (24, N'الأقصر', N'Luxor'),
-- (24, N'الأقصر الجديدة', N'New Luxor'),
-- (24, N'إسنا', N'Esna'),
-- (24, N'طيبة الجديدة', N'New Tiba'),
-- (24, N'الزينية', N'Al ziynia'),
-- (24, N'البياضية', N'Al Bayadieh'),
-- (24, N'القرنة', N'Al Qarna'),
-- (24, N'أرمنت', N'Armant'),
-- (24, N'الطود', N'Al Tud'),
-- /* End Luxor ID:24 */

-- /* Start Qena ID:25 */
-- (25, N'قنا', N'Qena'),
-- (25, N'قنا الجديدة', N'New Qena'),
-- (25, N'ابو طشت', N'Abu Tesht'),
-- (25, N'نجع حمادي', N'Nag Hammadi'),
-- (25, N'دشنا', N'Deshna'),
-- (25, N'الوقف', N'Alwaqf'),
-- (25, N'قفط', N'Qaft'),
-- (25, N'نقادة', N'Naqada'),
-- (25, N'فرشوط', N'Farshout'),
-- (25, N'قوص', N'Quos'),
-- /* End Qena ID:25 */

-- /* Start North Sinai ID:26 */
-- (26, N'العريش', N'Arish'),
-- (26, N'الشيخ زويد', N'Sheikh Zowaid'),
-- (26, N'نخل', N'Nakhl'),
-- (26, N'رفح', N'Rafah'),
-- (26, N'بئر العبد', N'Bir al-Abed'),
-- (26, N'الحسنة', N'Al Hasana'),
-- /* End North Sinai ID:26 */

-- /* Start Sohag ID:27 */
-- (27, N'سوهاج', N'Sohag'),
-- (27, N'سوهاج الجديدة', N'Sohag El Gedida'),
-- (27, N'أخميم', N'Akhmeem'),
-- (27, N'أخميم الجديدة', N'Akhmim El Gedida'),
-- (27, N'البلينا', N'Albalina'),
-- (27, N'المراغة', N'El Maragha'),
-- (27, N'المنشأة', N'almunsha''a'),
-- (27, N'دار السلام', N'Dar AISalaam'),
-- (27, N'جرجا', N'Gerga'),
-- (27, N'جهينة الغربية', N'Jahina Al Gharbia'),
-- (27, N'ساقلته', N'Saqilatuh'),
-- (27, N'طما', N'Tama'),
-- (27, N'طهطا', N'Tahta'),
-- (27, N'الكوثر', N'Alkawthar')
-- /* End Sharqia ID:27 */
-- GO

CREATE TABLE [zones] (
  [id] integer PRIMARY KEY IDENTITY(1, 1),
  [name_en] nvarchar(100),
  [name_ar] nvarchar(100),
  [code] nvarchar(70),
  [geographic_governorate_id] integer NULL,
  [is_deleted] bit NOT NULL DEFAULT (0),
  [created_at] datetime2,
  [created_by] int,
  [updated_at] datetime2,
  [updated_by] int,
  [deleted_at] datetime2,
  [deleted_by] int
)
GO

INSERT INTO zones (name_en, name_ar, code)
VALUES
(N'Aswan',N'اسوان',N'BR-ASWAN'),(N'Assiut',N'اسيوط',N'BR-ASSIUT'),(N'Ashmoun',N'اشمون',N'BR-ASHMOUN'),(N'6th of October',N'اكتوبر',N'BR-OCTOBER'),(N'Stadium',N'الاستاد',N'BR-STADIUM'),
(N'Ismailia',N'الاسماعيلية',N'BR-ISMAILIA'),(N'Luxor',N'الاقصر',N'BR-LUXOR'),(N'El Amiriyah',N'الاميرية',N'BR-AMIRIYA'),(N'El Baragil',N'البراجيل',N'BR-BARAGIL'),(N'University',N'الجامعة',N'BR-UNIVERSITY'),
(N'El Zohour',N'الزهور',N'BR-ZOHOUR'),(N'El Zeitoun',N'الزيتون',N'BR-ZEITOUN'),(N'El Sawah',N'السواح',N'BR-SAWAH'),(N'Suez',N'السويس',N'BR-SUEZ'),
(N'Arish',N'العريش',N'BR-ARISH'),(N'El Asafra',N'العصافرة',N'BR-ASAFRA'),(N'El Awayed',N'العوايد',N'BR-AWAYED'),(N'Hurghada',N'الغردقة',N'BR-HURGHADA'),(N'El Falaki',N'الفلكى',N'BR-FALAKI'),
(N'Fayoum',N'الفيوم',N'BR-FAYOUM'),(N'El Qabbari',N'القبارى',N'BR-QABBARI'),(N'El Qobba',N'القبة',N'BR-QOBBA'),(N'El Qusiya',N'القوصية',N'BR-QUSIYA'),(N'El Qawmia',N'القومية',N'BR-QAWMIA'),
(N'El Mamoun',N'المامون',N'BR-MAMOUN'),(N'El Mahalla El Kubra',N'المحلة الكبرى',N'BR-MAHALLA'),(N'Maadi',N'المعادى',N'BR-MAADI'),(N'El Manzala',N'المنزلة',N'BR-MANZALA'),(N'East Mansoura',N'المنصورة شرق',N'BR-MANSOURA-E'),
(N'West Mansoura',N'المنصورة غرب',N'BR-MANSOURA-W'),(N'Minya',N'المنيا',N'BR-MINYA'),(N'Mohandessin',N'المهندسين',N'BR-MOHANDESSIN'),(N'Haram',N'الهرم',N'BR-HARAM'),(N'Imbaba',N'امبابة',N'BR-IMBABA'),
(N'Itay El Baroud',N'ايتاى البارود',N'BR-ITAY'),(N'Belbeis',N'بلبيس',N'BR-BELBEIS'),(N'Banha',N'بنها',N'BR-BANHA'),(N'Beni Suef',N'بنى سويف',N'BR-BENI-SUEF'),(N'Beni Mazar',N'بنى مزار',N'BR-BENI-MAZAR'),
(N'Port Said',N'بورسعيد',N'BR-PORT-SAID'),(N'Gerga',N'جرجا',N'BR-GERGA'),(N'Helwan',N'حلوان',N'BR-HELWAN'),(N'Dar El Salam',N'دار السلام',N'BR-DAR-EL-SALAM'),
(N'Desouk',N'دسوق',N'BR-DESOUK'),(N'Damanhour',N'دمنهور',N'BR-DAMANHOUR'),(N'Damietta',N'دمياط',N'BR-DAMIETTA'),(N'Smouha',N'سموحة',N'BR-SMOUHA'),(N'Sohag',N'سوهاج',N'BR-SOHAG'),
(N'East Sohag',N'سوهاج شرق',N'BR-SOHAG-E'),(N'Shubra',N'شبرا',N'BR-SHUBRA'),(N'Shubra El Kheima',N'شبرا الخيمة',N'BR-SHUBRA-KHEIMA'),(N'Shebin El Qanater',N'شبين القناطر',N'BR-SHEBIN-QANATER'),(N'Shebin El Kom',N'شبين الكوم',N'BR-SHEBIN-KOM'),
(N'Sherbin',N'شربين',N'BR-SHERBIN'),(N'Tamwa',N'طموة',N'BR-TAMWA'),(N'Faqous',N'فاقوس',N'BR-FAQOUS'),(N'Faisal',N'فيصل',N'BR-FAISAL'),(N'Qena',N'قنا',N'BR-QENA'),
(N'Quesna',N'قويسنا',N'BR-QUESNA'),(N'Kafr El Dawar',N'كفر الدوار',N'BR-KAFR-DAWAR'),(N'Kafr El Zayat',N'كفر الزيات',N'BR-KAFR-ZAYAT'),(N'Kafr El Sheikh',N'كفر الشيخ',N'BR-KAFR-SHEIKH'),(N'Moharram Bek',N'محرم بك',N'BR-MOHARRAM-BEK'),
(N'Nasr City',N'مدينة نصر',N'BR-NASR-CITY'),(N'Heliopolis',N'مصر الجديدة',N'BR-HELIOPOLIS'),(N'Mostafa El Nahhas',N'مصطفى النحاس',N'BR-MOSTAFA-EL-NAHHAS'),(N'Mit Ghamr',N'ميت غمر',N'BR-MIT-GHAMR'),(N'Nag Hammadi',N'نجع حمادى',N'BR-NAG-HAMMADI'),(N'Downtown',N'وسط البلد',N'BR-DOWNTOWN'),
(N'El Selsala',N'السلاسل',N'BR-SELSALA'),(N'Commercial',N'تجاري',N'BR-COMMERCIAL')
GO

UPDATE zone_record
SET geographic_governorate_id = governorate.id
FROM dbo.zones AS zone_record
INNER JOIN dbo.geographic_divisions AS governorate
  ON governorate.source_id = CASE
    WHEN zone_record.code IN (N'BR-AMIRIYA',N'BR-ZEITOUN',N'BR-SELSALA',N'BR-SAWAH',N'BR-QOBBA',N'BR-MAADI',N'BR-HELWAN',N'BR-DAR-EL-SALAM',N'BR-SHUBRA',N'BR-NASR-CITY',N'BR-HELIOPOLIS',N'BR-MOSTAFA-EL-NAHHAS',N'BR-DOWNTOWN',N'BR-COMMERCIAL') THEN 'EG01'
    WHEN zone_record.code IN (N'BR-ASAFRA',N'BR-AWAYED',N'BR-FALAKI',N'BR-QABBARI',N'BR-SMOUHA',N'BR-MOHARRAM-BEK') THEN 'EG02'
    WHEN zone_record.code=N'BR-PORT-SAID' THEN 'EG03' WHEN zone_record.code=N'BR-SUEZ' THEN 'EG04' WHEN zone_record.code=N'BR-DAMIETTA' THEN 'EG11'
    WHEN zone_record.code IN (N'BR-MANZALA',N'BR-MANSOURA-E',N'BR-MANSOURA-W',N'BR-SHERBIN',N'BR-MIT-GHAMR') THEN 'EG12'
    WHEN zone_record.code IN (N'BR-ZOHOUR',N'BR-UNIVERSITY',N'BR-QAWMIA',N'BR-BELBEIS',N'BR-FAQOUS') THEN 'EG13' WHEN zone_record.code IN (N'BR-BANHA',N'BR-SHUBRA-KHEIMA',N'BR-SHEBIN-QANATER') THEN 'EG14'
    WHEN zone_record.code IN (N'BR-DESOUK',N'BR-KAFR-SHEIKH') THEN 'EG15' WHEN zone_record.code IN (N'BR-STADIUM',N'BR-MAMOUN',N'BR-MAHALLA',N'BR-KAFR-ZAYAT') THEN 'EG16' WHEN zone_record.code IN (N'BR-ASHMOUN',N'BR-SHEBIN-KOM',N'BR-QUESNA') THEN 'EG17'
    WHEN zone_record.code IN (N'BR-ITAY',N'BR-DAMANHOUR',N'BR-KAFR-DAWAR') THEN 'EG18' WHEN zone_record.code=N'BR-ISMAILIA' THEN 'EG19'
    WHEN zone_record.code IN (N'BR-OCTOBER',N'BR-BARAGIL',N'BR-MOHANDESSIN',N'BR-HARAM',N'BR-IMBABA',N'BR-TAMWA',N'BR-FAISAL') THEN 'EG21'
    WHEN zone_record.code=N'BR-BENI-SUEF' THEN 'EG22' WHEN zone_record.code=N'BR-FAYOUM' THEN 'EG23' WHEN zone_record.code IN (N'BR-MINYA',N'BR-BENI-MAZAR') THEN 'EG24'
    WHEN zone_record.code IN (N'BR-ASSIUT',N'BR-QUSIYA') THEN 'EG25' WHEN zone_record.code IN (N'BR-GERGA',N'BR-SOHAG',N'BR-SOHAG-E') THEN 'EG26'
    WHEN zone_record.code IN (N'BR-QENA',N'BR-NAG-HAMMADI') THEN 'EG27' WHEN zone_record.code=N'BR-ASWAN' THEN 'EG28' WHEN zone_record.code=N'BR-LUXOR' THEN 'EG29' WHEN zone_record.code=N'BR-HURGHADA' THEN 'EG31' WHEN zone_record.code=N'BR-ARISH' THEN 'EG34'
  END AND governorate.division_level = 1
GO

IF EXISTS (SELECT 1 FROM dbo.zones WHERE geographic_governorate_id IS NULL)
  THROW 50001, 'Every seeded zone must map to a governorate before geographic_governorate_id is made required.', 1;
GO

ALTER TABLE dbo.zones ALTER COLUMN geographic_governorate_id integer NOT NULL
GO

ALTER TABLE dbo.zones ADD CONSTRAINT FK_zones_geographic_governorate
FOREIGN KEY (geographic_governorate_id) REFERENCES dbo.geographic_divisions(id)
GO



CREATE TABLE data_scopes (
    id INT IDENTITY PRIMARY KEY,
    code VARCHAR(50) UNIQUE NOT NULL,
    name_en NVARCHAR(100) NOT NULL,
    name_ar NVARCHAR(100) NOT NULL
);

INSERT INTO data_scopes (code, name_en, name_ar)
VALUES
('OWN', 'Own Data', N'بياناته'),
('TEAM', 'Team Data', N'بيانات الفريق'),
('ZONE', 'Zone Data', N'بيانات المنطقة'),
('ALL', 'All Data', N'كل البيانات');
GO

CREATE TABLE role_data_scopes (
    role_id INT NOT NULL,
    scope_id INT NOT NULL,

    PRIMARY KEY (role_id, scope_id),

    FOREIGN KEY (role_id) REFERENCES roles(id),
    FOREIGN KEY (scope_id) REFERENCES data_scopes(id)
);
GO

CREATE TABLE [customer_branches] (
  [id] int PRIMARY KEY IDENTITY(1, 1),
  [customer_id] int NOT NULL,
  [building_number] nvarchar(50),
  [street] nvarchar(255),
  [city_id] INT NOT NULL,
  [gln_code] varchar(50),
  [created_at] datetime2,
  [created_by] int,
  [updated_at] datetime2,
  [updated_by] int,
  [is_deleted] bit NOT NULL DEFAULT (0),
  [deleted_at] datetime2,
  [deleted_by] int
)
GO

CREATE TABLE contract_types (
    id INT IDENTITY(1,1) PRIMARY KEY,

    code VARCHAR(50) NOT NULL UNIQUE,
    name_ar NVARCHAR(100) NOT NULL,
    name_en VARCHAR(100) NOT NULL,

    max_months INT NOT NULL,
    discount_percentage DECIMAL(5,2) NOT NULL DEFAULT 0, -- Subscription discount percentage
    joining_fee_discount_percentage DECIMAL(5,2) NOT NULL DEFAULT 0,
    requires_selected_months BIT NOT NULL DEFAULT 0,

    auto_select_consecutive BIT NOT NULL DEFAULT 0,

    is_active BIT NOT NULL DEFAULT 1,
    display_order INT NOT NULL DEFAULT 0,

    created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
    updated_at DATETIME2 NULL
)
GO

INSERT INTO contract_types (
    code,
    name_ar,
    name_en,
    max_months,
    discount_percentage,
    joining_fee_discount_percentage,
    requires_selected_months,
    auto_select_consecutive,
    display_order
)
VALUES
(
    'REGULAR',
    N'عادي — بدون خصم',
    'Regular — No Discount',
    12,
    0,
    0,
    0,
    0,
    1
),
(
    'SIX_MONTHS',
    N'6 أشهر — خصم 50% اشتراك، 40% رسوم الانضمام',
    'Six Months — 50% Subscription, 40% Joining Fee Discount',
    6,
    50,
    40,
    1,
    1,
    2
)

GO

/*
  Contract workflow:
  UNDER_CHECKING -> PENDING -> UNDER_INSTALLATION -> INSTALLED -> ACTIVATED
  The Operational Manager approves or rejects from PENDING. The Technical
  Support Manager assigns a zone-eligible technician in UNDER_INSTALLATION.
  A failed activation check returns INSTALLED contracts to UNDER_INSTALLATION.
*/
CREATE TABLE [contracts] (
  [id] int PRIMARY KEY IDENTITY(1, 1),
  [customer_id] INT NOT NULL,
  [street] nvarchar(150) NOT NULL,
  [building_number] nvarchar(50),
  [gln_code] nvarchar(100),
  [geographic_governorate_id] INT NULL,
  [geographic_district_id] INT NULL,
  [geographic_shiyakha_id] INT NULL,
  [zone_id] int NOT NULL,
  [rep_assistant_id] int,
  [contract_date] date NOT NULL,
  [subscription_price] DECIMAL(12,2) NOT NULL,
  [additional_unit_subscription_price] DECIMAL(18,2) NULL,
  [joining_fee_before_discount] DECIMAL(12,2) NOT NULL,
  [joining_fee_after_discount] DECIMAL(12,2) NOT NULL,
  [subscription_fee_before_discount] DECIMAL(12,2) NOT NULL,
  [subscription_fee_after_discount] DECIMAL(12,2) NOT NULL,
  [total_before_discount] DECIMAL(12,2) NOT NULL,
  [total_after_discount] DECIMAL(12,2) NOT NULL,
  [advance_payment] DECIMAL(12,2) NOT NULL,
  [remaining_amount] DECIMAL(12,2) NOT NULL,
  [joining_fee_discount_percentage] DECIMAL(5,2) NOT NULL DEFAULT (0),
  [subscription_fee_discount_percentage] DECIMAL(5,2) NOT NULL DEFAULT (0), --> for subscriptions
  [program_id] int NOT NULL,
  [main_subscription_service_id] int NOT NULL,
  [contract_type_id] int NULL,
  [status_id] int NOT NULL,
  [installation_date] DATE NULL,
  [next_subscription_due_date] datetime2 NOT NULL,
  [last_paid_month] DATE NULL,
  [notes] nvarchar(1000),
  -- Notes are stored against their actual workflow stage, not in one manager field.
  [under_checking_notes] nvarchar(1000) NULL,
  [pending_notes] nvarchar(1000) NULL,
  [under_installation_notes] nvarchar(1000) NULL,
  [installed_notes] nvarchar(1000) NULL,
  [activated_notes] nvarchar(1000) NULL,
  [workflow_status] varchar(40) NOT NULL DEFAULT ('UNDER_CHECKING'),
  [is_inactive] BIT NOT NULL CONSTRAINT DF_contracts_is_inactive DEFAULT (0),
  [initial_billing_payload] nvarchar(max) NULL,
  -- Call-center review event and the user who completed it.
  [checked_at] datetime2 NULL,
  [checked_by] int NULL,
  [approved_at] datetime2 NULL,
  [approved_by] int NULL,
  [rejected_at] datetime2 NULL,
  [rejected_by] int NULL,
  [rejection_reason] nvarchar(1000) NULL,
  [activated_at] datetime2 NULL,
  [activated_by] int NULL,
  [assigned_technician_id] int NULL,
  [target_representative_id] int NULL,
  [target_assigned_at] datetime2 NULL,
  [technician_assigned_at] datetime2 NULL,
  [actual_installation_date] datetime2 NULL,
  [installation_latitude] DECIMAL(9,6) NULL,
  [installation_longitude] DECIMAL(9,6) NULL,
  [implemented_at] datetime2 NULL,
  [implemented_by] int NULL,
  [activation_code] nvarchar(100) NULL,
  [activation_code_issued_at] datetime2 NULL,
  [google_maps_url] NVARCHAR(2048) NULL,
  [latitude] DECIMAL(9,6) NULL,
  [longitude] DECIMAL(9,6) NULL,
  -- Creator device location captured when this contract is submitted.
  [user_latitude] DECIMAL(9,6) NULL,
  [user_longitude] DECIMAL(9,6) NULL,
  [created_at] datetime2,
  [created_by] int,
  [updated_at] datetime2,
  [updated_by] int,
  [is_deleted] bit NOT NULL DEFAULT (0),
  [deleted_at] datetime2,
  [deleted_by] int
)
GO

ALTER TABLE dbo.contracts ADD CONSTRAINT FK_contracts_workflow_approved_by FOREIGN KEY (approved_by) REFERENCES dbo.users(id);
ALTER TABLE dbo.contracts ADD CONSTRAINT FK_contracts_workflow_rejected_by FOREIGN KEY (rejected_by) REFERENCES dbo.users(id);
ALTER TABLE dbo.contracts ADD CONSTRAINT FK_contracts_workflow_activated_by FOREIGN KEY (activated_by) REFERENCES dbo.users(id);
ALTER TABLE dbo.contracts ADD CONSTRAINT FK_contracts_target_representative FOREIGN KEY (target_representative_id) REFERENCES dbo.users(id);
ALTER TABLE dbo.contracts ADD CONSTRAINT FK_contracts_workflow_technician FOREIGN KEY (assigned_technician_id) REFERENCES dbo.users(id);
ALTER TABLE dbo.contracts ADD CONSTRAINT FK_contracts_workflow_implemented_by FOREIGN KEY (implemented_by) REFERENCES dbo.users(id);
ALTER TABLE dbo.contracts ADD CONSTRAINT FK_contracts_workflow_checked_by FOREIGN KEY (checked_by) REFERENCES dbo.users(id);
GO

ALTER TABLE dbo.contracts
ADD CONSTRAINT FK_contracts_geographic_governorate
FOREIGN KEY (geographic_governorate_id)
REFERENCES dbo.geographic_divisions(id);

ALTER TABLE dbo.contracts
ADD CONSTRAINT FK_contracts_geographic_district
FOREIGN KEY (geographic_district_id)
REFERENCES dbo.geographic_divisions(id);

ALTER TABLE dbo.contracts
ADD CONSTRAINT FK_contracts_geographic_shiyakha
FOREIGN KEY (geographic_shiyakha_id)
REFERENCES dbo.geographic_divisions(id);

CREATE INDEX IX_contracts_geography
ON dbo.contracts (
  geographic_governorate_id,
  geographic_district_id,
  geographic_shiyakha_id
);

CREATE INDEX IX_contracts_is_deleted_contract_date
ON dbo.contracts (is_deleted, contract_date DESC);



CREATE TABLE contract_subscription_periods (
    id INT IDENTITY(1,1) PRIMARY KEY,

    contract_id INT NOT NULL,
    billing_month DATE NOT NULL,
    base_amount DECIMAL(18,2) NOT NULL,
    discount_percentage DECIMAL(5,2) NOT NULL DEFAULT 0,
    net_amount DECIMAL(18,2) NOT NULL,

    status_id INT NOT NULL,

    created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
    created_by INT NULL,

    CONSTRAINT UQ_contract_subscription_period
        UNIQUE (contract_id, billing_month),

    CONSTRAINT FK_csp_contract
        FOREIGN KEY (contract_id)
        REFERENCES contracts(id),

    CONSTRAINT FK_csp_status
        FOREIGN KEY (status_id)
        REFERENCES statuses(id)
);
GO

CREATE TABLE [invoices] (
  [id] int PRIMARY KEY IDENTITY(1, 1),
  [invoice_number] varchar(50) UNIQUE NOT NULL
    CONSTRAINT CK_invoices_invoice_number_digits
    CHECK (invoice_number NOT LIKE '%[^0-9]%' AND LEN(invoice_number) > 0),
  [invoice_date] date NOT NULL,
  [contract_id] int,
  [service_request_id] int,
  [subtotal] decimal(18,2) NOT NULL DEFAULT (0),
  [discount_amount] decimal(18,2) NOT NULL DEFAULT (0),
  [discount_percentage] decimal(18,2) NOT NULL DEFAULT (0),
  [total_amount] decimal(18,2) NOT NULL DEFAULT (0),
  [status_id] int NOT NULL,
  [notes] nvarchar(500),
  [created_at] datetime2 NOT NULL,
  [created_by] int ,
  [updated_at] datetime2,
  [updated_by] int,
  [is_deleted] bit NOT NULL DEFAULT (0),
  [deleted_at] datetime2,
  [deleted_by] int
)
GO

CREATE TABLE [invoice_lines] (
  [id] int PRIMARY KEY IDENTITY(1, 1),
  [invoice_id] int NOT NULL,
  [subscription_period_id] INT NULL,
  [service_id] int NOT NULL,
  [description] nvarchar(255) NOT NULL,
  [quantity] decimal(18,2) NOT NULL DEFAULT (1),
  [unit_price] decimal(18,2) NOT NULL,
  [discount_percentage] decimal(5,2) NOT NULL DEFAULT (0),
  [discount_amount] decimal(18,2) NOT NULL DEFAULT (0),
  [line_total] decimal(18,2) NOT NULL,
  [status_id] int NOT NULL,
  [created_at] datetime2,
  [created_by] int,
  [updated_at] datetime2,
  [updated_by] int,
  [is_deleted] bit NOT NULL DEFAULT (0),
  [deleted_at] datetime2,
  [deleted_by] int
)
GO

CREATE TABLE [collections] (
  [id] int PRIMARY KEY IDENTITY(1, 1),
  [contract_id] int NOT NULL,
  [receipt_number] varchar(100) NULL
    CONSTRAINT CK_collections_receipt_number_digits
    CHECK (receipt_number NOT LIKE '%[^0-9]%' AND LEN(receipt_number) > 0),
  [is_transferred] bit NOT NULL DEFAULT (0),
  [representative_id] int NOT NULL,
  [payment_method_id] int NOT NULL,
  [amount] decimal(18,2) NOT NULL,
  [collected_at] datetime2 NOT NULL,
  [collection_reason] nvarchar(500) NOT NULL DEFAULT (N'غير محدد'),
  [notes] nvarchar(1000),
  [created_at] datetime2,
  [created_by] int,
  [updated_at] datetime2,
  [updated_by] int,
  [is_deleted] bit NOT NULL DEFAULT (0),
  [deleted_at] datetime2,
  [deleted_by] int
)
GO

CREATE UNIQUE INDEX UX_collections_receipt_number_present
ON dbo.collections(receipt_number)
WHERE receipt_number IS NOT NULL AND is_deleted = 0;
GO

CREATE TABLE [collection_lines] (
  [id] int PRIMARY KEY IDENTITY(1, 1),
  [collection_id] int NOT NULL,
  [invoice_line_id] int NOT NULL,
  [amount_paid] decimal(18,2) NOT NULL,
  [notes] nvarchar(1000),
  [created_at] datetime2,
  [created_by] int,
  [updated_at] datetime2,
  [updated_by] int,
  [is_deleted] bit NOT NULL DEFAULT (0),
  [deleted_at] datetime2,
  [deleted_by] int
)
GO

-- Financial audit trail for each receipt creation, correction, or cancellation.
CREATE TABLE dbo.collection_history (
  id BIGINT IDENTITY(1,1) PRIMARY KEY,
  collection_id INT NOT NULL,
  action_type VARCHAR(40) NOT NULL,
  old_amount DECIMAL(18,2) NULL,
  new_amount DECIMAL(18,2) NULL,
  difference DECIMAL(18,2) NULL,
  reason NVARCHAR(1000) NULL,
  before_snapshot NVARCHAR(MAX) NULL,
  after_snapshot NVARCHAR(MAX) NULL,
  performed_by INT NULL,
  performed_at DATETIME2 NOT NULL CONSTRAINT DF_collection_history_at DEFAULT SYSDATETIME(),
  CONSTRAINT FK_collection_history_collection FOREIGN KEY(collection_id) REFERENCES dbo.collections(id),
  CONSTRAINT FK_collection_history_user FOREIGN KEY(performed_by) REFERENCES dbo.users(id)
)
GO
CREATE INDEX IX_collection_history_collection_at ON dbo.collection_history(collection_id, performed_at DESC)
GO

CREATE TABLE dbo.collection_refunds (
  id BIGINT IDENTITY(1,1) PRIMARY KEY, collection_id INT NOT NULL UNIQUE,
  amount DECIMAL(18,2) NOT NULL, refund_method VARCHAR(30) NOT NULL,
  reference_number NVARCHAR(100) NULL, reason NVARCHAR(1000) NOT NULL,
  refunded_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(), refunded_by INT NOT NULL,
  CONSTRAINT CK_collection_refunds_amount CHECK(amount > 0),
  CONSTRAINT CK_collection_refunds_method CHECK(refund_method IN ('CASH','BANK_TRANSFER')),
  CONSTRAINT FK_collection_refunds_collection FOREIGN KEY(collection_id) REFERENCES dbo.collections(id),
  CONSTRAINT FK_collection_refunds_user FOREIGN KEY(refunded_by) REFERENCES dbo.users(id)
)
GO

-- Double-entry financial ledger used whenever a collection is created or reversed.
CREATE TABLE dbo.financial_accounts (
  id INT IDENTITY(1,1) PRIMARY KEY,
  code VARCHAR(50) NOT NULL UNIQUE,
  name_ar NVARCHAR(150) NOT NULL,
  account_class VARCHAR(30) NOT NULL,
  is_active BIT NOT NULL CONSTRAINT DF_financial_accounts_active DEFAULT 1
)
GO
CREATE TABLE dbo.financial_transactions (
  id BIGINT IDENTITY(1,1) PRIMARY KEY,
  transaction_type VARCHAR(50) NOT NULL,
  source_document_type VARCHAR(50) NOT NULL,
  source_document_id BIGINT NOT NULL,
  description NVARCHAR(1000) NULL,
  created_at DATETIME2 NOT NULL CONSTRAINT DF_financial_transactions_at DEFAULT SYSDATETIME(),
  created_by INT NULL,
  CONSTRAINT UQ_financial_transactions_source UNIQUE(transaction_type, source_document_type, source_document_id)
)
GO
CREATE TABLE dbo.financial_transaction_lines (
  id BIGINT IDENTITY(1,1) PRIMARY KEY,
  transaction_id BIGINT NOT NULL,
  account_id INT NOT NULL,
  debit DECIMAL(18,2) NOT NULL CONSTRAINT DF_financial_lines_debit DEFAULT 0,
  credit DECIMAL(18,2) NOT NULL CONSTRAINT DF_financial_lines_credit DEFAULT 0,
  CONSTRAINT CK_financial_lines_one_side CHECK((debit > 0 AND credit = 0) OR (credit > 0 AND debit = 0)),
  CONSTRAINT FK_financial_lines_transaction FOREIGN KEY(transaction_id) REFERENCES dbo.financial_transactions(id),
  CONSTRAINT FK_financial_lines_account FOREIGN KEY(account_id) REFERENCES dbo.financial_accounts(id)
)
GO
INSERT INTO dbo.financial_accounts (code, name_ar, account_class)
VALUES
  ('CUSTOMER_RECEIVABLES', N'ذمم العملاء', 'ASSET'),
  ('REPRESENTATIVE_CUSTODY', N'عهدة المندوبين', 'ASSET'),
  ('COMPANY_CASH', N'خزينة الشركة', 'ASSET'),
  ('COMPANY_BANK', N'بنك الشركة', 'ASSET'),
  ('FINANCIAL_CORRECTIONS', N'تصحيحات مالية', 'EQUITY')
GO

 CREATE TABLE collection_payment_details (
    collection_id INT NOT NULL PRIMARY KEY,
    transfer_date DATE NULL,
    transaction_date DATE NULL,
    cheque_due_date DATE NULL,
    bank_id INT NULL,
    bank_name NVARCHAR(150) NULL,
    reference_number NVARCHAR(150) NULL,
    cheque_number NVARCHAR(100) NULL,
    receipt_number NVARCHAR(100) NULL,
    created_at DATETIME2 NOT NULL
        CONSTRAINT DF_collection_payment_details_created_at
        DEFAULT (SYSDATETIME()),

    CONSTRAINT FK_collection_payment_details_collection
        FOREIGN KEY (collection_id) REFERENCES collections(id),

    CONSTRAINT FK_collection_payment_details_bank
        FOREIGN KEY (bank_id) REFERENCES banks(id)
);
GO

CREATE TABLE [system_action_history] (
  [id] bigint PRIMARY KEY IDENTITY(1, 1),
  [contract_id] int NULL,
  [entity_type] varchar(60) NOT NULL,
  [entity_id] bigint NULL,
  [action_code] varchar(80) NOT NULL,
  [from_status] varchar(40) NULL,
  [to_status] varchar(40) NULL,
  [description] nvarchar(1000) NULL,
  [metadata] nvarchar(max) NULL,
  [performed_by] int NULL,
  [created_at] datetime2 NOT NULL DEFAULT (SYSDATETIME()),
  CONSTRAINT [FK_system_action_history_contract] FOREIGN KEY ([contract_id]) REFERENCES [contracts]([id]),
  CONSTRAINT [FK_system_action_history_user] FOREIGN KEY ([performed_by]) REFERENCES [users]([id])
)
GO

CREATE INDEX [IX_system_action_history_contract_created] ON [system_action_history] ([contract_id], [created_at] DESC)
GO
CREATE INDEX [IX_system_action_history_user_created] ON [system_action_history] ([performed_by], [created_at] DESC)
GO

CREATE OR ALTER TRIGGER [dbo].[TR_contracts_action_history]
ON [dbo].[contracts] AFTER INSERT, UPDATE AS
BEGIN
  SET NOCOUNT ON;
  INSERT INTO [dbo].[system_action_history] (contract_id, entity_type, entity_id, action_code, from_status, to_status, description, performed_by)
  SELECT i.id, 'CONTRACT', i.id, 'CONTRACT_CREATED', NULL, i.workflow_status, N'Contract created and sent to call-center checking.', i.created_by
  FROM inserted i LEFT JOIN deleted d ON d.id = i.id
  WHERE d.id IS NULL;

  INSERT INTO [dbo].[system_action_history] (contract_id, entity_type, entity_id, action_code, from_status, to_status, description, performed_by)
  SELECT i.id, 'CONTRACT', i.id, 'CONTRACT_UPDATED', i.workflow_status, i.workflow_status, N'Contract details updated.', i.updated_by
  FROM inserted i INNER JOIN deleted d ON d.id = i.id
  WHERE ISNULL(TRY_CONVERT(int, SESSION_CONTEXT(N'workflow_edit_audit')), 0) = 0
    AND ISNULL(i.workflow_status, '') = ISNULL(d.workflow_status, '')
    AND (
      ISNULL(i.zone_id, -1) <> ISNULL(d.zone_id, -1)
      OR ISNULL(i.main_subscription_service_id, -1) <> ISNULL(d.main_subscription_service_id, -1)
      OR ISNULL(i.program_id, -1) <> ISNULL(d.program_id, -1)
      OR ISNULL(i.subscription_price, -1) <> ISNULL(d.subscription_price, -1)
      OR ISNULL(i.notes, N'') <> ISNULL(d.notes, N'')
      OR ISNULL(i.installation_date, '19000101') <> ISNULL(d.installation_date, '19000101')
    );
END
GO

CREATE OR ALTER TRIGGER [dbo].[TR_customers_contract_action_history]
ON [dbo].[customers] AFTER UPDATE AS
BEGIN
  SET NOCOUNT ON;
  INSERT INTO [dbo].[system_action_history] (contract_id, entity_type, entity_id, action_code, description, performed_by)
  SELECT c.id, 'CUSTOMER', i.id, 'CUSTOMER_UPDATED', N'Customer information updated from the contract workflow.', i.updated_by
  FROM inserted i INNER JOIN deleted d ON d.id = i.id
  INNER JOIN [dbo].[contracts] c ON c.customer_id = i.id AND c.is_deleted = 0
  WHERE ISNULL(TRY_CONVERT(int, SESSION_CONTEXT(N'workflow_edit_audit')), 0) = 0
    AND (
      ISNULL(i.name_en, N'') <> ISNULL(d.name_en, N'')
      OR ISNULL(i.name_ar, N'') <> ISNULL(d.name_ar, N'')
      OR ISNULL(i.tax_number, N'') <> ISNULL(d.tax_number, N'')
      OR ISNULL(i.registration_number, N'') <> ISNULL(d.registration_number, N'')
      OR ISNULL(i.license_number, N'') <> ISNULL(d.license_number, N'')
    );
END
GO

CREATE OR ALTER TRIGGER [dbo].[TR_collections_action_history]
ON [dbo].[collections] AFTER INSERT AS
BEGIN
  SET NOCOUNT ON;
  INSERT INTO [dbo].[system_action_history] (contract_id, entity_type, entity_id, action_code, description, metadata, performed_by)
  SELECT contract_id, 'COLLECTION', id, 'COLLECTION_CREATED', N'Collection receipt created.',
    CONCAT(N'{"receiptNumber":"', REPLACE(ISNULL(receipt_number, ''), '"', '\"'), N'","amount":', CONVERT(nvarchar(40), amount), N'}'), created_by
  FROM inserted;
END
GO

CREATE TABLE [customer_visits] (
  [id] int PRIMARY KEY IDENTITY(1, 1),
  [representative_id] int NOT NULL,
  [customer_branch_id] int NOT NULL,
  [visit_objective_id] int NOT NULL,
  [visit_date] date NOT NULL,
  [from_hour] time NOT NULL,
  [to_hour] time NOT NULL,
  [latitude] decimal(9,6),
  [longitude] decimal(9,6),
  [notes] nvarchar(max),
  [is_deleted] bit NOT NULL DEFAULT (0),
  [created_at] datetime2,
  [created_by] int,
  [updated_at] datetime2,
  [updated_by] int,
  [deleted_at] datetime2,
  [deleted_by] int
)
GO

CREATE TABLE [visit_objectives] (
  [id] int PRIMARY KEY IDENTITY(1, 1),
  [name_en] nvarchar(255) NOT NULL,
  [name_ar] nvarchar(255) NOT NULL,
  [is_deleted] bit NOT NULL DEFAULT (0),
  [created_at] datetime2,
  [created_by] int,
  [updated_at] datetime2,
  [updated_by] int,
  [deleted_at] datetime2,
  [deleted_by] int
)
GO

CREATE TABLE [service_requests] (
  [id] int PRIMARY KEY IDENTITY(1, 1),
  [customer_branch_id] int NULL,
  [representative_id] int NOT NULL,
  [requested_at] datetime2 NOT NULL,
  [new_subscription_amount] DECIMAL(18,2) NULL,
  [status_id] int NOT NULL,
  [notes] nvarchar(1000),
  [contract_id] int NULL,
  [zone_id] int NULL,
  [workflow_status] varchar(30) NOT NULL DEFAULT ('PENDING'),
  [manager_notes] nvarchar(1000) NULL,
  [approved_at] datetime2 NULL,
  [approved_by] int NULL,
  [rejected_at] datetime2 NULL,
  [rejected_by] int NULL,
  [rejection_reason] nvarchar(1000) NULL,
  [created_at] datetime2,
  [created_by] int,
  [updated_at] datetime2,
  [updated_by] int,
  [is_deleted] bit NOT NULL DEFAULT (0),
  [deleted_at] datetime2,
  [deleted_by] int
)
GO

CREATE TABLE [service_request_items] (
  [id] int PRIMARY KEY IDENTITY(1, 1),
  [service_request_id] int NOT NULL,
  [plan_service_id] int NULL,
  [service_id] int NULL,
  [quantity] int,
  [unit_price] decimal(18,2) NOT NULL,
  [total_amount] decimal(18,2) NOT NULL,
  [notes] nvarchar(500),
  [created_at] datetime2,
  [created_by] int,
  [updated_at] datetime2,
  [updated_by] int,
  [is_deleted] bit NOT NULL DEFAULT (0),
  [deleted_at] datetime2,
  [deleted_by] int
)
GO

CREATE TABLE [announcement_types] (
  [id] int PRIMARY KEY IDENTITY(1, 1),
  [code] varchar(50) UNIQUE NOT NULL,
  [name_en] nvarchar(100) NOT NULL,
  [name_ar] nvarchar(100) NOT NULL,
  [is_active] bit NOT NULL DEFAULT (1)
)
GO

CREATE TABLE target_plans
(
    id INT PRIMARY KEY IDENTITY(1,1),

    target_year INT NOT NULL,
    target_month INT NOT NULL,

    contracts_target INT NOT NULL DEFAULT 0,
    collections_target DECIMAL(18,2) NOT NULL DEFAULT 0,

    status_id INT NOT NULL,
    

    notes NVARCHAR(1000),

    created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
    created_by INT NOT NULL,

    updated_at DATETIME2,
    updated_by INT,

    is_deleted BIT NOT NULL DEFAULT 0,
    deleted_at DATETIME2,
    deleted_by INT,

    CONSTRAINT UQ_target_plan_period
        UNIQUE (target_year, target_month)
)
GO

CREATE TABLE representative_targets
(
    id INT PRIMARY KEY IDENTITY(1,1),

    target_plan_id INT NOT NULL,
    representative_id INT NOT NULL,

    contracts_target INT NOT NULL DEFAULT 0,
    collections_target DECIMAL(18,2) NOT NULL DEFAULT 0,

    notes NVARCHAR(500),

    created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
    created_by INT NOT NULL,

    updated_at DATETIME2,
    updated_by INT,

    CONSTRAINT UQ_representative_target
        UNIQUE (target_plan_id, representative_id),

    CONSTRAINT FK_representative_target_plan
        FOREIGN KEY (target_plan_id)
        REFERENCES target_plans(id),

    CONSTRAINT FK_representative_target_user
        FOREIGN KEY (representative_id)
        REFERENCES users(id)
)
GO

CREATE TABLE [announcements] (
  [id] int PRIMARY KEY IDENTITY(1, 1),
  [title_en] nvarchar(200) NOT NULL,
  [title_ar] nvarchar(200) NOT NULL,
  [content_en] nvarchar(max) NOT NULL,
  [content_ar] nvarchar(max) NOT NULL,
  [announcement_type_id] int NOT NULL,
  [published_at] datetime2,
  [created_at] datetime2 NOT NULL,
  [created_by] int NOT NULL,
  [updated_at] datetime2,
  [updated_by] int,
  [is_deleted] bit NOT NULL DEFAULT (0),
  [deleted_at] datetime2,
  [deleted_by] int
)
GO

-- ============================================================
-- INTERNAL COMMUNICATIONS: ANNOUNCEMENTS AND MEETINGS
-- All authenticated users can read the published records.
-- ============================================================
CREATE TABLE dbo.internal_announcements (
  id INT IDENTITY(1,1) PRIMARY KEY,
  title_ar NVARCHAR(200) NOT NULL,
  content_ar NVARCHAR(MAX) NOT NULL,
  priority VARCHAR(20) NOT NULL DEFAULT 'NORMAL',
  status VARCHAR(20) NOT NULL DEFAULT 'PUBLISHED',
  published_at DATETIME2 NULL,
  expires_at DATETIME2 NULL,
  created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
  created_by INT NOT NULL,
  updated_at DATETIME2 NULL,
  updated_by INT NULL,
  is_deleted BIT NOT NULL DEFAULT 0,
  CONSTRAINT CK_internal_announcements_priority CHECK(priority IN ('NORMAL','IMPORTANT')),
  CONSTRAINT CK_internal_announcements_status CHECK(status IN ('DRAFT','PUBLISHED','ARCHIVED')),
  CONSTRAINT FK_internal_announcements_created_by FOREIGN KEY(created_by) REFERENCES dbo.users(id),
  CONSTRAINT FK_internal_announcements_updated_by FOREIGN KEY(updated_by) REFERENCES dbo.users(id)
);
GO
CREATE INDEX IX_internal_announcements_visible
  ON dbo.internal_announcements(status, is_deleted, published_at DESC);
GO

CREATE TABLE dbo.internal_announcement_reads (
  announcement_id INT NOT NULL,
  user_id INT NOT NULL,
  read_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
  CONSTRAINT PK_internal_announcement_reads PRIMARY KEY(announcement_id,user_id),
  CONSTRAINT FK_internal_announcement_reads_announcement FOREIGN KEY(announcement_id) REFERENCES dbo.internal_announcements(id),
  CONSTRAINT FK_internal_announcement_reads_user FOREIGN KEY(user_id) REFERENCES dbo.users(id)
);
GO

CREATE TABLE dbo.internal_meetings (
  id INT IDENTITY(1,1) PRIMARY KEY,
  title_ar NVARCHAR(200) NOT NULL,
  description_ar NVARCHAR(MAX) NULL,
  starts_at DATETIME2 NOT NULL,
  ends_at DATETIME2 NULL,
  location NVARCHAR(250) NULL,
  meeting_url NVARCHAR(1000) NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'SCHEDULED',
  created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
  created_by INT NOT NULL,
  updated_at DATETIME2 NULL,
  updated_by INT NULL,
  is_deleted BIT NOT NULL DEFAULT 0,
  CONSTRAINT CK_internal_meetings_status CHECK(status IN ('SCHEDULED','CANCELLED','COMPLETED')),
  CONSTRAINT CK_internal_meetings_dates CHECK(ends_at IS NULL OR ends_at > starts_at),
  CONSTRAINT FK_internal_meetings_created_by FOREIGN KEY(created_by) REFERENCES dbo.users(id),
  CONSTRAINT FK_internal_meetings_updated_by FOREIGN KEY(updated_by) REFERENCES dbo.users(id)
);
GO
CREATE INDEX IX_internal_meetings_visible
  ON dbo.internal_meetings(status, is_deleted, starts_at);
GO

CREATE TABLE tasks (
    id BIGINT IDENTITY PRIMARY KEY,

    task_type_id INT NOT NULL,

    title NVARCHAR(250) NOT NULL,
    description NVARCHAR(MAX) NULL,

    assigned_to INT NOT NULL,
    assigned_by INT NULL,

    contract_id INT NULL,
    service_request_id INT NULL,


    status_id INT NOT NULL,

    due_at DATETIME2 NULL,


    completed_at DATETIME2 NULL,

    created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
    updated_at DATETIME2 NULL,

    FOREIGN KEY (task_type_id)
        REFERENCES task_types(id),

    FOREIGN KEY (assigned_to)
        REFERENCES users(id),

    FOREIGN KEY (assigned_by)
        REFERENCES users(id),

    FOREIGN KEY (contract_id)
        REFERENCES contracts(id),

    FOREIGN KEY (service_request_id)
        REFERENCES service_requests(id),

    FOREIGN KEY (status_id)
        REFERENCES statuses(id)
)
GO

CREATE TABLE task_results (
    id BIGINT IDENTITY PRIMARY KEY,

    task_id BIGINT NOT NULL,

    result_type VARCHAR(50) NOT NULL,

    reason VARCHAR(50) NULL,

    notes NVARCHAR(MAX) NULL,

    submitted_by INT NOT NULL,
    submitted_at DATETIME2 NOT NULL DEFAULT GETDATE(),

    FOREIGN KEY (task_id)
        REFERENCES tasks(id),

    FOREIGN KEY (submitted_by)
        REFERENCES users(id)
)
GO

CREATE TABLE task_action_history (
    id BIGINT IDENTITY PRIMARY KEY,

    task_id BIGINT NOT NULL,
    action_id INT NOT NULL,


    notes NVARCHAR(MAX) NULL,

    FOREIGN KEY (task_id)
        REFERENCES tasks(id),

    FOREIGN KEY (action_id)
        REFERENCES actions(id)
)
GO

CREATE TABLE task_type_roles (
    task_type_id INT NOT NULL,
    role_id INT NOT NULL,

    PRIMARY KEY (task_type_id, role_id),

    FOREIGN KEY (task_type_id)
        REFERENCES task_types(id),

    FOREIGN KEY (role_id)
        REFERENCES roles(id)
)
GO

CREATE TABLE task_type_actions (
    task_type_id INT NOT NULL,
    action_id INT NOT NULL,

    is_required BIT NOT NULL DEFAULT 0,

    PRIMARY KEY (task_type_id, action_id),

    FOREIGN KEY (task_type_id)
        REFERENCES task_types(id),

    FOREIGN KEY (action_id)
        REFERENCES actions(id)
)
GO

CREATE TABLE user_zones (
    id INT PRIMARY KEY IDENTITY(1,1),

    user_id INT NOT NULL,
    zone_id INT NOT NULL,

    created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),

    CONSTRAINT FK_user_zones_users
        FOREIGN KEY (user_id) REFERENCES users(id),

    CONSTRAINT FK_user_zones_zones
        FOREIGN KEY (zone_id) REFERENCES zones(id),

    CONSTRAINT UQ_user_zones
        UNIQUE (user_id, zone_id)
);
GO

INSERT INTO user_zones (user_id, zone_id)
VALUES
-- Admin: Hamza
(1,1), (1,2), (1,3), (1,4), (1,5),
(1,6), (1,7), (1,8), (1,9), (1,10),
(1,11), (1,12), (1,13), (1,14), (1,15),

-- Manager: Ahmed
(2,1), (2,2), (2,3), (2,4), (2,5),
(2,6), (2,7), (2,8), (2,9), (2,10),
(2,11), (2,12), (2,13), (2,14), (2,15),

-- Supervisor: Mohamed
(3,1), (3,2), (3,3), (3,4),
(3,5), (3,6), (3,7),

-- Supervisor: Omar
(4,8), (4,9), (4,10), (4,11),
(4,12), (4,13), (4,14), (4,15),

-- Ali Rep (under Mohamed)
(5,1), (5,2), (5,3),

-- Hassan Rep (under Mohamed)
(6,4), (6,5), (6,6), (6,7),

-- Youssef Rep (under Omar)
(7,8), (7,9), (7,10),

-- Karim Rep (under Omar)
(8,11), (8,12), (8,13),

-- Mostafa Rep (under Omar)
(9,14), (9,15);

-- Technical support engineers inherit the zones of their direct supervisor.
-- Keep this additive so an explicitly assigned engineer zone is never removed.
INSERT INTO user_zones (user_id, zone_id)
SELECT DISTINCT engineer.id, supervisor_zone.zone_id
FROM users AS engineer
INNER JOIN user_roles AS engineer_user_role ON engineer_user_role.user_id = engineer.id
INNER JOIN roles AS engineer_role ON engineer_role.id = engineer_user_role.role_id
INNER JOIN users AS supervisor ON supervisor.id = engineer.manager_user_id AND supervisor.is_deleted = 0
INNER JOIN user_roles AS supervisor_user_role ON supervisor_user_role.user_id = supervisor.id
INNER JOIN roles AS supervisor_role ON supervisor_role.id = supervisor_user_role.role_id
INNER JOIN user_zones AS supervisor_zone ON supervisor_zone.user_id = supervisor.id
INNER JOIN zones AS zone ON zone.id = supervisor_zone.zone_id AND zone.is_deleted = 0
WHERE engineer.is_deleted = 0
  AND engineer_role.code = 'TECHNICAL_SUPPORT_ENGINEER'
  AND supervisor_role.code = 'TECHNICAL_SUPPORT_SUPERVISOR'
  AND NOT EXISTS (
    SELECT 1
    FROM user_zones AS existing_assignment
    WHERE existing_assignment.user_id = engineer.id
      AND existing_assignment.zone_id = supervisor_zone.zone_id
  );
GO

-- Give every remaining active user one random active zone. This is additive:
-- it does not replace any manually assigned zone above.
INSERT INTO dbo.user_zones (user_id, zone_id)
SELECT user_account.id, random_zone.id
FROM dbo.users AS user_account
CROSS APPLY (
  SELECT TOP 1 zone.id
  FROM dbo.zones AS zone
  WHERE zone.is_deleted = 0
  ORDER BY CHECKSUM(NEWID(), user_account.id)
) AS random_zone
WHERE user_account.is_deleted = 0
  AND NOT EXISTS (
    SELECT 1
    FROM dbo.user_zones AS existing_zone
    WHERE existing_zone.user_id = user_account.id
  );
GO



CREATE UNIQUE INDEX [customer_contacts_index_1] ON [customer_contacts] ("customer_id", "contact_id")
GO

ALTER TABLE [modules] ADD CONSTRAINT [FK_modules_apps] FOREIGN KEY ([app_id]) REFERENCES [apps] ([id])
GO

ALTER TABLE [pages] ADD FOREIGN KEY ([module_id]) REFERENCES [modules] ([id])
GO

ALTER TABLE [target_plans] ADD FOREIGN KEY ([status_id]) REFERENCES [statuses] ([id])
GO



ALTER TABLE [users] ADD FOREIGN KEY ([manager_user_id]) REFERENCES [users] ([id])
GO

ALTER TABLE [user_roles] ADD FOREIGN KEY ([user_id]) REFERENCES [users] ([id])
GO

ALTER TABLE [user_roles] ADD FOREIGN KEY ([role_id]) REFERENCES [roles] ([id])
GO

ALTER TABLE [role_permissions] ADD FOREIGN KEY ([role_id]) REFERENCES [roles] ([id])
GO

ALTER TABLE [role_permissions] ADD FOREIGN KEY ([page_id]) REFERENCES [pages] ([id])
GO

ALTER TABLE [role_permissions] ADD FOREIGN KEY ([action_id]) REFERENCES [actions] ([id])
GO





ALTER TABLE [contact_phones] ADD FOREIGN KEY ([contact_id]) REFERENCES [contacts] ([id])
GO

ALTER TABLE [customer_contacts] ADD FOREIGN KEY ([customer_id]) REFERENCES [customers] ([id])
GO

ALTER TABLE [customer_contacts] ADD FOREIGN KEY ([contact_id]) REFERENCES [contacts] ([id])
GO






ALTER TABLE [contracts] ADD  FOREIGN KEY (customer_id) REFERENCES customers(id)
GO

ALTER TABLE [contracts] ADD FOREIGN KEY ([program_id]) REFERENCES [programs] ([id])
GO

ALTER TABLE [contracts] ADD FOREIGN KEY ([main_subscription_service_id]) REFERENCES [services] ([id])
GO

ALTER TABLE [contracts] ADD FOREIGN KEY ([contract_type_id]) REFERENCES [contract_types] ([id])

ALTER TABLE [contracts] ADD FOREIGN KEY ([zone_id]) REFERENCES [zones] ([id])
GO

ALTER TABLE [contracts] ADD FOREIGN KEY ([created_by]) REFERENCES [users] ([id])
GO

ALTER TABLE [contracts] ADD FOREIGN KEY ([rep_assistant_id]) REFERENCES [users] ([id])
GO



ALTER TABLE [contracts] ADD FOREIGN KEY ([status_id]) REFERENCES [statuses] ([id])
GO

ALTER TABLE [contract_subscription_periods] ADD FOREIGN KEY ([contract_id]) REFERENCES [contracts] ([id])
GO

ALTER TABLE [invoices] ADD FOREIGN KEY ([contract_id]) REFERENCES [contracts] ([id])
GO

ALTER TABLE [invoices] ADD FOREIGN KEY ([status_id]) REFERENCES [statuses] ([id])
GO

ALTER TABLE customers
ADD FOREIGN KEY (customer_type_id)
REFERENCES customer_types(id)
GO

ALTER TABLE customers
ADD CONSTRAINT FK_customers_parent_customer
FOREIGN KEY (parent_customer_id)
REFERENCES customers(id)
GO

CREATE INDEX IX_customers_parent_customer_id
ON customers(parent_customer_id)
WHERE parent_customer_id IS NOT NULL
GO

ALTER TABLE customers
ADD FOREIGN KEY (status_id)
REFERENCES statuses(id)
GO

ALTER TABLE customer_documents
ADD FOREIGN KEY (customer_id)
REFERENCES customers(id)
GO

ALTER TABLE [invoices]
ADD FOREIGN KEY ([service_request_id])
REFERENCES [service_requests] ([id])
GO

ALTER TABLE [invoice_lines] ADD FOREIGN KEY ([invoice_id]) REFERENCES [invoices] ([id])
GO
ALTER TABLE [invoice_lines] ADD FOREIGN KEY ([subscription_period_id]) REFERENCES [contract_subscription_periods] ([id])
GO

ALTER TABLE [invoice_lines] ADD FOREIGN KEY ([service_id]) REFERENCES [services] ([id])
GO

ALTER TABLE [collections] ADD FOREIGN KEY ([contract_id]) REFERENCES [contracts] ([id])
GO

ALTER TABLE [collections] ADD FOREIGN KEY ([representative_id]) REFERENCES [users] ([id])
GO

ALTER TABLE [collections] ADD FOREIGN KEY ([payment_method_id]) REFERENCES [payment_methods] ([id])
GO

ALTER TABLE [collection_lines] ADD FOREIGN KEY ([collection_id]) REFERENCES [collections] ([id])
GO

ALTER TABLE [collection_lines] ADD FOREIGN KEY ([invoice_line_id]) REFERENCES [invoice_lines] ([id])
GO

ALTER TABLE [customer_visits] ADD FOREIGN KEY ([representative_id]) REFERENCES [users] ([id])
GO

ALTER TABLE [customer_visits] ADD FOREIGN KEY ([customer_branch_id]) REFERENCES [customer_branches] ([id])
GO

ALTER TABLE [customer_visits] ADD FOREIGN KEY ([visit_objective_id]) REFERENCES [visit_objectives] ([id])
GO

ALTER TABLE [service_requests] ADD FOREIGN KEY ([customer_branch_id]) REFERENCES [customer_branches] ([id])
GO

ALTER TABLE [service_requests] ADD FOREIGN KEY ([representative_id]) REFERENCES [users] ([id])
GO

ALTER TABLE [service_requests] ADD FOREIGN KEY ([status_id]) REFERENCES [statuses] ([id])
GO

ALTER TABLE [service_requests] ADD CONSTRAINT FK_service_requests_contract FOREIGN KEY ([contract_id]) REFERENCES [contracts] ([id])
GO

ALTER TABLE [service_requests] ADD CONSTRAINT FK_service_requests_zone FOREIGN KEY ([zone_id]) REFERENCES [zones] ([id])
GO

ALTER TABLE [service_requests] ADD CONSTRAINT FK_service_requests_approved_by FOREIGN KEY ([approved_by]) REFERENCES [users] ([id])
GO

ALTER TABLE [service_requests] ADD CONSTRAINT FK_service_requests_rejected_by FOREIGN KEY ([rejected_by]) REFERENCES [users] ([id])
GO

ALTER TABLE [service_request_items] ADD FOREIGN KEY ([service_request_id]) REFERENCES [service_requests] ([id])
GO

ALTER TABLE [service_request_items] ADD CONSTRAINT FK_service_request_items_service FOREIGN KEY ([service_id]) REFERENCES [services] ([id])
GO

CREATE INDEX IX_service_requests_workflow_status ON [service_requests] ([workflow_status], [requested_at])
GO

CREATE INDEX IX_service_requests_zone_contract ON [service_requests] ([zone_id], [contract_id])
GO

CREATE UNIQUE INDEX UX_invoices_service_request_active ON [invoices] ([service_request_id])
WHERE [service_request_id] IS NOT NULL AND [is_deleted] = 0
GO



ALTER TABLE [announcements] ADD FOREIGN KEY ([announcement_type_id]) REFERENCES [announcement_types] ([id])
GO

-- Disable constraint checks for tables with data
ALTER TABLE [plans] NOCHECK CONSTRAINT ALL;
GO
ALTER TABLE [service_types] NOCHECK CONSTRAINT ALL;
GO
ALTER TABLE [payment_methods] NOCHECK CONSTRAINT ALL;
GO

CREATE TABLE collection_remittances (
    id INT IDENTITY(1,1) PRIMARY KEY,
    representative_id INT NOT NULL,
    total_amount DECIMAL(18,2) NOT NULL,
    remitted_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    remittance_method VARCHAR(20) NOT NULL DEFAULT 'CASH',
    bank_deposit_date DATE NULL,
    reference_number NVARCHAR(150) NULL,
    notes NVARCHAR(500) NULL,
    created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    created_by INT NULL,

    CONSTRAINT FK_Remittances_Representative
        FOREIGN KEY (representative_id)
        REFERENCES users(id)
)
GO

CREATE TABLE collection_remittance_lines (
    id INT IDENTITY(1,1) PRIMARY KEY,
    remittance_id INT NOT NULL,
    collection_id INT NOT NULL UNIQUE,

    FOREIGN KEY (remittance_id)
        REFERENCES collection_remittances(id),

    FOREIGN KEY (collection_id)
        REFERENCES collections(id)
)
GO



-- Re-enable constraint checks
ALTER TABLE [plans] WITH CHECK CHECK CONSTRAINT ALL;
GO
ALTER TABLE [service_types] WITH CHECK CHECK CONSTRAINT ALL;
GO
ALTER TABLE [payment_methods] WITH CHECK CHECK CONSTRAINT ALL;
GO

-- Remaining report representatives omitted from the original technical roster.
-- Their direct supervisor is stored in users.manager_user_id; zones are the
-- report's representative/branch assignments.
SET XACT_ABORT ON;
BEGIN TRANSACTION;

DECLARE @RemainingReportReps TABLE (
  username NVARCHAR(100) NOT NULL PRIMARY KEY,
  representative_name_ar NVARCHAR(100) NOT NULL UNIQUE,
  supervisor_name_ar NVARCHAR(100) NOT NULL
);

INSERT INTO @RemainingReportReps (username, representative_name_ar, supervisor_name_ar) VALUES
  (N'tech-rep-077', N'شادى مجدى عبد الفتاح مصطفى', N'كريم علاء الدين عبد العظيم نوح'),
  (N'tech-rep-078', N'احمد محمد نجيب فرج', N'احمد مجدى على رضا عبد السلام'),
  (N'tech-rep-079', N'محمد صبحى حمزة', N'احمد مجدى على رضا عبد السلام'),
  (N'tech-rep-080', N'الطيب سعيد محمد الزقيطى', N'احمد مجدى على رضا عبد السلام'),
  (N'tech-rep-081', N'شادى ناظم عبده محمد شرف', N'مجدى محمد مشهور'),
  (N'tech-rep-082', N'محمد مصطفى مصطفى ابو سمره', N'مجدى محمد مشهور'),
  (N'tech-rep-083', N'احمد رضا عبد اللطيف', N'مجدى محمد مشهور'),
  (N'tech-rep-084', N'محمد عدلي جاد عبد الراضي', N'مينا صبحى صموئيل');

IF EXISTS (
  SELECT 1
  FROM @RemainingReportReps AS source
  LEFT JOIN dbo.users AS supervisor
    ON supervisor.name_ar = source.supervisor_name_ar
    AND supervisor.is_deleted = 0
  WHERE supervisor.id IS NULL
)
  THROW 50000, 'A remaining report representative supervisor could not be resolved.', 1;

DECLARE @RemainingReportRepPasswordHash NVARCHAR(255) = N'$2b$10$SvywYkIzd3UO8Wt8ud6QLOzkdePpLvhyC.cFrU9hFBwXtiJv5IeAW';

INSERT INTO dbo.users (username, password_hash, name_en, name_ar, manager_user_id, is_enabled, is_deleted, created_at)
SELECT source.username, @RemainingReportRepPasswordHash,
  source.representative_name_ar, source.representative_name_ar, supervisor.id,
  1, 0, SYSDATETIME()
FROM @RemainingReportReps AS source
INNER JOIN dbo.users AS supervisor
  ON supervisor.name_ar = source.supervisor_name_ar
  AND supervisor.is_deleted = 0
WHERE NOT EXISTS (
  SELECT 1
  FROM dbo.users AS existing_user
  WHERE existing_user.name_ar = source.representative_name_ar
    AND existing_user.is_deleted = 0
);

DECLARE @RemainingReportRepRoleId INT = (
  SELECT TOP (1) id FROM dbo.roles
  WHERE code = N'TECHNICAL_SUPPORT_ENGINEER' AND is_deleted = 0
);

IF @RemainingReportRepRoleId IS NULL
  THROW 50001, 'The TECHNICAL_SUPPORT_ENGINEER role is required.', 1;

MERGE dbo.user_roles AS target
USING (
  SELECT representative.id AS user_id, @RemainingReportRepRoleId AS role_id
  FROM @RemainingReportReps AS source
  INNER JOIN dbo.users AS representative
    ON representative.name_ar = source.representative_name_ar
    AND representative.is_deleted = 0
) AS source
ON target.user_id = source.user_id AND target.role_id = source.role_id
WHEN MATCHED THEN UPDATE
  SET is_deleted = 0, deleted_at = NULL, deleted_by = NULL, updated_at = SYSDATETIME()
WHEN NOT MATCHED THEN INSERT (user_id, role_id, is_deleted, created_at)
  VALUES (source.user_id, source.role_id, 0, SYSDATETIME());

COMMIT TRANSACTION;
GO

-- Report-derived representative zone ownership. The report hierarchy is
-- already represented by users.manager_user_id, so only representative zones
-- are inserted here. Names without a matching active ERP user are skipped.
DECLARE @ReportUserZones TABLE (
  representative_name_ar NVARCHAR(100) NOT NULL,
  zone_code NVARCHAR(70) NOT NULL,
  PRIMARY KEY (representative_name_ar, zone_code)
);

INSERT INTO @ReportUserZones (representative_name_ar, zone_code) VALUES
(N'ابانوب عماد سعد', N'BR-ASAFRA'),
(N'ابانوب عماد سعد', N'BR-QABBARI'),
(N'ابانوب عماد سعد', N'BR-ITAY'),
(N'ابانوب عماد سعد', N'BR-DAMANHOUR'),
(N'ابانوب عماد سعد', N'BR-KAFR-DAWAR'),
(N'ابانوب عماد سعد', N'BR-MOHARRAM-BEK'),
(N'احمد اسامة محمد طلبة', N'BR-ASSIUT'),
(N'احمد اسامة محمد طلبة', N'BR-OCTOBER'),
(N'احمد اسامة محمد طلبة', N'BR-QUSIYA'),
(N'احمد اسامة محمد طلبة', N'BR-QENA'),
(N'احمد اسامة محمد طلبة', N'BR-HELIOPOLIS'),
(N'احمد انور عبدالعاطى', N'BR-LUXOR'),
(N'احمد جلال قرنى احمد', N'BR-MINYA'),
(N'احمد جلال قرنى احمد', N'BR-HARAM'),
(N'احمد جلال قرنى احمد', N'BR-BELBEIS'),
(N'احمد جلال قرنى احمد', N'BR-BENI-MAZAR'),
(N'احمد جلال قرنى احمد', N'BR-GERGA'),
(N'احمد رضا عبد اللطيف', N'BR-DAMIETTA'),
(N'احمد رضا عبد اللطيف', N'BR-SHERBIN'),
(N'احمد سعد الدين على', N'BR-MANZALA'),
(N'احمد سعد الدين على', N'BR-MANSOURA-E'),
(N'احمد سعد الدين على', N'BR-MANSOURA-W'),
(N'احمد سعد الدين على', N'BR-SHERBIN'),
(N'احمد سعد الدين على', N'BR-MIT-GHAMR'),
(N'احمد عبد الجليل على سيد احمد', N'BR-MAADI'),
(N'احمد عبد الجليل على سيد احمد', N'BR-DESOUK'),
(N'احمد عبد الجليل على سيد احمد', N'BR-KAFR-SHEIKH'),
(N'احمد عبده محمود احمد سمره', N'BR-OCTOBER'),
(N'احمد عبده محمود احمد سمره', N'BR-PORT-SAID'),
(N'احمد عثمان منصور', N'BR-MANSOURA-E'),
(N'احمد عثمان منصور', N'BR-MANSOURA-W'),
(N'احمد عثمان منصور', N'BR-SHERBIN'),
(N'احمد عثمان منصور', N'BR-MIT-GHAMR'),
(N'احمد مجدى على رضا عبد السلام', N'BR-AWAYED'),
(N'احمد مجدى على رضا عبد السلام', N'BR-FALAKI'),
(N'احمد مجدى على رضا عبد السلام', N'BR-QABBARI'),
(N'احمد مجدى على رضا عبد السلام', N'BR-KAFR-DAWAR'),
(N'احمد محمد احمد زنباعى', N'BR-ISMAILIA'),
(N'احمد محمد احمد محمد عبد العال', N'BR-MINYA'),
(N'احمد محمد احمد محمد عبد العال', N'BR-BENI-SUEF'),
(N'احمد محمد احمد محمد عبد العال', N'BR-BENI-MAZAR'),
(N'احمد محمد السيد عبد الحميد احمد على', N'BR-SAWAH'),
(N'احمد محمد السيد عبد الحميد احمد على', N'BR-FALAKI'),
(N'احمد محمد السيد عبد الحميد احمد على', N'BR-QOBBA'),
(N'احمد محمد السيد عبد الحميد احمد على', N'BR-MAADI'),
(N'احمد محمد السيد عبد الحميد احمد على', N'BR-MANSOURA-E'),
(N'احمد محمد السيد عبد الحميد احمد على', N'BR-BELBEIS'),
(N'احمد محمد السيد عبد الحميد احمد على', N'BR-NASR-CITY'),
(N'احمد محمد السيد عبد الحميد احمد على', N'BR-HELIOPOLIS'),
(N'احمد محمد السيد عبد الحميد احمد على', N'BR-MOSTAFA-EL-NAHHAS'),
(N'احمد محمد رفعت رشاد الغطاس', N'BR-PORT-SAID'),
(N'احمد محمد رفعت رشاد الغطاس', N'BR-DAMIETTA'),
(N'احمد محمد نجيب فرج', N'BR-ASAFRA'),
(N'احمد محمد نجيب فرج', N'BR-FALAKI'),
(N'احمد محمد نجيب فرج', N'BR-QABBARI'),
(N'احمد محمد نجيب فرج', N'BR-SMOUHA'),
(N'احمد محمد نجيب فرج', N'BR-KAFR-DAWAR'),
(N'احمد محمد نجيب فرج', N'BR-MOHARRAM-BEK'),
(N'اسلام محمد عوض', N'BR-OCTOBER'),
(N'اسلام محمد عوض', N'BR-AMIRIYA'),
(N'اسلام محمد عوض', N'BR-ZEITOUN'),
(N'اسلام محمد عوض', N'BR-SAWAH'),
(N'اسلام محمد عوض', N'BR-HURGHADA'),
(N'اسلام محمد عوض', N'BR-QOBBA'),
(N'اسلام محمد عوض', N'BR-MAADI'),
(N'اسلام محمد عوض', N'BR-ITAY'),
(N'اسلام محمد عوض', N'BR-BELBEIS'),
(N'اسلام محمد عوض', N'BR-HELWAN'),
(N'اسلام محمد عوض', N'BR-DAR-EL-SALAM'),
(N'اسلام محمد عوض', N'BR-SMOUHA'),
(N'اسلام محمد عوض', N'BR-SHUBRA-KHEIMA'),
(N'اسلام محمد عوض', N'BR-SHEBIN-QANATER'),
(N'اسلام محمد عوض', N'BR-QUESNA'),
(N'اسلام محمد عوض', N'BR-NASR-CITY'),
(N'اسلام محمد عوض', N'BR-HELIOPOLIS'),
(N'اسلام محمد عوض', N'BR-MOSTAFA-EL-NAHHAS'),
(N'اسلام محمد محمد حميدة', N'BR-FAYOUM'),
(N'اسلام محمد محمد حميدة', N'BR-HARAM'),
(N'اسلام محمد محمد حميدة', N'BR-BENI-SUEF'),
(N'السيد ابراهيم السيد متولى', N'BR-MAHALLA'),
(N'السيد ابراهيم السيد متولى', N'BR-DESOUK'),
(N'السيد ابراهيم السيد متولى', N'BR-KAFR-SHEIKH'),
(N'السيد سليمان سعد', N'BR-OCTOBER'),
(N'السيد سليمان سعد', N'BR-UNIVERSITY'),
(N'السيد سليمان سعد', N'BR-QAWMIA'),
(N'السيد سليمان سعد', N'BR-FAQOUS'),
(N'السيد عبد الرحمن السيد محمد', N'BR-OCTOBER'),
(N'السيد عبد الرحمن السيد محمد', N'BR-BARAGIL'),
(N'السيد عبد الرحمن السيد محمد', N'BR-SAWAH'),
(N'السيد عبد الرحمن السيد محمد', N'BR-SUEZ'),
(N'السيد عبد الرحمن السيد محمد', N'BR-MANSOURA-E'),
(N'السيد عبد الرحمن السيد محمد', N'BR-MOHANDESSIN'),
(N'السيد عبد الرحمن السيد محمد', N'BR-HARAM'),
(N'السيد عبد الرحمن السيد محمد', N'BR-TAMWA'),
(N'السيد عبد الرحمن السيد محمد', N'BR-FAISAL'),
(N'السيد عبد الفتاح السيد بحيرى', N'BR-QABBARI'),
(N'السيد عبد الفتاح السيد بحيرى', N'BR-ITAY'),
(N'السيد عبد الفتاح السيد بحيرى', N'BR-DAMANHOUR'),
(N'السيد عبد الفتاح السيد بحيرى', N'BR-SHEBIN-KOM'),
(N'السيد عبد الفتاح السيد بحيرى', N'BR-KAFR-DAWAR'),
(N'السيد عبد الفتاح السيد بحيرى', N'BR-MOHARRAM-BEK'),
(N'الطيب سعيد محمد الزقيطى', N'BR-ASHMOUN'),
(N'الطيب سعيد محمد الزقيطى', N'BR-OCTOBER'),
(N'الطيب سعيد محمد الزقيطى', N'BR-ITAY'),
(N'الطيب سعيد محمد الزقيطى', N'BR-DAMANHOUR'),
(N'الطيب سعيد محمد الزقيطى', N'BR-SHEBIN-KOM'),
(N'الطيب سعيد محمد الزقيطى', N'BR-KAFR-DAWAR'),
(N'امير شوقى محمد', N'BR-ASHMOUN'),
(N'امير شوقى محمد', N'BR-OCTOBER'),
(N'امير شوقى محمد', N'BR-SHEBIN-KOM'),
(N'امير شوقى محمد', N'BR-QUESNA'),
(N'حسام ابو المجدى عبد العزيز', N'BR-SUEZ'),
(N'حسام ابو المجدى عبد العزيز', N'BR-HURGHADA'),
(N'حسام ابو المجدى عبد العزيز', N'BR-MINYA'),
(N'حسام ابو المجدى عبد العزيز', N'BR-HARAM'),
(N'حسن عاطف حسن محمد', N'BR-OCTOBER'),
(N'حسن عاطف حسن محمد', N'BR-GERGA'),
(N'حسن عاطف حسن محمد', N'BR-QENA'),
(N'حسن عاطف حسن محمد', N'BR-NAG-HAMMADI'),
(N'حسن محمود حسن الشريف', N'BR-ARISH'),
(N'حسن محمود حسن الشريف', N'BR-QOBBA'),
(N'حماده محمد سيد محمد', N'BR-ASWAN'),
(N'حماده محمد سيد محمد', N'BR-LUXOR'),
(N'خالد حسن فهمى مرسى', N'BR-OCTOBER'),
(N'خالد حسن فهمى مرسى', N'BR-BARAGIL'),
(N'خالد حسن فهمى مرسى', N'BR-MAADI'),
(N'خالد حسن فهمى مرسى', N'BR-MOHANDESSIN'),
(N'خالد حسن فهمى مرسى', N'BR-HARAM'),
(N'خالد حسن فهمى مرسى', N'BR-COMMERCIAL'),
(N'خالد حسن فهمى مرسى', N'BR-DAR-EL-SALAM'),
(N'خالد حسن فهمى مرسى', N'BR-TAMWA'),
(N'خالد حسن فهمى مرسى', N'BR-FAISAL'),
(N'خالد حسن فهمى مرسى', N'BR-NASR-CITY'),
(N'خالد حسن فهمى مرسى', N'BR-HELIOPOLIS'),
(N'خالد حسن فهمى مرسى', N'BR-MOSTAFA-EL-NAHHAS'),
(N'خليل رضا خليل حسنين', N'BR-HURGHADA'),
(N'خليل رضا خليل حسنين', N'BR-MINYA'),
(N'ريمون عاطف حليم لطف الله', N'BR-ASSIUT'),
(N'ريمون عاطف حليم لطف الله', N'BR-QUSIYA'),
(N'ريمون مجدى شاكر', N'BR-AMIRIYA'),
(N'ريمون مجدى شاكر', N'BR-ZEITOUN'),
(N'ريمون مجدى شاكر', N'BR-SAWAH'),
(N'ريمون مجدى شاكر', N'BR-QOBBA'),
(N'ريمون مجدى شاكر', N'BR-MOHANDESSIN'),
(N'ريمون مجدى شاكر', N'BR-SHUBRA'),
(N'ريمون مجدى شاكر', N'BR-NASR-CITY'),
(N'ريمون مجدى شاكر', N'BR-HELIOPOLIS'),
(N'ريمون مجدى شاكر', N'BR-MOSTAFA-EL-NAHHAS'),
(N'سامح سعيد احمد عباس', N'BR-AMIRIYA'),
(N'سامح سعيد احمد عباس', N'BR-SAWAH'),
(N'سامح سعيد احمد عباس', N'BR-QOBBA'),
(N'سامح سعيد احمد عباس', N'BR-HARAM'),
(N'سامح سعيد احمد عباس', N'BR-SHUBRA'),
(N'سامح سعيد احمد عباس', N'BR-SHUBRA-KHEIMA'),
(N'سامح سعيد احمد عباس', N'BR-SHEBIN-QANATER'),
(N'سامح سعيد احمد عباس', N'BR-NASR-CITY'),
(N'سامح سعيد احمد عباس', N'BR-HELIOPOLIS'),
(N'سيف الاسلام محمد عبد الحميد', N'BR-OCTOBER'),
(N'سيف الاسلام محمد عبد الحميد', N'BR-BARAGIL'),
(N'سيف الاسلام محمد عبد الحميد', N'BR-QABBARI'),
(N'سيف الاسلام محمد عبد الحميد', N'BR-MANZALA'),
(N'سيف الاسلام محمد عبد الحميد', N'BR-MANSOURA-E'),
(N'سيف الاسلام محمد عبد الحميد', N'BR-MOHANDESSIN'),
(N'سيف الاسلام محمد عبد الحميد', N'BR-HARAM'),
(N'سيف الاسلام محمد عبد الحميد', N'BR-IMBABA'),
(N'سيف الاسلام محمد عبد الحميد', N'BR-FAISAL'),
(N'سيف الاسلام محمد عبد الحميد', N'BR-HELIOPOLIS'),
(N'شادى مجدى عبد الفتاح مصطفى', N'BR-MAADI'),
(N'شادى مجدى عبد الفتاح مصطفى', N'BR-HARAM'),
(N'شادى مجدى عبد الفتاح مصطفى', N'BR-DAR-EL-SALAM'),
(N'شادى مجدى عبد الفتاح مصطفى', N'BR-TAMWA'),
(N'شادى مجدى عبد الفتاح مصطفى', N'BR-NASR-CITY'),
(N'شادى مجدى عبد الفتاح مصطفى', N'BR-DOWNTOWN'),
(N'شادى ناظم عبده محمد شرف', N'BR-MANZALA'),
(N'شادى ناظم عبده محمد شرف', N'BR-DAR-EL-SALAM'),
(N'شادى ناظم عبده محمد شرف', N'BR-DAMIETTA'),
(N'شريف عبد الهادى الشحات', N'BR-MAADI'),
(N'شريف عبد الهادى الشحات', N'BR-MOHANDESSIN'),
(N'شريف عبد الهادى الشحات', N'BR-HELWAN'),
(N'شريف عبد الهادى الشحات', N'BR-DAR-EL-SALAM'),
(N'شريف عبد الهادى الشحات', N'BR-TAMWA'),
(N'شريف عبد الهادى الشحات', N'BR-NASR-CITY'),
(N'شريف محمد عبد الكريم طه', N'BR-AWAYED'),
(N'شريف محمد عبد الكريم طه', N'BR-FALAKI'),
(N'شريف محمد عبد الكريم طه', N'BR-QABBARI'),
(N'شريف محمد عبد الكريم طه', N'BR-KAFR-DAWAR'),
(N'ضياء محمد علاء الدين جاد', N'BR-DAMANHOUR'),
(N'ضياء محمد علاء الدين جاد', N'BR-SMOUHA'),
(N'ضياء محمد علاء الدين جاد', N'BR-KAFR-DAWAR'),
(N'عبد الحميد كريم عبد الحميد', N'BR-OCTOBER'),
(N'عبد الحميد كريم عبد الحميد', N'BR-BARAGIL'),
(N'عبد الحميد كريم عبد الحميد', N'BR-QOBBA'),
(N'عبد الحميد كريم عبد الحميد', N'BR-MAADI'),
(N'عبد الحميد كريم عبد الحميد', N'BR-MOHANDESSIN'),
(N'عبد الحميد كريم عبد الحميد', N'BR-HARAM'),
(N'عبد الحميد كريم عبد الحميد', N'BR-IMBABA'),
(N'عبد الحميد كريم عبد الحميد', N'BR-BELBEIS'),
(N'عبد الحميد كريم عبد الحميد', N'BR-HELWAN'),
(N'عبد الحميد كريم عبد الحميد', N'BR-DAR-EL-SALAM'),
(N'عبد الحميد كريم عبد الحميد', N'BR-NASR-CITY'),
(N'عبد الحميد كريم عبد الحميد', N'BR-HELIOPOLIS'),
(N'عبد الحميد كريم عبد الحميد', N'BR-MOSTAFA-EL-NAHHAS'),
(N'عبد الحميد كريم عبد الحميد', N'BR-DOWNTOWN'),
(N'عبد الدايم محمد عبد الدايم محمد شاهين', N'BR-QAWMIA'),
(N'عبد الدايم محمد عبد الدايم محمد شاهين', N'BR-BANHA'),
(N'عبد الدايم محمد عبد الدايم محمد شاهين', N'BR-NASR-CITY'),
(N'عبد الدايم محمد عبد الدايم محمد شاهين', N'BR-MIT-GHAMR'),
(N'عبد الرحمن حسين عبد الرحمن حسين', N'BR-ASSIUT'),
(N'عبد الرحمن حسين عبد الرحمن حسين', N'BR-BARAGIL'),
(N'عبد الرحمن حسين عبد الرحمن حسين', N'BR-MOHANDESSIN'),
(N'عبد الرحمن حسين عبد الرحمن حسين', N'BR-HARAM'),
(N'عبد الرحمن حسين عبد الرحمن حسين', N'BR-TAMWA'),
(N'عبد الرحمن حسين عبد الرحمن حسين', N'BR-FAISAL'),
(N'عبد الرحمن حسين عبد الرحمن حسين', N'BR-HELIOPOLIS'),
(N'عبدالله فرج عبد العزيز صادق', N'BR-STADIUM'),
(N'عبدالله فرج عبد العزيز صادق', N'BR-AMIRIYA'),
(N'عبدالله فرج عبد العزيز صادق', N'BR-SUEZ'),
(N'عبدالله فرج عبد العزيز صادق', N'BR-QOBBA'),
(N'عبدالله فرج عبد العزيز صادق', N'BR-MAADI'),
(N'عبدالله فرج عبد العزيز صادق', N'BR-MOHANDESSIN'),
(N'عبدالله فرج عبد العزيز صادق', N'BR-HARAM'),
(N'عبدالله فرج عبد العزيز صادق', N'BR-SHUBRA'),
(N'عبدالله فرج عبد العزيز صادق', N'BR-NASR-CITY'),
(N'عبدالله فرج عبد العزيز صادق', N'BR-HELIOPOLIS'),
(N'عبدالله فرج عبد العزيز صادق', N'BR-MOSTAFA-EL-NAHHAS'),
(N'على خالد صديق محمد', N'BR-OCTOBER'),
(N'على خالد صديق محمد', N'BR-BARAGIL'),
(N'على خالد صديق محمد', N'BR-MAADI'),
(N'على خالد صديق محمد', N'BR-MINYA'),
(N'على خالد صديق محمد', N'BR-MOHANDESSIN'),
(N'على خالد صديق محمد', N'BR-HARAM'),
(N'على خالد صديق محمد', N'BR-IMBABA'),
(N'على خالد صديق محمد', N'BR-BANHA'),
(N'على خالد صديق محمد', N'BR-DAR-EL-SALAM'),
(N'على خالد صديق محمد', N'BR-FAISAL'),
(N'على خالد صديق محمد', N'BR-HELIOPOLIS'),
(N'على خالد صديق محمد', N'BR-MOSTAFA-EL-NAHHAS'),
(N'عماد حمدى حامد', N'BR-OCTOBER'),
(N'عماد حمدى حامد', N'BR-BARAGIL'),
(N'عماد حمدى حامد', N'BR-MANSOURA-W'),
(N'عماد حمدى حامد', N'BR-MOHANDESSIN'),
(N'عماد حمدى حامد', N'BR-HARAM'),
(N'عماد حمدى حامد', N'BR-IMBABA'),
(N'عماد حمدى حامد', N'BR-SHUBRA'),
(N'عماد حمدى حامد', N'BR-FAISAL'),
(N'عماد شنودة شندى', N'BR-OCTOBER'),
(N'عماد شنودة شندى', N'BR-HURGHADA'),
(N'عماد شنودة شندى', N'BR-HARAM'),
(N'عماد شنودة شندى', N'BR-GERGA'),
(N'عماد شنودة شندى', N'BR-SOHAG'),
(N'عماد شنودة شندى', N'BR-SOHAG-E'),
(N'عماد شنودة شندى', N'BR-SHUBRA'),
(N'عماد شنودة شندى', N'BR-TAMWA'),
(N'عماد شنودة شندى', N'BR-QENA'),
(N'عماد عطا محمد بيومى', N'BR-ASHMOUN'),
(N'عماد عطا محمد بيومى', N'BR-OCTOBER'),
(N'عماد عطا محمد بيومى', N'BR-MAADI'),
(N'عماد عطا محمد بيومى', N'BR-MOHANDESSIN'),
(N'عماد عطا محمد بيومى', N'BR-HARAM'),
(N'عماد عطا محمد بيومى', N'BR-IMBABA'),
(N'عماد عطا محمد بيومى', N'BR-ITAY'),
(N'عماد عطا محمد بيومى', N'BR-BANHA'),
(N'عماد عطا محمد بيومى', N'BR-SHUBRA-KHEIMA'),
(N'عماد عطا محمد بيومى', N'BR-SHEBIN-QANATER'),
(N'عماد عطا محمد بيومى', N'BR-SHEBIN-KOM'),
(N'عماد عطا محمد بيومى', N'BR-MOSTAFA-EL-NAHHAS'),
(N'عمر مصطفى ابراهيم رمضان', N'BR-OCTOBER'),
(N'عمر مصطفى ابراهيم رمضان', N'BR-BARAGIL'),
(N'عمر مصطفى ابراهيم رمضان', N'BR-SAWAH'),
(N'عمر مصطفى ابراهيم رمضان', N'BR-MAADI'),
(N'عمر مصطفى ابراهيم رمضان', N'BR-MOHANDESSIN'),
(N'عمر مصطفى ابراهيم رمضان', N'BR-HARAM'),
(N'عمر مصطفى ابراهيم رمضان', N'BR-IMBABA'),
(N'عمر مصطفى ابراهيم رمضان', N'BR-SOHAG-E'),
(N'عمر مصطفى ابراهيم رمضان', N'BR-FAISAL'),
(N'عمر مصطفى ابراهيم رمضان', N'BR-DOWNTOWN'),
(N'عمرو شحاتة ثابت', N'BR-SELSALA'),
(N'عمرو شحاتة ثابت', N'BR-MAADI'),
(N'عمرو شحاتة ثابت', N'BR-MOHANDESSIN'),
(N'عمرو شحاتة ثابت', N'BR-HARAM'),
(N'عمرو شحاتة ثابت', N'BR-DAR-EL-SALAM'),
(N'عمرو شحاتة ثابت', N'BR-SHUBRA'),
(N'عمرو شحاتة ثابت', N'BR-TAMWA'),
(N'عمرو شحاتة ثابت', N'BR-FAISAL'),
(N'عمرو شحاتة ثابت', N'BR-NASR-CITY'),
(N'عمرو شحاتة ثابت', N'BR-HELIOPOLIS'),
(N'كريم علاء الدين عبد العظيم نوح', N'BR-OCTOBER'),
(N'كريم علاء الدين عبد العظيم نوح', N'BR-ZEITOUN'),
(N'كريم علاء الدين عبد العظيم نوح', N'BR-FAYOUM'),
(N'كريم علاء الدين عبد العظيم نوح', N'BR-QOBBA'),
(N'كريم علاء الدين عبد العظيم نوح', N'BR-MAADI'),
(N'كريم علاء الدين عبد العظيم نوح', N'BR-MOHANDESSIN'),
(N'كريم علاء الدين عبد العظيم نوح', N'BR-HARAM'),
(N'كريم علاء الدين عبد العظيم نوح', N'BR-IMBABA'),
(N'كريم علاء الدين عبد العظيم نوح', N'BR-BENI-SUEF'),
(N'كريم علاء الدين عبد العظيم نوح', N'BR-DAR-EL-SALAM'),
(N'كريم علاء الدين عبد العظيم نوح', N'BR-TAMWA'),
(N'كريم علاء الدين عبد العظيم نوح', N'BR-FAISAL'),
(N'كريم علاء الدين عبد العظيم نوح', N'BR-NASR-CITY'),
(N'كريم علاء الدين عبد العظيم نوح', N'BR-HELIOPOLIS'),
(N'كريم علاء الدين عبد العظيم نوح', N'BR-DOWNTOWN'),
(N'كريم محمد صالح حسين بدوى', N'BR-ZEITOUN'),
(N'كريم محمد صالح حسين بدوى', N'BR-SAWAH'),
(N'كريم محمد صالح حسين بدوى', N'BR-QOBBA'),
(N'كريم محمد صالح حسين بدوى', N'BR-DAR-EL-SALAM'),
(N'كريم محمد صالح حسين بدوى', N'BR-SHEBIN-QANATER'),
(N'كريم محمود عبد الغنى محمد', N'BR-AMIRIYA'),
(N'كريم محمود عبد الغنى محمد', N'BR-QOBBA'),
(N'كريم محمود عبد الغنى محمد', N'BR-MAADI'),
(N'كريم محمود عبد الغنى محمد', N'BR-NASR-CITY'),
(N'كريم محمود عبد الغنى محمد', N'BR-HELIOPOLIS'),
(N'كريم محمود عبد الغنى محمد', N'BR-MOSTAFA-EL-NAHHAS'),
(N'كيرلس انيس اديب', N'BR-HURGHADA'),
(N'كيرلس انيس اديب', N'BR-GERGA'),
(N'كيرلس انيس اديب', N'BR-SOHAG'),
(N'كيرلس انيس اديب', N'BR-SOHAG-E'),
(N'كيرلس انيس اديب', N'BR-NAG-HAMMADI'),
(N'ماثيو وليم فهمى عطا الله', N'BR-ASWAN'),
(N'مايكل حفظى عيسى', N'BR-QUSIYA'),
(N'مايكل حفظى عيسى', N'BR-COMMERCIAL'),
(N'مجدى محمد مشهور', N'BR-MANZALA'),
(N'مجدى محمد مشهور', N'BR-MANSOURA-E'),
(N'مجدى محمد مشهور', N'BR-MANSOURA-W'),
(N'مجدى محمد مشهور', N'BR-DAMIETTA'),
(N'مجدى محمد مشهور', N'BR-SHERBIN'),
(N'مجدى محمد مشهور', N'BR-MIT-GHAMR'),
(N'محمد احمد الشيخ عبد الرحمن', N'BR-SUEZ'),
(N'محمد احمد عبد السلام جلال', N'BR-MANSOURA-E'),
(N'محمد احمد عبد السلام جلال', N'BR-DAMIETTA'),
(N'محمد احمد عبد السلام جلال', N'BR-SHERBIN'),
(N'محمد احمد يوسف محمد عوض', N'BR-SELSALA'),
(N'محمد احمد يوسف محمد عوض', N'BR-MAHALLA'),
(N'محمد احمد يوسف محمد عوض', N'BR-MANSOURA-E'),
(N'محمد الامير محمد محمد مبارك الشنتلى', N'BR-ASSIUT'),
(N'محمد الامير محمد محمد مبارك الشنتلى', N'BR-ASAFRA'),
(N'محمد الامير محمد محمد مبارك الشنتلى', N'BR-HURGHADA'),
(N'محمد الامير محمد محمد مبارك الشنتلى', N'BR-SOHAG'),
(N'محمد الامير محمد محمد مبارك الشنتلى', N'BR-SOHAG-E'),
(N'محمد حسن بسيونى عطية', N'BR-OCTOBER'),
(N'محمد حسن بسيونى عطية', N'BR-STADIUM'),
(N'محمد حسن بسيونى عطية', N'BR-MAMOUN'),
(N'محمد حسن بسيونى عطية', N'BR-DESOUK'),
(N'محمد حسن بسيونى عطية', N'BR-KAFR-ZAYAT'),
(N'محمد حسن بسيونى عطية', N'BR-KAFR-SHEIKH'),
(N'محمد زهير عبد الحميد سليمان', N'BR-DESOUK'),
(N'محمد زهير عبد الحميد سليمان', N'BR-KAFR-SHEIKH'),
(N'محمد سعيد اسماعيل العزيزى', N'BR-AMIRIYA'),
(N'محمد سعيد اسماعيل العزيزى', N'BR-ZEITOUN'),
(N'محمد سعيد اسماعيل العزيزى', N'BR-SAWAH'),
(N'محمد سعيد اسماعيل العزيزى', N'BR-QOBBA'),
(N'محمد سعيد اسماعيل العزيزى', N'BR-HARAM'),
(N'محمد سعيد اسماعيل العزيزى', N'BR-DAR-EL-SALAM'),
(N'محمد سعيد اسماعيل العزيزى', N'BR-SHUBRA-KHEIMA'),
(N'محمد سعيد اسماعيل العزيزى', N'BR-HELIOPOLIS'),
(N'محمد سعيد رزق ابراهيم', N'BR-BANHA'),
(N'محمد سعيد رزق ابراهيم', N'BR-SHUBRA-KHEIMA'),
(N'محمد سعيد رزق ابراهيم', N'BR-SHEBIN-QANATER'),
(N'محمد صبحى حمزة', N'BR-OCTOBER'),
(N'محمد صبحى حمزة', N'BR-AWAYED'),
(N'محمد صبحى حمزة', N'BR-FALAKI'),
(N'محمد صبحى حمزة', N'BR-QABBARI'),
(N'محمد صلاح سعد محمد السعدنى', N'BR-AMIRIYA'),
(N'محمد صلاح سعد محمد السعدنى', N'BR-ZEITOUN'),
(N'محمد صلاح سعد محمد السعدنى', N'BR-SELSALA'),
(N'محمد صلاح سعد محمد السعدنى', N'BR-SAWAH'),
(N'محمد صلاح سعد محمد السعدنى', N'BR-QABBARI'),
(N'محمد صلاح سعد محمد السعدنى', N'BR-QOBBA'),
(N'محمد صلاح سعد محمد السعدنى', N'BR-MAADI'),
(N'محمد صلاح سعد محمد السعدنى', N'BR-DAR-EL-SALAM'),
(N'محمد صلاح سعد محمد السعدنى', N'BR-SHUBRA'),
(N'محمد صلاح سعد محمد السعدنى', N'BR-NASR-CITY'),
(N'محمد صلاح سعد محمد السعدنى', N'BR-HELIOPOLIS'),
(N'محمد صلاح سعد محمد السعدنى', N'BR-MOSTAFA-EL-NAHHAS'),
(N'محمد صلاح سعد محمد السعدنى', N'BR-DOWNTOWN'),
(N'محمد عبد الفتاح اسماعيل نصير', N'BR-AMIRIYA'),
(N'محمد عبد الفتاح اسماعيل نصير', N'BR-ZEITOUN'),
(N'محمد عبد الفتاح اسماعيل نصير', N'BR-SAWAH'),
(N'محمد عبد الفتاح اسماعيل نصير', N'BR-QOBBA'),
(N'محمد عبد الفتاح اسماعيل نصير', N'BR-MAADI'),
(N'محمد عبد الفتاح اسماعيل نصير', N'BR-MOHANDESSIN'),
(N'محمد عبد الفتاح اسماعيل نصير', N'BR-HARAM'),
(N'محمد عبد الفتاح اسماعيل نصير', N'BR-IMBABA'),
(N'محمد عبد الفتاح اسماعيل نصير', N'BR-BELBEIS'),
(N'محمد عبد الفتاح اسماعيل نصير', N'BR-DAR-EL-SALAM'),
(N'محمد عبد الفتاح اسماعيل نصير', N'BR-SHUBRA'),
(N'محمد عبد الفتاح اسماعيل نصير', N'BR-SHUBRA-KHEIMA'),
(N'محمد عبد الفتاح اسماعيل نصير', N'BR-FAISAL'),
(N'محمد عبد الفتاح اسماعيل نصير', N'BR-NASR-CITY'),
(N'محمد عبد الفتاح اسماعيل نصير', N'BR-HELIOPOLIS'),
(N'محمد عبد الفتاح اسماعيل نصير', N'BR-DOWNTOWN'),
(N'محمد عبد المقصود محمد عبد المقصود', N'BR-AMIRIYA'),
(N'محمد عبد المقصود محمد عبد المقصود', N'BR-ZEITOUN'),
(N'محمد عبد المقصود محمد عبد المقصود', N'BR-SAWAH'),
(N'محمد عبد المقصود محمد عبد المقصود', N'BR-QOBBA'),
(N'محمد عبد المقصود محمد عبد المقصود', N'BR-GERGA'),
(N'محمد عبد المقصود محمد عبد المقصود', N'BR-HELWAN'),
(N'محمد عبد المقصود محمد عبد المقصود', N'BR-DAR-EL-SALAM'),
(N'محمد عبد المقصود محمد عبد المقصود', N'BR-SHUBRA'),
(N'محمد عبد المقصود محمد عبد المقصود', N'BR-SHUBRA-KHEIMA'),
(N'محمد عبد المقصود محمد عبد المقصود', N'BR-FAISAL'),
(N'محمد عبد المقصود محمد عبد المقصود', N'BR-NASR-CITY'),
(N'محمد عبد المقصود محمد عبد المقصود', N'BR-HELIOPOLIS'),
(N'محمد عبد المقصود محمد عبد المقصود', N'BR-DOWNTOWN'),
(N'محمد عدلي جاد عبد الراضي', N'BR-GERGA'),
(N'محمد عدلي جاد عبد الراضي', N'BR-NAG-HAMMADI'),
(N'محمد عزت فهمى ابراهيم', N'BR-ZEITOUN'),
(N'محمد عزت فهمى ابراهيم', N'BR-SAWAH'),
(N'محمد عزت فهمى ابراهيم', N'BR-HURGHADA'),
(N'محمد عزت فهمى ابراهيم', N'BR-QOBBA'),
(N'محمد عزت فهمى ابراهيم', N'BR-SHEBIN-QANATER'),
(N'محمد عزت فهمى ابراهيم', N'BR-NASR-CITY'),
(N'محمد عزت فهمى ابراهيم', N'BR-HELIOPOLIS'),
(N'محمد عنتر صديق البسيونى', N'BR-ASAFRA'),
(N'محمد عنتر صديق البسيونى', N'BR-AWAYED'),
(N'محمد عنتر صديق البسيونى', N'BR-FALAKI'),
(N'محمد عنتر صديق البسيونى', N'BR-QABBARI'),
(N'محمد عنتر صديق البسيونى', N'BR-SMOUHA'),
(N'محمد عنتر صديق البسيونى', N'BR-KAFR-DAWAR'),
(N'محمد عنتر صديق البسيونى', N'BR-MOHARRAM-BEK'),
(N'محمد عيد احمد احمد البسيونى', N'BR-ZOHOUR'),
(N'محمد عيد احمد احمد البسيونى', N'BR-ZEITOUN'),
(N'محمد عيد احمد احمد البسيونى', N'BR-QAWMIA'),
(N'محمد عيد احمد احمد البسيونى', N'BR-BELBEIS'),
(N'محمد عيد احمد احمد البسيونى', N'BR-BANHA'),
(N'محمد كمال توفيق وهدان', N'BR-ASWAN'),
(N'محمد كمال توفيق وهدان', N'BR-ASSIUT'),
(N'محمد كمال توفيق وهدان', N'BR-OCTOBER'),
(N'محمد كمال توفيق وهدان', N'BR-LUXOR'),
(N'محمد كمال توفيق وهدان', N'BR-AMIRIYA'),
(N'محمد كمال توفيق وهدان', N'BR-SELSALA'),
(N'محمد كمال توفيق وهدان', N'BR-HURGHADA'),
(N'محمد كمال توفيق وهدان', N'BR-QOBBA'),
(N'محمد كمال توفيق وهدان', N'BR-MAADI'),
(N'محمد كمال توفيق وهدان', N'BR-MANSOURA-E'),
(N'محمد كمال توفيق وهدان', N'BR-MINYA'),
(N'محمد كمال توفيق وهدان', N'BR-MOHANDESSIN'),
(N'محمد كمال توفيق وهدان', N'BR-HARAM'),
(N'محمد كمال توفيق وهدان', N'BR-ITAY'),
(N'محمد كمال توفيق وهدان', N'BR-GERGA'),
(N'محمد كمال توفيق وهدان', N'BR-DAR-EL-SALAM'),
(N'محمد كمال توفيق وهدان', N'BR-SOHAG'),
(N'محمد كمال توفيق وهدان', N'BR-SOHAG-E'),
(N'محمد كمال توفيق وهدان', N'BR-SHUBRA-KHEIMA'),
(N'محمد كمال توفيق وهدان', N'BR-SHEBIN-KOM'),
(N'محمد كمال توفيق وهدان', N'BR-TAMWA'),
(N'محمد كمال توفيق وهدان', N'BR-FAISAL'),
(N'محمد كمال توفيق وهدان', N'BR-QENA'),
(N'محمد كمال توفيق وهدان', N'BR-NASR-CITY'),
(N'محمد كمال توفيق وهدان', N'BR-HELIOPOLIS'),
(N'محمد كمال توفيق وهدان', N'BR-MOSTAFA-EL-NAHHAS'),
(N'محمد كمال توفيق وهدان', N'BR-NAG-HAMMADI'),
(N'محمد كمال توفيق وهدان', N'BR-DOWNTOWN'),
(N'محمد محمد حسن ابو يوسف', N'BR-STADIUM'),
(N'محمد محمد حسن ابو يوسف', N'BR-SAWAH'),
(N'محمد محمد حسن ابو يوسف', N'BR-MAMOUN'),
(N'محمد محمد حسن ابو يوسف', N'BR-ITAY'),
(N'محمد محمد حسن ابو يوسف', N'BR-KAFR-ZAYAT'),
(N'محمد محمد سعيد عبد الفتاح', N'BR-AMIRIYA'),
(N'محمد محمد سعيد عبد الفتاح', N'BR-ZEITOUN'),
(N'محمد محمد سعيد عبد الفتاح', N'BR-SAWAH'),
(N'محمد محمد سعيد عبد الفتاح', N'BR-QOBBA'),
(N'محمد محمد سعيد عبد الفتاح', N'BR-MAADI'),
(N'محمد محمد سعيد عبد الفتاح', N'BR-COMMERCIAL'),
(N'محمد محمد سعيد عبد الفتاح', N'BR-SHUBRA-KHEIMA'),
(N'محمد محمد سعيد عبد الفتاح', N'BR-NASR-CITY'),
(N'محمد محمد سعيد عبد الفتاح', N'BR-HELIOPOLIS'),
(N'محمد محمد سعيد عبد الفتاح', N'BR-DOWNTOWN'),
(N'محمد مصطفى مصطفى ابو سمره', N'BR-MANZALA'),
(N'محمد مصطفى مصطفى ابو سمره', N'BR-DAMIETTA'),
(N'محمد مصطفى مصطفى ابو سمره', N'BR-SHERBIN'),
(N'محمد معتوق محمد حسن', N'BR-LUXOR'),
(N'محمد معتوق محمد حسن', N'BR-QENA'),
(N'محمد معتوق محمد حسن', N'BR-NAG-HAMMADI'),
(N'محمد مهدى فؤاد', N'BR-FALAKI'),
(N'محمد مهدى فؤاد', N'BR-QOBBA'),
(N'محمد مهدى فؤاد', N'BR-QAWMIA'),
(N'محمد مهدى فؤاد', N'BR-MOHANDESSIN'),
(N'محمد مهدى فؤاد', N'BR-HARAM'),
(N'محمد مهدى فؤاد', N'BR-BELBEIS'),
(N'محمد مهدى فؤاد', N'BR-BANHA'),
(N'محمد مهدى فؤاد', N'BR-HELWAN'),
(N'محمد مهدى فؤاد', N'BR-SHUBRA'),
(N'محمد مهدى فؤاد', N'BR-SHUBRA-KHEIMA'),
(N'محمد مهدى فؤاد', N'BR-SHEBIN-QANATER'),
(N'محمد مهدى فؤاد', N'BR-QUESNA'),
(N'محمد مهدى فؤاد', N'BR-MOSTAFA-EL-NAHHAS'),
(N'محمد نور مختار على', N'BR-ASSIUT'),
(N'محمد نور مختار على', N'BR-QUSIYA'),
(N'محمد نور مختار على', N'BR-MINYA'),
(N'محمود ايمن سعد', N'BR-SAWAH'),
(N'محمود ايمن سعد', N'BR-QABBARI'),
(N'محمود ايمن سعد', N'BR-HARAM'),
(N'محمود ايمن سعد', N'BR-DAR-EL-SALAM'),
(N'محمود ايمن سعد', N'BR-NASR-CITY'),
(N'محمود ايمن سعد', N'BR-MOSTAFA-EL-NAHHAS'),
(N'محمود حسن على حسن', N'BR-ISMAILIA'),
(N'محمود حسن على حسن', N'BR-ZOHOUR'),
(N'محمود حسن على حسن', N'BR-ARISH'),
(N'محمود حسن على حسن', N'BR-BELBEIS'),
(N'محمود عباس احمد عشرى', N'BR-ASWAN'),
(N'محمود عباس احمد عشرى', N'BR-OCTOBER'),
(N'محمود عباس احمد عشرى', N'BR-AMIRIYA'),
(N'محمود عباس احمد عشرى', N'BR-ZEITOUN'),
(N'محمود عباس احمد عشرى', N'BR-SELSALA'),
(N'محمود عباس احمد عشرى', N'BR-SAWAH'),
(N'محمود عباس احمد عشرى', N'BR-ARISH'),
(N'محمود عباس احمد عشرى', N'BR-FALAKI'),
(N'محمود عباس احمد عشرى', N'BR-QABBARI'),
(N'محمود عباس احمد عشرى', N'BR-QOBBA'),
(N'محمود عباس احمد عشرى', N'BR-MAADI'),
(N'محمود عباس احمد عشرى', N'BR-MOHANDESSIN'),
(N'محمود عباس احمد عشرى', N'BR-HARAM'),
(N'محمود عباس احمد عشرى', N'BR-IMBABA'),
(N'محمود عباس احمد عشرى', N'BR-PORT-SAID'),
(N'محمود عباس احمد عشرى', N'BR-DAR-EL-SALAM'),
(N'محمود عباس احمد عشرى', N'BR-SHUBRA-KHEIMA'),
(N'محمود عباس احمد عشرى', N'BR-FAISAL'),
(N'محمود عباس احمد عشرى', N'BR-NASR-CITY'),
(N'محمود عباس احمد عشرى', N'BR-HELIOPOLIS'),
(N'محمود عباس احمد عشرى', N'BR-MOSTAFA-EL-NAHHAS'),
(N'محمود عباس احمد عشرى', N'BR-DOWNTOWN'),
(N'محمود عبد النبى محمد', N'BR-OCTOBER'),
(N'محمود عبد النبى محمد', N'BR-AMIRIYA'),
(N'محمود عبد النبى محمد', N'BR-ZEITOUN'),
(N'محمود عبد النبى محمد', N'BR-MAADI'),
(N'محمود عبد النبى محمد', N'BR-MINYA'),
(N'محمود عبد النبى محمد', N'BR-MOHANDESSIN'),
(N'محمود عبد النبى محمد', N'BR-HARAM'),
(N'محمود عبد النبى محمد', N'BR-IMBABA'),
(N'محمود عبد النبى محمد', N'BR-BELBEIS'),
(N'محمود عبد النبى محمد', N'BR-HELWAN'),
(N'محمود عبد النبى محمد', N'BR-DAR-EL-SALAM'),
(N'محمود عبد النبى محمد', N'BR-TAMWA'),
(N'محمود عبد النبى محمد', N'BR-FAISAL'),
(N'محمود عبد النبى محمد', N'BR-NASR-CITY'),
(N'محمود عبد النبى محمد', N'BR-HELIOPOLIS'),
(N'محمود عبد النبى محمد', N'BR-MOSTAFA-EL-NAHHAS'),
(N'محمود عبد النبى محمد', N'BR-DOWNTOWN'),
(N'محمود عبدالله عبد الغفار عبد الرحمن', N'BR-AMIRIYA'),
(N'محمود عبدالله عبد الغفار عبد الرحمن', N'BR-ZEITOUN'),
(N'محمود عبدالله عبد الغفار عبد الرحمن', N'BR-SAWAH'),
(N'محمود عبدالله عبد الغفار عبد الرحمن', N'BR-FAYOUM'),
(N'محمود عبدالله عبد الغفار عبد الرحمن', N'BR-QOBBA'),
(N'محمود عبدالله عبد الغفار عبد الرحمن', N'BR-HARAM'),
(N'محمود عبدالله عبد الغفار عبد الرحمن', N'BR-SHEBIN-QANATER'),
(N'محمود عبدالله عبد الغفار عبد الرحمن', N'BR-HELIOPOLIS'),
(N'محمود على حسانين', N'BR-SOHAG'),
(N'محمود على حسانين', N'BR-QENA'),
(N'محمود محمد جمعه طه', N'BR-UNIVERSITY'),
(N'محمود محمد جمعه طه', N'BR-ZOHOUR'),
(N'محمود محمد جمعه طه', N'BR-QAWMIA'),
(N'محمود محمد جمعه طه', N'BR-BELBEIS'),
(N'محمود محمد جمعه طه', N'BR-FAQOUS'),
(N'محمود ياسين على معوض', N'BR-BENI-SUEF'),
(N'مصطفى حسن رزق سالم نصار', N'BR-ASHMOUN'),
(N'مصطفى حسن رزق سالم نصار', N'BR-ZEITOUN'),
(N'مصطفى حسن رزق سالم نصار', N'BR-QOBBA'),
(N'مصطفى حسن رزق سالم نصار', N'BR-MANZALA'),
(N'مصطفى حسن رزق سالم نصار', N'BR-MANSOURA-E'),
(N'مصطفى حسن رزق سالم نصار', N'BR-HARAM'),
(N'مصطفى حسن رزق سالم نصار', N'BR-BELBEIS'),
(N'مصطفى حسن رزق سالم نصار', N'BR-COMMERCIAL'),
(N'مصطفى حسن رزق سالم نصار', N'BR-SHUBRA-KHEIMA'),
(N'مصطفى حسن رزق سالم نصار', N'BR-SHEBIN-QANATER'),
(N'مصطفى حسن رزق سالم نصار', N'BR-HELIOPOLIS'),
(N'مصطفى حسن رزق سالم نصار', N'BR-MOSTAFA-EL-NAHHAS'),
(N'مصطفى حسن رزق سالم نصار', N'BR-NAG-HAMMADI'),
(N'مصطفى حسين حسين سماحة', N'BR-STADIUM'),
(N'مصطفى حسين حسين سماحة', N'BR-ZEITOUN'),
(N'مصطفى حسين حسين سماحة', N'BR-QABBARI'),
(N'مصطفى حسين حسين سماحة', N'BR-QOBBA'),
(N'مصطفى حسين حسين سماحة', N'BR-QAWMIA'),
(N'مصطفى حسين حسين سماحة', N'BR-MOHANDESSIN'),
(N'مصطفى حسين حسين سماحة', N'BR-BELBEIS'),
(N'مصطفى حسين حسين سماحة', N'BR-SHUBRA'),
(N'مصطفى حسين حسين سماحة', N'BR-SHUBRA-KHEIMA'),
(N'مصطفى حسين حسين سماحة', N'BR-SHEBIN-QANATER'),
(N'مصطفى حسين حسين سماحة', N'BR-FAQOUS'),
(N'مصطفى حسين حسين سماحة', N'BR-NASR-CITY'),
(N'مصطفى حسين حسين سماحة', N'BR-HELIOPOLIS'),
(N'مصطفى حسين حسين سماحة', N'BR-MOSTAFA-EL-NAHHAS'),
(N'معاذ عماد عبد الشافى حامد', N'BR-DAMIETTA'),
(N'معاذ عماد عبد الشافى حامد', N'BR-SHERBIN'),
(N'ملاك ادوارد وليم بسادة', N'BR-LUXOR'),
(N'ميسرة ناجى مصطفى محمد', N'BR-MANZALA'),
(N'ميسرة ناجى مصطفى محمد', N'BR-SHERBIN'),
(N'مينا خلف نخله سامر', N'BR-ASWAN'),
(N'مينا خلف نخله سامر', N'BR-HURGHADA'),
(N'مينا خلف نخله سامر', N'BR-HARAM'),
(N'مينا خلف نخله سامر', N'BR-COMMERCIAL'),
(N'مينا خلف نخله سامر', N'BR-SOHAG'),
(N'مينا صبحى صموئيل', N'BR-HURGHADA'),
(N'مينا صبحى صموئيل', N'BR-GERGA'),
(N'مينا صبحى صموئيل', N'BR-SOHAG-E'),
(N'مينا صبحى صموئيل', N'BR-NAG-HAMMADI'),
(N'مينا ميلاد بشير', N'BR-HURGHADA'),
(N'مينا ميلاد بشير', N'BR-GERGA'),
(N'مينا ميلاد بشير', N'BR-SOHAG'),
(N'مينا ميلاد بشير', N'BR-NAG-HAMMADI'),
(N'نادر محمود الصادق', N'BR-ISMAILIA'),
(N'نادر محمود الصادق', N'BR-BARAGIL'),
(N'نادر محمود الصادق', N'BR-UNIVERSITY'),
(N'نادر محمود الصادق', N'BR-ZOHOUR'),
(N'نادر محمود الصادق', N'BR-QAWMIA'),
(N'نادر محمود الصادق', N'BR-BELBEIS'),
(N'نادر محمود الصادق', N'BR-TAMWA'),
(N'نادر محمود الصادق', N'BR-FAQOUS'),
(N'نادر محمود الصادق', N'BR-MOSTAFA-EL-NAHHAS'),
(N'هارفى سامى عزيز ناشد', N'BR-SAWAH'),
(N'هارفى سامى عزيز ناشد', N'BR-GERGA'),
(N'هارفى سامى عزيز ناشد', N'BR-SOHAG'),
(N'هارفى سامى عزيز ناشد', N'BR-SOHAG-E'),
(N'هانى حسام الدين عبدة', N'BR-MINYA'),
(N'هشام اسعد سويلم', N'BR-OCTOBER'),
(N'هشام اسعد سويلم', N'BR-BARAGIL'),
(N'هشام اسعد سويلم', N'BR-MOHANDESSIN'),
(N'هشام اسعد سويلم', N'BR-HARAM'),
(N'هشام اسعد سويلم', N'BR-IMBABA'),
(N'هشام اسعد سويلم', N'BR-TAMWA'),
(N'هشام اسعد سويلم', N'BR-FAISAL'),
(N'وليد عارف محمد محمد', N'BR-ISMAILIA'),
(N'وليد عارف محمد محمد', N'BR-UNIVERSITY'),
(N'وليد عارف محمد محمد', N'BR-ZOHOUR'),
(N'وليد عارف محمد محمد', N'BR-QAWMIA'),
(N'وليد عارف محمد محمد', N'BR-MANSOURA-W'),
(N'وليد عارف محمد محمد', N'BR-BELBEIS'),
(N'وليد عارف محمد محمد', N'BR-FAQOUS'),
(N'وليد عارف محمد محمد', N'BR-NASR-CITY'),
(N'وليد عارف محمد محمد', N'BR-HELIOPOLIS');

INSERT INTO dbo.user_zones (user_id, zone_id, created_at)
SELECT DISTINCT userRecord.id, zoneRecord.id, SYSDATETIME()
FROM @ReportUserZones source
INNER JOIN dbo.users userRecord
  ON userRecord.name_ar = source.representative_name_ar
  AND userRecord.is_deleted = 0
INNER JOIN dbo.zones zoneRecord
  ON zoneRecord.code = source.zone_code
  AND zoneRecord.is_deleted = 0
WHERE NOT EXISTS (
  SELECT 1
  FROM dbo.user_zones existingAssignment
  WHERE existingAssignment.user_id = userRecord.id
    AND existingAssignment.zone_id = zoneRecord.id
);
GO

----> LLLLL

-- Collection transfer and Finance settlement workflow (new installations).
-- Runtime upgrades use 20261105_collection_transfer_workflow.sql, which also
-- preserves unknown historical transfer flags for Finance reconciliation.
ALTER TABLE dbo.collections ADD workflow_status NVARCHAR(30) NULL
  CONSTRAINT DF_collections_workflow_status DEFAULT (N'COLLECTED');
GO
ALTER TABLE dbo.collections ADD CONSTRAINT CK_collections_workflow_status
  CHECK (workflow_status IS NULL OR workflow_status IN (N'COLLECTED',N'TRANSFERRED',N'SETTLED',N'REFUND_PENDING',N'REFUNDED'));
GO
CREATE TABLE dbo.collection_transfers (
  id BIGINT IDENTITY(1,1) PRIMARY KEY, transfer_number NVARCHAR(50) NOT NULL UNIQUE,
  representative_id INT NOT NULL, workflow_status NVARCHAR(30) NOT NULL DEFAULT N'TRANSFERRED', transfer_method NVARCHAR(30) NOT NULL DEFAULT N'CASH',
  transfer_date DATE NULL, bank_id INT NULL, bank_name NVARCHAR(150) NULL, reference_number NVARCHAR(150) NULL, cash_voucher_number NVARCHAR(100) NULL,
  total_amount DECIMAL(18,2) NOT NULL DEFAULT 0, collection_count INT NOT NULL DEFAULT 0,
  submitted_at DATETIME2 NULL, submitted_by INT NULL, settled_at DATETIME2 NULL, settled_by INT NULL,
  rejected_at DATETIME2 NULL, rejected_by INT NULL, rejection_reason NVARCHAR(1000) NULL,
  notes NVARCHAR(1000) NULL, created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(), created_by INT NOT NULL,
  updated_at DATETIME2 NULL, updated_by INT NULL,
  CONSTRAINT CK_collection_transfers_workflow CHECK (workflow_status IN (N'TRANSFERRED',N'SETTLED',N'REJECTED')),
  CONSTRAINT CK_collection_transfers_transfer_method CHECK (transfer_method IN (N'CASH',N'BANK_TRANSFER')),
  CONSTRAINT FK_collection_transfers_representative FOREIGN KEY(representative_id) REFERENCES dbo.users(id),
  CONSTRAINT FK_collection_transfers_bank FOREIGN KEY(bank_id) REFERENCES dbo.banks(id)
);
GO
CREATE TABLE dbo.collection_transfer_lines (
  id BIGINT IDENTITY(1,1) PRIMARY KEY, transfer_id BIGINT NOT NULL, collection_id INT NOT NULL,
  amount_snapshot DECIMAL(18,2) NOT NULL, is_active BIT NOT NULL DEFAULT 1,
  created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
  CONSTRAINT UQ_collection_transfer_lines_transfer_collection UNIQUE(transfer_id,collection_id),
  CONSTRAINT CK_collection_transfer_lines_amount CHECK(amount_snapshot>0),
  CONSTRAINT FK_collection_transfer_lines_transfer FOREIGN KEY(transfer_id) REFERENCES dbo.collection_transfers(id),
  CONSTRAINT FK_collection_transfer_lines_collection FOREIGN KEY(collection_id) REFERENCES dbo.collections(id)
);
GO
CREATE UNIQUE INDEX UX_collection_transfer_lines_active_collection ON dbo.collection_transfer_lines(collection_id) WHERE is_active=1;
GO
CREATE TABLE dbo.collection_workflow_history (
  id BIGINT IDENTITY(1,1) PRIMARY KEY, collection_id INT NOT NULL, transfer_id BIGINT NULL,
  old_status NVARCHAR(30) NULL, new_status NVARCHAR(30) NOT NULL, action NVARCHAR(80) NOT NULL,
  changed_by INT NOT NULL, changed_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(), notes NVARCHAR(1000) NULL,
  FOREIGN KEY(collection_id) REFERENCES dbo.collections(id), FOREIGN KEY(transfer_id) REFERENCES dbo.collection_transfers(id), FOREIGN KEY(changed_by) REFERENCES dbo.users(id)
);
GO
CREATE TABLE dbo.collection_transfer_workflow_history (
  id BIGINT IDENTITY(1,1) PRIMARY KEY, transfer_id BIGINT NOT NULL, old_status NVARCHAR(30) NULL,
  new_status NVARCHAR(30) NOT NULL, action NVARCHAR(80) NOT NULL, changed_by INT NOT NULL,
  changed_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(), notes NVARCHAR(1000) NULL,
  FOREIGN KEY(transfer_id) REFERENCES dbo.collection_transfers(id), FOREIGN KEY(changed_by) REFERENCES dbo.users(id)
);
GO
DECLARE @CollectionTransferModuleId INT=(SELECT TOP 1 id FROM dbo.modules WHERE name_en=N'Collections' AND is_deleted=0);
DECLARE @ReportsModuleId INT=(SELECT TOP 1 id FROM dbo.modules WHERE name_en=N'Reports' AND is_deleted=0);
IF NOT EXISTS(SELECT 1 FROM dbo.pages WHERE route=N'/collect-subscriptions')
  INSERT dbo.pages(title_en,title_ar,module_id,display_order,route,icon,is_deleted,created_at) VALUES(N'Subscription Collections',N'تحصيل الاشتراكات',@CollectionTransferModuleId,3,N'/collect-subscriptions',N'tabler:wallet-cards',0,SYSDATETIME());
UPDATE dbo.pages SET module_id=@CollectionTransferModuleId, display_order=3, is_deleted=0 WHERE route=N'/collect-subscriptions';
IF NOT EXISTS(SELECT 1 FROM dbo.pages WHERE route=N'/collection-transfers')
  INSERT dbo.pages(title_en,title_ar,module_id,display_order,route,icon,is_deleted,created_at) VALUES(N'Collection Transfers',N'توريد التحصيلات',@CollectionTransferModuleId,90,N'/collection-transfers',N'tabler:building-bank',0,SYSDATETIME());
IF NOT EXISTS(SELECT 1 FROM dbo.pages WHERE route=N'/collection-transfer-settlements')
  INSERT dbo.pages(title_en,title_ar,module_id,display_order,route,icon,is_deleted,created_at) VALUES(N'Collection Transfer Settlements',N'مراجعة وتسوية التوريدات',@CollectionTransferModuleId,91,N'/collection-transfer-settlements',N'tabler:rosette-discount-check',0,SYSDATETIME());
IF NOT EXISTS(SELECT 1 FROM dbo.pages WHERE route=N'/collection-transfer-report')
  INSERT dbo.pages(title_en,title_ar,module_id,display_order,route,icon,is_deleted,created_at) VALUES(N'Collection Transfer Report',N'تقرير التوريدات',@CollectionTransferModuleId,92,N'/collection-transfer-report',N'tabler:file-text',0,SYSDATETIME());
IF NOT EXISTS(SELECT 1 FROM dbo.pages WHERE route=N'/contract-refunds')
  INSERT dbo.pages(title_en,title_ar,module_id,display_order,route,icon,is_deleted,created_at) VALUES(N'Contract Refunds',N'رد مبالغ العقود المرفوضة',@CollectionTransferModuleId,93,N'/contract-refunds',N'tabler:rotate-clockwise-2',0,SYSDATETIME());
UPDATE dbo.pages SET is_deleted=0 WHERE route=N'/contract-refunds';
IF NOT EXISTS(SELECT 1 FROM dbo.pages WHERE route=N'/refunded-collections-report')
  INSERT dbo.pages(title_en,title_ar,module_id,display_order,route,icon,is_deleted,created_at) VALUES(N'Refunded Collections Report',N'تقرير التحصيلات المرتجعة',@ReportsModuleId,5,N'/refunded-collections-report',N'tabler:receipt',0,SYSDATETIME());
UPDATE dbo.pages SET module_id=@ReportsModuleId, display_order=5, is_deleted=0 WHERE route=N'/refunded-collections-report';
INSERT dbo.role_permissions(role_id,page_id,action_id,is_deleted,created_at)
SELECT r.id,p.id,a.id,0,SYSDATETIME() FROM dbo.roles r CROSS JOIN dbo.pages p CROSS JOIN dbo.actions a
WHERE p.route=N'/collect-subscriptions' AND r.code IN(N'SYSTEM_ADMIN',N'TECHNICAL_SUPPORT_MANAGER',N'TECHNICAL_SUPPORT_SUPERVISOR',N'TECHNICAL_SUPPORT_ENGINEER') AND a.code=N'READ'
AND NOT EXISTS(SELECT 1 FROM dbo.role_permissions rp WHERE rp.role_id=r.id AND rp.page_id=p.id AND rp.action_id=a.id);
INSERT dbo.role_permissions(role_id,page_id,action_id,is_deleted,created_at)
SELECT r.id,p.id,a.id,0,SYSDATETIME() FROM dbo.roles r CROSS JOIN dbo.pages p CROSS JOIN dbo.actions a
WHERE p.route=N'/collection-transfers' AND r.code IN(N'SYSTEM_ADMIN',N'TECHNICAL_SUPPORT_MANAGER',N'TECHNICAL_SUPPORT_SUPERVISOR',N'TECHNICAL_SUPPORT_ENGINEER') AND a.code IN('READ','CREATE','WRITE')
AND NOT EXISTS(SELECT 1 FROM dbo.role_permissions rp WHERE rp.role_id=r.id AND rp.page_id=p.id AND rp.action_id=a.id);
INSERT dbo.role_permissions(role_id,page_id,action_id,is_deleted,created_at)
SELECT r.id,p.id,a.id,0,SYSDATETIME() FROM dbo.roles r CROSS JOIN dbo.pages p CROSS JOIN dbo.actions a
WHERE p.route=N'/collection-transfer-settlements' AND r.code IN(N'SYSTEM_ADMIN',N'FINANCE_MANAGER',N'ACCOUNTANT') AND a.code IN('READ','WRITE')
AND NOT EXISTS(SELECT 1 FROM dbo.role_permissions rp WHERE rp.role_id=r.id AND rp.page_id=p.id AND rp.action_id=a.id);
INSERT dbo.role_permissions(role_id,page_id,action_id,is_deleted,created_at)
SELECT r.id,p.id,a.id,0,SYSDATETIME() FROM dbo.roles r CROSS JOIN dbo.pages p CROSS JOIN dbo.actions a
WHERE p.route=N'/contract-refunds' AND r.code IN(N'SYSTEM_ADMIN',N'FINANCE_MANAGER',N'ACCOUNTANT') AND a.code IN('READ','WRITE')
AND NOT EXISTS(SELECT 1 FROM dbo.role_permissions rp WHERE rp.role_id=r.id AND rp.page_id=p.id AND rp.action_id=a.id);
INSERT dbo.role_permissions(role_id,page_id,action_id,is_deleted,created_at)
SELECT r.id,p.id,a.id,0,SYSDATETIME() FROM dbo.roles r CROSS JOIN dbo.pages p CROSS JOIN dbo.actions a
WHERE p.route=N'/refunded-collections-report' AND r.code IN(N'SYSTEM_ADMIN',N'FINANCE_MANAGER',N'ACCOUNTANT') AND a.code IN('READ')
AND NOT EXISTS(SELECT 1 FROM dbo.role_permissions rp WHERE rp.role_id=r.id AND rp.page_id=p.id AND rp.action_id=a.id);
UPDATE rp SET is_deleted=0
FROM dbo.role_permissions rp
INNER JOIN dbo.roles r ON r.id=rp.role_id
INNER JOIN dbo.pages p ON p.id=rp.page_id
INNER JOIN dbo.actions a ON a.id=rp.action_id
WHERE p.route=N'/collect-subscriptions' AND r.code IN(N'SYSTEM_ADMIN',N'TECHNICAL_SUPPORT_MANAGER',N'TECHNICAL_SUPPORT_SUPERVISOR',N'TECHNICAL_SUPPORT_ENGINEER') AND a.code=N'READ';
UPDATE rp SET is_deleted=0
FROM dbo.role_permissions rp
INNER JOIN dbo.roles r ON r.id=rp.role_id
INNER JOIN dbo.pages p ON p.id=rp.page_id
INNER JOIN dbo.actions a ON a.id=rp.action_id
WHERE p.route=N'/contract-refunds' AND r.code IN(N'SYSTEM_ADMIN',N'FINANCE_MANAGER',N'ACCOUNTANT') AND a.code IN('READ','WRITE');
UPDATE rp SET is_deleted=0
FROM dbo.role_permissions rp
INNER JOIN dbo.roles r ON r.id=rp.role_id
INNER JOIN dbo.pages p ON p.id=rp.page_id
INNER JOIN dbo.actions a ON a.id=rp.action_id
WHERE p.route=N'/refunded-collections-report' AND r.code IN(N'SYSTEM_ADMIN',N'FINANCE_MANAGER',N'ACCOUNTANT') AND a.code IN('READ');
GO



-- Repair the Collection Transfers access required by the Technical Support Engineer role.
UPDATE dbo.role_permissions SET is_deleted=0
WHERE role_id=(SELECT TOP 1 id FROM dbo.roles WHERE code=N'TECHNICAL_SUPPORT_ENGINEER')
  AND page_id=(SELECT TOP 1 id FROM dbo.pages WHERE route=N'/collection-transfers')
  AND action_id IN (SELECT id FROM dbo.actions WHERE code IN(N'READ',N'CREATE'));
GO

-- A CHAIN is the parent organization; linked legacy chain rows are branches.
UPDATE dbo.customers
SET structure = 'BRANCH',
    updated_at = SYSDATETIME()
WHERE is_deleted = 0
  AND structure = 'CHAIN'
  AND parent_customer_id IS NOT NULL;
GO

-- Field Visits: reusable installation, collection, support and maintenance visits.
CREATE TABLE dbo.customer_sites (
  id BIGINT IDENTITY(1,1) PRIMARY KEY, customer_id INT NOT NULL, contract_id INT NULL,
  name NVARCHAR(200) NULL, latitude DECIMAL(9,6) NULL, longitude DECIMAL(9,6) NULL,
  location geography NULL, google_maps_url NVARCHAR(2048) NULL,
  location_source VARCHAR(20) NOT NULL DEFAULT 'CONTRACT', is_active BIT NOT NULL DEFAULT 1,
  created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(), created_by INT NULL,
  FOREIGN KEY(customer_id) REFERENCES dbo.customers(id), FOREIGN KEY(contract_id) REFERENCES dbo.contracts(id)
);
GO
CREATE TABLE dbo.field_visits (
  id BIGINT IDENTITY(1,1) PRIMARY KEY, visit_type VARCHAR(30) NOT NULL, status VARCHAR(20) NOT NULL DEFAULT 'SCHEDULED',
  customer_id INT NOT NULL, contract_id INT NULL, customer_site_id BIGINT NULL, assigned_user_id INT NOT NULL, requested_by INT NOT NULL,
  scheduled_at DATETIME2 NULL, started_at DATETIME2 NULL, arrived_at DATETIME2 NULL, completed_at DATETIME2 NULL,
  purpose NVARCHAR(1000) NULL, outcome_notes NVARCHAR(2000) NULL, cancellation_reason NVARCHAR(1000) NULL,
  destination_latitude DECIMAL(9,6) NULL, destination_longitude DECIMAL(9,6) NULL, destination_location geography NULL, google_maps_url NVARCHAR(2048) NULL,
  created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(), created_by INT NOT NULL, updated_at DATETIME2 NULL, updated_by INT NULL,
  CHECK(visit_type IN ('INSTALLATION','COLLECTION','SUPPORT','MAINTENANCE','SALES','TRAINING','OTHER')),
  CHECK(status IN ('SCHEDULED','ACTIVE','ARRIVED','COMPLETED','CANCELLED','MISSED')),
  FOREIGN KEY(customer_id) REFERENCES dbo.customers(id), FOREIGN KEY(contract_id) REFERENCES dbo.contracts(id),
  FOREIGN KEY(customer_site_id) REFERENCES dbo.customer_sites(id), FOREIGN KEY(assigned_user_id) REFERENCES dbo.users(id), FOREIGN KEY(requested_by) REFERENCES dbo.users(id)
);
GO
CREATE TABLE dbo.field_location_sessions (
  id BIGINT IDENTITY(1,1) PRIMARY KEY, visit_id BIGINT NOT NULL, user_id INT NOT NULL,
  started_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(), ended_at DATETIME2 NULL, status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
  CHECK(status IN ('ACTIVE','COMPLETED','CANCELLED')), FOREIGN KEY(visit_id) REFERENCES dbo.field_visits(id), FOREIGN KEY(user_id) REFERENCES dbo.users(id)
);
GO
CREATE TABLE dbo.field_location_events (
  id BIGINT IDENTITY(1,1) PRIMARY KEY, session_id BIGINT NOT NULL, latitude DECIMAL(9,6) NOT NULL, longitude DECIMAL(9,6) NOT NULL,
  location geography NOT NULL, accuracy_meters DECIMAL(10,2) NULL, heading DECIMAL(10,2) NULL, speed DECIMAL(10,2) NULL,
  captured_at DATETIME2 NOT NULL, received_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(), source VARCHAR(20) NOT NULL,
  CHECK(source IN ('GPS','START','ARRIVAL','COMPLETION','MANUAL_CHECK_IN')), FOREIGN KEY(session_id) REFERENCES dbo.field_location_sessions(id)
);
GO

DECLARE @FieldVisitsReportsModuleId INT=(SELECT TOP 1 id FROM dbo.modules WHERE name_en=N'Reports' AND is_deleted=0);
INSERT dbo.pages(title_en,title_ar,module_id,display_order,route,icon,is_deleted,created_at)
VALUES(N'Field Visits Report',N'تقرير الزيارات الميدانية',@FieldVisitsReportsModuleId,99,N'/field-visits-report',N'tabler:map-pin',0,SYSDATETIME());
GO

-- CRM Ticket Workflow
CREATE TABLE dbo.customer_tickets (
  id BIGINT IDENTITY(1,1) PRIMARY KEY, ticket_number NVARCHAR(50) NOT NULL UNIQUE,
  customer_id INT NOT NULL, contract_id INT NULL, ticket_type VARCHAR(30) NOT NULL,
  priority VARCHAR(15) NOT NULL DEFAULT 'NORMAL', status VARCHAR(25) NOT NULL DEFAULT 'OPEN', source VARCHAR(20) NOT NULL DEFAULT 'CALL_CENTER',
  subject NVARCHAR(200) NOT NULL, description NVARCHAR(MAX) NOT NULL, assigned_to INT NULL, opened_by INT NOT NULL,
  opened_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(), first_response_at DATETIME2 NULL, resolved_at DATETIME2 NULL, closed_at DATETIME2 NULL,
  resolution_note NVARCHAR(MAX) NULL, customer_confirmation_at DATETIME2 NULL,
  created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(), created_by INT NOT NULL, updated_at DATETIME2 NULL, updated_by INT NULL, is_deleted BIT NOT NULL DEFAULT 0,
  CHECK(ticket_type IN ('SOFTWARE_ISSUE','DATABASE_ISSUE','NETWORK_ISSUE','REPLICATION_ISSUE','HARDWARE_ISSUE','INSTALLATION_SUPPORT','GENERAL_SUPPORT')),
  CHECK(priority IN ('LOW','NORMAL','HIGH','URGENT')),
  CHECK(status IN ('OPEN','ASSIGNED','IN_PROGRESS','WAITING_CUSTOMER','RESOLVED','CLOSED','CANCELLED')),
  FOREIGN KEY(customer_id) REFERENCES dbo.customers(id), FOREIGN KEY(contract_id) REFERENCES dbo.contracts(id),
  FOREIGN KEY(assigned_to) REFERENCES dbo.users(id), FOREIGN KEY(opened_by) REFERENCES dbo.users(id)
);
GO
CREATE TABLE dbo.ticket_comments (
  id BIGINT IDENTITY(1,1) PRIMARY KEY, ticket_id BIGINT NOT NULL, comment NVARCHAR(MAX) NOT NULL, is_internal BIT NOT NULL DEFAULT 0,
  created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(), created_by INT NOT NULL,
  FOREIGN KEY(ticket_id) REFERENCES dbo.customer_tickets(id), FOREIGN KEY(created_by) REFERENCES dbo.users(id)
);
GO
CREATE TABLE dbo.ticket_history (
  id BIGINT IDENTITY(1,1) PRIMARY KEY, ticket_id BIGINT NOT NULL, old_status VARCHAR(25) NULL, new_status VARCHAR(25) NULL,
  old_assigned_to INT NULL, new_assigned_to INT NULL, action_code VARCHAR(50) NOT NULL, notes NVARCHAR(2000) NULL,
  performed_by INT NOT NULL, created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
  FOREIGN KEY(ticket_id) REFERENCES dbo.customer_tickets(id), FOREIGN KEY(performed_by) REFERENCES dbo.users(id)
);
GO
CREATE TABLE dbo.ticket_attachments (
  id BIGINT IDENTITY(1,1) PRIMARY KEY, ticket_id BIGINT NOT NULL, file_name NVARCHAR(255) NOT NULL,
  file_path NVARCHAR(500) NOT NULL, mime_type NVARCHAR(100) NOT NULL, file_size BIGINT NOT NULL,
  uploaded_by INT NOT NULL, created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
  is_deleted BIT NOT NULL DEFAULT 0, deleted_at DATETIME2 NULL, deleted_by INT NULL,
  is_resolution BIT NOT NULL CONSTRAINT DF_ticket_attachments_is_resolution DEFAULT (0),
  FOREIGN KEY(ticket_id) REFERENCES dbo.customer_tickets(id), FOREIGN KEY(uploaded_by) REFERENCES dbo.users(id)
);
GO

DECLARE @TicketOperationsModuleId INT=(SELECT TOP 1 id FROM dbo.modules WHERE name_en=N'Contract Operations' AND is_deleted=0);
INSERT dbo.pages(title_en,title_ar,module_id,display_order,route,icon,is_deleted,created_at)
VALUES(N'Ticket Workflow',N'متابعة التذاكر',@TicketOperationsModuleId,98,N'/tickets',N'tabler:ticket',0,SYSDATETIME());
INSERT dbo.pages(title_en,title_ar,module_id,display_order,route,icon,is_deleted,created_at)
VALUES(N'Create Ticket',N'إنشاء تذكرة',@TicketOperationsModuleId,99,N'/create-ticket',N'tabler:circle-plus',0,SYSDATETIME());
INSERT dbo.role_permissions(role_id,page_id,action_id,is_deleted,created_at)
SELECT r.id,p.id,a.id,0,SYSDATETIME() FROM dbo.roles r CROSS JOIN dbo.pages p CROSS JOIN dbo.actions a
WHERE p.route IN(N'/tickets',N'/create-ticket')
  AND r.code IN(N'SYSTEM_ADMIN',N'OPERATIONAL_MANAGER',N'CALL_CENTER',N'TECHNICAL_SUPPORT_MANAGER',N'TECHNICAL_SUPPORT_SUPERVISOR',N'TECHNICAL_SUPPORT_ENGINEER',N'COLLECTION_REPRESENTATIVE')
  AND a.code IN(N'READ',N'CREATE',N'WRITE') AND r.is_deleted=0 AND p.is_deleted=0 AND a.is_deleted=0;
GO

DECLARE @TicketAuditReportsModuleId INT=(SELECT TOP 1 id FROM dbo.modules WHERE name_en=N'Reports' AND is_deleted=0);
INSERT dbo.pages(title_en,title_ar,module_id,display_order,route,icon,is_deleted,created_at)
VALUES(N'Ticket History Audit Report',N'تقرير تدقيق سجل التذاكر',@TicketAuditReportsModuleId,100,N'/ticket-history-audit-report',N'tabler:shield-check',0,SYSDATETIME());
INSERT dbo.role_permissions(role_id,page_id,action_id,is_deleted,created_at)
SELECT r.id,p.id,a.id,0,SYSDATETIME() FROM dbo.roles r CROSS JOIN dbo.pages p CROSS JOIN dbo.actions a
WHERE p.route=N'/ticket-history-audit-report'
  AND r.code IN(N'SYSTEM_ADMIN',N'OPERATIONAL_MANAGER',N'TECHNICAL_SUPPORT_MANAGER',N'CALL_CENTER')
  AND a.code=N'READ' AND r.is_deleted=0 AND p.is_deleted=0 AND a.is_deleted=0;
GO

-- ============================================================
-- INTERNAL COMMUNICATIONS PAGE, ACCESS, AND DEMO DATA
-- ============================================================
DECLARE @InternalCommunicationsModuleId INT=(SELECT TOP 1 id FROM dbo.modules WHERE name_en=N'Contract Operations' AND is_deleted=0);
INSERT dbo.pages(title_en,title_ar,module_id,display_order,route,icon,is_deleted,created_at)
VALUES(N'Announcements and Meetings',N'الإعلانات والاجتماعات',@InternalCommunicationsModuleId,100,N'/announcements',N'tabler:megaphone',0,SYSDATETIME());

-- Everyone can read announcements and meetings. Only the Operational Manager can publish them.
INSERT dbo.role_permissions(role_id,page_id,action_id,is_deleted,created_at)
SELECT r.id,p.id,a.id,0,SYSDATETIME() FROM dbo.roles r CROSS JOIN dbo.pages p CROSS JOIN dbo.actions a
WHERE p.route=N'/announcements' AND a.code=N'READ' AND r.is_deleted=0 AND p.is_deleted=0 AND a.is_deleted=0;
INSERT dbo.role_permissions(role_id,page_id,action_id,is_deleted,created_at)
SELECT r.id,p.id,a.id,0,SYSDATETIME() FROM dbo.roles r CROSS JOIN dbo.pages p CROSS JOIN dbo.actions a
WHERE p.route=N'/announcements' AND r.code=N'OPERATIONAL_MANAGER'
  AND a.code IN(N'CREATE',N'WRITE') AND r.is_deleted=0 AND p.is_deleted=0 AND a.is_deleted=0;
GO

DECLARE @InternalCommunicationsSeedUserId INT=(SELECT TOP 1 id FROM dbo.users WHERE username=N'admin' AND is_deleted=0);

IF @InternalCommunicationsSeedUserId IS NOT NULL
BEGIN
  INSERT dbo.internal_announcements(title_ar,content_ar,priority,status,published_at,expires_at,created_by)
  VALUES
    (N'مرحباً بكم في بوابة الإعلانات والاجتماعات',N'يمكنكم من هذه الصفحة متابعة تعميمات الشركة ومواعيد الاجتماعات أولاً بأول.',N'IMPORTANT',N'PUBLISHED',SYSDATETIME(),NULL,@InternalCommunicationsSeedUserId),
    (N'تحديث إجراءات الدعم الفني',N'يرجى تسجيل جميع طلبات العملاء من خلال نظام التذاكر لضمان المتابعة السريعة والدقيقة.',N'NORMAL',N'PUBLISHED',DATEADD(DAY,-1,SYSDATETIME()),NULL,@InternalCommunicationsSeedUserId),
    (N'تنبيه بشأن سرية البيانات',N'يرجى عدم مشاركة بيانات العملاء أو كلمات المرور خارج القنوات المعتمدة.',N'IMPORTANT',N'PUBLISHED',DATEADD(DAY,-2,SYSDATETIME()),DATEADD(DAY,30,SYSDATETIME()),@InternalCommunicationsSeedUserId);

  INSERT dbo.internal_meetings(title_ar,description_ar,starts_at,ends_at,location,meeting_url,status,created_by)
  VALUES
    (N'اجتماع متابعة العمليات الأسبوعي',N'مراجعة مؤشرات التعاقدات والتحصيلات والتذاكر المفتوحة.',DATEADD(DAY,2,DATEADD(HOUR,10,CAST(CAST(SYSDATETIME() AS date) AS datetime2))),DATEADD(DAY,2,DATEADD(HOUR,11,CAST(CAST(SYSDATETIME() AS date) AS datetime2))),N'قاعة الاجتماعات الرئيسية',NULL,N'SCHEDULED',@InternalCommunicationsSeedUserId),
    (N'اجتماع فريق الدعم الفني',N'مناقشة التذاكر ذات الأولوية وخطة الزيارات الميدانية.',DATEADD(DAY,4,DATEADD(HOUR,13,CAST(CAST(SYSDATETIME() AS date) AS datetime2))),DATEADD(DAY,4,DATEADD(HOUR,14,CAST(CAST(SYSDATETIME() AS date) AS datetime2))),N'عبر Microsoft Teams',N'https://teams.microsoft.com/',N'SCHEDULED',@InternalCommunicationsSeedUserId);
END;
GO
SET XACT_ABORT ON;
BEGIN TRANSACTION;
IF COL_LENGTH('dbo.service_requests', 'hardware_outcome') IS NULL
  ALTER TABLE dbo.service_requests ADD hardware_outcome varchar(20) NULL
    CONSTRAINT CK_service_requests_hardware_outcome CHECK (hardware_outcome IN ('EXECUTED', 'NOT_EXECUTED'));

DECLARE @module int = (SELECT TOP 1 module_id FROM dbo.pages WHERE route = N'/add-new-request' AND is_deleted = 0);
IF @module IS NULL THROW 50001, 'Contract Operations module not found.', 1;
IF NOT EXISTS (SELECT 1 FROM dbo.roles WHERE code = N'HARDWARE_COMPANY')
  INSERT dbo.roles (name_en, name_ar, code, is_system, is_deleted, created_at)
  VALUES (N'Hardware Company', N'شركة الأجهزة', N'HARDWARE_COMPANY', 1, 0, SYSDATETIME());

IF NOT EXISTS (SELECT 1 FROM dbo.pages WHERE route = N'/hardware-follow-up')
  INSERT dbo.pages (title_en, title_ar, module_id, display_order, route, icon, is_deleted, created_at)
  VALUES (N'Hardware Follow-up', N'متابعة طلبات الأجهزة', @module, 20, N'/hardware-follow-up', N'tabler:devices', 0, SYSDATETIME());

MERGE dbo.role_permissions AS target
USING (
  SELECT r.id AS role_id, p.id AS page_id, a.id AS action_id
  FROM dbo.roles r CROSS JOIN dbo.pages p CROSS JOIN dbo.actions a
  WHERE p.route = N'/hardware-follow-up' AND p.is_deleted = 0
    AND r.code = N'HARDWARE_COMPANY' AND r.is_deleted = 0
    AND a.code IN (N'READ', N'WRITE') AND a.is_deleted = 0
) AS source
ON target.role_id = source.role_id AND target.page_id = source.page_id AND target.action_id = source.action_id
WHEN MATCHED THEN UPDATE SET is_deleted = 0, deleted_at = NULL, deleted_by = NULL
WHEN NOT MATCHED THEN INSERT (role_id, page_id, action_id, is_deleted, created_at)
  VALUES (source.role_id, source.page_id, source.action_id, 0, SYSDATETIME());
COMMIT TRANSACTION;
GO

SET XACT_ABORT ON;
BEGIN TRANSACTION;

DECLARE @AdminRoleId int = (SELECT id FROM dbo.roles WHERE code = N'SYSTEM_ADMIN' AND is_deleted = 0);
DECLARE @HardwareRoleId int = (SELECT id FROM dbo.roles WHERE code = N'HARDWARE_COMPANY' AND is_deleted = 0);
DECLARE @PageId int = (SELECT id FROM dbo.pages WHERE route = N'/hardware-follow-up' AND is_deleted = 0);
DECLARE @ReadActionId int = (SELECT id FROM dbo.actions WHERE code = N'READ' AND is_deleted = 0);

IF @AdminRoleId IS NULL OR @HardwareRoleId IS NULL OR @PageId IS NULL OR @ReadActionId IS NULL
  THROW 50001, 'Hardware follow-up roles, page, or READ action are missing.', 1;

UPDATE dbo.role_permissions
SET is_deleted = 0, deleted_at = NULL, deleted_by = NULL
WHERE role_id = @AdminRoleId AND page_id = @PageId AND action_id = @ReadActionId;

IF @@ROWCOUNT = 0
  INSERT dbo.role_permissions (role_id, page_id, action_id, is_deleted, created_at)
  VALUES (@AdminRoleId, @PageId, @ReadActionId, 0, SYSDATETIME());

DECLARE @HardwareUserId int = (SELECT id FROM dbo.users WITH (UPDLOCK, HOLDLOCK) WHERE username = N'hardware.company');
IF @HardwareUserId IS NULL
BEGIN
  -- Set a password in user management before enabling this account.
  INSERT dbo.users (username, password_hash, name_en, name_ar, is_enabled, is_deleted, created_at)
  VALUES (N'hardware.company', CONVERT(varchar(64), CRYPT_GEN_RANDOM(32), 2),
          N'Hardware Company', N'شركة الأجهزة', 0, 0, SYSDATETIME());

  SET @HardwareUserId = CONVERT(int, SCOPE_IDENTITY());
  INSERT dbo.user_roles (user_id, role_id, is_deleted, created_at)
  VALUES (@HardwareUserId, @HardwareRoleId, 0, SYSDATETIME());
END
ELSE IF NOT EXISTS (
  SELECT 1 FROM dbo.users u
  JOIN dbo.user_roles ur ON ur.user_id = u.id AND ur.is_deleted = 0
  WHERE u.id = @HardwareUserId AND u.is_deleted = 0 AND ur.role_id = @HardwareRoleId
)
  THROW 50002, 'The hardware.company username is already in use or its role was removed.', 1;

COMMIT TRANSACTION;
GO


GO
-- Hardware catalog management and Administration permissions.
SET XACT_ABORT ON;
BEGIN TRANSACTION;
IF COL_LENGTH(N'dbo.services', N'is_available') IS NULL
  ALTER TABLE dbo.services ADD is_available BIT NOT NULL CONSTRAINT DF_services_is_available DEFAULT (1);
DECLARE @AppId int = (SELECT id FROM dbo.apps WHERE code=N'administration' AND is_deleted=0);
IF @AppId IS NULL THROW 50001, 'Administration app is missing.', 1;
DECLARE @ModuleId int = (SELECT TOP 1 id FROM dbo.modules WHERE app_id=@AppId AND name_en=N'Service Management' AND is_deleted=0 ORDER BY id);
IF @ModuleId IS NULL
BEGIN
  INSERT dbo.modules(name_en,name_ar,display_order,app_id,is_deleted,created_at)
  VALUES(N'Service Management',N'إدارة الخدمات',5,@AppId,0,SYSDATETIME());
  SET @ModuleId=SCOPE_IDENTITY();
END;
IF NOT EXISTS (SELECT 1 FROM dbo.pages WHERE route=N'/hardware-management')
  INSERT dbo.pages(title_en,title_ar,module_id,display_order,route,icon,is_deleted,created_at)
  VALUES(N'Hardware Management',N'إدارة الأجهزة',@ModuleId,1,N'/hardware-management',N'tabler:devices',0,SYSDATETIME());
IF NOT EXISTS (SELECT 1 FROM dbo.pages WHERE route=N'/hardware-management' AND module_id=@ModuleId AND is_deleted=0)
  THROW 50002, 'Hardware management page exists in an unexpected module or is deleted.', 1;
INSERT dbo.role_permissions(role_id,page_id,action_id,is_deleted,created_at)
SELECT r.id,p.id,a.id,0,SYSDATETIME() FROM dbo.roles r CROSS JOIN dbo.pages p CROSS JOIN dbo.actions a
WHERE r.code=N'SYSTEM_ADMIN' AND r.is_deleted=0 AND p.route=N'/hardware-management' AND p.is_deleted=0
  AND a.code IN(N'READ',N'CREATE',N'WRITE') AND a.is_deleted=0
  AND NOT EXISTS(SELECT 1 FROM dbo.role_permissions rp WHERE rp.role_id=r.id AND rp.page_id=p.id AND rp.action_id=a.id);
IF (SELECT COUNT(*) FROM dbo.role_permissions rp JOIN dbo.roles r ON r.id=rp.role_id JOIN dbo.pages p ON p.id=rp.page_id JOIN dbo.actions a ON a.id=rp.action_id WHERE r.code=N'SYSTEM_ADMIN' AND r.is_deleted=0 AND p.route=N'/hardware-management' AND p.is_deleted=0 AND a.code IN('READ','CREATE','WRITE') AND a.is_deleted=0 AND rp.is_deleted=0) <> 3
  THROW 50003, 'Could not grant hardware management permissions.', 1;
COMMIT TRANSACTION;

GO

-- Subscription catalog management and Administration permissions.
SET XACT_ABORT ON;
BEGIN TRANSACTION;
IF COL_LENGTH(N'dbo.services', N'is_available') IS NULL
  ALTER TABLE dbo.services ADD is_available BIT NOT NULL CONSTRAINT DF_services_is_available DEFAULT (1);
DECLARE @AppId int = (SELECT id FROM dbo.apps WHERE code=N'administration' AND is_deleted=0);
IF @AppId IS NULL THROW 50001, 'Administration app is missing.', 1;
DECLARE @ModuleId int = (SELECT TOP 1 id FROM dbo.modules WHERE app_id=@AppId AND name_en=N'Service Management' AND is_deleted=0 ORDER BY id);
IF @ModuleId IS NULL
BEGIN
  INSERT dbo.modules(name_en,name_ar,display_order,app_id,is_deleted,created_at) VALUES(N'Service Management',N'إدارة الخدمات',5,@AppId,0,SYSDATETIME());
  SET @ModuleId=SCOPE_IDENTITY();
END;
IF NOT EXISTS (SELECT 1 FROM dbo.pages WHERE route=N'/subscription-management')
  INSERT dbo.pages(title_en,title_ar,module_id,display_order,route,icon,is_deleted,created_at) VALUES(N'Subscription Management',N'إدارة الاشتراكات',@ModuleId,2,N'/subscription-management',N'tabler:calendar-dollar',0,SYSDATETIME());
IF NOT EXISTS (SELECT 1 FROM dbo.pages WHERE route=N'/subscription-management' AND module_id=@ModuleId AND is_deleted=0)
  THROW 50002, 'Subscription management page exists in an unexpected module or is deleted.', 1;
INSERT dbo.role_permissions(role_id,page_id,action_id,is_deleted,created_at)
SELECT r.id,p.id,a.id,0,SYSDATETIME() FROM dbo.roles r CROSS JOIN dbo.pages p CROSS JOIN dbo.actions a
WHERE r.code=N'SYSTEM_ADMIN' AND r.is_deleted=0 AND p.route=N'/subscription-management' AND p.is_deleted=0 AND a.code IN(N'READ',N'CREATE',N'WRITE') AND a.is_deleted=0
  AND NOT EXISTS(SELECT 1 FROM dbo.role_permissions rp WHERE rp.role_id=r.id AND rp.page_id=p.id AND rp.action_id=a.id);
IF (SELECT COUNT(*) FROM dbo.role_permissions rp JOIN dbo.roles r ON r.id=rp.role_id JOIN dbo.pages p ON p.id=rp.page_id JOIN dbo.actions a ON a.id=rp.action_id WHERE r.code=N'SYSTEM_ADMIN' AND r.is_deleted=0 AND p.route=N'/subscription-management' AND p.is_deleted=0 AND a.code IN('READ','CREATE','WRITE') AND a.is_deleted=0 AND rp.is_deleted=0) <> 3
  THROW 50003, 'Could not grant subscription management permissions.', 1;
COMMIT TRANSACTION;

GO

-- Hardware execution timestamp for sales reporting.
IF COL_LENGTH(N'dbo.service_requests', N'hardware_decided_at') IS NULL
  ALTER TABLE dbo.service_requests ADD hardware_decided_at DATETIME2 NULL;

GO

-- Restrict ticket creation to call center.
SET XACT_ABORT ON;
BEGIN TRANSACTION;
DECLARE @PageId int=(SELECT id FROM dbo.pages WHERE route=N'/create-ticket' AND is_deleted=0);
DECLARE @RoleId int=(SELECT id FROM dbo.roles WHERE code=N'CALL_CENTER' AND is_deleted=0);
IF @PageId IS NULL OR @RoleId IS NULL OR (SELECT COUNT(*) FROM dbo.actions WHERE code IN ('READ','CREATE') AND is_deleted=0) <> 2
  THROW 50001, 'Create ticket page, call center role, or required actions are missing.', 1;
UPDATE rp SET is_deleted=1,updated_at=SYSDATETIME()
FROM dbo.role_permissions rp WHERE rp.page_id=@PageId AND rp.role_id<>@RoleId AND rp.is_deleted=0;
UPDATE rp SET is_deleted=0,updated_at=SYSDATETIME()
FROM dbo.role_permissions rp JOIN dbo.actions a ON a.id=rp.action_id
WHERE rp.page_id=@PageId AND rp.role_id=@RoleId AND a.code IN ('READ','CREATE') AND a.is_deleted=0 AND rp.is_deleted=1;
INSERT dbo.role_permissions(role_id,page_id,action_id,is_deleted,created_at)
SELECT @RoleId,@PageId,a.id,0,SYSDATETIME() FROM dbo.actions a
WHERE a.code IN ('READ','CREATE') AND a.is_deleted=0
AND NOT EXISTS(SELECT 1 FROM dbo.role_permissions rp WHERE rp.role_id=@RoleId AND rp.page_id=@PageId AND rp.action_id=a.id);
COMMIT TRANSACTION;

GO

-- Separate hardware request page and permissions.
SET XACT_ABORT ON;
BEGIN TRANSACTION;
DECLARE @moduleId INT=(SELECT module_id FROM dbo.pages WHERE route=N'/add-new-request' AND is_deleted=0);
IF @moduleId IS NULL THROW 50001, 'Additional service request page is missing.', 1;
IF NOT EXISTS (SELECT 1 FROM dbo.pages WHERE route=N'/hardware-request')
  INSERT dbo.pages(title_en,title_ar,module_id,display_order,route,icon,is_deleted,created_at)
  VALUES(N'Hardware Request',N'طلب الأجهزة',@moduleId,4,N'/hardware-request',N'tabler:device-desktop-plus',0,SYSDATETIME());
IF NOT EXISTS (SELECT 1 FROM dbo.pages WHERE route=N'/hardware-request' AND module_id=@moduleId AND is_deleted=0)
  THROW 50002, 'Hardware request page is deleted or belongs to another module.', 1;
DECLARE @pageId INT=(SELECT id FROM dbo.pages WHERE route=N'/hardware-request' AND is_deleted=0);
IF (SELECT COUNT(*) FROM dbo.roles WHERE is_deleted=0 AND code IN('SYSTEM_ADMIN','TECHNICAL_SUPPORT_MANAGER','TECHNICAL_SUPPORT_ENGINEER','OPERATIONAL_MANAGER','CALL_CENTER'))<>5 OR (SELECT COUNT(*) FROM dbo.actions WHERE is_deleted=0 AND code IN('READ','CREATE'))<>2
  THROW 50003, 'Required roles or actions are missing.', 1;
UPDATE rp SET is_deleted=0,updated_at=SYSDATETIME() FROM dbo.role_permissions rp JOIN dbo.roles r ON r.id=rp.role_id JOIN dbo.actions a ON a.id=rp.action_id
WHERE rp.page_id=@pageId AND r.is_deleted=0 AND a.is_deleted=0 AND r.code IN('SYSTEM_ADMIN','TECHNICAL_SUPPORT_MANAGER','TECHNICAL_SUPPORT_ENGINEER','OPERATIONAL_MANAGER','CALL_CENTER') AND a.code IN('READ','CREATE') AND rp.is_deleted=1;
INSERT dbo.role_permissions(role_id,page_id,action_id,is_deleted,created_at)
SELECT r.id,@pageId,a.id,0,SYSDATETIME() FROM dbo.roles r CROSS JOIN dbo.actions a
WHERE r.is_deleted=0 AND a.is_deleted=0 AND r.code IN('SYSTEM_ADMIN','TECHNICAL_SUPPORT_MANAGER','TECHNICAL_SUPPORT_ENGINEER','OPERATIONAL_MANAGER','CALL_CENTER') AND a.code IN('READ','CREATE')
AND NOT EXISTS(SELECT 1 FROM dbo.role_permissions rp WHERE rp.role_id=r.id AND rp.page_id=@pageId AND rp.action_id=a.id);
COMMIT TRANSACTION;

GO

-- Nullable legacy fields, source codes and report-only import evidence.
SET XACT_ABORT ON;
IF COL_LENGTH('dbo.customers','establishment_status') IS NULL
  ALTER TABLE dbo.customers ADD establishment_status VARCHAR(20) NULL;
IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name='CK_customers_establishment_status')
  EXEC(N'ALTER TABLE dbo.customers ADD CONSTRAINT CK_customers_establishment_status CHECK (establishment_status IN (''NEW'',''REACTIVATED'') OR establishment_status IS NULL)');
IF COL_LENGTH('dbo.contracts','legacy_customer_code') IS NULL
  ALTER TABLE dbo.contracts ADD legacy_customer_code NVARCHAR(50) NULL;
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.contracts') AND name='UX_contracts_legacy_customer_code')
  EXEC(N'CREATE UNIQUE INDEX UX_contracts_legacy_customer_code ON dbo.contracts(legacy_customer_code) WHERE legacy_customer_code IS NOT NULL');
DECLARE @table sysname, @column sysname, @constraint sysname, @dropSql nvarchar(max);
DECLARE legacy_null_cursor CURSOR LOCAL FAST_FORWARD FOR SELECT t,c FROM (VALUES ('customers','registration_number'),('customers','license_number'),('contacts','national_id')) x(t,c);
OPEN legacy_null_cursor; FETCH NEXT FROM legacy_null_cursor INTO @table,@column;
WHILE @@FETCH_STATUS=0
BEGIN
  SELECT @constraint=kc.name FROM sys.key_constraints kc JOIN sys.index_columns ic ON ic.object_id=kc.parent_object_id AND ic.index_id=kc.unique_index_id JOIN sys.columns c ON c.object_id=ic.object_id AND c.column_id=ic.column_id WHERE kc.parent_object_id=OBJECT_ID('dbo.'+@table) AND kc.type='UQ' AND c.name=@column AND (SELECT COUNT(*) FROM sys.index_columns x WHERE x.object_id=ic.object_id AND x.index_id=ic.index_id AND x.key_ordinal>0)=1;
  IF @constraint IS NOT NULL BEGIN SET @dropSql=N'ALTER TABLE dbo.'+QUOTENAME(@table)+N' DROP CONSTRAINT '+QUOTENAME(@constraint); EXEC sp_executesql @dropSql; END;
  SET @constraint=NULL;
  FETCH NEXT FROM legacy_null_cursor INTO @table,@column;
END;
CLOSE legacy_null_cursor; DEALLOCATE legacy_null_cursor;
IF EXISTS(SELECT 1 FROM sys.check_constraints WHERE parent_object_id=OBJECT_ID('dbo.customers') AND name='CK_customers_tax_registration') ALTER TABLE dbo.customers DROP CONSTRAINT CK_customers_tax_registration;
ALTER TABLE dbo.customers ALTER COLUMN registration_number VARCHAR(50) NULL;
ALTER TABLE dbo.customers ALTER COLUMN license_number VARCHAR(50) NULL;
ALTER TABLE dbo.customers ALTER COLUMN tax_registration_type VARCHAR(20) NULL;
ALTER TABLE dbo.customers ALTER COLUMN structure VARCHAR(20) NULL;
ALTER TABLE dbo.customers ALTER COLUMN status_id INT NULL;
ALTER TABLE dbo.contacts ALTER COLUMN national_id VARCHAR(50) NULL;
IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.customers') AND name='UX_customers_registration_present') CREATE UNIQUE INDEX UX_customers_registration_present ON dbo.customers(registration_number) WHERE registration_number IS NOT NULL;
IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.customers') AND name='UX_customers_license_present') CREATE UNIQUE INDEX UX_customers_license_present ON dbo.customers(license_number) WHERE license_number IS NOT NULL;
IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.contacts') AND name='UX_contacts_national_id_present') CREATE UNIQUE INDEX UX_contacts_national_id_present ON dbo.contacts(national_id) WHERE national_id IS NOT NULL;
ALTER TABLE dbo.customers ADD CONSTRAINT CK_customers_tax_registration CHECK (CASE WHEN
  (tax_registration_type IS NULL AND tax_number IS NULL AND tax_exemption_national_id IS NULL AND tax_exemption_comment IS NULL)
  OR (tax_registration_type='TAX_NUMBER' AND tax_number IS NOT NULL AND LEN(LTRIM(RTRIM(tax_number)))=9 AND tax_exemption_national_id IS NULL AND tax_exemption_comment IS NULL)
  OR (tax_registration_type='NATIONAL_ID' AND tax_number IS NULL AND tax_exemption_national_id IS NOT NULL AND LEN(LTRIM(RTRIM(tax_exemption_national_id)))=14 AND LEN(LTRIM(RTRIM(tax_exemption_comment)))>=3)
  THEN 1 ELSE 0 END = 1
);
ALTER TABLE dbo.contracts ALTER COLUMN program_id INT NULL;
ALTER TABLE dbo.contracts ALTER COLUMN main_subscription_service_id INT NULL;
ALTER TABLE dbo.contracts ALTER COLUMN next_subscription_due_date DATETIME2 NULL;
ALTER TABLE dbo.contracts ALTER COLUMN subscription_fee_before_discount DECIMAL(12,2) NULL;
ALTER TABLE dbo.contracts ALTER COLUMN subscription_fee_after_discount DECIMAL(12,2) NULL;
ALTER TABLE dbo.contracts ALTER COLUMN total_before_discount DECIMAL(12,2) NULL;
ALTER TABLE dbo.contracts ALTER COLUMN total_after_discount DECIMAL(12,2) NULL;
ALTER TABLE dbo.contracts ALTER COLUMN advance_payment DECIMAL(12,2) NULL;
ALTER TABLE dbo.contracts ALTER COLUMN remaining_amount DECIMAL(12,2) NULL;
IF OBJECT_ID('dbo.legacy_sales_import','U') IS NULL
CREATE TABLE dbo.legacy_sales_import (
  id INT IDENTITY PRIMARY KEY, contract_id INT NOT NULL UNIQUE REFERENCES dbo.contracts(id),
  source_file NVARCHAR(255) NOT NULL, source_row INT NOT NULL, legacy_code NVARCHAR(50) NOT NULL UNIQUE,
  legacy_parent_name NVARCHAR(255) NULL, legacy_pharmacy_status NVARCHAR(255) NULL, legacy_approval NVARCHAR(255) NULL,
  sales_representative NVARCHAR(255) NULL, sales_supervisor NVARCHAR(255) NULL, sales_manager NVARCHAR(255) NULL,
  legacy_offer NVARCHAR(255) NULL, joining_fee DECIMAL(18,2) NULL, discount_amount DECIMAL(18,2) NULL,
  advance_amount DECIMAL(18,2) NULL, reported_remaining DECIMAL(18,2) NULL, source_json NVARCHAR(MAX) NOT NULL,
  imported_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(), CONSTRAINT UQ_legacy_sales_source UNIQUE (source_file,source_row)
);

GO

-- Import exceptions for legacy sales review.
IF COL_LENGTH('dbo.legacy_sales_import','review_flags') IS NULL
  ALTER TABLE dbo.legacy_sales_import ADD review_flags NVARCHAR(1000) NULL;
EXEC(N'
UPDATE l SET review_flags = NULLIF(CONCAT(
  CASE WHEN c.created_by IS NULL THEN N''المندوب غير مرتبط؛ '' ELSE N'''' END,
  CASE WHEN l.legacy_parent_name IS NOT NULL AND cu.parent_customer_id IS NULL THEN N''الصيدلية الرئيسية غير مرتبطة؛ '' ELSE N'''' END,
  CASE WHEN c.program_id IS NULL THEN N''البرنامج غير محدد؛ '' ELSE N'''' END,
  CASE WHEN cu.structure IS NULL THEN N''نوع المنشأة غير محدد؛ '' ELSE N'''' END,
  CASE WHEN EXISTS (
    SELECT p.phone FROM dbo.legacy_sales_import src
    CROSS APPLY (VALUES (JSON_VALUE(src.source_json, ''$[20]'')),(JSON_VALUE(src.source_json, ''$[21]''))) p(phone)
    WHERE p.phone IS NOT NULL AND p.phone <> N'''' AND p.phone IN (JSON_VALUE(l.source_json, ''$[20]''), JSON_VALUE(l.source_json, ''$[21]''))
    GROUP BY p.phone HAVING COUNT(*) > 1
  ) THEN N''رقم هاتف مكرر يحتاج مراجعة؛ '' ELSE N'''' END,
  CASE WHEN l.discount_amount < 0 THEN N''خصم سالب يحتاج مراجعة؛ '' ELSE N'''' END,
  CASE WHEN l.source_row = 27 THEN N''إلغاء واسترداد مذكوران في المصدر؛ '' ELSE N'''' END
),N'''')
FROM dbo.legacy_sales_import l JOIN dbo.contracts c ON c.id=l.contract_id JOIN dbo.customers cu ON cu.id=c.customer_id;
');

GO


-- My Targets navigation and permissions
DECLARE @ContractOperationsModuleId INT = (
  SELECT TOP 1 m.id FROM dbo.modules m JOIN dbo.apps app ON app.id=m.app_id
  WHERE app.code=N'crm' AND app.is_deleted=0 AND m.name_en=N'Contract Operations' AND m.is_deleted=0
);
IF @ContractOperationsModuleId IS NULL THROW 50001, 'Contract Operations module not found', 1;
IF NOT EXISTS (SELECT 1 FROM dbo.pages WHERE route=N'/targets')
  INSERT dbo.pages(title_en,title_ar,module_id,display_order,route,icon,is_deleted,created_at)
  VALUES(N'My Targets',N'أهدافي',@ContractOperationsModuleId,4,N'/targets',N'tabler:target',0,SYSDATETIME());
UPDATE dbo.pages SET title_en=N'My Targets',title_ar=N'أهدافي',module_id=@ContractOperationsModuleId,
  display_order=4,icon=N'tabler:target',is_deleted=0 WHERE route=N'/targets';
INSERT dbo.role_permissions(role_id,page_id,action_id,is_deleted,created_at)
SELECT r.id,p.id,a.id,0,SYSDATETIME() FROM dbo.roles r CROSS JOIN dbo.pages p CROSS JOIN dbo.actions a
WHERE p.route=N'/targets' AND a.code=N'READ' AND r.code IN
  (N'SYSTEM_ADMIN',N'TECHNICAL_SUPPORT_MANAGER',N'TECHNICAL_SUPPORT_SUPERVISOR',N'TECHNICAL_SUPPORT_ENGINEER')
AND NOT EXISTS (SELECT 1 FROM dbo.role_permissions rp WHERE rp.role_id=r.id AND rp.page_id=p.id AND rp.action_id=a.id);
UPDATE rp SET is_deleted=0 FROM dbo.role_permissions rp JOIN dbo.roles r ON r.id=rp.role_id
JOIN dbo.pages p ON p.id=rp.page_id JOIN dbo.actions a ON a.id=rp.action_id
WHERE p.route=N'/targets' AND a.code=N'READ' AND r.code IN
  (N'SYSTEM_ADMIN',N'TECHNICAL_SUPPORT_MANAGER',N'TECHNICAL_SUPPORT_SUPERVISOR',N'TECHNICAL_SUPPORT_ENGINEER');

GO


-- Target assignment audit report
DECLARE @ReportsModuleId INT = (SELECT TOP 1 m.id FROM dbo.modules m JOIN dbo.apps app ON app.id=m.app_id WHERE app.code=N'crm' AND app.is_deleted=0 AND m.name_en=N'Reports' AND m.is_deleted=0);
IF @ReportsModuleId IS NULL THROW 50001, 'Reports module not found', 1;
IF NOT EXISTS (SELECT 1 FROM dbo.pages WHERE route=N'/target-assignment-history-report')
  INSERT dbo.pages(title_en,title_ar,module_id,display_order,route,icon,is_deleted,created_at) VALUES(N'Target Assignment History',N'سجل تسليم العملاء للمندوبين',@ReportsModuleId,94,N'/target-assignment-history-report',N'tabler:history',0,SYSDATETIME());
UPDATE dbo.pages SET module_id=@ReportsModuleId,is_deleted=0 WHERE route=N'/target-assignment-history-report';
INSERT dbo.role_permissions(role_id,page_id,action_id,is_deleted,created_at)
SELECT r.id,p.id,a.id,0,SYSDATETIME() FROM dbo.roles r CROSS JOIN dbo.pages p CROSS JOIN dbo.actions a
WHERE p.route=N'/target-assignment-history-report' AND a.code=N'READ' AND r.code IN (N'SYSTEM_ADMIN',N'CALL_CENTER')
AND NOT EXISTS (SELECT 1 FROM dbo.role_permissions rp WHERE rp.role_id=r.id AND rp.page_id=p.id AND rp.action_id=a.id);
UPDATE rp SET is_deleted=0 FROM dbo.role_permissions rp JOIN dbo.roles r ON r.id=rp.role_id JOIN dbo.pages p ON p.id=rp.page_id JOIN dbo.actions a ON a.id=rp.action_id
WHERE p.route=N'/target-assignment-history-report' AND a.code=N'READ' AND r.code IN (N'SYSTEM_ADMIN',N'CALL_CENTER');

GO

-- Contract change history report and administrator access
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

GO
