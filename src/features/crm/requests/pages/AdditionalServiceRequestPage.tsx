import { useEffect, useMemo, useState } from 'react';
import Swal from 'sweetalert2';
import {
  CalendarDays,
  Check,
  ChevronsUpDown,
  Loader2,
  MapPin,
  Package,
  ReceiptText,
  Send,
  Plus,
  Search,
  Trash2,
  UserRound,
  Wrench,
} from 'lucide-react';
import './service-order.css';
import { Button } from 'src/components/ui/button';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import { Textarea } from 'src/components/ui/textarea';
import { Badge } from 'src/components/ui/badge';
import { Popover, PopoverContent, PopoverTrigger } from 'src/components/ui/popover';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from 'src/components/ui/command';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from 'src/components/ui/table';
import { cn } from 'src/lib/utils';
import { useAuth } from 'src/features/auth/hooks/useAuth';
import {
  createServiceRequest,
  fetchContractById,
  fetchRequestCatalog,
} from '../api/serviceRequestService';

type Contract = {
  id: number;
  customerCode: string;
  customerNameAr: string;
  customerNameEn: string;
  subscriptionPrice?: number;
  subscription_price?: number | string;
  zoneId: number;
  zoneNameAr?: string;
  zoneNameEn?: string;
  contractDate?: string;
  workflowStatus?: string;
};
type CatalogItem = {
  id: number;
  type: 'ADDITIONAL_SERVICE' | 'HARDWARE';
  code: string;
  nameEn: string;
  nameAr: string;
  joining_fee: number;
  joiningFee?: number;
  subscriptionFee?: number;
  subscription_fee?: number;
  isQuantityBased: boolean;
  isAvailable?: boolean;
};
type SelectedItem = CatalogItem & { quantity: number };
type SearchOption = { value: string; label: string; available?: boolean };
const errorMessage = (error: any) =>
  error?.response?.data?.error?.message ||
  error?.response?.data?.message ||
  'تعذر إتمام العملية. حاول مرة أخرى.';
const workflowStatusLabels: Record<string, string> = {
  UNDER_CHECKING: 'تحت المراجعة',
  PENDING: 'قيد الانتظار',
  UNDER_INSTALLATION: 'قيد التنفيذ',
  INSTALLED: 'تم التركيب',
  ACTIVATED: 'مفعل',
  DELIVERED: 'تم التسليم',
  REJECTED: 'مرفوض',
};
const workflowStatusLabel = (status?: string) =>
  workflowStatusLabels[status || ''] || status || '—';

