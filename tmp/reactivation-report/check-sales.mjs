import { pathToFileURL } from 'node:url';
const root = 'D:/Work/Projects/Backend Projects/Express.js/ERP_B-Connect_Backend/';
const { default: db } = await import(pathToFileURL(root + 'src/config/db.js').href);
const { default: repo } = await import(pathToFileURL(root + 'src/features/reports/reportRepository.js').href);
try {
 const owner = await db.request().query('SELECT created_by FROM contracts WHERE id=4 AND is_deleted=0');
 const history = await db.request().query("SELECT COUNT(*) AS events FROM system_action_history WHERE contract_id=4 AND action_code='CONTRACT_REACTIVATED'");
 const report = await repo.getSalesReport({}, owner.recordset[0].created_by);
 const row = report.rows.find((item) => item.contract_id === 4);
 console.log(JSON.stringify({ events: history.recordset[0].events, status: row?.establishment_status || null }));
 if (!row || row.establishment_status !== 'REACTIVATED') throw Error('Reactivation status not returned');
} finally { await db.close(); }
