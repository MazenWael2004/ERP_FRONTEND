import { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { api } from 'src/shared/api/axios';
import { Card, CardContent, CardHeader, CardTitle } from 'src/components/ui/card';
import { Input } from 'src/components/ui/input';
import './financial-history.css';
const money = (value: unknown) =>
  `${Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} EGP`;
const date = (value: unknown) =>
  value
    ? new Intl.DateTimeFormat('en-GB', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        timeZone: 'Africa/Cairo',
      }).format(new Date(String(value)))
    : '—';
const labels: Record<string, string> = {
  CREATED: 'إنشاء تحصيل',
  AMOUNT_EDITED: 'تغيير مبلغ التحصيل',
  PAYMENT_METHOD_CHANGED: 'تعديل طريقة دفع',
  ALLOCATION_CHANGED: 'تعديل توزيع',
  CANCELLED: 'إلغاء',
  RESTORED: 'استعادة',
  REMITTED: 'توريد قديم',
  SUBMIT: 'تسليم للمالية',
  SETTLE: 'تسوية مالية',
  REJECT: 'رفض من المالية',
};
const methodLabel = (method?: string | null) =>
  method === 'BANK_TRANSFER' ? 'تحويل بنكي' : method === 'CASH' ? 'نقدي' : method || '—';
const toDateInputValue = (value: Date) => {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};
const currentMonthDateRange = () => {
  const today = new Date();
  return {
    from: toDateInputValue(new Date(today.getFullYear(), today.getMonth(), 1)),
    to: toDateInputValue(today),
  };
};
// Only combine events when the correction identifies exactly one old and one
// replacement receipt with the same number and both events are in the result.
const combineAmountCorrections = (rows: any[]) => {
  const suppressed = new Set<any>();
  const replacements = new Map<any, any>();
  for (const created of rows) {
    if (created.audit_source !== 'COLLECTION' || created.transaction_type !== 'CREATED') continue;
    try {
      const correction = JSON.parse(created.after_snapshot || '{}').correction;
      if (
        !Array.isArray(correction?.originalReceipts) ||
        !Array.isArray(correction?.replacementReceipts)
      )
        continue;
      const original = correction.originalReceipts.filter(
        (r: any) => r.receiptNumber && r.receiptNumber === created.receipt_number,
      );
      const replacement = correction.replacementReceipts.filter(
        (r: any) => r.receiptNumber && r.receiptNumber === created.receipt_number,
      );
      if (
        original.length !== 1 ||
        replacement.length !== 1 ||
        !Number.isFinite(Number(original[0].amount)) ||
        !Number.isFinite(Number(replacement[0].amount))
      )
        continue;
      const before = Number(original[0].amount);
      const after = Number(replacement[0].amount);
      if (before === after) continue;
      const matches = rows.filter((row) => {
        if (
          row.audit_source !== 'COLLECTION' ||
          row.transaction_type !== 'CANCELLED' ||
          row.receipt_number !== created.receipt_number
        )
          return false;
        try {
          const snapshot = JSON.parse(row.after_snapshot || '{}');
          return (
            JSON.stringify(snapshot) === JSON.stringify(correction) &&
            Number(row.old_amount) === before
          );
        } catch {
          return false;
        }
      });
      if (matches.length !== 1) continue;
      suppressed.add(matches[0]);
      replacements.set(created, {
        ...created,
        transaction_type: 'AMOUNT_EDITED',
        old_amount: before,
        new_amount: after,
        difference: Math.round((after - before) * 100) / 100,
      });
    } catch {
      /* Older records have no correction link. */
    }
  }
  return rows.filter((row) => !suppressed.has(row)).map((row) => replacements.get(row) || row);
};

