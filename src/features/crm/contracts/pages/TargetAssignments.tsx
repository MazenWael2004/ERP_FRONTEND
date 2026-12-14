import { useCallback, useEffect, useMemo, useState } from 'react';
import { isAxiosError } from 'axios';
import { useNavigate } from 'react-router';
import { api } from 'src/shared/api/axios';
import { useAuth } from 'src/features/auth/hooks/useAuth';
import { Button } from 'src/components/ui/button';
import { Card, CardContent } from 'src/components/ui/card';
import { Input } from 'src/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from 'src/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from 'src/components/ui/command';
import { Check, ChevronsUpDown } from 'lucide-react';
import Swal from 'sweetalert2';
import './target-assignments.css';

type Contract = {
  id: number;
  customer_code?: string | null;
  customer_name_ar: string;
  sales_responsible_name?: string | null;
  sales_supervisor_name?: string | null;
  sales_manager_name?: string | null;
  zone_name_ar: string | null;
  governorate_name_ar?: string | null;
  district_name_ar?: string | null;
  plan_name_ar?: string | null;
  program_name_ar?: string | null;
  activated_at: string | null;
  target_assigned_at: string | null;
  target_representative_id: number | null;
  representative_name: string | null;
  workflow_status: string;
  is_inactive: boolean | number;
};
type Representative = { id: number; name: string };

