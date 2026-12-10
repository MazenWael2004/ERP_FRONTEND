import { pathToFileURL } from 'node:url';
const root = 'D:/Work/Projects/Backend Projects/Express.js/ERP_B-Connect_Backend/';
const { default: db } = await import(pathToFileURL(root + 'src/config/db.js').href);
const { default: repo } = await import(pathToFileURL(root + 'src/features/reports/reportRepository.js').href);
try {
 const owner = await db.request().input('receipt', '892374286').query('SELECT id, created_by FROM collections WHERE receipt_number=@receipt AND is_deleted=0');
 if (owner.recordset.length !== 1) throw Error('Expected one matching receipt');
 const id = owner.recordset[0].id;
 const report = await repo.getCollectionsReport({}, owner.recordset[0].created_by);
 const rows = report.receipts.filter((row) => row.id === id);
 if (rows.length !== 1 || Number(rows[0].amount) !== 11500 || rows[0].service_name !== 'إجمالي العقد') throw Error(JSON.stringify(rows));
 console.log(JSON.stringify({ matchingRows: rows.length, amount: rows[0].amount, service: rows[0].service_name }));
} finally { await db.close(); }
