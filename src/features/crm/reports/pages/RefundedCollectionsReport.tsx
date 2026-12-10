import { useEffect, useState, type ReactNode } from 'react';
import { Download, ReceiptText, RefreshCw, RotateCcw, WalletCards } from 'lucide-react';
import * as XLSX from 'xlsx';
import { Button } from 'src/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from 'src/components/ui/card';
import { Input } from 'src/components/ui/input';
import { fetchRefundedCollectionsReport } from '../api/reportsService';
import { excelDate } from '../excelDate';
import './refunded-collections-report.css';

const money = (value: unknown) => `${Number(value || 0).toLocaleString('en-GB', { maximumFractionDigits: 2 })} ج.م`;
const date = (value: unknown) => {
  const isoDate = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoDate) return `${isoDate[3]}/${isoDate[2]}/${isoDate[1]}`;
  const parsed = value ? new Date(String(value)) : null;
  return parsed && !Number.isNaN(parsed.getTime())
    ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo' }).format(parsed)
    : '—';
};
const time = (value: unknown) => {
  const match = String(value || '').match(/^(\d{1,2}):(\d{2})/);
  if (!match) return '—';
  const hour = Number(match[1]);
  if (hour > 23) return '—';
  return `${String(hour % 12 || 12).padStart(2, '0')}:${match[2]} ${hour >= 12 ? 'PM' : 'AM'}`;
};
const text = (value: unknown) => value === null || value === undefined || value === '' ? '—' : String(value);
const method = (value: unknown) => String(value) === 'BANK_TRANSFER' ? 'تحويل بنكي' : 'نقدي';

const columns = [
  { header: 'تاريخ الرد', value: (row: any) => date(row.refund_date) },
  { header: 'وقت الرد', value: (row: any) => time(row.refund_time) },
  { header: 'رقم العقد', value: (row: any) => text(row.contract_id) },
  { header: 'كود العميل', value: (row: any) => text(row.customer_code) },
  { header: 'اسم العميل', value: (row: any) => text(row.customer_name_ar || row.customer_name) },
  { header: 'رقم الإيصال', value: (row: any) => text(row.receipt_number) },
  { header: 'تاريخ التحصيل', value: (row: any) => date(row.collected_at) },
  { header: 'المبلغ المرتجع', value: (row: any) => money(row.amount) },
  { header: 'طريقة الرد', value: (row: any) => method(row.refund_method) },
  { header: 'مرجع التحويل', value: (row: any) => text(row.reference_number) },
  { header: 'سبب الرد', value: (row: any) => text(row.reason) },
  { header: 'تم الرد بواسطة', value: (row: any) => text(row.refunded_by_name_ar || row.refunded_by_name) },
  { header: 'المحصّل الأصلي', value: (row: any) => text(row.collector_name_ar || row.collector_name) },
];

const defaultDateRange = () => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value || '';
  const month = `${part('year')}-${part('month')}`;
  return { startDate: `${month}-01`, endDate: `${month}-${part('day')}` };
};

