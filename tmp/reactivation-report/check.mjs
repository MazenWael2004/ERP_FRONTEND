import { pathToFileURL } from 'node:url';
const { default: db } = await import(pathToFileURL('D:/Work/Projects/Backend Projects/Express.js/ERP_B-Connect_Backend/src/config/db.js').href);
try {
 const result = await db.request().input('receipt', '892374286').query(`SELECT c.id,c.amount,c.collection_reason,COUNT(cl.id) allocations,COUNT(DISTINCT i.id) invoices,MIN(i.notes) invoice_note FROM collections c LEFT JOIN collection_lines cl ON cl.collection_id=c.id AND cl.is_deleted=0 LEFT JOIN invoice_lines il ON il.id=cl.invoice_line_id AND il.is_deleted=0 LEFT JOIN invoices i ON i.id=il.invoice_id AND i.is_deleted=0 WHERE c.receipt_number=@receipt AND c.is_deleted=0 GROUP BY c.id,c.amount,c.collection_reason`);
 console.log(JSON.stringify(result.recordset));
} finally { await db.close(); }
