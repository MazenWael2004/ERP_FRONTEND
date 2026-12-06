import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { readFile } from 'node:fs/promises';
const { default: db, sql } = await import(pathToFileURL(resolve(process.cwd(), 'src/config/db.js')).href);
const tx = new sql.Transaction(db);
try {
  await tx.begin();
  const migration = await readFile(resolve(process.cwd(),'src/database/migrations/20261206_contract_change_history_report.sql'),'utf8');
  await tx.request().query(migration);
  const result=await tx.request().query(`SELECT COUNT(*) count FROM dbo.role_permissions rp JOIN dbo.roles r ON r.id=rp.role_id JOIN dbo.pages p ON p.id=rp.page_id JOIN dbo.actions a ON a.id=rp.action_id WHERE r.code=N'SYSTEM_ADMIN' AND r.is_deleted=0 AND p.route=N'/contract-change-history-report' AND p.is_deleted=0 AND a.code=N'READ' AND a.is_deleted=0 AND rp.is_deleted=0`);
  if (!result.recordset[0].count) throw new Error('Administrator report permission was not created');
  await tx.commit(); console.log('Report migration committed; administrator read permission verified.');
} catch(error) { await tx.rollback().catch(()=>{}); throw error; }
finally { await db.close(); }