export default function RefundedCollectionsReport() {
  const [filters, setFilters] = useState(defaultDateRange);
  const [data, setData] = useState<any>({ rows: [], summary: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async (requestedFilters = filters) => {
    setLoading(true);
    setError('');
    try {
      setData(await fetchRefundedCollectionsReport(requestedFilters.startDate || undefined, requestedFilters.endDate || undefined));
    } catch (requestError: any) {
      setError(requestError?.response?.data?.message || 'تعذر تحميل تقرير التحصيلات المرتجعة.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const rows = data?.rows || [];
  const summary = data?.summary || {};
  const reset = () => {
    const next = defaultDateRange();
    setFilters(next);
    void load(next);
  };
  const exportToExcel = () => {
    const worksheet = XLSX.utils.aoa_to_sheet([
      ['تقرير الايصالات المرتجعة'],
      ['من تاريخ الرد', filters.startDate ? excelDate(filters.startDate) : 'بداية البيانات'],
      ['إلى تاريخ الرد', filters.endDate ? excelDate(filters.endDate) : 'كل التواريخ'],
      [],
      columns.map((column) => column.header),
      ...rows.map((row: any) => columns.map((column, index) => index === 0 ? excelDate(row.refund_date) : index === 6 ? excelDate(row.collected_at) : column.value(row))),
    ]);
    worksheet['!cols'] = columns.map((column) => ({ wch: Math.max(column.header.length + 5, 18) }));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'تحصيلات مرتجعة');
    XLSX.writeFile(workbook, `refunded-collections-${defaultDateRange().endDate}.xlsx`);
  };

  return (
    <div dir="rtl" className="space-y-6 text-right">
      <div>
        <h1 className="text-2xl font-bold">تقرير الايصالات المرتجعة</h1>
        <p className="mt-1 text-sm text-muted-foreground">يوثق الإيصالات التي تم ردّ قيمتها بالكامل، مع طريقة وسبب وتاريخ الرد.</p>
      </div>
      <Card>
        <CardContent className="refunded-collections-filters p-4">
          <label className="grid gap-1 text-sm"><span className="font-semibold">من تاريخ الرد</span><Input dir="ltr" type="date" value={filters.startDate} onChange={(event) => setFilters({ ...filters, startDate: event.target.value })} /></label>
          <label className="grid gap-1 text-sm"><span className="font-semibold">إلى تاريخ الرد</span><Input dir="ltr" type="date" value={filters.endDate} onChange={(event) => setFilters({ ...filters, endDate: event.target.value })} /></label>
          <Button className="bg-black font-bold text-white shadow-sm hover:bg-black/85 focus-visible:ring-black dark:bg-white dark:text-black dark:hover:bg-white/85" onClick={() => void load()} disabled={loading}><RefreshCw className={`ml-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />تطبيق الفلاتر</Button>
          <Button variant="outline" className="font-bold" onClick={reset} disabled={loading}>إعادة تعيين</Button>
          <Button className="mr-auto font-bold shadow-sm" variant="success" onClick={exportToExcel} disabled={loading || !rows.length}><Download className="ml-2 h-4 w-4" />تصدير Excel</Button>
        </CardContent>
      </Card>
      <div className="grid gap-4 sm:grid-cols-3">
        <Metric label="الإيصالات المرتجعة" value={Number(summary.refund_count || 0).toLocaleString('en-US')} icon={<ReceiptText />} iconClassName="bg-lighterror text-error" />
        <Metric label="إجمالي المبالغ المرتجعة" value={money(summary.total_refunded)} icon={<WalletCards />} iconClassName="bg-lightwarning text-warning" />
        <Metric label="الردود البنكية" value={money(summary.bank_transfer_total)} helper={`${Number(summary.bank_transfer_count || 0).toLocaleString('en-US')} إيصال`} icon={<RotateCcw />} iconClassName="bg-lightinfo text-info" />
      </div>
      <Card className="overflow-hidden">
        <CardHeader><CardTitle className="font-bold">تفاصيل التحصيلات المرتجعة ({rows.length})</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto p-0">
          {error ? <p className="p-6 text-destructive">{error}</p> : loading ? <p className="p-6 text-muted-foreground">جارٍ تحميل التقرير...</p> : <table className="w-full min-w-[1900px] text-sm"><thead className="bg-muted"><tr>{columns.map((column) => <th key={column.header} className="whitespace-nowrap px-4 py-3 text-right font-bold">{column.header}</th>)}</tr></thead><tbody>{rows.length ? rows.map((row: any) => <tr key={row.refund_id} className="border-t align-top">{columns.map((column) => <td key={column.header} className="max-w-[300px] whitespace-nowrap px-4 py-3">{column.value(row)}</td>)}</tr>) : <tr><td colSpan={columns.length} className="p-8 text-center text-muted-foreground">لا توجد تحصيلات مرتجعة ضمن الفترة المحددة.</td></tr>}</tbody></table>}
        </CardContent>
      </Card>
    </div>
  );
}

function Metric({ label, value, helper, icon, iconClassName }: { label: string; value: string | number; helper?: string; icon: ReactNode; iconClassName: string }) {
  return <Card><CardContent className="flex items-start justify-between gap-3 p-5"><div><p className="text-sm font-semibold text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-bold">{value}</p>{helper ? <p className="mt-1 text-xs text-muted-foreground">{helper}</p> : null}</div><div className={`rounded-xl p-2 ${iconClassName}`}>{icon}</div></CardContent></Card>;
}
