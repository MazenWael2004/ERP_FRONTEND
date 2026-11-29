import { useEffect, useState } from 'react';
import * as XLSX from 'xlsx';
import { Download, MapPinned, RefreshCw } from 'lucide-react';
import { Button } from 'src/components/ui/button';
import { Card, CardContent } from 'src/components/ui/card';
import { Input } from 'src/components/ui/input';
import { fetchFieldVisitsReport } from '../api/reportsService';
import { excelDate } from '../excelDate';
const labels: Record<string, string> = {
  INSTALLATION: 'تركيب',
  COLLECTION: 'تحصيل',
  SUPPORT: 'دعم',
  MAINTENANCE: 'صيانة',
  SALES: 'مبيعات',
  TRAINING: 'تدريب',
  OTHER: 'أخرى',
  SCHEDULED: 'مجدولة',
  ACTIVE: 'قيد الزيارة',
  ARRIVED: 'تم الوصول',
  COMPLETED: 'مكتملة',
  MISSED: 'لم تتم',
};
const date = (v: any) =>
  v ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo' }).format(new Date(v)) : '—';
const time = (v: any) => {
  const m = String(v || '').match(/^(\d{1,2}):(\d{2})/);
  if (!m) return '—';
  const h = Number(m[1]);
  return `${String(h % 12 || 12).padStart(2, '0')}:${m[2]} ${h >= 12 ? 'PM' : 'AM'}`;
};
const columns = [
  ['رقم الزيارة', 'visit_id'],
  ['نوع الزيارة', 'visit_type'],
  ['الحالة', 'status'],
  ['رقم العقد', 'contract_id'],
  ['اسم العميل', 'customer_name_ar'],
  ['الموظف المكلف', 'assigned_name_ar'],
  ['تاريخ الزيارة المحدد', 'scheduled_at'],
  ['تاريخ الزيارة الفعلية', 'started_at'],
  ['وقت بدء الزيارة', 'started_time'],
  ['الوصول', 'arrived_at'],
  ['وقت الوصول', 'arrived_time'],
  ['الإنهاء', 'completed_at'],
  ['وقت إنهاء الزيارة', 'completed_time'],
  ['الغرض', 'purpose'],
  ['نتيجة الزيارة', 'outcome_notes'],
];
const value = (r: any, k: string) => {
  if (['visit_type', 'status'].includes(k)) return labels[r[k]] || r[k] || '—';
  if (['scheduled_at', 'started_at', 'arrived_at', 'completed_at'].includes(k)) return date(r[k]);
  if (['started_time', 'arrived_time', 'completed_time'].includes(k)) return time(r[k]);
  if (k === 'destination')
    return r.destination_latitude == null
      ? '—'
      : `${r.destination_latitude}, ${r.destination_longitude}`;
  if (k === 'start')
    return r.start_latitude == null ? '—' : `${r.start_latitude}, ${r.start_longitude}`;
  if (k === 'arrival')
    return r.arrival_latitude == null ? '—' : `${r.arrival_latitude}, ${r.arrival_longitude}`;
  if (k === 'completion')
    return r.completion_latitude == null
      ? '—'
      : `${r.completion_latitude}, ${r.completion_longitude}`;
  return r[k] ?? '—';
};
export default function FieldVisitsReport() {
  const today = new Date().toISOString().slice(0, 10);
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: today,
    visitType: '',
    status: '',
    assignedUserId: '',
    contractId: '',
  });
  const [data, setData] = useState<any>({ rows: [], summary: {} });
  const [loading, setLoading] = useState(true);
  const load = async () => {
    try {
      setLoading(true);
      setData(await fetchFieldVisitsReport(filters));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void load();
  }, []);
  const rows = data.rows || [];
  const exportFile = () => {
    const ws = XLSX.utils.aoa_to_sheet([
      ['تقرير الزيارات الميدانية'],
      ['من تاريخ', excelDate(filters.startDate) || 'بداية البيانات'],
      ['إلى تاريخ', excelDate(filters.endDate) || 'كل التواريخ'],
      [],
      columns.map((c) => c[0]),
      ...rows.map((r: any) => columns.map((c) => value(r, c[1]))),
    ]);
    ws['!cols'] = columns.map(() => ({ wch: 22 }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'الزيارات');
    XLSX.writeFile(wb, `field-visits-${today}.xlsx`);
  };
  return (
    <div dir="rtl" className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">تقرير الزيارات الميدانية</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          سجل تفصيلي للمواعيد والموقع والموظف ونقاط البدء والوصول والإنهاء.
        </p>
      </div>
      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 p-4">
          <label className="grid gap-1 text-sm">
            من تاريخ
            <Input
              dir="ltr"
              type="date"
              value={filters.startDate}
              onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
            />
          </label>
          <label className="grid gap-1 text-sm">
            إلى تاريخ
            <Input
              dir="ltr"
              type="date"
              value={filters.endDate}
              onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
            />
          </label>
          <label className="grid gap-1 text-sm">
            نوع الزيارة
            <select
              className="h-9 rounded-md border bg-background px-3"
              value={filters.visitType}
              onChange={(e) => setFilters({ ...filters, visitType: e.target.value })}
            >
              <option value="">الكل</option>
              {Object.entries(labels)
                .filter(([k]) =>
                  [
                    'INSTALLATION',
                    'COLLECTION',
                    'SUPPORT',
                    'MAINTENANCE',
                    'SALES',
                    'TRAINING',
                    'OTHER',
                  ].includes(k),
                )
                .map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            الحالة
            <select
              className="h-9 rounded-md border bg-background px-3"
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            >
              <option value="">الكل</option>
              {['SCHEDULED', 'ACTIVE', 'ARRIVED', 'COMPLETED', 'MISSED'].map((k) => (
                <option key={k} value={k}>
                  {labels[k]}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            رقم العقد
            <Input
              value={filters.contractId}
              onChange={(e) => setFilters({ ...filters, contractId: e.target.value })}
            />
          </label>
          <Button disabled={loading} onClick={() => void load()}>
            <RefreshCw className={`ml-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            تحديث
          </Button>
          <Button
            className="mr-auto"
            variant="outline"
            disabled={!rows.length}
            onClick={exportFile}
          >
            <Download className="ml-2 h-4 w-4" />
            Excel
          </Button>
        </CardContent>
      </Card>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {[
          ['إجمالي الزيارات', 'visit_count'],
          ['مكتملة', 'completed_count'],
          ['تم الوصول', 'arrived_count'],
          ['نشطة', 'active_count'],
          ['مجدولة', 'scheduled_count'],
        ].map(([l, k]) => (
          <Card key={k}>
            <CardContent className="p-4">
              <p className="text-sm text-muted-foreground">{l}</p>
              <p className="mt-1 text-2xl font-bold">{data.summary?.[k] || 0}</p>
            </CardContent>
          </Card>
        ))}
      </div>
      <Card className="overflow-hidden">
        <CardContent className="overflow-x-auto p-0">
          <table className="min-w-[2600px] text-sm">
            <thead className="bg-muted">
              <tr>
                {columns.map((c) => (
                  <th key={c[1]} className="whitespace-nowrap px-4 py-3 text-right">
                    {c[0]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r: any) => (
                <tr key={r.visit_id} className="border-t">
                  {columns.map((c) => (
                    <td key={c[1]} className="whitespace-nowrap px-4 py-3">
                      {value(r, c[1])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && !rows.length && (
            <p className="p-8 text-center text-muted-foreground">لا توجد زيارات مطابقة.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
