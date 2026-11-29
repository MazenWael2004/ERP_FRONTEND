import { useEffect, useMemo, useState } from 'react';
import { Download, RefreshCw, ShieldCheck } from 'lucide-react';
import * as XLSX from 'xlsx';
import { Button } from 'src/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from 'src/components/ui/card';
import { Input } from 'src/components/ui/input';
import { fetchTicketHistoryAuditReport } from '../api/reportsService';

const actionLabels: Record<string, string> = {
  CREATED: 'إنشاء التذكرة',
  TECHNICIAN_ASSIGNED: 'تعيين الفني',
  TICKET_RESOLVED: 'حل التذكرة',
  TICKET_CLOSED: 'تأكيد وإغلاق',
  RETURNED_TO_TECH_MANAGER: 'إرجاع لمدير الدعم',
  STATUS_UPDATED: 'تحديث الحالة',
  TICKET_UPDATED: 'تعديل التذكرة',
  COMMENT: 'إضافة ملاحظة',
  ATTACHMENTS_ADDED: 'إضافة مرفقات',
};
const statusLabels: Record<string, string> = {
  OPEN: 'مفتوحة',
  ASSIGNED: 'مسندة',
  IN_PROGRESS: 'قيد التنفيذ',
  WAITING_CUSTOMER: 'بانتظار العميل',
  RESOLVED: 'تم الحل',
  CLOSED: 'مغلقة',
  CANCELLED: 'ملغاة',
};
const auditDate = (value?: string) =>
  value
    ? new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Africa/Cairo',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }).format(new Date(value))
    : '—';
const auditTime = (value?: string) =>
  value
    ? new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Africa/Cairo',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      }).format(new Date(value))
    : '—';
const name = (row: any, prefix = 'actor') =>
  row[`${prefix}_name_ar`] || row[`${prefix}_name_en`] || row[`${prefix}_username`] || '—';

