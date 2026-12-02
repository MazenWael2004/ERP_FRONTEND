import { useCallback, useEffect, useState } from 'react';
import { Check, Loader2, RefreshCw, X } from 'lucide-react';
import { isAxiosError } from 'axios';
import Swal from 'sweetalert2';
import { api } from 'src/shared/api/axios';
import { useAuth } from 'src/features/auth/hooks/useAuth';
import { Button } from 'src/components/ui/button';
import { Badge } from 'src/components/ui/badge';
import CardBox from 'src/components/shared/CardBox';
import BreadcrumbComp from 'src/layouts/full/shared/breadcrumb/BreadcrumbComp';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from 'src/components/ui/table';

type Outcome = 'EXECUTED' | 'NOT_EXECUTED';
type Request = {
  id: number;
  contractId: number;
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
  const canDecide = hasPermission('/hardware-follow-up', 'WRITE');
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
    matches(row.id, requestNumber) && matches(row.contractId, customerCode) && matches(row.requester, requester),
  );
  const columnCount = canDecide ? 11 : 10;

  return (
    <main dir="rtl" className="space-y-6">
      <BreadcrumbComp
        breadCrumbBg={false}
        title="متابعة طلبات الأجهزة"
        items={[{ title: 'CRM', to: '/' }, { title: 'متابعة طلبات الأجهزة' }]}
      />
      <CardBox>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">متابعة طلبات الأجهزة</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              الطلبات التي تنتظر تسجيل نتيجة التنفيذ من شركة الأجهزة.
            </p>
          </div>
          <Button variant="outline" disabled={loading || saving !== null} onClick={() => void load()}>
            <RefreshCw className={`me-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            تحديث
          </Button>
        </div>
        <div className="mb-5 flex flex-wrap items-end gap-3 rounded-xl border bg-muted/20 p-4">
          <div className="w-full space-y-2 sm:max-w-52">
            <Label htmlFor="hardware-request-number">رقم الطلب</Label>
            <Input id="hardware-request-number" value={requestNumber} onChange={(event) => setRequestNumber(event.target.value)} placeholder="البحث برقم الطلب" />
          </div>
          <div className="w-full space-y-2 sm:max-w-52">
            <Label htmlFor="hardware-customer-code">كود العميل</Label>
            <Input id="hardware-customer-code" value={customerCode} onChange={(event) => setCustomerCode(event.target.value)} placeholder="البحث بكود العميل" />
          </div>
          <div className="w-full space-y-2 sm:max-w-52">
            <Label htmlFor="hardware-requester">مقدم الطلب</Label>
            <Input id="hardware-requester" value={requester} onChange={(event) => setRequester(event.target.value)} placeholder="البحث بمقدم الطلب" />
          </div>
          <Button variant="outline" onClick={() => { setRequestNumber(''); setCustomerCode(''); setRequester(''); }} disabled={!requestNumber && !customerCode && !requester}>
            مسح البحث
          </Button>
        </div>
        {!loading && !error && (
          <p className="mb-3 text-sm text-muted-foreground" aria-live="polite">
            عرض {visibleRows.length} من {rows.length} طلبات تحت الانتظار.
          </p>
        )}
        <div className="overflow-x-auto rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50 [&>th]:whitespace-nowrap [&>th]:text-start [&>th]:font-bold [&>th]:text-foreground">
                <TableHead>رقم الطلب</TableHead>
                <TableHead>كود العميل</TableHead>
                <TableHead>مقدم الطلب</TableHead>
                <TableHead>البند</TableHead>
                <TableHead>سعر الوحدة</TableHead>
                <TableHead>الكمية</TableHead>
                <TableHead>إجمالي البند</TableHead>
                <TableHead>إجمالي الطلب</TableHead>
                <TableHead>ملاحظات الطلب</TableHead>
                <TableHead>حالة الطلب</TableHead>
                {canDecide && <TableHead>الإجراء</TableHead>}
              </TableRow>
            </TableHeader>
            {loading || error || visibleRows.length === 0 ? (
              <TableBody>
                <TableRow>
                  <TableCell colSpan={columnCount} className="py-10 text-center text-muted-foreground">
                    {loading ? (
                      <span role="status" aria-label="جارٍ تحميل الطلبات">
                        <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                      </span>
                    ) : error ? (
                      <span role="alert">{error}</span>
                    ) : rows.length ? 'لا توجد طلبات مطابقة للبحث.' : 'لا توجد طلبات أجهزة تحت الانتظار.'}
                  </TableCell>
                </TableRow>
              </TableBody>
            ) : visibleRows.map((row) => {
              const total = row.items.reduce((sum, item) => sum + item.total, 0);
              return (
                <TableBody key={row.id} className="border-b last:border-0">
                  {row.items.map((item) => (
                    <TableRow key={item.id} className="align-top">
                      <TableCell className="font-semibold">{row.id}</TableCell>
                      <TableCell>{row.contractId}</TableCell>
                      <TableCell className="min-w-28">{row.requester || '—'}</TableCell>
                      <TableCell className="min-w-32">{item.name}</TableCell>
                      <TableCell className="whitespace-nowrap">{money.format(item.price)}</TableCell>
                      <TableCell>{item.quantity}</TableCell>
                      <TableCell className="whitespace-nowrap font-medium">{money.format(item.total)}</TableCell>
                          <TableCell className="whitespace-nowrap font-semibold">
                            {money.format(total)}
                          </TableCell>
                          <TableCell className="min-w-40 whitespace-pre-wrap break-words">
                            {row.notes && !contractCreationNotes.has(row.notes) ? row.notes : ''}
                          </TableCell>
                          <TableCell><Badge variant="secondary">تحت الانتظار</Badge></TableCell>
                          {canDecide && (
                            <TableCell>
                              <div className="flex gap-2 whitespace-nowrap">
                                <Button size="sm" disabled={saving !== null} onClick={() => void decide(row.id, 'EXECUTED')}>
                                  <Check className="me-1 h-4 w-4" /> تم التنفيذ
                                </Button>
                                <Button size="sm" variant="destructive" disabled={saving !== null} onClick={() => void decide(row.id, 'NOT_EXECUTED')}>
                                  <X className="me-1 h-4 w-4" /> لم يتم التنفيذ
                                </Button>
                              </div>
                            </TableCell>
                          )}
                    </TableRow>
                  ))}
                </TableBody>
              );
            })}
          </Table>
        </div>
      </CardBox>
    </main>
  );
}
