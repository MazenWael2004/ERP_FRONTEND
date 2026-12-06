import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const { default: db } = await import(pathToFileURL(resolve(process.cwd(), 'src/config/db.js')).href);
try {
  const result = await db.request().query(`SELECT DB_NAME() AS database_name,
    (SELECT COUNT(*) FROM dbo.pages WHERE route=N'/action-history-report' AND is_deleted=0) AS source_page,
    (SELECT COUNT(*) FROM dbo.pages WHERE route=N'/contract-change-history-report' AND is_deleted=0) AS new_page`);
  console.log(JSON.stringify(result.recordset[0]));
  const pages = await db.request().query(`SELECT p.route,p.is_deleted,COUNT(CASE WHEN rp.is_deleted=0 THEN 1 END) grants FROM dbo.pages p LEFT JOIN dbo.role_permissions rp ON rp.page_id=p.id WHERE p.route IN (N'/action-history-report',N'/target-assignment-history-report') GROUP BY p.route,p.is_deleted`);
  console.log(JSON.stringify(pages.recordset));
} finally { await db.close(); }