export default function TicketHistoryAuditReport() {
  const pageSize = 10;
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    ticketNumber: '',
    actorId: '',
    actionCode: '',
    status: '',
  });
  const [data, setData] = useState<any>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = async (requestedPage = 1) => {
    setLoading(true);
    setError('');
    try {
      const result = await fetchTicketHistoryAuditReport({ ...filters, page: requestedPage, pageSize });
      setData(result);
      setPage(result?.pagination?.page || requestedPage);
    } catch (e: any) {
      setError(e?.response?.data?.message || 'تعذر تحميل تقرير تدقيق التذاكر.');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void load();
  }, []);
  const rows = data?.rows || [];
  const pagination = data?.pagination || { page, pageSize, totalCount: 0, totalPages: 0 };
  const firstVisibleRow = pagination.totalCount ? (pagination.page - 1) * pagination.pageSize + 1 : 0;
  const lastVisibleRow = Math.min(pagination.page * pagination.pageSize, pagination.totalCount);
  const exportRows = useMemo(
    () =>
      rows.map((row: any) => [
        auditDate(row.created_at),
        auditTime(row.created_at),
        row.ticket_number,
        row.customer_name_ar || row.customer_name_en || '',
        actionLabels[row.action_code] || row.action_code,
        name(row),
        statusLabels[row.old_status] || row.old_status || '',
        statusLabels[row.new_status] || row.new_status || '',
        name(row, 'old_assignee'),
        name(row, 'new_assignee'),
        row.notes || '',
      ]),
    [rows],
  );
  const exportExcel = () => {
    const headers = [
      'تاريخ العملية',
      'وقت العملية',
      'رقم التذكرة',
      'اسم العميل',
      'الإجراء',
      'المنفذ',
      'الحالة قبل',
      'الحالة بعد',
      'التعيين قبل',
      'التعيين بعد',
      'الملاحظات',
    ];
    const sheet = XLSX.utils.aoa_to_sheet([
      ['تقرير تدقيق سجل التذاكر'],
      [],
      headers,
      ...exportRows,
    ]);
    sheet['!cols'] = headers.map((header) => ({ wch: Math.max(header.length + 5, 18) }));
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, 'تدقيق التذاكر');
    XLSX.writeFile(book, `ticket-history-audit-${new Date().toISOString().slice(0, 10)}.xlsx`);
  };
  return (
    <div dir="rtl" className="space-y-6 text-right">
      <div>
        <h1 className="text-2xl font-bold">تقرير تدقيق سجل التذاكر</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          سجل كامل لكل إجراء وحالة وتعيين تم على التذاكر.
        </p>
      </div>
      <Card>
        <CardContent className="grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-6">
          <label className="grid gap-1 text-sm">
            <span>من تاريخ</span>
            <Input
              dir="ltr"
              type="date"
              value={filters.startDate}
              onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span>إلى تاريخ</span>
            <Input
              dir="ltr"
              type="date"
              value={filters.endDate}
              onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span>رقم التذكرة</span>
            <Input
              dir="ltr"
              value={filters.ticketNumber}
              onChange={(e) => setFilters({ ...filters, ticketNumber: e.target.value })}
              placeholder="TKT-..."
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span>المنفذ</span>
            <select
              className="h-10 rounded-md border bg-background px-3"
              value={filters.actorId}
              onChange={(e) => setFilters({ ...filters, actorId: e.target.value })}
            >
              <option value="">كل المستخدمين</option>
              {(data?.actors || []).map((actor: any) => (
                <option key={actor.id} value={actor.id}>
                  {actor.name_ar || actor.name_en || actor.username}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            <span>الإجراء</span>
            <select
              className="h-10 rounded-md border bg-background px-3"
              value={filters.actionCode}
              onChange={(e) => setFilters({ ...filters, actionCode: e.target.value })}
            >
              <option value="">كل الإجراءات</option>
              {(data?.actionCodes || []).map((code: string) => (
                <option key={code} value={code}>
                  {actionLabels[code] || code}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-end gap-2">
            <Button className="flex-1" onClick={() => void load(1)} disabled={loading}>
              <RefreshCw className={`ml-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              تحديث
            </Button>
            <Button variant="outline" onClick={exportExcel} disabled={!rows.length || loading} className="bg-emerald-600 font-bold text-white hover:bg-emerald-700">
              <Download className="h-4 w-4" />
                تصدير Excel
            </Button>
          </div>
        </CardContent>
      </Card>
      {!loading && pagination.totalCount > 0 && (
        <div className="flex flex-col gap-3 rounded-lg border bg-card px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
          <span className="text-muted-foreground">
            عرض {firstVisibleRow.toLocaleString('ar-EG')}–{lastVisibleRow.toLocaleString('ar-EG')} من {pagination.totalCount.toLocaleString('ar-EG')} إجراء
          </span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => void load(pagination.page - 1)} disabled={pagination.page <= 1}>السابق</Button>
            <span className="min-w-28 text-center text-xs text-muted-foreground">صفحة {pagination.page.toLocaleString('ar-EG')} من {pagination.totalPages.toLocaleString('ar-EG')}</span>
            <Button variant="outline" size="sm" onClick={() => void load(pagination.page + 1)} disabled={pagination.page >= pagination.totalPages}>التالي</Button>
          </div>
        </div>
      )}
      {/* <div className="grid gap-4 md:grid-cols-3">
        <Metric label="إجمالي الإجراءات" value={data?.summary?.action_count} />
        <Metric label="التذاكر المتأثرة" value={data?.summary?.ticket_count} />
        <Metric label="المستخدمون المنفذون" value={data?.summary?.actor_count} />
      </div> */}
      <Card className="overflow-hidden">
        <CardHeader>
          <CardTitle>تفاصيل التدقيق</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          {error ? (
            <p className="p-6 text-destructive">{error}</p>
          ) : loading ? (
            <p className="p-6 text-muted-foreground">جارٍ تحميل التقرير...</p>
          ) : (
            <table className="w-full min-w-[1900px] text-sm">
              <thead className="bg-muted">
                <tr>
                  {[
                    'تاريخ العملية',
                    'وقت العملية',
                    'رقم التذكرة',
                    'اسم العميل',
                    'الإجراء',
                    'المنفذ',
                    'الحالة قبل',
                    'الحالة بعد',
                    'التعيين قبل',
                    'التعيين بعد',
                    'الملاحظات',
                  ].map((h) => (
                    <th key={h} className="px-4 py-3 text-right">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.length ? (
                  rows.map((row: any) => (
                    <tr key={row.id} className="border-t align-top">
                      <td dir="ltr" className="whitespace-nowrap px-4 py-3">
                        {auditDate(row.created_at)}
                      </td>
                      <td dir="ltr" className="whitespace-nowrap px-4 py-3">
                        {auditTime(row.created_at)}
                      </td>
                      <td dir="ltr" className="whitespace-nowrap px-4 py-3 font-medium">
                        {row.ticket_number}
                      </td>
                      <td className="px-4 py-3">
                        {row.customer_name_ar || row.customer_name_en || '—'}
                      </td>
                      <td className="px-4 py-3">
                        {actionLabels[row.action_code] || row.action_code}
                      </td>
                      <td className="px-4 py-3">{name(row)}</td>
                      <td className="px-4 py-3">
                        {statusLabels[row.old_status] || row.old_status || '—'}
                      </td>
                      <td className="px-4 py-3">
                        {statusLabels[row.new_status] || row.new_status || '—'}
                      </td>
                      <td className="px-4 py-3">{name(row, 'old_assignee')}</td>
                      <td className="px-4 py-3">{name(row, 'new_assignee')}</td>
                      <td className="max-w-md whitespace-normal px-4 py-3 text-muted-foreground">
                        {row.notes || '—'}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={11} className="p-8 text-center text-muted-foreground">
                      لا توجد نتائج.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
function Metric({ label, value }: { label: string; value?: number }) {
  return (
    <Card>
      <CardContent className="flex items-center justify-between p-5">
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-2 text-2xl font-bold">{Number(value || 0).toLocaleString('ar-EG')}</p>
        </div>
        <ShieldCheck className="h-6 w-6 text-primary" />
      </CardContent>
    </Card>
  );
}
