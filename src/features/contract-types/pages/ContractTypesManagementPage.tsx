import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import Swal from 'sweetalert2';
import { FileText, Pencil, Plus, Power, Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import '../../roles/pages/roles.css';
import './contract-types.css';
import { Button } from 'src/components/ui/button';
import { Checkbox } from 'src/components/ui/checkbox';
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
  createContractType,
  fetchManagedContractTypes,
  setContractTypeStatus,
  updateContractType,
  type ContractTypePayload,
} from '../api/contractTypeService';

type ContractType = ContractTypePayload & {
  id: number;
  is_active: boolean;
  name_en?: string;
  name_ar?: string;
  max_months?: number;
  subscription_discount_percentage?: number;
  joining_fee_discount_percentage?: number;
  requires_selected_months?: boolean;
  auto_select_consecutive?: boolean;
  display_order?: number;
  created_at?: string;
  updated_at?: string | null;
};

type ContractTypeFormValues = {
  code: string;
  nameEn: string;
  nameAr: string;
  maxMonths: number;
  subscriptionDiscountPercentage: number;
  joiningFeeDiscountPercentage: number;
  requiresSelectedMonths: boolean;
  autoSelectConsecutive: boolean;
  displayOrder: number;
};

const emptyValues: ContractTypeFormValues = {
  code: '',
  nameEn: '',
  nameAr: '',
  maxMonths: 12,
  subscriptionDiscountPercentage: 0,
  joiningFeeDiscountPercentage: 0,
  requiresSelectedMonths: false,
  autoSelectConsecutive: false,
  displayOrder: 0,
};

const errorMessage = (error: any) => (
  error?.response?.data?.error?.message || error?.response?.data?.message || 'حاول مرة أخرى.'
);

