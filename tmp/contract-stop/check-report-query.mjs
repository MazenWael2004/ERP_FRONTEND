import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const { contractChangeHistory } = await import(pathToFileURL(resolve(process.cwd(),'src/features/reports/contractChangeHistory.js')).href);
const { default: db } = await import(pathToFileURL(resolve(process.cwd(),'src/config/db.js')).href);
let failure;
try {
  for (const page of ['1','2']) {
    await contractChangeHistory({query:{page,actionCode:'WORKFLOW_CUSTOMER_EDITED'}},{json(value){if(!Array.isArray(value?.data?.rows) || value.data.rows.length>10 || value.data.pageSize!==10 || value.data.rows.some(row=>row.action_code!=='WORKFLOW_CUSTOMER_EDITED' || row.changes.length>1)) throw new Error('Invalid report result'); console.log(JSON.stringify({total:value.data.total,returned:value.data.rows.length,page:value.data.page}));}},error=>{failure=error});
    if(failure) throw failure;
  }
  if(failure) throw failure;
} finally { await db.close(); }
