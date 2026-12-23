import { useEffect, useMemo, useState } from 'react';
import { api } from 'src/shared/api/axios';
import { Button } from 'src/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from 'src/components/ui/card';
import { Checkbox } from 'src/components/ui/checkbox';
import { Input } from 'src/components/ui/input';
import { Textarea } from 'src/components/ui/textarea';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from 'src/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from 'src/components/ui/popover';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from 'src/components/ui/dialog';
import { Banknote, Check, ChevronsUpDown, Loader2, ReceiptText, RotateCcw, Search, Landmark, RefreshCw, Send, WalletCards } from 'lucide-react';
import './collection-transfers.css';

const defaultDateRange = () => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const value = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return { fromDate: `${value.year}-${value.month}-01`, toDate: `${value.year}-${value.month}-${value.day}` };
};

const money = (value: any) =>
  `${Number(value || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })} EGP`;
const date = (value: string) =>
  value
    ? new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Africa/Cairo',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }).format(new Date(value))
    : '—';
// SQL datetime values are business-local Cairo times. Keep their clock value as
// stored instead of parsing them as UTC and adding a timezone offset.
const time12 = (value: string) => {
  const match = String(value || '').match(/(?:T|\s)(\d{1,2}):(\d{2})/);
  if (!match) return '—';

  const hour = Number(match[1]);
  const minute = match[2];
  const period = hour >= 12 ? 'PM' : 'AM';
  const hour12 = hour % 12 || 12;
  return `${String(hour12).padStart(2, '0')}:${minute} ${period}`;
};
const status: any = {
  TRANSFERRED: 'تم التوريد',
  SETTLED: 'تمت التسوية',
  REJECTED: 'مرفوض',
  COLLECTED: 'محصل',
};

const bankName = (bank: any) => bank.name_ar || bank.nameAr || bank.name_en || bank.nameEn || `بنك #${bank.id}`;

