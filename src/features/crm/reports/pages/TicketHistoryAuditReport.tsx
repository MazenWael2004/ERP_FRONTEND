import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronsUpDown, Download, RefreshCw, ShieldCheck } from 'lucide-react';
import * as XLSX from 'xlsx';
import { Button } from 'src/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from 'src/components/ui/card';
import { Input } from 'src/components/ui/input';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from 'src/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from 'src/components/ui/popover';
import { fetchTicketHistoryAuditReport } from '../api/reportsService';
import './ticket-history-audit-report.css';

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
// Ticket history timestamps use the SQL server's local wall clock.
const auditParts = (value?: string) =>
  String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
const auditDate = (value?: string) => {
  const parts = auditParts(value);
  return parts ? `${parts[3]}/${parts[2]}/${parts[1]}` : '—';
};
const auditTime = (value?: string) => {
  const parts = auditParts(value);
  if (!parts || Number(parts[4]) > 23 || Number(parts[5]) > 59) return '—';
  const hour = Number(parts[4]);
  return `${String(hour % 12 || 12).padStart(2, '0')}:${parts[5]} ${hour >= 12 ? 'PM' : 'AM'}`;
};
const name = (row: any, prefix = 'actor') =>
  row[`${prefix}_name_ar`] || row[`${prefix}_name_en`] || row[`${prefix}_username`] || '—';

const defaultDates = () => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const part = (type: string) => parts.find((item) => item.type === type)?.value || '';
  const month = `${part('year')}-${part('month')}`;
  return { startDate: `${month}-01`, endDate: `${month}-${part('day')}` };
};

function SearchableFilter({ value, options, placeholder, label, onChange }: { value: string; options: Array<{ value: string; label: string }>; placeholder: string; label: string; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild><Button type="button" variant="outline" role="combobox" aria-label={label} aria-expanded={open} className="w-full justify-between font-normal"><span className="truncate">{selected?.label || placeholder}</span><ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" /></Button></PopoverTrigger>
      <PopoverContent className="ticket-audit-picker w-[var(--radix-popover-trigger-width)] p-0" dir="rtl" align="start">
        <Command><CommandInput placeholder={`ابحث في ${label}...`} /><CommandList><CommandEmpty>لا توجد نتائج.</CommandEmpty><CommandGroup>
          {[{ value: '', label: placeholder }, ...options].map((option) => <CommandItem key={option.value || 'all'} value={`${option.label} ${option.value}`} onSelect={() => { onChange(option.value); setOpen(false); }}><Check className={`ml-2 h-4 w-4 ${value === option.value ? 'opacity-100' : 'opacity-0'}`} />{option.label}</CommandItem>)}
        </CommandGroup></CommandList></Command>
      </PopoverContent>
    </Popover>
  );
}

export default function TicketHistoryAuditReport() {
  const pageSize = 10;
  const [filters, setFilters] = useState({
    ...defaultDates(),
    ticketNumber: '',
    actorId: '',
    actionCode: '',
    status: '',
  });
  const [data, setData] = useState<any>(null);
  const [actors, setActors] = useState<Array<{ value: string; label: string }>>([]);
  const [actionCodes, setActionCodes] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = async (requestedPage = 1) => {
    setLoading(true);
    setError('');
    try {
      const result = await fetchTicketHistoryAuditReport({ ...filters, page: requestedPage, pageSize });
      setData(result);
      setActors((previous) => {
        const options = new Map(previous.map((option) => [option.value, option]));
        (result?.actors || []).forEach((actor: any) => options.set(String(actor.id), { value: String(actor.id), label: actor.name_ar || actor.name_en || actor.username }));
        return Array.from(options.values());
      });
      setActionCodes((previous) => Array.from(new Set([...previous, ...((result?.actionCodes || []) as string[])])));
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
    <div dir="rtl" className="ticket-audit-report space-y-6 text-right">
      <div>
        <h1 className="text-2xl font-bold">تقرير تدقيق سجل التذاكر</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          سجل كامل لكل إجراء وحالة وتعيين تم على التذاكر.
        </p>
      </div>
      <Card>
        <CardContent className="ticket-audit-filters p-4">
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
          <div className="grid gap-1 text-sm">
            <span>المنفذ</span>
            <SearchableFilter label="المنفذ" placeholder="كل المستخدمين" value={filters.actorId} onChange={(actorId) => setFilters({ ...filters, actorId })} options={actors} />
          </div>
          <div className="grid gap-1 text-sm">
            <span>الإجراء</span>
            <SearchableFilter label="الإجراء" placeholder="كل الإجراءات" value={filters.actionCode} onChange={(actionCode) => setFilters({ ...filters, actionCode })} options={actionCodes.map((code) => ({ value: code, label: actionLabels[code] || code }))} />
          </div>
          <div className="ticket-audit-actions">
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