export default function ContractTypesManagementPage() {
  const { i18n } = useTranslation();
  const { hasPermission } = useAuth();
  const isArabic = i18n.language.startsWith('ar');
  const canCreate = hasPermission('/contract-types', 'READ');
  const canEdit = hasPermission('/contract-types', 'READ');

  const [contractTypes, setContractTypes] = useState<ContractType[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingContractType, setEditingContractType] = useState<ContractType | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<ContractTypeFormValues>({ defaultValues: emptyValues });
  const requiresSelectedMonths = watch('requiresSelectedMonths');
  const autoSelectConsecutive = watch('autoSelectConsecutive');

  const loadContractTypes = async () => {
    try {
      setIsLoading(true);
      const response = await fetchManagedContractTypes();
      setContractTypes(response.data || []);
    } catch (error) {
      console.error(error);
      await Swal.fire({
        icon: 'error',
        title: 'تعذر تحميل أنواع العقود',
        text: 'تحقق من الاتصال ثم أعد المحاولة.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadContractTypes();
  }, []);

  const filteredContractTypes = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return contractTypes.filter((contractType) => {
      const matchesSearch = !normalizedSearch || [
        contractType.code,
        contractType.name_en || contractType.nameEn,
        contractType.name_ar || contractType.nameAr,
      ].some((value) => String(value || '').toLowerCase().includes(normalizedSearch));
      const matchesStatus = status === 'all' ||
        (status === 'active' ? contractType.is_active : !contractType.is_active);
      return matchesSearch && matchesStatus;
    });
  }, [contractTypes, search, status]);

  const openCreate = () => {
    setEditingContractType(null);
    reset({ ...emptyValues, displayOrder: contractTypes.length + 1 });
    setDialogOpen(true);
  };

  const openEdit = (contractType: ContractType) => {
    setEditingContractType(contractType);
    reset({
      code: contractType.code,
      nameEn: contractType.name_en || contractType.nameEn,
      nameAr: contractType.name_ar || contractType.nameAr,
      maxMonths: Number(contractType.max_months ?? contractType.maxMonths),
      subscriptionDiscountPercentage: Number(
        contractType.subscription_discount_percentage ?? contractType.subscriptionDiscountPercentage,
      ),
      joiningFeeDiscountPercentage: Number(
        contractType.joining_fee_discount_percentage ?? contractType.joiningFeeDiscountPercentage,
      ),
      requiresSelectedMonths: Boolean(
        contractType.requires_selected_months ?? contractType.requiresSelectedMonths,
      ),
      autoSelectConsecutive: Boolean(
        contractType.auto_select_consecutive ?? contractType.autoSelectConsecutive,
      ),
      displayOrder: Number(contractType.display_order ?? contractType.displayOrder),
    });
    setDialogOpen(true);
  };

  const saveContractType = async (values: ContractTypeFormValues) => {
    const payload: ContractTypePayload = {
      code: values.code.trim().toUpperCase(),
      nameEn: values.nameEn.trim(),
      nameAr: values.nameAr.trim(),
      maxMonths: Number(values.maxMonths),
      subscriptionDiscountPercentage: Number(values.subscriptionDiscountPercentage),
      joiningFeeDiscountPercentage: Number(values.joiningFeeDiscountPercentage),
      requiresSelectedMonths: Boolean(values.requiresSelectedMonths),
      autoSelectConsecutive: Boolean(values.requiresSelectedMonths && values.autoSelectConsecutive),
      displayOrder: Number(values.displayOrder),
    };

    if (!/^[A-Z][A-Z0-9_]{1,49}$/.test(payload.code)) {
      await Swal.fire({
        icon: 'warning',
        title: 'كود غير صالح',
        text: 'ابدأ بحرف إنجليزي واستخدم أحرفًا كبيرة أو أرقامًا أو شرطة سفلية فقط.',
      });
      return;
    }
    if (!payload.nameEn || !payload.nameAr) {
      await Swal.fire({ icon: 'warning', title: 'بيانات ناقصة', text: 'أدخل الاسم بالعربية والإنجليزية.' });
      return;
    }
    if (!Number.isInteger(payload.maxMonths) || payload.maxMonths < 1 || payload.maxMonths > 120) {
      await Swal.fire({ icon: 'warning', title: 'عدد الأشهر غير صالح', text: 'أدخل عددًا صحيحًا من 1 إلى 120.' });
      return;
    }
    if (
      !Number.isFinite(payload.subscriptionDiscountPercentage) ||
      !Number.isFinite(payload.joiningFeeDiscountPercentage) ||
      payload.subscriptionDiscountPercentage < 0 || payload.subscriptionDiscountPercentage > 100 ||
      payload.joiningFeeDiscountPercentage < 0 || payload.joiningFeeDiscountPercentage > 100
    ) {
      await Swal.fire({ icon: 'warning', title: 'نسبة الخصم غير صالحة', text: 'يجب أن تكون نسبة الخصم من 0 إلى 100.' });
      return;
    }
    if (!Number.isInteger(payload.displayOrder) || payload.displayOrder < 0 || payload.displayOrder > 9999) {
      await Swal.fire({ icon: 'warning', title: 'ترتيب العرض غير صالح', text: 'أدخل رقمًا صحيحًا من 0 إلى 9999.' });
      return;
    }

    try {
      setIsSaving(true);
      if (editingContractType) {
        await updateContractType(editingContractType.id, payload);
      } else {
        await createContractType(payload);
      }
      setDialogOpen(false);
      await Swal.fire({
        icon: 'success',
        title: editingContractType ? 'تم تحديث نوع العقد' : 'تم إنشاء نوع العقد',
      });
      await loadContractTypes();
    } catch (error) {
      await Swal.fire({ icon: 'error', title: 'تعذر حفظ نوع العقد', text: errorMessage(error) });
    } finally {
      setIsSaving(false);
    }
  };

  const changeStatus = async (contractType: ContractType) => {
    const nextStatus = !contractType.is_active;
    const result = await Swal.fire({
      icon: 'warning',
      title: nextStatus ? 'تفعيل نوع العقد؟' : 'تعطيل نوع العقد؟',
      text: nextStatus
        ? 'سيظهر هذا النوع مجددًا عند إنشاء عقد جديد.'
        : 'لن يظهر هذا النوع عند إنشاء عقود جديدة، بينما تبقى العقود القديمة محفوظة.',
      showCancelButton: true,
      confirmButtonText: nextStatus ? 'تفعيل' : 'تعطيل',
      cancelButtonText: 'إلغاء',
      confirmButtonColor: nextStatus ? '#16a34a' : '#dc2626',
    });
    if (!result.isConfirmed) return;

    try {
      await setContractTypeStatus(contractType.id, nextStatus);
      await loadContractTypes();
    } catch (error) {
      await Swal.fire({ icon: 'error', title: 'تعذر تغيير الحالة', text: errorMessage(error) });
    }
  };

  const activeCount = contractTypes.filter(type => type.is_active).length;
  const tabs = [
    { key: 'all', label: 'الكل', count: contractTypes.length },
    { key: 'active', label: 'مفعّل', count: activeCount },
    { key: 'inactive', label: 'معطّل', count: contractTypes.length - activeCount },
  ];

  return (
    <div dir="rtl" className="roles-view contract-types">
      <header className="roles-intro">
        <div>
          <h1>أنواع العقود</h1>
          <p>حدّد مدة كل نوع وخصوماته وقواعد اختيار الأشهر المدفوعة.</p>
        </div>
        {canCreate && (
          <Button className="gap-2 rounded-xl" onClick={openCreate}>
            <Plus size={18} /> إضافة نوع عقد
          </Button>
        )}
      </header>
      <section className="roles-panel">
        <div className="roles-tools">
          <div className="roles-tabs" role="group" aria-label="حالة نوع العقد">
            {tabs.map(tab => (
              <button key={tab.key} aria-pressed={status === tab.key} onClick={() => setStatus(tab.key)}>
                {tab.label}<span>{tab.count}</span>
              </button>
            ))}
          </div>
          <div className="roles-search">
            <Search size={17} />
            <input aria-label="بحث عن نوع عقد" value={search} onChange={e => setSearch(e.target.value)}
              placeholder="بحث باسم نوع العقد أو الكود" />
            {search && <button aria-label="مسح البحث" onClick={() => setSearch('')}><X size={16} /></button>}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="roles-table">
            <thead>
              <tr>
                <th>نوع العقد</th><th>المدة القصوى</th><th>خصم الاشتراك</th><th>خصم الانضمام</th>
                <th>اختيار الأشهر</th><th>الترتيب</th><th>الحالة</th>{canEdit && <th>الإجراءات</th>}
              </tr>
            </thead>
            <tbody>
              {isLoading || !filteredContractTypes.length ? (
                <tr><td colSpan={canEdit ? 8 : 7}>
                  <div className="roles-empty" role="status">
                    {isLoading ? 'جارٍ تحميل أنواع العقود…' : contractTypes.length ? 'لا توجد أنواع مطابقة' : 'لا توجد أنواع عقود بعد'}
                    {!isLoading && contractTypes.length > 0 && (
                      <button onClick={() => { setSearch(''); setStatus('all'); }}>عرض جميع الأنواع</button>
                    )}
                  </div>
                </td></tr>
              ) : filteredContractTypes.map(type => {
                const ar = type.name_ar || type.nameAr;
                const en = type.name_en || type.nameEn;
                const name = isArabic ? ar : en;
                const required = type.requires_selected_months ?? type.requiresSelectedMonths;
                const consecutive = type.auto_select_consecutive ?? type.autoSelectConsecutive;
                const subscription = Number(type.subscription_discount_percentage ?? type.subscriptionDiscountPercentage);
                const joining = Number(type.joining_fee_discount_percentage ?? type.joiningFeeDiscountPercentage);
                const action = type.is_active ? 'تعطيل' : 'تفعيل';
                return (
                  <tr key={type.id}>
                    <td>
                      <div className="roles-name">
                        <span className="system"><FileText size={19} /></span>
                        <div>
                          <strong dir="auto">{name}</strong>
                          <small dir="auto">{isArabic ? en : ar}</small>
                          <code dir="ltr">{type.code}</code>
                        </div>
                      </div>
                    </td>
                    <td>{type.max_months ?? type.maxMonths} شهر</td>
                    {[subscription, joining].map((amount, index) => (
                      <td key={index}><bdi dir="ltr" className={amount ? 'discount' : 'zero'}>{amount}%</bdi></td>
                    ))}
                    <td>{required ? (consecutive ? 'مطلوب ومتتالٍ' : 'مطلوب') : 'غير مطلوب'}</td>
                    <td>{type.display_order ?? type.displayOrder}</td>
                    <td><span className={'roles-tag ' + (type.is_active ? 'custom' : 'inactive')}>
                      {type.is_active ? 'مفعّل' : 'معطّل'}
                    </span></td>
                    {canEdit && (
                      <td><div className="roles-actions">
                        <button aria-label={'تعديل ' + name} onClick={() => openEdit(type)}>
                          <Pencil size={15} /> تعديل
                        </button>
                        <button className={type.is_active ? 'remove' : 'enable'} aria-label={action + ' ' + name}
                          onClick={() => void changeStatus(type)}>
                          <Power size={15} /> {action}
                        </button>
                      </div></td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent dir="rtl" className="roles-editor type-editor flex max-h-[92dvh] w-[96vw] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
          <DialogHeader className="border-b px-6 py-5 pl-14 text-right">
            <DialogTitle>{editingContractType ? 'تعديل نوع العقد' : 'إضافة نوع عقد'}</DialogTitle>
            <DialogDescription>تنطبق التغييرات على العقود الجديدة فقط. تظل أسعار العقود السابقة كما هي.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit(saveContractType)} className="flex min-h-0 flex-col">
            <div className="min-h-0 space-y-5 overflow-y-auto p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="nameAr">الاسم بالعربية</Label>
                  <Input id="nameAr" dir="rtl" placeholder="ستة أشهر" aria-invalid={!!errors.nameAr} {...register('nameAr', { required: true })} />
                  {errors.nameAr && <p role="alert">الاسم بالعربية مطلوب.</p>}
                </div>
                <div>
                  <Label htmlFor="nameEn">الاسم بالإنجليزية</Label>
                  <Input id="nameEn" dir="ltr" placeholder="Six months" aria-invalid={!!errors.nameEn} {...register('nameEn', { required: true })} />
                  {errors.nameEn && <p role="alert">الاسم بالإنجليزية مطلوب.</p>}
                </div>
                <div>
                  <Label htmlFor="code">كود النوع</Label>
                  <Input id="code" dir="ltr" placeholder="SIX_MONTHS" aria-invalid={!!errors.code}
                    {...register('code', { required: true, onChange: e => { e.target.value = e.target.value.toUpperCase(); } })} />
                  <p>أحرف إنجليزية كبيرة وأرقام وشرطة سفلية فقط.</p>
                  {errors.code && <p role="alert">الكود مطلوب.</p>}
                </div>
                <div>
                  <Label htmlFor="displayOrder">ترتيب العرض</Label>
                  <Input id="displayOrder" type="number" min="0" max="9999" {...register('displayOrder', { valueAsNumber: true, required: true })} />
                  {errors.displayOrder && <p role="alert">أدخل ترتيب العرض.</p>}
                </div>
              </div>
              <div className="grid gap-4 border-t pt-5 sm:grid-cols-3">
                {([
                  ['maxMonths', 'المدة القصوى', 'شهر'],
                  ['subscriptionDiscountPercentage', 'خصم الاشتراك', '%'],
                  ['joiningFeeDiscountPercentage', 'خصم الانضمام', '%'],
                ] as const).map(([field, label, unit]) => (
                  <div key={field}>
                    <Label htmlFor={field}>{label}</Label>
                    <div className="type-unit">
                      <Input id={field} type="number" min={field === 'maxMonths' ? 1 : 0}
                        max={field === 'maxMonths' ? 120 : 100} step={field === 'maxMonths' ? 1 : 0.01}
                        {...register(field, { valueAsNumber: true, required: true })} />
                      <span>{unit}</span>
                    </div>
                    {errors[field] && <p role="alert">هذا الحقل مطلوب.</p>}
                  </div>
                ))}
              </div>
              <div className="type-rules">
                <div>
                  <Checkbox id="requiresSelectedMonths" checked={Boolean(requiresSelectedMonths)}
                    onCheckedChange={checked => {
                      setValue('requiresSelectedMonths', checked === true);
                      if (checked !== true) setValue('autoSelectConsecutive', false);
                    }} />
                  <Label htmlFor="requiresSelectedMonths">إلزام المستخدم باختيار الأشهر المدفوعة</Label>
                </div>
                <div>
                  <Checkbox id="autoSelectConsecutive" disabled={!requiresSelectedMonths} checked={Boolean(autoSelectConsecutive)}
                    onCheckedChange={checked => setValue('autoSelectConsecutive', checked === true)} />
                  <Label htmlFor="autoSelectConsecutive">اشتراط أن تكون الأشهر المختارة متتالية</Label>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 border-t px-5 py-4">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>إلغاء</Button>
              <Button type="submit" disabled={isSaving}>{isSaving ? 'جارٍ الحفظ…' : 'حفظ نوع العقد'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
