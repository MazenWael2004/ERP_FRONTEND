import { useCallback, useEffect, useState } from 'react';
import { Check, Clock3, Loader2, Monitor, RefreshCw, RotateCcw, Search, X } from 'lucide-react';
import { isAxiosError } from 'axios';
import Swal from 'sweetalert2';
import { api } from 'src/shared/api/axios';
import { useAuth } from 'src/features/auth/hooks/useAuth';
import { Button } from 'src/components/ui/button';
import '../../../roles/pages/roles.css';
import './hardware-follow-up.css';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';

type Outcome = 'EXECUTED' | 'NOT_EXECUTED';
type Request = {
  id: number;
  contractId: number;
  customerCode: string | null;
  requester: string;
  notes: string | null;
  items: { id: number; name: string; quantity: number; price: number; total: number }[];
};
const money = new Intl.NumberFormat('ar-EG-u-nu-latn', { style: 'currency', currency: 'EGP' });
const contractCreationNotes = new Set([
  'طلب أجهزة تلقائي عند إنشاء العقد.',
  'طلب أجهزة مستكمل من فاتورة الأجهزة الأصلية للعقد 3113.',
]);

function loadErrorMessage(error: unknown) {
  if (!isAxiosError(error)) return 'أعاد الخادم بيانات غير متوقعة لطلبات الأجهزة.';
  const status = error.response?.status;
  if (!status) return 'تعذر الاتصال بالخادم. تحقق من الاتصال ثم اضغط تحديث.';
  if (status === 401) return 'انتهت الجلسة. سجّل الدخول مرة أخرى.';
  if (status === 403) return 'لا توجد صلاحية لعرض متابعة طلبات الأجهزة لهذا الحساب.';
  if (status === 404) return 'واجهة متابعة طلبات الأجهزة غير متاحة على الخادم (404).';
  return `تعذر تحميل طلبات الأجهزة من الخادم (${status}). اضغط تحديث للمحاولة مرة أخرى.`;
}

