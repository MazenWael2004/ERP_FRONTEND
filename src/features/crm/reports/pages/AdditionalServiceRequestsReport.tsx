import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronsUpDown, Download, RefreshCw } from 'lucide-react';
import * as XLSX from 'xlsx';
import { api } from 'src/shared/api/axios';
import { Button } from 'src/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from 'src/components/ui/card';
import { Input } from 'src/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from 'src/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from 'src/components/ui/command';
import './additional-service-requests-report.css';

const text = (value: unknown) =>
  value === null || value === undefined || value === '' ? '—' : String(value);
const money = (value: unknown) =>
  value == null
    ? '—'
    : `${Number(value).toLocaleString('en-GB', { maximumFractionDigits: 2 })} ج.م`;
// SQL workflow timestamps are stored as Cairo wall-clock values.
const timestampParts = (value: unknown) =>
  String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
const date = (value: unknown) => {
  const parts = timestampParts(value);
  return parts ? `${parts[3]}/${parts[2]}/${parts[1]}` : '—';
};
const time = (value: unknown) => {
  const parts = timestampParts(value);
  if (!parts || Number(parts[4]) > 23 || Number(parts[5]) > 59) return '—';
  const hour = Number(parts[4]);
  return `${String(hour % 12 || 12).padStart(2, '0')}:${parts[5]} ${hour >= 12 ? 'PM' : 'AM'}`;
};
const currentMonthRange = () => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find(part => part.type === type)?.value || '';
  const today = `${get('year')}-${get('month')}-${get('day')}`;
  return { start: `${get('year')}-${get('month')}-01`, end: today };
};
const requestRejectionReason = (value: unknown) => {
  const reason = String(value || '');
  return reason.startsWith('تم رفض الطلب تلقائيًا بسبب رفض العقد:')
    ? 'تم رفض الطلب تلقائيًا بسبب رفض العقد.'
    : text(value);
};
const status: Record<string, string> = {
  PENDING: 'بانتظار الموافقة',
  APPROVED: 'مقبول',
  REJECTED: 'مرفوض',
};
const statusClass: Record<string, string> = {
  PENDING: 'bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300',
  APPROVED: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-300',
  REJECTED: 'bg-red-100 text-red-900 dark:bg-red-500/20 dark:text-red-300',
};
function SearchableFilter({ value, onChange, options, label }: {
  value: string; onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>; label: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find(option => option.value === value);
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild><Button type="button" variant="outline" role="combobox" aria-label={label} aria-expanded={open} className="h-10 min-w-40 justify-between bg-background font-normal">{selected?.label || label}<ChevronsUpDown className="mr-2 h-4 w-4 text-muted-foreground" /></Button></PopoverTrigger>
    <PopoverContent dir="rtl" align="start" className="additional-requests-picker w-[--radix-popover-trigger-width] p-0"><Command><CommandInput placeholder="ابحث في الخيارات..." /><CommandList><CommandEmpty>لا توجد نتائج مطابقة</CommandEmpty><CommandGroup>{options.map(option => <CommandItem key={option.value || '__all'} value={`${option.label} ${option.value}`} onSelect={() => { onChange(option.value); setOpen(false); }}><Check className={`ml-2 h-4 w-4 ${value === option.value ? 'opacity-100' : 'opacity-0'}`} />{option.label}</CommandItem>)}</CommandGroup></CommandList></Command></PopoverContent>
  </Popover>;
}
const columns = [
  { title: 'رقم الطلب', value: (r: any) => text(r.id) },
  { title: 'تاريخ الطلب', value: (r: any) => date(r.requested_at) },
  { title: 'وقت الطلب', value: (r: any) => time(r.requested_at) },
  { title: 'ملاحظات الطلب', value: (r: any) => text(r.notes) },
  { title: 'اسم العميل', value: (r: any) => text(r.customer_name_ar || r.customer_name_en) },
  { title: 'كود العميل', value: (r: any) => text(r.customer_code) },
  { title: 'الفرع', value: (r: any) => text(r.zone_name_ar || r.zone_name_en) },
  { title: 'مقدم الطلب', value: (r: any) => text(r.requester_name_ar || r.requester_name_en) },
  { title: 'سبب رفض الطلب', value: (r: any) => requestRejectionReason(r.rejection_reason) },
  { title: 'الخدمة أو الجهاز', value: (r: any) => text(r.item?.name_ar || r.item?.name_en) },
  { title: 'نوع البند', value: (r: any) => r.item?.service_type === 'HARDWARE' ? 'جهاز' : r.item?.service_type === 'ADDITIONAL_SERVICE' ? 'خدمة إضافية' : text(r.item?.service_type) },
  { title: 'الكمية', value: (r: any) => text(r.item?.quantity) },
  { title: 'سعر الوحدة', value: (r: any) => money(r.item?.unit_price) },
  { title: 'إجمالي البند', value: (r: any) => money(r.item?.total_amount) },
  { title: 'قيمة الطلب', value: (r: any) => money(r.requested_amount) },
  { title: 'رقم الفاتورة', value: (r: any) => text(r.invoice_number) },
  { title: 'المبلغ المحصل', value: (r: any) => money(r.paid_amount) },
  { title: 'المبلغ المتبقي', value: (r: any) => money(r.outstanding_amount) },
  { title: 'الاشتراك الحالي', value: (r: any) => money(r.current_subscription_amount) },
  { title: 'الزيادة الشهرية', value: (r: any) => money(r.new_subscription_amount) },
  { title: 'حالة الطلب', value: (r: any) => status[r.workflow_status] || text(r.workflow_status) },
];

export default function AdditionalServiceRequestsReport() {
  const [rows, setRows] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [requestSearch, setRequestSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [branch, setBranch] = useState('');
  const [itemFilter, setItemFilter] = useState('');
  const [startDate, setStartDate] = useState(() => currentMonthRange().start);
  const [endDate, setEndDate] = useState(() => currentMonthRange().end);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = async () => {
    setLoading(true);
    setError('');
    try {
      setRows((await api.get('/reports/additional-service-requests')).data.data || []);
    } catch {
      setError('تعذر تحميل تقرير طلب الخدمات الإضافية.');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void load();
  }, []);
  const branches = useMemo(
    () =>
      Array.from(new Set(rows.map((r) => r.zone_name_ar || r.zone_name_en).filter(Boolean))).sort(),
    [rows],
  );
  const items = useMemo(
    () => Array.from(new Set<string>(rows.flatMap((row) =>
      (row.items || []).map((item: any) => item.name_ar || item.name_en).filter(Boolean),
    ))).sort((a, b) => a.localeCompare(b, 'ar')),
    [rows],
  );
  const filteredRows = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return rows.filter((r) => {
      const requestDate = String(r.requested_at || '').slice(0, 10);
      const matchesSearch =
        !query ||
        [r.customer_code, r.customer_name_ar, r.customer_name_en].some((value) =>
          String(value ?? '')
            .toLocaleLowerCase()
            .includes(query),
        );
      return (
        matchesSearch &&
        (!requestSearch.trim() || String(r.id ?? '').includes(requestSearch.trim())) &&
        (!statusFilter || r.workflow_status === statusFilter) &&
        (!branch || (r.zone_name_ar || r.zone_name_en) === branch) &&
        (!startDate || requestDate >= startDate) &&
        (!endDate || requestDate <= endDate)
      );
    });
  }, [rows, search, requestSearch, statusFilter, branch, startDate, endDate]);
  const itemRows = useMemo(() => filteredRows.flatMap((row) =>
    row.items?.length ? row.items.map((item: any) => ({ ...row, item })) : [{ ...row, item: null }],
  ).filter((row) => !itemFilter || (row.item?.name_ar || row.item?.name_en) === itemFilter), [filteredRows, itemFilter]);
  const totalPages = Math.max(1, Math.ceil(itemRows.length / 10));
  const currentPage = Math.min(page, totalPages);
  const pageRows = itemRows.slice((currentPage - 1) * 10, currentPage * 10);
  useEffect(() => { setPage(1); }, [search, requestSearch, statusFilter, branch, itemFilter, startDate, endDate]);
  const resetFilters = () => {
    setSearch('');
    setRequestSearch('');
    setStatusFilter('');
    setBranch('');
    setItemFilter('');
    const range = currentMonthRange();
    setStartDate(range.start);
    setEndDate(range.end);
  };
  const exportExcel = () => {
    const summary = XLSX.utils.aoa_to_sheet([
      columns.map((column) => column.title),
      ...itemRows.map((row) =>
        columns.map((column) =>
          column.title === 'حالة الطلب'
            ? status[row.workflow_status] || text(row.workflow_status)
            : column.value(row),
        ),
      ),
    ]);
    summary['!cols'] = columns.map(() => ({ wch: 22 }));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, summary, 'الطلبات');
    XLSX.writeFile(workbook, 'additional-service-requests.xlsx');
  };
  return (
    <div dir="rtl" className="additional-requests-report space-y-6 text-right">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">تقرير طلب الخدمات الإضافية</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            صف لكل بند؛ تتكرر قيم الطلب والفاتورة والتحصيل لكل بند تابع للطلب نفسه.
          </p>
        </div>
        <Button variant="outline" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`ml-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          تحديث
        </Button>
      </div>
      <Card>
        <CardContent className="additional-requests-filters p-4">
          <label className="grid gap-1 text-sm font-semibold">
            بحث
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="كود العميل أو اسم العميل"
            />
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            رقم الطلب
            <Input value={requestSearch} onChange={(e) => setRequestSearch(e.target.value)} placeholder="ابحث برقم الطلب" inputMode="numeric" />
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            حالة الطلب
            <SearchableFilter label="حالة الطلب" value={statusFilter} onChange={setStatusFilter} options={[{ value: '', label: 'كل الحالات' }, ...Object.entries(status).map(([value, label]) => ({ value, label }))]} />
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            الفرع
            <SearchableFilter label="الفرع" value={branch} onChange={setBranch} options={[{ value: '', label: 'كل الفروع' }, ...branches.map(name => ({ value: name, label: name }))]} />
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            الخدمة أو الجهاز
            <SearchableFilter label="الخدمة أو الجهاز" value={itemFilter} onChange={setItemFilter} options={[{ value: '', label: 'كل الخدمات والأجهزة' }, ...items.map(name => ({ value: name, label: name }))]} />
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            من تاريخ الطلب
            <Input
              type="date"
              dir="ltr"
              value={startDate}
              max={endDate || undefined}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            إلى تاريخ الطلب
            <Input
              type="date"
              dir="ltr"
              value={endDate}
              min={startDate || undefined}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </label>
         <Button
  variant="outline"
  onClick={resetFilters}
  className="bg-red-600 font-bold text-white hover:bg-red-700 hover:text-white"
>
  إعادة تعيين
</Button>
          <Button
            variant="success"
            onClick={exportExcel}
            disabled={loading || !!error || !itemRows.length}
            className="bg-emerald-600 font-bold text-white hover:bg-emerald-700"
          >
            <Download className="ml-2 h-4 w-4"  />
            تصدير Excel
          </Button>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          {/* <CardTitle>الطلبات ({filteredRows.length})</CardTitle> */}
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          {error ? (
            <p className="p-6 text-destructive">{error}</p>
          ) : loading ? (
            <p className="p-6">جارٍ تحميل التقرير...</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-muted text-black dark:text-white">
                <tr>
                  {columns.map((c) => (
                    <th key={c.title} className="whitespace-nowrap px-4 py-3 text-right font-bold">
                      {c.title}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pageRows.length ? (
                  pageRows.map((row) => (
                      <tr key={`${row.id}-${row.item?.id ?? 'no-item'}`} className="border-t align-top">
                        {columns.map((c) => (
                          <td key={c.title} className="max-w-[260px] whitespace-nowrap px-4 py-3">
                            {c.title === 'حالة الطلب' ? (
                              <span
                                className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${statusClass[row.workflow_status] || 'bg-slate-100 text-slate-800 dark:bg-slate-700 dark:text-white'}`}
                              >
                                {c.value(row)}
                              </span>
                            ) : (
                              c.value(row)
                            )}
                          </td>
                        ))}
                      </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={columns.length} className="p-8 text-center">
                      لا توجد طلبات.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </CardContent>
        {itemRows.length > 0 && <div className="flex flex-wrap items-center justify-between gap-3 border-t p-4 text-sm">
          <span>عرض {(currentPage - 1) * 10 + 1}–{Math.min(currentPage * 10, itemRows.length)} من {itemRows.length} بند</span>
          <div className="flex items-center gap-2"><Button variant="outline" size="sm" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>السابق</Button><span>صفحة {currentPage} من {totalPages}</span><Button variant="outline" size="sm" disabled={currentPage >= totalPages} onClick={() => setPage(currentPage + 1)}>التالي</Button></div>
        </div>}
      </Card>
    </div>
  );
}
