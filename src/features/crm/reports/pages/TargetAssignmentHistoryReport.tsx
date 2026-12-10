import { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { api } from 'src/shared/api/axios';
import { Button } from 'src/components/ui/button';
import { Card, CardContent } from 'src/components/ui/card';
import { Input } from 'src/components/ui/input';
import './target-assignment-history-report.css';

type Row = {
  id: number;
  created_at: string;
  contract_id: number;
  customer_code: string;
  customer_name: string | null;
  action_code: string;
  previous_id: number | null;
  new_id: number | null;
  previous_name: string | null;
  new_name: string | null;
  actor_name: string | null;
  zone_name: string | null;
  metadata_valid: boolean;
  transfer_id?: string | null;
};
const person = (name: string | null, id: number | null) => name || (id ? `#${id}` : 'غير معين');
const action = (row: Row) =>
  row.transfer_id
    ? 'نقل بين المندوبين'
    : row.action_code === 'TARGET_REPRESENTATIVE_REMOVED'
      ? 'وقف الصيدلية'
    : !row.metadata_valid
      ? 'تسليم أو تغيير'
      : row.previous_id
        ? 'تغيير المندوب'
        : 'تسليم للمندوب';
// SQL Server stores this datetime2 as its local wall-clock time (Cairo), without a time zone.
const formatDate = (value: string) =>
  /^\d{4}-\d{2}-\d{2}/.test(value || '') ? value.slice(0, 10).split('-').reverse().join('/') : '—';
const formatTime = (value: string) => {
  const match = String(value || '').match(/^\d{4}-\d{2}-\d{2}[T ](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!match) return '—';
  const hour = Number(match[1]);
  if (hour > 23 || Number(match[2]) > 59 || (match[3] && Number(match[3]) > 59)) return '—';
  return `${String(hour % 12 || 12).padStart(2, '0')}:${match[2]} ${hour >= 12 ? 'PM' : 'AM'}`;
};

const defaultDateRange = () => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value || '';
  const month = `${part('year')}-${part('month')}`;
  return { from: `${month}-01`, to: `${month}-${part('day')}` };
};

export default function TargetAssignmentHistoryReport() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [searchPerson, setSearchPerson] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [initialDates] = useState(defaultDateRange);
  const [from, setFrom] = useState(initialDates.from);
  const [to, setTo] = useState(initialDates.to);
  const [page, setPage] = useState(1);
  useEffect(() => {
    const controller = new AbortController();
    api
      .get('/reports/target-assignment-history', { signal: controller.signal })
      .then((response) => {
        if (!Array.isArray(response.data?.data)) throw new Error('Invalid response');
        setRows(response.data.data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('تعذر تحميل سجل تسليم العملاء.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);
  const filtered = useMemo(
    () =>
      rows.filter((row) => {
        const date = row.created_at?.slice(0, 10);
        const people =
          `${row.previous_name || ''} ${row.new_name || ''} ${row.actor_name || ''}`.toLowerCase();
        return (
          String(row.customer_code || row.contract_id)
            .toLowerCase()
            .includes(code.trim().toLowerCase()) &&
          (row.customer_name || '').toLowerCase().includes(name.trim().toLowerCase()) &&
          people.includes(searchPerson.trim().toLowerCase()) &&
          (!actionFilter || action(row) === actionFilter) &&
          (!from || date >= from) &&
          (!to || date <= to)
        );
      }),
    [rows, code, name, searchPerson, actionFilter, from, to],
  );
  useEffect(() => {
    setPage(1);
  }, [code, name, searchPerson, actionFilter, from, to]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / 10));
  const headers = [
    'التاريخ',
    'الوقت',
    'الإجراء',
    'كود العميل',
    'اسم العميل',
    'الفرع',
    'المندوب السابق',
    'المندوب الجديد',
    'نفذ بواسطة',
  ];
  const values = (row: Row) => [
    formatDate(row.created_at),
    formatTime(row.created_at),
    action(row),
    row.customer_code,
    row.customer_name || '—',
    row.zone_name || '—',
    row.metadata_valid ? person(row.previous_name, row.previous_id) : 'غير معروف',
    row.metadata_valid ? person(row.new_name, row.new_id) : 'غير معروف',
    row.actor_name || '—',
  ];
  const exportExcel = () => {
    const sheet = XLSX.utils.aoa_to_sheet([headers, ...filtered.map(values)]);
    sheet['!cols'] = headers.map(() => ({ wch: 24 }));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, 'سجل التسليم');
    XLSX.writeFile(workbook, 'target-assignment-history.xlsx');
  };
  return (
    <main dir="rtl" className="target-history-report space-y-5 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-bold">تقرير سجل تسليم العملاء للمندوبين</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          سجل التسليم وتغيير المندوب ووقف الصيدلية، وفق الإجراءات المسجلة.
        </p>
      </div>
      <Card>
        <CardContent className="space-y-4 p-4">
          <div className="target-history-filters">
            <label className="space-y-1 text-sm">
              كود العميل
              <Input value={code} onChange={(e) => setCode(e.target.value)} />
            </label>
            <label className="space-y-1 text-sm">
              اسم العميل
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label className="space-y-1 text-sm">
              المندوب أو منفذ الإجراء
              <Input value={searchPerson} onChange={(e) => setSearchPerson(e.target.value)} />
            </label>
            <label className="space-y-1 text-sm">
              الإجراء
              <select
                className="h-10 w-full rounded-md border bg-background px-3"
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value)}
              >
                <option value="">الكل</option>
                <option>تسليم للمندوب</option>
                <option>تغيير المندوب</option><option>نقل بين المندوبين</option>
                <option>وقف الصيدلية</option>
              </select>
            </label>
            <label className="space-y-1 text-sm">
              من تاريخ
              <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </label>
            <label className="space-y-1 text-sm">
              إلى تاريخ
              <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm text-muted-foreground">عدد النتائج: {filtered.length}</span>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setCode('');
                  setName('');
                  setSearchPerson('');
                  setActionFilter('');
                  const dates = defaultDateRange();
                  setFrom(dates.from);
                  setTo(dates.to);
                }}
              >
                مسح الفلاتر
              </Button>
              <Button
              className="mr-auto bg-emerald-600 font-bold text-white hover:bg-emerald-700"
                variant="outline"
                onClick={exportExcel}
                disabled={loading || !filtered.length}
              >
                تصدير Excel
              </Button>
            </div>
          </div>
          {error && (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          )}
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-max min-w-full whitespace-nowrap text-right text-sm">
              <thead className="bg-muted/50">
                <tr>
                  {headers.map((header) => (
                    <th key={header} className="p-3">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading || !filtered.length ? (
                  <tr>
                    <td colSpan={headers.length} className="p-8 text-center text-muted-foreground">
                      {loading ? 'جارٍ التحميل...' : error || 'لا توجد سجلات مطابقة.'}
                    </td>
                  </tr>
                ) : (
                  filtered.slice((page - 1) * 10, page * 10).map((row) => (
                    <tr key={row.id} className="border-t">
                      {values(row).map((value, index) => (
                        <td key={index} className="p-3">
                          {value}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-center gap-3">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              السابق
            </Button>
            <span className="text-sm">
              {page} / {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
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