export default function FinancialHistoryPage() {
  const defaultDateRange = currentMonthDateRange();
  const [summary, setSummary] = useState<any>({});
  const [rows, setRows] = useState<any[]>([]);
  const [contractId, setContractId] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [fromDate, setFromDate] = useState(defaultDateRange.from);
  const [toDate, setToDate] = useState(defaultDateRange.to);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const displayRows = useMemo(
    () =>
      combineAmountCorrections(rows).sort((a, b) => {
        const first = a.event_at ? Date.parse(a.event_at) : NaN;
        const second = b.event_at ? Date.parse(b.event_at) : NaN;
        return (
          (Number.isNaN(first) ? Infinity : first) - (Number.isNaN(second) ? Infinity : second) || 0
        );
      }),
    [rows],
  );
  const actionOptions = useMemo(() => {
    const codes = new Set<string>(displayRows.map((row) => row.transaction_type).filter(Boolean));
    return [...codes].map((code) => ({ code, label: labels[code] || code }));
  }, [displayRows]);
  // Filter after combining correction events so the selected action matches the table.
  const filteredRows = useMemo(
    () => actionFilter ? displayRows.filter((row) => row.transaction_type === actionFilter) : displayRows,
    [actionFilter, displayRows],
  );
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / 5));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filteredRows.slice((currentPage - 1) * 5, currentPage * 5);
  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const filters = {
        ...(contractId ? { contractId } : {}),
        ...(fromDate ? { fromDate } : {}),
        ...(toDate ? { toDate } : {}),
      };
      const [s, h] = await Promise.all([
        api.get('/financial-history/summary'),
        api.get('/financial-history', { params: filters }),
      ]);
      setSummary(s.data?.data || {});
      setRows(h.data?.data || []);
      setActionFilter('');
      setPage(1);
    } catch (e: any) {
      setError(e?.response?.data?.message || 'تعذر تحميل سجل المراجعة المالي.');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void load();
  }, []);
  const headers = [
    'تاريخ العملية',
    'الإجراء',
    'رقم التوريدة',
    'رقم الإيصال',
    'اسم العميل',
    'كود العميل',
    'المبلغ',
    'المبلغ قبل',
    'المبلغ بعد',
    'الفرق',
    'طريقة الدفع / التوريد',
    'البنك',
    'رقم المرجعي',
    'أُجري بواسطة',
    'سبب/ملاحظات',
  ];
  const exportExcel = () => {
    const sheet = XLSX.utils.aoa_to_sheet([
      headers,
      ...filteredRows.map((row) => [
        date(row.event_at),
        labels[row.transaction_type] || row.transaction_type,
        row.transfer_number || '—',
        row.receipt_number || '—',
        row.customer_name || '—',
        row.contract_id ?? '—',
        row.amount ?? null,
        row.old_amount ?? null,
        row.new_amount ?? null,
        row.difference ?? null,
        methodLabel(row.transfer_method),
        row.bank_name || '—',
        row.reference_number || '—',
        row.performed_by_name || '—',
        row.reason || '—',
      ]),
    ]);
    sheet['!cols'] = headers.map(() => ({ wch: 20 }));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, 'السجل المالي');
    XLSX.writeFile(workbook, 'financial-history.xlsx');
  };
  return (
    <div dir="rtl" className="financial-history space-y-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-bold">سجل المراجعة المالية</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          سجل غير قابل للتعديل يوضح كل تحصيل وتحويل ومراجعة وتسوية مالية.
        </p>
      </div>
      {/* <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {[
          ['إجمالي المستحقات', summary.total_due],
          ['إجمالي التحصيلات', summary.total_collected],
          ['إجمالي المسوّى', summary.total_remitted],
          ['إجمالي المديونية المتبقية', summary.total_outstanding],
          ['عهدة المندوبين', summary.representative_custody],
        ].map(([label, value]) => (
          <Card key={String(label)}>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p dir="ltr" className="mt-2 text-xl font-bold">
                {money(value)}
              </p>
            </CardContent>
          </Card>
        ))}
      </div> */}
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle>تفاصيل المراجعة</CardTitle>
          <div className="flex flex-wrap gap-2">
            <Input
              value={contractId}
              onChange={(event) => setContractId(event.target.value.replace(/\D/g, ''))}
              placeholder="كود العميل"
              className="w-32"
              dir="ltr"
            />
            <label className="flex items-center gap-2 text-sm whitespace-nowrap">
              <span>من تاريخ</span>
              <Input
                type="date"
                value={fromDate}
                onChange={(event) => setFromDate(event.target.value)}
                className="w-40"
                dir="ltr"
              />
            </label>
            <label className="flex items-center gap-2 text-sm whitespace-nowrap">
              <span>إلى تاريخ</span>
              <Input
                type="date"
                value={toDate}
                onChange={(event) => setToDate(event.target.value)}
                className="w-40"
                dir="ltr"
              />
            </label>
            <label className="flex items-center gap-2 text-sm whitespace-nowrap">
              <span>الإجراء</span>
              <select
                value={actionFilter}
                onChange={(event) => { setActionFilter(event.target.value); setPage(1); }}
                aria-label="الإجراء"
              >
                <option value="">كل الإجراءات</option>
                {actionOptions.map(({ code, label }) => <option key={code} value={code}>{label}</option>)}
              </select>
            </label>
            <button
              onClick={() => void load()}
              className="rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground"
            >
              بحث
            </button>
            <button
              onClick={exportExcel}
              disabled={loading || !!error || !filteredRows.length}
              className="rounded-md bg-emerald-600 px-3 py-2 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              تصدير Excel
            </button>
          </div>
        </CardHeader>
        <CardContent>
          {error && <p className="mb-4 text-sm text-destructive">{error}</p>}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[2050px] text-right text-sm">
              <thead className="border-b bg-muted/40 text-black dark:text-white">
                <tr>
                  {headers.map((header) => (
                    <th key={header} className="whitespace-nowrap p-3 font-bold">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pageRows.map((row) => (
                  <tr
                    key={`${row.audit_source}-${row.id}-${row.receipt_number || ''}`}
                    className="border-b align-top"
                  >
                    <td className="whitespace-nowrap p-3" dir="ltr">
                      {date(row.event_at)}
                    </td>
                    <td className="whitespace-nowrap p-3">
                      {labels[row.transaction_type] || row.transaction_type}
                    </td>
                    <td className="whitespace-nowrap p-3" dir="ltr">
                      {row.transfer_number || '—'}
                    </td>
                    <td className="whitespace-nowrap p-3" dir="ltr">
                      {row.receipt_number || '—'}
                    </td>
                    <td className="p-3">{row.customer_name || '—'}</td>
                    <td className="whitespace-nowrap p-3" dir="ltr">
                      {row.contract_id ? `${row.contract_id}` : '—'}
                    </td>
                    <td className="whitespace-nowrap p-3 font-semibold" dir="ltr">
                      {row.amount == null ? '—' : money(row.amount)}
                    </td>
                    <td className="whitespace-nowrap p-3" dir="ltr">
                      {row.old_amount == null ? '—' : money(row.old_amount)}
                    </td>
                    <td className="whitespace-nowrap p-3" dir="ltr">
                      {row.new_amount == null ? '—' : money(row.new_amount)}
                    </td>
                    <td className="whitespace-nowrap p-3" dir="ltr">
                      {row.difference == null ? '—' : money(row.difference)}
                    </td>
                    <td className="whitespace-nowrap p-3">{methodLabel(row.transfer_method)}</td>
                    <td className="p-3">{row.bank_name || '—'}</td>
                    <td className="whitespace-nowrap p-3" dir="ltr">
                      {row.reference_number || '—'}
                    </td>
                    {/* <td className="p-3">{row.representative_name || '—'}</td> */}
                    <td className="p-3">{row.performed_by_name || '—'}</td>
                    <td className="max-w-72 whitespace-pre-wrap p-3">{row.reason || '—'}</td>
                  </tr>
                ))}
                {!loading && !error && !filteredRows.length && (
                  <tr>
                    <td colSpan={headers.length} className="p-10 text-center text-muted-foreground">
                      لا توجد حركات مالية مطابقة.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {filteredRows.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-sm">
              <span>
                عرض {(currentPage - 1) * 5 + 1}–{Math.min(currentPage * 5, filteredRows.length)} من{' '}
                {filteredRows.length} حركة
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="rounded-md border px-3 py-2 disabled:opacity-50"
                  disabled={currentPage <= 1}
                  onClick={() => setPage(currentPage - 1)}
                >
                  السابق
                </button>
                <span>
                  صفحة {currentPage} من {totalPages}
                </span>
                <button
                  type="button"
                  className="rounded-md border px-3 py-2 disabled:opacity-50"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage(currentPage + 1)}
                >
                  التالي
                </button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
