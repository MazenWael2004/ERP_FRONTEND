import { useEffect, useState } from 'react';
import * as XLSX from 'xlsx';
import { api } from '../../../../shared/api/axios';

type Row = {
  id: number;
  assigned: string | null;
  zone_name: string | null;
  pharmacy: string;
  code: string;
  target: number | null;
  months: number[];
  legacyMonths?: number[];
  legacyOnly?: boolean;
  representative: string;
  supervisor: string | null;
  manager: string | null;
};

const headers = [
  'تاريخ التسليم',
  'الفرع',
  'اسم العميل',
  'كود العميل',
  'الهدف',
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
  'المندوب',
  'المشرف',
  'المدير',
  'مصدر السجل',
];
const cells = (r: Row) => [
  r.assigned?.split('-').reverse().join('/'),
  r.zone_name,
  r.pharmacy,
  r.code,
  r.target,
  ...r.months,
  r.representative,
  r.supervisor,
  r.manager,
  r.legacyOnly ? 'تاريخي معاد إنشاؤه - اختبار' : r.legacyMonths?.some((amount) => amount !== 0) ? 'تشغيلي ويشمل معاد الإنشاء' : 'تشغيلي',
];
const money = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const pageSize = 10;

export default function SubscriptionSchedule() {
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<Row[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    setRows([]);
    setPage(1);
    api
      .get('/reports/subscription-schedule', { params: { year }, signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        setRows(data.data);
        setStatus('ready');
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus('error');
      });
    return () => controller.abort();
  }, [year, reload]);

  const term = search.trim().toLowerCase();
  const filtered = rows.filter(
    (r) =>
      !term ||
      [r.pharmacy, r.code, r.zone_name, r.representative, r.supervisor, r.manager].some((value) =>
        String(value ?? '')
          .toLowerCase()
          .includes(term),
      ),
  );
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const exportRows = () => {
    const book = XLSX.utils.book_new();
    const sheet = XLSX.utils.aoa_to_sheet([
      headers,
      ...filtered.map((row) => cells(row).map((value) => value ?? '')),
    ]);
    sheet['!cols'] = headers.map((_, i) => ({ wch: i === 2 || i >= 17 ? 32 : 16 }));
    book.Workbook = { Views: [{ RTL: true }] };
    XLSX.utils.book_append_sheet(book, sheet, String(year));
    XLSX.writeFile(book, 'جدول الاشتراكات-' + year + '.xlsx');
  };
  const button =
    'rounded-lg border px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40';
  return (
    <section dir="rtl" className="min-w-0 space-y-4 text-sm">
      <h1 className="text-xl font-bold">تقرير جدول الاشتراكات</h1>
      {rows.some((row) => row.legacyMonths?.some((amount) => amount !== 0)) && (
        <p className="text-amber-700">تشمل المبالغ المحددة بيانات تاريخية معاد إنشاء فواتيرها للاختبار، وليست فواتير أصلية.</p>
      )}
      {/* <p className="text-gray-500">
        العقود المفعّلة المسندة حاليًا · المبالغ بالجنيه المصري حسب شهر الاشتراك
      </p> */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <button className={button} disabled={year <= 1900} onClick={() => setYear(year - 1)}>
            السنة السابقة
          </button>
          <strong className="px-2 text-lg">{year}</strong>
          <button className={button} disabled={year >= 9998} onClick={() => setYear(year + 1)}>
            السنة التالية
          </button>
        </div>
        <input
          type="search"
          aria-label="بحث في جدول الاشتراكات"
          placeholder="اسم العميل، الكود، الفرع أو اسم الموظف"
          className="min-w-64 flex-1 rounded-lg border bg-transparent px-3 py-2"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        <button className={button} onClick={() => setReload((n) => n + 1)}>
          تحديث
        </button>
        <button
          disabled={!filtered.length}
          onClick={exportRows}
          className="rounded-lg bg-emerald-700 px-4 py-2 text-white disabled:opacity-40"
        >
          تصدير Excel
        </button>
      </div>
      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full whitespace-nowrap text-center tabular-nums">
          <thead className="bg-black text-white">
            <tr>
              {headers.map((h) => (
                <th key={h} scope="col" className="px-4 py-3">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.slice((page - 1) * pageSize, page * pageSize).map((r) => (
              <tr key={r.id} className="border-t hover:bg-slate-50 dark:hover:bg-slate-800">
                {cells(r).map((value, i) => (
                  <td
                    key={headers[i]}
                    dir="auto"
                    className={
                      'px-4 py-3 ' +
                      (i === 4
                        ? 'font-bold bg-blue-500/10'
                        : i >= 5 && i <= 16
                          ? value
                            ? 'text-emerald-600 font-semibold'
                            : 'text-gray-400'
                          : '')
                    }
                  >
                    {typeof value === 'number' && i >= 4 ? money.format(value) : (value ?? '—')}
                    {i >= 5 && i <= 16 && Number(r.legacyMonths?.[i - 5] || 0) > 0 && (
                      <span className="block text-xs text-amber-700">منه معاد إنشاؤه {money.format(r.legacyMonths?.[i - 5] || 0)}</span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!filtered.length && (
          <p role="status" className="sticky right-0 py-10 text-center">
            {status === 'loading'
              ? 'جارٍ تحميل التقرير…'
              : status === 'error'
                ? 'تعذر تحميل التقرير. اضغط تحديث لإعادة المحاولة.'
                : rows.length
                  ? 'لا توجد نتائج مطابقة للبحث'
                  : 'لا توجد عقود مفعّلة مسندة ضمن نطاق صلاحياتك'}
          </p>
        )}
      </div>
      <div className="flex items-center gap-3">
        <span className="me-auto">عدد العقود {filtered.length}</span>
        <button className={button} disabled={page <= 1} onClick={() => setPage(page - 1)}>
          السابق
        </button>
        <span>
          {page} من {pages}
        </span>
        <button className={button} disabled={page >= pages} onClick={() => setPage(page + 1)}>
          التالي
        </button>
      </div>
    </section>
  );
}
