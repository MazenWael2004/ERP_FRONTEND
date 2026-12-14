import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import Swal from 'sweetalert2';
import { Landmark, Pencil, Plus, Power, Search, X } from 'lucide-react';
import '../../../roles/pages/roles.css';
import './banks.css';
import { Button } from 'src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from 'src/components/ui/dialog';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import { useAuth } from 'src/features/auth/hooks/useAuth';
import {
  createBank,
  fetchManagedBanks,
  setBankStatus,
  updateBank,
  type BankPayload,
  type ManagedBank,
} from '../api/bankManagementService';

const emptyValues: BankPayload = { code: '', nameEn: '', nameAr: '' };
const errorMessage = (error: any) =>
  error?.response?.data?.error?.message || error?.response?.data?.message || 'حاول مرة أخرى.';

export default function BankManagementPage() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('/banks', 'READ');
  const canEdit = hasPermission('/banks', 'READ');
  const [banks, setBanks] = useState<ManagedBank[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingBank, setEditingBank] = useState<ManagedBank | null>(null);
  const { register, handleSubmit, reset, formState: { errors } } = useForm<BankPayload>({
    defaultValues: emptyValues,
  });

  const loadBanks = async () => {
    try {
      setIsLoading(true);
      const response = await fetchManagedBanks();
      setBanks(response.data?.data || []);
    } catch (error) {
      console.error('Failed to load banks:', error);
      await Swal.fire({ icon: 'error', title: 'تعذر تحميل البنوك', text: errorMessage(error) });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadBanks();
  }, []);

  const filteredBanks = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return banks.filter((bank) => {
      const matchesSearch = !normalizedSearch || [bank.code, bank.nameAr, bank.nameEn]
        .some((value) => String(value || '').toLowerCase().includes(normalizedSearch));
      const matchesStatus = status === 'all' || (status === 'active' ? bank.isActive : !bank.isActive);
      return matchesSearch && matchesStatus;
    });
  }, [banks, search, status]);

  const openCreate = () => {
    setEditingBank(null);
    reset(emptyValues);
    setDialogOpen(true);
  };

  const openEdit = (bank: ManagedBank) => {
    setEditingBank(bank);
    reset({ code: bank.code, nameEn: bank.nameEn, nameAr: bank.nameAr });
    setDialogOpen(true);
  };

  const saveBank = async (values: BankPayload) => {
    const payload = {
      code: values.code.trim().toUpperCase(),
      nameEn: values.nameEn.trim(),
      nameAr: values.nameAr.trim(),
    };
    if (!/^[A-Z][A-Z0-9_]{1,49}$/.test(payload.code)) {
      await Swal.fire({ icon: 'warning', title: 'كود غير صالح', text: 'ابدأ بحرف إنجليزي واستخدم أحرفًا كبيرة أو أرقامًا أو شرطة سفلية فقط.' });
      return;
    }
    if (!payload.nameEn || !payload.nameAr) {
      await Swal.fire({ icon: 'warning', title: 'بيانات ناقصة', text: 'أدخل اسم البنك بالعربية والإنجليزية.' });
      return;
    }

    try {
      setIsSaving(true);
      if (editingBank) await updateBank(editingBank.id, payload);
      else await createBank(payload);
      setDialogOpen(false);
      await loadBanks();
      await Swal.fire({ icon: 'success', title: editingBank ? 'تم تحديث البنك' : 'تمت إضافة البنك' });
    } catch (error) {
      await Swal.fire({ icon: 'error', title: 'تعذر حفظ البنك', text: errorMessage(error) });
    } finally {
      setIsSaving(false);
    }
  };

  const changeStatus = async (bank: ManagedBank) => {
    const nextStatus = !bank.isActive;
    const result = await Swal.fire({
      icon: 'warning',
      title: nextStatus ? 'تفعيل البنك؟' : 'تعطيل البنك؟',
      text: nextStatus
        ? 'سيظهر البنك مجددًا في خيارات التحصيل والعقود.'
        : 'لن يظهر البنك في الخيارات الجديدة، مع الاحتفاظ بسجل التحصيل السابق.',
      showCancelButton: true,
      confirmButtonText: nextStatus ? 'تفعيل' : 'تعطيل',
      cancelButtonText: 'إلغاء',
      confirmButtonColor: nextStatus ? '#16a34a' : '#dc2626',
    });
    if (!result.isConfirmed) return;
    try {
      await setBankStatus(bank.id, nextStatus);
      await loadBanks();
    } catch (error) {
      await Swal.fire({ icon: 'error', title: 'تعذر تغيير حالة البنك', text: errorMessage(error) });
    }
  };

  const activeCount = banks.filter(bank => bank.isActive).length;
  const tabs = [
    { key: 'all', label: 'الكل', count: banks.length },
    { key: 'active', label: 'مفعّل', count: activeCount },
    { key: 'inactive', label: 'معطّل', count: banks.length - activeCount },
  ];
  const clearFilters = () => {
    setSearch('');
    setStatus('all');
  };

  return (
    <main dir="rtl" className="roles-view banks-page">
      <header className="roles-intro">
        <div>
          <h1>إدارة البنوك</h1>
          <p>حدّد البنوك المتاحة عند تسجيل العقود وتحصيل المدفوعات.</p>
        </div>
        {canCreate && (
          <Button onClick={openCreate} className="gap-2 rounded-xl">
            <Plus size={18} /> إضافة بنك
          </Button>
        )}
      </header>
      <section className="roles-panel" aria-label="قائمة البنوك">
        <div className="roles-tools">
          <div className="roles-tabs" role="group" aria-label="حالة البنك">
            {tabs.map(tab => (
              <button key={tab.key} aria-pressed={status === tab.key} onClick={() => setStatus(tab.key)}>
                {tab.label}<span>{tab.count}</span>
              </button>
            ))}
          </div>
          <div className="roles-search">
            <Search size={17} />
            <input type="search" aria-label="بحث عن بنك" placeholder="بحث باسم البنك أو الكود"
              value={search} onChange={event => setSearch(event.target.value)} />
          </div>
        </div>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="جدول البنوك">
          <table className="roles-table">
            <thead>
              <tr>
                <th scope="col">الكود</th>
                <th scope="col">الاسم بالعربية</th>
                <th scope="col">الاسم بالإنجليزية</th>
                <th scope="col">الحالة</th>
                {canEdit && <th scope="col">الإجراءات</th>}
              </tr>
            </thead>
            <tbody>
              {isLoading || !filteredBanks.length ? (
                <tr>
                  <td colSpan={canEdit ? 5 : 4}>
                    <div className="roles-empty" role="status">
                      {isLoading ? 'جارٍ تحميل البنوك…' : banks.length ? 'لا توجد بنوك مطابقة' : 'لا توجد بنوك بعد'}
                    </div>
                  </td>
                </tr>
              ) : filteredBanks.map(bank => (
                <tr key={bank.id}>
                  <td><code dir="ltr">{bank.code}</code></td>
                  <td>
                    <div className="roles-name">
                      <span className="system"><Landmark size={19} /></span>
                      <strong>{bank.nameAr}</strong>
                    </div>
                  </td>
                  <td><bdi dir="ltr">{bank.nameEn}</bdi></td>
                  <td>
                    <span className={'roles-tag bank-state ' + (bank.isActive ? 'custom' : 'off')}>
                      {bank.isActive ? 'مفعّل' : 'معطّل'}
                    </span>
                  </td>
                  {canEdit && (
                    <td>
                      <div className="roles-actions">
                        <button aria-label={'تعديل ' + bank.nameAr} onClick={() => openEdit(bank)}>
                          <Pencil size={15} /> تعديل
                        </button>
                        <button className={bank.isActive ? 'remove' : 'enable'}
                          aria-label={(bank.isActive ? 'تعطيل ' : 'تفعيل ') + bank.nameAr}
                          onClick={() => void changeStatus(bank)}>
                          <Power size={16} /> {bank.isActive ? 'تعطيل' : 'تفعيل'}
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!isLoading && (
          <footer>
            <span aria-live="polite">عدد البنوك المعروضة {filteredBanks.length} من {banks.length}</span>
            {(search || status !== 'all') && <button onClick={clearFilters}><X size={15} /> مسح الفلاتر</button>}
          </footer>
        )}
      </section>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent dir="rtl" className="roles-editor bank-editor flex max-h-[92dvh] w-[96vw] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
          <DialogHeader className="border-b py-5 pr-6 pl-16 text-right">
            <DialogTitle>{editingBank ? 'تعديل البنك' : 'إضافة بنك'}</DialogTitle>
            <DialogDescription>أدخل بيانات البنك كما ستظهر في خيارات الدفع.</DialogDescription>
          </DialogHeader>
          <form className="flex min-h-0 flex-col" onSubmit={handleSubmit(saveBank)}>
            <div className="space-y-4 overflow-y-auto p-5">
              <div>
                <Label htmlFor="bank-code">كود البنك</Label>
                <Input id="bank-code" dir="ltr" placeholder="EXAMPLE_BANK" aria-invalid={!!errors.code}
                  {...register('code', { required: 'كود البنك مطلوب' })} />
                <p>ابدأ بحرف إنجليزي، ويمكنك استخدام الأرقام والشرطة السفلية.</p>
                {errors.code && <p role="alert">{errors.code.message}</p>}
              </div>
              <div>
                <Label htmlFor="bank-name-ar">الاسم بالعربية</Label>
                <Input id="bank-name-ar" dir="rtl" placeholder="اسم البنك" aria-invalid={!!errors.nameAr}
                  {...register('nameAr', { required: 'الاسم بالعربية مطلوب' })} />
                {errors.nameAr && <p role="alert">{errors.nameAr.message}</p>}
              </div>
              <div>
                <Label htmlFor="bank-name-en">الاسم بالإنجليزية</Label>
                <Input id="bank-name-en" dir="ltr" placeholder="Bank name" aria-invalid={!!errors.nameEn}
                  {...register('nameEn', { required: 'الاسم بالإنجليزية مطلوب' })} />
                {errors.nameEn && <p role="alert">{errors.nameEn.message}</p>}
              </div>
            </div>
            <footer className="flex flex-wrap justify-end gap-3 border-t p-4">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)} disabled={isSaving}>إلغاء</Button>
              <Button type="submit" disabled={isSaving}>{isSaving ? 'جارٍ الحفظ…' : 'حفظ البنك'}</Button>
            </footer>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  );
}