function RepresentativeSelect({ contractId, value, representatives, onChange }: {
  contractId: number;
  value: string;
  representatives: Representative[];
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const selectedRepresentative = representatives.find((rep) => String(rep.id) === value);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" role="combobox" aria-expanded={open}
          aria-label={`مندوب العقد ${contractId}`} className="h-10 w-52 justify-between font-normal">
          <span className="truncate">{selectedRepresentative?.name || 'اختر المندوب'}</span>
          <ChevronsUpDown className="mr-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent dir="rtl" align="start" className="target-assignments-popover w-[--radix-popover-trigger-width] p-0">
        <Command>
          <CommandInput placeholder="ابحث عن مندوب..." />
          <CommandList>
            <CommandEmpty>لا توجد نتائج مطابقة.</CommandEmpty>
            <CommandGroup>
              {representatives.map((rep) => (
                <CommandItem key={rep.id} value={`${rep.name} ${rep.id}`} onSelect={() => {
                  onChange(String(rep.id));
                  setOpen(false);
                }}>
                  <Check className={`ml-2 h-4 w-4 ${value === String(rep.id) ? 'opacity-100' : 'opacity-0'}`} />
                  {rep.name}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

export default function TargetAssignments() {
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('/contract-target-assignment', 'READ');
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [representatives, setRepresentatives] = useState<Representative[]>([]);
  const [selected, setSelected] = useState<Record<number, string>>({});
  const [codeSearch, setCodeSearch] = useState('');
  const [nameSearch, setNameSearch] = useState('');
  const [assignmentStatus, setAssignmentStatus] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/contract-workflow/target-assignments');
      const data = response.data?.data;
      if (!Array.isArray(data?.contracts) || !Array.isArray(data?.representatives))
        throw new Error('Invalid response');
      setContracts(data.contracts);
      setRepresentatives(data.representatives);
      setSelected(
        Object.fromEntries(
          data.contracts.map((contract: Contract) => [
            contract.id,
            String(contract.target_representative_id || ''),
          ]),
        ),
      );
    } catch (error) {
      const status = isAxiosError(error) ? error.response?.status : undefined;
      setError(
        status === 401
          ? 'انتهت الجلسة. سجل الدخول مرة أخرى.'
          : status === 403
            ? 'هذه الصفحة متاحة لحسابات خدمة العملاء ومدير النظام فقط.'
            : status === 404
              ? 'واجهة تعيين العقود غير متاحة على الخادم (404). تحقق من نشر تحديث الخادم وإعادة تشغيله.'
              : status
                ? `تعذر تحميل العقود أو المندوبين من الخادم (${status}).`
                : isAxiosError(error)
                  ? 'تعذر الاتصال بالخادم. تحقق من الاتصال ثم حاول مرة أخرى.'
                  : 'استجاب الخادم ببيانات غير متوقعة.',
      );
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  const visible = useMemo(() => contracts.filter((contract) => {
    const code = String(contract.customer_code || contract.id).toLowerCase();
    const assignedDate = contract.target_assigned_at?.slice(0, 10);
    return code.includes(codeSearch.trim().toLowerCase())
      && contract.customer_name_ar.toLowerCase().includes(nameSearch.trim().toLowerCase())
      && (!assignmentStatus || (assignmentStatus === 'assigned' ? contract.target_representative_id != null : contract.target_representative_id == null))
      && (!dateFrom || Boolean(assignedDate && assignedDate >= dateFrom))
      && (!dateTo || Boolean(assignedDate && assignedDate <= dateTo));
  }), [contracts, codeSearch, nameSearch, assignmentStatus, dateFrom, dateTo]);
  const assign = async (contract: Contract) => {
    const representativeId = Number(selected[contract.id]);
    if (!representativeId) return;
    setSaving(contract.id);
    setError('');
    setNotice('');
    try {
      await api.post(`/contract-workflow/${contract.id}/target-assignment`, { representativeId });
      await load();
      setNotice(contract.is_inactive
        ? `تم إعادة تفعيل العقد ${contract.id} وتعيين المندوب.`
        : `تم تعيين المندوب للعقد ${contract.id}.`);
    } catch (e: any) {
      setError(e?.response?.data?.message || 'تعذر تعيين المندوب.');
    } finally {
      setSaving(null);
    }
  };
  const stopAssignment = async (contract: Contract) => {
    if (!contract.target_representative_id) return;
    const confirmation = await Swal.fire({
      title: 'وقف الصيدلية',
      text: `سيتم وقف ${contract.customer_name_ar} وإزالة الصيدلية من أهداف المندوب الحالي. سيظهر العقد ضمن العقود غير النشطة .`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'وقف الصيدلية',
      cancelButtonText: 'إلغاء',
      confirmButtonColor: '#b91c1c',
    });
    if (!confirmation.isConfirmed) return;
    setSaving(contract.id);
    setError('');
    setNotice('');
    try {
      await api.post(`/contract-workflow/${contract.id}/target-assignment/stop`, {
        expectedRepresentativeId: contract.target_representative_id,
      });
      await load();
      setNotice(`تم وقف الصيدلية للعقد ${contract.id} وإزالتها من أهداف المندوب.`);
    } catch (e: any) {
      setError(e?.response?.data?.error?.message || e?.response?.data?.message || 'تعذر وقف الصيدلية.');
    } finally {
      setSaving(null);
    }
  };
  return (
    <main dir="rtl" className="target-assignments space-y-5 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">تسليم العملاء للمندوبين</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            اختر مندوب الدعم الفني المسؤول عن كل عقد مفعل.
          </p>
        </div>
        <div className="flex gap-2">
          {/* <Button variant="outline" onClick={() => navigate('/contract-follow-up')}>
            متابعة العقود
          </Button> */}
          <Button variant="outline" onClick={() => void load()} disabled={loading}>
            تحديث
          </Button>
        </div>
      </div>
      <Card>
        <CardContent className="space-y-4 p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="space-y-1 text-sm">كود العميل<Input value={codeSearch} onChange={(event) => setCodeSearch(event.target.value)} placeholder="بحث بكود العميل" /></label>
            <label className="space-y-1 text-sm">اسم العميل<Input value={nameSearch} onChange={(event) => setNameSearch(event.target.value)} placeholder="بحث باسم العميل" /></label>
            <label className="space-y-1 text-sm">حالة التسليم
              <select value={assignmentStatus} onChange={(event) => setAssignmentStatus(event.target.value)} className="h-10 w-full rounded-md border bg-background px-3">
                <option value="">الكل</option><option value="assigned">تم التسليم</option><option value="unassigned">غير مُسلّم</option>
              </select>
            </label>
            <label className="space-y-1 text-sm">تاريخ التسليم من<Input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} /></label>
            <label className="space-y-1 text-sm">تاريخ التسليم إلى<Input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} /></label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">عدد النتائج: {visible.length}</p>
            <Button type="button" variant="outline" onClick={() => { setCodeSearch(''); setNameSearch(''); setAssignmentStatus(''); setDateFrom(''); setDateTo(''); }}>مسح الفلاتر</Button>
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="text-sm text-emerald-700">
              {notice}
            </p>
          )}
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-max min-w-full whitespace-nowrap text-right text-sm">
              <thead className="bg-muted/50">
                <tr>
                  {[
                    'كود العميل',
                    'اسم العميل',
                    'حالة النشاط',
                    'مسؤول البيع',
                    'المشرف',
                    'المدير',
                    'الفرع',
                    'المحافظة',
                    'المركز أو القسم',
                    'نوع الاشتراك',
                    'اسم البرنامج',
                    'تاريخ التفعيل',
                    'المندوب الحالي',
                    'تاريخ التسليم',
                    'اختيار المندوب',
                    'الإجراء',
                  ].map((label) => (
                    <th key={label} className="p-3 font-bold">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading || !visible.length ? (
                  <tr>
                    <td colSpan={16} className="p-8 text-center text-muted-foreground">
                      {loading ? 'جاري التحميل...' : 'لا توجد عقود مطابقة.'}
                    </td>
                  </tr>
                ) : (
                  visible.map((contract) => (
                    <tr key={contract.id} className="border-t">
                      <td className="p-3">{contract.customer_code || contract.id}</td>
                      <td className="p-3">{contract.customer_name_ar}</td>
                      <td className="p-3"><span className={`rounded px-2 py-1 text-xs font-semibold ${contract.is_inactive ? 'bg-red-100 text-red-800' : 'bg-emerald-100 text-emerald-800'}`}>{contract.is_inactive ? 'موقوف' : contract.workflow_status === 'DELIVERED' ? 'تم التسليم' : 'مفعل'}</span></td>
                      <td className="p-3">{contract.sales_responsible_name || '—'}</td>
                      <td className="p-3">{contract.sales_supervisor_name || '—'}</td>
                      <td className="p-3">{contract.sales_manager_name || '—'}</td>
                      <td className="p-3">{contract.zone_name_ar || '—'}</td>
                      <td className="p-3">{contract.governorate_name_ar || '—'}</td>
                      <td className="p-3">{contract.district_name_ar || '—'}</td>
                      <td className="p-3">{contract.plan_name_ar || '—'}</td>
                      <td className="p-3">{contract.program_name_ar || '—'}</td>
                      <td className="p-3">
                        {contract.activated_at
                          ? new Date(contract.activated_at).toLocaleDateString('en-GB')
                          : '—'}
                      </td>
                      <td className="p-3">{contract.representative_name || '-'}</td>
                      <td className="p-3">
                        {contract.target_assigned_at
                          ? new Date(contract.target_assigned_at).toLocaleDateString('en-GB')
                          : '—'}
                      </td>
                      <td className="p-3">
                        <RepresentativeSelect
                          contractId={contract.id}
                          value={selected[contract.id] || ''}
                          representatives={representatives}
                          onChange={(value) =>
                            setSelected((current) => ({
                              ...current,
                              [contract.id]: value,
                            }))
                          }
                        />
                      </td>
                      <td className="p-3">
                        <div className="flex gap-2">
                        <Button
                          size="sm"
                          className="bg-emerald-700 text-white hover:bg-emerald-800"
                          disabled={
                            !canWrite || saving !== null ||
                            !selected[contract.id] ||
                            (!contract.is_inactive && Number(selected[contract.id]) === contract.target_representative_id)
                          }
                          onClick={() => void assign(contract)}
                        >
                          تسليم العميل للمندوب
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={!canWrite || saving !== null || Boolean(contract.is_inactive) || !contract.target_representative_id}
                          onClick={() => void stopAssignment(contract)}
                        >
                          وقف الصيدلية
                        </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