export default function HardwareFollowUpPage() {
  const { hasPermission } = useAuth();
  const canDecide = hasPermission('/hardware-follow-up', 'READ');
  const [rows, setRows] = useState<Request[]>([]);
  const [requestNumber, setRequestNumber] = useState('');
  const [customerCode, setCustomerCode] = useState('');
  const [requester, setRequester] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<number | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get<{ data: Request[] }>('/service-requests/hardware/waiting');
      if (!Array.isArray(data?.data)) throw new Error('Invalid hardware queue response');
      setRows(data.data);
    } catch (error) {
      setError(loadErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const decide = async (id: number, outcome: Outcome) => {
    setSaving(id);
    try {
      const confirm = await Swal.fire({
        title: outcome === 'EXECUTED' ? 'تأكيد التنفيذ' : 'تأكيد عدم التنفيذ',
        text: `سيُغلق الطلب رقم ${id} ويُزال من قائمة الانتظار.`,
        showCancelButton: true,
        confirmButtonText: 'تأكيد',
        cancelButtonText: 'إلغاء',
      });
      if (!confirm.isConfirmed) return;
      await api.post(`/service-requests/hardware/${id}/decision`, { outcome });
      setRows((current) => current.filter((row) => row.id !== id));
    } catch {
      await load();
      await Swal.fire({ icon: 'error', title: 'تعذر تسجيل القرار', text: 'تم تحديث قائمة الانتظار. حاول مرة أخرى إذا كان الطلب لا يزال ظاهرًا.' });
    } finally {
      setSaving(null);
    }
  };

  const matches = (value: string | number, query: string) =>
    String(value ?? '').toLocaleLowerCase('ar-EG').includes(query.trim().toLocaleLowerCase('ar-EG'));
  const visibleRows = rows.filter((row) =>
    matches(row.id, requestNumber) && matches(row.customerCode ?? '', customerCode) && matches(row.requester, requester),
  );
  const clearFilters = () => {
    setRequestNumber('');
    setCustomerCode('');
    setRequester('');
  };
  const filters = [
    { id: 'hardware-request-number', label: 'رقم الطلب', value: requestNumber, change: setRequestNumber },
    { id: 'hardware-customer-code', label: 'كود العميل', value: customerCode, change: setCustomerCode },
    { id: 'hardware-requester', label: 'مقدم الطلب', value: requester, change: setRequester },
  ];
  const headers = ['رقم الطلب', 'كود العميل', 'مقدم الطلب', 'البند', 'سعر الوحدة', 'الكمية',
    'إجمالي البند', 'إجمالي الطلب', 'ملاحظات الطلب', 'حالة الطلب', ...(canDecide ? ['الإجراء'] : [])];

  return (
    <main dir="rtl" className="roles-view hardware-queue">
      <header className="roles-intro">
        <div>
          <h1>متابعة طلبات الأجهزة</h1>
          <p>راجع بنود كل طلب وسجّل نتيجة التنفيذ للطلب بالكامل.</p>
        </div>
        <Button variant="outline" disabled={loading || saving !== null} onClick={() => void load()}>
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> تحديث
        </Button>
      </header>
      <section className="roles-panel" aria-label="طلبات الأجهزة">
        <div className="hardware-filters">
          {filters.map(filter => (
            <div key={filter.id}>
              <Label htmlFor={filter.id}>{filter.label}</Label>
              <div className="relative">
                <Search size={16} aria-hidden="true" />
                <Input id={filter.id} type="search" value={filter.value}
                  onChange={event => filter.change(event.target.value)}
                  placeholder={'بحث ب' + filter.label} />
              </div>
            </div>
          ))}
          <Button variant="outline" onClick={clearFilters} disabled={!filters.some(filter => filter.value)}>
            <RotateCcw size={16} /> مسح البحث
          </Button>
        </div>
        <div className="hardware-banner">
          <h2><Clock3 size={17} /> قائمة الانتظار</h2>
          {!loading && !error && <span aria-live="polite">الطلبات المعروضة {visibleRows.length} من {rows.length}</span>}
        </div>
        <div className="overflow-x-auto" role="region" aria-label="جدول طلبات الأجهزة" tabIndex={0}>
          <table className="roles-table">
            <thead>
              <tr>{headers.map(label => <th key={label} scope="col">{label}</th>)}</tr>
            </thead>
            {loading || error || !visibleRows.length ? (
              <tbody>
                <tr>
                  <td colSpan={headers.length}>
                    <div className="roles-empty" role={error ? 'alert' : 'status'}>
                      {loading ? <><Loader2 className="animate-spin" />جارٍ تحميل الطلبات…</>
                        : error || (rows.length ? 'لا توجد طلبات مطابقة للبحث.' : 'لا توجد طلبات أجهزة في الانتظار.')}
                      {!loading && !error && rows.length > 0 && <button onClick={clearFilters}>عرض كل الطلبات</button>}
                    </div>
                  </td>
                </tr>
              </tbody>
            ) : visibleRows.map(row => {
              const total = row.items.reduce((sum, item) => sum + Number(item.total), 0);
              const count = row.items.length;
              return (
                <tbody key={row.id} className="hardware-request">
                  {row.items.map((item, index) => (
                    <tr key={item.id}>
                      {index === 0 && (
                        <>
                          <td rowSpan={count}><strong><bdi>#{row.id}</bdi></strong></td>
                          <td rowSpan={count}><bdi>{row.customerCode || '—'}</bdi></td>
                          <td rowSpan={count} className="hardware-person">{row.requester || '—'}</td>
                        </>
                      )}
                      <td><div className="hardware-item"><Monitor size={16} />{item.name}</div></td>
                      <td>{money.format(item.price)}</td>
                      <td className="hardware-quantity">{item.quantity}</td>
                      <td>{money.format(item.total)}</td>
                      {index === 0 && (
                        <>
                          <td rowSpan={count} className="hardware-total">{money.format(total)}</td>
                          <td rowSpan={count} className="hardware-notes">
                            {row.notes && !contractCreationNotes.has(row.notes) ? row.notes : '—'}
                          </td>
                          <td rowSpan={count}><span className="hardware-pending">تحت الانتظار</span></td>
                          {canDecide && (
                            <td rowSpan={count}>
                              <div className="hardware-actions">
                                <Button disabled={saving !== null} onClick={() => void decide(row.id, 'EXECUTED')}>
                                  <Check size={16} /> تم التنفيذ
                                </Button>
                                <Button variant="outline" disabled={saving !== null}
                                  onClick={() => void decide(row.id, 'NOT_EXECUTED')}>
                                  <X size={16} /> لم يتم التنفيذ
                                </Button>
                              </div>
                            </td>
                          )}
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              );
            })}
          </table>
        </div>
      </section>
    </main>
  );
}