function SearchableSelect({
  value,
  onValueChange,
  options,
  placeholder,
  disabled = false,
  emptyMessage = 'لا توجد نتائج مطابقة',
}: {
  value: string;
  onValueChange: (value: string) => void;
  options: SearchOption[];
  placeholder: string;
  disabled?: boolean;
  emptyMessage?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className={cn(
            'relative h-11 w-full justify-start rounded-lg border-border bg-card py-0 pl-10 pr-3 text-right font-normal text-foreground shadow-sm hover:border-primary hover:bg-card hover:text-foreground focus-visible:ring-primary',
            !selected && 'text-muted-foreground',
          )}
        >
          <span className="truncate">{selected?.label || placeholder}</span>
          <ChevronsUpDown className="absolute left-3 h-4 w-4 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent dir="rtl" align="start" className="w-[var(--radix-popover-trigger-width)] p-0">
        <Command>
          <CommandInput placeholder="ابحث في القائمة..." />
          <CommandList>
            <CommandEmpty>{emptyMessage}</CommandEmpty>
            <CommandGroup>
              {options.map((option) => (
                <CommandItem
                  key={option.value}
                  value={`${option.label} ${option.value}`}
                  disabled={option.available === false}
                  className={cn(option.available === false && 'bg-rose-50 text-rose-900 data-[disabled=true]:opacity-100 dark:bg-rose-950/30 dark:text-rose-200')}
                  onSelect={() => {
                    onValueChange(option.value);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn(
                      'ml-2 h-4 w-4',
                      value === option.value ? 'opacity-100' : 'opacity-0',
                    )}
                  />
                  <span className="min-w-0 flex-1 truncate">{option.label}</span>
                  {option.available !== undefined && (
                    <span className={cn('mr-2 shrink-0 rounded-full px-2 py-0.5 text-xs font-medium', option.available ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700 dark:bg-rose-900/60 dark:text-rose-200')}>
                      {option.available ? 'متاح' : 'غير متاح'}
                    </span>
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

export default function AdditionalServiceRequestPage({ hardware = false }: { hardware?: boolean }) {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission(hardware ? '/hardware-request' : '/add-new-request', 'READ');
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [contractId, setContractId] = useState('');
  const [selectedContract, setSelectedContract] = useState<Contract | null>(null);
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [items, setItems] = useState<SelectedItem[]>([]);
  const [notes, setNotes] = useState('');
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [loadingContract, setLoadingContract] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const catalogResponse = await fetchRequestCatalog(hardware);
        setCatalog(catalogResponse.data || []);
      } catch (error) {
        await Swal.fire({
          icon: 'error',
          title: 'تعذر تحميل بيانات الطلب',
          text: errorMessage(error),
        });
      } finally {
        setLoadingCatalog(false);
      }
    };
    void load();
  }, [hardware]);

  const availableCatalog = useMemo(
    () => catalog.filter((service) => !items.some((item) => item.id === service.id)),
    [catalog, items],
  );
  const serviceCatalog = useMemo(
    () => availableCatalog.filter((service) => service.type === 'ADDITIONAL_SERVICE'),
    [availableCatalog],
  );
  const hardwareCatalog = useMemo(
    () => availableCatalog.filter((service) => service.type === 'HARDWARE'),
    [availableCatalog],
  );
  const activeCatalog = hardware ? hardwareCatalog : serviceCatalog;
  const catalogOptions = useMemo<SearchOption[]>(
    () =>
      activeCatalog.map((service) => ({
        value: String(service.id),
        available: hardware ? service.isAvailable !== false : undefined,
        label: `${service.nameAr || service.nameEn} — ${Number(service.joiningFee ?? service.joining_fee ?? 0).toLocaleString('ar-EG')} ج.م${!hardware && Number(service.subscriptionFee ?? service.subscription_fee ?? 0) ? ` · +${Number(service.subscriptionFee ?? service.subscription_fee ?? 0).toLocaleString('ar-EG')} ج.م/شهر` : ''}`,
      })),
    [activeCatalog, hardware],
  );
  const total = items.reduce(
    (sum, item) => sum + Number(item.joiningFee ?? item.joining_fee ?? 0) * item.quantity,
    0,
  );
  const addedMonthlySubscription = items.reduce(
    (sum, item) => sum + Number(item.subscriptionFee ?? item.subscription_fee ?? 0) * item.quantity,
    0,
  );
  const currentMonthlySubscription = Number(selectedContract?.subscriptionPrice ?? 0);
  const totalMonthlySubscription = currentMonthlySubscription + addedMonthlySubscription;
  const serviceItems = items.filter((item) => item.type === 'ADDITIONAL_SERVICE');
  const hardwareItems = items.filter((item) => item.type === 'HARDWARE');
  const addItem = () => {
    const item = activeCatalog.find((service) => Number(service.id) === Number(selectedServiceId));
    if (item && (!hardware || item.isAvailable !== false)) {
      setItems((current) => [...current, { ...item, quantity: 1 }]);
      setSelectedServiceId('');
    }
  };
  const updateQuantity = (id: number, quantity: number) =>
    setItems((current) =>
      current.map((item) =>
        item.id === id ? { ...item, quantity: Math.max(1, Math.floor(quantity || 1)) } : item,
      ),
    );
  const searchContract = async () => {
    const id = Number(contractId);
    if (!Number.isInteger(id) || id < 1) {
      await Swal.fire({
        icon: 'warning',
        title: 'رقم عقد غير صالح',
        text: 'اكتب رقم العقد الصحيح ثم اضغط بحث.',
      });
      return;
    }
    try {
      setLoadingContract(true);
      const response = await fetchContractById(id, hardware, true);
      const contract = response.data as Contract;
      setSelectedContract({
        ...contract,
        subscriptionPrice:
          Number(contract.subscriptionPrice ?? contract.subscription_price ?? 0) || 0,
      });
    } catch (error) {
      setSelectedContract(null);
      await Swal.fire({ icon: 'error', title: 'تعذر العثور على العقد', text: errorMessage(error) });
    } finally {
      setLoadingContract(false);
    }
  };
  const submit = async () => {
    if (!selectedContract || selectedContract.customerCode !== String(Number(contractId)) || !items.length) {
      await Swal.fire({
        icon: 'warning',
        title: 'بيانات ناقصة',
        text: hardware ? 'ابحث عن العقد أولًا وأضف جهازًا واحدًا على الأقل.' : 'ابحث عن العقد أولًا وأضف خدمة واحدة على الأقل.',
      });
      return;
    }
    try {
      setSaving(true);
      await createServiceRequest({
        contractId: selectedContract.id,
        notes: notes.trim(),
        items: items.map((item) => ({ serviceId: item.id, quantity: item.quantity })),
      }, hardware);
      await Swal.fire({
        icon: 'success',
        title: 'تم إرسال الطلب',
        text: hardware ? 'تم إرسال الطلب إلى قائمة انتظار شركة الأجهزة.' : 'تم إرسال طلب الخدمات الإضافية إلى مدير العمليات للمراجعة.',
      });
      setContractId('');
      setSelectedContract(null);
      setItems([]);
      setNotes('');
      setSelectedServiceId('');
    } catch (error) {
      await Swal.fire({ icon: 'error', title: 'تعذر إرسال الطلب', text: errorMessage(error) });
    } finally {
      setSaving(false);
    }
  };

  const renderItems = (rows: SelectedItem[], emptyMessage: string) => (
    <div className="overflow-x-auto rounded-xl border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="font-bold text-foreground">الصنف</TableHead>
            <TableHead className="text-center font-bold text-foreground">الكمية</TableHead>
            <TableHead className="text-left font-bold text-foreground">إجمالي السعر</TableHead>
            {!hardware && <TableHead className="text-left font-bold text-foreground">زيادة الاشتراك الشهري</TableHead>}
            <TableHead className="w-12" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length ? (
            rows.map((item) => {
              const unitPrice = Number(item.joiningFee ?? item.joining_fee ?? 0);
              const subscriptionPrice = Number(item.subscriptionFee ?? item.subscription_fee ?? 0);
              return (
                <TableRow key={item.id}>
                  <TableCell>
                    <p className="font-medium">{item.nameAr || item.nameEn}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{item.nameEn}</p>
                  </TableCell>
                  <TableCell className="text-center">
                    {item.isQuantityBased ? (
                      <Input
                        className="mx-auto h-10 w-20 rounded-lg border-border bg-card text-center focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20"
                        type="number"
                        aria-label={'كمية ' + (item.nameAr || item.nameEn)}
                        min={1}
                        value={item.quantity}
                        onChange={(event) => updateQuantity(item.id, Number(event.target.value))}
                      />
                    ) : (
                      '1'
                    )}
                  </TableCell>
                  <TableCell className="text-left font-medium">
                    {(unitPrice * item.quantity).toLocaleString('ar-EG')} ج.م
                  </TableCell>
                  {!hardware && <TableCell className="text-left font-medium">
                    {subscriptionPrice
                      ? `+${(subscriptionPrice * item.quantity).toLocaleString('ar-EG')} ج.م/شهر`
                      : '—'}
                  </TableCell>}
                  <TableCell>
                    <Button
                      type="button"
                      variant="lighterror"
                      size="icon"
                      aria-label={`حذف ${item.nameAr || item.nameEn}`}
                      onClick={() =>
                        setItems((current) => current.filter((selected) => selected.id !== item.id))
                      }
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })
          ) : (
            <TableRow>
              <TableCell colSpan={hardware ? 4 : 5} className="py-8 text-center text-sm text-muted-foreground">
                {emptyMessage}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );

  if (!hardware) {
    const money = (amount: number) => amount.toLocaleString('ar-EG') + ' ج.م';
    const ready = selectedContract?.customerCode === String(Number(contractId)) && serviceItems.length > 0;
    return (
      <main className="service-order" dir="rtl">
        <header>
          <h1>طلب خدمات إضافية</h1>
          <p>اختر العقد وأضف الخدمات المطلوبة، ثم راجع التكلفة قبل الإرسال.</p>
        </header>
        {!canCreate ? <p role="alert">ليس لديك صلاحية إنشاء طلبات خدمات إضافية.</p> : (
          <div className="order-layout">
            <div className="order-main">
              <section>
                <h2><UserRound /> بيانات العقد</h2>
                <Label htmlFor="request-contract-id">كود العميل</Label>
                <div className="order-controls">
                  <Input id="request-contract-id" inputMode="numeric" placeholder="أدخل كود العميل"
                    value={contractId} disabled={loadingContract || saving}
                    onChange={event => {
                      setContractId(event.target.value.replace(/\D/g, ''));
                      setSelectedContract(null);
                    }}
                    onKeyDown={event => {
                      if (event.key === 'Enter' && contractId && !loadingCatalog) void searchContract();
                    }} />
                  <Button onClick={() => void searchContract()}
                    disabled={!contractId || loadingCatalog || loadingContract || saving}>
                    {loadingContract ? <Loader2 className="animate-spin" /> : <Search />} بحث
                  </Button>
                </div>
                {selectedContract && (
                  <div className="order-contract" aria-live="polite">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <strong>{selectedContract.customerNameAr || selectedContract.customerNameEn}</strong>
                      <Badge variant="secondary">{workflowStatusLabel(selectedContract.workflowStatus)}</Badge>
                    </div>
                    <dl>
                      <div><dt>كود العميل</dt><dd>{selectedContract.customerCode || '—'}</dd></div>
                      <div><dt>الفرع</dt><dd>{selectedContract.zoneNameAr || selectedContract.zoneNameEn || '—'}</dd></div>
                      <div><dt>تاريخ العقد</dt><dd>{selectedContract.contractDate
                        ? new Intl.DateTimeFormat('ar-EG').format(new Date(selectedContract.contractDate)) : '—'}</dd></div>
                    </dl>
                  </div>
                )}
              </section>
              <section>
                <h2><Package /> الخدمات الإضافية</h2>
                <div className="order-controls">
                  <SearchableSelect value={selectedServiceId} onValueChange={setSelectedServiceId}
                    options={catalogOptions} placeholder={selectedContract ? 'ابحث باسم الخدمة أو السعر' : 'ابحث عن العقد أولًا'}
                    emptyMessage="لا توجد خدمات إضافية متاحة" disabled={!selectedContract || saving} />
                  <Button onClick={addItem} disabled={!selectedContract || !selectedServiceId || saving}>
                    <Plus /> إضافة
                  </Button>
                </div>
                {serviceItems.length ? (
                  <div className="mt-4">{renderItems(serviceItems, '')}</div>
                ) : (
                  <div className="order-empty">
                    <Package size={24} />
                    <span>ستظهر الخدمات المختارة هنا مع الكميات والأسعار.</span>
                  </div>
                )}
                <div className="order-notes">
                  <Label htmlFor="request-notes">ملاحظات <span>اختياري</span></Label>
                  <span dir="ltr">{notes.length} / 1000</span>
                </div>
                <Textarea id="request-notes" value={notes} maxLength={1000} disabled={saving}
                  onChange={event => setNotes(event.target.value)} placeholder="أضف تفاصيل تساعد مدير العمليات في مراجعة الطلب" />
              </section>
            </div>
            <aside>
              <h2><ReceiptText /> ملخص الطلب</h2>
              <div aria-live="polite">
                <div className="order-upfront">
                  <span>إجمالي السعر المبدئي</span>
                  <strong>{money(total)}</strong>
                </div>
                <dl className="order-prices">
                  <div><dt>الاشتراك الحالي</dt><dd>{selectedContract ? money(currentMonthlySubscription) : '—'}</dd></div>
                  <div><dt>الزيادة الشهرية</dt><dd>{money(addedMonthlySubscription)}</dd></div>
                  <div><dt>الاشتراك الشهري الجديد</dt><dd>{selectedContract ? money(totalMonthlySubscription) : '—'}</dd></div>
                </dl>
              </div>
              <Button className="w-full" onClick={submit} disabled={!ready || saving || loadingContract}>
                {saving ? <Loader2 className="animate-spin" /> : <Send />} إرسال للمراجعة
              </Button>
              <p>يراجع مدير العمليات الطلب قبل الاعتماد. لن يتم تحصيل أي مبلغ عند الإرسال.</p>
            </aside>
          </div>
        )}
      </main>
    );
  }

  const deviceCount = hardwareItems.reduce((sum, item) => sum + item.quantity, 0);
  return (
    <main className="service-order" dir="rtl">
      <header>
        <h1>طلب الأجهزة</h1>
        <p>ابحث عن العقد، ثم أضف الأجهزة وراجع الكميات والتكلفة قبل الإرسال.</p>
      </header>
      {!canCreate ? <p role="alert">ليس لديك صلاحية إنشاء طلبات الأجهزة.</p> : (
        <div className="order-layout">
          <div className="order-main">
            <section>
              <h2><UserRound /> بيانات العميل</h2>
                <Label htmlFor="request-contract-id">كود العميل</Label>
                <div className="order-controls">
                  <Input id="request-contract-id" inputMode="numeric" placeholder="أدخل كود العميل"
                    value={contractId} disabled={loadingContract || saving}
                    onChange={event => {
                      setContractId(event.target.value.replace(/\D/g, ''));
                      setSelectedContract(null);
                    }}
                    onKeyDown={event => {
                      if (event.key === 'Enter' && contractId && !loadingCatalog) void searchContract();
                    }} />
                  <Button onClick={() => void searchContract()}
                    disabled={!contractId || loadingCatalog || loadingContract || saving}>
                    {loadingContract ? <Loader2 className="animate-spin" /> : <Search />} بحث
                  </Button>
                </div>
            {selectedContract && (
              <div className="mt-5 overflow-hidden rounded-xl border bg-card shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-primary/5 px-4 py-3">
                  <div className="flex items-center gap-2 font-bold text-foreground">
                    <UserRound className="h-4 w-4 text-primary" />
                    ملخص العميل والعقد
                  </div>
                  <Badge variant="secondary">العقد #{selectedContract.id}</Badge>
                </div>
                <div className="grid gap-px bg-border sm:grid-cols-2 xl:grid-cols-3">
                  <div className="bg-card p-4">
                    <p className="text-xs font-semibold text-muted-foreground">اسم العميل</p>
                    <p className="mt-1 font-semibold">
                      {selectedContract.customerNameAr || selectedContract.customerNameEn || '—'}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      كود العميل: {selectedContract.customerCode || '—'}
                    </p>
                  </div>
                  <div className="bg-card p-4">
                    <p className="flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                      <MapPin className="h-3.5 w-3.5" />
                      الفرع
                    </p>
                    <p className="mt-1 font-semibold">
                      {selectedContract.zoneNameAr || selectedContract.zoneNameEn || '—'}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      الحالة: {workflowStatusLabel(selectedContract.workflowStatus)}
                    </p>
                  </div>
                  <div className="bg-card p-4">
                    <p className="flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                      <CalendarDays className="h-3.5 w-3.5" />
                      تاريخ العقد
                    </p>
                    <p className="mt-1 font-semibold">
                      {selectedContract.contractDate
                        ? new Intl.DateTimeFormat('ar-EG').format(
                            new Date(selectedContract.contractDate),
                          )
                        : '—'}
                    </p>
                  </div>
                </div>
              </div>
            )}
            </section>
            <section>
              <h2><Wrench /> الأجهزة المطلوبة</h2>
              <div className="order-controls">
                <SearchableSelect
                  value={selectedServiceId}
                  onValueChange={setSelectedServiceId}
                  options={catalogOptions}
                  placeholder={selectedContract ? 'ابحث باسم الجهاز أو السعر' : 'ابحث عن العقد أولًا'}
                  emptyMessage="لا توجد أجهزة متاحة"
                  disabled={!selectedContract}
                />
                <Button onClick={addItem} disabled={!selectedContract || !selectedServiceId || saving}>
                  <Plus /> إضافة
                </Button>
              </div>
              {hardwareItems.length ? (
                <div className="mt-4">{renderItems(hardwareItems, '')}</div>
              ) : (
                <div className="order-empty"><Package size={20} /> لم تتم إضافة أجهزة بعد</div>
              )}
              <div className="order-notes">
                <Label htmlFor="request-notes">ملاحظات إضافية <span>اختياري</span></Label>
                <span dir="ltr">{notes.length}/1000</span>
              </div>
              <Textarea id="request-notes" maxLength={1000} value={notes}
                onChange={event => setNotes(event.target.value)}
                placeholder="أي تفاصيل يحتاجها فريق الأجهزة..." />
            </section>
          </div>
          <aside>
            <h2><ReceiptText /> ملخص الطلب</h2>
            <div className="order-upfront">
              <span>إجمالي تكلفة الأجهزة</span>
              <strong>{total.toLocaleString('ar-EG')} ج.م</strong>
            </div>
            <dl className="order-prices">
              <div><dt>عدد الأصناف</dt><dd>{hardwareItems.length.toLocaleString('ar-EG')}</dd></div>
              <div><dt>عدد الأجهزة</dt><dd>{deviceCount.toLocaleString('ar-EG')}</dd></div>
            </dl>
            <Button className="w-full" onClick={submit} disabled={saving || loadingContract || !selectedContract || !deviceCount}>
              {saving ? <Loader2 className="animate-spin" /> : <Send />} إرسال طلب الأجهزة
            </Button>
            <p>يُرسل الطلب إلى شركة الأجهزة للتنفيذ.</p>
          </aside>
        </div>
      )}
    </main>
  );
}
