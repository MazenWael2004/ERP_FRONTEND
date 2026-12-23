import { useCallback, useEffect, useState } from 'react';
import { api } from 'src/shared/api/axios';
import { Button } from 'src/components/ui/button';
import { Card, CardContent } from 'src/components/ui/card';
import { Input } from 'src/components/ui/input';
import './contract-change-history.css';

type Change = { section?: string; field?: string; label?: string; before?: string; after?: string };
type Row = {
  id: number;
  change_index: number | null;
  contract_id: number;
  customer_code: string;
  customer_name: string | null;
  action_code: string;
  description: string | null;
  actor_name: string | null;
  created_at: string;
  changes: Change[];
};
const labels: Record<string, string> = {
  WORKFLOW_CUSTOMER_EDITED: 'تعديل بيانات العميل',
  PENDING_CONTRACT_BILLING_EDITED: 'تعديل بيانات العقد',
};
// SQL Server datetime2 values are stored as Cairo wall-clock time.
const formatDate = (value: string) =>
  /^\d{4}-\d{2}-\d{2}/.test(value || '') ? value.slice(0, 10).split('-').reverse().join('/') : '—';
const formatTime = (value: string) => {
  const match = /^\d{4}-\d{2}-\d{2}[T ](\d{2}):(\d{2})/.exec(value || '');
  if (!match) return '—';
  const hour = Number(match[1]);
  if (hour > 23 || Number(match[2]) > 59) return '—';
  return `${String(hour % 12 || 12).padStart(2, '0')}:${match[2]} ${hour < 12 ? 'AM' : 'PM'}`;
};

export default function ContractChangeHistoryReport() {
  const [contractId, setContractId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [filters, setFilters] = useState({ contractId: '', startDate: '', endDate: '' });
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(
    async (signal: AbortSignal) => {
      setLoading(true);
      setError('');
      try {
        const response = await api.get('/reports/contract-change-history', {
          params: { ...filters, page, actionCode: 'WORKFLOW_CUSTOMER_EDITED' },
          signal,
        });
        if (!Array.isArray(response.data?.data?.rows)) throw new Error('Invalid response');
        setRows(response.data.data.rows);
        setTotal(Number(response.data.data.total) || 0);
      } catch (err: any) {
        if (!signal.aborted) {
          setRows([]);
          setTotal(0);
          setError(
            err?.response?.status === 403
              ? 'ليس لديك صلاحية عرض سجل الإجراءات.'
              : 'تعذر تحميل سجل تعديلات العقود.',
          );
        }
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    },
    [filters, page],
  );
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);
  const pages = Math.max(1, Math.ceil(total / 10));
  return (
    <main dir="rtl" className="contract-change-history space-y-5 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-bold">سجل تعديلات بيانات العميل بالعقد</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          يعرض التعديلات المسجلة على بيانات العميل والعنوان وجهة الاتصال. لا يمكن استعادة قيم لم تُسجل سابقًا.
        </p>
      </div>
      <Card>
        <CardContent className="space-y-4 p-4">
          <form
            className="grid gap-3 md:grid-cols-4"
            onSubmit={(event) => {
              event.preventDefault();
              setPage(1);
              setFilters({ contractId, startDate, endDate });
            }}
          >
            <label className="grid gap-1 text-sm">
              كود العميل
              <Input
                type="number"
                min="1"
                value={contractId}
                onChange={(e) => setContractId(e.target.value)}
              />
            </label>
            <label className="grid gap-1 text-sm">
              من تاريخ
              <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </label>
            <label className="grid gap-1 text-sm">
              إلى تاريخ
              <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </label>
            <div className="flex items-end">
              <Button type="submit" disabled={loading}>
                بحث
              </Button>
            </div>
          </form>
          {error && (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          )}
          <p className="text-sm text-muted-foreground">عدد التغييرات: {total}</p>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[1400px] text-right text-sm">
              <thead className="bg-muted/50">
                <tr>
                  {[
                    'تاريخ العملية',
                    'وقت العملية',
                    'كود العميل',
                    'اسم العميل',
                    'الإجراء',
                    'نفذ بواسطة',
                    'الحقل',
                    'القيمة السابقة',
                    'القيمة الجديدة',
                  ].map((header) => (
                    <th key={header} scope="col" className="whitespace-nowrap p-3">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading || !rows.length ? (
                  <tr>
                    <td colSpan={9} className="p-8 text-center text-muted-foreground">
                      {loading ? 'جارٍ التحميل...' : error || 'لا توجد سجلات مطابقة.'}
                    </td>
                  </tr>
                ) : (
                  rows.flatMap((row) => {
                    const changes: (Change | null)[] = row.changes.length ? row.changes : [null];
                    return changes.map((change, index) => (
                      <tr key={`${row.id}-${row.change_index ?? 'event'}-${index}`} className="border-t align-top">
                        <td className="whitespace-nowrap p-3" dir="ltr">{formatDate(row.created_at)}</td>
                        <td className="whitespace-nowrap p-3" dir="ltr">{formatTime(row.created_at)}</td>
                        <td className="p-3">{row.customer_code || '—'}</td>
                        <td className="p-3">{row.customer_name || '—'}</td>
                        <td className="p-3">{labels[row.action_code] || row.action_code}</td>
                        <td className="p-3">{row.actor_name || 'النظام'}</td>
                        <td className="p-3">
                          {({ programId: 'اسم البرنامج', contractTypeId: 'نوع التعاقد', mainSubscriptionServiceId: 'نوع الاشتراك' } as Record<string, string>)[change?.field || ''] || change?.label || change?.field || 'لم تُسجل تفاصيل الحقول'}
                        </td>
                        <td className="max-w-xs break-words p-3">
                          {change ? (change.before ?? '—') : 'غير مسجل'}
                        </td>
                        <td className="max-w-xs break-words p-3">
                          {change ? (change.after ?? '—') : 'غير مسجل'}
                        </td>
                      </tr>
                    ));
                  })
                )}
              </tbody>
            </table>
          </div>
          <div className="flex justify-center gap-3">
            <Button
              variant="outline"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => p - 1)}
            >
              السابق
            </Button>
            <span>
              {page} / {pages}
            </span>
            <Button
              variant="outline"
              disabled={page >= pages || loading}
              onClick={() => setPage((p) => p + 1)}
            >
              التالي
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