function BankSelect({ banks, value, onChange }: { banks: any[]; value: string; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const selectedBank = banks.find((bank) => String(bank.id) === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" role="combobox" aria-label="البنك" aria-expanded={open} className="h-10 w-full justify-between font-normal">
          <span className="truncate">{selectedBank ? bankName(selectedBank) : 'اختر البنك'}</span>
          <ChevronsUpDown className="mr-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="collection-transfers-picker w-[var(--radix-popover-trigger-width)] p-0" align="start">
        <Command>
          <CommandInput placeholder="ابحث باسم البنك..." />
          <CommandList>
            <CommandEmpty>لا يوجد بنك مطابق.</CommandEmpty>
            <CommandGroup>
              {banks.map((bank) => (
                <CommandItem
                  key={bank.id}
                  value={`${bankName(bank)} ${bank.id}`}
                  onSelect={() => {
                    onChange(String(bank.id));
                    setOpen(false);
                  }}
                >
                  <Check className={`size-4 ${value === String(bank.id) ? 'opacity-100' : 'opacity-0'}`} />
                  {bankName(bank)}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

export default function CollectionTransfersPage() {
  const [initialDates] = useState(defaultDateRange);
  const [collections, setCollections] = useState<any[]>([]),
    [selected, setSelected] = useState<number[]>([]),
    [notes, setNotes] = useState(''),
    [loading, setLoading] = useState(true),
    [saving, setSaving] = useState(false),
    [error, setError] = useState(''),
    [transferMethod, setTransferMethod] = useState<'CASH' | 'BANK_TRANSFER'>('CASH'),
    [banks, setBanks] = useState<any[]>([]),
    [transferDate, setTransferDate] = useState(''),
    [bankId, setBankId] = useState(''),
    [referenceNumber, setReferenceNumber] = useState(''),
    [cashVoucherNumber, setCashVoucherNumber] = useState(''),
    [confirm, setConfirm] = useState(false),
    [receipt, setReceipt] = useState(''),
    [customer, setCustomer] = useState(''),
    [customerCode, setCustomerCode] = useState(''),
    [contractId, setContractId] = useState(''),
    [fromDate, setFromDate] = useState(initialDates.fromDate),
    [toDate, setToDate] = useState(initialDates.toDate);
  const load = async (filterValues = { receipt, customer, customerCode, contractId, fromDate, toDate }) => {
    setLoading(true);
    setError('');
    try {
      const eligible = await api.get('/collection-transfers/eligible-collections', {
          params: {
            receiptNumber: filterValues.receipt || undefined,
            customerName: filterValues.customer || undefined,
            customerCode: filterValues.customerCode || undefined,
            contractId: filterValues.contractId || undefined,
            fromDate: filterValues.fromDate || undefined,
            toDate: filterValues.toDate || undefined,
            pageSize: 100,
          },
        });
      const rows = eligible.data?.data?.rows || [];
      setCollections(rows);
      setSelected(current => current.filter(id => rows.some((row: { id: number }) => row.id === id)));
    } catch (e: any) {
      setError(e?.response?.data?.message || 'تعذر تحميل التحصيلات المتاحة.');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void load();
  }, []);
  useEffect(() => {
    api.get('/banks').then((response) => setBanks(response.data?.data || [])).catch(() => setBanks([]));
  }, []);
  const selectedRows = useMemo(
    () => collections.filter((row) => selected.includes(row.id)),
    [collections, selected],
  );
  const total = selectedRows.reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const all = collections.length > 0 && collections.every((row) => selected.includes(row.id));
  const toggle = (id: number) =>
    setSelected((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
  const submitTransfer = async () => {
    if (!selected.length) {
      setError('اختر إيصالًا واحدًا على الأقل.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const payload = {
        collectionIds: selected,
        notes,
        transferMethod,
        transferDate: transferMethod === 'BANK_TRANSFER' ? transferDate : undefined,
        bankId: transferMethod === 'BANK_TRANSFER' ? Number(bankId) : undefined,
        referenceNumber: transferMethod === 'BANK_TRANSFER' ? referenceNumber.trim() : undefined,
        cashVoucherNumber: transferMethod === 'CASH' ? cashVoucherNumber.trim() : undefined,
      };
      await api.post('/collection-transfers', payload);
      setSelected([]);
      setNotes('');
      setTransferDate('');
      setBankId('');
      setReferenceNumber('');
      setCashVoucherNumber('');
      setConfirm(false);
      await load();
    } catch (e: any) {
      setError(e?.response?.data?.message || 'تعذر إرسال التوريدة للمالية.');
    } finally {
      setSaving(false);
    }
  };
  const resetFilters = () => {
    const reset = { receipt: '', customer: '', customerCode: '', contractId: '', ...defaultDateRange() };
    setReceipt('');
    setCustomer('');
    setCustomerCode('');
    setContractId('');
    setFromDate(reset.fromDate);
    setToDate(reset.toDate);
    void load(reset);
  };
  const openConfirmation = () => {
    if (transferMethod === 'BANK_TRANSFER' && (!transferDate || !bankId || !referenceNumber.trim())) {
      setError('أدخل تاريخ الحوالة والبنك والرقم المرجعي للتحويل البنكي.');
      return;
    }
    if (transferMethod === 'CASH' && !cashVoucherNumber.trim()) {
      setError('أدخل رقم الإذن للتوريد النقدي.');
      return;
    }
    setError('');
    setConfirm(true);
  };
  return (
    <div dir="rtl" className="collection-transfers min-w-0 space-y-5 p-2 md:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">توريد التحصيلات</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            حدّد الإيصالات وراجع الإجمالي قبل إرسال التوريدة للمالية.
          </p>
        </div>
        <Button variant="outline" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`ml-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          تحديث
        </Button>
      </div>
      {error && !confirm && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {error}
        </div>
      )}
      <div className="ct-layout">
        <Card className="ct-list">
          <CardHeader className="gap-4 p-5">
            <CardTitle className="flex items-center gap-2">
              <ReceiptText size={19} className="text-primary" />
              إيصالات التحصيل
              {!loading && <span className="rounded-full bg-muted px-2.5 py-1 text-xs">{collections.length}</span>}
            </CardTitle>
            <form className="collection-transfers-filters" onSubmit={event => { event.preventDefault(); if (!loading) void load(); }}>
              <label>رقم الإيصال<Input value={receipt} onChange={e => setReceipt(e.target.value)} placeholder="رقم الإيصال" /></label>
              <label>كود العميل<Input value={customerCode} onChange={e => setCustomerCode(e.target.value)} placeholder="كود العميل" /></label>
              <label>اسم العميل<Input value={customer} onChange={e => setCustomer(e.target.value)} placeholder="اسم العميل أو الصيدلية" /></label>
              {/* <label>رقم العقد<Input value={contractId} onChange={e => setContractId(e.target.value)} placeholder="رقم العقد" /></label> */}
              <label>التحصيل من<Input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} /></label>
              <label>التحصيل إلى<Input type="date" value={toDate} onChange={e => setToDate(e.target.value)} /></label>
              <div className="collection-transfers-filter-actions">
                <Button type="submit" disabled={loading}><Search />بحث</Button>
                <Button type="button" variant="outline" disabled={loading} onClick={resetFilters}>
                  <RotateCcw />مسح
                </Button>
              </div>
            </form>
          </CardHeader>
          <CardContent className="min-w-0 p-0">
            <div className="ct-scroll">
              <table className="w-full text-right text-sm" aria-label="إيصالات التحصيل المتاحة">
                <thead>
                  <tr>
                    <th>
                      <Checkbox aria-label="تحديد كل الإيصالات المعروضة" disabled={!collections.length || loading}
                        checked={all || (selected.length ? 'indeterminate' : false)}
                        onCheckedChange={() => setSelected(all ? [] : collections.map(row => row.id))} />
                    </th>
                    {['كود العميل', 'اسم العميل', 'تاريخ التحصيل', 'وقت إنشاء التحصيل', 'اسم المحصل', 'المشرف', 'المدير', 'رقم الإيصال', 'المبلغ', 'طريقة الدفع', 'اسم البنك', 'الرقم المرجعي', 'رقم الشيك', 'الخدمة', 'شهر الاشتراك', 'سنة الاشتراك', 'حالة التحصيل'].map((header) => <th key={header} className="whitespace-nowrap px-3">{header}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {!loading && collections.map(row => {
                    const checked = selected.includes(row.id);
                    return (
                      <tr key={row.id} className={checked ? 'ct-selected' : 'hover:bg-muted/30'}>
                          <td>
                            <Checkbox aria-label={`تحديد إيصال ${row.receipt_number || row.id}`}
                              checked={checked} onCheckedChange={() => toggle(row.id)} />
                          </td>
                          <td className="px-3">{row.customer_code || '—'}</td>
                      <td className="px-3">{row.customer_name || '—'}</td>
                      <td className="whitespace-nowrap px-3">{date(row.collected_at)}</td>
                      <td className="whitespace-nowrap px-3">{time12(row.collection_created_at)}</td>
                      <td className="px-3">{row.collector_name || '—'}</td>
                      <td className="px-3">{row.supervisor_name || '—'}</td>
                      <td className="px-3">{row.manager_name || '—'}</td>
                      <td className="px-3">{row.receipt_number || '—'}</td>
                      <td className="whitespace-nowrap px-3 font-semibold">{money(row.amount)}</td>
                      <td className="px-3">{row.payment_method_name || '—'}</td>
                      <td className="px-3">{row.bank_name || '—'}</td>
                      <td className="px-3">{row.reference_number || '—'}</td>
                      <td className="px-3">{row.cheque_number || '—'}</td>
                      <td className="px-3">{row.collection_reason || '—'}</td>
                      <td className="px-3">{row.subscription_month ?? '—'}</td>
                      <td className="px-3">{row.subscription_year ?? '—'}</td>
                      <td className="px-3">{status[row.workflow_status] || row.workflow_status || '—'}</td>
                    </tr>
                    );
                  })}
                  {(loading || !collections.length) && (
                    <tr><td colSpan={18}>
                      <div role="status" className="flex flex-col items-center gap-3 py-10 text-muted-foreground">
                        {loading ? <Loader2 className="animate-spin" /> : <ReceiptText size={28} />}
                        {loading ? 'جارٍ تحميل الإيصالات...' : 'لا توجد تحصيلات متاحة للتوريد.'}
                      </div>
                    </td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
        <Card className="ct-summary">
          <CardHeader className="p-0">
            <CardTitle className="flex items-center gap-2">
              <WalletCards className="size-5 text-primary" />
              بيانات التوريد
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 p-0">
            <div className="ct-total" aria-live="polite">
              <div className="flex items-center justify-between text-sm">
                <span>الإيصالات المحددة</span>
                <strong>{selected.length}</strong>
              </div>
              <div className="mt-3 border-t border-primary/15 pt-3 text-sm">إجمالي التوريدة</div>
              <strong className="mt-1 block text-2xl tabular-nums">{money(total)}</strong>
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium">طريقة التوريد</p>
              <div className="ct-methods">
                <Button type="button" aria-pressed={transferMethod === 'CASH'} variant={transferMethod === 'CASH' ? 'default' : 'outline'} onClick={() => setTransferMethod('CASH')}>
                  <Banknote /> نقدي
                </Button>
                <Button type="button" aria-pressed={transferMethod === 'BANK_TRANSFER'} variant={transferMethod === 'BANK_TRANSFER' ? 'default' : 'outline'} onClick={() => setTransferMethod('BANK_TRANSFER')}>
                  <Landmark className="size-4" />
                  تحويل بنكي
                </Button>
              </div>
            </div>
            {transferMethod === 'BANK_TRANSFER' && (
              <div className="space-y-3 rounded-xl bg-muted/40 p-3">
                <p className="text-sm font-medium">بيانات الحوالة البنكية</p>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium" htmlFor="collection-transfer-date">تاريخ الحوالة</label>
                  <Input id="collection-transfer-date" type="date" value={transferDate} onChange={(e) => setTransferDate(e.target.value)} />
                </div>
                <BankSelect banks={banks} value={bankId} onChange={setBankId} />
                <Input value={referenceNumber} onChange={(e) => setReferenceNumber(e.target.value)} aria-label="الرقم المرجعي للحوالة" placeholder="الرقم المرجعي للحوالة" />
              </div>
            )}
            {transferMethod === 'CASH' && (
              <div className="space-y-2 rounded-xl bg-muted/40 p-3">
                <label className="text-sm font-medium" htmlFor="collection-transfer-cash-voucher">رقم الإذن</label>
                <Input
                  id="collection-transfer-cash-voucher"
                  value={cashVoucherNumber}
                  onChange={(e) => setCashVoucherNumber(e.target.value.replace(/\D/g, ''))}
                  placeholder="أدخل رقم إذن التوريد النقدي"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={100}
                />
              </div>
            )}
            <Textarea
              aria-label="ملاحظات اختيارية"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="ملاحظات اختيارية"
            />
            <Button className="w-full" onClick={openConfirmation} disabled={loading || saving || !selected.length}>
              <Send className="ml-2 h-4 w-4" />
              {saving ? 'جارٍ الإرسال...' : 'إرسال للمالية'}
            </Button>
          </CardContent>
        </Card>
      </div>
      <Dialog open={confirm} onOpenChange={open => { if (!saving) setConfirm(open); }}>
        <DialogContent dir="rtl" className="collection-transfers-dialog">
          <DialogHeader className="pr-8">
            <DialogTitle>تأكيد إرسال التوريدة</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            سيتم إرسال {selected.length} إيصال بإجمالي {money(total)} إلى المالية بطريقة{' '}
            {transferMethod === 'BANK_TRANSFER' ? 'تحويل بنكي' : 'نقدية'}. بعد الإرسال لا يمكن تعديلها.
          </p>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter className="flex-wrap gap-2 space-x-0">
            <Button variant="outline" disabled={saving} onClick={() => setConfirm(false)}>
              إلغاء
            </Button>
            <Button onClick={() => void submitTransfer()} disabled={saving}>
              تأكيد الإرسال
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
